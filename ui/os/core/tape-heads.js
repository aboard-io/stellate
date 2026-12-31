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
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const TAU = Math.PI * 2, FACE = 1.87;
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** @type {Readonly<TapeHeadSet>} */
const GOOD = Object.freeze({ worn: 0, dirt: 0, cakes: 0, tilt: 0, magnet: 0, loose: 0, crack: 0, left: 1, right: 1, hum: 0, mains: 60, cross: 0, bias: 1, dc: 0, unsteady: 0, drive: 0 });
/** each setting: least, most, and what it is called @type {Readonly<Record<keyof TapeHeadSet, readonly [number, number]>>} */
const RANGES = Object.freeze({ worn: [0, 1], dirt: [0, 1], cakes: [0, 1], tilt: [-2, 2], magnet: [0, 1], loose: [0, 1], crack: [0, 1], left: [0, 1], right: [0, 1], hum: [0, 1], mains: [50, 60], cross: [0, 1], bias: [0, 2], dc: [0, 1], unsteady: [0, 1], drive: [0, 24] });
// (as tapeHeadPresets in TapeHeads.cpp: tests/tape-heads.test.mjs holds the two together)
/** @type {Record<string, Record<string, Record<string, number>>>} */
const PRESETS = Object.freeze({
  PLAY: { GOOD: {}, WORN: { worn: 0.7 }, DIRTY: { dirt: 0.4, cakes: 0.5 }, CROOKED: { tilt: 0.6 }, MAGNETISED: { magnet: 0.7 }, LOOSE: { loose: 0.6 }, CRACKED: { crack: 0.6 }, 'ONE SIDE': { right: 0 }, HUMMING: { hum: 0.5 }, LEAKING: { cross: 0.6 }, 'OLD TIMER': { worn: 0.4, dirt: 0.15, cakes: 0.3, tilt: 0.25, loose: 0.2, hum: 0.2, right: 0.7 } },
  RECORD: { 'LINED UP': {}, 'UNDER-BIASED': { bias: 0.3 }, 'OVER-BIASED': { bias: 1.8 }, 'NO BIAS': { bias: 0, drive: 12 }, 'DC BIAS': { dc: 1 }, UNSTEADY: { unsteady: 0.8 }, 'TOO LOUD': { drive: 12 } },
  ERASE: { 'WIPES CLEAN': {}, WEAK: { bias: 0.35 }, MAGNET: { dc: 1 } },
});

