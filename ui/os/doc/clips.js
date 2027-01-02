// Audio clips as data (docs/machine/recording.md 44.9 to 44.11): where a clip's frames are on the song, and every edit
// of the clip page as a function from clips to clips. Pure: no engine, no screen. Defines S88Clips.
//   steps     sixteenths from the song's start (a bar is 16)      frames   of the take, at its own rate
//   rate(id)  a take's rate; len(id) its frames                   secs, step   the song's clock: steps -> seconds and back
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
/** the song's clock @param {any} song @param {any} [map] M.tempoMap(song) */
function clock(song, map) { const k = 15 / (song.bpm || 120); return map ? { secs: map.at, step: map.step, even: 0 } : { secs: s => s * k, step: t => t / k, even: k }; }

const line = (pts, x, from, to) => { // straight between points, on past the ends
  let k = 1; while (k + 1 < pts.length && pts[k][from] <= x) ++k;
  const a = pts[k - 1], b = pts[k]; return a[to] + (x - a[from]) * (b[to] - a[to]) / (b[from] - a[from]);
};
/** a clip with the numbers its geometry wants. T: { rate(id), len(id) } */
function geo(c, T, C) {
  const rate = T.rate(c.media), from = c.from || 0, all = T.len(c.media), len = Math.max(0, Math.min(c.len || all - from, all - from)), loops = c.loops || 1, lock = c.lock !== 0, fps = rate * 15 / (c.bpm || 120);
  const m = lock && c.marks && c.marks.length ? c.marks : null;
  const beat = f => !m ? f / fps : m.length > 1 ? line(m, f, 0, 1) : m[0][1] + (f - m[0][0]) / fps; // (sixteenths of the take)
  const frame = q => !m ? q * fps : m.length > 1 ? line(m, q, 1, 0) : m[0][0] + (q - m[0][1]) * fps;
  const passQ = lock ? beat(from + len) - beat(from) : len / rate, start = lock ? 0 : C.secs(c.at);
  // place: frames from the clip's start as it plays (all passes) -> steps; at: back
  const place = v => { const p = Math.min(loops - 1, Math.floor(v / len + 1e-9)), u = v - p * len, q = !lock ? u / rate : c.rev ? beat(from + len) - beat(from + len - u) : beat(from + u) - beat(from), x = p * passQ + q; return lock ? c.at + x : C.step(start + x); };
  const at = s => { const x = lock ? s - c.at : C.secs(s) - start, p = clamp(Math.floor(x / passQ + 1e-9), 0, loops - 1), q = x - p * passQ; return p * len + (!lock ? q * rate : c.rev ? from + len - frame(beat(from + len) - q) : frame(beat(from) + q) - from); };
  const steps = lock ? passQ * loops : C.step(start + passQ * loops) - c.at;
  return { rate, from, len, loops, lock, fps, beat, frame, place, at, steps, end: c.at + steps, all, passQ };
}
const tidy = c => { const o = { ...c }; for (const k of ['marks', 'hits', 'passes']) if (o[k] && !o[k].length) delete o[k]; for (const k of ['from', 'len', 'fadeIn', 'fadeOut']) if (o[k] != null) o[k] = Math.max(0, Math.round(o[k])); return o; };

