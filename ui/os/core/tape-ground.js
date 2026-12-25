// THE TAPE MOUNTAIN's ground (docs/TAPE-MOUNTAIN.md): a mountain on a meadow, and the tape's way over it. Seen from above the
// tape goes round posts and logs as ui/os/core/tape-path.js has it; here each stretch also climbs, carried so far over the
// ground, and its length is the length of that line, slope and all: so a higher mountain is a longer lap.
//   ground(hill, x, y) -> how high the ground is there        hill: { x, y, h, w, seed }, its top, height, breadth and shape
//   on(hill) -> { solve, point, nearest, settle, carry }      as S88TapePath's, with every place along the true length
//               (point has z too: the height of the tape's middle)
//   grow(hill, things, cm) -> { hill, things, by }            the mountain larger or smaller, and what stands on it with it
//   over(hill, a, b) -> how much longer a straight line between two points [x, y, z] is, bent over the ground between
//   faces(hill) -> the places on it that give an echo         [{ x, y, z, turn, size }], turn in degrees from x towards y
// Centimetres; x to the right, y towards the one who looks. Pure. Defines window.S88TapeGround.
(function (root) {
'use strict';
const Path = /** @type {any} */ (root.S88TapePath || (typeof require !== 'undefined' ? require('./tape-path.js') : null)), TAU = Math.PI * 2;
const LIFT = 24, NEAR = 500; // how high the rabbits carry the tape; the meadow by the start stays level this far out
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
const step = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** @param {any} hill @param {number} x @param {number} y */
function ground(hill, x, y) {
  if (!hill) return 0;
  // A small hill right at home (Goodnight's 90 cm x 3 m grassy hump): smooth dome, matching WalkSet::ground
  if (hill.w <= 400 && Math.hypot(hill.x, hill.y) < 300) {
    const q = Math.hypot(x - hill.x, y - hill.y) / hill.w;
    if (q >= 1) return 0;
    const t = 1 - q * q;
    return hill.h * t * t;
  }
  const s = hill.seed || 0, dx = x - hill.x, dy = y - hill.y, d = Math.hypot(dx, dy), a = d > 1e-6 ? Math.atan2(dy, dx) : 0, near = step(NEAR * 0.6, NEAR * 4, Math.hypot(x, y));
  // ridges run down from the top, and between them it falls away
  const q0 = d / hill.w, ridge = 1 + step(0, 0.35, q0) * (0.17 * Math.sin(3 * a + s * 1.7) + 0.10 * Math.sin(5 * a + s * 2.9) + 0.05 * Math.sin(9 * a + s * 4.3 + 2 * q0)), q = Math.sqrt(q0 * q0 / (ridge * ridge) + 0.0009) - 0.03;
  let z = q < 1 ? Math.pow(1 - q, 1.5) * (1 + 0.05 * Math.sin(q * 17 + s + 2 * Math.sin(a * 2 + s)) * step(0.02, 0.2, q) * step(1, 0.7, q)) : 0;
  // and two lower heads at its shoulders
  for (let k = 0; k < 2; ++k) { const b = s * 2.4 + 2.2 + k * 2.6, u = (dx - Math.cos(b) * hill.w * 0.46) / (hill.w * 0.17), v = (dy - Math.sin(b) * hill.w * 0.46) / (hill.w * 0.17), e = u * u + v * v; if (e < 14) z += (k ? 0.13 : 0.2) * Math.exp(-e); }
  const roll = Math.min(90, 14 + hill.h * 0.012), out = 1 + 2 * step(4000, 30000, Math.hypot(x, y));
  return near * (z * hill.h + roll * out * (Math.sin(x / 700 + s) * Math.sin(y / 560 + s * 2) + 0.4 * Math.sin(x / 260 + y / 330 + s)));
}

const ways = new Map();
/** @param {any} hill */
function on(hill) {
  if (!hill) return Path;
  const key = [hill.x, hill.y, hill.h, hill.w, hill.seed].join(); let w = ways.get(key); if (w) return w; if (ways.size > 40) ways.clear();
  const at = (/** @type {number} */ x, /** @type {number} */ y) => ground(hill, x, y);
  /** each part of the way with how far along it is, flat (f) and in truth (d), and the height of the ground there @param {any} things the things, or their table */
  const solve = things => {
    const flat = Path.solve(Path.thread({ things: Array.isArray(things) ? things : things.things }, true) || things), F = /** @type {number[]} */ ([]), D = /** @type {number[]} */ ([]), Z = /** @type {number[]} */ ([]); let d = 0;
    const put = (/** @type {number} */ f, /** @type {number} */ z) => { const n = F.length; if (n) d += Math.hypot(f - F[n - 1], z - Z[n - 1]); F.push(f); D.push(d); Z.push(z); };
    const level = (/** @type {any} */ p) => (p && p.arc ? at(p.cx, p.cy) : null), n = flat.parts.length;
    flat.parts.forEach((/** @type {any} */ p, /** @type {number} */ i) => {
      if (p.arc) { const z = at(p.cx, p.cy); if (!F.length) put(p.from, z); put(p.from + p.len, z); return; } // (on a wheel the tape is level)
      const m = Math.max(2, Math.min(160, Math.ceil(p.len / 25))), z0 = level(flat.parts[(i + n - 1) % n]), z1 = level(flat.parts[(i + 1) % n]), e0 = z0 == null ? 0 : z0 - at(p.x0, p.y0), e1 = z1 == null ? 0 : z1 - at(p.x1, p.y1);
      for (let k = 1; k <= m; ++k) { const t = k / m; put(p.from + p.len * t, at(p.x0 + (p.x1 - p.x0) * t, p.y0 + (p.y1 - p.y0) * t) + e0 * (1 - t) + e1 * t); }
    });
    const me = { length: d || 1, parts: flat.parts, side: flat.side, touch: flat.touch, at: /** @type {number[]} */ ([]), flat, F, D, Z };
    me.at = flat.at.map((/** @type {number} */ s, /** @type {number} */ k) => (flat.touch[k] ? up(me, s) : s)); return me;
  };
  const seek = (/** @type {number[]} */ L, /** @type {number} */ v) => { let lo = 0, hi = L.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m] <= v) lo = m; else hi = m - 1; } return lo; };
  const from = (/** @type {number[]} */ A, /** @type {number[]} */ B, /** @type {number} */ v) => { const i = seek(A, v), l = A[i + 1] - A[i]; return B[i] + (B[i + 1] - B[i]) * (l > 0 ? clamp((v - A[i]) / l, 0, 1) : 0); };
  const one = (/** @type {number} */ s) => s - Math.floor(s);
  /** a place seen from above, as one along the tape, and back @param {any} p @param {number} s */
  const up = (p, s) => from(p.F, p.D, one(s) * p.flat.length) / p.length, down = (/** @type {any} */ p, /** @type {number} */ s) => Math.min(1 - 1e-12, from(p.D, p.F, one(s) * p.length) / p.flat.length);
  const point = (/** @type {any} */ p, /** @type {number} */ s) => { const v = one(s) * p.length, i = seek(p.D, v), l = p.D[i + 1] - p.D[i], q = Path.point(p.flat, down(p, s)); q.z = from(p.D, p.Z, v) + LIFT; q.uz = l > 0 ? (p.Z[i + 1] - p.Z[i]) / l : 0; return q; };
  const nearest = (/** @type {any} */ p, /** @type {number} */ x, /** @type {number} */ y) => { const q = Path.nearest(p.flat, x, y); return { s: one(up(p, q.s)), d: q.d }; };
  const fine = (/** @type {number} */ s) => { const v = Math.round(one(s) * 1e8) / 1e8; return v >= 1 ? 0 : v; };
  const settle = (/** @type {any[]} */ things) => { const p = solve(things); return things.map((t, k) => (Path.wraps(t) ? { ...t, at: fine(p.at[k]), side: p.side[k] } : t)); };
  const carry = (/** @type {any} */ was, /** @type {any} */ is, /** @type {number} */ s) => fine(up(is, Path.carry(was.flat || was, is.flat, was.flat ? down(was, s) : s)));
  w = { ...Path, hill, solve, point, nearest, settle, carry, up, down }; ways.set(key, w); return w;
}

