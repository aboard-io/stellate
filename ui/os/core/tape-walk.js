// THE RABBITS' WALKS (docs/TAPE-MOUNTAIN.md): the way from one place to another over the mountain's real ground, round what
// stands in it, at a rabbit's pace: slower uphill, slower still behind a cart, and held back down the other side. A walk is
// rows of [seconds, x, y, the way it faces]; the engine follows them (src/stellate88/TapeWalk.h), and so does the picture.
//   way(from, to, solids) -> [[x, y], ...]            round the solids { x, y, r }
//   walk(hill, from, to, { cart, solids, after }) -> rows      from { x, y, turn }
//   push(hill, cart, places, rabbit, { solids, round }) -> { cart, rabbit, lead, loop }   who fetches it, turns it and pushes it on
//   behind(cart) -> { x, y, turn }                    where a rabbit stands to push
//   at(leg, t) -> { x, y, turn }                      as the engine has it
// Centimetres and seconds; turn in degrees from x towards y. Pure. Defines window.S88TapeWalk.
(function (root) {
'use strict';
const G = /** @type {any} */ (root.S88TapeGround || (typeof require !== 'undefined' ? require('./tape-ground.js') : null));
const HOP = 105, PUSH = 62, LEAST = 14, HASTE = 110, SPIN = 110, HOPSPIN = 420, HANDLE = 50, MOST = 120; // cm/s, cm/s each second, degrees/s
const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v)), r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10, r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000;
const DEG = 180 / Math.PI, nearer = (/** @type {number} */ a) => a - 360 * Math.round(a / 360);
/** the bearing from one place to another, in degrees @param {number[]} a @param {number[]} b */
const bearing = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * DEG;
const behind = (/** @type {any} */ c) => ({ x: r1(c.x - Math.cos(c.turn / DEG) * HANDLE), y: r1(c.y - Math.sin(c.turn / DEG) * HANDLE), turn: c.turn });
/** what it costs to go so steeply: up, in proportion to the slope; down, a cart is held back @param {number} slope @param {boolean} cart */
const pace = (slope, cart) => clamp((cart ? PUSH : HOP) / (1 + (slope > 0 ? (cart ? 3.2 : 1.8) * slope : (cart ? 1.6 : 0.4) * -slope)), LEAST, 150);

/** the nearest place that is in nothing @param {number[]} p @param {any[]} solids */
function clear(p, solids) {
  let [x, y] = p;
  for (let pass = 0; pass < 8; ++pass) { let hit = false; for (const s of solids) { const d = Math.hypot(x - s.x, y - s.y); if (d < s.r) { hit = true; const k = d > 1e-6 ? s.r / d : 0; if (k) { x = s.x + (x - s.x) * k * 1.001; y = s.y + (y - s.y) * k * 1.001; } else x = s.x + s.r; } } if (!hit) break; }
  return [x, y];
}
/** @param {number[]} a @param {number[]} b @param {any[]} solids @param {number} [deep] @returns {number[][]} */
function way(a, b, solids, deep = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1 || deep > 7) return [a, b];
  /** @type {any} */ let first = null;
  for (const s of solids) { const t = ((s.x - a[0]) * dx + (s.y - a[1]) * dy) / l; if (t <= 0 || t >= l) continue; const off = ((s.x - a[0]) * dy - (s.y - a[1]) * dx) / l; if (Math.abs(off) < s.r - 0.5 && (!first || t < first.t)) first = { s, t, off }; }
  if (!first) return [a, b];
  // past the first one on the side that is shorter, and the rest from there
  const { s, off } = first, side = off >= 0 ? 1 : -1, out = s.r * 1.12, m = clear([s.x - dy / l * out * side, s.y + dx / l * out * side], solids);
  if (Math.hypot(m[0] - a[0], m[1] - a[1]) < 2 || Math.hypot(m[0] - b[0], m[1] - b[1]) < 2) return [a, b];
  return [...way(a, m, solids, deep + 1), ...way(m, b, solids, deep + 1).slice(1)];
}
/** corners walked round, not turned on @param {number[][]} p */
const eased = p => { if (p.length < 3) return p; let q = p; for (let pass = 0; pass < 2; ++pass) { const o = [q[0]]; for (let i = 0; i + 1 < q.length; ++i) { const a = q[i], b = q[i + 1]; if (i) o.push([a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22]); if (i + 2 < q.length) o.push([a[0] * 0.22 + b[0] * 0.78, a[1] * 0.22 + b[1] * 0.78]); } o.push(q[q.length - 1]); q = o; } return q; };

