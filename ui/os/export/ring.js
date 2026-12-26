// Where a note falls in the exported arrangement, for the DAWproject and Ableton Live exports: with the song's swing, its track's
// shuffle and groove, as the engine plays it. Each section is a clip there, and a clip cuts what lies outside it, so a string
// left ringing over the end of its section rings on, and a note early or late enough to cross into another section's clip is
// put in that one. Defines S88Ring.
(function (root) {
'use strict';

const EVEN = 1e-3;   // (nearer than this is the same place)
const onThird = at => { const f = at - Math.floor(at); return Math.abs(f - 1 / 3) < 0.006 || Math.abs(f - 2 / 3) < 0.006; };
/** A track's own timing: a place and a length as written, in sixteenths, to those it is played at. D: its division, in sixteenths.
 * rolled: one of a note's repeats, which sways wherever in its step it falls. The engine's rule (Sequencer.cpp: swung, swayed, place) */
function timing(song, tr, D) {
  const swing = song.swing ?? 50, half = song.swingDiv === 8 ? 2 : 1, lng = 2 * half * swing / 100, shuffle = tr.shuffle || 0, late = (tr.groove || 0) / 100 * 0.5;
  const swung = at => { const pair = Math.floor(at / (2 * half) + 1e-9) * 2 * half, u = at - pair; return pair + (u < half ? u * lng / half : lng + (u - half) * (2 * half - lng) / half); };
  const swayed = at => { const pair = Math.floor(at / 2 + 1e-9) * 2, u = at - pair, by = Math.min(shuffle / 100 * 0.5, (swung(pair + 2) - swung(pair + 1)) / 2); return swung(at) + by * (u < 1 ? u : 2 - u); };
  if ((swing === 50 && !shuffle) || Math.abs(D * 4 - Math.round(D * 4)) > 1e-6) return (at, len) => [at + late, len];   // (a triplet is played as it is written)
  const place = at => onThird(at) ? at : swayed(at);
  return (at, len, rolled = false) => { const from = rolled ? swayed(at) : place(at), end = !rolled && Math.abs(from - at) < 1e-6 ? place(at + len) : swayed(at + len); return [from + late, Math.max(0, end - from)]; };
}
/** One track's clips, in order: {at, len, notes: [{at, dur, key}]}, in beats along the track. A note that starts outside its clip
 * goes to the clip that is there, or its own is drawn out to it. Two clips that a note joins become one, a clip before a gap is
 * drawn out to its last note's end, and a note over a seam stops where its key is struck again. end, start: the track's. The
 * clips given are not changed */
function on(clips, end, start = 0) {
  const l = clips.map(c => ({ ...c, notes: c.notes.map(x => ({ ...x })) })), next = new Map(), out = [];
  l.forEach((c, i) => { c.notes = c.notes.filter(x => {
    if (x.at < start) { x.dur = Math.max(0.01, x.at + x.dur - start); x.at = start; }
    if (x.at >= end - EVEN) return false;
    if (x.at > c.at - EVEN && x.at < c.at + c.len - EVEN) return true;
    const there = l.find(d => d !== c && x.at > d.at - EVEN && x.at < d.at + d.len - EVEN);
    if (there) { there.notes.push(x); return false; }
    if (x.at < c.at) { const was = l[i - 1], from = Math.max(was ? was.at + was.len : start, Math.floor(x.at)); c.len += c.at - from; c.at = from; }
    return true; }); });
  const crosses = (x, c) => x.at + x.dur > c.at + c.len + EVEN;
  for (const c of l.slice().reverse()) for (const x of c.notes.slice().sort((a, b) => b.at - a.at)) {
    const struck = next.get(x.key);
    if (crosses(x, c) || (struck > x.at + EVEN && x.at + x.dur > struck)) x.dur = Math.min(x.at + x.dur, end, struck > x.at + EVEN ? struck : end) - x.at;
    if (!(struck <= x.at + EVEN)) next.set(x.key, x.at);
  }
  const over = c => c.notes.reduce((m, x) => Math.max(m, x.at + x.dur), c.at + c.len);
  for (const c of l) {
    const last = out[out.length - 1];
    if (last && over(last) > c.at + EVEN) { last.len = c.at + c.len - last.at; last.notes.push(...c.notes); } else out.push(c);
  }
  out.forEach((c, i) => { if (over(c) > c.at + c.len + EVEN) c.len = Math.min(Math.ceil(over(c)), out[i + 1] ? out[i + 1].at : end) - c.at; });
  return out.filter(c => c.notes.length);
}

/** each time a pattern of so many steps comes round in a section: [the times it has been played, the step it starts at, counted from
 * the section's start]. first: the section's own first step in the song. A track with a clock of its own (FREE) goes by the song's
 * steps, so it may be part way through as the section begins; any other starts afresh there (Sequencer.cpp, stepSource) */
function rounds(tr, first, len, steps) {
  const from = tr.clock === 'FREE' ? Math.round(first) : 0, out = [];
  for (let n = Math.floor(from / len); n * len < from + steps; ++n) out.push([n, n * len - from]);
  return out;
}

const api = { on, timing, onThird, rounds };
root.S88Ring = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