/** cut at a step: the clips that take its place (a looped one: the passes before, the two parts, the passes after) */
function split(c, s, T, C) {
  const g = geo(c, T, C); if (!(s > c.at && s < g.end)) return [c];
  const v = Math.round(g.at(s)), p = Math.min(g.loops - 1, Math.floor(v / g.len)), u = v - p * g.len, out = [];
  const part = (at, from, len, loops) => tidy({ ...c, ...(g.loops > 1 ? {splitLoop:1} : {}), at, from, len, loops, fadeIn: 0, fadeOut: 0, passes: null });
  if (p > 0) out.push(part(c.at, g.from, g.len, p));
  const a = p > 0 ? g.place(p * g.len + 1e-7) : c.at;
  if (u > 0) out.push(part(a, c.rev ? g.from + g.len - u : g.from, u, 1), part(g.place(v), c.rev ? g.from : g.from + u, g.len - u, 1));
  else out.push(part(a, g.from, g.len, 1));
  if (p + 1 < g.loops) out.push(part(g.place((p + 1) * g.len + 1e-7), g.from, g.len, g.loops - p - 1));
  if (out.length < 2) return [c];
  for (const x of out) if (!x.passes) delete x.passes;
  out[0].fadeIn = c.fadeIn || 0; out[out.length - 1].fadeOut = c.fadeOut || 0;
  return out;
}
function fades(c, all, first = 'fadeIn') {
  const n = tidy(c), last = first === 'fadeIn' ? 'fadeOut' : 'fadeIn';
  if (n[first]) n[first] = Math.min(n[first], all);
  if (n[last]) n[last] = Math.min(n[last], all - (n[first] || 0));
  return n;
}
/** its start moved to a step, what it plays staying where it is */
function trimStart(c, s, T, C) {
  const g = geo(c, T, C); s = Math.max(0, s);
  if (g.loops > 1) {
    const n = clamp(Math.round((s - c.at) / (g.steps / g.loops)), 0, g.loops - 1);
    const loops = g.loops - n;
    return fades({ ...c, at: g.place(n * g.len + 1e-7), loops }, g.len * loops, 'fadeOut');
  }
  const room = c.rev ? g.all - g.from - g.len : g.from, v = clamp(Math.round(g.at(s)), -room, g.len - 1), at = g.place(v);
  if (at < 0) return c;
  return fades({ ...c, at, len: g.len - v, from: c.rev ? g.from : g.from + v },
    g.len - v, 'fadeOut');
}
/** its end moved to a step (a looped one: so many passes) */
function trimEnd(c, s, T, C) {
  const g = geo(c, T, C);
  if (g.loops > 1) {
    const loops = clamp(Math.round((s - c.at) / (g.steps / g.loops)), 1, 64);
    return fades({ ...c, loops }, loops * g.len);
  }
  const room = c.rev ? g.from : g.all - g.from - g.len, v = clamp(Math.round(g.at(s)), 1, g.len + room), d = v - g.len;
  return fades({ ...c, len: v, from: c.rev ? g.from - d : g.from }, v);
}
/** what it plays moved under it by so many frames */
function slip(c, frames, T, C) { const g = geo(c, T, C), from = clamp(Math.round(g.from + frames), 0, g.all - g.len); return keep(c, tidy({ ...c, from, len: g.len })); }
// (warped, a slip changes how long the same frames last: the clip keeps its place)
const keep = (was, c) => ({ ...c, at: was.at });
/** how fast the recording goes by: 1 as it was made, 0.5 half as fast (under a changing tempo, the clip's own mean) */
function speed(c, T, C) { const g = geo(c, T, C); return g.len * g.loops / g.rate / Math.max(1e-9, C.secs(g.end) - C.secs(c.at)); }
/** the same clip as tape at that speed: it starts where it did, and its pitch goes with it */
function atSpeed(c, v, T, C) {
  const g = geo(c, T, C);
  if (!(g.len > 0)) return c;
  const q = (g.lock ? g.passQ : g.steps / g.loops) * speed(c, T, C) / v;
  const marks = g.lock && c.marks?.length > 1
    ? c.marks.map(([f, beat]) => [f, beat * q / g.passQ])
    : [[g.from, 0], [g.from + g.len, q]];
  // Warp.cpp drops a marker outside these limits.
  for (let i = 0; i < marks.length; ++i) {
    const [f, beat] = marks[i];
    if (!(i < 4096 && f >= 0 && f < 1e9 && Math.abs(beat) < 1e6)) return c;
    if (!i) continue;
    const df = f - marks[i - 1][0], dq = beat - marks[i - 1][1];
    if (!(df >= 1 && dq >= 1e-4 && df / dq >= 50 && df / dq <= 1e6)) return c;
  }
  return tidy({ ...c, lock: 1, mode: 'REPITCH', marks });
}
const move = (c, s) => ({ ...c, at: Math.max(0, s) });
/** a of two clips that meet or overlap, b after it: both faded across what they share, or across ms where they only meet */
function crossfade(a, b, ms, T, C) {
  let A = a, B = b, ga = geo(A, T, C), gb = geo(B, T, C);
  const gap = b.at - ga.end; if (gap > 0.05 || b.at <= a.at) return null;
  if (ga.end - b.at < 1e-3) { // (they only meet: each goes on under the other by half)
    const half = C.step(C.secs(b.at) + ms / 2000) - b.at;
    A = trimEnd(A, b.at + half, T, C); B = trimStart(B, b.at - half, T, C); ga = geo(A, T, C); gb = geo(B, T, C);
  }
  const end = Math.min(ga.end, gb.end); if (end - B.at < 1e-3) return null; // (no more of either take)
  const same = A.media === B.media && near(ga.frame(ga.beat(ga.from)), ga.from) && Math.abs((ga.from + ga.at(B.at)) - gb.from) < 2 && !A.rev && !B.rev; // (the same sound under itself wants a straight fade: no bump)
  return [tidy({ ...A, fadeOut: ga.len * ga.loops - ga.at(B.at), curve: same ? 0 : 1 }), tidy({ ...B, fadeIn: gb.at(end), curve: same ? 0 : 1 })];
}

