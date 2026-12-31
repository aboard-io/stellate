// The song as a written piece: bars counted from 1 through the whole song in its own metre, and two hands. The song keeps
// a pattern for each track in each section, and its sections count in bars of sixteen steps whatever the metre is; who
// composes wants none of that. Here a place is "bars 9 to 16, right hand", and what is needed for it is made: a section
// where the song ends too soon, a pattern of the section's own where others play the same one, a loop written out.
// Each function takes the song and never changes it. Steps are sixteenths from the start of the song.
// Defines window.S88Piece.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const O = root.S88Ops || require('./ops.js'), E = root.S88Edits || require('./edits.js');
const M = () => root.S88;
const LONG = 256, PART = 8, WHOLE = 16; // (a pattern's steps; how many bars a new section has; the steps of one of its bars)
/** @typedef {Note & { l: number }} PNote s: from the start of the song */

/** how long a bar and a beat are, in steps @param {Song} s */
function metre(s) {
  const m = s.meter, num = m?.unmetered ? 4 : m?.num || 4, den = m?.unmetered ? 4 : m?.den || 4, one = WHOLE / den;
  const threes = den >= 8 && num % 3 === 0 && num > 3;
  return { num, den, bar: num * one, beat: threes ? one * 3 : one, one };
}
/** how many of the song's bars make a whole number of a section's: four of 3/4, one of 4/4 @param {Song} s */
function unit(s) { const { bar } = metre(s); let n = 1; while (n < 16 && (n * bar) % WHOLE) ++n; return n; }
/** @param {Section} x */
const stepsOf = x => x.bars * (x.repeat || 1) * WHOLE;
/** @param {Song} s */
const long = s => E.songBars(s) * WHOLE;
/** how many bars the piece has @param {Song} s */
const bars = s => Math.ceil(long(s) / metre(s).bar);
/** the pattern a track plays in a section, -1 for none @param {Song} s @param {number} k @param {number} t */
const patOf = (s, k, t) => { const p = E.sceneOf(s, k)?.pats[t] ?? -1, tr = s.tracks[t]; return p >= 0 && tr?.patterns[p] ? p : -1; };
/** a track's steps to a sixteenth (a track in triplets counts others) @param {Track | undefined} tr */
const rate = tr => 1 / (M()._internal?.DIV_STEPS?.[tr?.div ?? 1] || 1);

/** the two hands: the track in front, and the one that plays the same instrument; with drums or a recording in front, the
 * two that share an instrument, and -1 where there are none @param {Song} s @param {number} [front] @returns {{ right: number, left: number }} */
function hands(s, front = 0) {
  const plays = (/** @type {number} */ t) => { const tr = s.tracks[t]; return !!tr && tr.mode !== 3 && tr.mode !== 4; };
  const t = plays(front) ? front : s.tracks.findIndex((_, i) => plays(i) && E.handsOf(s, i).length > 0);
  const into = t >= 0 ? E.playsInto(s, t) : -1;
  return into >= 0 ? { right: into, left: t } : { right: t, left: t < 0 ? -1 : E.handsOf(s, t).filter(plays)[0] ?? -1 };
}
/** the notes of a track that begin between two steps of the song, loops written out @param {Song} s @param {number} t @param {number} a @param {number} b @returns {PNote[]} */
function notes(s, t, a, b) {
  /** @type {PNote[]} */ const out = [];
  const tr = s.tracks[t];
  if (!tr) return out;
  const f = rate(tr);
  let at = 0;
  for (let k = 0; k < s.sections.length; ++k) {
    const sec = s.sections[k];
    if (!sec) continue;
    const n = stepsOf(sec), p = patOf(s, k, t), from = at;
    at += n;
    if (p < 0 || at <= a || from >= b) continue;
    const pat = tr.patterns[p];
    if (!pat) continue;
    const each = pat.len / f;
    for (let o = from; o < at; o += each) for (const x of pat.notes) {
      const on = o + x.s / f;
      if (x.s < pat.len && on >= a && on < b && on < at) out.push({ ...x, s: on, l: (x.l ?? 1) / f });
    }
  }
  return out.sort((x, y) => x.s - y.s || x.n - y.n);
}

