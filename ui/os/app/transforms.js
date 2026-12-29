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
  if (a.program && typeof a.program === 'object') return T.normalize(a.program);
  if (typeof a.spl === 'string' && a.spl.trim()) return T.fromSpl(a.spl);
  const key = a.id || a.preset || a.name;
  if (key) {
    const saved = (s.transforms || []).find((/** @type {any} */ p) => p && (p.id === key || p.name === key));
    if (saved) return T.normalize(saved);
    const built = T.preset(String(key));
    if (built) return built;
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
  const cur = resolveProgram(s, a);
  const next = T.normalize(fn(cur));
  A.transforms.current = next;
  const list = Array.isArray(s.transforms) ? s.transforms : [];
  const idx = list.findIndex((/** @type {any} */ x) => x && x.id === next.id);
  const ops = idx >= 0 ? [O.set(['transforms', idx], next)] : upsertProgramOps(s, next);
  // If any live link or live pattern transform uses this program id, refresh it immediately too
  const links = Array.isArray(s.transformLinks) ? s.transformLinks : [];
  links.forEach((/** @type {any} */ lk, /** @type {number} */ li) => {
    if (lk && lk.live && lk.program && lk.program.id === next.id) {
      const updatedLink = { ...clone(lk), program: next };
      ops.push(O.set(['transformLinks', li], updatedLink));
      ops.push(...recomputeLinkOps(s, updatedLink));
    }
  });
  (s.tracks || []).forEach((/** @type {any} */ tr, /** @type {number} */ ti) => {
    (tr?.patterns || []).forEach((/** @type {any} */ pat, /** @type {number} */ pi) => {
      if (pat?.transform?.live && pat.transform.program?.id === next.id) {
        const src = Array.isArray(pat.transform.sourceNotes) ? pat.transform.sourceNotes : pat.notes;
        const res = T.run(next, src, ctxOf(s, ti));
        ops.push(O.set(['tracks', ti, 'patterns', pi, 'notes'], res.notes.map(schemaNote)));
        ops.push(O.set(['tracks', ti, 'patterns', pi, 'transform', 'program'], { ...next, live: 1 }));
      }
    });
  });
  Doc.dispatch(ops, { label });
  return next;
}

/** Read source notes from a track/pattern (optionally filtered by bar range or note indices). */
function readSourceNotes(/** @type {any} */ s, /** @type {number} */ t, /** @type {number} */ p, /** @type {any} */ a = {}) {
  const tr = s.tracks[t];
  if (!tr) return { notes: [], rest: [], fromStep: 0, toStep: barStepsOf(s) };
  const pat = tr.patterns[p] || tr.patterns[0];
  const bar = barStepsOf(s);
  const all = (pat.notes || []).map((/** @type {any} */ x) => ({ ...x }));
  if (Array.isArray(a.notes) && a.notes.length) {
    const pick = new Set(a.notes.map(Number));
    const chosen = all.filter((/** @type {any} */ _, /** @type {number} */ i) => pick.has(i));
    const rest = all.filter((/** @type {any} */ _, /** @type {number} */ i) => !pick.has(i));
    const fromStep = chosen.length ? Math.floor(Math.min(...chosen.map(TT.startOf)) / bar) * bar : 0;
    const toStep = chosen.length ? Math.max(fromStep + bar, Math.ceil(Math.max(...chosen.map((/** @type {any} */ x) => TT.startOf(x) + (x.l || 1))) / bar) * bar) : bar;
    return { notes: chosen, rest, fromStep, toStep };
  }
  if (a.fromBar != null || a.toBar != null) {
    const b0 = Math.max(0, Math.round(Number(a.fromBar ?? 0)));
    const b1 = Math.max(b0, Math.round(Number(a.toBar ?? b0)));
    const fromStep = b0 * bar, toStep = (b1 + 1) * bar;
    const chosen = all.filter((/** @type {any} */ x) => { const st = TT.startOf(x); return st >= fromStep - 0.01 && st < toStep - 0.01; });
    const rest = all.filter((/** @type {any} */ x) => { const st = TT.startOf(x); return st < fromStep - 0.01 || st >= toStep - 0.01; });
    return { notes: chosen, rest, fromStep, toStep };
  }
  // Default: if pattern has live transform sourceNotes, use them so re-applying is non-compounding
  if (pat.transform && Array.isArray(pat.transform.sourceNotes) && !a.useCurrent) {
    const src = clone(pat.transform.sourceNotes);
    const det = TT.detectSubjectBars(src, bar);
    const fromStep = det.bars ? det.fromBar * bar : 0;
    const toStep = det.bars ? (det.toBar + 1) * bar : Math.max(pat.len || bar, bar);
    return { notes: det.notes, rest: [], fromStep, toStep };
  }
  // Detect minimal repeating subject length (e.g. 2 bars repeated in a 4-bar pattern)
  if (all.length && !a.wholePattern) {
    const det = TT.detectSubjectBars(all, bar);
    if (det.bars > 0) {
      const fromStep = det.fromBar * bar, toStep = (det.toBar + 1) * bar;
      return { notes: det.notes, rest: [], fromStep, toStep };
    }
  }
  const toStep = Math.max(pat.len || bar, all.length ? Math.ceil(Math.max(...all.map((/** @type {any} */ x) => TT.startOf(x) + (x.l || 1))) / bar) * bar : bar);
  return { notes: all, rest: [], fromStep: 0, toStep };
}

