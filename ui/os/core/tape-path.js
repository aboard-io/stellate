// THE TAPE TABLE's path (docs/TAPE-TABLE.md): a closed loop of tape pulled tight round what stands on the table, and hung over
// it. The posts and logs are circles seen from above. The table remembers how the tape is threaded, table.way: every place it
// bends, in order, each a thing and the side it passes it on. Pulled tight, that order is the whole of its shape.
//   A tape goes through nothing, itself least of all. A loop pulled tight round posts can only cross itself if a post has gone
//   through it, so that is what is watched: whatever is moved is walked there from where it was (change()), in steps so short
//   that nothing is missed. On the way a stretch that meets a post bends round it, on top of the tape already there, and one no
//   longer held springs straight. What two layers press on each other, on a post, is where they rub (rubs).
//   Heights: a thing holds the tape at its own height (z), and between two it climbs evenly along its way, round whatever it
//   passes: on upright rounds that is the shortest line. Tape may pass over other tape and over a low post, with room between.
//   Two stretches that would meet in the air have nothing to slide round, so what is moved stops there. What hangs from the
//   ceiling has a rod over it, and nothing passes over that. A weight hangs in the tape, so never higher than the tape would run
//   without it. A free length that hangs sags by its own weight: w L^2 / 8T, a shallow parabola.
//
//   solve(table) -> { length, parts, at, side, touch, more, visits, rubs }   at[k]: how far round the loop thing k holds the tape, 0..1
//   point(path, s) -> { x, y, z, ux, uy, k }               the place s of the loop, the way the tape runs there, what it lies on
//   nearest(path, x, y, z) -> { s, d }                     the place nearest to a point (near that height, if given), and how far that is
//   thread(table) -> the table with its tape strung afresh, by its things' places (at) and sides, and untangled: where two
//     stretches cross, the part between them is run the other way about, until none do.
//   change(was, is, most) -> the table is, as it can come to be from was; null: it cannot. sound(table): its way is a true one
//   carry(was, is, s) -> the place on a changed path of what stood at s: as far along the tape from the same bend
//   clear(table, was) -> the table with no head, magnet or marble in anything else (null: no room). clashes(table): the pairs that are
//   stretch(table, length) -> the table's things moved apart or together about their middle until the path is that long
//   zigzag(table, length, folds) -> with posts added that the tape goes out to and back, until it is that long
// A unit is a centimetre: a path is as long as its tape, and the tape's length over its speed is the time of a lap.
// The commands and the picture both read it, so what is drawn is what is heard. Pure. Defines window.S88TapePath.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const TAU = Math.PI * 2, LOGS = ['PINE', 'BIRCH', 'OAK', 'SANDPAPER', 'STONE', 'GLASS', 'FELT', 'IRON', 'TIN', 'ICE', 'HONEY'], HANGS = ['HOOK', 'PULLEY', 'WEIGHT'], WRAPS = ['POST', ...LOGS, 'CAM', 'ARM', 'ROLLER', ...HANGS];
/** @typedef {{ kind: string, x?: number, y?: number, z?: number, r?: number, at?: number, side?: number, press?: number, swing?: number, off?: number | boolean }} Thing */
/** @typedef {{ kind: string, at?: number, swing?: number, off?: number | boolean }} Head */
/** @typedef {{ things: Thing[], heads?: Head[], way?: number[], start?: number }} TableLike */
/** @typedef {{ x: number, y: number, r: number, z: number, hang: boolean, low: number, top: number }} Round */
/** @typedef {{ k: number, s: number, own: boolean, l: number, id: number, arc: number, dir: number }} Bend */
/** @typedef {{ D: (Round | null)[], V: Bend[], ids: number, slack?: number }} State */
/** @typedef {[number, number, number, number, number, number, number]} Straight */
/** @typedef {{ deep: number, i: number, k: number, s: number, hang: boolean }} ThroughHit */
/** @typedef {{ arc: true, k: number, cx: number, cy: number, r: number, side?: number, a: number, turn: number, from: number, len: number, z0: number, z1: number, layer?: number, hang?: boolean, sag?: number, low?: number }} ArcPart */
/** @typedef {{ arc: false, k: number, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, from: number, len: number, hung?: number, sag?: number, low?: number }} LinePart */
/** @typedef {ArcPart | LinePart} PathPart */
/** @typedef {{ id: number, k: number, s: number, l: number, own: boolean, i: number, from: number, len: number, begins: number, arc: number, at: number }} Visit */
/** @typedef {{ k: number, at: number, on: number, len: number, press: number, dir: number, face: number }} Rub */
/** @typedef {{ length: number, parts: PathPart[], at: number[], side: number[], more: { k: number, at: number }[], touch: boolean[], visits: Visit[], rubs: Rub[], pull?: number }} SolvedPath */
/** @typedef {{ x0: number, y0: number, x1: number, y1: number, r: number, off: number, z: number, lo: number, hi: number }} Body */
/** @param {Thing | Head | null | undefined} t */
const wraps = t => !!t && WRAPS.includes(t.kind), hangs = (/** @type {Thing | Head | null | undefined} */ t) => !!t && HANGS.includes(t.kind);
const turn = (/** @type {number} */ a) => ((a % TAU) + TAU) % TAU, near = (/** @type {number} */ a) => a - TAU * Math.round(a / TAU);
/** how thick each thing is, unless it says @type {Record<string, number>} */
const SIZE = { POST: 2.2, PINE: 6, BIRCH: 4.5, OAK: 7, SANDPAPER: 5, STONE: 6, GLASS: 4, FELT: 6, IRON: 5, TIN: 5, ICE: 6, HONEY: 5, MARBLE: 1.7, CAM: 4.5, ARM: 2.6, ROLLER: 2.6, HOOK: 1, PULLEY: 2.6, WEIGHT: 2.6 }; // (and src/stellate88/StudioTape.cpp's SIZES)
/** what lies loose on the floor */
const FREE = ['MARBLE'], free = (/** @type {Thing | Head | null | undefined} */ t) => !!t && FREE.includes(t.kind);
const radius = (/** @type {Thing} */ t) => t.r || SIZE[t.kind] || 2;
// THICK: how far apart two layers lie (the tape itself is a fiftieth of that). MID: the middle of the tape on a plain post, over
// the floor; TALL: how tall the tape is. APART: the floor kept between two things, for the tape to go through
const THICK = 0.05, MID = 5.3, TALL = 5.4, APART = 1.5, OVER = TALL + 0.4;
const height = (/** @type {Thing} */ t) => (t.z != null && t.z > 0 ? t.z : MID);
// how tight the tape is, in grams: its own drag, and what a weight in it adds. DENSE: what a centimetre of it weighs
const PULL = 30, HEAVY = 110, DENSE = 0.0044, pull = (/** @type {Thing[]} */ things) => PULL + Math.max(0, ...things.map(t => (t && t.kind === 'WEIGHT' ? (t.press ?? 45) / 100 * HEAVY : 0)));
/** how far a free length sags in its middle, so long and so high at its ends: never to the floor */
const sagOf = (/** @type {number} */ l, /** @type {number} */ z0, /** @type {number} */ z1, by = PULL) => Math.max(0, Math.min(DENSE * l * l / (8 * by), 0.7 * ((z0 + z1) / 2 - MID)));