/** turned on the spot, rows added @param {number[][]} rows @param {number} to @param {number} spin */
const turned = (rows, to, spin) => { const [t, x, y, a] = rows[rows.length - 1], d = nearer(to - a), n = Math.max(1, Math.ceil(Math.abs(d) / 30)); if (Math.abs(d) < 1) { rows[rows.length - 1][3] = a + d; return; } for (let i = 1; i <= n; ++i) rows.push([t + Math.abs(d) * i / n / spin, x, y, a + d * i / n]); };
/** the walk itself, from the last row on @param {number[][]} rows @param {any} hill @param {number[]} to @param {{ cart?: boolean, solids?: any[], most?: number }} o */
function go(rows, hill, to, o) {
  const last = rows[rows.length - 1], from = [last[1], last[2]], p = eased(way(from, clear(to, o.solids || []), o.solids || [])), cart = !!o.cart;
  const L = [0]; for (let i = 1; i < p.length; ++i) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const all = L[L.length - 1]; if (all < 0.5) return;
  const point = (/** @type {number} */ d) => { let i = 1; while (i < L.length - 1 && L[i] < d) ++i; const f = L[i] > L[i - 1] ? clamp((d - L[i - 1]) / (L[i] - L[i - 1]), 0, 1) : 0; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f]; };
  // close together where it sets off and stops, so it does neither at once
  const n = clamp(Math.ceil(all / 28), 1, (o.most || MOST) - 10), at = [0]; for (const e of [2, 7, 16]) if (e < all / 2) at.push(e); for (let i = 1; i < n; ++i) { const d = all * i / n; if (d > 24 && d < all - 24) at.push(d); } for (const e of [16, 7, 2]) if (e < all / 2) at.push(all - e); at.push(all);
  turned(rows, bearing(from, point(Math.min(all, 12))), cart ? SPIN : HOPSPIN);
  let t = rows[rows.length - 1][0], a = rows[rows.length - 1][3], was = from, z = G.ground(hill, from[0], from[1]);
  for (let i = 1; i < at.length; ++i) {
    const q = point(at[i]), d = at[i] - at[i - 1], z1 = G.ground(hill, q[0], q[1]), mid = (at[i] + at[i - 1]) / 2, slope = (z1 - z) / Math.max(d, 1), v = Math.min(pace(slope, cart), Math.sqrt(2 * HASTE * Math.max(0.6, Math.min(mid, all - mid))));
    t += Math.hypot(d, z1 - z) / v; a += nearer(bearing(was, q) - a); rows.push([t, q[0], q[1], a]); was = q; z = z1;
  }
}
const fine = (/** @type {number[][]} */ rows) => rows.map(r => [r3(r[0]), r1(r[1]), r1(r[2]), r1(r[3])]);
/** @param {any} hill @param {any} from @param {number[]} to @param {any} [o] */
function walk(hill, from, to, o = {}) { const rows = [[0, from.x, from.y, from.turn || 0]]; if (o.after) rows.push([o.after, from.x, from.y, from.turn || 0]); go(rows, hill, to, { cart: o.cart, solids: o.solids, most: o.most }); return fine(rows); }