// ======================================================================= warp markers
/** the clip with these markers, its start moved so that the first marker it has stays on the song where it was */
function withMarks(c, marks, T, C, hold) {
  const g = geo(c, T, C), f = hold != null ? hold : marks.length ? marks[0][0] : g.from, was = g.lock ? c.at + g.beat(f) - g.beat(g.from) : g.place(f - g.from);
  const n = tidy({ ...c, lock: 1, marks }), h = geo(n, T, C); n.at = was - (h.beat(f) - h.beat(h.from));
  return n.at >= -1e-9 ? { ...n, at: Math.max(0, n.at) } : null;
}
/** a marker where the clip is now: nothing moves */
function addMark(c, frame, T, C) {
  const g = geo(c, T, C), f = clamp(Math.round(frame), 0, g.all), base = c.marks && c.marks.length ? c.marks : [];
  if (base.some(m => Math.abs(m[0] - f) < g.rate * 0.005)) return c;
  const q = g.lock ? g.beat(f) : f / (g.rate * 15 / (c.bpm || 120)), marks = [...base, [f, q]].sort((a, b) => a[0] - b[0]);
  return tidy({ ...c, lock: 1, marks });
}
/** marker k moved to a step of the song; the others stay */
function moveMark(c, k, s, T, C) {
  const g = geo(c, T, C), m = c.marks.map(x => x.slice()), to = s - c.at + g.beat(g.from);
  const lo = k ? m[k - 1][1] + Math.max(0.01, (m[k][0] - m[k - 1][0]) / 1e6) : -1e6, hi = k + 1 < m.length ? m[k + 1][1] - Math.max(0.01, (m[k + 1][0] - m[k][0]) / 1e6) : 1e6;
  if (lo >= hi) return c;
  m[k][1] = clamp(to, lo, hi);
  if (m.length === 1) { const at = s - (m[0][0] - g.from) / g.fps; return at < 0 ? c : { ...c, marks: m, at }; }
  const other = k ? 0 : m.length - 1, n = { ...c, marks: m }, h = geo(n, T, C); // (the clip's start goes where the markers put it, the other end staying)
  n.at = c.at + (g.beat(m[other][0]) - g.beat(g.from)) - (h.beat(m[other][0]) - h.beat(h.from));
  return n.at < 0 ? c : tidy(n);
}
const dropMark = (c, k, T, C) => { const marks = c.marks.filter((_, i) => i !== k); return marks.length ? withMarks(c, marks, T, C, marks[0][0]) || c : tidy({ ...c, marks: [] }); };
/** its attacks put on the grid, as markers: each to the nearest line of grid (steps), the way there scaled by amount (0..1) */
function straighten(c, grid, amount, T, C) {
  const g = geo(c, T, C), hits = (c.hits || []).filter(h => h >= g.from && h < g.from + g.len); if (!hits.length || c.rev) return null;
  const pos = f => (g.lock ? c.at + g.beat(f) - g.beat(g.from) : g.place(f - g.from)), marks = [];
  for (const f of hits) {
    const s = pos(f), q = Math.round(s / grid) * grid, to = s + (q - s) * amount, last = marks[marks.length - 1];
    if (last && (Math.round(last[2] / grid) === Math.round(q / grid) || to - last[1] < 0.05)) { if (Math.abs(q - s) < last[3]) marks.pop(); else continue; } // (two for one line: the nearer)
    marks.push([f, to, q, Math.abs(q - s)]);
  }
  const m = marks.map(x => [x[0], x[1]]), n = tidy({ ...c, lock: 1, marks: m, bpm: c.bpm || 120 });
  n.at = m.length > 1 ? geo(n, T, C).beat(g.from) : m[0][1] - (m[0][0] - g.from) / g.fps;
  if (n.at < 0) { const h = geo(n, T, C), cut = Math.max(0, Math.ceil(h.frame(0) - g.from)); if (cut >= g.len) return null; n.from = g.from + cut; n.len = g.len - cut; n.at = Math.max(0, geo(n, T, C).beat(n.from)); }
  return n;
}
/** a take whose tempo is known, on the song: its first downbeat on the nearest bar */
function fit(c, bpm, down, T, C) {
  const n = tidy({ ...c, lock: 1, bpm: (root.S88 || require('../../model.js')).bpmIn(bpm), marks: [] }), g = geo(n, T, C), d = (down - g.from) / g.fps;
  let bar = Math.max(0, Math.round((c.at + d) / 16) * 16); while (bar - d < -0.12) bar += 16;
  const early = Math.max(0, d - bar); // (a hair before the bar line of bar 1: that much of its start is left out, not a whole bar's wait)
  return early ? { ...n, at: 0, from: Math.round(g.from + early * g.fps), len: Math.max(1, Math.round(g.len - early * g.fps)) } : { ...n, at: bar - d };
}