// ---------------------------------------------------------------- the tape on its rounds
// A state is { D: each thing as a round (null: nothing the tape goes round), V: the bends in order }. A bend: k its thing, s the
// side (1: the thing is on the left), own: the thing holds the tape there at its height, l: how many layers lie under it, arc
const ROD = 1e4; // (what hangs goes up to the ceiling)
/** @param {Thing} t @returns {Round} */
const roundOf = t => { const z = height(t), hang = hangs(t); return { x: +(t.x || 0), y: +(t.y || 0), r: hang ? 0 : radius(t), z, hang, low: hang ? z - (t.kind === 'WEIGHT' ? 22 : radius(t)) : 0, top: hang ? (t.kind === 'WEIGHT' ? z + radius(t) : ROD) : z + 4.4 }; };
const code = (/** @type {Bend} */ v) => v.k + (v.s < 0 ? 64 : 0) + (v.own ? 128 : 0) + 256 * v.l;
/** @param {State} T @param {number} k @returns {Round} */
const roundAt = (T, k) => { const d = T.D[k]; if (!d) throw new Error('missing round ' + k); return d; };
/** @param {Bend[]} V @param {number} i @returns {Bend} */
const bendAt = (V, i) => { const v = V[i]; if (!v) throw new Error('missing bend ' + i); return v; };
/** @param {TableLike} table @returns {State} */
const read = table => { const D = table.things.map(t => (wraps(t) ? roundOf(t) : null)); const way = (table.way || []).filter(n => typeof n === 'number'); return { D, V: way.map((n, i) => ({ k: n & 63, s: n & 64 ? -1 : 1, own: !!(n & 128), l: n >> 8, id: i, arc: NaN, dir: 0 })), ids: way.length }; };
/** @param {State} T @param {(Round | null)[]} [D] @returns {State} */
const copy = (T, D) => ({ D: D || T.D, V: T.V.map(v => ({ ...v })), ids: T.ids, ...(T.slack ? { slack: 1 } : {}) });
const wide = (/** @type {State} */ T, /** @type {Bend} */ v) => { const d = roundAt(T, v.k); return d.hang ? 0 : d.r + v.l * THICK; };
/** the ways the straights run and how far each bend goes round; a bend that was knows it may have come to less than nothing. How far any has turned @param {State} T */
function lay(T) {
  const { V } = T, m = V.length; let most = 0;
  for (let i = 0; i < m; ++i) { const a = bendAt(V, i), b = bendAt(V, (i + 1) % m), p = roundAt(T, a.k), q = roundAt(T, b.k), dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-6; a.dir = Math.atan2(dy, dx) - Math.asin(Math.max(-0.9999, Math.min(0.9999, (b.s * wide(T, b) - a.s * wide(T, a)) / d))); }
  for (let i = 0; i < m; ++i) {
    const v = bendAt(V, i), raw = v.s * (v.dir - bendAt(V, (i + m - 1) % m).dir), hang = roundAt(T, v.k).hang;
    if (hang) v.arc = near(raw); else if (Number.isNaN(v.arc)) { v.arc = turn(raw); if (v.arc > TAU - 0.02) v.arc -= TAU; } else { const by = near(raw - v.arc); most = Math.max(most, Math.abs(by)); v.arc += by; }
  }
  return most;
}
/** @param {State} T @param {Bend} v @param {number} a @returns {[number, number]} */
const foot = (T, v, a) => { const d = roundAt(T, v.k), r = wide(T, v) * v.s; return [d.x + Math.sin(a) * r, d.y - Math.cos(a) * r]; };
/** where on its round a bend begins, as an angle, and it goes on by its arc */
const begins = (/** @type {State} */ T, /** @type {number} */ i) => { const v = bendAt(T.V, i), a = bendAt(T.V, (i + T.V.length - 1) % T.V.length).dir; return v.s > 0 ? a - TAU / 4 : a + TAU / 4 - v.arc; };
/** how many layers lie on thing k at an angle, or anywhere along an arc from it */
const cover = (/** @type {State} */ T, /** @type {number} */ k, /** @type {number} */ from, arc = 0, /** @type {Bend | null} */ not = null) => { let n = 0; T.V.forEach((v, i) => { if (v.k !== k || v === not || v.arc <= 0) return; const b = begins(T, i); if (turn(from - b) <= v.arc + 1e-6 || turn(b - from) <= arc + 1e-6) n = Math.max(n, v.l + 1); }); return n; };
/** how many a straight that goes by at an angle, so far from the middle, would have to go over: those it would else cut into */
const piled = (/** @type {State} */ T, /** @type {number} */ k, /** @type {number} */ a, /** @type {number} */ off) => { let n = 0; T.V.forEach((v, i) => { if (v.k !== k || v.arc <= 0 || v.l < n) return; const w = wide(T, v), g = off < w ? Math.acos(off / w) : 0, b = begins(T, i); if (turn(a - g - b) <= v.arc || turn(b - a + g) <= 2 * g + 1e-6) n = v.l + 1; }); return n; };
/** the layers in their order, with none missing @param {State} T */
function heap(T) {
  /** @type {Map<number, number[]>} */ const on = new Map(); T.V.forEach((v, i) => { const l = on.get(v.k); if (l) l.push(i); else on.set(v.k, [i]); });
  for (const l of on.values()) { if (l.length < 2) { const l0 = l[0]; if (l0 !== undefined) bendAt(T.V, l0).l = 0; continue; } l.sort((a, b) => bendAt(T.V, a).l - bendAt(T.V, b).l || bendAt(T.V, b).arc - bendAt(T.V, a).arc); l.forEach((i, n) => { const v = bendAt(T.V, i), b = begins(T, i); let up = 0; for (let q = 0; q < n; ++q) { const lq = l[q]; if (lq === undefined) continue; const w = bendAt(T.V, lq), c = begins(T, lq); if (turn(b - c) <= w.arc || turn(c - b) <= v.arc) up = Math.max(up, w.l + 1); } v.l = up; }); }
}
/** how high the tape is at the ends of each bend: [in, out], or null when all of it is at one height @param {State} T @returns {[number, number][] | null} */
function heights(T) {
  const { V } = T, m = V.length, fixed = V.map((v, i) => (v.own ? i : -1)).filter(i => i >= 0), z = (/** @type {number} */ i) => roundAt(T, bendAt(V, i).k).z;
  const f0 = fixed[0];
  if (f0 === undefined || fixed.every(i => z(i) === z(f0))) return f0 !== undefined && z(f0) !== MID ? V.map(() => [z(f0), z(f0)]) : null;
  /** @type {[number, number][]} */
  const out = V.map(() => [0, 0]);
  const run = (/** @type {number} */ i) => { const a = bendAt(V, i), b = bendAt(V, (i + 1) % m), p = foot(T, a, a.dir), q = foot(T, b, a.dir); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  fixed.forEach((a, n) => {
    const b = fixed[(n + 1) % fixed.length] ?? a, za = z(a), zb = z(b); out[a] = [za, za]; let all = run(a); for (let i = (a + 1) % m; i !== b; i = (i + 1) % m) all += Math.max(0, bendAt(V, i).arc) * wide(T, bendAt(V, i)) + run(i);
    let d = run(a); for (let i = (a + 1) % m; i !== b; i = (i + 1) % m) { const vi = bendAt(V, i), l = Math.max(0, vi.arc) * wide(T, vi); out[i] = [za + (zb - za) * d / all, za + (zb - za) * (d + l) / all]; d += l + run(i); }
  });
  return out;
}
const lengthOf = (/** @type {State} */ T) => { // (of the tape: what climbs is longer than its shadow)
  const { V } = T, m = V.length, H = heights(T); let sum = 0;
  for (let i = 0; i < m; ++i) { const v = bendAt(V, i), w = bendAt(V, (i + 1) % m), p = foot(T, v, v.dir), q = foot(T, w, v.dir), l = Math.hypot(p[0] - q[0], p[1] - q[1]), b = Math.max(0, v.arc) * wide(T, v); const hi = H?.[i], hj = H?.[(i + 1) % m]; sum += hi && hj ? Math.hypot(l, hj[0] - hi[1]) + Math.hypot(b, hi[1] - hi[0]) : l + b; }
  return sum;
};
/** the straights: [x0, y0, x1, y1, z0, z1, how far it sags] @param {State} T @returns {Straight[]} */
const straights = T => { const H = heights(T), m = T.V.length; return T.V.map((v, i) => { const [a, b] = foot(T, v, v.dir), [c, d] = foot(T, bendAt(T.V, (i + 1) % m), v.dir); const z0 = H?.[i]?.[1] ?? MID, z1 = H?.[(i + 1) % m]?.[0] ?? MID; return [a, b, c, d, z0, z1, H && hung(T, i) ? sagOf(Math.hypot(c - a, d - b, z1 - z0), z0, z1) : 0]; }); };
const hung = (/** @type {State} */ T, /** @type {number} */ i) => !!(T.D[bendAt(T.V, i).k]?.hang || T.D[bendAt(T.V, (i + 1) % T.V.length).k]?.hang);
/** where two straights cross, seen from above: how much higher the first is there. NaN: they do not @param {Straight} a @param {Straight} b */
function above(a, b) {
  const ux = a[2] - a[0], uy = a[3] - a[1], vx = b[2] - b[0], vy = b[3] - b[1], w = ux * vy - uy * vx; if (Math.abs(w) < 1e-12) return NaN;
  const x = b[0] - a[0], y = b[1] - a[1], f = (x * vy - y * vx) / w, g = (x * uy - y * ux) / w; if (f <= 1e-9 || f >= 1 - 1e-9 || g <= 1e-9 || g >= 1 - 1e-9) return NaN;
  return a[4] + (a[5] - a[4]) * f - 4 * a[6] * f * (1 - f) - b[4] - (b[5] - b[4]) * g + 4 * b[6] * g * (1 - g);
}
/** every pair of stretches that cross, by the bends they come from, and which is over the other @param {State} T @returns {[number, number, number][]} */
function crossings(T) {
  const S = straights(T);
  /** @type {[number, number, number][]} */
  const out = [];
  const m = S.length;
  for (let i = 0; i < m; ++i) { const si = S[i]; if (!si) continue; for (let j = 0; j < i; ++j) { const sj = S[j]; if (!sj) continue; const h = above(si, sj); if (!Number.isNaN(h)) out.push([i, j, h]); } }
  return out;
}
/** and those that cross on a round: the tape under another leaves by going through it @param {State} T @returns {[number, number, number][]} */
function knots(T) {
  const { V } = T, m = V.length;
  /** @type {[number, number, number][]} */
  const out = [];
  /** @type {number[]} */
  const n = [];
  for (const v of V) n[v.k] = (n[v.k] || 0) + 1;
  for (let j = 0; j < m; ++j) { const w = bendAt(V, j); if ((n[w.k] || 0) > 1 && w.arc > 0) for (let i = 0; i < m; ++i) {
    const v = bendAt(V, i); if (v.k !== w.k || v.l <= w.l || v.arc <= 0) continue; const r = wide(T, w), a = Math.acos(r / wide(T, v)), b = begins(T, j), c = begins(T, i), in_ = (/** @type {number} */ x) => { const e = turn(x - c); return e > 0.004 && e < v.arc - 0.004; };
    if (in_(b - a) || in_(b + w.arc + a)) out.push(i > j ? [i, j, 0] : [j, i, 0]);
  } }
  return out;
}
const tangles = (/** @type {State} */ T, room = OVER) => { const l = crossings(T).filter(c => Math.abs(c[2]) < room); return l.length ? l : knots(T); };
/** the layers changed about where that undoes a knot @param {State} T */
function comb(T) {
  let bad = knots(T); for (let n = 0; bad.length && n < 40; ++n) {
    let done = false; for (const [i, j] of bad) { const l = T.V.map(v => v.l); bendAt(T.V, i).l = l[j] ?? 0; bendAt(T.V, j).l = l[i] ?? 0; heap(T); lay(T); const now = knots(T); if (now.length < bad.length) { bad = now; done = true; break; } T.V.forEach((v, q) => { v.l = l[q] ?? 0; }); lay(T); } if (!done) break;
  }
}
/** the deepest a straight goes into a thing it does not bend round, if any does @param {State} T @param {Straight[]} [S] @returns {ThroughHit | null} */
function through(T, S = straights(T)) {
  const { D, V } = T, m = V.length, H = S.some(e => e[4] !== MID || e[5] !== MID) ? heights(T) : null;
  /** @type {ThroughHit | null} */
  let what = null;
  for (let i = 0; i < m; ++i) {
    const si = S[i]; if (!si) continue;
    const [x0, y0, x1, y1, z0, z1, sag] = si, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy; if (l2 < 1e-9) continue; const l = Math.sqrt(l2), a = bendAt(V, i).k, b = bendAt(V, (i + 1) % m).k;
    for (let k = 0; k < D.length; ++k) {
      const d = D[k]; if (!d || k === a || k === b) continue; const f = ((d.x - x0) * dx + (d.y - y0) * dy) / l2; if (f <= 0 || f >= 1) continue;
      const off = ((d.y - y0) * dx - (d.x - x0) * dy) / l, r = d.hang ? HOOK : d.r; if (r + 2.5 <= Math.abs(off)) continue; const z = z0 + (z1 - z0) * f - 4 * sag * f * (1 - f); if (z + TALL / 2 <= d.low) continue;
      if (z - TALL / 2 >= d.top) { // (over the top of it, and clear of the tape that is on it)
        if (H) for (let j = 0; j < m; ++j) { const v = bendAt(V, j), hj = H[j], w = wide(T, v); if (!hj || v.k !== k || v.arc <= 0 || Math.abs(off) >= w || Math.max(hj[0], hj[1]) <= Math.min(z0, z1) - sag - OVER) continue; const g = Math.acos(Math.abs(off) / w), ang = Math.atan2(-off * dx, off * dy), c = begins(T, j); for (const e of [ang - g, ang + g]) { const u = turn(e - c); if (u > v.arc) continue; const x = d.x + Math.cos(e) * w, y = d.y + Math.sin(e) * w, q = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)), zz = z0 + (z1 - z0) * q - 4 * sag * q * (1 - q), p = v.s > 0 ? u / v.arc : 1 - u / v.arc; if (Math.abs(hj[0] + (hj[1] - hj[0]) * p - zz) < OVER - 0.05) what = { deep: 1e6, i, k, s: 1, hang: true }; } }
        continue;
      }
      const deep = r + THICK * piled(T, k, Math.atan2(-off * dx, off * dy), Math.abs(off)) - Math.abs(off); if (deep > (what ? what.deep : 1e-6)) what = { deep, i, k, s: off >= 0 ? 1 : -1, hang: d.hang };
    }
  }
  return what;
}
const HOOK = 1.2; // (how near other tape comes to what hangs)