/** a round: from one to the next and back to the first, for ever; each stays a moment where it gets to @param {any} hill @param {any} from @param {number[][]} places @param {any} [o] */
function round(hill, from, places, o = {}) {
  const rows = [[0, from.x, from.y, from.turn || 0]], most = Math.floor(MOST / (places.length + 1)); let k = 0;
  for (const p of [...places, [from.x, from.y]]) { go(rows, hill, p, { cart: o.cart, solids: o.solids, most }); const e = rows[rows.length - 1]; if (o.rest) rows.push([e[0] + o.rest(k), e[1], e[2], e[3]]); ++k; }
  turned(rows, from.turn || 0, o.cart ? SPIN : HOPSPIN); const e = rows[rows.length - 1], first = rows[0]; e[1] = first[1]; e[2] = first[2];
  return { rows: fine(rows), lead: 0, loop: Math.max(1, r3(e[0])) };
}
/** @param {any} hill @param {any} cart @param {number[][]} places one, or a round of them @param {any} rabbit @param {{ solids?: any[], round?: boolean, most?: number }} [o] */
function push(hill, cart, places, rabbit, o = {}) {
  const start = { x: cart.x, y: cart.y, turn: cart.turn || 0 }, mine = [...(o.solids || []), { x: cart.x, y: cart.y, r: HANDLE - 6 }], near = Math.hypot(rabbit.x - behind(start).x, rabbit.y - behind(start).y) < 4;
  const fetch = near ? [[0, behind(start).x, behind(start).y, start.turn]] : walk(hill, rabbit, [behind(start).x, behind(start).y], { solids: mine }); if (!near) turned(fetch, start.turn, HOPSPIN);
  const lead = fetch[fetch.length - 1][0], rows = [[lead, start.x, start.y, start.turn]], loops = !!o.round, list = loops ? [...places, [cart.x, cart.y]] : places, most = Math.floor(MOST * (loops ? 0.8 : 1) / list.length);
  for (const p of list) go(rows, hill, p, { cart: true, solids: o.solids, most });
  if (loops) { turned(rows, start.turn, SPIN); const e = rows[rows.length - 1]; e[1] = start.x; e[2] = start.y; }
  const end = rows[rows.length - 1][0], paws = rows.map(r => { const q = behind({ x: r[1], y: r[2], turn: r[3] }); return [r[0], q.x, q.y, r[3]]; });
  const whole = fetch[fetch.length - 1][3] - rows[0][3], base = fetch.map(r => [r[0], r[1], r[2], r[3] - whole]); // (whole turns: the two run on from each other)
  return { cart: fine(lead > 0 ? [[0, start.x, start.y, start.turn], ...rows] : rows), rabbit: fine([...base.slice(0, -1), ...paws]), lead: loops ? r3(lead) : 0, loop: loops ? Math.max(1, r3(end - lead)) : 0 };
}
/** @param {{ rows: number[], lead?: number, loop?: number }} leg @param {number} t */
function at(leg, t) {
  const R = leg.rows, n = R.length / 4, lead = leg.lead || 0; if (leg.loop && t > lead) t = lead + (t - lead) % leg.loop; let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R[m * 4] <= t) lo = m; else hi = m - 1; }
  const a = lo * 4, b = Math.min(n - 1, lo + 1) * 4, f = R[b] > R[a] ? clamp((t - R[a]) / (R[b] - R[a]), 0, 1) : 0; return { x: R[a + 1] + (R[b + 1] - R[a + 1]) * f, y: R[a + 2] + (R[b + 2] - R[a + 2]) * f, turn: R[a + 3] + (R[b + 3] - R[a + 3]) * f, moves: f > 0 && f < 1 && (R[b + 1] !== R[a + 1] || R[b + 2] !== R[a + 2]) };
}
root.S88TapeWalk = { HANDLE, HOP, PUSH, pace, way, clear, walk, round, push, behind, at, nearer };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88TapeWalk;
})(/** @type {any} */ (typeof window !== 'undefined' ? window : globalThis));