/** Sanitize a transformed note into valid S88Schema.note shape (`s` in 0..255, `n` in 0..127, no extra invalid keys). */
function schemaNote(/** @type {any} */ x) {
  const s = Math.max(0, Math.min(255, Math.round(x.s || 0)));
  const n = Math.max(0, Math.min(127, Math.round(x.n || 60)));
  const l = Math.max(0.05, Math.min(256, Math.round((x.l || 1) * 100) / 100));
  const v = Math.max(1, Math.min(127, Math.round(x.v ?? 96)));
  const out = /** @type {any} */ ({ s, n, l, v });
  if (x.o) out.o = Math.max(-100, Math.min(100, Math.round(x.o)));
  if (x.vc != null) out.vc = Math.max(1, Math.min(4, Math.round(x.vc)));
  if (x.sp != null && x.sp !== 0) out.sp = Math.max(-2, Math.min(2, Math.round(x.sp)));
  if (x.j != null && x.j !== 0) out.j = Math.max(0, Math.min(15, Math.round(x.j)));
  if (x.a) out.a = 1;
  if (x.g) out.g = 1;
  if (x.r && x.r > 1) out.r = Math.max(1, Math.min(8, Math.round(x.r)));
  if (x.p != null && x.p < 100) out.p = Math.max(0, Math.min(100, Math.round(x.p)));
  return out;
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

/** Build ops to apply a program to the song (used by transform.apply and live preview). */
function buildApplyOps(/** @type {any} */ s, /** @type {any} */ a = {}) {
  const t = a.t != null ? Number(a.t) : (A.U?.track || 0);
  const tr = s.tracks[t];
  if (!tr) return { ops: [], result: null, error: 'No track selected' };
  const p = a.p != null ? Number(a.p) : (tr.cur || 0);
  const prog = resolveProgram(s, a);
  const live = a.live !== undefined ? !!a.live : true;
  const { notes: srcNotes, rest, fromStep, toStep } = readSourceNotes(s, t, p, a);
  if (!srcNotes.length) {
    return {
      ops: [],
      result: { notes: [], rows: {}, trace: [], check: { ok: true, issues: [], stats: { voices: 0, parallel: 0, dissonance: 0, crossing: 0, range: 0 } }, program: prog, empty: true },
      program: prog,
      error: 'No notes chosen',
    };
  }
  const bar = barStepsOf(s);
  const relIn = srcNotes.map((/** @type {any} */ x) => ({ ...x, s: Math.max(0, (x.s || 0) - fromStep) }));
  const ctx = ctxOf(s, t, { bars: Math.max(1, Math.round((toStep - fromStep) / bar)), seed: a.seed ?? prog.seed });
  const result = T.run(prog, relIn, ctx);

  // Shift output notes back to fromStep
  const absOut = result.notes.map((/** @type {any} */ x) => schemaNote({ ...x, s: (x.s || 0) + fromStep }));
  const distinctVoices = [...new Set(absOut.map((/** @type {any} */ x) => x.vc || 1))].sort((x, y) => x - y);
  const multiVoice = distinctVoices.length > 1 && a.separateVoices !== false && tr.mode !== 3;
  const maxEnd = absOut.length ? Math.max(...absOut.map((/** @type {any} */ x) => (x.s || 0) + (x.l || 1))) : toStep;
  const targetLen = Math.min(256, Math.max(tr.patterns[p]?.len || bar, Math.ceil(maxEnd / bar) * bar));

  /** @type {any[]} */
  const ops = [];

  if (multiVoice) {
    // Allocate one track/staff per voice (S, A, T, B in order), reusing or creating tracks cleanly
    const existingLink = (s.transformLinks || []).find((/** @type {any} */ lk) => lk && lk.sourceTrack === t && lk.sourceFrom === fromStep && lk.sourceTo === toStep);
    /** @type {number[]} */
    const targetTracks = [t];
    const tracksCopy = s.tracks.slice();
    /** @type {number[]} */
    const addedIndices = [];
    for (let vi = 1; vi < distinctVoices.length; ++vi) {
      const vc = distinctVoices[vi];
      const reused = existingLink && existingLink.targetTracks[vi];
      if (reused != null && tracksCopy[reused] && reused !== t) {
        targetTracks.push(reused);
      } else {
        const newIdx = tracksCopy.length;
        const newTr = makeVoiceTrack(s, t, Math.min(3, Math.max(0, vc - 1)), targetLen);
        tracksCopy.push(newTr);
        ops.push(O.splice(['tracks'], newIdx, 0, [newTr]));
        addedIndices.push(newIdx);
        targetTracks.push(newIdx);
      }
    }

    // Update every scene ONCE with ALL voice tracks active (never overwrite previously-added tracks with -1!)
    if (addedIndices.length || targetTracks.length > 1) {
      const maxTi = Math.max(...targetTracks);
      (s.scenes || []).forEach((/** @type {any} */ sc, /** @type {number} */ si) => {
        const pats = (sc.pats || []).slice();
        while (pats.length <= maxTi) pats.push(-1);
        for (const ti of addedIndices) pats[ti] = 0;
        for (const ti of targetTracks) if (pats[ti] == null || pats[ti] < 0) pats[ti] = ti === t ? p : 0;
        ops.push(O.set(['scenes', si, 'pats'], pats));
      });
    }

    // Name voice tracks Soprano / Alto / Tenor / Bass and assign clear SATB clefs
    const SATB_CLEFS = [
      { staff: 1, sign: 'G', line: 2 },
      { staff: 1, sign: 'G', line: 2 },
      { staff: 1, sign: 'G', line: 2, octaveChange: -1 },
      { staff: 1, sign: 'F', line: 4 },
    ];
    const nextClefs = { ...(s.score?.clefs || {}) };
    distinctVoices.forEach((vc, vi) => {
      const ti = targetTracks[vi];
      const pi = ti === t ? p : (tracksCopy[ti]?.cur || 0);
      const voiceName = VOICE_TRACK_NAMES[Math.min(3, Math.max(0, vc - 1))];
      if (voiceName && tracksCopy[ti]?.name !== voiceName) {
        ops.push(O.set(['tracks', ti, 'name'], voiceName));
      }
      nextClefs['t' + ti] = [SATB_CLEFS[Math.min(3, Math.max(0, vc - 1))]];

      const voiceNotes = absOut.filter((/** @type {any} */ x) => (x.vc || 1) === vc);
      const merged = ti === t ? rest.map(schemaNote).concat(voiceNotes) : voiceNotes;
      const sorted = TT.sortNotes(merged).map(schemaNote);
      const curPat = tracksCopy[ti]?.patterns?.[pi];
      ops.push(O.set(['tracks', ti, 'patterns', pi, 'len'], targetLen));
      const nl = resizedLanes(curPat, targetLen);
      if (nl) ops.push(O.set(['tracks', ti, 'patterns', pi, 'lanes'], nl));
      ops.push(O.set(['tracks', ti, 'patterns', pi, 'notes'], sorted));
      // Turn off chord-follow on voice tracks so spelled fugue pitches play verbatim
      if (tracksCopy[ti] && tracksCopy[ti].follow !== 'OFF') {
        ops.push(O.set(['tracks', ti, 'follow'], 'OFF'));
      }
    });
    if (s.score && typeof s.score === 'object') {
      ops.push(O.set(['score', 'clefs'], nextClefs));
    } else {
      ops.push(O.set(['score'], { clefs: nextClefs }));
    }

    // Ensure first section is long enough to cover the exposition
    const needBars = Math.ceil(targetLen / bar);
    if (s.sections && s.sections.length) {
      const totalBars = s.sections.reduce((/** @type {number} */ a0, /** @type {any} */ sec) => a0 + (sec.bars || 1) * (sec.repeat || 1), 0);
      if (totalBars < needBars) {
        ops.push(O.set(['sections', 0, 'bars'], Math.max(s.sections[0].bars || 1, needBars)));
      }
    }

    // Manage song.transformLinks
    const links = Array.isArray(s.transformLinks) ? s.transformLinks.filter((/** @type {any} */ lk) => !(lk && lk.sourceTrack === t && lk.sourceFrom === fromStep && lk.sourceTo === toStep)) : [];
    if (live) {
      const linkId = existingLink?.id || ('lk-' + t + '-' + fromStep + '-' + prog.id);
      links.push({
        id: linkId,
        sourceTrack: t,
        sourceFrom: fromStep,
        sourceTo: toStep,
        targetTracks,
        program: { ...prog, live: 1 },
        live: 1,
        baseNotes: srcNotes.map(schemaNote),
      });
    }
    ops.push(O.set(['transformLinks'], links));
  } else {
    // Single-track application (Note editor, Arrange clip, Drum fill, Walking bass, etc.)
    const merged = TT.sortNotes(rest.map(schemaNote).concat(absOut)).map(schemaNote);
    const curPat = tr.patterns[p];
    ops.push(O.set(['tracks', t, 'patterns', p, 'len'], targetLen));
    const nl = resizedLanes(curPat, targetLen);
    if (nl) ops.push(O.set(['tracks', t, 'patterns', p, 'lanes'], nl));
    ops.push(O.set(['tracks', t, 'patterns', p, 'notes'], merged));
    if (live) {
      ops.push(O.set(['tracks', t, 'patterns', p, 'transform'], {
        program: { ...prog, live: 1 },
        live: 1,
        sourceNotes: srcNotes.map(schemaNote),
      }));
    } else {
      ops.push(O.set(['tracks', t, 'patterns', p, 'transform'], null));
    }
  }

  return { ops, result, program: prog, targetLen, multiVoice };
}

/** Recompute all derived voices for a live `transformLink` from the current subject notes on `sourceTrack`. */
function recomputeLinkOps(/** @type {any} */ s, /** @type {any} */ link, /** @type {number | null} */ editedPatIdx = null) {
  const srcTr = s.tracks[link.sourceTrack];
  if (!srcTr) return [];
  const piSrc = editedPatIdx != null && srcTr.patterns[editedPatIdx] ? editedPatIdx : (srcTr.cur || 0);
  const pat = srcTr.patterns[piSrc] || srcTr.patterns[0];
  if (!pat) return [];
  const from = link.sourceFrom || 0, to = link.sourceTo || barStepsOf(s) * 2;
  const bar = barStepsOf(s);
  const currentSubject = (pat.notes || []).filter((/** @type {any} */ x) => {
    const st = TT.startOf(x);
    return st >= from - 0.01 && st < to - 0.01 && (x.vc || 1) === 1;
  });
  const relIn = currentSubject.map((/** @type {any} */ x) => ({ ...x, s: Math.max(0, (x.s || 0) - from) }));
  const ctx = ctxOf(s, link.sourceTrack, { bars: Math.max(1, Math.round((to - from) / bar)), seed: link.program.seed });
  const result = T.run(link.program, relIn, ctx);
  const absOut = result.notes.map((/** @type {any} */ x) => schemaNote({ ...x, s: (x.s || 0) + from }));
  const distinctVoices = [...new Set(absOut.map((/** @type {any} */ x) => x.vc || 1))].sort((a, b) => a - b);

  /** @type {any[]} */
  const ops = [];
  distinctVoices.forEach((vc, vi) => {
    const ti = link.targetTracks[vi];
    if (ti == null || !s.tracks[ti]) return;
    const pi = ti === link.sourceTrack ? piSrc : (s.tracks[ti].cur || 0);
    const tPat = s.tracks[ti].patterns[pi];
    if (!tPat) return;
    let nextNotes = absOut.filter((/** @type {any} */ x) => (x.vc || 1) === vc);
    if (ti === link.sourceTrack) {
      // Preserve the musician's exact edited subject notes in [from, to) and replace only derived continuation
      const outside = (tPat.notes || []).filter((/** @type {any} */ x) => {
        const st = TT.startOf(x);
        return st < from - 0.01 || (st >= from - 0.01 && st < to - 0.01 && (x.vc || 1) === 1);
      });
      const derived = nextNotes.filter((/** @type {any} */ x) => TT.startOf(x) >= to - 0.01 || (x.vc || 1) !== 1);
      nextNotes = TT.sortNotes(outside.concat(derived)).map(schemaNote);
    } else {
      nextNotes = TT.sortNotes(nextNotes).map(schemaNote);
    }
    if (!O.equal(tPat.notes, nextNotes)) {
      ops.push(O.set(['tracks', ti, 'patterns', pi, 'notes'], nextNotes));
    }
  });
  return ops;
}

/** Document rule: when a note inside a live transformLink's subject changes, recompute all derived entries atomically. */
A.transformSyncRule = (/** @type {any} */ was, /** @type {any} */ song, /** @type {any[]} */ ops) => {
  if (!was || !song || !Array.isArray(ops) || !ops.length) return null;
  // Skip if this transaction already explicitly wrote transformLinks (i.e. transform.apply / writeOut itself)
  if (ops.some(op => op.path && (op.path[0] === 'transformLinks' || op.path[op.path.length - 1] === 'transform'))) return null;
  const links = Array.isArray(song.transformLinks) ? song.transformLinks : [];
  /** @type {any[]} */
  const follow = [];
  for (let li = 0; li < links.length; ++li) {
    const lk = links[li];
    if (!lk || !lk.live) continue;
    // Did this edit touch sourceTrack's notes?
    const noteOp = ops.find(op => op.path && op.path[0] === 'tracks' && op.path[1] === lk.sourceTrack && op.path.includes('notes'));
    if (!noteOp) continue;
    const editedPi = (noteOp.path[2] === 'patterns' && typeof noteOp.path[3] === 'number')
      ? noteOp.path[3]
      : (song.tracks[lk.sourceTrack]?.cur || 0);
    const oldPat = was.tracks[lk.sourceTrack]?.patterns?.[editedPi] || was.tracks[lk.sourceTrack]?.patterns?.[was.tracks[lk.sourceTrack]?.cur || 0];
    const newPat = song.tracks[lk.sourceTrack]?.patterns?.[editedPi];
    if (!oldPat || !newPat) continue;
    const from = lk.sourceFrom || 0, to = lk.sourceTo || barStepsOf(song) * 2;
    const subOf = (/** @type {any} */ pat) => (pat.notes || []).filter((/** @type {any} */ x) => {
      const st = TT.startOf(x);
      return st >= from - 0.01 && st < to - 0.01 && (x.vc || 1) === 1;
    });
    if (O.equal(subOf(oldPat), subOf(newPat))) continue;
    follow.push(...recomputeLinkOps(song, lk, editedPi));
    follow.push(O.set(['transformLinks', li, 'baseNotes'], subOf(newPat).map(schemaNote)));
  }
  return follow.length ? follow : null;
};

// Shared workspace helpers on S88App.transforms
A.transforms = {
  current: null,
  resolve: resolveProgram,
  ctxOf,
  readSourceNotes,
  buildApplyOps,
  recomputeLinkOps,
  allPrograms(/** @type {any} */ s) {
    const saved = Array.isArray(s?.transforms) ? s.transforms.map(T.normalize) : [];
    const seen = new Set(saved.map((/** @type {any} */ p) => p.id));
    return saved.concat(T.PRESETS.filter((/** @type {any} */ p) => !seen.has(p.id)));
  },
  activeLinkFor(/** @type {any} */ s, /** @type {number} */ t) {
    return (s?.transformLinks || []).find((/** @type {any} */ lk) => lk && lk.live && (lk.sourceTrack === t || (lk.targetTracks || []).includes(t))) || null;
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
      A.transforms.current = prog;
      Doc.dispatch(upsertProgramOps(c.s, prog), { label: 'New transform' });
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
      const cur = resolveProgram(c.s, a);
      const prog = T.normalize({
        ...cur,
        id: a.id || (a.name ? 'tx-' + String(a.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : cur.id),
        name: a.name || cur.name,
      });
      A.transforms.current = prog;
      Doc.dispatch(upsertProgramOps(c.s, prog), { label: 'Save transform' });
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
    when: (c, a) => !!T.cellAt(resolveProgram(c.s, a), a.r, a.c),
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
    when: (c, a) => !!T.cellAt(resolveProgram(c.s, a), a.r, a.c),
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
    when: (c, a) => !!T.cellAt(resolveProgram(c.s, a), a.r, a.c),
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
      const built = buildApplyOps(c.s, a);
      if (built.error || !built.ops.length) return false;
      A.transforms.current = built.program;
      Doc.dispatch(built.ops, { label: 'Apply ' + built.program.name });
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
      const hasPat = !!(pat && pat.transform && pat.transform.live);
      const hasLink = (c.s.transformLinks || []).some((/** @type {any} */ lk) => lk && lk.live && (!a.id || lk.id === a.id));
      return hasPat || hasLink;
    },
    whyNot: () => 'No live transform is attached here',
    run: (c, a) => {
      const t = a.t != null ? Number(a.t) : c.t;
      const tr = c.s.tracks[t];
      const p = a.p != null ? Number(a.p) : (tr?.cur || 0);
      /** @type {any[]} */
      const ops = [];
      if (tr?.patterns[p]?.transform) {
        ops.push(O.set(['tracks', t, 'patterns', p, 'transform'], null));
      }
      if (Array.isArray(c.s.transformLinks) && c.s.transformLinks.length) {
        const nextLinks = c.s.transformLinks.filter((/** @type {any} */ lk) => !(lk && (a.id ? lk.id === a.id : (lk.sourceTrack === t || (lk.targetTracks || []).includes(t)))));
        if (nextLinks.length !== c.s.transformLinks.length) {
          ops.push(O.set(['transformLinks'], nextLinks));
        }
      }
      if (!ops.length) return false;
      Doc.dispatch(ops, { label: 'Write out transform' });
      return true;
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
      const { notes: srcNotes, fromStep, toStep } = readSourceNotes(c.s, t, p, a);
      const relIn = srcNotes.map((/** @type {any} */ x) => ({ ...x, s: Math.max(0, (x.s || 0) - fromStep) }));
      const ctx = ctxOf(c.s, t, { bars: Math.max(1, Math.round((toStep - fromStep) / barStepsOf(c.s))) });
      return T.run(prog, relIn, ctx).check;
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
