// The print of the Tape Table's page (docs/TAPE-WARREN.md): flat shapes in a few warm inks on cream paper, their colour a
// little off its line as cheap printing leaves it, and a brush line that swells and thins. Everything is made of points, so
// it is sharp at any size and the same each time. SVG text and Path2D strings; no picture files. Defines window.S88TapeInk.
(function (root) {
'use strict';
const INK = '#2a201b', PAPER = '#f5ecd6', C = { red: '#d8492c', gold: '#e9ab2e', leaf: '#7f9440', moss: '#4d6b3c', teal: '#3f8a86', sky: '#a9cdc9', pink: '#eca596', rust: '#a8502b', bark: '#7d4d30', wood: '#e6bd80', cream: '#fff8e8', fawn: '#c99663', grey: '#a7a199', tape: '#7a4122', plum: '#75506b' };
const fract = x => x - Math.floor(x), hash = (a, b = 0) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453), n1 = v => v.toFixed(1);
/** smooth noise along a line, -1 to 1 */
const wob = (x, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i, seed) * (1 - u) + hash(i + 1, seed) * u) * 2 - 1; };
/** points on a smooth line through the points */
function spline(p, closed, per = 10) {
  const n = p.length, at = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))], out = [];
  for (let i = 0; i < (closed ? n : n - 1); ++i) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let k = 0; k < per; ++k) { const t = k / per, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } }
  if (!closed) out.push(p[n - 1]); return out;
}
const poly = (p, closed = true) => 'M' + p.map(q => n1(q[0]) + ' ' + n1(q[1])).join('L') + (closed ? 'Z' : '');
/** a brush line: its outline, thick w in the middle, thin where it starts and stops, never quite even */
function brush(pts, w = 3, o = {}) {
  const p = o.raw ? pts : spline(pts, o.closed, o.per || 10), n = p.length, seed = o.seed || 1, L = [], R = []; let run = 0;
  for (let i = 0; i < n + (o.closed ? 1 : 0); ++i) { const a = p[(i - 1 + n) % n], c = p[(i + 1) % n], b = p[i % n], s = o.closed ? a : p[Math.max(0, i - 1)], e = o.closed ? c : p[Math.min(n - 1, i + 1)], dx = e[0] - s[0], dy = e[1] - s[1], l = Math.hypot(dx, dy) || 1; run += l / 2;
    const t = i / (n - 1), end = o.closed || o.even ? 1 : Math.min(1, 0.32 + 2.6 * Math.min(t, 1 - t) ** 0.7), k = w / 2 * end * (1 + 0.34 * wob(run / 26, seed)), j = 0.35 * wob(run / 9, seed + 7); L.push([b[0] - dy / l * (k + j), b[1] + dx / l * (k + j)]); R.push([b[0] + dy / l * (k - j), b[1] - dx / l * (k - j)]); }
  return o.closed ? poly(L) + poly(R.reverse()) : poly(L.concat(R.reverse()));
}
const OFF = { [C.red]: [1.5, -1], [C.gold]: [-1.3, 1.2], [C.teal]: [1, 1.3], [C.leaf]: [-1.1, -1.1], [C.rust]: [1.5, -1], [C.pink]: [1.3, -0.8] };
const P = (d, fill, more = '') => `<path d="${d}" fill="${fill}"${more}/>`;
/** a flat shape, its colour a little off, and its line. o: {line: width or 0, seed, raw} */
function shape(pts, fill, o = {}) { const p = o.raw ? pts : spline(pts, true, o.per || 10), f = o.off || OFF[fill] || [0.8, 0.8]; return (fill ? P(poly(p.map(q => [q[0] + f[0], q[1] + f[1]])), fill) : '') + (o.line === 0 ? '' : P(brush(p, o.line || 2.6, { raw: true, closed: true, seed: o.seed }), o.ink || INK, ' fill-rule="evenodd"')); }
const line = (pts, w = 2.4, o = {}) => P(brush(pts, w, o), o.ink || INK);
const oval = (x, y, rx, ry, a = 0, n = 10) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = Math.cos(t) * rx, v = Math.sin(t) * ry; return [x + u * c - v * s, y + u * s + v * c]; });
const dot = (x, y, r, fill = INK, ry = r) => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(r)}" ry="${n1(ry)}" fill="${fill}"/>`;
/** a few short brush strokes: fur, grass, the shade of a round thing */
const strokes = (l, w = 1.6, ink = INK) => l.map((q, i) => P(brush([[q[0], q[1]], [(q[0] + q[2]) / 2 + (q[4] || 0), (q[1] + q[3]) / 2], [q[2], q[3]]], w, { seed: i + 3, per: 5 }), ink)).join('');