/** what is on the mountain and not on the meadow by the start @param {any} hill @param {any} t */
const high = (hill, t) => ground(hill, t.x, t.y) > hill.h * 0.04 && Math.hypot(t.x, t.y) > NEAR;
const LOWEST = 200, HIGHEST = 25000, FAR = 40000;
/** @param {any} hill @param {number} f */
const sized = (hill, f) => ({ ...hill, x: Math.round(hill.x * f * 10) / 10, y: Math.round(hill.y * f * 10) / 10, h: Math.round(hill.h * f * 10) / 10, w: Math.round(hill.w * f * 10) / 10 });
/** @param {any} hill @param {any[]} things @param {number} cm */
function grow(hill, things, cm) {
  const up = things.map(t => Path.wraps(t) && high(hill, t)), by = (/** @type {number} */ f) => { const h = sized(hill, f); return { hill: h, by: f, things: things.map((t, k) => (up[k] ? { ...t, x: Math.round(t.x * f * 10) / 10, y: Math.round(t.y * f * 10) / 10 } : t)) }; };
  const long = (/** @type {number} */ f) => { const g = by(f); return on(g.hill).solve(g.things).length; };
  let lo = LOWEST / hill.h, hi = Math.min(HIGHEST / hill.h, (FAR - 100) / Math.max(1, Math.hypot(hill.x, hill.y)), ...things.map((t, k) => (up[k] ? (FAR - 100) / Math.max(Math.abs(t.x), Math.abs(t.y), 1) : Infinity)));
  if (!(cm > long(lo))) return by(lo); if (cm >= long(hi)) return by(hi);
  for (let i = 0; i < 34; ++i) { const m = Math.sqrt(lo * hi); if (long(m) < cm) lo = m; else hi = m; }
  return by(hi);
}

