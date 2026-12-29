// MACHINE BUILDER's gears, as shapes (docs/FOURTH-HAND.md): teeth of module 1 cut as a hob cuts them, 20 degrees, with the
// clearance they need, so that two of them turn in each other without touching but where they push. Lengths are mm.
// Defines window.S88MachineTeeth { PLAY, half(n, r), tip(n), root(n), outline(n), overlap(a, b, turn) }.
(function (/** @type {any} */ root) {
'use strict';
const TAN = Math.tan(Math.PI / 9), PLAY = 0.05, TIP = 1, ROOT = 1.25, TAU = Math.PI * 2;
/** half of the gap between two teeth of N at R from the middle, in radians: the furthest that any tooth of the hob reaches there */
const gap = (/** @type {number} */ n, /** @type {number} */ r) => {
  const R = n / 2, most = Math.acos(Math.max(-1, Math.min(1, (R - ROOT) / r))), w = (/** @type {number} */ y) => Math.PI / 4 + PLAY / 4 + y * TAN;
  let best = 0; for (let i = 0; i <= 240; ++i) { const a = most * i / 240, y = Math.min(ROOT + 1, r * Math.cos(a) - R), roll = (r * Math.sin(a) - w(y)) / R; for (const at of [a - roll, -(a) - (-(r * Math.sin(a)) - w(y)) / R]) best = Math.max(best, at); }
  return best;
};
const tables = new Map(), tip = (/** @type {number} */ n) => n / 2 + TIP, foot = (/** @type {number} */ n) => n / 2 - ROOT, ROWS = 24;
/** half of a tooth of N at R, in radians, kept in a table */
const table = (/** @type {number} */ n) => { if (!tables.has(n)) tables.set(n, Array.from({ length: ROWS + 1 }, (_, i) => { const r = foot(n) + (tip(n) - foot(n)) * i / ROWS; return [r, Math.max(0, Math.PI / n - gap(n, r))]; })); return tables.get(n); };
const half = (/** @type {number} */ n, /** @type {number} */ r) => { if (r <= foot(n)) return Math.PI / n; if (r > tip(n)) return 0; const t = table(n), x = (r - foot(n)) / (tip(n) - foot(n)) * ROWS, i = Math.min(ROWS - 1, Math.floor(x)); return t[i][1] + (t[i + 1][1] - t[i][1]) * (x - i); };
/** the outline of a gear, tooth 0 pointing along x: [[x, y], ...] */
const outline = (/** @type {number} */ n) => {
  /** @type {number[][]} */ const out = [], t = table(n), rows = [0, 3, 6, 9, 12, 15, 18, 21, 24].map(i => t[i]);
  for (let k = 0; k < n; ++k) { const at = k / n * TAU; for (const [r, h] of rows) out.push([r * Math.cos(at - h), r * Math.sin(at - h)]); for (const [r, h] of rows.slice().reverse()) out.push([r * Math.cos(at + h), r * Math.sin(at + h)]); }
  return out;
};
/** how deep a tooth of A stands in one of B, mm, when A has turned so far (radians) and B as its teeth say: 0 or less is none. B lies along x
 * @param {number} a @param {number} b @param {number} turn */
function overlap(a, b, turn) {
  const far = (a + b) / 2, its = Math.PI - TAU / b * (0.5 - (0 - turn) * a / TAU); let deep = -9;
  for (const [x, y] of outline(a)) { const c = Math.cos(turn), s = Math.sin(turn), X = x * c - y * s - far, Y = x * s + y * c, r = Math.hypot(X, Y); if (r > tip(b)) continue; const to = Math.atan2(Y, X) - its, off = Math.abs(to - Math.round(to / TAU * b) * TAU / b); deep = Math.max(deep, (half(b, r) - off) * r); }
  return deep;
}
root.S88MachineTeeth = { PLAY, half, tip, root: foot, outline, overlap };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88MachineTeeth;
})(typeof window !== 'undefined' ? window : globalThis);
