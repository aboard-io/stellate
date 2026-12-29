// STELLATE 88: TRANSFORMATION TOOLKIT COMMANDS (docs/TRANSFORMS.md; ui/os/app/transforms.js).
// Graph commands (transform.*) for building, running, saving, opening, applying (live or written),
// checking, and baking transformation programs. Zero DOM; all usable headless from scripts & tests.
(function () {
'use strict';
const { S88: M, S88App: A, S88C: C, S88Doc: Doc, S88Ops: O, S88Transforms: T, S88TransformTiles: TT } = /** @type {any} */ (window);

const VOICE_TRACK_NAMES = ['Soprano', 'Alto', 'Tenor', 'Bass'];
const VOICE_TRACK_COLORS = ['BLUE', 'PURPLE', 'TEAL', 'ORANGE'];
const clone = (/** @type {any} */ v) => O.clone(v);
const barStepsOf = (/** @type {any} */ s) => {
  const num = s?.meter?.num || 4, den = s?.meter?.den || 4;
  return Math.max(4, Math.round(num * (16 / den)));
};
const beatStepsOf = (/** @type {any} */ s) => Math.max(1, Math.round(16 / (s?.meter?.den || 4)));

/** Build evaluation context from the current song and track. */
function ctxOf(/** @type {any} */ s, /** @type {number} */ t, /** @type {any} */ extra = {}) {
  const tr = s.tracks[t] || s.tracks[0];
  const prog = (s.progs && s.progs[0]) || { chords: [] };
  const lib = /** @type {Record<string, any>} */ ({});
  for (const p of (s.transforms || [])) if (p && p.id) lib[p.id] = p;
  return {
    key: s.key || 0,
    scale: s.scale || 'MAJOR',
    chords: prog.chords || [],
    chordAt(/** @type {number} */ step) {
      const div = M._internal.DIV_STEPS[tr.div ?? 1] || 1;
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

/** Resolve a program from args (`program`, `id`, `preset`, `spl`, or active workspace). */
function resolveProgram(/** @type {any} */ s, /** @type {any} */ a = {}) {
  if (a.program && typeof a.program === 'object') {
    try { return T.normalize(a.program); } catch { return null; }
  }
  if (typeof a.spl === 'string') {
    try { return T.fromSpl(a.spl); } catch { return null; }
  }
  if (a.preset) return T.preset(a.preset);
  const key = a.id;
  if (key) {
    const saved = (s.transforms || []).find((/** @type {any} */ p) => p && (p.id === key || p.name === key));
    if (saved) return T.normalize(saved);
    const built = T.preset(String(key));
    return built;
  }
  if (A.transforms && A.transforms.current) return T.normalize(A.transforms.current);
  return T.preset('fugue-4') || T.empty();
}

/** Ensure `song.transforms` holds program `prog` (upsert by id), returning ops. */
function upsertProgramOps(/** @type {any} */ s, /** @type {any} */ prog) {
  const norm = T.normalize(prog);
  const list = Array.isArray(s.transforms) ? s.transforms.slice() : [];
  const idx = list.findIndex((/** @type {any} */ x) => x && x.id === norm.id);
  if (idx >= 0) list[idx] = norm;
  else list.push(norm);
  return [O.set(['transforms'], list)];
}

/** Mutate a program (by `a.id` in `song.transforms`, else the active program) via `fn(prog)`. */
function editProgram(/** @type {any} */ s, /** @type {any} */ a, /** @type {(p: any) => any} */ fn, /** @type {string} */ label) {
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

function valid(/** @type {any} */ s, /** @type {any} */ prog) {
  try {
    T.validate(prog, s.transforms);
    return true;
  } catch {
    return false;
  }
}

/** Keep every note field the score and the player understand. */
function schemaNote(/** @type {any} */ note) {
  const { track, ...out } = note;
  return out;
}

const L = /** @type {any} */ (window).S88Lock;

/** A pattern belongs to the first section that plays it unless a view supplies one.
 * @param {any} s @param {number} t @param {number} p */
function origin(s, t, p) {
  const E = /** @type {any} */ (window).S88Edits;
  const k = s.sections.findIndex((/** @type {any} */ _, /** @type {number} */ i) =>
    E.sceneOf(s, i)?.pats[t] === p);
  return k > 0 ? E.sectionStart(s, k) * 16 : 0;
}

/** Separate the selection by written attack, including pickups played just before the beat.
 * @param {any} s @param {number} t @param {number} p @param {any} a */
function readSourceNotes(s, t, p, a = {}) {
  const pat = a.pat || s.tracks[t]?.patterns[p];
  const bar = barStepsOf(s);
  const all = pat?.notes || [];
  const pick = Array.isArray(a.notes) ? new Set(a.notes.map(Number)) : null;
  let fromStep = a.fromStep ?? (a.fromBar ?? 0) * bar;
  let toStep = a.toStep ?? (a.toBar ?? a.fromBar ?? 0) * bar + bar;
  const whole = a.fromBar == null && a.toBar == null && a.fromStep == null;
  const notes = [], rest = [];
  for (let i = 0; i < all.length; i++) {
    const x = all[i];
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
 * @param {any} s @param {number} t @param {any} selection */
function scoreSelection(s, t, selection) {
  const current = s.tracks[t].cur ?? 0;
  if (selection.fromBar == null) return { p: current };
  const map = /** @type {any} */ (window).S88Notation.timeline(s);
  const picks = (selection.notes || []).filter((/** @type {any} */ x) => x.t === t);
  if (!picks.length) {
    for (let bar = selection.fromBar; bar <= selection.toBar && bar < map.count; bar++) {
      picks.push(...map.hits(t, bar));
    }
  }
  const p = picks[0]?.p ?? current;
  if (picks.some((/** @type {any} */ x) => x.p !== p)) {
    Doc.onRefused?.('Choose notes in one pattern');
    return null;
  }
  return { p, notes: [...new Set(picks.map((/** @type {any} */ x) => x.i))] };
}

/** Translate at the player boundary only. All tiles operate on sounding keys.
 * @param {any} s @param {number} t @param {number} p @param {any} source */
function inputOf(s, t, p, source) {
  const tr = s.tracks[t], bar = barStepsOf(s), start = origin(s, t, p);
  const div = M._internal.DIV_STEPS[tr.div ?? 1] || 1;
  const { fromStep, toStep } = source;
  const context = ctxOf(s, t, {
    bars: Math.max(1, Math.ceil((toStep - fromStep) / bar)),
    start: start + fromStep * div,
  });
  const notes = source.notes.map((/** @type {any} */ x) => {
    const anchor = start + x.s * div;
    const n = L.follow(s, tr, L.strike(anchor, x, div), x.n, null, anchor);
    const note = { ...x, n, s: x.s - fromStep };
    if (n !== x.n) delete note.sp;
    return note;
  });
  function write(/** @type {any} */ x) {
    if (!L.follows(tr)) return x;
    const anchor = start + x.s * div;
    const n = L.writeKey(s, tr, anchor, L.strike(anchor, x, div), x.n, null, true);
    if (n == null) throw new Error('Chord follow cannot play this pitch exactly');
    return { ...x, n };
  }
  return { notes, context, write };
}

/** @param {any} s @param {number} t @param {number} p @param {any} source
 * @param {any} program @param {boolean} separate */
function evaluate(s, t, p, source, program, separate) {
  const input = inputOf(s, t, p, source);
  const result = T.run(program, input.notes, input.context);
  const notes = result.notes.map((/** @type {any} */ x) =>
    schemaNote({ ...x, s: x.s + source.fromStep }));
  const voices = [...new Set(/** @type {number[]} */ (notes.map((/** @type {any} */ x) => x.vc || 1)))];
  voices.sort((a, b) => a - b);
  const split = separate && !input.context.drums && voices.length > 1;
  const outputs = split
    ? voices.map(v => notes.filter((/** @type {any} */ x) => (x.vc || 1) === v))
    : [notes];
  outputs[0] = outputs[0].map(input.write);
  return { result, voices, outputs };
}

/** @param {any[]} notes @param {number} len @param {number} bar */
function lengthFor(notes, len, bar) {
  let end = 0;
  for (const x of notes) {
    end = Math.max(end, TT.startOf(x) + (x.l || 1), x.s + 1);
    if (x.s < 0 || !Number.isFinite(end)) throw new Error('Invalid transform timing');
  }
  if (notes.length > 4096 || end > 256 + 1e-6) throw new Error('Transform exceeds pattern limits');
  return end <= len ? len : Math.min(256, Math.ceil(end / bar) * bar);
}

const projections = new WeakMap();
/** Make a playback copy for Room and Canvas. The document stays untouched.
 * @param {any} s @param {number} t @param {number} p @param {any} pat
 * @param {any} program @param {any} range */
function project(s, t, p, pat, program, range = {}) {
  const signature = JSON.stringify([t, p, program, range]);
  const cached = projections.get(pat);
  if (cached?.song === s && cached.key === signature) return cached.result;
  const source = readSourceNotes(s, t, p, { ...range, pat });
  if (!source.notes.length) return pat;
  const { outputs } = evaluate(s, t, p, source, program, false);
  const notes = TT.sortNotes(source.rest.concat(outputs[0]));
  const len = lengthFor(notes, pat.len, barStepsOf(s));
  const result = { ...pat, len, notes, lanes: resizedLanes(pat, len) || pat.lanes };
  projections.set(pat, { song: s, key: signature, result });
  return result;
}

/** Build a new pitched track cloned from source track's sound (for additional fugue/canon staves). */
function makeVoiceTrack(/** @type {any} */ s, /** @type {number} */ srcT, /** @type {number} */ voiceIdx, /** @type {number} */ patLen) {
  const src = s.tracks[srcT] || s.tracks[0];
  const idx = s.tracks.length + voiceIdx;
  const tr = M.newTrack(idx, {
    mode: 0,
    name: VOICE_TRACK_NAMES[voiceIdx] || ('Voice ' + (voiceIdx + 1)),
    color: VOICE_TRACK_COLORS[voiceIdx % VOICE_TRACK_COLORS.length],
  });
  if (src && src.patch) tr.patch = clone(src.patch);
  tr.follow = 'OFF';
  tr.patterns = [M.newPattern('A', patLen)];
  tr.cur = 0;
  return tr;
}

/** Resize a pattern's lanes so their vals arrays match `newLen` (schema invariant). */
function resizedLanes(/** @type {any} */ pat, /** @type {number} */ newLen) {
  const lanes = Array.isArray(pat?.lanes) ? pat.lanes : [];
  if (!lanes.length) return null;
  return lanes.map((/** @type {any} */ l) => {
    if (l.steps && l.steps > 0) return l;
    const vals = (l.vals || []).slice(0, newLen);
    while (vals.length < newLen) vals.push(-1);
    return { ...l, vals };
  });
}

/** @param {any} pat @param {any[]} path @param {any[]} notes @param {number} len */
function writeNotes(pat, path, notes, len) {
  const ops = [O.set([...path, 'notes'], TT.sortNotes(notes))];
  if (pat.len !== len) {
    ops.push(O.set([...path, 'len'], len));
    const lanes = resizedLanes(pat, len);
    if (lanes) ops.push(O.set([...path, 'lanes'], lanes));
  }
  return ops;
}

/** Refuse before the ordinary note editor shortens or removes a neighbor.
 * @param {any} pat @param {any[]} notes @param {number} mode */
function checkOverlap(pat, notes, mode) {
  const edits = /** @type {any} */ (window).S88Edits;
  const { cut, gone } = edits.overlaps(pat.notes, notes, mode);
  if (cut.length || gone.length) throw new Error('Transformed notes overlap other notes');
}

/** Subtract only notes the program actually wrote, once per occurrence.
 * @param {any[]} notes @param {any[]} written */
function subtract(notes, written) {
  const rest = notes.slice();
  for (const x of written) {
    const i = rest.findIndex(n => O.equal(x, n));
    if (i < 0) throw new Error('Write out the program before changing its generated notes');
    rest.splice(i, 1);
  }
  return rest;
}

/** @param {any} link @param {number} t @param {number} p */
function belongs(link, t, p) {
  return link.sourceTrack === t && (link.sourcePattern ?? 0) === p;
}

/** @param {any} s @param {any} a */
function buildApplyOps(s, a = {}) {
  try {
    return applyOps(s, a);
  } catch (error) {
    return { ops: [], error: String(error), result: null };
  }
}

/** @param {any} s @param {any} a */
function applyOps(s, a) {
  const t = a.t ?? A.U?.track ?? 0;
  const tr = s.tracks[t], p = a.p ?? tr?.cur ?? 0;
  const pat = tr?.patterns[p];
  if (!pat || tr.mode === 4 || tr.freeze) throw new Error('Choose an editable pattern');
  const prog = resolveProgram(s, a);
  if (!prog) throw new Error('Unknown transform');
  if (a.seed != null) prog.seed = a.seed;
  const live = a.live ?? prog.live ?? true;
  const links = s.transformLinks || [];
  const existing = links.filter((/** @type {any} */ lk) => belongs(lk, t, p));

  if (pat.transform?.live) existing.push(pat.transform);
  if (links.some((/** @type {any} */ lk) => lk.sourceTrack !== t && lk.targetTracks.includes(t) && !p)) {
    throw new Error('Write out the linked voice first');
  }
  const same = existing.find((/** @type {any} */ link) =>
    link.program.id === prog.id && a.notes == null &&
    (a.fromBar == null || a.fromBar * barStepsOf(s) === link.sourceFrom) &&
    (a.toBar == null || (a.toBar + 1) * barStepsOf(s) === link.sourceTo));
  if (same && !same.outputs) throw new Error('Write out the old program first');
  const source = same ? sourceOf(same) : readSourceNotes(s, t, p, a);
  const { notes, rest, fromStep, toStep } = source;
  if (!notes.length) throw new Error('No notes chosen');
  if (same) {
    const path = same.targetTracks ? ['transformLinks', links.indexOf(same)] :
      ['tracks', t, 'patterns', p, 'transform'];
    const multiVoice = same.targetTracks?.length > 1;
    const evaluated = evaluate(s, t, p, source, prog, multiVoice);
    const ops = replaceOutputs(s, same, path, t, p, prog, notes,
      subtract(pat.notes, same.outputs[0]), evaluated.outputs);
    if (!live) ops.push(same.targetTracks
      ? O.remove(['transformLinks'], links.indexOf(same)) : O.set(path, null));
    return { ops, result: evaluated.result, program: prog, multiVoice, error: '' };
  }
  const separate = a.separateVoices !== false;
  const { result, voices, outputs } = evaluate(s, t, p, source, prog, separate);
  const multiVoice = outputs.length > 1;
  const first = outputs[0];
  const sorted = /** @type {any[]} */ (TT.sortNotes(notes));
  const shared = notes.length === first.length && sorted.every((x, i) =>
    x.n === first[i].n && TT.startOf(x) === TT.startOf(first[i]));
  for (const lk of existing) {
    if (fromStep >= lk.sourceTo || toStep <= lk.sourceFrom) continue;
    if (!lk.targetTracks || !shared || !multiVoice || lk.program.id === prog.id ||
        lk.sourceFrom !== fromStep || lk.sourceTo !== toStep) {
      throw new Error('Write out the overlapping program first');
    }
  }
  if (s.tracks.length + outputs.length - 1 > A.maxTracks()) throw new Error('No room for more tracks');
  const merged = rest.concat(first);
  checkOverlap(pat, merged, tr.mode);
  const bar = barStepsOf(s);
  const targetLen = Math.max(lengthFor(merged, pat.len, bar),
    ...outputs.map((/** @type {any[]} */ ns) => lengthFor(ns, pat.len, bar)));
  const path = ['tracks', t, 'patterns', p];
  const ops = writeNotes(pat, path, merged, targetLen);
  const targets = [t];
  if (multiVoice) {
    const clefs = { ...s.score?.clefs };
    for (let i = 0; i < voices.length; i++) {
      const v = voices[i], ti = i ? s.tracks.length + i - 1 : t;
      if (i) {
        const added = makeVoiceTrack(s, t, v - 1, targetLen);
        added.div = tr.div ?? 1;
        added.patterns[0].notes = outputs[i];
        targets.push(ti);
        ops.push(O.insert(['tracks'], ti, added));
      } else if (prog.id === 'fugue-4' && /^(KEYS|TRACK [0-9]+)$/.test(tr.name)) {
        ops.push(O.set(['tracks', t, 'name'], VOICE_TRACK_NAMES[v - 1]));
      }
      if (!clefs['t' + ti]) {
        clefs['t' + ti] = [v === 4 ? { staff: 1, sign: 'F', line: 4 } :
          { staff: 1, sign: 'G', line: 2, ...(v === 3 ? { octaveChange: -1 } : {}) }];
      }
    }
    ops.push(O.set(['score'], { ...s.score, clefs }));
    const placed = s.scenes[0]?.pats[t] >= 0;
    s.scenes.forEach((/** @type {any} */ sc, /** @type {number} */ i) => {
      const pats = sc.pats.slice();
      if (!placed && !i && pats[t] < 0) pats[t] = p;
      for (const ti of targets.slice(1)) pats[ti] = pats[t] === p ? 0 : -1;
      ops.push(O.set(['scenes', i, 'pats'], pats));
    });
    const section = s.sections.findIndex((/** @type {any} */ sec) =>
      s.scenes.some((/** @type {any} */ sc) => sc.id === sec.scene && sc.pats[t] === p));
    const k = placed ? section : 0;
    if (s.sections[k]?.bars * 16 < targetLen) {
      ops.push(O.set(['sections', k, 'bars'], Math.ceil(targetLen / 16)));
    }
  }
  if (live) {
    const state = { program: prog, live: 1, sourceFrom: fromStep, sourceTo: toStep, outputs,
      ...(a.seed == null ? {} : { seed: a.seed }) };
    if (multiVoice || existing.length) {
      const link = {
        ...state, id: uniqueId(links, 'lk-' + t + '-' + p + '-' + fromStep + '-' + prog.id),
        sourceTrack: t, sourcePattern: p, targetTracks: targets, baseNotes: notes,
      };
      ops.push(O.set(['transformLinks'], [...links, link]));
    } else {
      ops.push(O.set([...path, 'transform'], { ...state, sourceNotes: notes }));
    }
  }
  return { ops, result, program: prog, targetLen, multiVoice, error: '' };
}

/** @param {any[]} list @param {string} name */
function uniqueId(list, name) {
  const base = name.slice(0, 58);
  let id = base, i = 1;
  while (list.some(item => item.id === id)) id = base + '-' + ++i;
  return id;
}

/** Rebuild from the saved input. Edits to a visible subject replace only that input.
 * @param {any} s @param {any} was @param {any} state @param {any[]} path
 * @param {number} t @param {number} p @param {any} program */
function refresh(s, was, state, path, t, p, program) {
  const old = was.tracks[t]?.patterns[p], pat = s.tracks[t]?.patterns[p];
  if (!old || !pat) return [];
  const single = !state.targetTracks;
  const key = single ? 'sourceNotes' : 'baseNotes';
  const fromStep = state.sourceFrom ?? 0, toStep = state.sourceTo ?? pat.len;
  const previous = state.outputs?.[0];
  const base = state[key] || [];
  const changed = old.notes !== pat.notes && !O.equal(old.notes, pat.notes);
  const programChanged = program !== state.program;
  const before = O.get(was, path)?.[key];
  const inputChanged = before !== base && !O.equal(before, base);
  if (!changed && !programChanged && !inputChanged) return [];
  if (!previous) throw new Error('Write out the old program first');
  let notes = base, outside = pat.notes;
  if (changed) {
    const rest = subtract(old.notes, previous);
    // An edit confined to unselected notes is outside this program, even in the same bar.
    if (rest.length && pat.notes.length <= old.notes.length &&
        previous.every((/** @type {any} */ x) =>
          pat.notes.some((/** @type {any} */ y) => O.equal(x, y)))) return [];
    const matches = (/** @type {any} */ x, /** @type {any} */ y) =>
      x.s === y.s && x.n === y.n && (x.vc || 1) === (y.vc || 1);
    const visible = previous.filter((/** @type {any} */ x) =>
      base.some((/** @type {any} */ y) => matches(x, y)));
    const direct = previous.length === base.length;
    const subject = direct ? previous : visible;
    const derived = subtract(previous, subject);
    const candidates = pat.notes.filter((/** @type {any} */ x) =>
      (x.s >= fromStep && x.s < toStep && (direct || (x.vc || 1) === 1)) ||
      subject.some((/** @type {any} */ y) => matches(x, y)));
    const chosen = candidates.filter((/** @type {any} */ x) =>
      !rest.some(y => O.equal(x, y)) && !derived.some(y => O.equal(x, y)));
    if (O.equal(chosen, subject)) return [];
    // A velocity or spelling edit must not apply the pitch change a second time.
    // Copy only fields the musician changed back to the saved input.
    const input = direct ? TT.sortNotes(base) : [];
    notes = direct ? chosen.map((/** @type {any} */ x) => {
      const i = previous.findIndex((/** @type {any} */ y) => matches(x, y));
      if (i < 0) return x;
      const original = { ...input[i] }, prior = previous[i];
      for (const field of new Set([...Object.keys(prior), ...Object.keys(x)])) {
        if (O.equal(x[field], prior[field])) continue;
        if (field in x) original[field] = x[field];
        else delete original[field];
      }
      return original;
    }) : chosen;
    outside = subtract(pat.notes, [...chosen, ...derived]);
  } else outside = subtract(pat.notes, previous);

  const source = { notes, fromStep, toStep };
  const targets = state.targetTracks || [t];
  const { outputs } = evaluate(s, t, p, source, program, targets.length > 1);
  return replaceOutputs(s, state, path, t, p, program, notes, outside, outputs);
}

function sourceOf(/** @type {any} */ state) {
  return {
    notes: state.baseNotes || state.sourceNotes,
    fromStep: state.sourceFrom, toStep: state.sourceTo, rest: [],
  };
}

/** @param {any} s @param {any} state @param {any[]} path @param {number} t
 * @param {number} p @param {any} program @param {any[]} notes
 * @param {any[]} outside @param {any[][]} outputs */
function replaceOutputs(s, state, path, t, p, program, notes, outside, outputs) {
  const targets = state.targetTracks || [t];
  const key = state.targetTracks ? 'baseNotes' : 'sourceNotes';
  if (notes.length && outputs.length !== targets.length) {
    throw new Error('Write out the program before changing the number of voices');
  }
  while (outputs.length < targets.length) outputs.push([]);
  const ops = [];
  for (let i = 0; i < targets.length; i++) {
    const ti = targets[i], pi = i ? 0 : p;
    const dest = s.tracks[ti].patterns[pi];
    const keep = i ? subtract(dest.notes, state.outputs[i]) : outside;
    const merged = keep.concat(outputs[i]);
    checkOverlap(dest, merged, s.tracks[ti].mode);
    const len = lengthFor(merged, dest.len, barStepsOf(s));
    ops.push(...writeNotes(dest, ['tracks', ti, 'patterns', pi], merged, len));
  }
  ops.push(O.set(path, { ...state, [key]: notes, program, outputs }));
  return ops;
}

/** One document transaction for every affected link. Unrelated patterns do no musical work. */
A.transformSyncRule = (/** @type {any} */ was, /** @type {any} */ song, /** @type {any[]} */ ops) => {
  if (ops.some(op => op.path[0] === 'transformLinks' || op.path.at(-1) === 'transform')) return null;
  const follow = [];
  let draft = song;
  const update = (/** @type {any} */ state, /** @type {any[]} */ path,
    /** @type {number} */ t, /** @type {number} */ p) => {
    if (!state?.live) return;
    const id = state.program.id;
    const saved = (/** @type {any} */ s) => s.transforms?.find((/** @type {any} */ x) => x.id === id);
    const next = was.transforms !== song.transforms && !O.equal(saved(was), saved(song)) && saved(song);
    const program = next && state.seed != null ? { ...next, seed: state.seed } : next;
    const more = refresh(draft, was, state, path, t, p, program || state.program);
    if (!more.length) return;
    follow.push(...more);
    draft = O.applyAll(draft, more);
  };
  try {
    (song.transformLinks || []).forEach((/** @type {any} */ lk, /** @type {number} */ i) =>
      update(lk, ['transformLinks', i], lk.sourceTrack, lk.sourcePattern ?? 0));
    song.tracks.forEach((/** @type {any} */ tr, /** @type {number} */ t) => {
      if (tr === was.tracks[t] && was.transforms === song.transforms) return;
      tr.patterns.forEach((/** @type {any} */ pat, /** @type {number} */ p) =>
        update(pat.transform, ['tracks', t, 'patterns', p, 'transform'], t, p));
    });
  } catch (error) {
    return { no: String(error) };
  }
  return follow.length ? follow : null;
};

function attached(/** @type {any} */ lk, /** @type {number} */ t, /** @type {number} */ p) {
  return belongs(lk, t, p) || (lk.sourceTrack !== t && !p && lk.targetTracks.includes(t));
}

// Shared workspace helpers on S88App.transforms
A.transforms = {
  current: null,
  resolve: resolveProgram,
  ctxOf,
  readSourceNotes,
  scoreSelection,
  buildApplyOps,
  schemaNote,
  lengthFor,
  inputOf,
  previewInput(/** @type {any} */ s, /** @type {number} */ t, /** @type {number} */ p, /** @type {any} */ a = {}) {
    const state = A.transforms.activeLinkFor(s, t, p) || s.tracks[t]?.patterns[p]?.transform;
    if (state?.outputs && a.notes == null && a.fromBar == null && a.fromStep == null) {
      return inputOf(s, state.sourceTrack ?? t, state.sourcePattern ?? p, sourceOf(state));
    }
    return inputOf(s, t, p, readSourceNotes(s, t, p, a));
  },
  project,
  valid,
  allPrograms(/** @type {any} */ s) {
    const saved = Array.isArray(s?.transforms) ? s.transforms.map(T.normalize) : [];
    const seen = new Set(saved.map((/** @type {any} */ p) => p.id));
    return saved.concat(T.PRESETS.filter((/** @type {any} */ p) => !seen.has(p.id)));
  },
  activeLinkFor(/** @type {any} */ s, /** @type {number} */ t, p = s.tracks[t]?.cur ?? 0) {
    return (s?.transformLinks || []).find((/** @type {any} */ lk) => lk && lk.live && attached(lk, t, p)) || null;
  },
  preview(/** @type {any} */ a) {
    if (Doc.tried) Doc.tried();
    const built = buildApplyOps(M.song, a);
    if (built.ops.length) Doc.dispatch(built.ops, { label: 'Preview ' + built.program.name, trial: true });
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
    when: (c, a) => !!(a.id || a.preset || a.spl || T.PRESETS.length),
    whyNot: () => 'Name a preset, saved program id, or SPL text to open',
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
    when: (c, a) => !!TT.get(a.tile),
    whyNot: (c, a) => 'Unknown transform tile "' + a.tile + '"',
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
    when: (c, a) => Number(a.r) >= 1,
    whyNot: () => 'Choose a row below row 0 to join upward',
    run: (c, a) => editProgram(c.s, a, p => T.toggleJoin(p, a.r, a.c, a.on), 'Join transform branch'),
  },
  {
    id: 'transform.apply',
    label: 'Apply transform',
    tip: 'Run a transformation program on notes, bars, or a clip (live or written)',
    icon: 'tx:program',
    args: { id: 'str?', preset: 'str?', program: 'obj?', spl: 'str?', t: 'int?', p: 'int?', fromBar: 'int?', toBar: 'int?', notes: 'list?', live: 'bool?', separateVoices: 'bool?', seed: 'int?' },
    writes: ['tracks.*.patterns.*.notes', 'transformLinks'],
    example: { preset: 'fugue-4', live: true },
    when: (c, a) => !!(c.s.tracks && c.s.tracks[a.t != null ? a.t : c.t]),
    whyNot: () => 'Choose a track with notes first',
    run: (c, a) => {
      const built = buildApplyOps(c.s, { ...a, t: a.t ?? c.t });
      if (built.error || !built.ops.length) {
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
    label: 'Write out transform',
    tip: 'Bake a live transform into ordinary editable notes',
    icon: 'bake',
    args: { t: 'int?', p: 'int?', id: 'str?' },
    writes: ['tracks.*.patterns.*.transform', 'transformLinks'],
    example: {},
    when: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const pat = tr && (tr.patterns[a.p != null ? Number(a.p) : (tr.cur || 0)] || tr.patterns[0]);
      const hasPat = !a.id && !!pat?.transform?.live;
      const hasLink = (c.s.transformLinks || []).some(lk =>
        lk.live && (a.id ? lk.id === a.id : attached(lk, t, a.p ?? tr?.cur ?? 0)));
      return hasPat || hasLink;
    },
    whyNot: () => 'No live transform is attached here',
    run: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const p = a.p != null ? Number(a.p) : (tr?.cur || 0);
      /** @type {any[]} */
      const ops = [];
      if (!a.id && tr?.patterns[p]?.transform) {
        ops.push(O.set(['tracks', t, 'patterns', p, 'transform'], null));
      }
      if (Array.isArray(c.s.transformLinks) && c.s.transformLinks.length) {
        const nextLinks = c.s.transformLinks.filter(lk =>
          a.id ? lk.id !== a.id : !attached(lk, t, p));
        if (nextLinks.length !== c.s.transformLinks.length) {
          ops.push(O.set(['transformLinks'], nextLinks));
        }
      }
      if (!ops.length) return false;
      return Doc.dispatch(ops, { label: 'Write out transform' });
    },
  },
  {
    id: 'transform.check',
    label: 'Check voice leading',
    tip: 'Check output voices for parallel fifths/octaves, unprepared dissonance, crossing, and range',
    icon: 'check',
    args: { id: 'str?', preset: 'str?', program: 'obj?', t: 'int?', p: 'int?', fromBar: 'int?', toBar: 'int?' },
    example: { preset: 'fugue-4' },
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
  C.hints({
    'transform.make': ['transform.tile.add', 'transform.branch', 'transform.apply'],
    'transform.open': ['transform.apply', 'transform.tile.set', 'transform.save'],
    'transform.tile.add': ['transform.tile.set', 'transform.branch', 'transform.apply'],
    'transform.branch': ['transform.tile.add', 'transform.join', 'transform.apply'],
    'transform.apply': ['transform.writeOut', 'transform.check', 'transport.play'],
    'transform.writeOut': ['edit.undo', 'transport.play'],
  });
}
})();