/** the tape found again after its rounds have moved a little: what is no longer held springs straight, what is met is bent round.
 *  null: too far in one step to be sure, or something in the way @param {State} T @param {State | null} was @param {number} most how deep a thing may have come into the tape in the step @returns {State | null} */
function tighten(T, was, most) {
  const { V } = T; let first = true;
  for (let pass = 0; ; ++pass) {
    if (pass > 90) return null; const by = lay(T); if (first && by > 0.9) return null; first = false;
    let low = -1; for (let i = 0; i < V.length; ++i) { const vi = bendAt(V, i); if (vi.arc < -1e-9 && !roundAt(T, vi.k).hang && (low < 0 || vi.arc < bendAt(V, low).arc)) low = i; }
    if (low < 0) { const H = heights(T); if (H) low = V.findIndex((v, i) => { const hi = H[i]; return !v.own && !!hi && Math.min(hi[0], hi[1]) - TALL / 2 >= roundAt(T, v.k).top; }); } // (or slips off over the top)
    if (low >= 0) {
      const m = V.length; if (m <= 2) return null; const a = bendAt(V, (low + m - 1) % m), b = bendAt(V, (low + 1) % m); V.splice(low, 1);
      if (a.k === b.k) { if (a.s !== b.s || V.length <= 2) return null; a.arc += b.arc; a.own = a.own || b.own; a.l = Math.min(a.l, b.l); V.splice(V.indexOf(b), 1); }
      continue;
    }
    const e = through(T); if (!e) break; if (e.deep > most || e.hang || V.length >= 120) return null;
    const v = { k: e.k, s: e.s, own: false, l: 0, id: T.ids++, arc: 0, dir: 0 }, d = bendAt(V, e.i).dir; v.l = cover(T, e.k, v.s > 0 ? d - TAU / 4 : d + TAU / 4); V.splice(e.i + 1, 0, v);
  }
  heap(T); lay(T); for (const v of V) if (v.arc > TAU - 0.35 || v.l > 13) return null; // (no more than once round anything, nor so much on it that there is no way past)
  const S = T.D.some(d => d && (d.hang || d.z !== MID)), now = S || !was ? crossings(T) : [];
  if (now.some(c => Math.abs(c[2]) < OVER)) return null; if (was && !T.slack && V.length > 3 && tangles(T).length) { comb(T); if (tangles(T).length) return null; } // (two that landed at once: which is under)
  if (S && was && now.length) { const had = new Map(crossings(was).map(([i, j, h]) => [bendAt(was.V, i).id + ' ' + bendAt(was.V, j).id, h])); for (const [i, j, h] of now) { const key1 = bendAt(V, i).id + ' ' + bendAt(V, j).id, key2 = bendAt(V, j).id + ' ' + bendAt(V, i).id; const o = had.get(key1) ?? (had.has(key2) ? -(had.get(key2) || 0) : h); if (o * h < 0) return null; } }
  return T;
}
/** the rounds taken evenly from where they are to where they should be, and the tape with them, as far as it goes
 *  @param {State} T @param {(Round | null)[]} to @param {number} [longest] @returns {{T: State, all: boolean}} */