// ======================================================================= comps: parts chosen from lanes, over takes that stay as they are
// comp { id, name, at, len (steps), lanes [{ media, from, name, col }], parts [{ lane, q }] (q: steps from at, in order,
// each until the next), fade (ms), lock, bpm }. What it plays is ordinary clips, each with comp: id, made from it again at every change
/** a recording round a loop as a comp: a lane a pass. passes: the frames where the later ones begin */
function compOf(clip, len, T, C, name = 'Comp') {
  const all = T.len(clip.media), at = [clip.from || 0, ...(clip.passes || [])], need = geo({ ...clip, passes: null }, T, C).at(clip.at + len);
  const lanes = at.map((from, k) => ({ media: clip.media, from: Math.round(from), name: 'Take ' + (k + 1), col: k % 8 })).filter((l, k) => k === 0 || all - l.from > need * 0.25);
  return { id: (typeof window === 'undefined' ? Math.random : window.S88?.dice || Math.random)().toString(36).slice(2, 10), name, at: clip.at, len, lanes, parts: [{ lane: lanes.length > 1 && all - lanes[lanes.length - 1].from < need * 0.98 ? lanes.length - 2 : lanes.length - 1, q: 0 }], fade: 10, lock: clip.lock === 0 ? 0 : 1, bpm: clip.bpm || 120 };
}
const joined = parts => parts.filter((p, k) => !k || p.lane !== parts[k - 1].lane);
/** the part from a to b (steps into the comp) taken from a lane */
function choose(comp, lane, a, b) {
  [a, b] = [clamp(Math.min(a, b), 0, comp.len), clamp(Math.max(a, b), 0, comp.len)];
  // A cut next to an existing edge can leave less than one frame behind.
  // Keep an exact minimum-length selection, including at either end.
  const snap = (/** @type {number} */ x) => {
    let edge = comp.len;
    for (const {q} of comp.parts) if (Math.abs(q-x) < Math.abs(edge-x)) edge = q;
    return near(x,edge,.02-1e-9) ? edge : x;
  };
  a = snap(a); b = snap(b);
  if (b - a < .02-1e-9) return comp;
  const at = q => { let l = comp.parts[0].lane; for (const p of comp.parts) if (p.q <= q + 1e-9) l = p.lane; return l; }, after = at(b);
  const parts = comp.parts.filter(p => p.q < a - 1e-9); parts.push({ lane, q: a }); if (b < comp.len - 1e-9) parts.push({ lane: after, q: b });
  for (const p of comp.parts) if (p.q > b + 1e-9) parts.push(p);
  return { ...comp, parts: joined(parts) };
}
/** the clips a comp plays; solo: one lane alone, all of it
 * @param {AudioComp} comp @param {ClipTakes} T @param {ClipClock} C */