// ======================================================================= a rabbit
/** an arm or an ear: a soft tube through the points, thick a to b */
const limb = (pts, a, b, fill, o = {}) => { const p = spline(pts, false, 8), n = p.length, L = [], R = []; p.forEach((q, i) => { const s = p[Math.max(0, i - 1)], e = p[Math.min(n - 1, i + 1)], dx = e[0] - s[0], dy = e[1] - s[1], l = Math.hypot(dx, dy) || 1, t = i / (n - 1), w = (o.belly ? Math.sin(Math.PI * (0.12 + 0.74 * t)) * (b - a) + a * (1 - 0.1 * t) : a + (b - a) * t) / 2; L.push([q[0] - dy / l * w, q[1] + dx / l * w]); R.push([q[0] + dy / l * w, q[1] - dx / l * w]); });
  // (both ends are round)
  const cap = (l, r, k) => [0.2, 0.4, 0.6, 0.8].map(t => { const a = Math.PI * t, m = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], h = [(l[0] - r[0]) / 2, (l[1] - r[1]) / 2]; return [m[0] + h[0] * Math.cos(a) + h[1] * Math.sin(a) * k, m[1] + h[1] * Math.cos(a) - h[0] * Math.sin(a) * k]; }), k = o.tip ?? 1, start = cap(R[0], L[0], 1), end = cap(L[n - 1], R[n - 1], k); const all = L.concat(end, R.reverse(), start); return shape(all, fill, { raw: true, line: o.line || 2.4, seed: o.seed, off: o.off }); };
/** an ear from its root: up is 0, + to the right; bend curls its tip */
const ear = (x, y, a, bend, len, coat, seed) => { const at = (t, k = 0) => { const q = a + bend * t * t; return [x + Math.sin(q) * len * t + Math.cos(q) * k, y - Math.cos(q) * len * t + Math.sin(q) * k]; }; return limb([at(0), at(0.35), at(0.7), at(1)], 9, 19, coat, { belly: true, tip: 1.1, seed }) + P(poly(spline([at(0.2, 0.5), at(0.5, 4.2), at(0.94, 0.6), at(0.5, -3.4)], true)), C.pink); };
/**
 * A rabbit standing at 0, 0, some 150 high with its ears up. o:
 * coat, cloth: colours; wear: 'overall' | 'dress' | 'smock' | 'jersey'; hat: '' | 'cap' | 'scarf' | 'straw'; seed
 * lean: degrees; ears: [left, right] angles; bend; hands: [[x, y], [x, y]] where they are; look: [x, y] -1..1; eyes: 'open' | 'shut' | 'wide'; mouth: 'smile' | 'o' | 'grit'; step: how far apart its feet are
 */
