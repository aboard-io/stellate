// THE HEADS of the Tape Table as they are drawn: what is wrong with one can be seen on it (src/stellate88/TapeHeads.h has
// what it does). A groove worn in the face, oxide caked where the tape runs on and off, a head out of true, filings on a
// magnetised one, a screw standing out, a crack, a wire off, two wires bridged, the earth wire hanging; and on a head that
// writes, the valve its bias comes from: dark with none, low, bright, flickering, or a magnet strapped on in its place.
//   S88TapeHeads.shapes()            {name: {v, i}} in the room's own layout (position, normal, uv), to be made meshes once
//   S88TapeHeads.solids(head, now, frame)  what to draw: [name, matrix, material, colour, glow]
//     head: {kind, set}, set as S88TapeHeads.GOOD has it. now: {light: the colour of its lamp, lamp: how loud it is, 0..1,
//     caked: microns on each side, off: how far a loose one is off the tape, 0..1, valve: its oscillator now, 0..1, secs}
//     frame: the matrix at the tape's middle height, x along the tape, y up, z towards it (the face is at 1.87)
//     `floor` in now: how far down the floor is (5.3)
//   S88TapeHeads.shine(head, now, frame)   the light of its valve, one of the room's spots (null: none)
//   S88TapeHeads.faults(set, kind)   what is wrong with it, in words
//   S88TapeHeads.PRESETS             the starting points, by name
// Materials are the room's: 1 steel, 3 enamel of any colour, 6 a lamp, 7 a red magnet, 8 plain light. A tilt is drawn eight
// times as large as it is, or it could not be seen. Pure: no canvas in here. Defines globalThis.S88TapeHeads.
(function (root) {
'use strict';
const TAU = Math.PI * 2, FACE = 1.87, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const GOOD = Object.freeze({ worn: 0, dirt: 0, cakes: 0, tilt: 0, magnet: 0, loose: 0, crack: 0, left: 1, right: 1, hum: 0, mains: 60, cross: 0, bias: 1, dc: 0, unsteady: 0, drive: 0 });
/** each setting: least, most, and what it is called */
const RANGES = Object.freeze({ worn: [0, 1], dirt: [0, 1], cakes: [0, 1], tilt: [-2, 2], magnet: [0, 1], loose: [0, 1], crack: [0, 1], left: [0, 1], right: [0, 1], hum: [0, 1], mains: [50, 60], cross: [0, 1], bias: [0, 2], dc: [0, 1], unsteady: [0, 1], drive: [0, 24] });
// (as tapeHeadPresets in TapeHeads.cpp: tests/tape-heads.test.mjs holds the two together)
const PRESETS = Object.freeze({
  PLAY: { GOOD: {}, WORN: { worn: 0.7 }, DIRTY: { dirt: 0.4, cakes: 0.5 }, CROOKED: { tilt: 0.6 }, MAGNETISED: { magnet: 0.7 }, LOOSE: { loose: 0.6 }, CRACKED: { crack: 0.6 }, 'ONE SIDE': { right: 0 }, HUMMING: { hum: 0.5 }, LEAKING: { cross: 0.6 }, 'OLD TIMER': { worn: 0.4, dirt: 0.15, cakes: 0.3, tilt: 0.25, loose: 0.2, hum: 0.2, right: 0.7 } },
  RECORD: { 'LINED UP': {}, 'UNDER-BIASED': { bias: 0.3 }, 'OVER-BIASED': { bias: 1.8 }, 'NO BIAS': { bias: 0, drive: 12 }, 'DC BIAS': { dc: 1 }, UNSTEADY: { unsteady: 0.8 }, 'TOO LOUD': { drive: 12 } },
  ERASE: { 'WIPES CLEAN': {}, WEAK: { bias: 0.35 }, MAGNET: { dc: 1 } },
});

// ---------------------------------------------------------------- shapes
const shape = () => ({ v: [], i: [] });
const push = (m, p, n, u = 0, w = 0) => { m.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, w); return m.v.length / 8 - 1; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const chance = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
/** an outline [x, z] stood up from y0 to y1. The outline goes round with its inside on the left; `soft` keeps its bends round */
function stand(line, y0, y1, soft = 0.5) {
  const m = shape(), n = line.length, out = k => { const a = line[(k + n) % n], b = line[(k + 1) % n]; return unit([b[1] - a[1], 0, -(b[0] - a[0])]); };
  for (let k = 0; k < n; ++k) {
    const a = line[k], b = line[(k + 1) % n], f = out(k), join = o => { const g = out(o); return f[0] * g[0] + f[2] * g[2] > soft ? unit([f[0] + g[0], 0, f[2] + g[2]]) : f; }, na = join(k - 1), nb = join(k + 1);
    const at = push(m, [a[0], y0, a[1]], na, 0.5, 0); push(m, [a[0], y1, a[1]], na, 0.5, 1); push(m, [b[0], y0, b[1]], nb, 0.5, 0); push(m, [b[0], y1, b[1]], nb, 0.5, 1); m.i.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  }
  for (const [y, s] of [[y1, 1], [y0, -1]]) { const mid = push(m, [line.reduce((q, p) => q + p[0] / n, 0), y, line.reduce((q, p) => q + p[1] / n, 0)], [0, s, 0], 0.5, 0.5), at = mid + 1; for (const p of line) push(m, [p[0], y, p[1]], [0, s, 0], 0.5, 0.5); for (let k = 0; k < n; ++k) m.i.push(mid, at + k, at + (k + 1) % n); }
  return m;
}
/** a turned thing: rings of [radius, height] */
function turned(rings, seg = 20) {
  const m = shape();
  for (let k = 0; k + 1 < rings.length; ++k) { const [r0, y0] = rings[k], [r1, y1] = rings[k + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, at = m.v.length / 8; for (let i = 0; i <= seg; ++i) { const a = i / seg * TAU, n = [Math.cos(a) * (y1 - y0) / l, -(r1 - r0) / l, Math.sin(a) * (y1 - y0) / l]; push(m, [Math.cos(a) * r0, y0, Math.sin(a) * r0], n, 0.5, y0); push(m, [Math.cos(a) * r1, y1, Math.sin(a) * r1], n, 0.5, y1); } for (let i = 0; i < seg; ++i) { const b = at + i * 2; m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
  return m;
}
function wire(pts, r, seg = 7) {
  const m = shape(), fine = []; for (let k = 0; k + 1 < pts.length; ++k) for (let j = 0; j < 6; ++j) { const t = j / 6, p = [pts[Math.max(0, k - 1)], pts[k], pts[k + 1], pts[Math.min(pts.length - 1, k + 2)]]; fine.push([0, 1, 2].map(c => p[1][c] + 0.5 * t * (p[2][c] - p[0][c] + t * (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c] + t * (3 * (p[1][c] - p[2][c]) + p[3][c] - p[0][c]))))); } fine.push(pts[pts.length - 1]);
  const n = fine.length; fine.forEach((q, k) => { const t = unit(sub(fine[Math.min(n - 1, k + 1)], fine[Math.max(0, k - 1)])), a = unit(cross(t, Math.abs(t[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0])), b = cross(t, a); for (let i = 0; i <= seg; ++i) { const w = i / seg * TAU, d = [0, 1, 2].map(j => a[j] * Math.cos(w) + b[j] * Math.sin(w)); push(m, q.map((v, j) => v + d[j] * r), d, 0.5, k / n); } });
  for (let k = 0; k + 1 < n; ++k) for (let i = 0; i < seg; ++i) { const b = k * (seg + 1) + i; m.i.push(b, b + 1, b + seg + 1, b + seg + 1, b + 1, b + seg + 2); }
  return m;
}
/** a lump: a ball pushed about */
function lump(seed) {
  const m = shape(), A = 14, B = 9, r = chance(seed), k = Array.from({ length: 5 }, () => [r() * 3 + 1, r() * TAU, r() * 3 + 1, r() * TAU, r()]), rad = (a, b) => 1 + k.reduce((s, q) => s + 0.13 * q[4] * Math.sin(Math.round(q[0]) * a + q[1]) * Math.sin(q[2] * b + q[3]), 0), at = (i, j) => { const a = i / A * TAU, b = (j / B - 0.5) * Math.PI, q = rad(a, b); return [Math.cos(a) * Math.cos(b) * q, Math.sin(b) * q, Math.sin(a) * Math.cos(b) * q]; };
  for (let j = 0; j <= B; ++j) for (let i = 0; i <= A; ++i) push(m, at(i, j), unit(at(i, j)), 0.5, j / B);
  for (let j = 0; j < B; ++j) for (let i = 0; i < A; ++i) { const b = j * (A + 1) + i; m.i.push(b, b + A + 1, b + 1, b + 1, b + A + 1, b + A + 2); }
  return m;
}
const add = (m, o) => { const at = m.v.length / 8; m.v.push(...o.v); m.i.push(...o.i.map(i => i + at)); return m; };
/** a jagged line drawn on what it lies on: `pts` [x, y, z], `n` the way it faces, thickest in the middle */
function jag(m, pts, n, wide) { const N = pts.length; const at = m.v.length / 8; pts.forEach((p, k) => { const t = unit(sub(pts[Math.min(N - 1, k + 1)], pts[Math.max(0, k - 1)])), s = cross(n, t), w = wide * (0.35 + Math.sin(Math.PI * k / (N - 1))) * (k & 1 ? 1 : 0.6); for (const e of [-1, 1]) push(m, p.map((v, j) => v + s[j] * w * e), n, 0.5, k / N); }); for (let k = 0; k + 1 < N; ++k) { const b = at + k * 2; m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } return m; }

const rounded = (w, z0, z1, r) => { const p = [], arc = (x, z, a) => { for (let i = 0; i <= 5; ++i) { const q = a + i / 5 * TAU / 4; p.push([x + Math.cos(q) * r, z + Math.sin(q) * r]); } }; arc(w / 2 - r, z1 - r, 0); arc(-w / 2 + r, z1 - r, TAU / 4); arc(-w / 2 + r, z0 + r, TAU / 2); arc(w / 2 - r, z0 + r, TAU * 3 / 4); return p.reverse(); };
// the nose seen from above: a face as round as a real one, from the can out to the tape (its tip at nought)
const nose = (w, back) => { const p = []; for (let i = 0; i <= 20; ++i) { const x = (i / 20 * 2 - 1) * w / 2; p.push([x, -0.55 * Math.pow(Math.abs(x / (w / 2)), 2.4)]); } p.push([w / 2, back], [-w / 2, back]); return p; };
let made = null;
function shapes() {
  if (made) return made;
  const r = chance(88), S = {};
  S.can = stand(rounded(3.5, -2.3, 0.75, 0.55), -3.3, 3.3); S.lid = stand(rounded(3.62, -2.36, 0.81, 0.6), -0.09, 0.09);
  S.nose = stand(nose(1.9, -1.5), -0.5, 0.5); S.core = stand([[-0.26, -0.02], [-0.03, 0.012], [-0.03, -0.2], [-0.26, -0.2]].reverse(), -0.5, 0.5); S.gap = stand([[-0.03, 0.016], [0.03, 0.016], [0.03, -0.1], [-0.03, -0.1]].reverse(), -0.5, 0.5);
  S.plate = stand(rounded(4.6, -2.7, 1.0, 0.3), -0.14, 0.14); S.foot = turned([[1.7, 0], [1.7, 0.45], [1.45, 0.65], [0.5, 0.7], [0.42, 0.8], [0.42, 2]], 40);
  S.lamp = turned([[0.5, 0], [0.5, 0.16], [0.36, 0.38], [0.001, 0.46]], 24);
  S.screw = turned([[0.001, -1.3], [0.12, -1.25], [0.12, 0], [0.3, 0], [0.3, 0.2], [0.25, 0.25], [0.001, 0.25]]); S.slot = stand([[-0.24, -0.035], [0.24, -0.035], [0.24, 0.035], [-0.24, 0.035]].reverse(), 0, 0.012);
  S.pin = turned([[0.1, 0], [0.1, 0.35], [0.001, 0.35]], 10); S.lump0 = lump(3); S.lump1 = lump(17); S.lump2 = lump(41);
  // filings stand along the edges of the face
  const f = shape(); for (let k = 0; k < 150; ++k) { const e = r(), side = r() < 0.5 ? -1 : 1, top = k < 80, o = top ? [(r() - 0.5) * 1.6, 0, -0.15 - r() * 0.9] : [side * (0.6 + r() * 0.3), -r() * 5.4, -0.25 - r() * 0.4], d = unit(top ? [(r() - 0.5) * 1.1 + o[0] * 0.6, 1, (r() - 0.35) * 0.9] : [side, (r() - 0.5) * 0.8, 0.5 * r()]), l = 0.2 + e * e * 0.55, a = unit(cross(d, [0.3, 0.2, 0.9])), b = cross(d, a), at = f.v.length / 8; for (let i = 0; i < 4; ++i) { const w = i / 4 * TAU, n = [0, 1, 2].map(j => a[j] * Math.cos(w) + b[j] * Math.sin(w)); push(f, o.map((v, j) => v + n[j] * 0.034), n, 0.5, 0); push(f, o.map((v, j) => v + d[j] * l + n[j] * 0.006), n, 0.5, 1); } for (let i = 0; i < 4; ++i) { const p = at + i * 2, q = at + (i + 1) % 4 * 2; f.i.push(p, p + 1, q, q, p + 1, q + 1); } }
  S.filings = f;
  // the crack: over the lid from the back to the nose, and down the can's two sides
  const c = shape(), zig = (n, from, to, amp, ax) => Array.from({ length: n }, (_, k) => { const p = from.map((v, j) => v + (to[j] - v) * k / (n - 1)); p[ax] += k && k < n - 1 ? (r() - 0.5) * amp + (k & 1 ? amp : -amp) * 0.35 : 0; return p; });
  jag(c, zig(13, [-0.9, 3.405, -2.3], [0.35, 3.405, 0.78], 0.42, 0), [0, 1, 0], 0.055); jag(c, zig(5, [0.05, 3.406, -0.9], [1.65, 3.406, -1.3], 0.3, 2), [0, 1, 0], 0.035); jag(c, zig(13, [1.765, 3.3, -1.25], [1.765, -1.4, -0.5], 0.5, 2), [1, 0, 0], 0.05); jag(c, zig(9, [-0.9, 3.3, -2.315], [-0.3, 0.4, -2.315], 0.5, 0), [0, 0, -1], 0.05); jag(c, zig(7, [-1.765, 2.6, -0.4], [-1.765, 0.2, -1.1], 0.4, 2), [-1, 0, 0], 0.04);
  S.crack = c;
  S.split = jag(shape(), zig(15, [-0.5, 3.13, 0], [0.45, -1.2, 0], 0.4, 0).map(([x, y]) => [x, y, -0.55 * Math.pow(Math.abs(x / 0.95), 2.4) + 0.022]), [0, 0, 1], 0.05); // (and down its face)
  // wires from the pins at its back: to the floor, broken off, and the earth wire that has come away
  const down = (x, y, lean) => [[x, y, -2.45], [x, y - 0.05, -2.9], [x * 0.9 + lean, y - 0.7, -3.5], [x * 0.6 + lean, -2.6, -3.75], [x * 0.35 + lean, -4.7, -3.6], [lean * 1.4, -5.22, -4.2], [lean * 2.4, -5.22, -5.4]];
  S.wire0 = wire(down(-0.55, 1.4, -0.15), 0.085); S.wire1 = wire(down(0.55, 1.4, 0.15), 0.085); S.earth = wire(down(0, 0.1, 0.02), 0.075);
  S.stub = wire([[0, 0, 0], [0, -0.03, -0.35], [0.12, -0.3, -0.62], [0.3, -0.42, -0.7]], 0.085); S.fray = [[0.2, 0.1], [-0.1, 0.2], [0.05, -0.2], [0.25, -0.05]].reduce((m, [a, b]) => add(m, wire([[0.3, -0.42, -0.7], [0.36 + a * 0.4, -0.47 + b * 0.3, -0.76], [0.42 + a, -0.5 + b, -0.84]], 0.018, 4)), shape());
  S.dangle = wire([[1.3, -1.8, -2.45], [1.45, -1.75, -2.95], [2.0, -2.0, -3.35], [2.5, -3.0, -3.2], [2.75, -3.9, -2.8], [2.6, -4.3, -2.3], [2.95, -4.05, -1.95]], 0.075); S.bare = wire([[2.95, -4.05, -1.95], [3.15, -3.8, -1.8], [3.2, -3.5, -1.85]], 0.04, 6);
  S.valve = turned([[0.34, 0], [0.34, 0.16], [0.31, 0.2], [0.36, 0.5], [0.36, 0.95], [0.27, 1.17], [0.1, 1.28], [0.001, 1.34]], 24);
  { const arc = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [Math.cos(a) * 0.7, 0.1, -Math.sin(a) * 0.7]; }), m = wire([[0.7, 0.1, 0.9], [0.7, 0.1, 0.45], ...arc, [-0.7, 0.1, 0.45], [-0.7, 0.1, 0.9]], 0.24, 12), n = m.v.length / 8; for (let k = 0; k < n; ++k) m.v[k * 8 + 6] = m.v[k * 8 + 7]; S.horseshoe = m; } // (the room's magnet is red by how far along it is)
  return (made = S);
}

// ---------------------------------------------------------------- what is drawn
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; ++c) for (let r = 0; r < 4; ++r) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const put = (x, y, z, sx = 1, sy = sx, sz = sx) => new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1]);
const roll = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }; // (about the way it faces)
const nod = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const spin = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]); };
const BRASS = [0.62, 0.44, 0.17], COPPER = [0.72, 0.30, 0.13], RUST = [[0.20, 0.075, 0.026], [0.27, 0.11, 0.04], [0.15, 0.055, 0.02]], INK = [0.004, 0.003, 0.003];
const LUMPS = (() => { const r = chance(5); return Array.from({ length: 26 }, (_, k) => ({ side: k & 1 ? 1 : -1, y: (k + 0.5) / 26 * 5.4 - 2.7 + (r() - 0.5) * 0.3, x: 0.42 + r() * 0.4, s: 0.45 + r() * 0.75, w: k % 3, t: r() })); })();
/** how bright an oscillator's valve is: `secs` makes an unsteady one flicker when the engine does not say */
const valveOf = (s, now) => (now.valve ?? 1 - s.unsteady * clamp(0.5 + 0.5 * Math.sin(now.secs * 2.3) * Math.sin(now.secs * 1.7 + 1) + 0.35 * Math.sin(now.secs * 9.1), 0, 1));
function solids(head, now, frame) {
  const s = { ...GOOD, ...(head.set || {}) }, on = head.kind !== 'OFF', writes = head.kind === 'RECORD' || head.kind === 'ERASE', q = { light: [1, 0.66, 0.28], lamp: 0, caked: [0, 0], off: 0, secs: 0, floor: 5.3, ...now }, out = [], dim = on ? 1 : 0.55;
  const deep = 0.72 * s.worn, off = s.loose > 0 ? clamp(q.off, 0, 1) : 0, wag = s.loose * (0.05 + 0.05 * off * Math.sin(q.secs * 41)), lean = clamp(s.tilt, -2, 2) * 8 * Math.PI / 180 + wag * 0.6;
  // (worn, it comes forward by the depth of its groove, so the tape lies in it)
  const b = mul(frame, mul(put(0, 0, deep - off * 0.35), roll(lean))), at = (n, m, mat, col, glow = 0) => out.push([n, mul(b, m), mat, col, glow]), grey = v => [v * dim, v * dim, v * 1.1 * dim];
  at('can', put(0, 0, 0), 3, grey(0.062)); at('lid', put(0, 3.31, 0), 1, [1, 1, 1]);
  // the face: whole, or with the tape's own width worn out of it
  if (deep > 0.004) { at('nose', put(0, 0, FACE - deep, 1, 5.46, 1), 1, [1, 1, 1]); at('nose', put(0, 2.94, FACE, 1, 0.42, 1), 1, [1, 1, 1]); at('nose', put(0, -2.94, FACE, 1, 0.42, 1), 1, [1, 1, 1]); }
  else at('nose', put(0, 0, FACE, 1, 6.3, 1), 1, [1, 1, 1]);
  for (const [y, strong] of [[1.4, s.left], [-1.4, s.right]]) { // its two sides: the left is the upper
    const c = BRASS.map(v => v * (0.25 + 0.75 * strong) * dim); at('core', put(0, y, FACE - deep, 1, 2.1, 1), 3, c); at('core', put(0, y, FACE - deep, -1, 2.1, 1), 3, c);
    at('gap', put(0, y, FACE - deep, 1 + 2.2 * s.worn, 2.1, 1), 8, q.light, on ? (0.35 + q.lamp * 1.5) * (0.06 + 0.94 * strong) : 0.02);
  }
  // it stands on a plate by two screws; one of them can come out
  out.push(['plate', mul(frame, put(0, -3.55, deep)), 1, [1, 1, 1], 0], ['foot', mul(frame, put(0, -q.floor, -0.9)), 1, [1, 1, 1], 0]);
  for (const e of [-1, 1]) { const up = e > 0 ? s.loose : 0, m = mul(b, mul(put(e * 1.28, 3.4 + up * 0.85, -1.75), mul(nod(up * (0.28 + 0.08 * off * Math.sin(q.secs * 53))), spin(e * 0.7 + up * 9 + s.tilt * 3)))); out.push(['screw', m, 3, BRASS.map(v => v * dim), 0], ['slot', mul(m, put(0, 0.25, 0)), 8, INK, 1]); }
  // oxide where the tape comes on and goes off, more on the side it runs to; crumbs on the lid's edge
  const cake = [0, 1].map(c => clamp(s.dirt * (c ? 0.85 : 1) + (q.caked[c] || 0) / 24, 0, 1.4));
  for (const l of LUMPS) { const c = cake[l.y > 0 ? 0 : 1], g = clamp(c * 1.5 - l.t * 0.55, 0, 1.3) * l.s; if (g > 0.03) at('lump' + l.w, put(l.side * l.x, l.y, FACE - deep - 0.13 - l.x * 0.32, 0.20 + 0.22 * g, 0.12 + 0.3 * g, 0.06 + 0.24 * g), 3, RUST[l.w]); }
  const all = Math.max(...cake); for (let k = 0; k < 7; ++k) { const g = clamp(all * 1.4 - k * 0.14, 0, 1); if (g > 0.05) { const l = LUMPS[k * 3]; at('lump' + k % 3, put(l.side * (0.2 + l.x * 0.5), 3.17, FACE - 0.35 - l.t * 0.7, 0.13 * g + 0.05, 0.09 * g + 0.02, 0.13 * g + 0.04), 3, RUST[k % 3]); } }
  if (s.magnet > 0.01) at('filings', put(0, 3.14, FACE - deep, 0.75 + 0.25 * s.magnet, 0.35 + 0.95 * s.magnet, 0.75 + 0.25 * s.magnet), 3, [0.16, 0.16, 0.18]);
  if (s.crack > 0.01) { at('crack', put(0, 0, 0), 8, INK, 1); at('split', put(0, 0, FACE - deep), 8, INK, 1); }
  // its wires: a side that has gone is broken off, two that leak are bridged, and a bad earth hangs in the air
  [[s.left, [0.55, 0.53, 0.48], -0.55], [s.right, [0.42, 0.045, 0.03], 0.55]].forEach(([strong, col, x], k) => { const c = col.map(v => v * dim); at('pin', mul(put(x, 1.4, -2.3), nod(-Math.PI / 2)), 1, [1, 1, 1]); if (strong > 0.02) at('wire' + k, put(0, 0, 0), 3, c); else { at('stub', put(x, 1.4, -2.45, k ? 1 : -1, 1, 1), 3, c); at('fray', put(x, 1.4, -2.45, k ? 1 : -1, 1, 1), 3, COPPER); } });
  if (s.cross > 0.01) at('lump1', put(0, 1.36, -2.62, 0.62, 0.10 + 0.16 * s.cross, 0.10 + 0.1 * s.cross), 1, [1, 1, 1]);
  if (s.hum > 0.01) { at('pin', mul(put(0, 0.1, -2.3), nod(-Math.PI / 2)), 1, [1, 1, 1]); at('dangle', put(0, 0, 0), 3, [0.05, 0.26, 0.09]); at('bare', put(0, 0, 0), 3, COPPER); } else { at('pin', mul(put(0, 0.1, -2.3), nod(-Math.PI / 2)), 1, [1, 1, 1]); at('earth', put(0, 0, 0), 3, [0.05 * dim, 0.26 * dim, 0.09 * dim]); }
  // the bias: a valve on the lid of a head that writes; a constant field is a magnet strapped there
  if (writes && s.dc < 0.999) { const v = clamp(s.bias * (1 - s.dc), 0, 2) * valveOf(s, q), hot = clamp(v - 1, 0, 1); const w = Math.min(1, v); at('valve', put(0, 3.4, -0.95, 1.35, 0.3, 1.35), 3, [0.02, 0.02, 0.022]); at('valve', put(0, 3.4, -0.95, 1.35), 6, [0.22 + 0.78 * w, 0.20 + 0.13 * w + 0.45 * hot, 0.19 - 0.13 * w + 0.7 * hot], 0.02 + 1.3 * w * w + 5 * hot); }
  if (writes && s.dc > 0.01) at('horseshoe', put(0, 3.62, -0.6, 0.55 + 0.45 * s.dc), 7, [1, 1, 1]);
  at('lamp', put(0, 3.4, 0.2), 6, q.light, on ? 0.5 + q.lamp * 5 : 0.12);
  return out;
}
/** the light of a writing head's valve, as the room's spots are: [x, y, z, how wide, r, g, b, how strong]; null with none */
function shine(head, now, frame) {
  const s = { ...GOOD, ...(head.set || {}) }; if (head.kind !== 'RECORD' && head.kind !== 'ERASE') return null;
  const v = clamp(s.bias * (1 - s.dc), 0, 2) * valveOf(s, { secs: 0, ...now }), hot = clamp(v - 1, 0, 1), a = clamp(s.tilt, -2, 2) * 8 * Math.PI / 180, m = mul(frame, mul(roll(a), put(0, 4.3, -0.95))); if (v < 0.02) return null;
  return [m[12], m[13], m[14], 1.3 + 0.8 * hot, 1, 0.4 + 0.4 * hot, 0.08 + 0.7 * hot, 0.9 * Math.min(1, v) ** 2 + 0.6 * hot];
}
/** what is wrong with it, in words, most telling first */
const faults = (set, kind = 'PLAY') => { const s = { ...GOOD, ...set }, o = []; const say = (v, t) => { if (v) o.push(t); }; say(!s.left && !s.right, 'both sides dead'); say(!s.left !== !s.right, s.left ? 'right side dead' : 'left side dead'); say((s.left && s.left < 0.95) || (s.right && s.right < 0.95), 'a weak side'); say(s.crack, 'cracked'); say(s.loose, 'loose'); say(s.tilt, 'crooked'); say(s.dirt, 'dirty'); say(s.worn, 'worn'); say(s.magnet, 'magnetised'); if (kind === 'PLAY') { say(s.hum, 'humming'); say(s.cross, 'leaking'); } else { say(s.dc, kind === 'ERASE' ? 'a magnet' : 'constant bias'); say(!s.bias, 'no bias'); say(s.bias && s.bias < 0.95, 'under-biased'); say(s.bias > 1.05, 'over-biased'); say(s.unsteady, 'unsteady'); say(s.drive, 'driven'); } return o; };

root.S88TapeHeads = { GOOD, RANGES, PRESETS, shapes, solids, shine, faults };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88TapeHeads;
})(typeof globalThis !== 'undefined' ? globalThis : this);