function compClips(comp, T, C, solo = -1) {
  const parts = solo >= 0 ? [{ lane: solo, q: 0 }] : comp.parts;
  /** @type {AudioClip[]} */
  const out = [];
  // Measure each join once in source seconds. Both neighbors get the
  // same overlap, even when the two takes have different sample rates.
  const seconds = (/** @type {number} */ q) => comp.lock ? q * 15 / comp.bpm : C.secs(comp.at + q) - C.secs(comp.at);
  const spans = parts.map((p,k) => {
    const lane = comp.lanes[p.lane], rate = lane ? T.rate(lane.media) : 0;
    const a = seconds(p.q), b = seconds(parts[k+1]?.q ?? comp.len);
    const available = lane ? (T.len(lane.media) - lane.from) / rate : 0;
    return { lane, rate, a, b, available };
  });
  /** @param {typeof spans[number] | undefined} left @param {typeof spans[number] | undefined} right */
  const join = (left,right) => !left || !right ? 0 :
    Math.max(0, Math.min(comp.fade / 2000, (left.b-left.a)/2, (Math.min(right.b,right.available)-right.a)/2, left.available-left.b));
  const joins = spans.map((right,k) => join(spans[k-1],right));
  spans.forEach(({lane,rate,a,b,available},k) => {
    if (!lane || available <= a) return;
    const before = joins[k] ?? 0, after = joins[k+1] ?? 0;
    const v0 = Math.max(0, Math.round((a-before)*rate)), v1 = Math.round(Math.min(available,b+after)*rate);
    const len = v1-v0;
    if (len < 2) return;
    const at = comp.lock ? comp.at + v0*comp.bpm/(15*rate) : C.step(C.secs(comp.at)+v0/rate);
    const fadeIn = k ? Math.round((a+before)*rate)-v0 : Math.round(rate*.002);
    const fadeOut = k+1<parts.length ? v1-Math.round((b-after)*rate) : Math.round(rate*.002);
    out.push(fades({media:lane.media, at, from:lane.from+v0, len, lock:comp.lock, bpm:comp.bpm,
      fadeIn, fadeOut, curve:1, comp:comp.id}, len, k ? 'fadeIn' : 'fadeOut'));
  });
  return out;
}
/** a WAV's sound at its own rate: { rate, data } interleaved stereo, or null: not one this reads @param {ArrayBuffer} buf */
function readWav(buf) {
  const w = wavSource(buf, buf.byteLength);
  return w && { rate:w.rate, data:w.decode(new DataView(buf),w.start,w.frames) };
}
function wavSource(buf,size) {
  if (buf.byteLength < 44) return null;
  const v = new DataView(buf), id = at => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
  if (id(0) !== 'RIFF' || id(8) !== 'WAVE') return null;
  let tag = 0, ch = 0, rate = 0, align = 0, bits = 0;
  for (let at = 12; at + 8 <= buf.byteLength;) {
    const kind = id(at), n = v.getUint32(at + 4, true), p = at + 8;
    if (kind === 'fmt ' && p + 16 <= buf.byteLength) { tag = v.getUint16(p, true); ch = v.getUint16(p + 2, true); rate = v.getUint32(p + 4, true); align = v.getUint16(p + 12, true); bits = v.getUint16(p + 14, true); if (tag === 0xFFFE && n >= 40 && p + 26 <= buf.byteLength) tag = v.getUint16(p + 24, true); }
    if (kind === 'data') {
      if (!ch || !align || rate < 1000 || rate > 384000 || !((tag === 1 && [8, 16, 24, 32].includes(bits)) || (tag === 3 && [32, 64].includes(bits))) || align !== ch * bits / 8) return null;
      const decode = (v,p,m) => {
        const data = new Float32Array(m*2);
        const get = tag === 3 ? bits === 32 ? q => v.getFloat32(q, true) : q => v.getFloat64(q, true) : bits === 8 ? q => (v.getUint8(q) - 128) / 128 : bits === 16 ? q => v.getInt16(q, true) / 32768 : bits === 24 ? q => (v.getInt8(q + 2) * 65536 + v.getUint16(q, true)) / 8388608 : q => v.getInt32(q, true) / 2147483648;
        for (let i = 0; i < m; ++i) { const q = p + i * align; data[i * 2] = get(q); data[i * 2 + 1] = ch > 1 ? get(q + bits / 8) : data[i * 2]; }
        return data;
      };
      return { rate, start:p, frames:Math.floor(Math.min(n,size-p)/align), align, decode };
    }
    at = p + n + (n & 1);
  }
  return null;
}
const api = { clock, geo, fades, split, trimStart, trimEnd, slip, move, speed, atSpeed, crossfade, addMark, moveMark, dropMark, withMarks, straighten, fit, compOf, choose, compClips, readWav, wavSource, tidy };
root.S88Clips = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