/** changes gathered one after another, each on the song as the last one left it @param {Song} s */
function draft(s) {
  /** @type {Op[]} */ const ops = [];
  const d = { s, ops, add(/** @type {Op[]} */ l) { if (l.length) { ops.push(...l); d.s = O.applyAll(d.s, l); } return l.length > 0; } };
  return d;
}
/** the song made long enough @param {ReturnType<typeof draft>} d @param {number} to @returns {string} why not */
function reach(d, to) {
  const { bar } = metre(d.s), u = unit(d.s);
  while (long(d.s) < to) {
    const want = Math.ceil((to - long(d.s)) / bar), n = Math.ceil(Math.max(4, Math.min(PART, want)) / u) * u, at = d.s.sections.length;
    if (!E.sceneRoom(d.s) || at >= 512) return E.SCENES_FULL;
    const by = E.sceneOf(d.s, at - 1), id = E.newSceneId(d.s), first = Math.round(long(d.s) / bar) + 1;
    const scene = { id, name: 'BARS ' + first + '-' + (first + n - 1), color: 't' + (d.s.scenes.length % 8), pats: d.s.tracks.map(() => -1), prog: by?.prog || d.s.progs?.[0]?.id || '' };
    d.add([O.insert(['scenes'], d.s.scenes.length, scene)]);
    d.add(E.addSection(d.s, at, id, n * bar / WHOLE));
  }
  return '';
}
/** a track's pattern in a section made its own, and as long as the section @param {ReturnType<typeof draft>} d @param {number} k @param {number} t @returns {string} why not */
function whole(d, k, t) {
  if (E.sceneSections(d.s, k).length > 1 && !d.add(E.unlinkSection(d.s, k))) return E.SCENES_FULL;
  const tr = d.s.tracks[t], sec = d.s.sections[k];
  if (!tr || !sec) return '';
  const f = rate(tr), want = stepsOf(sec) * f, p = patOf(d.s, k, t);
  if (want > LONG) return `Section ${k + 1} is ${want / 16} bars in one piece. Split it: a pattern holds ${LONG / 16} at most`;
  const now = E.sceneIndex(d.s, sec.scene), old = p >= 0 ? tr.patterns[p] : null;
  const shared = p >= 0 && d.s.scenes.some((x, i) => i !== now && x.pats[t] === p);
  const fits = !!old && (old.len === want || old.len > want);
  if (old && fits && !shared) return '';
  if (old?.subs?.length && !fits) return `${tr.name}'s pattern ${old.name} goes round with a loop of its own inside. Write that out first`;
  const sceneName = E.sceneOf(d.s, k)?.name || 'A';
  /** @type {Pattern} */
  const q = old ? E.ownPattern(d.s, O.clone(old)) : E.newPattern(sceneName, want);
  if (old && !fits) {
    const turns = Math.ceil(want / old.len);
    const again = (/** @type {Note[]} */ l) => Array.from({ length: turns }, (_, i) => l.map(x => ({ ...x, s: x.s + i * old.len }))).flat();
    q.notes = again(old.notes.filter(x => x.s < old.len)).filter(x => x.s < want).map(x => { const y = { ...x }; delete y.id; delete y.lines; return y; });
    q.lanes = (old.lanes || []).map(l => ({ ...l, vals: Array.from({ length: want }, (_, i) => l.vals[i % l.vals.length] ?? -1) }));
    if (old.spans) delete q.spans;
    q.len = want;
  }
  if (old && !shared) { d.add([O.set(['tracks', t, 'patterns', p], q)]); return ''; }
  if (tr.patterns.length >= E.PATTERNS_MAX) return `${tr.name} holds ${E.PATTERNS_MAX} patterns at most`;
  q.name = sceneName;
  d.add([O.insert(['tracks', t, 'patterns'], tr.patterns.length, q), O.set(['scenes', now, 'pats', t], tr.patterns.length)]);
  return '';
}
/** notes in the place of those between two steps of the song, on one track or several. What is there already, at the same
 * place, pitch and length, stays as it is
 * @param {Song} s @param {{ t: number, notes: PNote[] }[]} parts @param {number} a @param {number} b @returns {{ ops: Op[], why?: string }} */