function walk(T, to, longest = Infinity) {
  const D0 = T.D, move = to.map((b, k) => { const a = D0[k]; return a && b ? Math.hypot(b.x - a.x, b.y - a.y) + Math.abs(b.r - a.r) : 0; }), rise = Math.max(0, ...to.map((b, k) => { const a = D0[k]; return a && b ? Math.abs(b.z - a.z) : 0; })), most = Math.max(...move, rise); if (!(most > 1e-9)) return { T, all: true };
  const at = (/** @type {number} */ u) => D0.map((a, k) => { const b = to[k]; if (!a || !b || (!move[k] && a.z === b.z)) return b || a; const m = (/** @type {number} */ p, /** @type {number} */ q) => (u >= 1 ? q : p + (q - p) * u); return { ...b, x: m(a.x, b.x), y: m(a.y, b.y), r: m(a.r, b.r), z: m(a.z, b.z), low: m(a.low, b.low), top: m(a.top, b.top) }; });
  const long0 = Number.isFinite(longest) ? Math.max(longest, lengthOf(T)) : Infinity; let u = 0;
  while (u < 1) {
    // how far nothing can happen: no thing nearer to a straight than what the two may move towards each other
    let step = Math.min(1 - u, rise > 0 ? 2 / rise : 1); const S = straights(T), m = S.length;
    for (let i = 0; i < m; ++i) {
      const si = S[i]; if (!si) continue;
      const [x0, y0, x1, y1] = si, a = bendAt(T.V, i).k, b = bendAt(T.V, (i + 1) % m).k, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, l = Math.sqrt(l2), ma = move[a] ?? 0, mb = move[b] ?? 0; if (ma + mb > 0) step = Math.min(step, Math.max(0.25 * l, 0.25) / (ma + mb));
      for (let k = 0; k < T.D.length; ++k) {
        const d = T.D[k], mk = move[k] ?? 0; if (!d || k === a || k === b || !(ma + mb + mk > 0)) continue; const f = l2 > 0 ? Math.max(0, Math.min(1, ((d.x - x0) * dx + (d.y - y0) * dy) / l2)) : 0;
        const gap = Math.hypot(d.x - x0 - dx * f, d.y - y0 - dy * f) - Math.max(d.r, HOOK), by = mk + 1.4 * ((1 - f) * ma + f * mb) + 14 * (ma + mb) / (l + 14); if (by > 0) step = Math.min(step, Math.max(gap * 0.85, 0.3) / by);
      }
    }
    for (;;) {
      const v = u + step >= 1 - 1e-12 ? 1 : u + step, next = tighten(copy(T, at(v)), T, 0.7);
      if (next && (long0 === Infinity || lengthOf(next) <= long0 + 1e-6)) { T = next; u = v; break; }
      step /= 2; if (step * most < 0.01) return { T, all: false };
    }
  }
  return { T, all: true };
}
// ---------------------------------------------------------------- strung afresh
/** @template {TableLike} TB @param {TB} table @returns {(TB & { way: number[], start: number }) | null} */
function thread(table) {
  const things = table.things.slice();
  /** @type {number[]} */
  const on = things.map((t, k) => (wraps(t) ? k : -1)).filter(k => k >= 0);
  /** @type {Thing[]} */
  const down = [];
  for (const k of on) { const tk = things[k]; if (!tk) continue; const p = berth(tk, down.filter(o => hangs(o) === hangs(tk)), APART); if (!p) return null; if (p.x !== tk.x || p.y !== tk.y) things[k] = { ...tk, ...p }; const cur = things[k]; if (cur) down.push(cur); }
  if (on.length < 2) return { ...table, things, way: [], start: 0 };
  const D = things.map(t => (wraps(t) ? roundOf(t) : null));
  const atOf = (/** @type {number} */ idx) => things[idx]?.at || 0;
  let order = on.slice().sort((a, b) => atOf(a) - atOf(b) || a - b);
  /** @type {Map<number, number>} */
  const side = new Map(on.map(k => [k, (things[k]?.side ?? 1) < 0 ? -1 : 1]));
  const lead = order[0];
  /** @param {number[]} list @returns {State | null} */
  const string = list => { // round each in turn, on its side, or on its other if that is nearly a whole turn; and round what lies between
    /** @type {State} */ const T = { D, V: list.map((k, i) => ({ k, s: side.get(k) || 1, own: true, l: 0, id: i, arc: NaN, dir: 0 })), ids: list.length };
    const again = () => { for (const v of T.V) v.arc = NaN; lay(T); };
    const bad = (/** @type {Bend} */ v) => v.arc > Math.PI * 1.5 && !D[v.k]?.hang;
    again();
    for (let n = 0; n < 2 * list.length; ++n) { if (!T.V.length) break; const w = T.V.reduce((a, b) => (bad(b) && b.arc > (bad(a) ? a.arc : 0) ? b : a)); if (!bad(w)) break; const was = w.arc; w.s = -w.s; again(); if (w.arc >= was) { w.s = -w.s; again(); break; } }
    for (let n = 0; n < 200; ++n) {
      const low = T.V.findIndex(v => (v.arc < 0 || bad(v)) && !D[v.k]?.hang); if (low >= 0) { if (T.V.length <= 2) return null; T.V.splice(low, 1); const m = T.V.length, a = bendAt(T.V, (low + m - 1) % m), b = bendAt(T.V, low % m); if (a.k === b.k) { if (a.s !== b.s || m <= 2) return null; a.own = a.own || b.own; T.V.splice(low % m, 1); } again(); continue; }
      const e = through(T); if (!e) break; if (e.hang || T.V.length > 110) return null; T.V.splice(e.i + 1, 0, { k: e.k, s: e.s, own: false, l: 0, id: T.ids++, arc: NaN, dir: 0 }); again(); const v = bendAt(T.V, e.i + 1); if (v.arc > Math.PI * 1.5) { v.s = -v.s; again(); } if (n > 190) return null;
    }
    for (let n = 0; n < 4; ++n) { heap(T); again(); } comb(T); return T;
  };
  const good = (/** @type {State | null} */ T) => !!T && !tangles(T).length && T.V.every(v => v.arc < TAU - 0.35) && !through(T);
  let T = string(order);
  for (let n = 0; T && n < 60; ++n) { // (the part between the two is run the other way about)
    const tg = tangles(T), t0 = tg[0];
    if (!t0) break;
    const [i, j] = t0, own = T.V.map((v, q) => (v.own ? q : -1)).filter(q => q >= 0), a = own.filter(q => q <= j).length, b = own.filter(q => q <= i).length; if (b - a < 1) break; const mid = order.slice(a, b).reverse(); if (mid.length < 2 || mid.length > order.length - 2) { const k = mid.length < 2 ? mid[0] : order[b % order.length]; if (k !== undefined) side.set(k, -(side.get(k) || 1)); } order = [...order.slice(0, a), ...mid, ...order.slice(b)]; T = string(order);
  }
  if (!good(T)) { // (or round about their middle, each on the side it stands)
    const cx = on.reduce((n, k) => n + (things[k]?.x || 0), 0) / on.length, cy = on.reduce((n, k) => n + (things[k]?.y || 0), 0) / on.length, ang = (/** @type {number} */ k) => Math.atan2((things[k]?.y || 0) - cy, (things[k]?.x || 0) - cx); order = on.slice().sort((p, q) => ang(p) - ang(q));
    order.forEach((k, i) => { const pk = order[(i + order.length - 1) % order.length], qk = order[(i + 1) % order.length], p = pk !== undefined ? things[pk] : undefined, q = qk !== undefined ? things[qk] : undefined, t = things[k]; if (p && q && t) side.set(k, ((t.x || 0) - (p.x || 0)) * ((q.y || 0) - (t.y || 0)) - ((t.y || 0) - (p.y || 0)) * ((q.x || 0) - (t.x || 0)) >= 0 ? 1 : -1); }); T = string(order);
    if (!good(T)) { order.forEach(k => side.set(k, 1)); T = string(order); } // (or as a band goes round them all)
    if (!good(T)) T = band(D, on);
  }
  if (!T) return null; const first = T.V.findIndex(v => v.k === lead && v.own); if (first > 0) T.V.push(...T.V.splice(0, first)); T.V.forEach((v, i) => { v.id = i; });
  return write(table, things, T, 0);
}
/** the tape round the outside of them all @param {(Round | null)[]} D @param {number[]} on @returns {State | null} */
function band(D, on) {
  const at = (/** @type {number} */ k) => { const d = D[k]; if (!d) throw new Error('missing round ' + k); return d; };
  if (!on.length) return null;
  let k = on.reduce((a, b) => (at(b).y - at(b).r < at(a).y - at(a).r ? b : a)), way = 0; const V = [k];
  for (let n = 0; n < on.length * 2; ++n) { let best = -1, least = Infinity, dir = 0; for (const j of on) if (j !== k) { const dx = at(j).x - at(k).x, dy = at(j).y - at(k).y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - Math.asin(Math.max(-1, Math.min(1, (at(j).r - at(k).r) / d))), e = turn(a - way + 1e-9); if (e < least) { least = e; best = j; dir = a; } } if (best < 0 || best === V[0]) break; V.push(best); k = best; way = dir; }
  if (V.length < 2) return null; /** @type {State} */ const T = { D, V: V.map((v, i) => ({ k: v, s: 1, own: true, l: 0, id: i, arc: NaN, dir: 0 })), ids: V.length }; lay(T); return tighten(T, null, 1e9);
}
/** a state put into its table: the way, and each thing's place and side as the tape finds them (off: it stands by itself)
 *  @template {TableLike} TB @param {TB} table @param {Thing[]} things @param {State} T @param {number} start @returns {TB & { way: number[], start: number }} */
function write(table, things, T, start) {
  const out = { ...table, things, way: T.V.map(code), start }, p = solve(out);
  out.things = things.map((t, k) => { if (!wraps(t)) return t; const { off, ...is } = t; void off; return p.touch[k] ? { ...is, at: fine(p.at[k] ?? 0), side: p.side[k] ?? 1 } : { ...is, off: 1 }; }); return out;
}
/** whether a table's way is one its tape can lie in @param {TableLike} table */
function sound(table) {
  if (!Array.isArray(table.way) || table.way.length < 2) return false; const T = read(table), m = T.V.length; if (T.V.some((v, i) => !T.D[v.k] || v.k === bendAt(T.V, (i + 1) % m).k)) return false;
  for (let i = 0; i < T.D.length; ++i) for (let j = 0; j < i; ++j) { const a = T.D[i], b = T.D[j]; if (a && b && a.hang === b.hang && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + APART - 0.1) return false; }
  lay(T); if (T.V.some(v => !T.D[v.k]?.hang && (v.arc < -0.02 || v.arc > TAU - 0.3))) return false; const e = through(T); return !(e && e.deep > 0.02) && !tangles(T, OVER - 0.01).length;
}

