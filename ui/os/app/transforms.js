// STELLATE 88: TRANSFORMATION TOOLKIT COMMANDS (docs/TRANSFORMS.md; ui/os/app/transforms.js).
// Graph commands (transform.*) for building, running, saving, opening, applying,
// checking, and baking transformation programs. Zero DOM; all usable headless from scripts & tests.
(function () {
'use strict';
const M = window.S88;
const A = window.S88App;
const C = window.S88C;
const Doc = window.S88Doc;
const O = window.S88Ops;
const T = window.S88Transforms;
const TT = window.S88TransformTiles;
const L = window.S88Lock;
const E = window.S88Edits;

/** @typedef {NonNullable<Song['transformLinks']>[number]} TransformLink */
/** @typedef {NonNullable<Pattern['transform']>} PatternTransform */
/** @typedef {TransformLink | PatternTransform} StoredTransform */

const VOICE_TRACK_NAMES = ['Soprano', 'Alto', 'Tenor', 'Bass'];
const VOICE_TRACK_COLORS = ['BLUE', 'PURPLE', 'TEAL', 'ORANGE'];
/** @template T @param {T} v @returns {T} */
const clone = v => O.clone(v);
const barStepsOf = (/** @type {Song | null | undefined} */ s) => {
  const num = s?.meter?.num || 4, den = s?.meter?.den || 4;
  return Math.max(4, Math.round(num * (16 / den)));
};
const beatStepsOf = (/** @type {Song | null | undefined} */ s) => Math.max(1, Math.round(16 / (s?.meter?.den || 4)));

/** Build evaluation context from the current song and track.
 * @param {Song} s @param {number} t @param {{ bars?: number; start?: number; seed?: number }} [extra] */
function ctxOf(s, t, extra = {}) {
  const tr = s.tracks[t] || s.tracks[0];
  const prog = (s.progs && s.progs[0]) || { chords: [] };
  /** @type {Record<string, TransformProgram>} */
  const lib = {};
  for (const p of (s.transforms || [])) if (p && p.id) lib[p.id] = p;
  return {
    key: s.key || 0,
    scale: s.scale || 'MAJOR',
    chords: prog.chords || [],
    chordAt(/** @type {number} */ step) {
      const div = M._internal.DIV_STEPS[tr?.div ?? 1] || 1;
      const chord = L.chordFor(s, tr, (extra.start || 0) + step * div);
      return chord.tones.map((/** @type {number} */ n) => (chord.root + n + 120) % 12);
    },
    barSteps: barStepsOf(s),
    beatSteps: beatStepsOf(s),
    bars: extra.bars || 4,
    drums: !!(tr && tr.mode === 3),
    seed: extra.seed,
    library: lib,
  };
}

/** Resolve a program from args (`program`, `id`, `preset`, `spl`, or active workspace).
 * @param {Song} s @param {TransformResolveArgs} [a] @returns {TransformProgram | null} */
function resolveProgram(s, a = {}) {
  if (a.program && typeof a.program === 'object') {
    try { return T.normalize(a.program); } catch { return null; }
  }
  if (typeof a.spl === 'string') {
    try { return T.fromSpl(a.spl); } catch { return null; }
  }
  if (a.preset) return T.preset(a.preset);
  const key = a.id;
  if (key) {
    const saved = (s.transforms || []).find(p => p && (p.id === key || p.name === key));
    if (saved) return T.normalize(saved);
    const built = T.preset(String(key));
    return built;
  }
  if (A.transforms && A.transforms.current) return T.normalize(A.transforms.current);
  return T.preset('fugue-4') || T.empty();
}

/** Ensure `song.transforms` holds program `prog` (upsert by id), returning ops.
 * @param {Song} s @param {TransformProgram} prog @returns {Op[]} */
function upsertProgramOps(s, prog) {
  const norm = T.normalize(prog);
  const list = Array.isArray(s.transforms) ? s.transforms.slice() : [];
  const idx = list.findIndex(x => x && x.id === norm.id);
  if (idx >= 0) list[idx] = norm;
  else list.push(norm);
  return [O.set(['transforms'], list)];
}

/** Mutate a program (by `a.id` in `song.transforms`, else the active program) via `fn(prog)`.
 * @param {Song} s @param {CommandArgs} a @param {(p: TransformProgram) => TransformProgram} fn @param {string} label */
function editProgram(s, a, fn, label) {
  const inGrid = (/** @type {number} */ row, /** @type {number} */ col) =>
    Number.isInteger(row) && row >= 0 && row < 8 &&
    Number.isInteger(col) && col >= 0 && col < 16;
  if (!inGrid(a.r, a.c) || (a.toR != null && !inGrid(a.toR, a.toC))) return false;
  const cur = resolveProgram(s, a);
  if (!cur) return false;
  const next = T.normalize(fn(cur));
  if (!valid(s, next)) return false;
  if (!Doc.dispatch(upsertProgramOps(s, next), { label })) return false;
  A.transforms.current = next;
  return next;
}

/** @param {Song} s @param {TransformProgram} prog @returns {boolean} */
function valid(s, prog) {
  try {
    T.validate(prog, s.transforms);
    return true;
  } catch {
    return false;
  }
}

/** Keep every note field the score and the player understand.
 * @param {TransformNote} note @returns {Note} */
function schemaNote(note) {
  const { track: _track, ...out } = note;
  return out;
}

/** A pattern belongs to the first section that plays it unless a view supplies one.
 * @param {Song} s @param {number} t @param {number} p */
function origin(s, t, p) {
  const k = s.sections.findIndex((_, i) => E.sceneOf(s, i)?.pats[t] === p);
  return k > 0 ? E.sectionStart(s, k) * 16 : 0;
}

/** Separate the selection by written attack, including pickups played just before the beat.
 * @param {Song} s @param {number} t @param {number} p @param {TransformSourceArgs} [a] @returns {TransformSource} */
function readSourceNotes(s, t, p, a = {}) {
  const pat = a.pat || s.tracks[t]?.patterns[p];
  const bar = barStepsOf(s);
  const all = pat?.notes || [];
  const pick = Array.isArray(a.notes) ? new Set(a.notes.map(Number)) : null;
  let fromStep = a.fromStep ?? (a.fromBar ?? 0) * bar;
  let toStep = a.toStep ?? (a.toBar ?? a.fromBar ?? 0) * bar + bar;
  const whole = a.fromBar == null && a.toBar == null && a.fromStep == null;
  /** @type {Note[]} */
  const notes = [];
  /** @type {Note[]} */
  const rest = [];
  for (let i = 0; i < all.length; i++) {
    const x = all[i];
    if (!x) continue;
    const inside = pick ? pick.has(i) : whole || (x.s >= fromStep && x.s < toStep);
    (inside ? notes : rest).push(x);
  }
  if ((whole || pick) && notes.length) {
    const span = TT.spanOf(notes, { barSteps: bar });
    fromStep = span.from;
    toStep = span.to;
  }
  return { notes, rest, fromStep, toStep };
}

/** Resolve written bars through the score's repeat and scene map. The same
 * pattern can recur, so each stored attack is selected at most once.
 * @param {Song} s @param {number} t @param {TransformScoreSelection} selection */
function scoreSelection(s, t, selection) {
  const tr = s.tracks[t];
  const current = tr?.cur ?? 0;
  if (selection.fromBar == null) return { p: current };
  const map = window.S88Notation.timeline(s);
  const picks = (selection.notes || []).filter(x => x.t === t);
  if (!picks.length) {
    const endBar = selection.toBar ?? selection.fromBar;
    for (let bar = selection.fromBar; bar <= endBar && bar < map.count; bar++) {
      picks.push(...map.hits(t, bar));
    }
  }
  const p = picks[0]?.p ?? current;
  if (picks.some(x => x.p !== p)) {
    Doc.onRefused?.('Choose notes in one pattern');
    return null;
  }
  return { p, notes: [...new Set(picks.map(x => x.i))] };
}

/** Translate at the player boundary only. All tiles operate on sounding keys.
 * @param {Song} s @param {number} t @param {number} p
 * @param {Pick<TransformSource, 'notes' | 'fromStep' | 'toStep'>} source @returns {TransformInputBundle} */
function inputOf(s, t, p, source) {
  const tr = s.tracks[t];
  const bar = barStepsOf(s), start = origin(s, t, p);
  const div = M._internal.DIV_STEPS[tr?.div ?? 1] || 1;
  const { fromStep, toStep } = source;
  const context = ctxOf(s, t, {
    bars: Math.max(1, Math.ceil((toStep - fromStep) / bar)),
    start: start + fromStep * div,
  });
  /** @type {TransformNote[]} */
  const notes = source.notes.map(x => {
    const anchor = start + x.s * div;
    const n = L.follow(s, tr, L.strike(anchor, x, div), x.n, null, anchor);
    /** @type {TransformNote} */
    const note = { ...x, n, s: x.s - fromStep, l: x.l ?? 1 };
    if (n !== x.n) delete note.sp;
    return note;
  });
  /** @param {TransformNote} x @returns {TransformNote} */
  function write(x) {
    if (!L.follows(tr)) return x;
    const anchor = start + x.s * div;
    const n = L.writeKey(s, tr, anchor, L.strike(anchor, x, div), x.n, null, true);
    if (n == null) throw new Error('Chord follow cannot play this pitch exactly');
    return { ...x, n };
  }
  return { notes, context, write };
}

/** @param {Song} s @param {number} t @param {number} p
 * @param {Pick<TransformSource, 'notes' | 'fromStep' | 'toStep'>} source
 * @param {TransformProgram} program @param {boolean} separate */
function evaluate(s, t, p, source, program, separate) {
  const input = inputOf(s, t, p, source);
  const result = T.run(program, input.notes, input.context);
  /** @type {Note[]} */
  const notes = result.notes.map(x =>
    schemaNote({ ...x, s: x.s + source.fromStep }));
  /** @type {number[]} */
  const voices = [...new Set(notes.map(x => x.vc || 1))];
  voices.sort((a, b) => a - b);
  const split = separate && !input.context.drums && voices.length > 1;
  /** @type {Note[][]} */
  const outputs = split
    ? voices.map(v => notes.filter(x => (x.vc || 1) === v))
    : [notes];
  const firstOut = outputs[0];
  if (firstOut) {
    outputs[0] = firstOut.map(n => schemaNote(input.write({ ...n, l: n.l ?? 1 })));
  }
  return { result, voices, outputs };
}

/** @param {readonly Note[]} notes @param {number} len @param {number} bar */
function lengthFor(notes, len, bar) {
  let end = 0;
  for (const x of notes) {
    end = Math.max(end, TT.startOf(x) + (x.l || 1), x.s + 1);
    if (x.s < 0 || !Number.isFinite(end)) throw new Error('Invalid transform timing');
  }
  if (notes.length > 4096 || end > 256 + 1e-6) throw new Error('Transform exceeds pattern limits');
  return end <= len ? len : Math.min(256, Math.ceil(end / bar) * bar);
}

/** @type {WeakMap<Pattern, { song: Song; key: string; result: Pattern }>} */
const projections = new WeakMap();
/** Make a playback copy for Room and Canvas. The document stays untouched.
 * @param {Song} s @param {number} t @param {number} p @param {Pattern} pat
 * @param {TransformProgram} program @param {TransformSourceArgs} [range] @returns {Pattern} */
function project(s, t, p, pat, program, range = {}) {
  const signature = JSON.stringify([t, p, program, range]);
  const cached = projections.get(pat);
  if (cached?.song === s && cached.key === signature) return cached.result;
  const source = readSourceNotes(s, t, p, { ...range, pat });
  if (!source.notes.length) return pat;
  const { outputs } = evaluate(s, t, p, source, program, false);
  const firstOut = outputs[0] || [];
  const notes = TT.sortNotes(source.rest.concat(firstOut).map(n => ({ ...n, l: n.l ?? 1 })));
  const len = lengthFor(notes, pat.len, barStepsOf(s));
  const result = { ...pat, len, notes, lanes: resizedLanes(pat, len) || pat.lanes };
  projections.set(pat, { song: s, key: signature, result });
  return result;
}

/** Build a new pitched track cloned from source track's sound (for additional fugue/canon staves).
 * @param {Song} s @param {number} srcT @param {number} voiceIdx @param {number} patLen */
function makeVoiceTrack(s, srcT, voiceIdx, patLen) {
  const src = s.tracks[srcT] || s.tracks[0];
  const idx = s.tracks.length + voiceIdx;
  const tr = M.newTrack(idx, {
    mode: 0,
    name: VOICE_TRACK_NAMES[voiceIdx] || ('Voice ' + (voiceIdx + 1)),
    color: VOICE_TRACK_COLORS[voiceIdx % VOICE_TRACK_COLORS.length] || 'BLUE',
  });
  if (src && src.patch) tr.patch = clone(src.patch);
  tr.follow = 'OFF';
  tr.patterns = [M.newPattern('A', patLen)];
  tr.cur = 0;
  return tr;
}

/** Resize a pattern's lanes so their vals arrays match `newLen` (schema invariant).
 * @param {Pattern | null | undefined} pat @param {number} newLen @returns {Lane[] | null} */
function resizedLanes(pat, newLen) {
  const lanes = Array.isArray(pat?.lanes) ? pat.lanes : [];
  if (!lanes.length) return null;
  return lanes.map(l => {
    if (l.steps && l.steps > 0) return l;
    const vals = (l.vals || []).slice(0, newLen);
    while (vals.length < newLen) vals.push(-1);
    return { ...l, vals };
  });
}

/** @param {Pattern} pat @param {Path} path @param {Note[]} notes @param {number} len @returns {Op[]} */
function writeNotes(pat, path, notes, len, restore = false) {
  const sorted = restore ? notes : TT.sortNotes(notes.map(n => ({ ...n, l: n.l ?? 1 })));
  const ops = [O.set([...path, 'notes'], sorted)];
  if (pat.len !== len) {
    ops.push(O.set([...path, 'len'], len));
    if (len < pat.len && pat.spans) {
      const spans = pat.spans.filter(q => q.s < len).map(q => ({ ...q, len: Math.min(q.len, len - q.s), loop: len }));
      ops.push(O.set([...path, 'spans'], spans));
    }
    const lanes = resizedLanes(pat, len);
    if (lanes) ops.push(O.set([...path, 'lanes'], lanes));
  }
  return ops;
}

/** Refuse before the ordinary note editor shortens or removes a neighbor.
 * @param {Pattern} pat @param {Note[]} notes @param {number} mode */
function checkOverlap(pat, notes, mode) {
  const { cut, gone } = E.overlaps(pat.notes, notes, mode);
  if (cut.length || gone.length) throw new Error('Transformed notes overlap other notes');
}

/** Subtract only notes the program actually wrote, once per occurrence.
 * @param {readonly Note[]} notes @param {readonly Note[]} written @returns {Note[]} */
function subtract(notes, written, keepEdits = false) {
  const rest = notes.slice();
  for (const x of written) {
    // SPL fills missing note defaults. Compare the music, retaining the exact stored input.
    const i = rest.findIndex(n => x.s === n.s && x.n === n.n && O.equal(M.note(x), M.note(n)));
    if (i < 0 && keepEdits) continue;
    if (i < 0) throw new Error('Write out the program before changing its generated notes');
    rest.splice(i, 1);
  }
  return rest;
}

/** Restore just this result, keeping any unrelated notes. Both listening
 * and editing use the same inverse, including when a clip changes shape.
 * @param {Note[]} notes @param {StoredTransform} state */
function restoredNotes(notes, state) {
  const rest = subtract(notes, state.outputs?.[0] || []), source = sourceOf(state).notes;
  if (!rest.length) return source;
  return rest.concat(source).sort((a, b) => TT.startOf(a) - TT.startOf(b) ||
    (a.vc || 1) - (b.vc || 1) || a.n - b.n);
}

/** A voice taken out of a linked program travels with its own inverse,
 * never with references back into another song's track list. A derived
 * staff was empty before Apply. Keep any extra notes written on it.
 * @param {Song} s @param {number} t @param {number} p @returns {Pattern} */
function portable(s, t, p) {
  const pat = s.tracks[t]?.patterns[p];
  if (!pat) throw new Error('Choose a pattern');
  const links = s.transformLinks?.filter(l => l.live && attached(l, t, p)) || [];
  const first = links[0];
  if (!first) return pat;
  let notes = pat.transform?.live ? restoredNotes(pat.notes, pat.transform) : pat.notes;
  let origLen = pat.transform?.origLen ?? pat.len;
  for (const link of links) {
    const i = link.targetTracks.indexOf(t);
    if (i > 0) {
      notes = subtract(notes, link.outputs?.[i] || [], true);
    } else {
      notes = restoredNotes(notes, link);
      origLen = Math.min(origLen, link.origLen ?? origLen);
    }
  }
  return { ...pat, transform: { program: first.program, live: 1, sourceNotes: notes,
    outputs: [pat.notes], origLen, sourceFrom: 0, sourceTo: pat.len, fragment: 1 } };
}

/** @param {TransformLink} link @param {number} t @param {number} p */
function belongs(link, t, p) {
  return link.sourceTrack === t && (link.sourcePattern ?? 0) === p;
}

/** @param {StoredTransform} state @returns {state is TransformLink} */
function isTransformLink(state) {
  return 'targetTracks' in state && Array.isArray(state.targetTracks);
}

/** @param {Song} s @param {TransformApplyArgs} [a] @returns {TransformApplyResult} */
function buildApplyOps(s, a = {}) {
  try {
    return applyOps(s, a);
  } catch (error) {
    return { ops: [], error: error instanceof Error ? error.message : String(error), result: null };
  }
}

/** @param {Song} s @param {TransformApplyArgs} a @returns {TransformApplyResult} */
function applyOps(s, a) {
  const t = a.t ?? A.U?.track ?? 0;
  const tr = s.tracks[t], p = a.p ?? tr?.cur ?? 0;
  const pat = tr?.patterns[p];
  if (!tr || !pat || tr.mode === 4 || tr.freeze) throw new Error('Choose an editable pattern');
  const prog = resolveProgram(s, a);
  if (!prog) throw new Error('Unknown transform');
  if (a.seed != null) prog.seed = a.seed;
  const links = s.transformLinks || [];
  /** @type {StoredTransform[]} */
  const existing = links.filter(lk => belongs(lk, t, p));

  if (pat.transform?.live) existing.push(pat.transform);
  if (links.some(lk => lk.sourceTrack !== t && lk.targetTracks.includes(t) && !p)) {
    throw new Error('Write out the linked voice first');
  }
  if (pat.transform?.fragment) throw new Error('Remove the copied transform or Write notes first');
  const same = existing.find(link =>
    link.program.id === prog.id && a.notes == null &&
    (a.fromBar == null || a.fromBar * barStepsOf(s) === link.sourceFrom) &&
    (a.toBar == null || (a.toBar + 1) * barStepsOf(s) === link.sourceTo));
  if (same && !same.outputs) throw new Error('Write out the old program first');
  const source = same ? sourceOf(same) : readSourceNotes(s, t, p, a);
  const { notes, rest, fromStep, toStep } = source;
  if (!notes.length) throw new Error('No notes chosen');
  if (same) {
    /** @type {Path} */
    const path = isTransformLink(same)
      ? ['transformLinks', links.indexOf(same)]
      : ['tracks', t, 'patterns', p, 'transform'];
    const multiVoice = isTransformLink(same) && same.targetTracks.length > 1;
    const evaluated = evaluate(s, t, p, source, prog, multiVoice);
    const prevFirst = same.outputs?.[0] || [];
    const ops = replaceOutputs(s, same, path, t, p, prog, notes,
      subtract(pat.notes, prevFirst), evaluated.outputs);
    return { ops, result: evaluated.result, program: prog, multiVoice, error: '' };
  }
  const separate = a.separateVoices !== false;
  const { result, voices, outputs } = evaluate(s, t, p, source, prog, separate);
  const multiVoice = outputs.length > 1;
  const first = outputs[0] || [];
  const sorted = TT.sortNotes(notes.map(n => ({ ...n, l: n.l ?? 1 })));
  const shared = notes.length === first.length && sorted.every((x, i) => {
    const f = first[i];
    return !!f && x.n === f.n && TT.startOf(x) === TT.startOf(f);
  });
  for (const lk of existing) {
    const lkFrom = lk.sourceFrom ?? 0;
    const lkTo = lk.sourceTo ?? pat.len;
    if (fromStep >= lkTo || toStep <= lkFrom) continue;
    if (!isTransformLink(lk) || !shared || !multiVoice || lk.program.id === prog.id ||
        lkFrom !== fromStep || lkTo !== toStep) {
      throw new Error('Remove the current transform or Write notes first');
    }
  }
  if (s.tracks.length + outputs.length - 1 > A.maxTracks()) throw new Error('No room for more tracks');
  const merged = rest.concat(first);
  checkOverlap(pat, merged, tr.mode);
  const bar = barStepsOf(s);
  const targetLen = Math.max(lengthFor(merged, pat.len, bar),
    ...outputs.map(ns => lengthFor(ns, pat.len, bar)));
  /** @type {Path} */
  const path = ['tracks', t, 'patterns', p];
  const ops = writeNotes(pat, path, merged, targetLen);
  const targets = [t];
  let origName = '';
  /** @type {Partial<TransformLink>} */
  const undo = {};
  const voicesMade = [];
  if (multiVoice) {
    /** @type {NonNullable<SongScoreMeta['clefs']>} */
    const clefs = { ...s.score?.clefs };
    for (let i = 0; i < voices.length; i++) {
      const v = voices[i] ?? (i + 1);
      const ti = i ? s.tracks.length + i - 1 : t;
      if (i) {
        const added = makeVoiceTrack(s, t, v - 1, targetLen);
        added.div = tr.div ?? 1;
        const addedPat = added.patterns[0];
        if (addedPat) addedPat.notes = outputs[i] || [];
        voicesMade.push(voiceSettings(added));
        targets.push(ti);
        ops.push(O.insert(['tracks'], ti, added));
      } else if (prog.id === 'fugue-4' && /^(KEYS|TRACK [0-9]+)$/.test(tr.name)) {
        origName = tr.name;
        ops.push(O.set(['tracks', t, 'name'], VOICE_TRACK_NAMES[v - 1] || 'Soprano'));
      }
      if (!clefs['t' + ti]) {
        clefs['t' + ti] = [v === 4 ? { staff: 1, sign: 'F', line: 4 } :
          { staff: 1, sign: 'G', line: 2, ...(v === 3 ? { octaveChange: -1 } : {}) }];
      }
    }
    if (!s.score?.clefs?.['t' + t]) undo.addedClef = clefs['t' + t];
    undo.voicesMade = voicesMade;
    ops.push(O.set(['score'], { ...s.score, clefs }));
    const placed = (s.scenes[0]?.pats[t] ?? -1) >= 0;
    if (!placed && s.scenes[0]) undo.placedIn = s.scenes[0].id;
    s.scenes.forEach((sc, i) => {
      const pats = sc.pats.slice();
      if (!placed && !i && (pats[t] ?? -1) < 0) pats[t] = p;
      for (const ti of targets.slice(1)) pats[ti] = pats[t] === p ? 0 : -1;
      ops.push(O.set(['scenes', i, 'pats'], pats));
    });
    const section = s.sections.findIndex(sec =>
      s.scenes.some(sc => sc.id === sec.scene && sc.pats[t] === p));
    const k = placed ? section : 0;
    const secAtK = s.sections[k];
    if (secAtK && secAtK.bars * 16 < targetLen) {
      undo.extension = { k, scene: secAtK.scene, bars: secAtK.bars, to: Math.ceil(targetLen / 16) };
      ops.push(O.set(['sections', k, 'bars'], undo.extension.to));
    }
  }
  const state = { program: prog, live: 1, sourceFrom: fromStep, sourceTo: toStep, origLen: pat.len, outputs,
    ...(a.seed == null ? {} : { seed: a.seed }) };
  if (multiVoice || existing.length) {
    /** @type {TransformLink} */
    const link = {
      ...state, ...undo, id: uniqueId(links, 'lk-' + t + '-' + p + '-' + fromStep + '-' + prog.id),
      sourceTrack: t, sourcePattern: p, targetTracks: targets, baseNotes: notes,
      ...(origName ? { origName } : {}),
    };
    ops.push(O.set(['transformLinks'], [...links, link]));
  } else {
    ops.push(O.set([...path, 'transform'], { ...state, sourceNotes: notes }));
  }
  return { ops, result, program: prog, targetLen, multiVoice, error: '' };
}

/** @param {readonly { id: string }[]} list @param {string} name */
function uniqueId(list, name) {
  const base = name.slice(0, 58);
  let id = base, i = 1;
  while (list.some(item => item.id === id)) id = base + '-' + ++i;
  return id;
}

/** Rebuild from the saved input. Edits to a visible subject replace only that input.
 * @param {Song} s @param {Song} was @param {StoredTransform} state @param {Path} path
 * @param {number} t @param {number} p @param {TransformProgram} program @returns {Op[]} */
function refresh(s, was, state, path, t, p, program) {
  const old = was.tracks[t]?.patterns[p], pat = s.tracks[t]?.patterns[p];
  // Only edit an existing binding. A replacement or copied pattern already
  // carries its own input/output pair, independent of the previous occupant.
  if (!old || !pat || !O.equal(O.get(was, path), state)) return [];
  const isLink = isTransformLink(state);
  const fromStep = state.sourceFrom ?? 0, toStep = state.sourceTo ?? pat.len;
  const previous = state.outputs?.[0];
  const base = isLink ? (state.baseNotes || []) : (state.sourceNotes || []);
  const changed = old.notes !== pat.notes && !O.equal(old.notes, pat.notes);
  const programChanged = program !== state.program;
  const beforeObj = O.get(was, path);
  const before = beforeObj && typeof beforeObj === 'object'
    ? (isLink ? beforeObj.baseNotes : beforeObj.sourceNotes)
    : undefined;
  const inputChanged = before !== base && !O.equal(before, base);
  if (!changed && !programChanged && !inputChanged) return [];
  if ('fragment' in state && state.fragment) {
    if (changed) throw new Error('Remove the copied transform or Write notes before editing its result');
    return [];
  }
  if (!previous) throw new Error('Write out the old program first');
  let notes = base, outside = pat.notes;
  if (changed) {
    const rest = subtract(old.notes, previous);
    // An edit confined to unselected notes is outside this program, even in the same bar.
    if (rest.length && pat.notes.length <= old.notes.length &&
        previous.every(x => pat.notes.some(y => O.equal(x, y)))) return [];
    const matches = (/** @type {Note} */ x, /** @type {Note} */ y) =>
      x.s === y.s && x.n === y.n && (x.vc || 1) === (y.vc || 1);
    const visible = previous.filter(x => base.some(y => matches(x, y)));
    const direct = previous.length === base.length;
    const subject = direct ? previous : visible;
    const derived = subtract(previous, subject);
    const candidates = pat.notes.filter(x =>
      (x.s >= fromStep && x.s < toStep && (direct || (x.vc || 1) === 1)) ||
      subject.some(y => matches(x, y)));
    const chosen = candidates.filter(x =>
      !rest.some(y => O.equal(x, y)) && !derived.some(y => O.equal(x, y)));
    if (O.equal(chosen, subject)) return [];
    // A velocity or spelling edit must not apply the pitch change a second time.
    // Copy only fields the musician changed back to the saved input.
    const input = direct ? TT.sortNotes(base.map(n => ({ ...n, l: n.l ?? 1 }))) : [];
    notes = direct ? chosen.map(x => {
      const i = previous.findIndex(y => matches(x, y));
      const inp = input[i];
      const prior = previous[i];
      if (i < 0 || !inp || !prior) return x;
      /** @type {Note} */
      const original = { ...inp };
      for (const field of new Set([...Object.keys(prior), ...Object.keys(x)])) {
        const xv = Reflect.get(x, field);
        const pv = Reflect.get(prior, field);
        if (O.equal(xv, pv)) continue;
        if (field in x) Reflect.set(original, field, xv);
        else Reflect.deleteProperty(original, field);
      }
      return original;
    }) : chosen;
    outside = subtract(pat.notes, [...chosen, ...derived]);
  } else outside = subtract(pat.notes, previous);

  const source = { notes, fromStep, toStep };
  const targets = isLink ? state.targetTracks : [t];
  const { outputs } = evaluate(s, t, p, source, program, targets.length > 1);
  return replaceOutputs(s, state, path, t, p, program, notes, outside, outputs);
}

/** @param {StoredTransform} state @returns {TransformSource} */
function sourceOf(state) {
  return {
    notes: isTransformLink(state) ? (state.baseNotes || []) : state.sourceNotes,
    fromStep: state.sourceFrom ?? 0,
    toStep: state.sourceTo ?? 0,
    rest: [],
  };
}

/** @param {Song} s @param {StoredTransform} state @param {Path} path @param {number} t
 * @param {number} p @param {TransformProgram} program @param {Note[]} notes
 * @param {Note[]} outside @param {Note[][]} outputs @returns {Op[]} */
function replaceOutputs(s, state, path, t, p, program, notes, outside, outputs) {
  const isLink = isTransformLink(state);
  const targets = isLink ? state.targetTracks : [t];
  const key = isLink ? 'baseNotes' : 'sourceNotes';
  if (notes.length && outputs.length !== targets.length) {
    throw new Error('Write out the program before changing the number of voices');
  }
  while (outputs.length < targets.length) outputs.push([]);
  /** @type {Op[]} */
  const ops = [];
  for (let i = 0; i < targets.length; i++) {
    const ti = targets[i];
    if (ti == null) continue;
    const tr = s.tracks[ti];
    const pi = i ? 0 : p;
    const dest = tr?.patterns[pi];
    if (!tr || !dest) continue;
    const keep = i ? subtract(dest.notes, state.outputs?.[i] || []) : outside;
    const merged = keep.concat(outputs[i] || []);
    checkOverlap(dest, merged, tr.mode);
    const len = lengthFor(merged, dest.len, barStepsOf(s));
    ops.push(...writeNotes(dest, ['tracks', ti, 'patterns', pi], merged, len));
  }
  ops.push(O.set(path, { ...state, [key]: notes, program, outputs }));
  return ops;
}

/** One document transaction for every affected link. Unrelated patterns do no musical work. */
A.transformSyncRule = (was, song, ops = []) => {
  if (!was || ops.some(op => !op.path.length || op.path[0] === 'transformLinks' || op.path.at(-1) === 'transform')) return null;
  /** @type {Op[]} */
  const follow = [];
  let draft = song;
  const update = (/** @type {StoredTransform | null | undefined} */ state, /** @type {Path} */ path,
    /** @type {number} */ t, /** @type {number} */ p) => {
    if (!state?.live) return;
    const id = state.program.id;
    const saved = (/** @type {Song} */ s) => s.transforms?.find(x => x.id === id);
    const next = was.transforms !== song.transforms && !O.equal(saved(was), saved(song)) && saved(song);
    const program = next && state.seed != null ? { ...next, seed: state.seed } : next;
    const more = refresh(draft, was, state, path, t, p, program || state.program);
    if (!more.length) return;
    follow.push(...more);
    draft = O.applyAll(draft, more);
  };
  try {
    (song.transformLinks || []).forEach((lk, i) =>
      update(lk, ['transformLinks', i], lk.sourceTrack, lk.sourcePattern ?? 0));
    song.tracks.forEach((tr, t) => {
      if (tr === was.tracks[t] && was.transforms === song.transforms) return;
      tr.patterns.forEach((pat, p) =>
        update(pat.transform, ['tracks', t, 'patterns', p, 'transform'], t, p));
    });
  } catch (error) {
    return { no: String(error) };
  }
  return follow.length ? follow : null;
};

/** @param {TransformLink} lk @param {number} t @param {number} p */
function attached(lk, t, p) {
  return belongs(lk, t, p) || (lk.sourceTrack !== t && !p && lk.targetTracks.includes(t));
}

/** Audition keys follow document clip identities and link IDs.
 * Switching original/transformed changes playback only — never mutates the song or undo history.
 * @type {Set<string>} */
const bypassed = new Set();
// checkSong runs before the first audition. Reading the document here loads every transform at startup.
/** @type {number | undefined} */
let auditionSong;
function checkSong() {
  const now = Doc.standing().song;
  if (now === auditionSong) return;
  auditionSong = now;
  bypassed.clear();
  M.txPlayed = undefined;
}
Doc.listeners.push(() => {
  checkSong();
  if (!bypassed.size) return;
  const active = new Set((M.song.transformLinks || []).map(l => 'link:' + l.id));
  M.song.tracks.forEach((tr, t) => tr.patterns.forEach((pat, p) => {
    if (pat.transform?.live) active.add(clipKey(t, p));
  }));
  for (const key of bypassed) if (!active.has(key)) bypassed.delete(key);
  if (!bypassed.size) M.txPlayed = undefined;
});
const clipKey = (/** @type {number} */ t, /** @type {number} */ p) =>
  'clip:' + Doc.whos()[t]?.patterns[p];

/** @param {number} t @param {number} p @param {string} [id] */
function isOriginal(t, p, id) {
  checkSong();
  if (id && id !== 'pattern') return bypassed.has('link:' + id);
  return bypassed.has(clipKey(t, p)) || (!id && !!M.song.transformLinks?.some(l =>
    attached(l, t, p) && bypassed.has('link:' + l.id)));
}

/** @param {number} t @param {number} p @param {boolean} on @param {string} [id] */
function setOriginal(t, p, on, id) {
  checkSong();
  const key = id && id !== 'pattern' ? 'link:' + id : clipKey(t, p);
  if (on) {
    bypassed.add(key);
    if (!id) for (const lk of M.song?.transformLinks || []) {
      if (attached(lk, t, p)) bypassed.add('link:' + lk.id);
    }
  } else {
    bypassed.delete(key);
    if (!id) {
      for (const lk of (M.song?.transformLinks || [])) {
        if (attached(lk, t, p)) bypassed.delete('link:' + lk.id);
      }
    }
  }
  M.txPlayed = bypassed.size ? transformPlayed : undefined;
  if (typeof M.commit === 'function') M.commit();
}

/** @param {number} t @param {number} p @param {string} [id] */
function clearOriginal(t, p, id) {
  setOriginal(t, p, false, id);
}

// Only bars still owned by the link are borrowed. A manual resize wins.
/** @param {Song} song @param {TransformLink} link */
function borrowed(song, link) {
  const ext = link.extension, sec = ext && song.sections[ext.k];
  return ext && sec?.scene === ext.scene && sec.bars === ext.to ? ext : null;
}

/** Build a non-mutating playback copy of `song` with any audition-bypassed transforms restored to original.
 * @param {Song} song @returns {Song} */
function transformPlayed(song) {
  checkSong();
  if (!bypassed.size || !song?.tracks || song.id !== M.song?.id) return song;
  /** @type {Track[] | null} */
  let tracks = null;
  let sections = song.sections;
  const ensureTracks = () => (tracks ||= song.tracks.slice());
  /** @param {number} ti @param {number} pi @param {Pattern} nextPat */
  const putPat = (ti, pi, nextPat) => {
    const list = ensureTracks();
    const tr = list[ti];
    if (!tr) return;
    const pats = tr.patterns.slice();
    pats[pi] = nextPat;
    list[ti] = { ...tr, patterns: pats };
  };
  /** @param {Pattern} pat @param {StoredTransform} state @param {boolean} canShrink */
  const restorePatCopy = (pat, state, canShrink) => {
    const written = state.outputs?.[0];
    if (!written) return pat;
    let notes;
    try { notes = restoredNotes(pat.notes, state); } catch { return pat; }
    const len = canShrink && state.origLen
      ? lengthFor(notes, state.origLen, barStepsOf(song))
      : pat.len;
    return { ...pat, len, notes, lanes: resizedLanes(pat, len) || pat.lanes };
  };

  song.tracks.forEach((tr, t) => {
    tr.patterns.forEach((pat, p) => {
      const st = pat.transform;
      if (!st?.live || !st.outputs || !isOriginal(t, p, 'pattern')) return;
      const hasOtherLink = (song.transformLinks || []).some(lk => lk.live && belongs(lk, t, p) && !isOriginal(t, p, lk.id));
      putPat(t, p, restorePatCopy(pat, st, !hasOtherLink));
    });
  });

  for (const lk of (song.transformLinks || [])) {
    if (!lk?.live || !lk.outputs) continue;
    const srcT = lk.sourceTrack, srcP = lk.sourcePattern ?? 0;
    if (!isOriginal(srcT, srcP, lk.id)) continue;
    const ext = borrowed(song, lk);
    if (ext) sections = sections.map((sec, k) => k === ext.k ? { ...sec, bars: ext.bars } : sec);
    const curTr = (tracks || song.tracks)[srcT];
    const curPat = curTr?.patterns[srcP];
    if (curPat) {
      const hasOther = (song.transformLinks || []).some(o => o !== lk && o.live && belongs(o, srcT, srcP) && !isOriginal(srcT, srcP, o.id));
      putPat(srcT, srcP, restorePatCopy(curPat, lk, !hasOther));
    }
    for (let i = 1; i < lk.targetTracks.length; i++) {
      const ti = lk.targetTracks[i];
      if (ti == null) continue;
      const dTr = (tracks || song.tracks)[ti];
      const dPat = dTr?.patterns[0];
      const written = lk.outputs[i];
      if (!dPat || !written) continue;
      const kept = subtract(dPat.notes, written, true);
      putPat(ti, 0, { ...dPat, notes: kept });
    }
  }
  return tracks ? { ...song, tracks, sections } : song;
}

/** List all live transforms attached to `(t, p)` (pattern transform and any transformLinks).
 * @param {Song | null | undefined} s @param {number} t @param {number} [p] */
function attachedFor(s, t, p = s?.tracks[t]?.cur ?? 0) {
  /** @type {Array<{ id: string; kind: 'pattern' | 'link'; state: StoredTransform; label: string }>} */
  const out = [];
  const pat = s?.tracks[t]?.patterns[p];
  if (pat?.transform?.live) {
    out.push({ id: 'pattern', kind: 'pattern', state: pat.transform, label: pat.transform.program.name });
  }
  for (const lk of (s?.transformLinks || [])) {
    if (lk?.live && attached(lk, t, p)) {
      out.push({ id: lk.id, kind: 'link', state: lk, label: lk.program.name });
    }
  }
  return out;
}

/** Store the generated settings separately from the notes, which can
 * regenerate. Ignore only the current playback cursor and clip identity.
 * @param {Track} tr */
function voiceSettings(tr) {
  const { cur, patterns, ...settings } = tr;
  return { ...settings, patterns: patterns.map(({ notes, id, ...rest }) => rest) };
}

/** Detect derived voice tracks created by a multi-voice transform that were edited by hand since.
 * @param {Song} s @param {number} t @param {number} [p] @param {string} [id] */
function editedTracks(s, t, p = s.tracks[t]?.cur ?? 0, id) {
  if (id === 'pattern') return [];
  const links = (s.transformLinks || []).filter(lk =>
    lk?.live && (id ? lk.id === id : attached(lk, t, p)));
  /** @type {Array<{ t: number; name: string }>} */
  const edited = [];
  const seen = new Set();
  for (const lk of links) {
    for (let i = 1; i < lk.targetTracks.length; i++) {
      const ti = lk.targetTracks[i];
      if (ti == null || seen.has(ti)) continue;
      const tr = s.tracks[ti];
      if (!tr) continue;
      const expected = lk.outputs?.[i] || [];
      const pat0 = tr.patterns[0];
      const settings = lk.voicesMade?.[i - 1];
      const changed = !pat0 || !O.equal(pat0.notes.map(M.note), expected.map(M.note)) ||
        (settings && !O.equal(voiceSettings(tr), settings)) ||
        tr.patterns.some((q, pi) => pi > 0 && q.notes.length > 0) ||
        (pat0.mangles?.length || 0) > 0 || (pat0.subs?.length || 0) > 0 ||
        (tr.clips?.length || 0) > 0;
      if (changed) {
        seen.add(ti);
        edited.push({ t: ti, name: tr.name || ('Track ' + (ti + 1)) });
      }
    }
  }
  return edited;
}

// A later trim reads the full sources behind the visible spans. Release
// their bindings in the same operation as the visible pattern's.
/** @param {Pattern} pat @param {number} t @param {number} p @param {boolean} restore @returns {Op[]} */
function releasePattern(pat, t, p, restore) {
  const ops = [O.set(['tracks', t, 'patterns', p, 'transform'], null)];
  pat.srcs?.forEach((src, i) => {
    if (!src.transform?.live) return;
    const { transform, ...music } = src;
    if (restore) music.notes = restoredNotes(music.notes, transform);
    ops.push(O.set(['tracks', t, 'patterns', p, 'srcs', i], music));
  });
  return ops;
}

/** Build atomic ops to remove transform(s) on `(t, p)` (or `a.id`), restoring original notes and removing created tracks.
 * @param {Song} s @param {TransformRemoveArgs} [a] */
function buildRemoveOps(s, a = {}) {
  try {
    const t = a.t ?? A.U?.track ?? 0;
    const tr = s.tracks[t];
    const p = a.p ?? tr?.cur ?? 0;
    const pat = tr?.patterns[p];
    const removePat = (!a.id || a.id === 'pattern') && !!pat?.transform?.live;
    const targetLinks = (s.transformLinks || []).filter(lk =>
      lk?.live && (a.id ? lk.id === a.id : attached(lk, t, p)));
    if (!removePat && !targetLinks.length) {
      return { ops: [], error: 'No live transform is attached here', edited: [] };
    }
    const edited = editedTracks(s, t, p, a.id);
    /** @type {Op[]} */
    const ops = [];
    let draft = s;
    const step = (/** @type {Op[]} */ more) => {
      if (!more.length) return;
      ops.push(...more);
      draft = O.applyAll(draft, more);
    };
    /** @param {number} srcT @param {number} srcP @param {StoredTransform} state @param {boolean} hasRemaining */
    const restoreSource = (srcT, srcP, state, hasRemaining) => {
      const curPat = draft.tracks[srcT]?.patterns[srcP];
      if (!curPat) return;
      let restored;
      try {
        restored = restoredNotes(curPat.notes, state);
      } catch (err) {
        if (!a.force) throw err;
        const fromS = state.sourceFrom ?? 0;
        const toS = state.sourceTo ?? curPat.len;
        restored = curPat.notes.filter(x => x.s < fromS || x.s >= toS).concat(sourceOf(state).notes);
      }
      const baseLen = !hasRemaining && state.origLen ? state.origLen : curPat.len;
      const len = lengthFor(restored, baseLen, barStepsOf(draft));
      step(writeNotes(curPat, ['tracks', srcT, 'patterns', srcP], restored, len, true));
    };

    const removeLinkIds = new Set(targetLinks.map(lk => lk.id));
    if (removePat && pat?.transform) {
      const hasOther = (draft.transformLinks || []).some(lk => lk.live && !removeLinkIds.has(lk.id) && belongs(lk, t, p));
      restoreSource(t, p, pat.transform, hasOther);
      step(releasePattern(pat, t, p, true));
    }
    for (const lk of targetLinks) {
      const srcT = lk.sourceTrack, srcP = lk.sourcePattern ?? 0;
      const hasOther = (draft.transformLinks || []).some(o => o.live && !removeLinkIds.has(o.id) && belongs(o, srcT, srcP)) ||
        !!draft.tracks[srcT]?.patterns[srcP]?.transform?.live;
      restoreSource(srcT, srcP, lk, hasOther);
      const ext = borrowed(draft, lk);
      if (ext) {
        step([O.set(['sections', ext.k, 'bars'], ext.bars)]);
      }
      if (lk.placedIn) {
        const i = draft.scenes.findIndex(sc => sc.id === lk.placedIn);
        if (draft.scenes[i]?.pats[srcT] === srcP) step([O.set(['scenes', i, 'pats', srcT], -1)]);
      }
      if (lk.addedClef && O.equal(draft.score?.clefs?.['t' + srcT], lk.addedClef)) {
        const clefs = { ...draft.score?.clefs };
        delete clefs['t' + srcT];
        step([O.set(['score', 'clefs'], clefs)]);
      }
      if (lk.origName && draft.tracks[srcT]?.name === VOICE_TRACK_NAMES[0]) {
        step([O.set(['tracks', srcT, 'name'], lk.origName)]);
      }
    }
    if (targetLinks.length) {
      const keptLinks = (draft.transformLinks || []).filter(lk => !removeLinkIds.has(lk.id));
      step([O.set(['transformLinks'], keptLinks)]);
      if (!a.keepTracks) {
        const stillUsed = new Set(keptLinks.flatMap(lk => lk.targetTracks));
        const toDrop = [...new Set(targetLinks.flatMap(lk => lk.targetTracks.slice(1)))]
          .filter(ti => ti != null && !stillUsed.has(ti) && draft.tracks[ti])
          .sort((x, y) => y - x);
        for (const ti of toDrop) {
          step(E.removeTrack(draft, ti));
        }
      }
    }
    return { ops, error: '', edited };
  } catch (error) {
    return { ops: [], error: error instanceof Error ? error.message : String(error), edited: [] };
  }
}

// A whole subject can change home. When the last placement moves,
// return the old slot to its pre-Apply state and transfer the voices.
// Copies, partial windows and separately played originals stay independent.
/** @param {Song} s @param {[number, number]} home @param {number} t @param {number} p @returns {Op[]} */
function moveBinding(s, home, t, p) {
  const [from, pi] = home;
  if (from === t || s.scenes.some(sc => sc.pats[from] === pi)) return [];
  const bindings = attachedFor(s, from, pi), state = bindings[0]?.state;
  if (bindings.length !== 1 || !state || !isTransformLink(state) || !belongs(state, from, pi) ||
      state.targetTracks.includes(t) || !s.tracks[t]?.patterns[p]?.transform?.fragment) return [];
  const links = s.transformLinks || [];
  const { extension, ...old } = state;
  const unplaced = { ...s, transformLinks: links.map(l => l === state ? old : l) };
  const release = buildRemoveOps(unplaced, { t: from, p: pi, id: state.id, keepTracks: true });
  if (release.error) throw new Error(release.error);
  const { origName, addedClef, placedIn, ...moved } = state;
  const next = { ...moved, sourceTrack: t, sourcePattern: p, targetTracks: [t, ...state.targetTracks.slice(1)] };
  return [...release.ops, O.set(['tracks', t, 'patterns', p, 'transform'], null),
    O.set(['transformLinks'], links.map(l => l === state ? next : l))];
}

// Shared workspace helpers on S88App.transforms
A.transforms = {
  current: null,
  bypassed,
  isOriginal,
  setOriginal,
  clearOriginal,
  playedSong: transformPlayed,
  portable, restoredNotes, moveBinding,
  attachedFor,
  editedTracks,
  buildRemoveOps,
  resolve: resolveProgram,
  ctxOf,
  readSourceNotes,
  scoreSelection,
  buildApplyOps,
  schemaNote,
  lengthFor,
  inputOf,
  previewInput(s, t, p, a = {}) {
    const link = A.transforms.activeLinkFor(s, t, p);
    const state = link || s.tracks[t]?.patterns[p]?.transform;
    if (state?.outputs && a.notes == null && a.fromBar == null && a.fromStep == null) {
      const srcT = isTransformLink(state) ? state.sourceTrack : t;
      const srcP = isTransformLink(state) ? (state.sourcePattern ?? p) : p;
      return inputOf(s, srcT, srcP, sourceOf(state));
    }
    return inputOf(s, t, p, readSourceNotes(s, t, p, a));
  },
  project,
  valid,
  allPrograms(s) {
    const saved = Array.isArray(s?.transforms) ? s.transforms.map(T.normalize) : [];
    const seen = new Set(saved.map(p => p.id));
    return saved.concat(T.PRESETS.filter(p => !seen.has(p.id)));
  },
  activeLinkFor(s, t, p = s?.tracks[t]?.cur ?? 0) {
    return (s?.transformLinks || []).find(lk => lk && lk.live && attached(lk, t, p)) || null;
  },
  preview(a) {
    if (Doc.tried) Doc.tried();
    const built = buildApplyOps(M.song, a);
    if (built.ops.length && built.program) {
      Doc.dispatch(built.ops, { label: 'Preview ' + built.program.name, trial: true });
    }
    return built;
  },
};

// ========================================================================= Command graph definitions (transform.*)

C.defs('notes', [
  {
    id: 'transform.make',
    label: 'New transform',
    tip: 'Create a new transformation program, blank or from a preset',
    icon: 'tx:program',
    args: { name: 'str?', preset: 'str?', rows: 'int?', cols: 'int?' },
    writes: ['transforms'],
    example: { name: 'My fugue', preset: 'fugue-4' },
    gen: (_c, r) => ({ name: 'Walk ' + Math.floor(r() * 100), preset: T.PRESETS[Math.floor(r() * T.PRESETS.length)]?.id }),
    run: (c, a) => {
      const base = a.preset ? (T.preset(a.preset) || T.empty(a.name || a.preset, a.rows || 2, a.cols || 4)) : T.empty(a.name || 'New transform', a.rows || 2, a.cols || 4);
      const prog = T.normalize({
        ...base,
        id: a.name ? ('tx-' + String(a.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) : base.id,
        name: a.name || base.name,
        rows: a.rows || base.rows,
        cols: a.cols || base.cols,
      });
      if (a.preset && !T.preset(a.preset)) return false;
      prog.id = uniqueId(c.s.transforms || [], prog.id);
      if (!Doc.dispatch(upsertProgramOps(c.s, prog), { label: 'New transform' })) return false;
      A.transforms.current = prog;
      return prog;
    },
  },
  {
    id: 'transform.open',
    label: 'Open transform',
    tip: 'Open a saved program, built-in preset, or SPL transform script',
    icon: 'tx:program',
    args: { id: 'str?', preset: 'str?', spl: 'str?' },
    example: { preset: 'fugue-4' },
    when: (_c, a) => !!(a.id || a.preset || a.spl || T.PRESETS.length),
    whyNot: () => 'Name a preset, saved program id, or SPL text to open',
    gen: (_c, r) => ({ preset: T.PRESETS[Math.floor(r() * T.PRESETS.length)]?.id }),
    run: (c, a) => {
      const prog = resolveProgram(c.s, a);
      if (!prog || !valid(c.s, prog)) return false;
      A.transforms.current = prog;
      return prog;
    },
  },
  {
    id: 'transform.save',
    label: 'Save transform',
    tip: 'Save a transformation program in the song and return its SPL',
    icon: 'save',
    args: { name: 'str?', id: 'str?', program: 'obj?' },
    writes: ['transforms'],
    example: { name: 'My canon' },
    gen: c => (A.transforms.current || c.s.transforms?.length ? { name: 'Saved walk' } : null),
    run: (c, a) => {
      const cur = resolveProgram(c.s, a.program ? a : {});
      if (!cur) return false;
      const prog = T.normalize({
        ...cur,
        id: a.id || (a.name ? 'tx-' + String(a.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : cur.id),
        name: a.name || cur.name,
      });
      if (!a.id && a.name === cur.name && c.s.transforms?.some(x => x.id === cur.id)) {
        prog.id = cur.id;
      } else if (!a.id && prog.id !== cur.id) {
        prog.id = uniqueId(c.s.transforms || [], prog.id);
      }
      if (!valid(c.s, prog)) return false;
      if (!Doc.dispatch(upsertProgramOps(c.s, prog), { label: 'Save transform' })) return false;
      A.transforms.current = prog;
      return { program: prog, spl: T.toSpl(prog) };
    },
  },
  {
    id: 'transform.tile.add',
    label: 'Add transform tile',
    tip: 'Place a transformation tile at a grid cell',
    icon: 'plus',
    args: { id: 'str?', r: 'int', c: 'int', tile: 'str', params: 'obj?', down: 'bool?', up: 'bool?' },
    writes: ['transforms'],
    example: { r: 0, c: 0, tile: 'invert' },
    when: (_c, a) => !!TT.get(a.tile),
    whyNot: (_c, a) => 'Unknown transform tile "' + a.tile + '"',
    gen: (c, r) => {
      const p = c.s.transforms?.[0];
      return p ? { id: p.id, r: Math.floor(r() * (p.rows || 2)), c: Math.floor(r() * (p.cols || 4)), tile: 'invert' } : null;
    },
    run: (c, a) => editProgram(c.s, a, p => T.addTile(p, a.r, a.c, a.tile, a.params || {}, { down: !!a.down, up: !!a.up }), 'Add ' + a.tile + ' tile'),
  },
  {
    id: 'transform.tile.move',
    label: 'Move transform tile',
    tip: 'Move a tile to another grid cell',
    icon: 'right',
    args: { id: 'str?', r: 'int', c: 'int', toR: 'int', toC: 'int' },
    writes: ['transforms'],
    example: { r: 0, c: 0, toR: 0, toC: 1 },
    when: (c, a) => !!T.cellAt(resolveProgram(c.s, a) || {}, a.r, a.c),
    whyNot: () => 'No tile at the source cell to move',
    gen: (c, r) => {
      const p = c.s.transforms?.find(x => x.cells?.length);
      if (!p) return null;
      const cell = p.cells[Math.floor(r() * p.cells.length)];
      if (!cell) return null;
      return { id: p.id, r: cell.r, c: cell.c, toR: Math.floor(r() * (p.rows || 2)), toC: Math.floor(r() * (p.cols || 4)) };
    },
    run: (c, a) => editProgram(c.s, a, p => T.moveTile(p, a.r, a.c, a.toR, a.toC), 'Move transform tile'),
  },
  {
    id: 'transform.tile.remove',
    label: 'Remove transform tile',
    tip: 'Remove a tile from the transformation grid',
    icon: 'trash',
    args: { id: 'str?', r: 'int', c: 'int' },
    writes: ['transforms'],
    example: { r: 0, c: 0 },
    when: (c, a) => !!T.cellAt(resolveProgram(c.s, a) || {}, a.r, a.c),
    whyNot: () => 'No tile at that grid cell',
    gen: (c, r) => {
      const p = c.s.transforms?.find(x => x.cells?.length);
      if (!p) return null;
      const cell = p.cells[Math.floor(r() * p.cells.length)];
      if (!cell) return null;
      return { id: p.id, r: cell.r, c: cell.c };
    },
    run: (c, a) => editProgram(c.s, a, p => T.removeTile(p, a.r, a.c), 'Remove transform tile'),
  },
  {
    id: 'transform.tile.set',
    label: 'Set tile setting',
    tip: 'Change a tile parameter, bypass, mute, or branch connector',
    icon: 'gear',
    args: { id: 'str?', r: 'int', c: 'int', key: 'str?', value: 'any?', params: 'obj?', bypass: 'bool?', mute: 'bool?', down: 'bool?', up: 'bool?' },
    writes: ['transforms'],
    example: { r: 0, c: 0, bypass: true },
    when: (c, a) => !!T.cellAt(resolveProgram(c.s, a) || {}, a.r, a.c),
    whyNot: () => 'No tile at that grid cell',
    gen: (c, r) => {
      const p = c.s.transforms?.find(x => x.cells?.length);
      if (!p) return null;
      const cell = p.cells[Math.floor(r() * p.cells.length)];
      if (!cell) return null;
      return { id: p.id, r: cell.r, c: cell.c, bypass: r() < 0.5 };
    },
    run: (c, a) => editProgram(c.s, a, p => T.setTile(p, a.r, a.c, a), 'Edit transform tile'),
  },
  {
    id: 'transform.branch',
    label: 'Branch down',
    tip: 'Send the same notes down into a parallel row below',
    icon: 'tx:split',
    args: { id: 'str?', r: 'int', c: 'int', on: 'bool?' },
    writes: ['transforms'],
    example: { r: 0, c: 0, on: true },
    gen: (c, r) => {
      const p = c.s.transforms?.[0];
      return p ? { id: p.id, r: 0, c: Math.floor(r() * (p.cols || 4)), on: r() < 0.5 } : null;
    },
    run: (c, a) => editProgram(c.s, a, p => T.toggleBranch(p, a.r, a.c, a.on), 'Branch transform'),
  },
  {
    id: 'transform.join',
    label: 'Join branch',
    tip: 'Join a branch row back up into the row above',
    icon: 'tx:join',
    args: { id: 'str?', r: 'int', c: 'int', on: 'bool?' },
    writes: ['transforms'],
    example: { r: 1, c: 2, on: true },
    when: (_c, a) => Number(a.r) >= 1,
    whyNot: () => 'Choose a row below row 0 to join upward',
    gen: (c, r) => {
      const p = c.s.transforms?.find(x => (x.rows || 2) >= 2);
      return p ? { id: p.id, r: 1, c: Math.floor(r() * (p.cols || 4)), on: r() < 0.5 } : null;
    },
    run: (c, a) => editProgram(c.s, a, p => T.toggleJoin(p, a.r, a.c, a.on), 'Join transform branch'),
  },
  // (the sheet, the ear and the score have it; Undo, the file and the other windows do not: os/doc/store.js, what is only tried)
  {
    id: 'transform.try',
    label: 'Try transform',
    tip: 'Hear and see a transformation in the song without keeping it. off: take it away again. Apply keeps it',
    icon: 'tx:program',
    args: { id: 'str?', preset: 'str?', program: 'obj?', spl: 'str?', t: 'int?', p: 'int?', fromBar: 'int?', toBar: 'int?', notes: 'list?', live: 'bool?', separateVoices: 'bool?', seed: 'int?', off: 'bool?' },
    writes: [], tries: { off: true },
    examples: [{ say: 'Try a fugue of four voices', args: { preset: 'fugue-4', live: true } }, { say: 'Take it off', args: { off: true } }],
    when: (c, a) => !!a.off || a.notes ? !!a.off || a.notes.length > 0 : !!c.s.tracks[a.t ?? c.t]?.patterns[a.p ?? c.s.tracks[a.t ?? c.t].cur]?.notes.length,
    whyNot: () => 'Choose a track with notes first',
    gen: () => ({ off: true }),
    run: (c, a) => {
      if (a.off) { Doc.tried(); return true; }
      const built = A.transforms.preview({ ...a, t: a.t ?? c.t });
      if (!built.error && built.ops.length) return /** @type {any} */ (built);
      Doc.onRefused?.(built.error); return false;
    },
  },
  {
    id: 'transform.apply',
    label: 'Apply transform',
    tip: 'Run a transformation program on notes, bars, or a clip and keep the original',
    icon: 'tx:program',
    args: { id: 'str?', preset: 'str?', program: 'obj?', spl: 'str?', t: 'int?', p: 'int?', fromBar: 'int?', toBar: 'int?', notes: 'list?', live: 'bool?', separateVoices: 'bool?', seed: 'int?' },
    writes: ['tracks', 'scenes.*.pats', 'sections.*.bars', 'score', 'transformLinks', 'automation'],
    example: { preset: 'fugue-4', live: true },
    when: (c, a) => { const t = a.t ?? c.t, tr = c.s.tracks?.[t]; return !!tr?.patterns[a.p ?? (t === c.t ? c.p : tr.cur || 0)]?.notes.length; },
    whyNot: () => 'Choose a track with notes first',
    needs: c => c.pat?.notes.length ? null : c.tr?.mode < 3 ? ['note.add', { notes: [{ s: 0, n: 60, l: 1 }] }] : c.s.tracks.some(x => x.mode < 3) ? ['track.select', { t: c.s.tracks.findIndex(x => x.mode < 3) }] : ['track.add', {}],
    gen: c => {
      for (const [t, tr] of c.s.tracks.entries()) {
        if (tr.mode >= 3 || tr.freeze) continue;
        const p = tr.patterns.findIndex(pat => pat.notes.length && !pat.transform);
        if (p < 0) continue;
        const args = { t, p, preset: 'canon', live: true };
        if (buildApplyOps(c.s, args).ops.length) return args;
      }
      return null;
    },
    run: (c, a) => {
      const built = buildApplyOps(c.s, { ...a, t: a.t ?? c.t });
      if (built.error || !built.ops.length || !built.program || !built.result) {
        Doc.onRefused?.(built.error);
        return false;
      }
      if (!Doc.dispatch(built.ops, { label: 'Apply ' + built.program.name })) return false;
      A.transforms.current = built.program;
      return built.result;
    },
  },
  {
    id: 'transform.writeOut',
    label: 'Write notes',
    tip: 'Make the transformed result ordinary editable notes (one undo)',
    icon: 'bake',
    args: { t: 'int?', p: 'int?', id: 'str?' },
    writes: ['tracks.*.patterns.*.transform', 'tracks.*.patterns.*.srcs', 'transformLinks'],
    example: {},
    when: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const p = a.p != null ? Number(a.p) : (tr?.cur || 0);
      const pat = tr && (tr.patterns[p] || tr.patterns[0]);
      const hasPat = (!a.id || a.id === 'pattern') && !!pat?.transform?.live;
      const hasLink = a.id !== 'pattern' && (c.s.transformLinks || []).some(lk =>
        lk.live && (a.id ? lk.id === a.id : attached(lk, t, p)));
      return hasPat || hasLink;
    },
    whyNot: () => 'No live transform is attached here',
    gen: c => {
      const t = c.s.tracks.findIndex(tr => tr.patterns.some(p => p?.transform?.live));
      const tr = c.s.tracks[t];
      if (tr) return { t, p: tr.patterns.findIndex(p => p?.transform?.live) };
      const lk = (c.s.transformLinks || []).find(x => x.live);
      return lk ? { id: lk.id } : null;
    },
    run: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const p = a.p != null ? Number(a.p) : (tr?.cur || 0);
      /** @type {Op[]} */
      const ops = [];
      if ((!a.id || a.id === 'pattern') && tr?.patterns[p]?.transform) {
        ops.push(...releasePattern(tr.patterns[p], t, p, false));
      }
      if (a.id !== 'pattern' && Array.isArray(c.s.transformLinks) && c.s.transformLinks.length) {
        const nextLinks = c.s.transformLinks.filter(lk =>
          a.id ? lk.id !== a.id : !attached(lk, t, p));
        if (nextLinks.length !== c.s.transformLinks.length) {
          ops.push(O.set(['transformLinks'], nextLinks));
        }
      }
      if (!ops.length) return false;
      const ok = Doc.dispatch(ops, { label: 'Write notes' });
      if (ok) clearOriginal(t, p, a.id);
      return ok;
    },
  },
  {
    id: 'transform.remove',
    label: 'Remove transform',
    tip: 'Take the transform off and restore the original notes and tracks (one undo)',
    icon: 'trash',
    args: { t: 'int?', p: 'int?', id: 'str?', keepTracks: 'bool?', force: 'bool?' },
    writes: E.removeTrackWrites,
    example: {},
    when: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const p = a.p != null ? Number(a.p) : (tr?.cur || 0);
      const pat = tr && (tr.patterns[p] || tr.patterns[0]);
      const hasPat = (!a.id || a.id === 'pattern') && !!pat?.transform?.live;
      const hasLink = a.id !== 'pattern' && (c.s.transformLinks || []).some(lk =>
        lk.live && (a.id ? lk.id === a.id : attached(lk, t, p)));
      return hasPat || hasLink;
    },
    whyNot: () => 'No live transform is attached here',
    gen: c => {
      const t = c.s.tracks.findIndex(tr => tr.patterns.some(p => p?.transform?.live));
      const tr = c.s.tracks[t];
      if (tr) return { t, p: tr.patterns.findIndex(p => p?.transform?.live), force: true };
      const lk = (c.s.transformLinks || []).find(x => x.live);
      return lk ? { id: lk.id, force: true } : null;
    },
    run: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const p = a.p != null ? Number(a.p) : (tr?.cur || 0);
      const edited = editedTracks(c.s, t, p, a.id);
      if (edited.length && !a.keepTracks && !a.force) {
        const names = edited.map(x => x.name).join(', ');
        window.S88Host.confirm(
          {
            title: 'Remove transform',
            text: 'Voice tracks (' + names + ') were changed by hand since. Remove the transform and those tracks too?',
            ok: 'Remove',
          },
          () => C.exec('transform.remove', { ...a, t, p, force: true }),
        );
        return 'asked';
      }
      const built = buildRemoveOps(c.s, { ...a, t, p });
      if (built.error || !built.ops.length) {
        Doc.onRefused?.(built.error);
        return false;
      }
      const ok = Doc.dispatch(built.ops, { label: 'Remove transform' });
      if (ok) clearOriginal(t, p, a.id);
      return ok;
    },
  },
  {
    id: 'transform.audition',
    label: 'Hear original or transformed',
    tip: 'Switch playback between original and transformed notes without changing the song',
    icon: 'ear',
    args: { t: 'int?', p: 'int?', id: 'str?', original: 'bool?' },
    example: { original: true },
    when: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const p = a.p != null ? Number(a.p) : (tr?.cur || 0);
      return attachedFor(c.s, t, p).length > 0;
    },
    whyNot: () => 'No live transform is attached here',
    gen: (c, r) => {
      const t = c.s.tracks.findIndex((tr, i) => attachedFor(c.s, i, tr.cur || 0).length > 0);
      const tr = t >= 0 ? c.s.tracks[t] : undefined;
      return tr ? { t, p: tr.cur || 0, original: r() < 0.5 } : null;
    },
    run: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const p = a.p != null ? Number(a.p) : (tr?.cur || 0);
      const next = a.original != null ? !!a.original : !isOriginal(t, p, a.id);
      setOriginal(t, p, next, a.id);
      return { original: next };
    },
  },
  {
    id: 'transform.check',
    label: 'Check voice leading',
    tip: 'Check output voices for parallel fifths/octaves, unprepared dissonance, crossing, and range',
    icon: 'check',
    args: { id: 'str?', preset: 'str?', program: 'obj?', t: 'int?', p: 'int?', fromBar: 'int?', toBar: 'int?' },
    example: { preset: 'fugue-4' },
    gen: (_c, r) => ({ preset: T.PRESETS[Math.floor(r() * T.PRESETS.length)]?.id }),
    run: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const p = a.p != null ? Number(a.p) : (c.s.tracks[t]?.cur || 0);
      const prog = resolveProgram(c.s, a);
      if (!prog || !valid(c.s, prog)) return false;
      const input = A.transforms.previewInput(c.s, t, p, a);
      return T.run(prog, input.notes, input.context).check;
    },
  },
]);

if (C.hints) {
  C.hints('transform', c => {
    /** @type {CommandHint[]} */
    const out = [];
    const cur = A.transforms.current;
    if (cur && cur.cells.length) {
      out.push({ command: 'transform.apply', args: { id: cur.id }, why: 'Apply the active transformation program' });
    }
    const tr = c.s.tracks[c.t];
    const p = tr?.cur || 0;
    if (A.transforms.activeLinkFor(c.s, c.t, p) || tr?.patterns[p]?.transform?.live) {
      out.push({ command: 'transform.audition', args: { t: c.t, p }, why: 'Switch between hearing original and transformed notes' });
      out.push({ command: 'transform.writeOut', args: { t: c.t, p }, why: 'Make the transformed notes ordinary editable notes' });
      out.push({ command: 'transform.remove', args: { t: c.t, p }, why: 'Remove the transform and restore the original notes' });
    }
    return out;
  });
}
})();
