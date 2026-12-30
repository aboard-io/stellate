// Where clips appear on a track. A clip may span several parts of the song.
// cells.js adds the edits to S88Cells when a clip changes.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const E = root.S88Edits || require('./edits.js');
const { lives, spbOf: steps, mod } = root.S88CellMusic || require('./cell-music.js');
/** @param {Section} x */
const bars = x => x.bars * (x.repeat || 1);
/** @param {Song} s @param {number} k @param {number} t */
const patOf = (s, k, t) => {
  const p = E.sceneOf(s, k)?.pats[t] ?? -1;
  return p >= 0 && s.tracks[t]?.patterns[p] ? p : -1;
};
const freely = (/** @type {Song} */ s, /** @type {number} */ t) => s.tracks[t]?.clock === 'FREE';

// ======================================================================= the clips there are
/** Show the entire pattern if a new note falls outside every span.
 * @param {Pattern} pat */
function spans(pat) {
  const l = pat.spans;
  if (!l?.length || !pat.notes.every(n => l.some(q => n.s >= q.s && n.s < q.s + q.len)))
    return null;
  return l;
}
/** the bar each part starts on, and after the last where the song ends @param {Song} s */
const startsOf = s => {
  let at = 0;
  const l = s.sections.map(x => {
    const from = at;
    at += bars(x);
    return from;
  });
  return l.concat(at);
};
/** The clips of one part in play order.
 * @param {Song} s @param {number} t @param {number} k
 * @param {number} [start] the bar it starts on
 * @returns {CellPiece[]} */
function inPart(s, t, k, start = E.sectionStart(s, k)) {
  const p = patOf(s, k, t);
  if (p < 0) return [];
  const tr = s.tracks[t], sec = s.sections[k], pat = tr?.patterns[p];
  if (!tr || !sec || !pat) return [];
  const spb = steps(tr),
    began = start * spb,
    long = bars(sec) * spb,
    l = spans(pat);
  // (a track that runs FREE counts its patterns from the start of the song)
  const go = freely(s, t) ? began : 0;
  /** @type {CellPiece[]} */
  const all = [];
  const base = { pat, p, k, free: go !== 0 };
  if (!l)
    return [
      {
        ...base,
        i: 0,
        span: -1,
        from: began,
        to: began + long,
        go,
        at: go,
        phase: mod(go, pat.len),
        loop: pat.len,
        name: pat.name,
        plays: lives(pat) ? E.playsBefore(s, t, k) : 0
      }
    ];
  for (let o = go - mod(go, pat.len); o < go + long; o += pat.len)
    for (const [span, q] of l.entries()) {
      const end = o + Math.min(pat.len, q.s + q.len),
        a = Math.max(go, o + q.s),
        b = Math.min(go + long, end);
      if (a >= b) continue;
      all.push({
        ...base,
        i: all.length,
        span,
        from: began + a - go,
        to: began + b - go,
        go: a,
        phase: mod(a, pat.len),
        at: (q.at ?? q.s) + a - o - q.s,
        loop: q.loop || pat.len,
        name: q.name || pat.name,
        plays: q.plays || 0,
        ...(q.on && a === o + q.s ? { on: 1 } : {}),
        ...(q.more && b === end ? { more: 1 } : {}),
        ...(q.src != null ? { src: q.src } : {}),
        ...(q.stop != null ? { stop: q.stop } : {}),
        ...(q.nat != null ? { nat: q.nat, ...(q.rest !== undefined ? { rest: q.rest } : {}) } : {}),
        ...(q.of ? { of: q.of } : {}),
        ...(q.die ? { die: q.die } : {}),
        ...(q.mute ? { mute: q.mute } : {})
      });
    }
  return all;
}
/** every clip of a track, each part's by itself @param {Song} s @param {number} t */
const of = (s, t) => {
  if (s.tracks[t]?.mode === 4) return [];
  const at = startsOf(s);
  return s.sections.flatMap((_, k) => inPart(s, t, k, at[k]));
};
/** Join adjacent spans that continue the same clip. A pattern can also
 * continue across a section cut (section.on).
 * @param {Song} s @param {CellPiece} a @param {CellPiece} b */
const joins = (s, a, b) =>
  a.to === b.from &&
  (a.more && b.on
    ? a.loop === b.loop && a.at + a.to - a.from === b.at
    : !!s.sections[b.k]?.on &&
      a.k === b.k - 1 &&
      a.p === b.p &&
      !spans(b.pat) &&
      (b.free || mod(a.to - a.from, b.pat.len) === 0));
/** One clip can span multiple parts.
 * @param {Song} s @param {number} t @returns {CellView[]} */
const clips = (s, t) =>
  of(s, t).reduce((/** @type {CellView[]} */ l, c) => {
    const q = l.at(-1), prev = q?.list.at(-1);
    if (q && prev && joins(s, prev, c)) {
      q.to = c.to;
      q.list.push(c);
    } else l.push({ from: c.from, to: c.to, list: [c] });
    return l;
  }, []);
/** Find a clip by bar and return its pieces.
 * @param {Song} s @param {number} t @param {number} where in bars @returns {CellView | null} */
function at(s, t, where) {
  const tr = s.tracks[t];
  if (!tr) return null;
  const q = (where + 1e-6) * steps(tr);
  return clips(s, t).find(c => q >= c.from && q < c.to) || null;
}

root.S88Cells = { bars, patOf, freely, startsOf, of, clips, at, inPart, spans, steps };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88Cells;
})(typeof window !== 'undefined' ? window : globalThis);