// ---------------------------------------------------------------- moved by hand
/** a thing taken over the floor to a place, round what stands in its way, the tape with it @param {State} T @param {number} k @param {Round} to @param {number} longest @returns {State} */
function bring(T, k, to, longest) {
  const r = (/** @type {Round} */ d) => (d.hang ? 2.6 : d.r), me = () => roundAt(T, k);
  /** @type {{ x: number, y: number, r: number }[]} */
  const others = [];
  T.D.forEach((d, i) => {
    if (d && i !== k && (to.hang || d.hang ? to.low < d.top + 1 && to.top > d.low - 1 : true)) others.push({ x: d.x, y: d.y, r: r(d) + r(to) + APART });
  });
  const go = (/** @type {Partial<Round>} */ p) => { const D = T.D.slice(); D[k] = { ...me(), ...p }; const got = walk(T, D, longest); T = got.T; return got.all; };
  if (to.r !== me().r) { const free = Math.min(to.r, ...others.map(o => Math.hypot(o.x - me().x, o.y - me().y) - (o.r - r(to)))); if (!go({ r: to.r > me().r ? Math.max(me().r, free) : to.r })) return T; for (const o of others) o.r += me().r - to.r; }
  if (to.z !== me().z && !go({ z: to.z, low: to.low, top: to.top })) return T;
  for (let n = 0; n < 400; ++n) {
    const p = me(), dx = to.x - p.x, dy = to.y - p.y, l = Math.hypot(dx, dy); if (l < 1e-6) break; const ux = dx / l, uy = dy / l; let far = l;
    /** @type {{ x: number, y: number, r: number } | null} */
    let hit = null;
    for (const o of others) { const x = o.x - p.x, y = o.y - p.y, a = x * ux + y * uy, h2 = o.r * o.r - (x * x + y * y - a * a); if (a <= 1e-6 || h2 <= 1e-6) continue; const d = Math.max(0, a - Math.sqrt(h2)); if (d < far) { far = d; hit = o; } }
    if (far > 1e-3) { if (!go({ x: p.x + ux * far, y: p.y + uy * far })) break; if (!hit) break; continue; }
    if (!hit) break;
    // it stands against something: round it, the shorter way, until it can go straight on, or is held
    const a = Math.atan2(p.y - hit.y, p.x - hit.x), way = ux * -Math.sin(a) + uy * Math.cos(a) >= 0 ? 1 : -1, left = Math.hypot(to.x - hit.x, to.y - hit.y), b = near(Math.atan2(to.y - hit.y, to.x - hit.x) - a), by = Math.min(0.12, left <= hit.r ? Math.abs(b) : Infinity); if (by < 1e-4) break;
    const q = { x: hit.x + Math.cos(a + way * by) * (hit.r + 1e-4), y: hit.y + Math.sin(a + way * by) * (hit.r + 1e-4) }; if (others.some(o => o !== hit && Math.hypot(q.x - o.x, q.y - o.y) < o.r - 1e-6) || Math.hypot(to.x - q.x, to.y - q.y) >= l - 1e-7) break; if (!go(q)) break;
  }
  return T;
}
/** a weight hangs in the tape: no higher than a little under where the tape would run without it @param {TableLike} table as it is threaded @param {Thing[]} things @returns {Thing[]} */
function sunk(table, things) {
  if (things.length < table.things.length || !things.some(t => t && t.kind === 'WEIGHT') || !table.way) return things; const own = table.way.filter(n => n & 128).map(n => n & 63), m = own.length;
  return things.map((t, k) => { const i = own.indexOf(k); if (t.kind !== 'WEIGHT' || i < 0 || m < 3) return t; const pk = own[(i + m - 1) % m], qk = own[(i + 1) % m], p = pk !== undefined ? things[pk] : undefined, q = qk !== undefined ? things[qk] : undefined; if (!p || !q) return t; const a = Math.hypot((t.x || 0) - (p.x || 0), (t.y || 0) - (p.y || 0)), b = Math.hypot((q.x || 0) - (t.x || 0), (q.y || 0) - (t.y || 0)), most = Math.max(HANGING, height(p) + (height(q) - height(p)) * a / (a + b || 1) - 3); return height(t) > most ? { ...t, z: Math.round(most * 100) / 100 } : t; });
}
const HANGING = 26; // (a weight needs so much room under it)
const alike = (/** @type {Thing | undefined} */ a, /** @type {Thing | undefined} */ b) => a === b || (!!a && !!b && wraps(a) === wraps(b) && hangs(a) === hangs(b) && (!wraps(a) || ((+(a.x || 0)) === (+(b.x || 0)) && (+(a.y || 0)) === (+(b.y || 0)) && radius(a) === radius(b) && height(a) === height(b))));
const settle = (/** @type {Round} */ d) => ({ ...d, x: Math.round(d.x * 1000) / 1000, y: Math.round(d.y * 1000) / 1000, z: Math.round(d.z * 1000) / 1000, r: Math.round(d.r * 1000) / 1000 });
/** @template {TableLike} TB @param {TableLike} was @param {TB} is @param {number} [most] @returns {(TB & { way: number[], start: number, path0: SolvedPath, path: SolvedPath }) | null} */
function change(was, is, most = Infinity) {
  const a = was.things, b = sunk(was, is.things); let T = read({ things: a, ...(was.way ? { way: was.way } : {}) }); lay(T); const path0 = solve(was);
  const things = b.slice(), at = path0;
  const back = (/** @type {State} */ Q) => { Q.D.forEach((d, k) => { if (!d) return; const t = things[k]; if (!t) return; const o = { ...t }; if ((+(t.x || 0)) !== d.x) o.x = d.x; if ((+(t.y || 0)) !== d.y) o.y = d.y; if (!d.hang && radius(t) !== d.r) o.r = d.r; if (height(t) !== d.z) o.z = d.z; if (o.x !== t.x || o.y !== t.y || o.r !== t.r || o.z !== t.z) things[k] = o; }); };
  const even = () => { const D = T.D.map(d => d && settle(d)), got = walk(T, D); T = got.T; }; // (as finely as it is written down)
  if (b.length === a.length && b.every((t, k) => wraps(t) === wraps(a[k]) && hangs(t) === hangs(a[k]))) {
    const moved = b.map((t, k) => (wraps(t) && !alike(t, a[k]) ? k : -1)).filter(k => k >= 0);
    if (moved.length === 1) { const m0 = moved[0], bm = m0 !== undefined ? b[m0] : undefined; if (m0 !== undefined && bm) T = bring(T, m0, roundOf(bm), most); }
    else if (moved.length) { const to = b.map(t => (wraps(t) ? roundOf(t) : null)); let apart = true; for (let i = 0; i < to.length; ++i) for (let j = 0; j < i; ++j) { const ti = to[i], tj = to[j]; if (ti && tj && ti.hang === tj.hang && Math.hypot(ti.x - tj.x, ti.y - tj.y) < ti.r + tj.r + APART - 0.02) apart = false; } const got = apart ? walk(T, to, most) : null; if (got && got.all) T = got.T; else for (const k of moved) { const tk = to[k]; if (tk) T = bring(T, k, tk, most); } } // (all at once, or if they cannot, each in its turn)
    even();
  } else if (b.length === a.length + 1 && a.every((t, k) => alike(t, b[k]))) {
    const k = a.length, t = b[k]; if (t && wraps(t)) { const got = lean(T, t, k, path0, most); if (!got) return null; T = got; even(); }
  } else if (b.length === a.length - 1) {
    let k = 0; while (k < b.length && alike(a[k], b[k]) && a[k]?.kind === b[k]?.kind) ++k; if (!b.slice(k).every((t, i) => alike(t, a[k + 1 + i]))) return null;
    if (wraps(a[k])) { const got = slip(T, k); if (!got) { const out = thread({ ...is, start: 0 }); if (!out || !out.way.length) return null; const path = solve(out, out.way.map((_n, i) => -1 - i)); return { ...out, path0, path }; } T = got; } // (no way out for it: the tape is strung afresh)
    T.D.splice(k, 1); T.V.forEach(v => { if (v.k > k) --v.k; }); even();
  } else return null;
  back(T); let start = was.start || 0; const v0 = T.V[0]; if (!v0) return null;
  if (v0.id !== 0) { const i = T.V.findIndex(v => v.id === 0); if (i > 0) T.V.push(...T.V.splice(0, i)); else { const bare = solve({ ...is, things, way: T.V.map(code), start: 0 }, T.V.map(v => v.id)); start = Math.round(carry(at, bare, 0) * bare.length * 1e4) / 1e4; } } // (the loop's beginning stays where it was on the tape)
  const out = write(is, things, T, start), path = solve(out, T.V.map(v => v.id)); return { ...out, path0, path };
}
/** a thing put against the tape at its place, and taken from there to where it should stand @param {State} T @param {Thing} t @param {number} k @param {SolvedPath} path @param {number} most @returns {State | null} */
function lean(T, t, k, path, most) {
  const to = roundOf(t), r = to.hang ? 0 : to.r;
  /** @typedef {{ p: { x: number, y: number, z: number, ux: number, uy: number, k: number }, sd: number, x: number, y: number }} LeanSpot */
  const spot = (/** @type {number} */ s) => { const p = point(path, s), dx = to.x - p.x, dy = to.y - p.y, l = Math.hypot(dx, dy), left = p.ux * dy - p.uy * dx; const sd = l > r + 0.5 && Math.abs(left) > 0.3 * l ? (left > 0 ? -1 : 1) : (t.side ?? 1) < 0 ? -1 : 1; return { p, sd, x: p.x - p.uy * sd * (r + 0.01), y: p.y + p.ux * sd * (r + 0.01) }; };
  const ok = (/** @type {LeanSpot} */ q) => q.p.k < 0 && T.D.every(d => !d || (to.hang && d.top < MID) || Math.hypot(d.x - q.x, d.y - q.y) >= Math.max(d.r, d.hang ? 2.6 : 0) + Math.max(r, to.hang ? 2.6 : 0) + APART) && path.parts.every(o => { if (o.arc) return true; const dx = o.x1 - o.x0, dy = o.y1 - o.y0, l2 = dx * dx + dy * dy, f = l2 ? Math.max(0, Math.min(1, ((q.x - o.x0) * dx + (q.y - o.y0) * dy) / l2)) : 0; return Math.hypot(q.x - o.x0 - dx * f, q.y - o.y0 - dy * f) >= r + 0.005; });
  const s0 = t.at || 0, step = Math.min(0.5, path.length / 200) / path.length;
  /** @type {LeanSpot | null} */
  let q = null;
  for (let i = 0; !q && i * step <= 0.5; ++i) for (const d of i ? [i, -i] : [0]) { const c = spot(s0 + d * step); if (ok(c)) { q = c; break; } } if (!q) return null;
  // the straight it stands by
  const S = straights(T); let i = -1, best = Infinity; S.forEach(([x0, y0, x1, y1], n) => { const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, f = l2 ? Math.max(0, Math.min(1, ((q.p.x - x0) * dx + (q.p.y - y0) * dy) / l2)) : 0, d = Math.hypot(q.p.x - x0 - dx * f, q.p.y - y0 - dy * f) + (q.p.ux * dx + q.p.uy * dy < 0 ? 0.04 : 0); if (d < best) { best = d; i = n; } });
  const z = q.p.z, D = T.D.slice();
  const dk = { ...to, x: q.x + q.sd * q.p.uy * 0.02, y: q.y - q.sd * q.p.ux * 0.02, z, low: to.hang ? z - 2.6 : 0, top: to.hang ? z + 2.6 : z + 4.4 };
  D[k] = dk;
  const N = copy(T, D); N.V.splice(i + 1, 0, { k, s: q.sd, own: true, l: 0, id: N.ids++, arc: 0, dir: 0 }); const on = tighten(N, T, 0.7); return on && bring(on, k, to, most);
}
/** a thing taken away: each bend round it slips off and springs straight, as far as something else holds it (what falls through
 *  the air may pass over other tape, until it is tight again) @param {State} T @param {number} k @returns {State | null} */
function slip(T, k) {
  const base = T.D.length, D = T.D.slice(), it = roundAt(T, k); T = copy(T, D); T.slack = 1; let n = base; const mine = T.V.filter(v => v.k === k).sort((a, b) => a.l - b.l); for (const v of mine) { v.k = n; D[n++] = { ...it, hang: false, r: it.hang ? 0.001 : it.r + v.l * THICK, low: 1e8, top: -1e8 }; v.l = 0; } D[k] = null;
  lay(T); for (const v of T.V) if (v.k >= base && v.arc < 0) { v.s = -v.s; } for (const v of T.V) v.arc = NaN; lay(T);
  for (const id of mine.map(v => v.id)) for (let pass = 0; ; ++pass) { // (as if its round shrank and was drawn across to the straight)
    const i = T.V.findIndex(v => v.id === id); if (i < 0) break; if (pass > 60) return null; const v = bendAt(T.V, i), m = T.V.length, a = bendAt(T.V, (i + m - 1) % m), b = bendAt(T.V, (i + 1) % m), [x0, y0] = foot(T, a, a.dir), [x1, y1] = foot(T, b, v.dir), d = roundAt(T, v.k), dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1, f = Math.max(0.05, Math.min(0.95, ((d.x - x0) * dx + (d.y - y0) * dy) / l2)), l = Math.sqrt(l2);
    const to = T.D.slice(); to[v.k] = d.r > 0.01 ? { ...d, r: 0.001 } : { ...d, x: x0 + dx * f - dy / l * v.s * 0.5, y: y0 + dy * f + dx / l * v.s * 0.5 }; const got = walk(T, to); if (!got.all && got.T === T) return null; T = got.T;
  }
  T.D.length = base; delete T.slack; lay(T); comb(T); return tangles(T).length ? null : T;
}

