// STELLATE 88 core: NOTATION, the direct MusicXML-aligned notation commands & composer workflows
// (docs/STELLATE88.md; ui/os/app/notation.js). Pure logic and commands, zero DOM/drawing.
// Defines window.S88Notation and registers C.defs('notation', [...]).
(function () {
'use strict';
const Host = window.S88Host;
const M = window.S88;
const C = window.S88C;
const O = window.S88Ops;
const E = window.S88Edits;
const S = window.S88Schema;
const L = window.S88L;
const A = window.S88App;
const U = window.S88State.U;
const Doc = window.S88Doc;
const Q = /** @type {any} */ (window).S88Piece;
const Score = /** @type {any} */ (window).S88Score;
const ScoreMarks = /** @type {any} */ (window).S88ScoreMarks;
const PV = /** @type {any} */ (window).S88PhraseVary;

const clamp = Host.clamp;
const clone = O.clone;
const DIVS = [2, 1, 0.5, 4 / 3, 2 / 3];
const r2 = (/** @type {number} */ x) => Math.round(x * 100) / 100;
const rnd = (/** @type {() => number} */ r, /** @type {number} */ n) => Math.floor(r() * n);
const rateOf = (/** @type {any} */ tr) => 1 / (DIVS[tr?.div ?? 1] || 1);
const barStepsOf = (/** @type {any} */ s) => Q.metre(s).bar;
const barBeatsOf = (/** @type {any} */ s) => barStepsOf(s) / 4;
const noteStart = (/** @type {any} */ n) => (n.s || 0) + (n.o || 0) / 100;

// ======================================================================= Selection State (Headless & UI shared)
const emptySel = () => ({
  track: 0,
  tracks: /** @type {number[]} */ ([]),
  fromBar: 0,
  toBar: 0,
  fromStep: 0,
  toStep: 0,
  notes: /** @type {any[]} */ ([]),
});
let selection = emptySel();

const selUndoMap = /** @type {WeakMap<any, { before: any, after: any }>} */ (new WeakMap());
Doc.listeners.push((why, applied, recorded) => {
  if (why === 'load') {
    selection = emptySel();
    return;
  }
  const undo = why === 'undo', replay = undo || why === 'redo';
  const ops = replay ? recorded : applied;
  let lastEntry = /** @type {{ before: any, after: any } | null} */ (null);
  const beforeFallback = !replay && selection.notes.length ? clone(selection) : null;
  for (let k = 0; k < ops.length; k++) {
    const i = undo ? ops.length - 1 - k : k;
    const entry = selUndoMap.get(ops[i]);
    if (!entry) continue;
    if (!replay && recorded[i]) {
      Doc.noted.add(recorded[i]);
      selUndoMap.set(recorded[i], entry);
    }
    lastEntry = entry;
    selection = clone(undo ? entry.before : entry.after);
  }
  if (!replay && selection.notes.length && ops.some(o => E.byRule.has(o))) {
    const nextNotes = selection.notes.map(sn => {
      let idx = sn.i;
      for (const o of ops) {
        if (!E.byRule.has(o) || o.op !== 'splice' || o.path[0] !== 'tracks' || o.path[1] !== sn.t || o.path[2] !== 'patterns' || o.path[3] !== sn.p || o.path[4] !== 'notes') continue;
        const at = /** @type {number} */ (o.at);
        if (idx === at) return null;
        if (idx > at) idx -= 1;
      }
      return { ...sn, i: idx };
    }).filter(Boolean);
    selection = { ...clone(selection), notes: nextNotes };
    if (lastEntry) {
      lastEntry.after = clone(selection);
    } else if (beforeFallback && recorded[0]) {
      Doc.noted.add(recorded[0]);
      selUndoMap.set(recorded[0], { before: beforeFallback, after: clone(selection) });
    }
    if (/** @type {any} */ (M).song) syncRollSelection(/** @type {any} */ (M).song);
  }
});

function syncRollSelection(/** @type {any} */ s) {
  const list = selection.notes || [];
  if (!list.length) return;
  const t = list[0].t, p = list[0].p;
  if (t == null || p == null || !s.tracks[t]?.patterns[p]) return;
  if (list.every((/** @type {any} */ x) => x.t === t && x.p === p && x.i != null)) {
    U.roll.sel = [...new Set(list.map((/** @type {any} */ x) => x.i))].filter(i => i >= 0 && i < s.tracks[t].patterns[p].notes.length).sort((a, b) => a - b);
    U.roll.selKey = t + ':' + p;
  }
}

function recordSelection(/** @type {any[]} */ ops, /** @type {any} */ nextSel, /** @type {any} */ s) {
  const clean = {
    track: nextSel.track ?? 0,
    tracks: [...new Set((nextSel.tracks || []).filter((/** @type {any} */ t) => Number.isInteger(t) && t >= 0))],
    fromBar: Math.max(0, nextSel.fromBar | 0),
    toBar: Math.max(nextSel.fromBar | 0, nextSel.toBar | 0),
    fromStep: Math.max(0, nextSel.fromStep || 0),
    toStep: Math.max(nextSel.fromStep || 0, nextSel.toStep || 0),
    notes: clone(nextSel.notes || []),
  };
  if (ops.length) selUndoMap.set(ops[0], { before: clone(selection), after: clean });
  selection = clean;
  if (s) syncRollSelection(s);
  return ops;
}

// ======================================================================= Bar / Section / Pattern Addressing
function barStepsAt(/** @type {any} */ s, /** @type {number} */ w) {
  const base = barStepsOf(s);
  const bars = s.score?.bars;
  if (!Array.isArray(bars) || !bars.length) return base;
  let cur = base;
  for (let i = 0; i < bars.length; ++i) {
    const b = bars[i], bi = b?.barIndex ?? i;
    if (bi > w) break;
    if (b?.num >= 1 && b.num <= 32 && [1,2,4,8,16].includes(b.den)) cur = b.num * 16 / b.den;
  }
  return cur;
}

function writtenBarStepStart(/** @type {any} */ s, /** @type {number} */ barIdx) {
  if (barIdx <= 0) return 0;
  const bars = s.score?.bars;
  if (!Array.isArray(bars) || !bars.some((/** @type {any} */ b) => b?.num && b?.den)) {
    return barIdx * barStepsOf(s);
  }
  let sum = 0;
  for (let w = 0; w < barIdx; ++w) sum += barStepsAt(s, w);
  return sum;
}

function writtenBarStepSpan(/** @type {any} */ s, /** @type {number} */ b0, /** @type {number} */ b1) {
  let sum = 0;
  for (let w = b0; w <= b1; ++w) sum += barStepsAt(s, w);
  return sum;
}

function playedBarToSongStep(/** @type {any} */ s, /** @type {number} */ pb) {
  if (pb <= 0) return 0;
  const pm = s.score?.playMap;
  const bars = s.score?.bars;
  if (!pm?.playOrder?.length || !Array.isArray(bars) || !bars.some((/** @type {any} */ b) => b?.num && b?.den)) {
    return pb * barStepsOf(s);
  }
  let sum = 0;
  for (let i = 0; i < pb && i < pm.playOrder.length; ++i) {
    sum += barStepsAt(s, pm.playOrder[i]);
  }
  if (pb > pm.playOrder.length) sum += (pb - pm.playOrder.length) * barStepsOf(s);
  return sum;
}

function songStepToPlayedBar(/** @type {any} */ s, /** @type {number} */ songStep) {
  if (songStep <= 0) return 0;
  const pm = s.score?.playMap;
  const bars = s.score?.bars;
  if (!pm?.playOrder?.length || !Array.isArray(bars) || !bars.some((/** @type {any} */ b) => b?.num && b?.den)) {
    return Math.floor(songStep / Math.max(1, barStepsOf(s)) + 1e-6);
  }
  let at = 0;
  for (let pb = 0; pb < pm.playOrder.length; ++pb) {
    const len = barStepsAt(s, pm.playOrder[pb]);
    if (songStep < at + len - 1e-6) return pb;
    at += len;
  }
  return pm.playOrder.length + Math.floor((songStep - at) / Math.max(1, barStepsOf(s)) + 1e-6);
}

function writtenBarCount(/** @type {any} */ s) {
  if (s.score?.playMap?.writtenBars > 0) return s.score.playMap.writtenBars;
  const end = E.songBars(s) * 16;
  if (!s.score?.bars?.length) return Math.max(1, Math.ceil(end / barStepsOf(s)));
  let bar = 0, at = 0;
  while (at < end) at += barStepsAt(s, bar++);
  return Math.max(1, bar);
}

/** Map a 0-based written bar index to the played step offset in the linear song timeline. */
function writtenBarToSongStep(/** @type {any} */ s, /** @type {number} */ barIdx) {
  const pm = s.score?.playMap;
  if (pm?.barToPlayed?.[barIdx]?.length) {
    return playedBarToSongStep(s, pm.barToPlayed[barIdx][0]);
  }
  if (pm?.writtenBars > 0 && barIdx >= pm.writtenBars) {
    const playedEnd = pm.playOrder?.length ? playedBarToSongStep(s, pm.playOrder.length) : pm.writtenBars * barStepsOf(s);
    let extra = 0;
    for (let w = pm.writtenBars; w < barIdx; ++w) extra += barStepsAt(s, w);
    return playedEnd + extra;
  }
  return writtenBarStepStart(s, Math.max(0, barIdx));
}

/** Resolve all played linear step intervals for a written bar range [fromBar, toBar]. */
function playedOccurrencesForWritten(/** @type {any} */ s, /** @type {number} */ fromBar, /** @type {number} */ toBar) {
  const pm = s.score?.playMap;
  if (!pm?.barToPlayed?.length) {
    const a = writtenBarStepStart(s, fromBar);
    return [{ a, b: a + writtenBarStepSpan(s, fromBar, toBar), barOffset: fromBar }];
  }
  const spans = [];
  for (let bar = fromBar; bar <= toBar; ++bar) {
    for (const pb of pm.barToPlayed[bar] || []) {
      const a = playedBarToSongStep(s, pb);
      spans.push({ a, b: a + barStepsAt(s, bar), barOffset: bar });
    }
  }
  return spans;

}

/** Derive the written bar index and played songStep for a pattern-local step `stepInPat` on track `t`, pattern `p`. */
function resolvePatternNotePlace(/** @type {any} */ s, /** @type {number} */ t, /** @type {number} */ p, /** @type {number} */ stepInPat, /** @type {number} */ idx, /** @type {any} */ explicitBar, /** @type {number} */ firstStep = stepInPat) {
  const bs = barStepsOf(s), f = rateOf(s.tracks[t]);
  const sEff = stepInPat / f;
  if (explicitBar != null) {
    const at = writtenBarToSongStep(s, explicitBar);
    const loc = locateStep(s, t, at);
    const offset = loc?.p === p ? loc.localStep / f : Math.floor(firstStep / f / bs) * bs;
    const songStep = Math.max(0, at + sEff - offset);
    let wb = explicitBar, start = at;
    while (wb > 0 && songStep < start - .001) start -= barStepsAt(s, --wb);
    while (songStep >= start + barStepsAt(s, wb) - .001) start += barStepsAt(s, wb++);
    return { writtenBar: wb, songStep };
  }
  const selMatch = selection.notes.find(x => x.t === t && x.p === p && x.i === idx && x.bar != null);
  const wantStep = selMatch ? writtenBarToSongStep(s, selMatch.bar) : null;
  let at = 0, foundSecStart = -1;
  for (let k = 0; k < s.sections.length; ++k) {
    const sec = s.sections[k], secSteps = sec.bars * (sec.repeat || 1) * 16;
    const sc = E.sceneOf(s, k);
    if (sc?.pats?.[t] === p) {
      if (wantStep != null && wantStep >= at - 1e-6 && wantStep < at + secSteps - 1e-6) {
        foundSecStart = at;
        break;
      }
      if (foundSecStart < 0) foundSecStart = at;
    }
    at += secSteps;
  }
  const songStep = (foundSecStart >= 0 ? foundSecStart : 0) + sEff;
  const pb = songStepToPlayedBar(s, songStep);
  const pm = s.score?.playMap;
  const writtenBar = pm?.playedToBar?.[pb] != null ? pm.playedToBar[pb] : pb;
  return { writtenBar, songStep };
}

/** Ensure song has sections covering at least `toStep` sixteenths, and every section in `[aStep, bStep)`
 * has an unshared scene + unshared pattern of sufficient length for track `t`. */
function ensureRangeWritable(/** @type {any} */ d, /** @type {number} */ t, /** @type {number} */ aStep, /** @type {number} */ bStep, /** @type {boolean} */ keepShared = false) {
  const s0 = d.s, tr0 = s0.tracks[t];
  if (!tr0 || tr0.mode === 4) return { ok: false, why: 'Choose a track that plays notes or drums.' };
  const bar = barStepsOf(s0), u = Q.unit(s0);
  while (E.songBars(d.s) * 16 < bStep) {
    const curLong = E.songBars(d.s) * 16;
    const want = Math.ceil((bStep - curLong) / bar);
    const n = Math.ceil(Math.max(1, Math.min(8, want)) / u) * u;
    const at = d.s.sections.length;
    if (!E.sceneRoom(d.s) || at >= 512) return { ok: false, why: E.SCENES_FULL };
    const by = E.sceneOf(d.s, at - 1), id = E.newSceneId(d.s);
    const first = Math.round(curLong / bar) + 1;
    const scene = { id, name: 'BARS ' + first + '-' + (first + n - 1), color: 't' + (d.s.scenes.length % 8), pats: d.s.tracks.map(() => -1), prog: by?.prog || d.s.progs?.[0]?.id || '' };
    d.add([O.insert(['scenes'], d.s.scenes.length, scene)]);
    d.add(E.addSection(d.s, at, id, Math.max(1, Math.round(n * bar / 16))));
  }
  const f = rateOf(d.s.tracks[t]);
  let at = 0;
  for (let k = 0; k < d.s.sections.length; ++k) {
    const sec = d.s.sections[k], secSteps = sec.bars * (sec.repeat || 1) * 16;
    const from = at, end = at + secSteps;
    at = end;
    if (end <= aStep + 1e-6 || from >= bStep - 1e-6) continue;
    // Unlink section if shared by another section when editing a partial song or non-repeat section
    if (!keepShared && E.sceneSections(d.s, k).length > 1) {
      if (!E.sceneRoom(d.s)) return { ok: false, why: E.SCENES_FULL };
      d.add(E.unlinkSection(d.s, k));
    }
    const tr = d.s.tracks[t], sc = E.sceneOf(d.s, k), scIdx = E.sceneIndex(d.s, sc.id);
    const want = Math.round(sec.bars * 16 * f);
    if (want > 256) return { ok: false, why: `Section ${k + 1} is too long for one pattern (max 256 steps).` };
    const pi = sc.pats[t] ?? -1, old = pi >= 0 ? tr.patterns[pi] : null;
    const sharedPat = pi >= 0 && d.s.scenes.some((/** @type {any} */ x, /** @type {number} */ idx) => idx !== scIdx && x.pats[t] === pi);
    if (old && old.len >= want && !sharedPat) continue;
    if (old?.subs?.length && old.len < want) return { ok: false, why: `${tr.name}'s pattern ${old.name} contains a SUB loop.` };
    const pat = old ? E.ownPattern(d.s, clone(old)) : E.newPattern(sc.name || E.nextPatternName(tr), want);
    if (old && old.len < want) {
      const turns = Math.ceil(want / Math.max(1, old.len));
      const notes = [];
      for (let r = 0; r < turns; ++r) {
        for (const x of old.notes || []) {
          if (x.s < old.len && x.s + r * old.len < want) {
            const y = { ...x, s: x.s + r * old.len };
            delete y.id; delete y.lines;
            notes.push(y);
          }
        }
      }
      pat.notes = notes;
      pat.lanes = (old.lanes || []).map((/** @type {any} */ l) => ({ ...l, vals: Array.from({ length: want }, (_, i) => l.vals[i % Math.max(1, l.vals.length)] ?? -1) }));
      delete pat.spans;
      pat.len = want;
    }
    if (old && !sharedPat) {
      d.add([O.set(['tracks', t, 'patterns', pi], pat)]);
    } else {
      if (tr.patterns.length >= E.PATTERNS_MAX) return { ok: false, why: `${tr.name} holds ${E.PATTERNS_MAX} patterns at most.` };
      pat.name = String(sc.name || E.nextPatternName(tr)).slice(0, 24);
      d.add([O.insert(['tracks', t, 'patterns'], tr.patterns.length, pat), O.set(['scenes', scIdx, 'pats', t], tr.patterns.length)]);
    }
  }
  return { ok: true };
}

// A pattern index alone identifies every turn. In the score a hit
// also carries the written bar. Expand the loop before moving that turn.
function localNotes(/** @type {any} */ d, /** @type {number} */ t,
    /** @type {number} */ p, /** @type {number[]} */ idxs, /** @type {any} */ bar) {
  if (bar == null || !idxs.length) return { p, idxs };
  const at = writtenBarToSongStep(d.s, bar);
  const first = locateStep(d.s, t, at);
  if (!first?.pat || first.p !== p) return { p, idxs };
  const shared = d.s.score?.playMap?.barToPlayed?.[bar]?.length > 1;
  const wr = ensureRangeWritable(d, t, at, at + .01, shared);
  if (!wr.ok) { Host.say(wr.why); return null; }
  const loc = locateStep(d.s, t, at);
  if (!loc?.pat) return null;
  if (loc.pat.len === first.pat.len) return { p: loc.p, idxs };
  const notes = idxs.map(i => {
    const src = first.pat.notes[i];
    const turn = Math.ceil((loc.localStep - noteStart(src) - .01) / first.pat.len);
    const step = src.s + Math.max(0, turn) * first.pat.len;
    return loc.pat.notes.findIndex((/** @type {any} */ n) =>
      n.s === step && n.n === src.n && n.vc === src.vc && n.o === src.o);
  });
  return notes.includes(-1) ? null : { p: loc.p, idxs: notes };
}

/** Locate the section, pattern, and pattern-local step offset for a linear songStep on track `t`. */
function locateStep(/** @type {any} */ s, /** @type {number} */ t, /** @type {number} */ songStep) {
  const tr = s.tracks[t], f = rateOf(tr);
  let at = 0;
  for (let k = 0; k < s.sections.length; ++k) {
    const sec = s.sections[k], secSteps = sec.bars * (sec.repeat || 1) * 16;
    if (songStep >= at - 1e-6 && songStep < at + secSteps - 1e-6) {
      const sc = E.sceneOf(s, k), pi = sc?.pats?.[t] ?? -1;
      const pat = pi >= 0 ? tr.patterns[pi] : null;
      const local = (songStep - at) * f;
      return { k, sec, secStart: at, secSteps, p: pi, pat, localStep: pat ? local % pat.len : local };
    }
    at += secSteps;
  }
  return null;
}

// Some repeats share one pattern. Others have separate attacks in
// the linear song, especially when the repeat cuts through a section.
function otherPasses(/** @type {any} */ s, /** @type {number} */ bar) {
  const turns = s.score?.playMap?.barToPlayed?.[bar] || [];
  return turns.slice(1).map((/** @type {number} */ pb) =>
    playedBarToSongStep(s, pb) - playedBarToSongStep(s, turns[0]));
}

function copiesOf(/** @type {any} */ s, /** @type {number} */ t,
    /** @type {number} */ p, /** @type {number} */ i, /** @type {any} */ bar) {
  const src = s.tracks[t].patterns[p].notes[i];
  const out = [{ p, i, delta: 0 }];
  if (!s.score?.playMap) return out;
  const at = resolvePatternNotePlace(s, t, p, noteStart(src), i, null);
  for (const offset of otherPasses(s, bar ?? at.writtenBar)) {
    const q = locateStep(s, t, at.songStep + offset);
    if (!q?.pat) continue;
    const idx = q.pat.notes.findIndex((/** @type {any} */ n) =>
      Math.abs(noteStart(n) - q.localStep) < .005 && n.n === src.n &&
      (n.vc || 1) === (src.vc || 1));
    if (idx < 0 || out.some(x => x.p === q.p && x.i === idx)) continue;
    out.push({ p: q.p, i: idx, delta: q.pat.notes[idx].s - src.s });
  }
  return out;
}

function removeWritten(/** @type {any} */ d, /** @type {number} */ t,
    /** @type {number} */ p, /** @type {number[]} */ idxs, /** @type {any} */ bar) {
  if (d.s.score?.marks?.length) {
    const notes = d.s.tracks[t].patterns[p].notes;
    const gone = idxs.map(i => ({
      note: notes[i],
      bar: resolvePatternNotePlace(d.s, t, p, noteStart(notes[i]), i, bar).writtenBar,
    }));
    setScoreMeta(d, sc => {
      sc.marks = sc.marks.filter((/** @type {any} */ m) =>
        m.t !== t || !gone.some(q => m.bar === q.bar && m.step === q.note.s &&
          (m.n == null || m.n === q.note.n)));
      if (!sc.marks.length) delete sc.marks;
      return sc;
    });
  }
  const byPattern = /** @type {Map<number, Set<number>>} */ (new Map());
  for (const idx of idxs) for (const q of copiesOf(d.s, t, p, idx, bar)) {
    if (!byPattern.has(q.p)) byPattern.set(q.p, new Set());
    byPattern.get(q.p)?.add(q.i);
  }
  for (const [pat, ids] of byPattern) d.add(E.removeNotes(d.s, t, pat, [...ids]));
}

/** Pack a continuous step + fields into a valid S88Schema.note object. */
function buildNote(/** @type {number} */ stepAt, /** @type {number} */ pitch, /** @type {any} */ fields = {}) {
  let s = Math.floor(Math.max(0, stepAt) + 1e-6);
  let o = Math.round((Math.max(0, stepAt) - s) * 100);
  if (o >= 100) { s += 1; o = 0; }
  if (o < 0) o = 0;
  const base = {
    s: clamp(s, 0, 255),
    n: clamp(Math.round(pitch), 0, 127),
    l: clamp(r2(fields.l ?? 4), 0.01, 256),
    v: clamp(Math.round(fields.v ?? 100), 1, 127),
  };
  if (o) base.o = o;
  else if (fields.o) base.o = clamp(Math.round(fields.o * 100) / 100, -100, 100);
  if (fields.vc != null && fields.vc >= 1 && fields.vc <= 4) base.vc = Math.round(fields.vc);
  if (fields.sp != null && fields.sp >= -2 && fields.sp <= 2 && fields.sp !== 0) base.sp = Math.round(fields.sp);
  if (Array.isArray(fields.tup) && fields.tup.length >= 2) base.tup = fields.tup.slice(0, 3).map((/** @type {number} */ x) => clamp(Math.round(x), 1, 16));
  if (fields.fi != null && fields.fi >= 1 && fields.fi <= 5) base.fi = Math.round(fields.fi);
  if (typeof fields.w === 'string' && fields.w) base.w = fields.w.slice(0, 24);
  if (fields.j != null && fields.j > 0) base.j = clamp(Math.round(fields.j), 0, 15);
  if (fields.a) base.a = 1;
  return M.note(base);
}

function setScoreMeta(/** @type {any} */ d, /** @type {(sc: any) => any} */ fn) {
  const cur = clone(d.s.score || {});
  const next = fn(cur);
  if (!next || !Object.keys(next).length) {
    if (d.s.score != null) d.add([O.set(['score'], undefined)]);
  } else {
    d.add([O.set(['score'], next)]);
  }
}

/** Add/remove/replace a mark in `song.score.marks`. */
function upsertMark(/** @type {any} */ sc, /** @type {any} */ mk, /** @type {boolean} */ removeOnly = false) {
  const list = Array.isArray(sc.marks) ? sc.marks.slice() : [];
  const match = (/** @type {any} */ x) => x && x.kind === mk.kind && (x.t == null || mk.t == null || x.t === mk.t) && (x.bar == null || mk.bar == null || x.bar === mk.bar) && (mk.step == null || x.step == null || Math.abs(x.step - mk.step) < 0.05) && (mk.n == null || x.n == null || x.n === mk.n);
  const filtered = list.filter(x => !match(x));
  if (!removeOnly) filtered.push(mk);
  if (filtered.length) sc.marks = filtered;
  else delete sc.marks;
}

/** Helper to get the target tracks for multi-staff / two-hand or single-track notation operations. */
function targetTracksFor(/** @type {any} */ s, /** @type {any} */ a, /** @type {number} */ fallbackT) {
  if (Array.isArray(a.tracks) && a.tracks.length) {
    return [...new Set(a.tracks.filter((/** @type {any} */ t) => Number.isInteger(t) && s.tracks[t] && s.tracks[t].mode !== 4))];
  }
  const t = a.t != null ? a.t : (selection.tracks.length ? selection.tracks[0] : fallbackT);
  if (!s.tracks[t] || s.tracks[t].mode === 4) return [];
  if (a.bothHands) {
    const h = Q.hands(s, t);
    const out = [h.right, h.left].filter(x => x >= 0 && s.tracks[x] && s.tracks[x].mode !== 4);
    if (out.length) return [...new Set(out)];
  }
  if (a.t == null && selection.tracks.length > 1) {
    return selection.tracks.filter(x => s.tracks[x] && s.tracks[x].mode !== 4);
  }
  return [t];
}

// ======================================================================= Helpers for bar insertion/removal & repeats
function shiftScoreBars(/** @type {any} */ sc, /** @type {number} */ atBar, /** @type {number} */ delta, /** @type {number} */ barBeats) {
  if (!sc || !delta) return sc;
  const out = clone(sc);
  const shiftIdx = (/** @type {number} */ b) => {
    if (delta < 0 && b >= atBar && b < atBar - delta) return -1;
    return b >= atBar ? b + delta : b;
  };
  if (Array.isArray(out.bars)) {
    out.bars = out.bars.map((/** @type {any} */ b) => {
      const nb = shiftIdx(b.barIndex);
      return nb < 0 ? null : { ...b, barIndex: nb, ...(b.number && /^\d+$/.test(b.number) ? { number: String(nb + 1) } : {}) };
    }).filter(Boolean);
  }
  if (Array.isArray(out.repeats)) {
    out.repeats = out.repeats.map((/** @type {any} */ r) => {
      let a = r.fromBar, b = r.toBar;
      if (delta > 0) {
        if (a >= atBar) a += delta;
        if (b >= atBar) b += delta;
      } else {
        const rmEnd = atBar - delta;
        if (b < atBar) { /* unchanged */ }
        else if (a >= rmEnd) { a += delta; b += delta; }
        else {
          if (a >= atBar && b < rmEnd) return null;
          if (a >= atBar) a = atBar;
          b = Math.max(a, b >= rmEnd ? b + delta : atBar - 1);
        }
      }
      const endings = Array.isArray(r.endings) ? r.endings.map((/** @type {any} */ e) => {
        const ea = shiftIdx(e.fromBar), eb = shiftIdx(e.toBar);
        if (ea < 0 && eb < 0) return null;
        const na = ea < 0 ? atBar : ea, nb = eb < 0 ? Math.max(na, atBar - 1) : eb;
        return nb >= na ? { ...e, fromBar: na, toBar: nb } : null;
      }).filter(Boolean) : undefined;
      return { ...r, fromBar: a, toBar: b, ...(endings?.length ? { endings } : {}) };
    }).filter(Boolean);
  }
  if (Array.isArray(out.jumps)) {
    out.jumps = out.jumps.map((/** @type {any} */ j) => {
      const nb = shiftIdx(j.bar);
      if (nb < 0) return null;
      const tb = j.targetBar != null && j.targetBar >= 0 ? shiftIdx(j.targetBar) : j.targetBar;
      return { ...j, bar: nb, ...(tb != null ? { targetBar: tb } : {}) };
    }).filter(Boolean);
  }
  if (Array.isArray(out.rests)) {
    out.rests = out.rests.map((/** @type {any} */ r) => {
      const nb = shiftIdx(r.bar);
      return nb < 0 ? null : { ...r, bar: nb };
    }).filter(Boolean);
  }
  if (Array.isArray(out.marks)) {
    out.marks = out.marks.map((/** @type {any} */ m) => {
      if (m.bar != null) {
        const nb = shiftIdx(m.bar);
        return nb < 0 ? null : { ...m, bar: nb };
      }
      if (m.beat != null) {
        const ob = Math.floor(m.beat / barBeats + 1e-6), nb = shiftIdx(ob);
        return nb < 0 ? null : { ...m, beat: nb * barBeats + (m.beat - ob * barBeats) };
      }
      return m;
    }).filter(Boolean);
  }
  delete out.playMap;
  return out;
}

// Make a cut through the actual turns, leaving other scenes alone.
function prepareCut(/** @type {any} */ d, /** @type {number} */ k, /** @type {number} */ start) {
  for (let t = 0; t < d.s.tracks.length; ++t) {
    if (d.s.tracks[t].mode === 4 || !(E.sceneOf(d.s, k)?.pats[t] >= 0)) continue;
    const wr = ensureRangeWritable(d, t, start, start + .01);
    if (!wr.ok) { Host.say(wr.why); return false; }
  }
  return true;
}

// At a fractional section boundary, rebuild from the old written
// positions before shifting the repeat map. A blank bar has no source.
function needsGridCut(/** @type {any} */ s) {
  return barStepsOf(s) !== 16 || s.score?.bars?.some((/** @type {any} */ b) =>
    b?.num && b.den && b.num !== b.den);
}
function cutMeasures(/** @type {any} */ s, /** @type {number} */ at,
    /** @type {number} */ delta) {
  const sources = Array.from({ length: writtenBarCount(s) }, (_, i) => i);
  if (delta > 0) sources.splice(at, 0, ...Array(delta).fill(-1));
  else sources.splice(at, -delta);
  const nextScore = shiftScoreBars(s.score || {}, at, delta, barStepsAt(s, at) / 4);
  const result = Score.syncRepeats(s, {
    writtenBars: sources.length, sources, nextScore,
    repeats: nextScore.repeats || [], jumps: nextScore.jumps || [],
  });
  if (!result.ok) { Host.say(result.why); return false; }
  return result.ops;
}

/** Ensure distinct scene and pattern for every section matching an ending's played bars so 1st/2nd endings edit independently. */
function isolateEndingSections(/** @type {any} */ d, /** @type {any} */ repeat) {
  const pm = d.s.score?.playMap;
  if (!pm?.barToPlayed || !Array.isArray(repeat?.endings)) return;
  const ends = repeat.endings;
  // Find section indices touched by each ending
  const secBarRanges = [];
  let cur = 0;
  for (let k = 0; k < d.s.sections.length; ++k) {
    const b = Math.max(1, d.s.sections[k].bars || 4) * Math.max(1, d.s.sections[k].repeat || 1);
    secBarRanges.push({ k, from: cur, to: cur + b });
    cur += b;
  }
  const secUsedByOther = (/** @type {number} */ secK) => {
    const scId = d.s.sections[secK].scene;
    return d.s.sections.some((/** @type {any} */ sec, /** @type {number} */ j) => j !== secK && sec.scene === scId);
  };
  for (const e of ends) {
    for (let wb = e.fromBar; wb <= e.toBar; ++wb) {
      for (const pb of pm.barToPlayed[wb] || []) {
        const sr = secBarRanges.find(x => pb >= x.from && pb < x.to);
        if (!sr) continue;
        if (secUsedByOther(sr.k) && E.sceneRoom(d.s)) {
          d.add(E.unlinkSection(d.s, sr.k));
        }
        const sc = E.sceneOf(d.s, sr.k), scIdx = E.sceneIndex(d.s, sc.id);
        for (let t = 0; t < d.s.tracks.length; ++t) {
          const pi = sc.pats[t];
          if (pi == null || pi < 0) continue;
          const shared = d.s.scenes.some((/** @type {any} */ other, /** @type {number} */ oi) => oi !== scIdx && other.pats[t] === pi);
          if (shared && d.s.tracks[t].patterns.length < E.PATTERNS_MAX) {
            d.add(E.copyCell(d.s, sr.k, t));
          }
        }
      }
    }
  }
}

function applySyncRepeats(/** @type {any} */ d, /** @type {number} */ writtenBars, /** @type {any[]} */ repeats, /** @type {any[]} */ jumps) {
  const res = Score.syncRepeats(d.s, { writtenBars, repeats, jumps });
  if (!res.ok) return res;
  if (res.ops?.length) d.add(res.ops);
  for (const r of repeats) {
    if (r.endings?.length) isolateEndingSections(d, r);
  }
  return { ok: true };
}

function hasUsableClef(/** @type {any} */ v) {
  if (typeof v === 'string') return /^(treble|bass|alto|tenor|perc|percussion|G|F|C|treble-8|treble\+8)$/i.test(v);
  return !!v && typeof v === 'object' && typeof v.sign === 'string';
}
function normClefObj(/** @type {any} */ v, /** @type {number} */ staff = 1) {
  if (v && typeof v === 'object') return { staff: v.staff || staff, sign: v.sign || 'G', line: v.line || (v.sign === 'F' ? 4 : v.sign === 'C' ? 3 : 2), ...(v.octaveChange ? { octaveChange: v.octaveChange } : {}) };
  const s = String(v || 'treble').toLowerCase();
  if (s === 'bass' || s === 'f') return { staff, sign: 'F', line: 4 };
  if (s === 'alto') return { staff, sign: 'C', line: 3 };
  if (s === 'tenor') return { staff, sign: 'C', line: 4 };
  if (s === 'perc' || s === 'percussion') return { staff, sign: 'percussion', line: 3 };
  if (s === 'treble-8') return { staff, sign: 'G', line: 2, octaveChange: -1 };
  if (s === 'treble+8') return { staff, sign: 'G', line: 2, octaveChange: 1 };
  return { staff, sign: 'G', line: 2 };
}

// ======================================================================= Commands (scope: 'notation')
const WRITES_NOTES = ['tracks.*.patterns', 'tracks.*.cur', 'tracks.*.chalk', 'sections', 'scenes', 'score'];
const WRITES_STRUCT = ['tracks.*.patterns', 'tracks.*.cur', 'tracks.*.chalk', 'sections', 'scenes', 'score'];
const WRITES_ATTR = ['tracks.*.patch', 'tracks.*.playsInto', 'meter', 'key', 'scale', 'bpm', 'tempo', 'score'];

C.defs('notation', [
  // 1. Selection helper (headless & UI synchronized)
  {
    id: 'notation.select',
    args: { tracks: 'list?', fromBar: 'int?', toBar: 'int?', fromStep: 'num?', toStep: 'num?', notes: 'list?', clear: 'bool?' },
    label: 'SELECT IN SCORE',
    icon: 'noteSelect',
    tip: 'Select a note, bar range, or phrase in the score',
    writes: [],
    when: (c, a) => a.clear ? true : (a.fromBar == null || a.fromBar >= 0) && (a.toBar == null || a.toBar >= (a.fromBar || 0)),
    whyNot: () => 'Select a valid bar range starting at bar 0 or later',
    gen: (c) => ({ tracks: [c.t], fromBar: 0, toBar: 0 }),
    run: (c, a) => {
      if (a.clear) {
        selection = emptySel();
        U.roll.sel = [];
        return;
      }
      const trks = Array.isArray(a.tracks) && a.tracks.length ? a.tracks.filter((/** @type {any} */ t) => Number.isInteger(t) && !!c.s.tracks[t]) : [c.t];
      const b0 = Math.max(0, a.fromBar ?? 0), b1 = Math.max(b0, a.toBar ?? b0);
      const bs = barStepsOf(c.s);
      const s0 = a.fromStep ?? b0 * bs, s1 = a.toStep ?? (b1 + 1) * bs;
      let notes = Array.isArray(a.notes) ? clone(a.notes) : [];
      if (!notes.length && trks.length) {
        for (const t of trks) {
          const songStep0 = writtenBarToSongStep(c.s, b0);
          const loc = locateStep(c.s, t, songStep0);
          if (loc && loc.pat) {
            const f = rateOf(c.s.tracks[t]);
            const patEnd = loc.localStep + (s1 - s0) * f;
            loc.pat.notes.forEach((/** @type {any} */ nt, /** @type {number} */ i) => {
              if (nt.s >= loc.localStep - 0.01 && nt.s < patEnd - 0.01) {
                notes.push({ t, p: loc.p, i, s: nt.s, n: nt.n, bar: b0 + Math.floor((nt.s - loc.localStep) / (bs * f)), vc: nt.vc || 1 });
              }
            });
          }
        }
      }
      selection = { track: trks[0] ?? c.t, tracks: trks, fromBar: b0, toBar: b1, fromStep: s0, toStep: s1, notes };
      syncRollSelection(c.s);
    },
  },

  // 2. Insert note / chord / rest
  {
    id: 'notation.note.put',
    args: { t: 'int?', bar: 'int?', step: 'num?', s: 'num?', n: 'int?', notes: 'list?', l: 'num?', v: 'int?', vc: 'int?', sp: 'int?', tup: 'list?', fi: 'int?', rest: 'bool?' },
    label: 'PUT NOTE IN SCORE',
    icon: 'pencil',
    tip: 'Insert a note, chord, or rest at a bar and step in the score',
    writes: WRITES_NOTES,
    when: (c, a) => {
      const t = a.t ?? c.t, tr = c.s.tracks[t];
      if (!tr || tr.mode === 4) return false;
      if (a.bar != null && a.bar < 0) return false;
      if (Array.isArray(a.notes)) return a.notes.length > 0 && a.notes.every((/** @type {any} */ x) => x && Number.isFinite(x.n) && x.n >= 0 && x.n <= (tr.mode === 3 ? M.padsOf(tr) - 1 : 127));
      if (!a.rest && a.n != null && (a.n < 0 || a.n > (tr.mode === 3 ? M.padsOf(tr) - 1 : 127))) return false;
      return true;
    },
    whyNot: () => 'Choose a non-audio track and valid pitch/bar position',
    gen: (c, r) => ({ t: c.drum ? 1 : c.t, bar: 0, step: rnd(r, 4) * 4, n: 60 + rnd(r, 12), l: 4 }),
    run: (c, a) => {
      const t = a.t ?? c.t, bar0 = Math.max(0, a.bar ?? 0);
      const bs = barStepsAt(c.s, bar0), bb = bs / 4;
      const songBase = writtenBarToSongStep(c.s, bar0);
      const stepInSong = a.bar != null ? songBase + (a.step ?? a.s ?? 0) : (a.s != null ? a.s : songBase + (a.step ?? 0));
      const d = Q.draft(c.s);

      if (a.rest) {
        const atBeat = ((a.step ?? a.s ?? 0) / 4) % bb;
        const durBeats = clamp((a.l ?? 4) / (4 * rateOf(c.s.tracks[t])), 0.125, bb);
        setScoreMeta(d, sc => {
          const rests = Array.isArray(sc.rests) ? sc.rests.slice() : [];
          rests.push({ bar: bar0, part: t, staff: 1, voice: clamp(a.vc || 1, 1, 4), at: r2(atBeat), d: r2(durBeats), ...(durBeats >= bb - 0.01 ? { measure: 1 } : {}) });
          sc.rests = rests;
          return sc;
        });
        return recordSelection(d.ops, { track: t, tracks: [t], fromBar: bar0, toBar: bar0, fromStep: stepInSong, toStep: stepInSong + durBeats * 4, notes: [] }, d.s);
      }

      const rawList = Array.isArray(a.notes) && a.notes.length ? a.notes : [{ n: a.n ?? 60, l: a.l ?? 4, v: a.v ?? 100, vc: a.vc, sp: a.sp, tup: a.tup, fi: a.fi, s: 0 }];
      const f = rateOf(d.s.tracks[t]);
      const maxEnd = stepInSong + Math.max(...rawList.map((/** @type {any} */ x) => ((x.s ?? 0) + (x.l ?? a.l ?? 4)) / Math.max(0.25, f)));
      const keepShared = (d.s.score?.playMap?.barToPlayed?.[bar0]?.length || 0) > 1;
      const wr = ensureRangeWritable(d, t, stepInSong, maxEnd, keepShared);
      if (!wr.ok) { Host.say(wr.why); return false; }

      const createdKeys = [];
      for (const item of rawList) {
        const itemSongStep = a.bar != null && item.s != null && Array.isArray(a.notes)
          ? songBase + item.s / f
          : (item.s != null && Array.isArray(a.notes) && a.bar == null ? item.s / f : stepInSong);
        const loc = locateStep(d.s, t, itemSongStep);
        if (!loc || !loc.pat) continue;
        const noteObj = /** @type {any} */ (buildNote(loc.localStep, item.n, {
          l: item.l ?? a.l ?? 4,
          v: item.v ?? a.v ?? 100,
          vc: item.vc ?? a.vc,
          sp: item.sp ?? a.sp,
          tup: item.tup ?? a.tup,
          fi: item.fi ?? a.fi,
          w: item.w,
        }));
        d.add(E.addNotes(d.s, t, loc.p, [noteObj]));
        const itemBar = bar0 + Math.max(0, Math.floor((itemSongStep - songBase) / Math.max(1, bs) + 1e-6));
        const seen = new Set([loc.p + ':' + noteObj.s]);
        for (const offset of otherPasses(d.s, itemBar)) {
          const at = itemSongStep + offset;
          const ready = ensureRangeWritable(d, t, at, at + .01, true);
          if (!ready.ok) { Host.say(ready.why); return false; }
          const peer = locateStep(d.s, t, at);
          if (!peer?.pat) continue;
          const step = Math.round(peer.localStep - (noteObj.o || 0) / 100);
          const key = peer.p + ':' + step;
          if (seen.has(key)) continue;
          seen.add(key);
          d.add(E.addNotes(d.s, t, peer.p, [{ ...noteObj, s: step }]));
        }
        createdKeys.push({ t, p: loc.p, s: noteObj.s, o: noteObj.o || 0, n: noteObj.n, vc: noteObj.vc || 1, bar: itemBar });
      }
      // Resolve post-E.oneAtATime indices in each modified pattern
      const createdSel = [];
      for (const ck of createdKeys) {
        const notesArr = d.s.tracks[ck.t]?.patterns?.[ck.p]?.notes || [];
        let found = -1;
        for (let idx = notesArr.length - 1; idx >= 0; --idx) {
          const x = notesArr[idx];
          if (x && x.s === ck.s && (x.o || 0) === ck.o && x.n === ck.n && (x.vc || 1) === ck.vc) {
            found = idx;
            break;
          }
        }
        if (found >= 0) createdSel.push({ t: ck.t, p: ck.p, i: found, s: ck.s, n: ck.n, bar: ck.bar, vc: ck.vc });
      }
      // Clear overlapping explicit rests in song.score.rests
      if (d.s.score?.rests?.length) {
        const beatInBar = r2(((a.step ?? a.s ?? 0) / 4) % bb), durBeats = r2((a.l ?? 4) / 4), vc = a.vc || 1;
        setScoreMeta(d, sc => {
          const next = (sc.rests || []).filter((/** @type {any} */ r) => !(r.bar === bar0 && (r.part == null || r.part === t) && (r.voice || 1) === vc && r.at < beatInBar + durBeats - 0.01 && r.at + r.d > beatInBar + 0.01));
          if (next.length) sc.rests = next; else delete sc.rests;
          return sc;
        });
      }
      const b1 = bar0 + Math.max(1, Math.ceil((maxEnd - songBase) / Math.max(1, bs)));
      if (d.s.score?.playMap && b1 > d.s.score.playMap.writtenBars) {
        const nextPm = Score.resolveRepeats(b1, d.s.score.repeats || [], d.s.score.jumps || []);
        setScoreMeta(d, sc => ({ ...sc, playMap: nextPm }));
      }
      return recordSelection(d.ops, { track: t, tracks: [t], fromBar: bar0, toBar: b1 - 1, fromStep: stepInSong, toStep: maxEnd, notes: createdSel }, d.s);
    },
  },

  // 3. Edit existing note(s) & notation markings / rest toggle
  {
    id: 'notation.note.edit',
    args: {
      t: 'int?', p: 'int?', i: 'int?', idxs: 'list?', bar: 'int?',
      n: 'int?', dn: 'int?', s: 'num?', ds: 'num?', o: 'num?', l: 'num?', v: 'int?',
      vc: 'int?', sp: 'int?', tup: 'list|null?', fi: 'int?',
      tie: 'str?', slur: 'str?', art: 'str?', orn: 'str?', dy: 'str?', wedge: 'str?', w: 'str?', rest: 'bool?',
    },
    label: 'EDIT SCORE NOTE',
    icon: 'hand',
    tip: 'Edit pitch, rhythm, voice, spelling, tuplet, tie, slur, articulation, ornament, fingering, dynamic, lyric, or rest toggle',
    writes: WRITES_NOTES,
    when: (c, a) => {
      const t = a.t ?? (selection.notes[0]?.t ?? c.t);
      const tr = c.s.tracks[t];
      if (!tr || tr.mode === 4) return false;
      const p = a.p ?? (selection.notes[0]?.p ?? (t === c.t ? c.p : tr.cur || 0));
      const pat = tr.patterns[p];
      if (!pat) return false;
      const idxs = Array.isArray(a.idxs) ? a.idxs : a.i != null ? [a.i] : selection.notes.filter(x => x.t === t && x.p === p).map(x => x.i);
      const useRoll = !idxs.length && U.roll.selKey === t + ':' + p ? U.roll.sel : idxs;
      return useRoll.length > 0 && useRoll.every((/** @type {number} */ idx) => idx >= 0 && idx < pat.notes.length);
    },
    whyNot: () => 'Select or specify at least one valid note to edit',
    gen: (c, r) => c.pat.notes.length ? { t: c.t, p: c.p, i: rnd(r, c.pat.notes.length), dn: r() < 0.5 ? 1 : -1 } : null,
    run: (c, a) => {
      const t = a.t ?? (selection.notes[0]?.t ?? c.t);
      let p = a.p ?? (selection.notes[0]?.p ?? (t === c.t ? c.p : c.s.tracks[t]?.cur || 0));
      const rawIdxs = Array.isArray(a.idxs) ? a.idxs : a.i != null ? [a.i] : selection.notes.filter(x => x.t === t && x.p === p).map(x => x.i);
      let idxs = [...new Set((rawIdxs.length ? rawIdxs : (U.roll.selKey === t + ':' + p ? U.roll.sel : [])))].filter(i => Number.isInteger(i) && c.s.tracks[t]?.patterns[p]?.notes[i]);
      if (!idxs.length) return false;

      const d = Q.draft(c.s);
      const local = localNotes(d, t, p, idxs, a.bar);
      if (!local) return false;
      ({ p, idxs } = local);
      const bs = barStepsOf(d.s), bb = barBeatsOf(d.s), f = rateOf(d.s.tracks[t]);
      const pat = d.s.tracks[t].patterns[p];
      const firstStep = noteStart(pat.notes[idxs[0]]);

      // Rest toggle: convert note(s) into explicit rests in song.score.rests and remove from pattern.notes
      if (a.rest) {
        const restsToAdd = idxs.map(idx => {
          const nt = pat.notes[idx];
          const place = resolvePatternNotePlace(d.s, t, p, noteStart(nt), idx, a.bar, firstStep);
          const barStart = writtenBarToSongStep(d.s, place.writtenBar);
          const atBeat = r2(Math.max(0, (place.songStep - barStart) / 4) % bb);
          const durBeats = r2(Math.max(0.125, (nt.l || 1) / (4 * f)));
          return { bar: place.writtenBar, part: t, staff: 1, voice: nt.vc || 1, at: atBeat, d: durBeats };
        });
        removeWritten(d, t, p, idxs, a.bar);
        setScoreMeta(d, sc => {
          sc.rests = (Array.isArray(sc.rests) ? sc.rests : []).concat(restsToAdd);
          return sc;
        });
        const minBar = Math.min(...restsToAdd.map(r => r.bar)), maxBar = Math.max(...restsToAdd.map(r => r.bar)) + 1;
        return recordSelection(d.ops, { track: t, tracks: [t], fromBar: minBar, toBar: maxBar - 1, fromStep: writtenBarToSongStep(d.s, minBar), toStep: writtenBarToSongStep(d.s, maxBar), notes: [] }, d.s);
      }

      const maxPitch = d.s.tracks[t].mode === 3 ? M.padsOf(d.s.tracks[t]) - 1 : 127;
      let minBar = Infinity, maxBar = 0;
      const updatedSel = [];
      for (const idx of idxs) {
        const nt = pat.notes[idx];
        const fields = /** @type {Record<string, any>} */ ({});
        if (a.n != null) fields.n = clamp(Math.round(a.n), 0, maxPitch);
        else if (a.dn != null) fields.n = clamp(Math.round(nt.n + a.dn), 0, maxPitch);

        if (a.s != null || a.ds != null || a.o != null) {
          const nextT = Math.max(0, Math.min(pat.len - 0.05, a.s != null ? a.s : (noteStart(nt) + (a.ds || 0))));
          const si = Math.floor(nextT + 1e-6);
          const oo = a.o != null ? clamp(a.o, -100, 100) : Math.round((nextT - si) * 100);
          fields.s = clamp(si, 0, pat.len - 1);
          fields.o = oo || undefined;
        }
        if (a.l != null) fields.l = clamp(r2(a.l), 0.01, 256);
        if (a.v != null) fields.v = clamp(Math.round(a.v), 1, 127);
        if (a.vc != null) fields.vc = clamp(Math.round(a.vc), 1, 4);
        if (a.sp != null) fields.sp = a.sp === 0 ? undefined : clamp(Math.round(a.sp), -2, 2);
        if ('tup' in a) fields.tup = a.tup ? a.tup.slice(0, 3).map((/** @type {number} */ x) => clamp(Math.round(x), 1, 16)) : undefined;
        if (a.fi != null) fields.fi = a.fi <= 0 ? undefined : clamp(Math.round(a.fi), 1, 5);
        if ('w' in a) fields.w = a.w ? String(a.w).slice(0, 24) : undefined;
        if (a.dy != null) {
          const vel = ScoreMarks?.LEVEL?.[a.dy];
          if (vel) fields.v = clamp(vel, 1, 127);
        }
        if (a.tie === 'start' || a.tie === 'extend') {
          fields.l = clamp(r2((fields.l ?? nt.l ?? 1) + 4 * f), 0.01, 256);
        } else if (a.tie === 'stop' || a.tie === 'none') {
          fields.l = clamp(r2(Math.min(fields.l ?? nt.l ?? 1, 4 * f)), 0.01, 256);
        }
        if (a.slur != null) {
          const curJ = nt.j || 0;
          fields.j = a.slur === 'none' ? ((curJ & ~3) || undefined) : ((curJ & ~3) | 1);
        }
        if (a.art != null) {
          const curJ = fields.j ?? nt.j ?? 0;
          if (a.art === 'staccato' || a.art === 'staccatissimo') fields.j = (curJ & ~3) | 3;
          else if (a.art === 'pizz') fields.j = curJ | 4;
          else if (a.art === 'arco') fields.j = (curJ & ~4) || undefined;
          else if (a.art === 'none') fields.j = (curJ & ~3) || undefined;
          if (a.art === 'accent' || a.art === 'strong-accent' || a.art === 'marcato') fields.a = 1;
          else if (a.art === 'none') fields.a = undefined;
        }

        for (const q of copiesOf(d.s, t, p, idx, a.bar)) {
          const change = fields.s == null ? fields : { ...fields, s: fields.s + q.delta };
          d.add(E.setNote(d.s, t, q.p, q.i, change));
        }

        const ntNow = d.s.tracks[t].patterns[p].notes[idx] || nt;
        const sNow = noteStart(ntNow);
        const place = resolvePatternNotePlace(d.s, t, p, sNow, idx, a.bar, firstStep);
        const lEff = (ntNow.l ?? 1) / f;
        const endBar = place.writtenBar + Math.max(1, Math.ceil(((place.songStep - writtenBarToSongStep(d.s, place.writtenBar)) + lEff) / Math.max(1, bs)));
        minBar = Math.min(minBar, place.writtenBar);
        maxBar = Math.max(maxBar, endBar);
        updatedSel.push({ t, p, i: idx, s: ntNow.s, n: ntNow.n, bar: place.writtenBar, vc: (/** @type {any} */ (ntNow)).vc ?? 1 });

        if (d.s.score?.marks?.length && (ntNow.s !== nt.s || ntNow.n !== nt.n)) {
          const old = resolvePatternNotePlace(c.s, t, p, noteStart(nt), idx, a.bar, firstStep);
          setScoreMeta(d, sc => {
            sc.marks = sc.marks.map((/** @type {any} */ m) => {
              if (m.t !== t || m.bar !== old.writtenBar || m.step !== nt.s ||
                  m.n != null && m.n !== nt.n) return m;
              return { ...m, bar: place.writtenBar, step: ntNow.s,
                ...(m.n != null ? { n: ntNow.n } : {}) };
            });
            return sc;
          });
        }

        // Persist notation-only marks (slur/articulation/ornament/dynamic/wedge) in song.score.marks
        if (a.art != null || a.orn != null || a.dy != null || a.wedge != null || a.slur != null) {
          const bMark = place.writtenBar;
          setScoreMeta(d, sc => {
            if (a.art != null) upsertMark(sc, { kind: 'art', t, bar: bMark, step: ntNow.s, n: ntNow.n, value: a.art }, a.art === 'none');
            if (a.orn != null) upsertMark(sc, { kind: 'orn', t, bar: bMark, step: ntNow.s, n: ntNow.n, value: a.orn }, a.orn === 'none');
            if (a.dy != null) upsertMark(sc, { kind: 'dy', t, bar: bMark, step: ntNow.s, value: a.dy }, a.dy === 'none');
            if (a.wedge != null) upsertMark(sc, { kind: 'wedge', t, bar: bMark, step: ntNow.s, value: a.wedge }, a.wedge === 'none');
            if (a.slur != null) upsertMark(sc, { kind: 'slur', t, bar: bMark, step: ntNow.s, n: ntNow.n, value: a.slur }, a.slur === 'none');
            return sc;
          });
        }
      }
      const b0 = isFinite(minBar) ? minBar : 0;
      const b1 = maxBar > b0 ? maxBar : b0 + 1;
      return recordSelection(d.ops, { track: t, tracks: [t], fromBar: b0, toBar: b1 - 1, fromStep: writtenBarToSongStep(d.s, b0), toStep: writtenBarToSongStep(d.s, b1), notes: updatedSel }, d.s);
    },
  },

  // 4. Erase selected notes, rests, and/or markings
  {
    id: 'notation.erase',
    args: { t: 'int?', p: 'int?', idxs: 'list?', bar: 'int?', step: 'num?', vc: 'int?', fromBar: 'int?', toBar: 'int?', marks: 'bool?', rests: 'bool?' },
    label: 'ERASE IN SCORE',
    icon: 'eraser',
    tip: 'Erase selected notes, rests, or markings in the score',
    writes: WRITES_NOTES,
    when: (c, a) => {
      const t = a.t ?? (selection.notes[0]?.t ?? c.t);
      const tr = c.s.tracks[t];
      if (!tr || tr.mode === 4) return false;
      if (a.fromBar != null) return a.fromBar >= 0 && (a.toBar == null || a.toBar >= a.fromBar);
      const p = a.p ?? (selection.notes[0]?.p ?? (t === c.t ? c.p : tr.cur || 0));
      const pat = tr.patterns[p];
      if (Array.isArray(a.idxs)) return a.idxs.length > 0 && !!pat && a.idxs.every((/** @type {number} */ i) => !!pat.notes[i]);
      return selection.notes.length > 0 || (U.roll.selKey === t + ':' + p && U.roll.sel.length > 0);
    },
    whyNot: () => 'Select notes or specify a valid bar range to erase',
    gen: (c) => c.pat.notes.length ? { t: c.t, p: c.p, idxs: [0] } : { t: c.t, fromBar: 0, toBar: 0 },
    run: (c, a) => {
      const d = Q.draft(c.s), bs = barStepsOf(d.s);
      const t = a.t ?? (selection.notes[0]?.t ?? c.t);
      let b0 = 0, b1 = 1;
      if (a.fromBar != null) {
        b0 = Math.max(0, a.fromBar);
        b1 = Math.max(b0, a.toBar ?? b0) + 1;
        // A rest hit is a single event. Never clear the sounding bar.
        const occs = a.step != null ? [] : playedOccurrencesForWritten(d.s, b0, b1 - 1);
        for (const occ of occs) {
          const wr = ensureRangeWritable(d, t, occ.a, occ.b, !!d.s.score?.playMap);
          if (!wr.ok) { Host.say(wr.why); return false; }
          let at = 0;
          for (let k = 0; k < d.s.sections.length; ++k) {
            const sec = d.s.sections[k], secSteps = sec.bars * (sec.repeat || 1) * 16;
            const sFrom = at, sEnd = at + secSteps;
            at = sEnd;
            if (sEnd <= occ.a || sFrom >= occ.b) continue;
            const sc = E.sceneOf(d.s, k), pi = sc?.pats?.[t] ?? -1, pat = pi >= 0 ? d.s.tracks[t].patterns[pi] : null;
            if (!pat) continue;
            const f = rateOf(d.s.tracks[t]);
            const lo = (Math.max(occ.a, sFrom) - sFrom) * f, hi = (Math.min(occ.b, sEnd) - sFrom) * f;
            const gone = pat.notes.flatMap((/** @type {any} */ nt, /** @type {number} */ i) => (nt.s >= lo - 1e-6 && nt.s < hi - 1e-6 ? [i] : []));
            if (gone.length) d.add(E.removeNotes(d.s, t, pi, gone));
          }
        }
      } else {
        const p = a.p ?? (selection.notes[0]?.p ?? (t === c.t ? c.p : c.s.tracks[t]?.cur || 0));
        const raw = Array.isArray(a.idxs) ? a.idxs : selection.notes.filter(x => x.t === t && x.p === p).map(x => x.i);
        const idxs = [...new Set(raw.length ? raw : (U.roll.selKey === t + ':' + p ? U.roll.sel : []))].filter(i => d.s.tracks[t]?.patterns[p]?.notes[i]);
        if (idxs.length) {
          const local = localNotes(d, t, p, idxs, a.bar);
          if (!local) return false;
          removeWritten(d, t, local.p, local.idxs, a.bar);
        }
      }
      if (d.s.score && (a.rests !== false || a.marks !== false)) {
        setScoreMeta(d, sc => {
          if (a.fromBar != null && a.rests !== false && Array.isArray(sc.rests)) {
            sc.rests = sc.rests.filter((/** @type {any} */ r) => !(r.bar >= b0 && r.bar < b1 &&
              (r.part == null || r.part === t) && (a.step == null ||
                ((r.voice || 1) === (a.vc || 1) && a.step >= r.at * 4 - .05 &&
                  a.step < (r.at + r.d) * 4 - .05))));
            if (!sc.rests.length) delete sc.rests;
          }
          if (a.fromBar != null && a.step == null && a.marks !== false && Array.isArray(sc.marks)) {
            sc.marks = sc.marks.filter((/** @type {any} */ m) => !(m.bar != null && m.bar >= b0 && m.bar < b1 && (m.t == null || m.t === t)));
            if (!sc.marks.length) delete sc.marks;
          }
          return sc;
        });
      }
      return recordSelection(d.ops, emptySel(), d.s);
    },
  },

  // 5. Insert measure(s)
  {
    id: 'notation.bar.insert',
    args: { at: 'int?', count: 'int?' },
    label: 'INSERT BARS',
    icon: 'plus',
    tip: 'Insert empty measures at the given bar position',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const count = a.count ?? 1;
      if (count < 1 || count > 16) return false;
      const at = a.at ?? writtenBarCount(c.s);
      if (at < 0 || at > writtenBarCount(c.s)) return false;
      return c.s.scenes.length < E.MAX_SCENES - 1 && c.s.sections.length + 2 <= 512;
    },
    whyNot: () => 'Cannot insert bars: song reaches scene (64) or section (512) limits',
    gen: (c) => ({ at: writtenBarCount(c.s), count: 1 }),
    run: (c, a) => {
      const d = Q.draft(c.s), count = clamp(a.count ?? 1, 1, 16), W = writtenBarCount(d.s);
      const at = clamp(a.at ?? W, 0, W), bs = barStepsOf(d.s), bb = barBeatsOf(d.s);
      if (needsGridCut(c.s)) return cutMeasures(c.s, at, count);
      const secBarsAdd = Math.max(1, Math.round(count * bs / 16));
      if (!E.sceneRoom(d.s) || d.s.sections.length >= 511) { Host.say(E.SCENES_FULL); return false; }
      const id = E.newSceneId(d.s);
      const blankScene = { id, name: 'BARS ' + (at + 1), color: 't' + (d.s.scenes.length % 8), pats: d.s.tracks.map(() => -1), prog: d.s.progs?.[0]?.id || '' };
      d.add([O.insert(['scenes'], d.s.scenes.length, blankScene)]);

      // Find section index corresponding to written bar `at`
      const playBar = d.s.score?.playMap?.barToPlayed?.[Math.min(at, Math.max(0, W - 1))]?.[0] ?? at;
      let cur = 0, secAt = d.s.sections.length, offsetInSec = 0;
      for (let k = 0; k < d.s.sections.length; ++k) {
        const sb = d.s.sections[k].bars * (d.s.sections[k].repeat || 1);
        if (at < W && playBar < cur + sb) { secAt = k; offsetInSec = playBar - cur; break; }
        cur += sb;
      }

      if (offsetInSec === 0 || secAt >= d.s.sections.length) {
        d.add(E.addSection(d.s, secAt, id, secBarsAdd));
      } else {
        // Split section `secAt` at `offsetInSec` into before + inserted + after
        const sec = d.s.sections[secAt], totalB = sec.bars;
        if (offsetInSec < totalB && E.sceneRoom(d.s) && d.s.sections.length + 2 <= 512) {
          if (!prepareCut(d, secAt, cur * 16)) return false;
          d.add(E.sectionBars(d.s, secAt, offsetInSec));
          d.add(E.addSection(d.s, secAt + 1, id, secBarsAdd));
          const afterId = E.newSceneId(d.s), origSc = E.sceneOf(d.s, secAt);
          const afterPats = origSc.pats.map((/** @type {number} */ pi, /** @type {number} */ t) => {
            if (pi < 0) return -1;
            const tr = d.s.tracks[t], pat = tr.patterns[pi];
            if (!pat || tr.patterns.length >= E.PATTERNS_MAX) return pi;
            const cutStep = offsetInSec * 16 * rateOf(tr);
            const remLen = Math.max(1, (totalB - offsetInSec) * 16 * rateOf(tr));
            const nextNotes = (pat.notes || []).filter((/** @type {any} */ x) => x.s >= cutStep).map((/** @type {any} */ x) => ({ ...clone(x), s: x.s - cutStep }));
            const nextPat = { ...clone(pat), name: (pat.name || 'A').slice(0, 18) + 'b', len: remLen, notes: nextNotes };
            d.add([O.insert(['tracks', t, 'patterns'], tr.patterns.length, nextPat)]);
            return d.s.tracks[t].patterns.length - 1;
          });
          d.add([O.insert(['scenes'], d.s.scenes.length, { ...clone(origSc), id: afterId, name: (origSc.name || 'PART').slice(0, 18) + 'b', pats: afterPats })]);
          d.add(E.addSection(d.s, secAt + 2, afterId, totalB - offsetInSec));
        } else {
          d.add(E.addSection(d.s, secAt + 1, id, secBarsAdd));
        }
      }

      if (d.s.score) {
        const nextSc = shiftScoreBars(d.s.score, at, count, bb);
        d.add([O.set(['score'], nextSc)]);
        if (nextSc.repeats?.length || nextSc.jumps?.length) {
          applySyncRepeats(d, W + count, nextSc.repeats || [], nextSc.jumps || []);
        }
      }
      return d.ops;
    },
  },

  // 6. Remove measure(s)
  {
    id: 'notation.bar.remove',
    args: { at: 'int', count: 'int?' },
    label: 'REMOVE BARS',
    icon: 'trash',
    tip: 'Remove measures starting at the given bar position',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const count = a.count ?? 1, W = writtenBarCount(c.s);
      return count >= 1 && count <= 16 && a.at >= 0 && a.at + count <= W && W - count >= 1 && c.s.scenes.length <= E.MAX_SCENES;
    },
    whyNot: () => 'Keep at least one bar in the song and specify a valid range',
    gen: (c) => writtenBarCount(c.s) > 1 ? { at: writtenBarCount(c.s) - 1, count: 1 } : null,
    run: (c, a) => {
      const d = Q.draft(c.s), count = clamp(a.count ?? 1, 1, 16), W = writtenBarCount(d.s);
      const at = clamp(a.at, 0, W - 1), bs = barStepsOf(d.s), bb = barBeatsOf(d.s);
      const rmBars = Math.min(count, W - 1);
      if (needsGridCut(c.s)) return cutMeasures(c.s, at, -rmBars);
      const pm = d.s.score?.playMap;
      const playA = pm?.barToPlayed?.[at]?.[0] ?? at;
      let rem = Math.max(1, Math.round(rmBars * bs / 16));
      let cur = 0;
      for (let k = 0; k < d.s.sections.length && rem > 0;) {
        const sec = d.s.sections[k], sb = sec.bars * (sec.repeat || 1);
        if (playA >= cur + sb) { cur += sb; ++k; continue; }
        const off = Math.max(0, playA - cur);
        const take = Math.min(rem, sec.bars - off);
        if (off === 0 && take >= sec.bars && d.s.sections.length > 1) {
          d.add(E.removeSection(d.s, k));
          rem -= take;
        } else if (sec.bars - take >= 1) {
          if (!prepareCut(d, k, cur * 16)) return false;
          const sc = E.sceneOf(d.s, k);
          for (let t = 0; t < d.s.tracks.length; ++t) {
            const pi = sc.pats[t];
            if (pi == null || pi < 0) continue;
            const tr = d.s.tracks[t], pat = tr.patterns[pi];
            if (!pat) continue;
            const f = rateOf(tr), cutA = off * 16 * f, cutB = (off + take) * 16 * f;
            const newLen = Math.max(1, (sec.bars - take) * 16 * f);
            const notes = pat.notes.filter((/** @type {any} */ x) => x.s < cutA || x.s >= cutB).map((/** @type {any} */ x) => x.s >= cutB ? { ...clone(x), s: x.s - (cutB - cutA) } : clone(x));
            d.add([O.set(['tracks', t, 'patterns', pi, 'notes'], notes), O.set(['tracks', t, 'patterns', pi, 'len'], Math.min(256, newLen))]);
          }
          d.add(E.sectionBars(d.s, k, sec.bars - take));
          rem -= take;
          cur += (sec.bars - take) * (sec.repeat || 1);
          ++k;
        } else {
          cur += sb;
          ++k;
        }
      }
      if (d.s.score) {
        const nextSc = shiftScoreBars(d.s.score, at, -rmBars, bb);
        d.add([O.set(['score'], nextSc)]);
        if (nextSc.repeats?.length || nextSc.jumps?.length) {
          applySyncRepeats(d, W - rmBars, nextSc.repeats || [], nextSc.jumps || []);
        }
      }
      return d.ops;
    },
  },

  // 7. Set score / bar / track notation attributes
  {
    id: 'notation.attr.set',
    args: {
      t: 'int?', bar: 'int?', clef: 'any?', fifths: 'int?', minor: 'bool?', key: 'int?', scale: 'str?',
      num: 'int?', den: 'int?', symbol: 'str?', bpm: 'num?', transpose: 'any?', playsInto: 'int?', patch: 'any?', rehearsal: 'str?',
    },
    label: 'SET NOTATION ATTRIBUTES',
    icon: 'scale',
    tip: 'Set clef, key signature, time signature, tempo, transposition, playsInto, rehearsal, or instrument patch',
    writes: WRITES_ATTR,
    when: (c, a) => {
      const t = a.t ?? c.t;
      if (!c.s.tracks[t]) return false;
      if (a.bar != null && a.bar < 0) return false;
      if (a.clef != null && !hasUsableClef(a.clef)) return false;
      if (a.fifths != null && (a.fifths < -7 || a.fifths > 7)) return false;
      if (a.key != null && (a.key < 0 || a.key > 11)) return false;
      if (a.num != null && (a.num < 1 || a.num > 32)) return false;
      if (a.den != null && ![1, 2, 4, 8, 16].includes(a.den)) return false;
      if (a.bpm != null && (a.bpm < M.BPM_MIN || a.bpm > M.BPM_MAX)) return false;
      if (a.playsInto != null && a.playsInto >= 0 && !!E.whyNotInto(c.s, t, a.playsInto)) return false;
      return true;
    },
    whyNot: () => 'Check clef, key (-7..7), meter, tempo, or playsInto track target',
    gen: (c, r) => ({ t: c.t, clef: r() < 0.5 ? 'treble' : 'bass' }),
    run: (c, a) => {
      const d = Q.draft(c.s), t = a.t ?? c.t;
      const bar = a.bar ?? 0;

      if (bar === 0 || a.bar == null) {
        if (a.num != null || a.den != null) {
          const curM = d.s.meter || { num: 4, den: 4 };
          d.add([O.set(['meter'], { num: a.num ?? curM.num, den: a.den ?? curM.den })]);
        }
        if (a.fifths != null || a.minor != null) {
          const ks = Score.keyOf(a.fifths ?? Score.fifthsOf(d.s.key || 0, d.s.scale || 'MAJOR'), a.minor ?? Score.minorish(d.s.scale || 'MAJOR'));
          d.add([O.set(['key'], ks.key), O.set(['scale'], ks.scale)]);
        } else {
          if (a.key != null) d.add([O.set(['key'], a.key)]);
          if (a.scale != null) d.add([O.set(['scale'], a.scale)]);
        }
        if (a.bpm != null) d.add(E.tempoTo(d.s, a.bpm, 0));
      } else {
        if (a.bpm != null) {
          const pts = clone(d.s.tempo || []);
          const existing = pts.findIndex((/** @type {any} */ p) => p.bar === bar);
          if (existing >= 0) pts[existing] = { bar, bpm: M.bpmIn(a.bpm), to: 'HOLD' };
          else {
            if (!pts.length) pts.push({ bar: 0, bpm: d.s.bpm || 120, to: 'HOLD' });
            pts.push({ bar, bpm: M.bpmIn(a.bpm), to: 'HOLD' });
            pts.sort((x, y) => x.bar - y.bar);
          }
          d.add([O.set(['tempo'], pts)]);
        }
      }

      if (a.playsInto != null) d.add(E.playInto(d.s, t, a.playsInto));

      if (a.patch != null && d.s.tracks[t].mode !== 3 && d.s.tracks[t].mode !== 4) {
        let pObj = null;
        if (typeof a.patch === 'string') {
          const rec = L.presetNamed('patches', a.patch);
          if (rec) pObj = L.patchFrom(rec);
        } else if (typeof a.patch === 'object') {
          pObj = M.patch(clone(a.patch));
        }
        if (pObj) d.add([O.set(['tracks', t, 'patch'], pObj)]);
      }

      const needScoreMeta = a.clef != null || a.transpose !== undefined || a.rehearsal != null || a.symbol != null || (bar > 0 && (a.num != null || a.den != null || a.fifths != null || a.minor != null));
      if (needScoreMeta) {
        setScoreMeta(d, sc => {
          if (a.clef != null) {
            const cl = normClefObj(a.clef);
            if (bar > 0) {
              sc.bars = Array.isArray(sc.bars) ? sc.bars.slice() : [];
              let entry = sc.bars.find((/** @type {any} */ b) => b.barIndex === bar);
              if (!entry) { entry = { barIndex: bar }; sc.bars.push(entry); }
              entry.clefChanges = (entry.clefChanges || []).filter((/** @type {any} */ q) => q.partId !== 't' + t || (q.staff || 1) !== cl.staff).concat([{ partId: 't' + t, ...cl }]);
            } else {
              sc.clefs = { ...(sc.clefs || {}), ['t' + t]: [cl] };
            }
          }
          if (a.transpose !== undefined) {
            if (a.transpose == null) {
              if (sc.transpose) delete sc.transpose['t' + t];
            } else {
              sc.transpose = { ...(sc.transpose || {}), ['t' + t]: clone(a.transpose) };
            }
          }
          if (a.rehearsal != null || a.symbol != null || (bar > 0 && (a.num != null || a.den != null || a.fifths != null || a.minor != null))) {
            sc.bars = Array.isArray(sc.bars) ? sc.bars.slice() : [];
            let entry = sc.bars.find((/** @type {any} */ b) => b.barIndex === bar);
            if (!entry) { entry = { barIndex: bar }; sc.bars.push(entry); }
            if (a.rehearsal != null) {
              if (a.rehearsal) entry.rehearsal = String(a.rehearsal).slice(0, 24);
              else delete entry.rehearsal;
            }
            if (a.symbol != null) entry.symbol = a.symbol;
            if (bar > 0) {
              if (a.num != null) entry.num = a.num;
              if (a.den != null) entry.den = a.den;
              if (a.fifths != null) entry.fifths = a.fifths;
              if (a.minor != null) entry.minor = !!a.minor;
            }
            sc.bars.sort((x, y) => x.barIndex - y.barIndex);
          }
          return sc;
        });
      }
      return d.ops;
    },
  },

  // 8. Repeat barline set / edit / clear
  {
    id: 'notation.repeat.set',
    args: { fromBar: 'int', toBar: 'int', times: 'int?', clear: 'bool?' },
    label: 'SET REPEAT BARLINES',
    icon: 'loop',
    tip: 'Create, update, or clear repeat barlines across written bars',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const W = writtenBarCount(c.s);
      if (a.fromBar < 0 || a.toBar < a.fromBar || a.toBar >= W) return false;
      if (!a.clear && a.times != null && (a.times < 2 || a.times > 64)) return false;
      const scMeta = (/** @type {any} */ (c.s)).score;
      const repeats = clone(scMeta?.repeats || []).filter((/** @type {any} */ r) => !(r.fromBar === a.fromBar && r.toBar === a.toBar));
      if (!a.clear) repeats.push({ fromBar: a.fromBar, toBar: a.toBar, times: a.times ?? 2 });
      const res = Score.syncRepeats(c.s, { writtenBars: W, repeats, jumps: scMeta?.jumps || [] });
      return !!res.ok;
    },
    whyNot: () => 'Check bar range and ensure repeat expansion fits within 64 scenes / 512 sections',
    gen: (c) => ({ fromBar: 0, toBar: Math.max(0, Math.min(3, writtenBarCount(c.s) - 1)), times: 2 }),
    run: (c, a) => {
      const d = Q.draft(c.s), W = writtenBarCount(d.s);
      const old = clone(d.s.score?.repeats || []);
      const existing = old.find((/** @type {any} */ r) => r.fromBar === a.fromBar && r.toBar === a.toBar);
      const repeats = old.filter((/** @type {any} */ r) => !(r.fromBar === a.fromBar && r.toBar === a.toBar));
      if (!a.clear) {
        repeats.push({ ...(existing || {}), fromBar: a.fromBar, toBar: a.toBar, times: clamp(a.times ?? 2, 2, 64) });
        repeats.sort((x, y) => x.fromBar - y.fromBar || x.toBar - y.toBar);
      }
      const res = applySyncRepeats(d, W, repeats, d.s.score?.jumps || []);
      if (!res.ok) { Host.say(res.why); return false; }
      return d.ops;
    },
  },

  // 9. Volta 1st / 2nd+ endings
  {
    id: 'notation.ending.set',
    args: { repeatIndex: 'int?', fromBar: 'int', toBar: 'int', passes: 'list?', clear: 'bool?' },
    label: 'SET REPEAT ENDING',
    icon: 'noteRepeat',
    tip: 'Assign or clear 1st/2nd+ volta endings on a repeat block',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const W = writtenBarCount(c.s);
      if (a.fromBar < 0 || a.toBar < a.fromBar || a.toBar >= W) return false;
      const repeats = (/** @type {any} */ (c.s)).score?.repeats || [];
      if (a.repeatIndex != null && (a.repeatIndex < 0 || a.repeatIndex >= repeats.length)) return false;
      if (!a.clear && a.passes != null && (!Array.isArray(a.passes) || !a.passes.length || !a.passes.every((/** @type {any} */ p) => Number.isInteger(p) && p >= 1 && p <= 64))) return false;
      return c.s.scenes.length < E.MAX_SCENES;
    },
    whyNot: () => 'Check ending bar range, repeatIndex, pass numbers (1..64), and scene limit (64)',
    gen: (c) => writtenBarCount(c.s) >= 2 ? { fromBar: 1, toBar: 1, passes: [1] } : { fromBar: 0, toBar: 0, passes: [1] },
    run: (c, a) => {
      const d = Q.draft(c.s), W = writtenBarCount(d.s);
      const repeats = clone(d.s.score?.repeats || []);
      if (a.repeatIndex != null && (a.repeatIndex < 0 || a.repeatIndex >= repeats.length)) return false;
      let rIdx = a.repeatIndex != null ? a.repeatIndex : repeats.findIndex((/** @type {any} */ r) => a.fromBar >= r.fromBar && a.fromBar <= r.toBar + 4);
      if (rIdx < 0) {
        if (a.clear) return [];
        repeats.push({ fromBar: Math.min(a.fromBar, 0), toBar: a.toBar, times: Math.max(2, ...(a.passes || [1])) });
        rIdx = repeats.length - 1;
      }
      const rep = repeats[rIdx];
      if (!rep) return false;
      const ends = Array.isArray(rep.endings) ? rep.endings.filter((/** @type {any} */ e) => !(e.fromBar === a.fromBar && e.toBar === a.toBar)) : [];
      if (!a.clear) {
        const passes = Array.isArray(a.passes) && a.passes.length ? a.passes : [ends.length + 1];
        ends.push({ fromBar: a.fromBar, toBar: a.toBar, passes });
        ends.sort((x, y) => x.fromBar - y.fromBar);
        rep.toBar = Math.max(rep.toBar, a.toBar);
        rep.times = Math.max(rep.times || 2, ...ends.flatMap((/** @type {any} */ e) => e.passes));
      }
      if (ends.length) rep.endings = ends; else delete rep.endings;
      const res = applySyncRepeats(d, W, repeats, d.s.score?.jumps || []);
      if (!res.ok) { Host.say(res.why); return false; }
      return d.ops;
    },
  },

  // 10. Structural navigation jumps (Segno, Coda, D.C., D.S., To Coda, Fine)
  {
    id: 'notation.jump.set',
    args: { kind: 'str', bar: 'int', targetBar: 'int?', afterRepeat: 'int?', clear: 'bool?' },
    label: 'SET NAVIGATION JUMP',
    icon: 'jump',
    tip: 'Set or clear Segno, Coda, Da Capo, Dal Segno, To Coda, or Fine markers',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      const W = writtenBarCount(c.s);
      const validKind = ['segno', 'coda', 'dacapo', 'dalsegno', 'tocoda', 'fine'].includes(a.kind);
      if (!validKind || a.bar < 0 || a.bar >= W) return false;
      if (a.targetBar != null && (a.targetBar < -1 || a.targetBar >= W)) return false;
      return true;
    },
    whyNot: () => 'Choose segno, coda, dacapo, dalsegno, tocoda, or fine at a valid bar',
    gen: () => ({ kind: 'segno', bar: 0 }),
    run: (c, a) => {
      const d = Q.draft(c.s), W = writtenBarCount(d.s);
      const jumps = clone(d.s.score?.jumps || []).filter((/** @type {any} */ j) => !(j.kind === a.kind && j.bar === a.bar));
      if (!a.clear) {
        jumps.push({
          kind: a.kind,
          bar: a.bar,
          ...(a.targetBar != null ? { targetBar: a.targetBar } : {}),
          ...(a.afterRepeat != null ? { afterRepeat: a.afterRepeat ? 1 : 0 } : {}),
        });
      }
      const res = applySyncRepeats(d, W, d.s.score?.repeats || [], jumps);
      if (!res.ok) { Host.say(res.why); return false; }
      return d.ops;
    },
  },

  // 11. Phrase Variation Workflow (right-click menu & composer API)
  {
    id: 'notation.vary',
    args: {
      kind: 'str', t: 'int?', tracks: 'list?', fromBar: 'int?', toBar: 'int?',
      fromStep: 'num?', toStep: 'num?', mode: 'str?',
      semitones: 'int?', steps: 'int?', by: 'int?', tile: 'bool?',
      contour: 'str?', articulation: 'str?', subKind: 'str?', bothHands: 'bool?', seed: 'int?',
    },
    label: (c, a) => {
      const k = PV?.KINDS?.find((/** @type {any} */ x) => x.id === a?.kind);
      return k ? 'VARY: ' + k.label.toUpperCase() : 'VARY PHRASE';
    },
    icon: 'scoreCopy',
    tip: 'Repeat and vary the selected phrase into subsequent bars, in place, or as a 2nd ending',
    writes: WRITES_STRUCT,
    when: (c, a) => {
      if (!PV?.KINDS?.some((/** @type {any} */ x) => x.id === a.kind)) return false;
      const trks = targetTracksFor(c.s, a, c.t);
      if (!trks.length) return false;
      const b0 = a.fromBar ?? selection.fromBar ?? 0, b1 = a.toBar ?? selection.toBar ?? b0;
      if (b0 < 0 || b1 < b0) return false;
      const m = a.mode || 'after';
      if (!['after', 'inplace', 'ending'].includes(m)) return false;
      const extraBars = m === 'inplace' ? 0 : (b1 - b0 + 1) * (a.kind === 'augmentation' ? 2 : 1);
      if (c.s.scenes.length + Math.ceil((b1 - b0 + 1 + extraBars) / 8) > E.MAX_SCENES) return false;
      if (c.s.sections.length + 4 > 512) return false;
      return true;
    },
    whyNot: () => 'Select a valid variation kind, pitched/drum track, and bar range within song limits',
    gen: (c, r) => ({ kind: PV.KINDS[rnd(r, PV.KINDS.length)].id, t: c.t, fromBar: 0, toBar: 0, mode: 'after' }),
    run: (c, a) => {
      const d = Q.draft(c.s), bs = barStepsOf(d.s), beat = Q.metre(d.s).beat;
      const trks = targetTracksFor(d.s, a, c.t);
      if (!trks.length) return false;

      const b0 = Math.max(0, a.fromBar ?? selection.fromBar ?? 0);
      const b1 = Math.max(b0, a.toBar ?? selection.toBar ?? b0);
      const mode = a.mode || 'after';
      const srcPlayedA = writtenBarToSongStep(d.s, b0);
      const srcSpanSteps = writtenBarStepSpan(d.s, b0, b1);
      const srcPlayedB = srcPlayedA + srcSpanSteps;

      const newSelNotes = [];
      let dstBar0 = b0, dstBar1 = b1 + 1, dstSongA = srcPlayedA, dstSongB = srcPlayedB;

      // Compute destination bar range and varied notes for every target track first
      const perTrack = trks.map(t => {
        const srcNotes = Q.notes(d.s, t, srcPlayedA, srcPlayedB);
        const varied = PV.apply(srcNotes, {
          kind: a.kind,
          from: srcPlayedA,
          span: srcSpanSteps,
          key: d.s.key || 0,
          scale: d.s.scale || 'MAJOR',
          beat,
          semitones: a.semitones,
          steps: a.steps,
          by: a.by,
          tile: a.tile,
          contour: a.contour,
          articulation: a.articulation,
          subKind: a.subKind,
        });
        return { t, varied };
      });

      const outSpanSteps = Math.max(bs, ...perTrack.map(x => x.varied.span));
      const outSpanBars = Math.max(1, Math.ceil(outSpanSteps / Math.max(1, bs)));

      if (mode === 'inplace') {
        dstBar0 = b0;
        dstBar1 = b0 + outSpanBars;
        dstSongA = srcPlayedA;
        dstSongB = srcPlayedA + outSpanSteps;
      } else {
        dstBar0 = b1 + 1;
        dstBar1 = dstBar0 + outSpanBars;
        dstSongA = writtenBarToSongStep(d.s, dstBar0);
        dstSongB = dstSongA + outSpanSteps;
      }

      const shiftSteps = dstSongA - srcPlayedA;
      for (const { t, varied } of perTrack) {
        const keepShared = mode === 'inplace' && (d.s.score?.playMap?.barToPlayed?.[dstBar0]?.length || 0) > 1;
        const wr = ensureRangeWritable(d, t, dstSongA, dstSongB, keepShared);
        if (!wr.ok) { Host.say(wr.why); return false; }

        const shifted = varied.notes.map((/** @type {any} */ nt) => ({ ...nt, s: nt.s + shiftSteps }));
        const f = rateOf(d.s.tracks[t]);
        let at = 0;
        for (let k = 0; k < d.s.sections.length; ++k) {
          const sec = d.s.sections[k], secSteps = sec.bars * (sec.repeat || 1) * 16;
          const from = at, end = at + secSteps;
          at = end;
          if (end <= dstSongA + 1e-6 || from >= dstSongB - 1e-6) continue;
          const sc = E.sceneOf(d.s, k), pi = sc?.pats?.[t] ?? -1, pat = pi >= 0 ? d.s.tracks[t].patterns[pi] : null;
          if (!pat) continue;
          const lo = (Math.max(dstSongA, from) - from) * f, hi = (Math.min(dstSongB, end) - from) * f;
          const gone = pat.notes.flatMap((/** @type {any} */ nt, /** @type {number} */ idx) => (nt.s >= lo - 1e-6 && nt.s < hi - 1e-6 ? [idx] : []));
          if (gone.length) d.add(E.removeNotes(d.s, t, pi, gone));
          const toAdd = shifted.filter((/** @type {any} */ nt) => nt.s >= Math.max(dstSongA, from) - 1e-6 && nt.s < Math.min(dstSongB, end) - 1e-6)
            .map((/** @type {any} */ nt) => buildNote((nt.s - from) * f, nt.n, { ...nt, l: nt.l * f }));
          if (toAdd.length) {
            d.add(E.addNotes(d.s, t, pi, toAdd));
            const postNotes = d.s.tracks[t].patterns[pi].notes;
            toAdd.forEach((/** @type {any} */ nt) => {
              let found = -1;
              for (let idx = postNotes.length - 1; idx >= 0; --idx) {
                const x = postNotes[idx];
                if (x && x.s === nt.s && (x.o || 0) === (nt.o || 0) && x.n === nt.n && (x.vc || 1) === (nt.vc || 1)) { found = idx; break; }
              }
              if (found >= 0) {
                const noteSongStep = from + nt.s / f;
                const barOff = Math.max(0, Math.floor((noteSongStep - dstSongA) / Math.max(1, bs) + 1e-6));
                newSelNotes.push({ t, p: pi, i: found, s: nt.s, n: nt.n, bar: dstBar0 + barOff, vc: nt.vc || 1 });
              }
            });
          }
        }
      }

      if (mode === 'ending') {
        const W = Math.max(writtenBarCount(d.s), dstBar1);
        const repeats = clone(d.s.score?.repeats || []).filter((/** @type {any} */ r) => !(r.fromBar === b0 && r.toBar >= b1));
        repeats.push({
          fromBar: b0,
          toBar: dstBar1 - 1,
          times: 2,
          endings: [
            { fromBar: b0, toBar: b1, passes: [1] },
            { fromBar: dstBar0, toBar: dstBar1 - 1, passes: [2] },
          ],
        });
        const res = applySyncRepeats(d, W, repeats, d.s.score?.jumps || []);
        if (!res.ok) { Host.say(res.why); return false; }
      } else if (d.s.score?.playMap && dstBar1 > d.s.score.playMap.writtenBars) {
        const nextPm = Score.resolveRepeats(dstBar1, d.s.score.repeats || [], d.s.score.jumps || []);
        setScoreMeta(d, sc => ({ ...sc, playMap: nextPm }));
      }

      return recordSelection(d.ops, {
        track: trks[0],
        tracks: trks,
        fromBar: dstBar0,
        toBar: dstBar1 - 1,
        fromStep: dstSongA,
        toStep: dstSongB,
        notes: newSelNotes,
      }, d.s);
    },
  },
]);

const api = {
  getSelection: () => clone(selection),
  setSelection: (/** @type {any} */ s) => {
    selection = {
      track: s?.track ?? 0,
      tracks: Array.isArray(s?.tracks) ? s.tracks.slice() : [],
      fromBar: s?.fromBar ?? 0,
      toBar: s?.toBar ?? (s?.fromBar ?? 0),
      fromStep: s?.fromStep ?? 0,
      toStep: s?.toStep ?? 0,
      notes: Array.isArray(s?.notes) ? clone(s.notes) : [],
    };
    return clone(selection);
  },
  clearSelection: () => { selection = emptySel(); },
  varyCatalog: () => (PV ? PV.list() : []),
  writtenBarCount,
};
const root = /** @type {any} */ (typeof window !== 'undefined' ? window : globalThis);
root.S88Notation = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
