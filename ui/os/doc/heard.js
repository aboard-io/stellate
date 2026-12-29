// A piano roll at a fixed place in the song. Local steps are the track's, song positions are sixteenths.
(function (root) {
'use strict';
const follows = tr => root.S88Lock.follows(tr);
const rate = tr => root.S88._internal.DIV_STEPS[tr.div ?? 1] || 1;
const lookup = spans => at => root.S88Lock.spanAt(spans,at);
function pass(s, tr, len, k, bar) {
  const sec = s.sections[k], start = root.S88Edits.sectionStart(s, k) * 16, length = len * rate(tr);
  const count = Math.max(1, Math.ceil(sec.bars * (sec.repeat || 1) * 16 / length - 1e-8));
  const i = Math.floor(((bar ?? 0) * 16 - start) / length + 1e-8);
  const index = i >= 0 && i < count ? i : 0;
  const from = start + index * length, here = { index, count, length, from, different: false };
  if (count < 2 || !follows(tr)) return here;
  const end = start + sec.bars * (sec.repeat || 1) * 16, at = lookup(root.S88Lock.chords(s));
  const { bar: unit } = root.S88Piece.metre(s);
  const describe = pos => ({
    from: pos, first: Math.floor(pos / unit + 1e-8) + 1,
    last: Math.ceil(Math.min(pos + length, end) / unit - 1e-8), symbol: at(pos + 1e-8).symbol,
  });
  // Compare every change, including ones after the opening chord. A short final
  // repeat ends at the section boundary, before the next section's chords.
  function different(pos) {
    const limit = Math.min(length, end - Math.max(from, pos));
    for (let d = 0; d < limit - 1e-8;) {
      const a = at(from + d + 1e-8), b = at(pos + d + 1e-8);
      if (a.id !== b.id) return true;
      d = Math.min(a.to - from, b.to - pos);
    }
    return false;
  }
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
function view(s, tr, from, each = rate(tr)) {
  const L = root.S88Lock, on = follows(tr), spans = on && L.chords(s);
  const step = i => from + i * each;
  const chord = on && lookup(spans);
  const heard = (i, n, o=0) => {
    if (!on) return n;
    const at = step(i);
    return sounds(s,tr,spans,at,L.strike(at,{o},each),n);
  };
  const read = q => { const n = heard(q.s, q.n, q.o); return n === q.n ? q : { ...q, n }; };
  const write = (i, n, o=0) => {
    const cents = on && L.tuned(s, tr, n), at = step(i);
    return on && cents != null && L.write(s,tr,L.strike(at,{o},each),cents,undefined,at) || { n, off: 0 };
  };
  const nearest = (i, n) => on ? heard(i, write(i, n).n) : n;
  // Song edits replace patterns. Scrolling, hit testing and the next frame reuse the same projection.
  let was, shown;
  const pattern = p => {
    if (!on) return p;
    if (was !== p) { was = p; shown = { ...p, notes: p.notes.map(read) }; }
    return shown;
  };
  const symbol = i => (on ? chord(step(i)) : L.chordAt(s, step(i))).symbol;
  const written = notes => {
    let missed = false;
    const list = !on ? notes : notes.map(q => {
      const { n, off } = write(q.s, q.n, q.o);
      if (Math.abs(off) >= 100) missed = true;
      return n === q.n ? q : { ...q, n };
    });
    return { notes: list, missed };
  };
  return { on, from, step, heard, read, write, written, pattern, symbol, nearest };
}
/** One immutable chord timeline for all tracks. Tuning and voicing
 * are applied by the lock only at attacks, including in a worker. */
function table(s) {
  return s.sections?.length && s.tracks.some(follows) ? root.S88Lock.chords(s) : null;
}
function sounds(s,tr,spans,anchor,at,n,made=undefined) {
  if (!spans || !follows(tr)) return n;
  const L=root.S88Lock;
  return L.follow(s,tr,at,n,L.spanAt(spans,L.attack(anchor,at)),anchor,made);
}
root.S88Heard = { follows, pass, view, table, sounds };
})(typeof window === 'undefined' ? globalThis : window);