// ---------------------------------------------------------------- the path, as everything reads it
/** @param {TableLike | Thing[]} table (or only its things: strung afresh) @param {number[]} [ids] @returns {SolvedPath} */
function solve(table, ids) {
  let tbl = Array.isArray(table) ? { things: table } : table;
  if (!tbl.way) tbl = thread(tbl) || tbl;
  const things = tbl.things, T = read(tbl), { V } = T, m = V.length, by = pull(things), at = things.map(t => (t && t.at) || 0);
  /** @type {number[]} */
  const side = things.map(t => (t && (t.side ?? 1) < 0 ? -1 : 1));
  const touch = things.map(() => false);
  if (m < 2) { // (one thing alone holds no loop: a round one, so there is always something to draw)
    const r = 16;
    /** @type {PathPart[]} */
    const parts = [{ arc: true, k: -1, cx: 0, cy: 0, r, a: -Math.PI / 2, turn: TAU, from: 0, len: TAU * r, z0: MID, z1: MID }];
    return { length: TAU * r, parts, at, side, more: [], touch, visits: [], rubs: [] };
  }
  if (ids) V.forEach((v, i) => { v.id = ids[i] ?? i; }); lay(T); for (const v of V) if (v.arc < 0 && !roundAt(T, v.k).hang) v.arc = 0; const H = heights(T);
  /** @type {PathPart[]} */
  let parts = [];
  /** @type {Visit[]} */
  const visits = [];
  let from = 0, airs = 0; // (hung: which of the free lengths it is, from 1, as the engine counts them)
  const bend = (/** @type {number} */ i, /** @type {number} */ f0, /** @type {number} */ f1) => { const v = bendAt(V, i), d = roundAt(T, v.k), r = wide(T, v), arc = d.hang ? 0 : v.arc, h = H?.[i] || [MID, MID], z0 = h[0] + (h[1] - h[0]) * f0, z1 = h[0] + (h[1] - h[0]) * f1, len = Math.hypot(arc * (f1 - f0) * r, z1 - z0);
    parts.push({ arc: true, k: v.k, cx: d.x, cy: d.y, r, side: v.s, a: bendAt(V, (i + m - 1) % m).dir + v.s * arc * f0, turn: v.s * arc * (f1 - f0), from, len, z0, z1, layer: v.l, hang: d.hang }); from += len; return len; };
  const l0 = bend(0, 0.5, 1), v0 = bendAt(V, 0);
  visits[0] = { id: v0.id, k: v0.k, s: v0.s, l: v0.l, own: v0.own, i: 0, from: -l0, len: 2 * l0, begins: begins(T, 0), arc: v0.arc, at: 0 };
  for (let i = 0; i < m; ++i) {
    const j = (i + 1) % m, vi = bendAt(V, i), vj = bendAt(V, j), [x0, y0] = foot(T, vi, vi.dir), [x1, y1] = foot(T, vj, vi.dir), z0 = H?.[i]?.[1] ?? MID, z1 = H?.[j]?.[0] ?? MID, len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    parts.push({ arc: false, k: -1, x0, y0, x1, y1, z0, z1, from, len, ...(H && hung(T, i) ? { hung: len > 4 && airs < 24 ? ++airs : -1, sag: sagOf(len, z0, z1, by) } : len > 14 ? { low: 1 } : {}) }); from += len;
    if (j) { const start = from, l = bend(j, 0, 1); visits.push({ id: vj.id, k: vj.k, s: vj.s, l: vj.l, own: vj.own, i: j, from: start, len: l, begins: begins(T, j), arc: vj.arc, at: 0 }); } else bend(0, 0, 0.5);
  }
  for (const p of parts) if (p.low) { if (airs < 24) p.low = ++airs; else delete p.low; } // (along the table, a wind only: after those that hang)
  const length = from || 1; let o = (tbl.start || 0) % length; if (o < 0) o += length;
  if (o > 1e-9) { // (the loop's beginning is not on its first bend: turned round to it)
    let i = parts.findIndex(p => p.from + p.len > o + 1e-12); if (i < 0) i = 0; const p = parts[i];
    if (p) {
      const f = p.len > 0 ? Math.max(0, (o - p.from) / p.len) : 0, sag = p.sag || 0, z = p.z0 + (p.z1 - p.z0) * f - 4 * sag * f * (1 - f);
      /** @type {[PathPart, PathPart]} */
      const [a, b] = p.arc
        ? [{ ...p, len: p.len * f, turn: p.turn * f, z1: z }, { ...p, len: p.len * (1 - f), a: p.a + p.turn * f, turn: p.turn * (1 - f), z0: z }]
        : [{ ...p, len: p.len * f, x1: p.x0 + (p.x1 - p.x0) * f, y1: p.y0 + (p.y1 - p.y0) * f, z1: z, ...(sag ? { sag: sag * f * f } : {}) }, { ...p, len: p.len * (1 - f), x0: p.x0 + (p.x1 - p.x0) * f, y0: p.y0 + (p.y1 - p.y0) * f, z0: z, ...(sag ? { sag: sag * (1 - f) * (1 - f) } : {}) }];
      parts = [b, ...parts.slice(i + 1), ...parts.slice(0, i), a]; let d = 0; for (const q of parts) { q.from = d; d += q.len; } for (const v of visits) v.from -= o;
    }
  }
  /** @type {{ k: number, at: number }[]} */ const more = []; // (a thing the tape meets again on its way: {k, at})
  for (const v of visits) v.at = fold((v.from + v.len / 2) / length);
  for (const v of visits.slice().sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0) || a.i - b.i)) if (touch[v.k]) more.push({ k: v.k, at: v.at }); else { touch[v.k] = true; at[v.k] = v.at; side[v.k] = v.s; }
  return { length, parts, at, side, more, touch, visits, rubs: rubs(visits, length), pull: by };
}
const fold = (/** @type {number} */ s) => { const v = s - Math.floor(s); return v >= 1 ? 0 : v; };
/** where the tape lies on itself: a layer and the one under it, on what they go round. at and on: the middles of the two, 0..1;
 *  len: how long the contact is, in cm; press: how hard, by how far the outer one bends there; dir: 1 the two run the same way, -1
 *  against each other; face: which sides meet, 2 oxide on oxide, 1 oxide on back, 0 back on back (the heads and the oxide are on the right)
 *  @param {Visit[]} visits @param {number} length @returns {Rub[]} */
function rubs(visits, length) {
  /** @type {Rub[]} */
  const out = []; for (const v of visits) if (v.l > 0 && v.arc > 1e-4) { /** @type {Visit | null} */ let on = null; for (const w of visits) if (w.k === v.k && w !== v && w.l === v.l - 1 && turn(v.begins + v.arc / 2 - w.begins) <= w.arc + 1e-6) on = w; if (!on) continue;
    const f = turn(v.begins + v.arc / 2 - on.begins) / (on.arc || 1), g = on.s > 0 ? f : 1 - f; out.push({ k: v.k, at: v.at, on: fold((on.from + on.len * g) / length), len: v.len, press: Math.min(1, v.arc / 1.6), dir: v.s === on.s ? 1 : -1, face: (v.s < 0 ? 1 : 0) + (on.s > 0 ? 1 : 0) }); }
  return out;
}

/** @param {SolvedPath} path @param {number} s */
function point(path, s) {
  const d = (s - Math.floor(s)) * path.length; let lo = 0, hi = path.parts.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if ((path.parts[m]?.from ?? Infinity) <= d) lo = m; else hi = m - 1; }
  const p = path.parts[lo];
  if (!p) return { x: 0, y: 0, z: MID, ux: 1, uy: 0, k: -1 };
  const f = p.len > 0 ? Math.min(1, (d - p.from) / p.len) : 0, z = p.z0 == null ? MID : p.z0 + (p.z1 - p.z0) * f - (p.sag ? 4 * p.sag * f * (1 - f) : 0);
  if (!p.arc) { const l = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) || 1; return { x: p.x0 + (p.x1 - p.x0) * f, y: p.y0 + (p.y1 - p.y0) * f, z, ux: (p.x1 - p.x0) / l, uy: (p.y1 - p.y0) / l, k: -1, climb: z === MID && !p.sag ? 0 : Math.atan2(p.z1 - p.z0 - 4 * (p.sag || 0) * (1 - 2 * f), l) }; }
  if (p.k < 0) { const a = p.a + p.turn * f; return { x: p.cx + Math.cos(a) * p.r, y: p.cy + Math.sin(a) * p.r, z, ux: -Math.sin(a), uy: Math.cos(a), k: -1 }; }
  const a = p.a + p.turn * f, sd = p.side ?? 1;
  return { x: p.cx + Math.sin(a) * sd * p.r, y: p.cy - Math.cos(a) * sd * p.r, z, ux: Math.cos(a), uy: Math.sin(a), k: p.k };
}

/** @param {SolvedPath} path @param {number} x @param {number} y @param {number} [z] @param {number} [under] how far under z still counts */
function nearest(path, x, y, z, under = 9) {
  let s = 0, d = Infinity;
  for (const p of path.parts) {
    if (z != null && (Math.min(p.z0, p.z1) > z + 9 || Math.max(p.z0, p.z1) < z - under)) continue; let f;
    if (!p.arc) { const dx = p.x1 - p.x0, dy = p.y1 - p.y0, l = dx * dx + dy * dy; f = l > 0 ? ((x - p.x0) * dx + (y - p.y0) * dy) / l : 0; }
    else { // (the bend is at angle a + turn f, seen from its middle)
      const sd = p.side ?? 1, out = p.k < 0 ? Math.atan2(y - p.cy, x - p.cx) : Math.atan2((x - p.cx) * sd, -(y - p.cy) * sd), t = p.turn || 1e-9; let e = t > 0 ? turn(out - p.a) : -turn(p.a - out);
      if (Math.abs(e) > Math.abs(t)) e = Math.abs(e) - Math.abs(t) < TAU - Math.abs(e) ? t : 0; f = e / t;
    }
    f = Math.max(0, Math.min(1, f)); const q = p.len > 0 ? (p.from + p.len * f) / path.length : p.from / path.length, w = point(path, Math.min(q, 1 - 1e-12)), e = Math.hypot(w.x - x, w.y - y);
    if (e < d) { d = e; s = q; }
  }
  return { s: s - Math.floor(s), d };
}