function put(s, parts, a, b) {
  const d = draft(s), short = reach(d, b);
  if (short) return { ops: [], why: short };
  for (const { t, notes: l } of parts) {
    let at = 0;
    const f = rate(d.s.tracks[t]);
    for (let k = 0; k < d.s.sections.length; ++k) {
      const sec = d.s.sections[k];
      if (!sec) continue;
      const from = at, n = stepsOf(sec);
      at += n;
      if (at <= a || from >= b) continue;
      const mine = l.filter(x => x.s >= Math.max(a, from) && x.s < Math.min(b, at));
      if (!mine.length && patOf(d.s, k, t) < 0) continue;
      const why = whole(d, k, t);
      if (why) return { ops: [], why };
      const p = patOf(d.s, k, t), pat = d.s.tracks[t]?.patterns[p];
      if (!pat) continue;
      const lo = (Math.max(a, from) - from) * f, hi = (Math.min(b, at) - from) * f;
      const next = mine.map(x => ({ ...x, s: (x.s - from) * f, l: Math.min(x.l * f, pat.len - (x.s - from) * f) }));
      const same = (/** @type {Note} */ x, /** @type {PNote} */ y) => x.s === y.s && x.n === y.n && Math.abs((x.l ?? 1) - y.l) < 0.01 && (y.v == null || x.v === y.v);
      const gone = pat.notes.flatMap((x, i) => (x.s >= lo && x.s < hi && !next.some(y => same(x, y)) ? [i] : []));
      const fresh = next.filter(y => !pat.notes.some(x => same(x, y)));
      d.add(E.removeNotes(d.s, t, p, gone));
      d.add(E.addNotes(d.s, t, p, fresh.map(({ id: _, lines: __, ...x }) => ({ v: 90, ...x }))));
    }
  }
  return { ops: d.ops };
}
/** "9-16", "9 to 16", 9, or nothing: all of it. In bars from 1, as steps of the song @param {Song} s @param {string | number} [text]
 * @returns {{ a: number, b: number, from: number, to: number, why?: string }} */
function span(s, text) {
  const { bar } = metre(s), all = bars(s), none = { a: 0, b: 0, from: 0, to: 0 };
  if (text == null || text === '') return { a: 0, b: all * bar, from: 1, to: all };
  const m = /^\s*(?:bars?\s*)?(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*$/i.exec(String(text));
  const first = m?.[1];
  if (!first) return { ...none, why: 'Write bars as 9 or 9-16' };
  const from = +first, to = +(m[2] ?? first);
  if (from < 1 || to < from) return { ...none, why: 'Bars count from 1, the first one first' };
  return { a: (from - 1) * bar, b: to * bar, from, to };
}
// piece-chords.js has the two harmony methods and loads when one is asked for.
const api = { metre, unit, bars, hands, notes, put, span, draft, long };
Object.assign(root.S88Piece || (root.S88Piece = Object.assign(api, {
  /** @type {S88PieceApi['findChords']} */
  findChords: (s, pickup) => root.S88PieceChords.findChords(s, pickup),
  /** @type {S88PieceApi['withChords']} */
  withChords: (s, chords) => root.S88PieceChords.withChords(s, chords),
})), api);
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Piece;
})(typeof window !== 'undefined' ? window : globalThis);
