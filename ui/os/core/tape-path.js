// THE TAPE WARREN's path (docs/TAPE-WARREN.md): a closed loop of tape pulled tight round what stands on the table. The posts
// and logs are circles seen from above; the tape visits them in the order of their places along it (at), with each on its
// left (side 1: it stands inside the loop) or its right (side -1: it leans in from outside). Between two of them the tape is
// straight, and a thing pushed through the tape comes out on its other side, as it would.
//   solve(things) -> { length, parts, at, side, touch }    at[k]: how far round the loop thing k meets the tape, 0..1
//   point(path, s) -> { x, y, ux, uy, k }                  the place s of the loop, the way the tape runs there, what it lies on
//   nearest(path, x, y) -> { s, d }                        the place nearest to a point, and how far that is
//   settle(things) -> the things with their at and side as the tape finds them
// The commands and the picture both read it, so what is drawn is what is heard. Pure. Defines window.S88TapePath.
(function (root) {
'use strict';
const TAU = Math.PI * 2, WRAPS = ['POST', 'PINE', 'BIRCH', 'OAK'];
/** @param {any} t */
const wraps = t => !!t && WRAPS.includes(t.kind);
const turn = (/** @type {number} */ a) => ((a % TAU) + TAU) % TAU;
/** how thick each thing is, unless it says */
const SIZE = /** @type {Record<string, number>} */ ({ POST: 4.5, PINE: 10, BIRCH: 8.5, OAK: 11 });
const radius = (/** @type {any} */ t) => t.r || SIZE[t.kind] || 2;

/** @param {any[]} things @returns {any} */
function solve(things) {
  const on = things.map((t, k) => ({ t, k })).filter(e => wraps(e.t)).sort((a, b) => (a.t.at || 0) - (b.t.at || 0) || a.k - b.k);
  const n = on.length, at = things.map(t => (t && t.at) || 0), side = /** @type {number[]} */ (things.map(t => (t && t.side < 0 ? -1 : 1)));
  if (n < 2) { // (one thing alone holds no loop: a round one, so there is always something to draw)
    const r = 30, parts = [{ arc: true, k: -1, cx: 0, cy: 0, r, a: -Math.PI / 2, turn: TAU, from: 0, len: TAU * r }];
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
  let s = 0, d = Infinity; const n = 480;
  for (let i = 0; i < n; ++i) { const p = point(path, i / n), e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; s = i / n; } }
  for (let step = 0.5 / n; step > 1e-6; step /= 2) for (const q of [s - step, s + step]) { const p = point(path, q), e = Math.hypot(p.x - x, p.y - y); if (e < d) { d = e; s = q; } }
  return { s: s - Math.floor(s), d };
}

/** @param {any[]} things */
function settle(things) {
  const p = solve(things);
  return things.map((t, k) => (wraps(t) ? { ...t, at: Math.round(p.at[k] * 1e5) / 1e5, side: p.side[k] } : t));
}
root.S88TapePath = { WRAPS, SIZE, wraps, radius, solve, point, nearest, settle };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88TapePath;
})(typeof window !== 'undefined' ? window : globalThis);