const fine = (/** @type {number} */ s) => { const v = Math.round(s * 1e8) / 1e8; return v >= 1 ? 0 : v; };
/** @param {SolvedPath} was @param {SolvedPath} is @param {number} s */
function carry(was, is, s) {
  const there = new Map(is.visits.map(v => [v.id, v])), both = was.visits.filter(v => there.has(v.id)); if (!both.length) { const p = point(was, s); return fine(nearest(is, p.x, p.y).s); }
  const d = (s - Math.floor(s)) * was.length, wrap = (/** @type {number} */ x, /** @type {number} */ l) => ((x % l) + l) % l;
  /** @type {Visit | null} */
  let a = null;
  let off = Infinity;
  for (const v of both) { const e = wrap(d - v.from + 1e-9, was.length); if (e < off) { off = e; a = v; } } off = Math.max(0, off - 1e-9);
  const b = a ? there.get(a.id) : undefined;
  if (!a || !b) { const p = point(was, s); return fine(nearest(is, p.x, p.y).s); }
  if (off <= a.len) return fine(fold((b.from + (a.len > 0 ? b.len * off / a.len : 0)) / is.length));
  const n = both[(both.indexOf(a) + 1) % both.length], m = n ? there.get(n.id) : undefined;
  if (!n || !m) return fine(fold((b.from + b.len) / is.length));
  const long = wrap(n.from - a.from - a.len, was.length) || was.length - a.len, now = wrap(m.from - b.from - b.len, is.length) || is.length - b.len, from = off - a.len, to = long - from; // (as far from the nearer bend as it was)
  return fine(fold((b.from + b.len + (from <= to ? Math.min(from, now / 2) : now - Math.min(to, now / 2))) / is.length));
}

/** @template {TableLike} TB @param {TB} table @param {number} length */
function stretch(table, length) {
  let tbl = table;
  if (!sound(tbl)) tbl = thread(tbl) || tbl;
  const on = tbl.things.filter(wraps); if (on.length < 2 || !tbl.way) return tbl;
  const cx = on.reduce((n, t) => n + (t.x || 0), 0) / on.length, cy = on.reduce((n, t) => n + (t.y || 0), 0) / on.length, things = tbl.things; let T = read(tbl), f = 1; lay(T); const by = (/** @type {number} */ f) => things.map(t => (wraps(t) ? { ...roundOf(t), x: cx + ((t.x || 0) - cx) * f, y: cy + ((t.y || 0) - cy) * f } : null));
  let least = 0; for (let i = 0; i < on.length; ++i) { const oi = on[i]; if (!oi) continue; for (let j = 0; j < i; ++j) { const oj = on[j]; if (!oj) continue; least = Math.max(least, (radius(oi) + radius(oj) + APART) / (Math.hypot((oi.x || 0) - (oj.x || 0), (oi.y || 0) - (oj.y || 0)) || 1)); } } // (nothing is pushed into another)
  const to = (/** @type {number} */ g) => { const got = walk(T, by(g)); if (got.all) { T = got.T; f = g; } return got.all; };
  if (f < least && !to(least)) return tbl; let lo = least, hi = Infinity;
  for (let i = 0; i < 90; ++i) { const l = lengthOf(T); if (Math.abs(l - length) < 1e-5) break; if (l < length) lo = f; else hi = f; let g = f * length / l; if (!(g > lo && g < hi)) g = hi === Infinity ? lo * 1.5 : (lo + hi) / 2; if (g <= least) { if (f > least) to(least); break; } if (!to(g)) { if (g > f) hi = g; else lo = g; if (hi - lo < 1e-7) break; } }
  const D = T.D.map(d => d && settle(d)), got = walk(T, D); T = got.T; const out = things.map((t, k) => (wraps(t) ? { ...t, x: roundAt(T, k).x, y: roundAt(T, k).y } : t));
  return { ...write(tbl, out, T, (tbl.start || 0) * f), ids: T.V.map(v => v.id) };
}

/** @template {TableLike} TB @param {TB} table @param {number} length @param {number} [folds] */
function zigzag(table, length, folds) {
  let tbl = table;
  if (!tbl.way) tbl = thread(tbl) || tbl;
  const path = solve(tbl), things = tbl.things, on = things.filter(wraps); if (length <= path.length + 20) return null;
  const n = Math.max(1, Math.round(folds || Math.min(6, 2 + Math.floor(Math.log2(1 + (length - path.length) / 800))))), mx = on.reduce((a, t) => a + (t.x || 0), 0) / on.length, my = on.reduce((a, t) => a + (t.y || 0), 0) / on.length, base = read(tbl); lay(base);
  // out from the longest stretch with nothing beyond it
  const from = straights(base).map(([x0, y0, x1, y1], i) => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l, x = (x0 + x1) / 2, y = (y0 + y1) / 2, out = (mx - x) * -uy + (my - y) * ux > 0 ? -1 : 1, nx = -uy * out, ny = ux * out, over = Math.max(0, ...on.map(t => ((t.x || 0) - x) * nx + ((t.y || 0) - y) * ny - radius(t))); return { i, l, ux, uy, nx, ny, x, y, over, side: -out, good: l < 8 ? -1 : l / (1 + over) }; }).filter(e => e.good > 0).sort((a, b) => b.good - a.good);
  for (const best of from) {
    const lay_ = (/** @type {number} */ far) => { // near and far posts in turn, a fan of long straights
      const w = Math.max(14, far * 0.17), h = best.over + Math.max(10, w * 0.3);
      /** @type {(Thing & { side: number })[]} */
      const list = [];
      for (let i = 0; i <= 2 * n; ++i) { const a = (i / 2 - n / 2) * w, b = i & 1 ? h + far : h; list.push({ kind: 'POST', x: Math.round((best.x + best.ux * a + best.nx * b) * 100) / 100, y: Math.round((best.y + best.uy * a + best.ny * b) * 100) / 100, side: i & 1 ? best.side : -best.side, at: 0 }); }
      const all = [...things, ...list], T = copy(base, all.map(t => (wraps(t) ? roundOf(t) : null))); T.V.splice(best.i + 1, 0, ...list.map((t, i) => ({ k: things.length + i, s: t.side, own: true, l: 0, id: T.ids++, arc: NaN, dir: 0 }))); for (const v of T.V) v.arc = NaN; lay(T); for (const v of T.V) if (v.arc > Math.PI * 1.5) v.s = -v.s; for (const v of T.V) v.arc = NaN; lay(T); return { all, T: tighten(T, null, 1e9) };
    };
    const long = (/** @type {number} */ far) => { const T = lay_(far).T; return T ? lengthOf(T) : NaN; }; let lo = 8, hi = 16, l = long(lo); if (Number.isNaN(l)) continue; if (l > length) hi = lo; else while (long(hi) < length && hi < 1e6) hi *= 2; if (Number.isNaN(long(hi))) continue;
    for (let i = 0; i < 40 && hi > lo; ++i) { const m = (lo + hi) / 2; if (long(m) < length) lo = m; else hi = m; } const got = lay_(hi); if (got.T) return { ...write(tbl, got.all, got.T, tbl.start || 0), ids: got.T.V.map(v => v.id) };
  }
  return null;
}
// ---------------------------------------------------------------- nothing stands in anything else
// What a thing takes up on the floor: a round of its size; a head or what hangs by the tape a round beside or over it, a
// magnet as far as it swings. OUT: how far from the tape its middle is.
const GAP = 0.3, HEAD = 3, OUT = 2.9, PARKED = 8.4;
const places = (/** @type {Thing | Head | null | undefined} */ t) => !wraps(t) && !free(t);
/** @param {SolvedPath} path @param {Thing | Head} t a head, or a thing at a place on the tape @param {number} s @returns {Body} */
function body(path, t, s) {
  const p = point(path, s), nx = p.uy, ny = -p.ux;
  if (t.kind === 'MAGNET') { const w = (t.swing ?? 3) * 1.25; return { x0: p.x - nx * w, y0: p.y - ny * w, x1: p.x + nx * w, y1: p.y + ny * w, r: 2.2, off: 0, z: p.z, lo: p.z - 3, hi: p.z + 60 }; }
  if (t.kind === 'MARK') { const x = p.x + nx * 1.3, y = p.y + ny * 1.3; return { x0: x, y0: y, x1: x, y1: y, r: 0.7, off: 1.3, z: p.z, lo: 0, hi: p.z + 6 }; } // (a pin with a flag on it)
  const o = t.kind === 'OFF' ? PARKED : OUT, x = p.x + nx * o, y = p.y + ny * o; return { x0: x, y0: y, x1: x, y1: y, r: HEAD, off: o, z: p.z, lo: 0, hi: p.z + 6 }; // (it stands on the floor, on a stand as tall as it needs)
}
const toLine = (/** @type {Body} */ b, /** @type {number} */ x, /** @type {number} */ y) => { const dx = b.x1 - b.x0, dy = b.y1 - b.y0, l = dx * dx + dy * dy, f = l > 0 ? Math.max(0, Math.min(1, ((x - b.x0) * dx + (y - b.y0) * dy) / l)) : 0; return Math.hypot(x - b.x0 - dx * f, y - b.y0 - dy * f); };
const cross = (/** @type {Body} */ a, /** @type {Body} */ b) => { const q = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ x, /** @type {number} */ y) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0); return q(a.x0, a.y0, a.x1, a.y1, b.x0, b.y0) * q(a.x0, a.y0, a.x1, a.y1, b.x1, b.y1) < 0 && q(b.x0, b.y0, b.x1, b.y1, a.x0, a.y0) * q(b.x0, b.y0, b.x1, b.y1, a.x1, a.y1) < 0; };
/** how far apart two bodies are, or how deep in each other @param {Body} a @param {Body} b */
const between = (a, b) => (a.lo >= b.hi || b.lo >= a.hi ? 99 : cross(a, b) ? 0 : Math.min(toLine(a, b.x0, b.y0), toLine(a, b.x1, b.y1), toLine(b, a.x0, a.y0), toLine(b, a.x1, a.y1))) - a.r - b.r;
/** @param {Thing} t @returns {Body} */
const round = t => ({ x0: +(t.x || 0), y0: +(t.y || 0), x1: +(t.x || 0), y1: +(t.y || 0), r: radius(t), off: 0, z: hangs(t) || t.kind === 'POST' ? height(t) : MID, lo: hangs(t) ? height(t) - (t.kind === 'WEIGHT' ? 22 : 4) : 0, hi: hangs(t) ? (t.kind === 'WEIGHT' ? height(t) + 4 : ROD) : t.kind === 'POST' ? height(t) + 5 : free(t) ? 4 : 13 });
/** the pairs that stand in each other: [name, name, how deep] (t0.. the things, h0.. the heads; 'tape' where it goes through one) @param {TableLike} table @returns {[string, string, number][]} */
function clashes(table) {
  const path = solve(table);
  /** @type {{ id: string, b: Body, t: Thing | Head }[]} */
  const all = [];
  /** @type {[string, string, number][]} */
  const out = [];
  table.things.forEach((t, k) => all.push({ id: 't' + k, b: places(t) ? body(path, t, t.at || 0) : round(t), t }));
  (table.heads || []).forEach((t, k) => all.push({ id: 'h' + k, b: body(path, t, t.at || 0), t }));
  for (let i = 0; i < all.length; ++i) { const ai = all[i]; if (!ai) continue; for (let j = 0; j < i; ++j) { const aj = all[j]; if (!aj) continue; const d = between(ai.b, aj.b); if (d < 0) out.push([aj.id, ai.id, -d]); } }
  for (const a of all) { // (against the tape: what stands beside it, only as near as it should)
    if (hangs(a.t)) continue; const d = nearest(path, a.b.x0, a.b.y0, a.b.z, a.b.off ? 999 : 9).d, least = a.b.off ? a.b.off : free(a.t) || wraps(a.t) ? a.b.r : 0;
    if (d < least - 0.02) out.push(['tape', a.id, least - d]);
  }
  return out;
}
/** the table with nothing in anything else, or null when there is no room. What was moved gives way, and what stands stays:
 *  was is the table before. What holds the tape is taken from where it was, and the tape with it (change); what stands beside the
 *  tape goes with the tape, and to the nearest clear place along it. A table that is new is strung as it says, or afresh
 *  @param {TableLike} table {things, heads, way} @param {TableLike} [was] @param {number} [most] the longest the loop may be @returns {(TableLike & { things: Thing[], heads: Head[] }) | null} */