function rabbit(o = {}) {
  const coat = o.coat || C.cream, cloth = o.cloth || C.red, s = o.seed || 1, k = o.step ?? 13, lean = (o.lean || 0) * Math.PI / 180, turn = (x, y) => { const h = -y / 60, a = lean * h; return [x + Math.sin(a) * -y * 0.9, y + Math.abs(a) * 3]; }, T = l => l.map(q => turn(q[0], q[1])), [hx, hy] = turn(0, -76), look = o.look || [0, 0], fx = look[0] * 6, fy = look[1] * 4;
  const hands = o.hands || [[-30, -28], [30, -28]], sh = [turn(-17, -52), turn(17, -52)], sleeve = o.wear === 'overall' ? C.cream : cloth, stripes = o.wear === 'jersey';
  const arm = i => { const a = sh[i], b = hands[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), sag = Math.max(0, 46 - l) * 0.55 + 3, side = i ? 1 : -1, m = [(a[0] + b[0]) / 2 + side * sag * 0.6, (a[1] + b[1]) / 2 + sag], w = [a[0] + (b[0] - a[0]) * 0.8 + side * sag * 0.2, a[1] + (b[1] - a[1]) * 0.8 + sag * 0.35]; return limb([a, m, w], 13, 12, o.wear === 'overall' ? (o.shirt || C.gold) : sleeve, { seed: s + i }) + shape(oval(b[0], b[1], 7.2, 6.4, 0, 8), coat, { seed: s + 4 + i, line: 2.3 }); };
  const legs = [-1, 1].map(q => limb([turn(q * 8, -20), [q * k * 0.9, -9]], 14, 12, o.wear === 'overall' ? cloth : coat, { seed: s + q + 9 }) + shape([[-7, -7], [0, -11], [10, -9], [17, -4], [15, 1], [4, 2], [-7, 1]].map(f => [q * (k + f[0]), f[1]]), coat, { seed: s + q + 12 })).join('');
  const body = o.wear === 'dress' ? [[-13, -60], [13, -60], [20, -40], [30, -15], [0, -11], [-30, -15], [-20, -40]] : [[-14, -60], [14, -60], [22, -42], [23, -24], [12, -13], [-12, -13], [-23, -24], [-22, -42]];
  const trunk = shape(T(body), o.wear === 'overall' ? (o.shirt || C.gold) : cloth, { seed: s + 20 })
    + (o.wear === 'overall' ? shape(T([[-12, -45], [12, -45], [14, -36], [22.500, -32], [22, -22], [12, -13], [-12, -13], [-22, -22], [-22.500, -32], [-14, -36]]), cloth, { seed: s + 21, line: 2 }) + line(T([[-11, -44], [-13, -58]]), 3.4, { ink: cloth }) + line(T([[11, -44], [13, -58]]), 3.4, { ink: cloth }) + T([[-9, -41], [9, -41]]).map(q => dot(q[0], q[1], 1.9, C.cream)).join('') + P(brush(T([[-7, -32], [-6, -24], [6, -24], [7, -32]]), 1.6), INK) : '')
    + (o.wear === 'dress' ? T([[-14, -28], [-3, -36], [9, -28], [-7, -19], [15, -20], [3, -21], [-20, -19], [2, -47]]).map(q => dot(q[0], q[1], 2.3, C.cream)).join('') : '')
    + (stripes ? [-50, -40, -30, -21].map(y => line(T([[-19 - (y > -45 ? 2 : -1), y], [0, y + 3], [19 + (y > -45 ? 2 : -1), y]]), 3.6, { ink: C.cream, seed: y })).join('') : '')
    + (o.wear === 'smock' ? line(T([[0, -58], [1, -38], [0, -16]]), 1.8) + T([[-9, -30], [9, -30]]).map(q => shape(oval(q[0], q[1], 5, 5, 0, 6), cloth, { line: 1.500 })).join('') : '');
  const E = o.ears || [-0.22, 0.2], bend = o.bend ?? 0.35, hats = { cap: shape([[hx - 20, hy - 15], [hx - 14, hy - 29], [hx + 6, hy - 31], [hx + 19, hy - 17], [hx + 35, hy - 13], [hx + 34, hy - 9], [hx + 4, hy - 13]], C.red, { seed: 5 }), scarf: shape([[hx - 24, hy - 2], [hx - 17, hy - 20], [hx, hy - 27], [hx + 17, hy - 20], [hx + 24, hy - 2], [hx + 15, hy - 13], [hx, hy - 17], [hx - 15, hy - 13]], o.scarf || C.red, { seed: 6 }), straw: shape([[hx - 31, hy - 13], [hx - 17, hy - 17], [hx - 13, hy - 31], [hx + 13, hy - 31], [hx + 17, hy - 17], [hx + 31, hy - 13], [hx, hy - 9]], C.gold, { seed: 8 }) + line([[hx - 16, hy - 18], [hx, hy - 15], [hx + 16, hy - 18]], 4, { ink: C.red }) }, before = o.hat === 'straw';
  const ears = ear(hx - 9, hy - 16, E[0], -bend, 52, coat, s + 30) + ear(hx + 9, hy - 16, E[1], bend, 52, coat, s + 31);
  const head = shape([[hx - 14, hy - 19], [hx, hy - 21], [hx + 14, hy - 19], [hx + 23, hy - 5], [hx + 24, hy + 8], [hx + 14, hy + 18], [hx, hy + 20], [hx - 14, hy + 18], [hx - 24, hy + 8], [hx - 23, hy - 5]], coat, { seed: s + 40, line: 2.8 });
  const ex = 10.500, eye = q => o.eyes === 'shut' ? line([[hx + q * ex + fx - 4, hy - 1 + fy], [hx + q * ex + fx, hy + 2 + fy], [hx + q * ex + fx + 4, hy - 1 + fy]], 2) : (o.eyes === 'wide' ? shape(oval(hx + q * ex + fx, hy - 2 + fy, 5.500, 6.500, 0, 8), '#fff', { line: 1.700, off: [0, 0] }) : '') + dot(hx + q * ex + fx + look[0] * 1.500, hy - 1 + fy + look[1], 2.500, INK, 3.500);
  const mx = hx + fx * 1.15, my = hy + 6 + fy, face = dot(hx - 16 + fx * 0.5, hy + 8 + fy, 4.600, C.pink, 3.600) + dot(hx + 16 + fx * 0.5, hy + 8 + fy, 4.600, C.pink, 3.600) + eye(-1) + eye(1) + P(poly(spline([[mx - 3.800, my - 2], [mx + 3.800, my - 2], [mx, my + 2.600]], true)), C.red) + (o.mouth === 'o' ? shape(oval(mx, my + 7.500, 3.200, 3.800, 0, 7), C.rust, { line: 1.500 }) : line([[mx, my + 2], [mx, my + 5]], 1.600) + (o.mouth === 'grit' ? line([[mx - 5, my + 7], [mx, my + 6], [mx + 5, my + 7]], 1.900) : line([[mx - 6, my + 4.500], [mx - 3, my + 7], [mx, my + 5], [mx + 3, my + 7], [mx + 6, my + 4.500]], 1.700)))
    + strokes([[hx - 20 + fx, my + 1, hx - 32 + fx, my - 2], [hx - 20 + fx, my + 4, hx - 31 + fx, my + 6], [hx + 20 + fx, my + 1, hx + 32 + fx, my - 2], [hx + 20 + fx, my + 4, hx + 31 + fx, my + 6]], 1.100);
  const tail = o.back ? '' : shape(oval(turn(-24, -24)[0], -24, 6.500, 6, 0, 8), C.cream, { seed: s + 50, line: 2 });
  return { back: tail + legs, trunk, arms: [arm(0), arm(1)], head: (before ? ears + head + hats.straw : ears + head + (hats[o.hat] || '')) + face };
}
const draw = r => r.back + r.trunk + r.arms[0] + r.arms[1] + r.head;

root.S88TapeInk = { INK, PAPER, C, spline, poly, brush, shape, line, oval, dot, strokes, limb, rabbit, draw, wob, hash };
})(window);
