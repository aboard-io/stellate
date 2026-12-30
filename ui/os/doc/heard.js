// A piano roll at a fixed place in the song. Local steps are the track's, song positions are sixteenths.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @param {Track | null | undefined} tr @returns {boolean} */
const follows = tr => !!root.S88Lock.follows(tr);
/** @param {Track} tr @returns {number} */
const rate = tr => root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1;
/** @param {HeardChordSpan[]} spans @returns {(at: number) => HeardChordSpan} */
const lookup = spans => at => root.S88Lock.spanAt(spans, at);
/** @param {Song} s @param {Track} tr @param {number} len @param {number} k @param {number} [bar] @returns {HeardPass} */
function pass(s, tr, len, k, bar) {
  const sec = s.sections[k], start = root.S88Edits.sectionStart(s, k) * 16, length = len * rate(tr);
  const secBars = sec ? sec.bars * (sec.repeat || 1) : 1;
  const count = Math.max(1, Math.ceil(secBars * 16 / length - 1e-8));
  const i = Math.floor(((bar ?? 0) * 16 - start) / length + 1e-8);
  const index = i >= 0 && i < count ? i : 0;
  const from = start + index * length;
  /** @type {HeardPass} */
  const here = { index, count, length, from, different: false };
  if (count < 2 || !follows(tr)) return here;
  const end = start + secBars * 16, at = lookup(root.S88Lock.chords(s));
  const { bar: unit } = root.S88Piece.metre(s);
  /** @param {number} pos @returns {HeardPassPlace} */
  const describe = pos => ({
    from: pos, first: Math.floor(pos / unit + 1e-8) + 1,
    last: Math.ceil(Math.min(pos + length, end) / unit - 1e-8), symbol: at(pos + 1e-8).symbol,
  });
  // Compare every change, including ones after the opening chord. A short final
  // repeat ends at the section boundary, before the next section's chords.
  /** @param {number} pos */
  function different(pos) {
    const limit = Math.min(length, end - Math.max(from, pos));
    for (let d = 0; d < limit - 1e-8;) {
      const a = at(from + d + 1e-8), b = at(pos + d + 1e-8);
      if (a.id !== b.id) return true;
      d = Math.min(a.to - from, b.to - pos);
    }
    return false;
  }
  /** @param {number} direction @returns {HeardPassPlace | null} */
  function find(direction) {
    for (let n = 1; n < count; ++n) {
      const pos = start + ((index + n * direction + count) % count) * length;
      if (different(pos)) return describe(pos);
    }
    return null;
  }
  const next = find(1);
  return next ? { ...here, ...describe(from), different: true, next, previous: find(-1) } : here;
}
/** @param {Song} s @param {Track} tr @param {number} from @param {number} [each] @returns {HeardView} */
function view(s, tr, from, each = rate(tr)) {
  const L = root.S88Lock, on = follows(tr);
  /** @type {HeardChordSpan[] | null} */
  const spans = on ? L.chords(s) : null;
  /** @param {number} i */
  const step = i => from + i * each;
  const chord = spans ? lookup(spans) : null;
  /** @param {number} i @param {number} n @param {number} [o] @returns {number} */
  const heard = (i, n, o = 0) => {
    if (!on) return n;
    const at = step(i);
    return sounds(s, tr, spans, at, L.strike(at, { o }, each), n);
  };
  /** @param {Note | undefined} q @returns {Note} */
  const read = q => { if (!q) return { s: 0, n: 60 }; const n = heard(q.s, q.n, q.o); return n === q.n ? q : { ...q, n }; };
  /** @param {number} i @param {number} n @param {number} [o] @returns {{ n: number; off: number }} */
  const write = (i, n, o = 0) => {
    const cents = on ? L.tuned(s, tr, n) : null, at = step(i);
    return on && cents != null && L.write(s, tr, L.strike(at, { o }, each), cents, undefined, at) || { n, off: 0 };
  };
  /** @param {number} i @param {number} n */
  const nearest = (i, n) => on ? heard(i, write(i, n).n) : n;
  // Song edits replace patterns. Scrolling, hit testing and the next frame reuse the same projection.
  /** @type {Pattern | undefined} */
  let was;
  /** @type {Pattern | undefined} */
  let shown;
  /** @param {Pattern} p @returns {Pattern} */
  const pattern = p => {
    if (!on) return p;
    if (was !== p || !shown) { was = p; shown = { ...p, notes: p.notes.map(read) }; }
    return shown;
  };
  /** @param {number} i @returns {string} */
  const symbol = i => (chord ? chord(step(i)) : L.chordAt(s, step(i))).symbol;
  /** @param {Note[] | undefined} notes @returns {{ notes: Note[]; missed: boolean }} */
  const written = notes => {
    const src = notes || [];
    let missed = false;
    const list = !on ? src : src.map(q => {
      const { n, off } = write(q.s, q.n, q.o);
      if (Math.abs(off) >= 100) missed = true;
      return n === q.n ? q : { ...q, n };
    });
    return { notes: list, missed };
  };
  return { on, from, step, heard, read, write, written, pattern, symbol, nearest };
}
/** One immutable chord timeline for all tracks. Tuning and voicing
 * are applied by the lock only at attacks, including in a worker.
 * @param {Song} s @returns {HeardChordSpan[] | null} */
function table(s) {
  return s.sections?.length && s.tracks.some(follows) ? root.S88Lock.chords(s) : null;
}
/** @param {Song} s @param {Track} tr @param {HeardChordSpan[] | null | undefined} spans @param {number} anchor @param {number} at @param {number} n @param {unknown} [made] @returns {number} */
function sounds(s, tr, spans, anchor, at, n, made = undefined) {
  if (!spans || !follows(tr)) return n;
  const L = root.S88Lock;
  return L.follow(s, tr, at, n, L.spanAt(spans, L.attack(anchor, at)), anchor, made);
}
root.S88Heard = { follows, pass, view, table, sounds };
})(typeof window === 'undefined' ? globalThis : window);
