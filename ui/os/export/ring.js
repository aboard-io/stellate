// A string left ringing over the end of its section rings on in the exported arrangement, where each section is a clip and a
// clip cuts what lies past its end. Defines S88Ring, for the DAWproject and Ableton Live exports.
(function (root) {
'use strict';

const EVEN = 1e-3;   // (nearer than this is the same place)
/** One track's clips, in order: {at, len, notes: [{at, dur, key}]}, in beats along the track. Two clips that a note joins
 * become one, a clip before a gap is drawn out to its last note's end, and a note over a seam stops where its key is struck
 * again. end: where the track stops. The clips given are not changed */
function on(clips, end) {
  const next = new Map(), l = clips.map(c => ({ ...c, notes: c.notes.map(x => ({ ...x })) })), out = [];
  for (const c of l.slice().reverse()) for (const x of c.notes.slice().sort((a, b) => b.at - a.at)) {
    if (x.at + x.dur > c.at + c.len + EVEN) x.dur = Math.min(x.at + x.dur, end, next.get(x.key) ?? end) - x.at;
    next.set(x.key, x.at);
  }
  const over = c => c.notes.reduce((m, x) => Math.max(m, x.at + x.dur), c.at + c.len);
  for (const c of l) {
    const last = out[out.length - 1];
    if (last && over(last) > c.at + EVEN) { last.len = c.at + c.len - last.at; last.notes.push(...c.notes); } else out.push(c);
  }
  out.forEach((c, i) => { if (over(c) > c.at + c.len + EVEN) c.len = Math.min(Math.ceil(over(c)), out[i + 1] ? out[i + 1].at : end) - c.at; });
  return out;
}

const api = { on };
root.S88Ring = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
