// THE TAPE TABLE's path (docs/TAPE-TABLE.md): a closed loop of tape pulled tight round what stands on the table. The posts
// and logs are circles seen from above; the tape visits them in the order of their places along it (at), with each on its
// left (side 1: it stands inside the loop) or its right (side -1: it leans in from outside). Between two of them the tape is
// straight, and a thing pushed through the tape comes out on its other side, as it would.
//   solve(things) -> { length, parts, at, side, touch }    at[k]: how far round the loop thing k meets the tape, 0..1
//   point(path, s) -> { x, y, ux, uy, k }                  the place s of the loop, the way the tape runs there, what it lies on
//   nearest(path, x, y) -> { s, d }                        the place nearest to a point, and how far that is
//   settle(things) -> the things with their at and side as the tape finds them
//   carry(was, is, s) -> the place on a changed path of what stood at s: as far along the tape from the same post
//   stretch(things, length) -> the things moved apart or together about their middle until the path is that long
//   zigzag(things, length, folds) -> the things with posts added that the tape goes out to and back, until it is that long
// A unit is a centimetre: a path is as long as its tape, and the tape's length over its speed is the time of a lap.
// The commands and the picture both read it, so what is drawn is what is heard. Pure. Defines window.S88TapePath.
(function (root) {
'use strict';
const TAU = Math.PI * 2, WRAPS = ['POST', 'PINE', 'BIRCH', 'OAK'];
/** @param {any} t */
const wraps = t => !!t && WRAPS.includes(t.kind);
const turn = (/** @type {number} */ a) => ((a % TAU) + TAU) % TAU;
/** how thick each thing is, unless it says */
const SIZE = /** @type {Record<string, number>} */ ({ POST: 2.2, PINE: 6, BIRCH: 4.5, OAK: 7 });
const radius = (/** @type {any} */ t) => t.r || SIZE[t.kind] || 2;

/** @param {any[]} things @returns {any} */
function solve(things) {
  const on = things.map((t, k) => ({ t, k })).filter(e => wraps(e.t)).sort((a, b) => (a.t.at || 0) - (b.t.at || 0) || a.k - b.k);
  const n = on.length, at = things.map(t => (t && t.at) || 0), side = /** @type {number[]} */ (things.map(t => (t && t.side < 0 ? -1 : 1)));
  if (n < 2) { // (one thing alone holds no loop: a round one, so there is always something to draw)
    const r = 16, parts = [{ arc: true, k: -1, cx: 0, cy: 0, r, a: -Math.PI / 2, turn: TAU, from: 0, len: TAU * r }];
    return { length: TAU * r, parts, at, side, touch: things.map(() => false) };
  }
  const c = on.map(e => ({ x: +e.t.x || 0, y: +e.t.y || 0, r: radius(e.t) })), s = on.map(e => side[e.k]);
  /** @type {number[]} */ let dir = [], arc = [];
  const lay = () => {
    dir = c.map((p, i) => {
      const q = c[(i + 1) % n], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
      return Math.atan2(dy, dx) - Math.asin(Math.max(-0.999, Math.min(0.999, (s[(i + 1) % n] * q.r - s[i] * p.r) / d)));
    });
    arc = c.map((p, i) => turn(s[i] * (dir[i] - dir[(i + n - 1) % n])));
  };
  lay();
  for (let pass = 0; pass < 2 * n; ++pass) { // a wrap of nearly a whole turn is a thing on the wrong side of the tape
    let worst = -1; for (let i = 0; i < n; ++i) if (arc[i] > Math.PI * 1.5 && (worst < 0 || arc[i] > arc[worst])) worst = i;
    if (worst < 0) break;
    s[worst] = -s[worst]; const was = arc[worst]; lay();
    if (arc[worst] >= was) { s[worst] = -s[worst]; lay(); break; }
  }
  // from the middle of the first thing's bend, round to it again
  const parts = /** @type {any[]} */ ([]); let from = 0;
  const bend = (/** @type {number} */ i, /** @type {number} */ f0, /** @type {number} */ f1) => {
    const len = arc[i] * (f1 - f0) * c[i].r, din = dir[(i + n - 1) % n];
    parts.push({ arc: true, k: on[i].k, cx: c[i].x, cy: c[i].y, r: c[i].r, side: s[i], a: din + s[i] * arc[i] * f0, turn: s[i] * arc[i] * (f1 - f0), from, len }); from += len;
  };
  const foot = (/** @type {number} */ i, /** @type {number} */ a) => [c[i].x + Math.sin(a) * s[i] * c[i].r, c[i].y - Math.cos(a) * s[i] * c[i].r];
  bend(0, 0.5, 1);
  for (let i = 0; i < n; ++i) {
    const j = (i + 1) % n, [x0, y0] = foot(i, dir[i]), [x1, y1] = foot(j, dir[i]), len = Math.hypot(x1 - x0, y1 - y0);
    parts.push({ arc: false, k: -1, x0, y0, x1, y1, from, len }); from += len;
    if (j) { const start = from; bend(j, 0, 1); at[on[j].k] = start + (from - start) / 2; } else bend(0, 0, 0.5);
  }
  at[on[0].k] = 0;
  const length = from || 1;
  on.forEach((e, i) => { side[e.k] = s[i]; at[e.k] /= length; });
  return { length, parts, at, side, touch: things.map(t => wraps(t)) };
}

/** @param {any} path @param {number} s */
function point(path, s) {
  const d = (s - Math.floor(s)) * path.length; let lo = 0, hi = path.parts.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (path.parts[m].from <= d) lo = m; else hi = m - 1; }
  const p = path.parts[lo], f = p.len > 0 ? Math.min(1, (d - p.from) / p.len) : 0;
  if (!p.arc) { const l = p.len || 1; return { x: p.x0 + (p.x1 - p.x0) * f, y: p.y0 + (p.y1 - p.y0) * f, ux: (p.x1 - p.x0) / l, uy: (p.y1 - p.y0) / l, k: -1 }; }
  if (p.k < 0) { const a = p.a + p.turn * f; return { x: p.cx + Math.cos(a) * p.r, y: p.cy + Math.sin(a) * p.r, ux: -Math.sin(a), uy: Math.cos(a), k: -1 }; }
  const a = p.a + p.turn * f;
  return { x: p.cx + Math.sin(a) * p.side * p.r, y: p.cy - Math.cos(a) * p.side * p.r, ux: Math.cos(a), uy: Math.sin(a), k: p.k };
}

/** @param {any} path @param {number} x @param {number} y */
function nearest(path, x, y) {
  let s = 0, d = Infinity;
  for (const p of path.parts) {
    let f;
    if (!p.arc) { const dx = p.x1 - p.x0, dy = p.y1 - p.y0, l = dx * dx + dy * dy; f = l > 0 ? ((x - p.x0) * dx + (y - p.y0) * dy) / l : 0; }
    else { // (the bend is at angle a + turn f, seen from its middle)
      const out = p.k < 0 ? Math.atan2(y - p.cy, x - p.cx) : Math.atan2((x - p.cx) * p.side, -(y - p.cy) * p.side), t = p.turn || 1e-9; let e = t > 0 ? turn(out - p.a) : -turn(p.a - out);
      if (Math.abs(e) > Math.abs(t)) e = Math.abs(e) - Math.abs(t) < TAU - Math.abs(e) ? t : 0; f = e / t;
    }
    f = Math.max(0, Math.min(1, f)); const q = p.len > 0 ? (p.from + p.len * f) / path.length : p.from / path.length, w = point(path, Math.min(q, 1 - 1e-12)), e = Math.hypot(w.x - x, w.y - y);
    if (e < d) { d = e; s = q; }
  }
  return { s: s - Math.floor(s), d };
}

const fine = (/** @type {number} */ s) => { const v = Math.round(s * 1e8) / 1e8; return v >= 1 ? 0 : v; };
/** @param {any[]} things */
function settle(things) {
  const p = solve(things);
  return things.map((t, k) => (wraps(t) ? { ...t, at: fine(p.at[k]), side: p.side[k] } : t));
}

/** @param {any} was @param {any} is @param {number} s */
function carry(was, is, s) {
  if (was.parts.length !== is.parts.length) { const p = point(was, s); return fine(nearest(is, p.x, p.y).s); }
  const d = (s - Math.floor(s)) * was.length; let k = was.parts.length - 1; while (k > 0 && was.parts[k].from > d) --k;
  const a = was.parts[k], b = is.parts[k], from = d - a.from, to = a.len - from; if (!(a.len > 0) || !(b.len > 0)) return fine(b.from / is.length);
  const at = a.arc ? b.len * from / a.len : from <= to ? Math.min(from, b.len / 2) : b.len - Math.min(to, b.len / 2);
  return fine((b.from + at) / is.length);
}

/** @param {any[]} things @param {number} length */
function stretch(things, length) {
  const on = things.filter(wraps); if (on.length < 2) return things;
  const cx = on.reduce((n, t) => n + t.x, 0) / on.length, cy = on.reduce((n, t) => n + t.y, 0) / on.length, by = (/** @type {number} */ f) => things.map(t => (wraps(t) ? { ...t, x: cx + (t.x - cx) * f, y: cy + (t.y - cy) * f } : t));
  let lo = 0; for (let i = 0; i < on.length; ++i) for (let j = 0; j < i; ++j) lo = Math.max(lo, (radius(on[i]) + radius(on[j]) + 1.5) / (Math.hypot(on[i].x - on[j].x, on[i].y - on[j].y) || 1)); // (nothing is pushed into another)
  if (solve(by(lo)).length >= length) return settle(by(lo));
  let hi = Math.max(1, lo); while (solve(by(hi)).length < length && hi < 1e6) hi *= 2;
  for (let i = 0; i < 48; ++i) { const m = (lo + hi) / 2; if (solve(by(m)).length < length) lo = m; else hi = m; }
  return settle(by(hi).map(t => (wraps(t) ? { ...t, x: Math.round(t.x * 1000) / 1000, y: Math.round(t.y * 1000) / 1000 } : t)));
}

/** @param {any[]} things @param {number} length @param {number} [folds] */
function zigzag(things, length, folds) {
  const path = solve(things), on = things.filter(wraps); if (length <= path.length + 20) return null;
  const n = Math.max(1, Math.round(folds || Math.min(6, 2 + Math.floor(Math.log2(1 + (length - path.length) / 800))))), mx = on.reduce((a, t) => a + t.x, 0) / on.length, my = on.reduce((a, t) => a + t.y, 0) / on.length;
  // out from the longest stretch with nothing beyond it
  /** @type {any} */ let best = null;
  for (const p of path.parts) {
    if (p.arc || p.len < 8) continue; const ux = (p.x1 - p.x0) / p.len, uy = (p.y1 - p.y0) / p.len, x = (p.x0 + p.x1) / 2, y = (p.y0 + p.y1) / 2, out = (mx - x) * -uy + (my - y) * ux > 0 ? -1 : 1, nx = -uy * out, ny = ux * out;
    const over = Math.max(0, ...on.map(t => (t.x - x) * nx + (t.y - y) * ny - radius(t))), good = p.len / (1 + over); if (!best || good > best.good) best = { p, ux, uy, nx, ny, x, y, over, good, side: -out };
  }
  if (!best) return null;
  const lay = (/** @type {number} */ far) => { // near and far posts in turn, a fan of long straights
    const w = Math.max(14, far * 0.17), h = best.over + Math.max(10, w * 0.3), list = [];
    for (let i = 0; i <= 2 * n; ++i) { const a = (i / 2 - n / 2) * w, b = i & 1 ? h + far : h; list.push({ kind: 'POST', x: Math.round((best.x + best.ux * a + best.nx * b) * 100) / 100, y: Math.round((best.y + best.uy * a + best.ny * b) * 100) / 100, side: i > 0 && i < 2 * n && !(i & 1) ? -best.side : best.side, at: 0 }); }
    const from = best.p.from / path.length, to = (best.p.from + best.p.len) / path.length; list.forEach((t, i) => { t.at = from + (to - from) * (i + 0.5) / list.length; });
    return settle([...things, ...list]);
  };
  let lo = 8, hi = 16; if (solve(lay(lo)).length > length) return lay(lo); while (solve(lay(hi)).length < length && hi < 1e6) hi *= 2;
  for (let i = 0; i < 40; ++i) { const m = (lo + hi) / 2; if (solve(lay(m)).length < length) lo = m; else hi = m; }
  return lay(hi);
}
// Check the swept magnet (a capsule across the ribbon), including both
// extremes of the pendulum. Search in centimetres so long reels stay usable.
/** @param {any[]} things @param {number} at @param {number} swing */
function magnetPlace(things, at, swing) {
  const path = solve(things), posts = things.filter(wraps), half = swing * 1.25;
  const start = at - Math.floor(at);
  for (let i = 0; i <= 512; i++) {
    const d = i < 160 ? i * .25 : 40 + (i - 160) * path.length / 704;
    for (const sign of [1, -1]) {
      const x = start + sign * d / path.length, s = x - Math.floor(x), p = point(path, s);
      if (posts.every(o => {
        const dx = o.x - p.x, dy = o.y - p.y, u = Math.max(-half, Math.min(half, dx * p.uy - dy * p.ux));
        return Math.hypot(dx - p.uy * u, dy + p.ux * u) > radius(o) + 2.4;
      })) return s;
    }
  }
  return null;
}
root.S88TapePath = { magnetPlace, WRAPS, SIZE, wraps, radius, solve, point, nearest, settle, carry, stretch, zigzag };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88TapePath;
})(typeof window !== 'undefined' ? window : globalThis);