/** @param {any} hill @param {number[]} a @param {number[]} b */
function over(hill, a, b) {
  if (!hill) return 0;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.min(120, Math.ceil(l / 30)); if (n < 2) return 0;
  /** @type {number[][]} */ const hull = [[0, a[2]]];
  for (let i = 1; i <= n; ++i) { const t = i / n, p = [l * t, i === n ? b[2] : ground(hill, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)]; while (hull.length > 1) { const u = hull[hull.length - 2], v = hull[hull.length - 1]; if ((v[1] - u[1]) * (p[0] - u[0]) <= (p[1] - u[1]) * (v[0] - u[0])) hull.pop(); else break; } hull.push(p); }
  let d = 0; for (let i = 1; i < hull.length; ++i) d += Math.hypot(hull[i][0] - hull[i - 1][0], hull[i][1] - hull[i - 1][1]);
  const more = d - Math.hypot(l, b[2] - a[2]); return more > 0.05 ? Math.round(more * 100) / 100 : 0;
}

/** @param {any} hill */
function faces(hill) {
  if (!hill) return [];
  if (hill.w <= 400 && Math.hypot(hill.x, hill.y) < 300) {
    return [
      { x: -950, y: -220, z: 120, turn: 12, size: 0.85 },
      { x: -850, y: -750, z: 140, turn: 42, size: 0.75 },
      { x: 0, y: -1200, z: 150, turn: 90, size: 0.65 },
      { x: 1100, y: -1100, z: 140, turn: 135, size: 0.45 },
      { x: 1600, y: -300, z: 120, turn: 170, size: 0.40 },
      { x: -900, y: 950, z: 100, turn: 315, size: 0.60 },
    ];
  }
  return Array.from({ length: 6 }, (_, k) => { const a = (k + 0.5) / 6 * TAU + (hill.seed || 0) * 0.37, x = hill.x + Math.cos(a) * hill.w * 0.42, y = hill.y + Math.sin(a) * hill.w * 0.42, v = Math.sin((hill.seed || 0) * 5.1 + k * 2.3);
    return { x: Math.round(x), y: Math.round(y), z: Math.round(ground(hill, x, y)), turn: Math.round((((a / TAU) % 1) + 1) % 1 * 3600) / 10, size: Math.round((0.65 + 0.35 * v) * Math.min(1, hill.h / 1500) * 100) / 100 }; });
}
root.S88TapeGround = { LIFT, NEAR, LOWEST, HIGHEST, ground, on, grow, sized, high, over, faces };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88TapeGround;
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