function clear(table, was, most) {
  let tbl = table;
  const old = was ? was.things : [], rounds = (/** @type {Thing[]} */ l) => l.filter(wraps), a = rounds(old), b = rounds(tbl.things);
  /** @template {Thing | Head} X @param {SolvedPath} p0 @param {SolvedPath} p1 @param {X} t @returns {X} */
  const went = (p0, p1, t) => ({ ...t, at: carry(p0, p1, t.at || 0) });
  if (was && was.way && JSON.stringify(was.way) === JSON.stringify(tbl.way)) {
    if (a.length !== b.length || b.some((t, i) => !alike(t, a[i]))) { const to = change(was, tbl, most); if (!to) return null; const { path0, path, ...is } = to; tbl = { ...is, things: is.things.map(t => (places(t) ? went(path0, path, t) : t)), heads: (tbl.heads || []).map(h => went(path0, path, h)) }; }
  } else if (!sound(tbl)) { const th = thread(tbl); if (!th || !th.way.length) return null; tbl = th; }
  const things = tbl.things.slice(), path = solve(tbl), heads = (tbl.heads || []).slice(), on = things.map((_t, k) => k).filter(k => free(things[k])), set = things.filter(t => wraps(t)).map(round);
  for (const k of on) { // (a marble, on clear floor)
    const t = things[k]; if (!t) continue;
    const tx = t.x || 0, ty = t.y || 0, ok = (/** @type {number} */ x, /** @type {number} */ y) => nearest(path, x, y, MID).d >= radius(t) + GAP && set.every(b => b.lo > 4 || toLine(b, x, y) >= b.r + radius(t) + GAP);
    /** @type {{ x: number, y: number } | null} */
    let p = ok(tx, ty) ? { x: tx, y: ty } : null;
    for (let r = 0.5; !p && r < 400; r *= 1.12) for (let i = 0; i < 24 && !p; ++i) { const x = Math.round((tx + Math.cos(i / 24 * TAU) * r) * 10) / 10, y = Math.round((ty + Math.sin(i / 24 * TAU) * r) * 10) / 10; if (ok(x, y)) p = { x, y }; }
    if (!p) return null; if (p.x !== tx || p.y !== ty) things[k] = { ...t, x: p.x, y: p.y }; const cur = things[k]; if (cur) set.push(round(cur));
  }
  /** @template {Thing | Head} X @param {X} t @returns {X | null} */
  const put = t => { // the nearest clear place along the tape
    const ok = (/** @type {number} */ s) => { const b = body(path, t, s); return set.every(o => between(o, b) >= 0) && (!b.off || nearest(path, b.x0, b.y0, b.z, 999).d >= b.off - 0.02); }, at = t.at || 0;
    if (ok(at)) { set.push(body(path, t, at)); return t; }
    const step = Math.min(0.5, path.length / 200) / path.length;
    for (let i = 1; i * step <= 0.5; ++i) for (const d of [i, -i]) if (ok(at + d * step)) {
      let lo = (Math.abs(d) - 1) * Math.sign(d) * step, hi = d * step; for (let q = 0; q < 12; ++q) { const m = (lo + hi) / 2; if (ok(at + m)) hi = m; else lo = m; }
      let s = at + hi; s = fine(s - Math.floor(s)); if (!ok(s)) s = fine(at + d * step - Math.floor(at + d * step)); set.push(body(path, t, s)); return { ...t, at: s };
    }
    return null;
  };
  const moved = (/** @type {Thing | Head | undefined} */ a, /** @type {Thing | Head | undefined} */ b) => (!was || (a && b && a.kind === b.kind && a.swing === b.swing && Math.abs((a.at || 0) - (b.at || 0)) < 1e-9) ? 0 : 1);
  /** @type {({ kind: 'head', t: Head, k: number, late: number } | { kind: 'thing', t: Thing, k: number, late: number })[]} */
  const list = [];
  heads.forEach((t, k) => list.push({ kind: 'head', t, k, late: moved(was?.heads?.[k], t) + (t.kind === 'OFF' ? 4 : 0) }));
  things.forEach((t, k) => { if (places(t)) list.push({ kind: 'thing', t, k, late: moved(old[k], t) }); });
  // (more than one thing has moved along the tape: they were carried, and the one in the hand is not told from them)
  list.sort((a, b) => a.late - b.late);
  for (const e of list) {
    if (e.kind === 'head') { const p = put(e.t); if (!p) return null; heads[e.k] = p; }
    else { const p = put(e.t); if (!p) return null; things[e.k] = p; }
  }
  const all = { ...tbl, things, heads }; return clashes(all).length ? null : all;
}
/** the nearest floor clear of what is down @param {Thing} t @param {Thing[]} down @param {number} gap */
function berth(t, down, gap) {
  const r = radius(t), x = +(t.x || 0), y = +(t.y || 0), ok = (/** @type {number} */ a, /** @type {number} */ b) => down.every(o => Math.hypot(a - (o.x || 0), b - (o.y || 0)) >= r + radius(o) + gap - 1e-6); if (ok(x, y)) return { x, y };
  /** @type {{ p: { x: number, y: number } | null }} */
  const best = { p: null };
  let bd = Infinity;
  const to = (/** @type {number} */ a, /** @type {number} */ b) => { const d = Math.hypot(a - x, b - y); if (d < bd && ok(a, b)) { bd = d; best.p = { x: a, y: b }; } }, e = 0.02;
  for (const o of down) { const ox = o.x || 0, oy = o.y || 0, l = r + radius(o) + gap + e, d = Math.hypot(x - ox, y - oy); if (d > 1e-6) to(ox + (x - ox) / d * l, oy + (y - oy) / d * l); else to(ox + l, oy); }
  for (let i = 0; i < down.length; ++i) { const a = down[i]; if (!a) continue; for (let j = 0; j < i; ++j) { // (in the nook of two)
    const b = down[j]; if (!b) continue;
    const ax = a.x || 0, ay = a.y || 0, bx = b.x || 0, by = b.y || 0;
    const ra = r + radius(a) + gap + e, rb = r + radius(b) + gap + e, dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); if (d < 1e-6 || d > ra + rb || d < Math.abs(ra - rb)) continue;
    const m = (d * d + ra * ra - rb * rb) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - m * m)); for (const q of [h, -h]) to(ax + (dx * m - dy * q) / d, ay + (dy * m + dx * q) / d);
  } }
  return best.p && { x: Math.round(best.p.x * 100) / 100, y: Math.round(best.p.y * 100) / 100 };
}
const api = { FREE, LOGS, free, body, round, between, clashes, clear, WRAPS, SIZE, wraps, radius, solve, point, nearest, carry, stretch, zigzag, thread, change, sound, crossings: (/** @type {TableLike} */ t) => { const T = read(t); lay(T); return tangles(T, OVER - 0.01); }, HANGS, hangs, height, pull, PULL, DENSE, THICK, MID, TALL };
Reflect.set(root, 'S88TapePath', api);
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