// ---------------------------------------------------------------- shapes
/** @typedef {[number, number]} V2 */
/** @typedef {[number, number, number]} V3 */
/** @returns {RoomMeshData} */
const shape = () => ({ v: [], i: [] });
const push = (/** @type {RoomMeshData} */ m, /** @type {V3} */ p, /** @type {V3} */ n, u = 0, w = 0) => { m.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, w); return m.v.length / 8 - 1; };
/** @param {V3} a @param {V3} b @returns {V3} */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** @param {V3} a @param {V3} b @returns {V3} */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** @param {V3} a @returns {V3} */
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const chance = (/** @type {number} */ seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
/** an outline [x, z] stood up from y0 to y1. The outline goes round with its inside on the left; `soft` keeps its bends round @param {V2[]} line @param {number} y0 @param {number} y1 @param {number} [soft] */
function stand(line, y0, y1, soft = 0.5) {
  const m = shape(), n = line.length;
  /** @type {V2} */
  const Z = [0, 0];
  const pt = (/** @type {number} */ k) => line[(k + n) % n] ?? Z;
  const out = (/** @type {number} */ k) => { const a = pt(k), b = pt(k + 1); return unit([b[1] - a[1], 0, -(b[0] - a[0])]); };
  for (let k = 0; k < n; ++k) {
    const a = pt(k), b = pt(k + 1), f = out(k);
    const join = (/** @type {number} */ o) => { const g = out(o); return f[0] * g[0] + f[2] * g[2] > soft ? unit([f[0] + g[0], 0, f[2] + g[2]]) : f; };
    const na = join(k - 1), nb = join(k + 1);
    const at = push(m, [a[0], y0, a[1]], na, 0.5, 0);
    push(m, [a[0], y1, a[1]], na, 0.5, 1); push(m, [b[0], y0, b[1]], nb, 0.5, 0); push(m, [b[0], y1, b[1]], nb, 0.5, 1);
    m.i.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
  }
  /** @type {V2[]} */
  const caps = [[y1, 1], [y0, -1]];
  for (const [y, s] of caps) {
    const mid = push(m, [line.reduce((q, p) => q + p[0] / n, 0), y, line.reduce((q, p) => q + p[1] / n, 0)], [0, s, 0], 0.5, 0.5), at = mid + 1;
    for (const p of line) push(m, [p[0], y, p[1]], [0, s, 0], 0.5, 0.5);
    for (let k = 0; k < n; ++k) m.i.push(mid, at + k, at + (k + 1) % n);
  }
  return m;
}
/** a turned thing: rings of [radius, height] @param {V2[]} rings @param {number} [seg] */
function turned(rings, seg = 20) {
  const m = shape();
  for (let k = 0; k + 1 < rings.length; ++k) {
    const r0p = rings[k], r1p = rings[k + 1];
    if (!r0p || !r1p) continue;
    const [r0, y0] = r0p, [r1, y1] = r1p, l = Math.hypot(r1 - r0, y1 - y0) || 1, at = m.v.length / 8;
    for (let i = 0; i <= seg; ++i) {
      const a = i / seg * TAU;
      /** @type {V3} */
      const n = [Math.cos(a) * (y1 - y0) / l, -(r1 - r0) / l, Math.sin(a) * (y1 - y0) / l];
      push(m, [Math.cos(a) * r0, y0, Math.sin(a) * r0], n, 0.5, y0);
      push(m, [Math.cos(a) * r1, y1, Math.sin(a) * r1], n, 0.5, y1);
    }
    for (let i = 0; i < seg; ++i) { const b = at + i * 2; m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  }
  return m;
}
/** @param {V3[]} pts @param {number} r @param {number} [seg] */
function wire(pts, r, seg = 7) {
  const m = shape();
  if (!pts.length) return m;
  /** @type {V3} */
  const Z = [0, 0, 0];
  /** @type {V3[]} */
  const fine = [];
  for (let k = 0; k + 1 < pts.length; ++k) {
    const p0 = pts[Math.max(0, k - 1)] ?? Z, p1 = pts[k] ?? Z, p2 = pts[k + 1] ?? Z, p3 = pts[Math.min(pts.length - 1, k + 2)] ?? Z;
    for (let j = 0; j < 6; ++j) {
      const t = j / 6;
      const cr = (/** @type {0 | 1 | 2} */ c) => p1[c] + 0.5 * t * (p2[c] - p0[c] + t * (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c] + t * (3 * (p1[c] - p2[c]) + p3[c] - p0[c])));
      fine.push([cr(0), cr(1), cr(2)]);
    }
  }
  const last = pts[pts.length - 1];
  if (last) fine.push(last);
  const n = fine.length;
  fine.forEach((q, k) => {
    const t = unit(sub(fine[Math.min(n - 1, k + 1)] ?? q, fine[Math.max(0, k - 1)] ?? q));
    const a = unit(cross(t, Math.abs(t[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0])), b = cross(t, a);
    for (let i = 0; i <= seg; ++i) {
      const w = i / seg * TAU, cw = Math.cos(w), sw = Math.sin(w);
      /** @type {V3} */
      const d = [a[0] * cw + b[0] * sw, a[1] * cw + b[1] * sw, a[2] * cw + b[2] * sw];
      push(m, [q[0] + d[0] * r, q[1] + d[1] * r, q[2] + d[2] * r], d, 0.5, k / n);
    }
  });
  for (let k = 0; k + 1 < n; ++k) for (let i = 0; i < seg; ++i) { const b = k * (seg + 1) + i; m.i.push(b, b + 1, b + seg + 1, b + seg + 1, b + 1, b + seg + 2); }
  return m;
}
/** a lump: a ball pushed about @param {number} seed */
function lump(seed) {
  const m = shape(), A = 14, B = 9, r = chance(seed);
  /** @type {[number, number, number, number, number][]} */
  const k = Array.from({ length: 5 }, () => [r() * 3 + 1, r() * TAU, r() * 3 + 1, r() * TAU, r()]);
  const rad = (/** @type {number} */ a, /** @type {number} */ b) => 1 + k.reduce((s, q) => s + 0.13 * q[4] * Math.sin(Math.round(q[0]) * a + q[1]) * Math.sin(q[2] * b + q[3]), 0);
  /** @param {number} i @param {number} j @returns {V3} */
  const at = (i, j) => { const a = i / A * TAU, b = (j / B - 0.5) * Math.PI, q = rad(a, b); return [Math.cos(a) * Math.cos(b) * q, Math.sin(b) * q, Math.sin(a) * Math.cos(b) * q]; };
  for (let j = 0; j <= B; ++j) for (let i = 0; i <= A; ++i) push(m, at(i, j), unit(at(i, j)), 0.5, j / B);
  for (let j = 0; j < B; ++j) for (let i = 0; i < A; ++i) { const b = j * (A + 1) + i; m.i.push(b, b + A + 1, b + 1, b + 1, b + A + 1, b + A + 2); }
  return m;
}
const add = (/** @type {RoomMeshData} */ m, /** @type {RoomMeshData} */ o) => { const at = m.v.length / 8; m.v.push(...o.v); m.i.push(...o.i.map(i => i + at)); return m; };
/** a jagged line drawn on what it lies on: `pts` [x, y, z], `n` the way it faces, thickest in the middle @param {RoomMeshData} m @param {V3[]} pts @param {V3} n @param {number} wide */
function jag(m, pts, n, wide) {
  const N = pts.length;
  if (N < 2) return m;
  const at = m.v.length / 8;
  pts.forEach((p, k) => {
    const t = unit(sub(pts[Math.min(N - 1, k + 1)] ?? p, pts[Math.max(0, k - 1)] ?? p)), s = cross(n, t);
    const w = wide * (0.35 + Math.sin(Math.PI * k / (N - 1))) * (k & 1 ? 1 : 0.6);
    for (const e of [-1, 1]) push(m, [p[0] + s[0] * w * e, p[1] + s[1] * w * e, p[2] + s[2] * w * e], n, 0.5, k / N);
  });
  for (let k = 0; k + 1 < N; ++k) { const b = at + k * 2; m.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  return m;
}

/** @param {number} w @param {number} z0 @param {number} z1 @param {number} r @returns {V2[]} */
const rounded = (w, z0, z1, r) => {
  /** @type {V2[]} */
  const p = [];
  const arc = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ a) => { for (let i = 0; i <= 5; ++i) { const q = a + i / 5 * TAU / 4; p.push([x + Math.cos(q) * r, z + Math.sin(q) * r]); } };
  arc(w / 2 - r, z1 - r, 0); arc(-w / 2 + r, z1 - r, TAU / 4); arc(-w / 2 + r, z0 + r, TAU / 2); arc(w / 2 - r, z0 + r, TAU * 3 / 4);
  return p.reverse();
};
// the nose seen from above: a face as round as a real one, from the can out to the tape (its tip at nought)
/** @param {number} w @param {number} back @returns {V2[]} */
const nose = (w, back) => {
  /** @type {V2[]} */
  const p = [];
  for (let i = 0; i <= 20; ++i) { const x = (i / 20 * 2 - 1) * w / 2; p.push([x, -0.55 * Math.pow(Math.abs(x / (w / 2)), 2.4)]); }
  p.push([w / 2, back], [-w / 2, back]);
  return p;
};
/** @type {Record<string, RoomMeshData> | null} */
let made = null;
function shapes() {
  if (made) return made;
  const r = chance(88);
  /** @type {Record<string, RoomMeshData>} */
  const S = {};
  S.can = stand(rounded(3.5, -2.3, 0.75, 0.55), -3.3, 3.3); S.lid = stand(rounded(3.62, -2.36, 0.81, 0.6), -0.09, 0.09);
  S.nose = stand(nose(1.9, -1.5), -0.5, 0.5);
  /** @type {V2[]} */
  const coreOutline = [[-0.26, -0.02], [-0.03, 0.012], [-0.03, -0.2], [-0.26, -0.2]];
  /** @type {V2[]} */
  const gapOutline = [[-0.03, 0.016], [0.03, 0.016], [0.03, -0.1], [-0.03, -0.1]];
  /** @type {V2[]} */
  const slotOutline = [[-0.24, -0.035], [0.24, -0.035], [0.24, 0.035], [-0.24, 0.035]];
  S.core = stand(coreOutline.reverse(), -0.5, 0.5); S.gap = stand(gapOutline.reverse(), -0.5, 0.5);
  S.plate = stand(rounded(4.6, -2.7, 1.0, 0.3), -0.14, 0.14); S.foot = turned([[1.7, 0], [1.7, 0.45], [1.45, 0.65], [0.5, 0.7], [0.42, 0.8], [0.42, 2]], 40);
  S.lamp = turned([[0.5, 0], [0.5, 0.16], [0.36, 0.38], [0.001, 0.46]], 24);
  S.screw = turned([[0.001, -1.3], [0.12, -1.25], [0.12, 0], [0.3, 0], [0.3, 0.2], [0.25, 0.25], [0.001, 0.25]]); S.slot = stand(slotOutline.reverse(), 0, 0.012);
  S.pin = turned([[0.1, 0], [0.1, 0.35], [0.001, 0.35]], 10); S.lump0 = lump(3); S.lump1 = lump(17); S.lump2 = lump(41);
  // filings stand along the edges of the face
  const f = shape();
  for (let k = 0; k < 150; ++k) {
    const e = r(), side = r() < 0.5 ? -1 : 1, top = k < 80;
    /** @type {V3} */
    const o = top ? [(r() - 0.5) * 1.6, 0, -0.15 - r() * 0.9] : [side * (0.6 + r() * 0.3), -r() * 5.4, -0.25 - r() * 0.4];
    const d = unit(top ? [(r() - 0.5) * 1.1 + o[0] * 0.6, 1, (r() - 0.35) * 0.9] : [side, (r() - 0.5) * 0.8, 0.5 * r()]);
    const l = 0.2 + e * e * 0.55, a = unit(cross(d, [0.3, 0.2, 0.9])), b = cross(d, a), at = f.v.length / 8;
    for (let i = 0; i < 4; ++i) {
      const w = i / 4 * TAU, cw = Math.cos(w), sw = Math.sin(w);
      /** @type {V3} */
      const n = [a[0] * cw + b[0] * sw, a[1] * cw + b[1] * sw, a[2] * cw + b[2] * sw];
      push(f, [o[0] + n[0] * 0.034, o[1] + n[1] * 0.034, o[2] + n[2] * 0.034], n, 0.5, 0);
      push(f, [o[0] + d[0] * l + n[0] * 0.006, o[1] + d[1] * l + n[1] * 0.006, o[2] + d[2] * l + n[2] * 0.006], n, 0.5, 1);
    }
    for (let i = 0; i < 4; ++i) { const p = at + i * 2, q = at + (i + 1) % 4 * 2; f.i.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  S.filings = f;
  // the crack: over the lid from the back to the nose, and down the can's two sides
  const c = shape();
  /** @param {number} n @param {V3} from @param {V3} to @param {number} amp @param {0 | 1 | 2} ax @returns {V3[]} */
  const zig = (n, from, to, amp, ax) => Array.from({ length: n }, (_, k) => {
    /** @type {V3} */
    const p = [from[0] + (to[0] - from[0]) * k / (n - 1), from[1] + (to[1] - from[1]) * k / (n - 1), from[2] + (to[2] - from[2]) * k / (n - 1)];
    if (k && k < n - 1) p[ax] += (r() - 0.5) * amp + (k & 1 ? amp : -amp) * 0.35;
    return p;
  });
  jag(c, zig(13, [-0.9, 3.405, -2.3], [0.35, 3.405, 0.78], 0.42, 0), [0, 1, 0], 0.055);
  jag(c, zig(5, [0.05, 3.406, -0.9], [1.65, 3.406, -1.3], 0.3, 2), [0, 1, 0], 0.035);
  jag(c, zig(13, [1.765, 3.3, -1.25], [1.765, -1.4, -0.5], 0.5, 2), [1, 0, 0], 0.05);
  jag(c, zig(9, [-0.9, 3.3, -2.315], [-0.3, 0.4, -2.315], 0.5, 0), [0, 0, -1], 0.05);
  jag(c, zig(7, [-1.765, 2.6, -0.4], [-1.765, 0.2, -1.1], 0.4, 2), [-1, 0, 0], 0.04);
  S.crack = c;
  S.split = jag(shape(), zig(15, [-0.5, 3.13, 0], [0.45, -1.2, 0], 0.4, 0).map(([x, y]) => [x, y, -0.55 * Math.pow(Math.abs(x / 0.95), 2.4) + 0.022]), [0, 0, 1], 0.05); // (and down its face)
  // wires from the pins at its back: to the floor, broken off, and the earth wire that has come away
  /** @param {number} x @param {number} y @param {number} lean @returns {V3[]} */
  const down = (x, y, lean) => [[x, y, -2.45], [x, y - 0.05, -2.9], [x * 0.9 + lean, y - 0.7, -3.5], [x * 0.6 + lean, -2.6, -3.75], [x * 0.35 + lean, -4.7, -3.6], [lean * 1.4, -5.22, -4.2], [lean * 2.4, -5.22, -5.4]];
  S.wire0 = wire(down(-0.55, 1.4, -0.15), 0.085); S.wire1 = wire(down(0.55, 1.4, 0.15), 0.085); S.earth = wire(down(0, 0.1, 0.02), 0.075);
  S.stub = wire([[0, 0, 0], [0, -0.03, -0.35], [0.12, -0.3, -0.62], [0.3, -0.42, -0.7]], 0.085);
  /** @type {V2[]} */
  const frays = [[0.2, 0.1], [-0.1, 0.2], [0.05, -0.2], [0.25, -0.05]];
  S.fray = frays.reduce((m, [a, b]) => add(m, wire([[0.3, -0.42, -0.7], [0.36 + a * 0.4, -0.47 + b * 0.3, -0.76], [0.42 + a, -0.5 + b, -0.84]], 0.018, 4)), shape());
  S.dangle = wire([[1.3, -1.8, -2.45], [1.45, -1.75, -2.95], [2.0, -2.0, -3.35], [2.5, -3.0, -3.2], [2.75, -3.9, -2.8], [2.6, -4.3, -2.3], [2.95, -4.05, -1.95]], 0.075);
  S.bare = wire([[2.95, -4.05, -1.95], [3.15, -3.8, -1.8], [3.2, -3.5, -1.85]], 0.04, 6);
  S.valve = turned([[0.34, 0], [0.34, 0.16], [0.31, 0.2], [0.36, 0.5], [0.36, 0.95], [0.27, 1.17], [0.1, 1.28], [0.001, 1.34]], 24);
  {
    /** @type {V3[]} */
    const arc = Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [Math.cos(a) * 0.7, 0.1, -Math.sin(a) * 0.7]; });
    const m = wire([[0.7, 0.1, 0.9], [0.7, 0.1, 0.45], ...arc, [-0.7, 0.1, 0.45], [-0.7, 0.1, 0.9]], 0.24, 12), n = m.v.length / 8;
    for (let k = 0; k < n; ++k) m.v[k * 8 + 6] = m.v[k * 8 + 7] ?? 0;
    S.horseshoe = m;
  } // (the room's magnet is red by how far along it is)
  return (made = S);
}

// ---------------------------------------------------------------- what is drawn
const mAt = (/** @type {Float32Array} */ m, /** @type {number} */ i) => m[i] ?? 0;
const mul = (/** @type {Float32Array} */ a, /** @type {Float32Array} */ b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; ++c) for (let r = 0; r < 4; ++r) o[c * 4 + r] = mAt(a, r) * mAt(b, c * 4) + mAt(a, 4 + r) * mAt(b, c * 4 + 1) + mAt(a, 8 + r) * mAt(b, c * 4 + 2) + mAt(a, 12 + r) * mAt(b, c * 4 + 3);
  return o;
};
const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, sx = 1, sy = sx, sz = sx) => new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1]);
const roll = (/** @type {number} */ a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }; // (about the way it faces)
const nod = (/** @type {number} */ a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const spin = (/** @type {number} */ a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1]); };
/** @type {V3} */
const BRASS = [0.62, 0.44, 0.17];
/** @type {V3} */
const COPPER = [0.72, 0.30, 0.13];
/** @type {[V3, V3, V3]} */
const RUST = [[0.20, 0.075, 0.026], [0.27, 0.11, 0.04], [0.15, 0.055, 0.02]];
/** @type {V3} */
const INK = [0.004, 0.003, 0.003];
/** @param {V3} c @param {number} k @returns {V3} */
const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const LUMPS = (() => { const r = chance(5); return Array.from({ length: 26 }, (_, k) => ({ side: k & 1 ? 1 : -1, y: (k + 0.5) / 26 * 5.4 - 2.7 + (r() - 0.5) * 0.3, x: 0.42 + r() * 0.4, s: 0.45 + r() * 0.75, w: k % 3, t: r() })); })();
/** how bright an oscillator's valve is: the engine says how an unsteady one flickers, and where it does not it stands half way */
const valveOf = (/** @type {TapeHeadSet} */ s, /** @type {TapeHeadNow} */ now) => (now.valve ?? 1 - s.unsteady * 0.5);
/** @param {{ kind: string, set?: Partial<TapeHeadSet> | Record<string, number> | null }} head @param {TapeHeadNow | null | undefined} now @param {Float32Array} frame @returns {TapeHeadSolidRow[]} */
function solids(head, now, frame) {
  const s = { ...GOOD, ...(head.set || {}) }, on = head.kind !== 'OFF', writes = head.kind === 'RECORD' || head.kind === 'ERASE';
  /** @type {{ light: V3, lamp: number, caked: readonly number[], off: number, secs: number, floor: number, valve?: number }} */
  const q = { light: [1, 0.66, 0.28], lamp: 0, caked: [0, 0], off: 0, secs: 0, floor: 5.3, ...(now || {}) };
  /** @type {TapeHeadSolidRow[]} */
  const out = [];
  const dim = on ? 1 : 0.55;
  const deep = 0.72 * s.worn, off = s.loose > 0 ? clamp(q.off, 0, 1) : 0, wag = s.loose * (0.05 + 0.05 * off), lean = clamp(s.tilt, -2, 2) * 8 * Math.PI / 180 + wag * 0.6;
  // (worn, it comes forward by the depth of its groove, so the tape lies in it)
  const b = mul(frame, mul(put(0, 0, deep - off * 0.35), roll(lean)));
  const at = (/** @type {string} */ n, /** @type {Float32Array} */ m, /** @type {number} */ mat, /** @type {V3} */ col, glow = 0) => out.push([n, mul(b, m), mat, col, glow]);
  /** @param {number} v @returns {V3} */
  const grey = v => [v * dim, v * dim, v * 1.1 * dim];
  at('can', put(0, 0, 0), 3, grey(0.062)); at('lid', put(0, 3.31, 0), 1, [1, 1, 1]);
  // the face: whole, or with the tape's own width worn out of it
  if (deep > 0.004) { at('nose', put(0, 0, FACE - deep, 1, 5.46, 1), 1, [1, 1, 1]); at('nose', put(0, 2.94, FACE, 1, 0.42, 1), 1, [1, 1, 1]); at('nose', put(0, -2.94, FACE, 1, 0.42, 1), 1, [1, 1, 1]); }
  else at('nose', put(0, 0, FACE, 1, 6.3, 1), 1, [1, 1, 1]);
  /** @type {V2[]} */
  const sides = [[1.4, s.left], [-1.4, s.right]];
  for (const [y, strong] of sides) { // its two sides: the left is the upper
    const c = tint(BRASS, (0.25 + 0.75 * strong) * dim); at('core', put(0, y, FACE - deep, 1, 2.1, 1), 3, c); at('core', put(0, y, FACE - deep, -1, 2.1, 1), 3, c);
    at('gap', put(0, y, FACE - deep, 1 + 2.2 * s.worn, 2.1, 1), 8, q.light, on ? (0.35 + q.lamp * 1.5) * (0.06 + 0.94 * strong) : 0.02);
  }
  // it stands on a plate by two screws; one of them can come out
  out.push(['plate', mul(frame, put(0, -3.55, deep)), 1, [1, 1, 1], 0], ['foot', mul(frame, put(0, -q.floor, -0.9)), 1, [1, 1, 1], 0]);
  for (const e of [-1, 1]) { const up = e > 0 ? s.loose : 0, m = mul(b, mul(put(e * 1.28, 3.4 + up * 0.85, -1.75), mul(nod(up * (0.28 + 0.08 * off)), spin(e * 0.7 + up * 9 + s.tilt * 3)))); out.push(['screw', m, 3, tint(BRASS, dim), 0], ['slot', mul(m, put(0, 0.25, 0)), 8, INK, 1]); }
  // oxide where the tape comes on and goes off, more on the side it runs to; crumbs on the lid's edge
  const cake = [0, 1].map(c => clamp(s.dirt * (c ? 0.85 : 1) + (q.caked[c] || 0) / 24, 0, 1.4));
  for (const l of LUMPS) { const c = cake[l.y > 0 ? 0 : 1] ?? 0, g = clamp(c * 1.5 - l.t * 0.55, 0, 1.3) * l.s; if (g > 0.03) at('lump' + l.w, put(l.side * l.x, l.y, FACE - deep - 0.13 - l.x * 0.32, 0.20 + 0.22 * g, 0.12 + 0.3 * g, 0.06 + 0.24 * g), 3, RUST[l.w] ?? RUST[0]); }
  const all = Math.max(...cake);
  for (let k = 0; k < 7; ++k) { const g = clamp(all * 1.4 - k * 0.14, 0, 1), l = LUMPS[k * 3]; if (g > 0.05 && l) at('lump' + k % 3, put(l.side * (0.2 + l.x * 0.5), 3.17, FACE - 0.35 - l.t * 0.7, 0.13 * g + 0.05, 0.09 * g + 0.02, 0.13 * g + 0.04), 3, RUST[k % 3] ?? RUST[0]); }
  if (s.magnet > 0.01) at('filings', put(0, 3.14, FACE - deep, 0.75 + 0.25 * s.magnet, 0.35 + 0.95 * s.magnet, 0.75 + 0.25 * s.magnet), 3, [0.16, 0.16, 0.18]);
  if (s.crack > 0.01) { at('crack', put(0, 0, 0), 8, INK, 1); at('split', put(0, 0, FACE - deep), 8, INK, 1); }
  // its wires: a side that has gone is broken off, two that leak are bridged, and a bad earth hangs in the air
  /** @type {[number, V3, number][]} */
  const wires = [[s.left, [0.55, 0.53, 0.48], -0.55], [s.right, [0.42, 0.045, 0.03], 0.55]];
  wires.forEach(([strong, col, x], k) => { const c = tint(col, dim); at('pin', mul(put(x, 1.4, -2.3), nod(-Math.PI / 2)), 1, [1, 1, 1]); if (strong > 0.02) at('wire' + k, put(0, 0, 0), 3, c); else { at('stub', put(x, 1.4, -2.45, k ? 1 : -1, 1, 1), 3, c); at('fray', put(x, 1.4, -2.45, k ? 1 : -1, 1, 1), 3, COPPER); } });
  if (s.cross > 0.01) at('lump1', put(0, 1.36, -2.62, 0.62, 0.10 + 0.16 * s.cross, 0.10 + 0.1 * s.cross), 1, [1, 1, 1]);
  if (s.hum > 0.01) { at('pin', mul(put(0, 0.1, -2.3), nod(-Math.PI / 2)), 1, [1, 1, 1]); at('dangle', put(0, 0, 0), 3, [0.05, 0.26, 0.09]); at('bare', put(0, 0, 0), 3, COPPER); } else { at('pin', mul(put(0, 0.1, -2.3), nod(-Math.PI / 2)), 1, [1, 1, 1]); at('earth', put(0, 0, 0), 3, [0.05 * dim, 0.26 * dim, 0.09 * dim]); }
  // the bias: a valve on the lid of a head that writes; a constant field is a magnet strapped there
  if (writes && s.dc < 0.999) { const v = clamp(s.bias * (1 - s.dc), 0, 2) * valveOf(s, q), hot = clamp(v - 1, 0, 1), w = Math.min(1, v); at('valve', put(0, 3.4, -0.95, 1.35, 0.3, 1.35), 3, [0.02, 0.02, 0.022]); at('valve', put(0, 3.4, -0.95, 1.35), 6, [0.22 + 0.78 * w, 0.20 + 0.13 * w + 0.45 * hot, 0.19 - 0.13 * w + 0.7 * hot], 0.02 + 1.3 * w * w + 5 * hot); }
  if (writes && s.dc > 0.01) at('horseshoe', put(0, 3.62, -0.6, 0.55 + 0.45 * s.dc), 7, [1, 1, 1]);
  at('lamp', put(0, 3.4, 0.2), 6, q.light, on ? 0.5 + q.lamp * 5 : 0.12);
  return out;
}
/** the light of a writing head's valve, as the room's spots are: [x, y, z, how wide, r, g, b, how strong]; null with none @param {{ kind: string, set?: Partial<TapeHeadSet> | Record<string, number> | null }} head @param {TapeHeadNow | null | undefined} now @param {Float32Array} frame @returns {TapeHeadSpot | null} */
function shine(head, now, frame) {
  const s = { ...GOOD, ...(head.set || {}) }; if (head.kind !== 'RECORD' && head.kind !== 'ERASE') return null;
  const v = clamp(s.bias * (1 - s.dc), 0, 2) * valveOf(s, { secs: 0, ...(now || {}) }), hot = clamp(v - 1, 0, 1), a = clamp(s.tilt, -2, 2) * 8 * Math.PI / 180, m = mul(frame, mul(roll(a), put(0, 4.3, -0.95))); if (v < 0.02) return null;
  return [mAt(m, 12), mAt(m, 13), mAt(m, 14), 1.3 + 0.8 * hot, 1, 0.4 + 0.4 * hot, 0.08 + 0.7 * hot, 0.9 * Math.min(1, v) ** 2 + 0.6 * hot];
}
/** what is wrong with it, in words, most telling first @param {Partial<TapeHeadSet> | Record<string, number> | null} [set] @param {string} [kind] @returns {string[]} */
const faults = (set, kind = 'PLAY') => {
  const s = { ...GOOD, ...(set || {}) };
  /** @type {string[]} */
  const o = [];
  const say = (/** @type {unknown} */ v, /** @type {string} */ t) => { if (v) o.push(t); };
  say(!s.left && !s.right, 'both sides dead'); say(!s.left !== !s.right, s.left ? 'right side dead' : 'left side dead'); say((s.left && s.left < 0.95) || (s.right && s.right < 0.95), 'a weak side'); say(s.crack, 'cracked'); say(s.loose, 'loose'); say(s.tilt, 'crooked'); say(s.dirt, 'dirty'); say(s.worn, 'worn'); say(s.magnet, 'magnetised');
  if (kind === 'PLAY') { say(s.hum, 'humming'); say(s.cross, 'leaking'); }
  else { say(s.dc, kind === 'ERASE' ? 'a magnet' : 'constant bias'); say(!s.bias, 'no bias'); say(s.bias && s.bias < 0.95, 'under-biased'); say(s.bias > 1.05, 'over-biased'); say(s.unsteady, 'unsteady'); say(s.drive, 'driven'); }
  return o;
};

/** @type {S88TapeHeadsApi} */
const api = { GOOD, RANGES, PRESETS, shapes, solids, shine, faults };
root.S88TapeHeads = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
