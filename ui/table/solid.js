// THE TABLE's solid things (docs/TABLE.md, "Nothing goes through anything"): what shape each is, whether two are in one place,
// and the nearest place where one is not. This is the rule that a song is kept by: a command, a script, a menu, undo and a song
// that is opened all end here, so it needs no library and no page, and the same question always has the same answer. What a hand
// does to them on the way there, shoving and tilting and coming to rest, is ui/table/hands.js.
//
// A shape is a short list of solids, in the thing's own centimetres (x forward, y to its side, low: how high its underside is):
//   ['box', x, y, low, w, d, h, turn, tip]    turned about the upright, then its nose up, in degrees
//   ['cylinder', x, y, low, r, h]             standing
//   ['sphere', x, y, low, r]
//   ['capsule', x, y, low, r, long, turn]     lying, `long` between the middles of its ends
// A body is { id, x, y, turn, solids }: a shape somewhere on the table. More of it, all if you like:
// A tie is { ends: [id, id], line(a, b) }: a belt between two bodies, and the body it is when they stand there. It touches
// nothing but its ends.
//
//   gap(a, b)                 how far apart two bodies are, less than 0 when one is in the other. Infinity: one is over the other
//   clear(a, others)          whether it stands free of them all
//   near(a, others, ties)     the place nearest to where it is that is clear, for it and for its belts too if that is not far: [x, y]
//   settle(bodies, ties)      all of them clear of each other: each stays where it is unless one before it is there already
//   line(points, r, half)     the solids along [x, y, height] points: a belt
//   round(points, bodies, r)  a loose string's points, laid round what stands on the table
// Defines window.S88TableSolid.
(function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
// AIR: how much room there is about what was moved aside. LONG: how far a thing goes to keep its belt on
const AIR = 0.2, HAIR = 0.02, FAR = 4000, LONG = 60, r1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;

// ---------------------------------------------------------------- a solid from above
/** one solid of a thing that stands at x, y, turned by c, s @param {TableSolidSpec} q @param {number} x @param {number} y @param {number} c @param {number} s @returns {TableFlat} */
function flatten(q, x, y, c, s) {
  const what = q[0], px = q[1], py = q[2], low = q[3];
  /** @param {number} a @param {number} b @returns {TableVec2} */
  const put = (a, b) => [x + a * c - b * s, y + a * s + b * c], m = put(px, py);
  /** @param {TableVec2[]} p @param {number} r @param {number} lo @param {number} hi @returns {TableFlat} */
  const flat = (p, r, lo, hi) => ({ p, r, lo, hi, x: m[0], y: m[1], far: r + Math.max(...p.map(e => Math.hypot(e[0] - m[0], e[1] - m[1]))) });
  if (what === 'cylinder') return flat([m], q[4], low, low + q[5]);
  if (what === 'sphere') return flat([m], q[4], low, low + 2 * q[4]);
  const deg = what === 'box' ? (q[7] || 0) : (q[6] || 0);
  const a = deg * Math.PI / 180, u = Math.cos(a), v = Math.sin(a);
  /** @param {number} e @param {number} f @returns {TableVec2} */
  const at = (e, f) => put(px + e * u - f * v, py + e * v + f * u);
  if (what === 'capsule') return flat([at(-q[5] / 2, 0), at(q[5] / 2, 0)], q[4], low, low + 2 * q[4]);
  const w = q[4], d = q[5], h = q[6], t = (q[8] || 0) * Math.PI / 180, long = (Math.abs(w * Math.cos(t)) + Math.abs(h * Math.sin(t))) / 2, high = Math.abs(w * Math.sin(t)) + Math.abs(h * Math.cos(t));
  return flat([at(-long, -d / 2), at(long, -d / 2), at(long, d / 2), at(-long, d / 2)], 0, low, low + high);
}
/** all of a body from above @param {TableBody} b @returns {TableFlat[]} */
const flats = b => {
  const key = b.x + ' ' + b.y + ' ' + b.turn; if (b.flat && b.key === key) return b.flat;
  const a = b.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); b.key = key;
  return (b.flat = b.solids.map(q => ('p' in q ? q : flatten(q, b.x, b.y, c, s))));
};
/** how far apart two flat shapes are: the most that any line of sight between them shows. Asked only whether it is `enough`, it stops at
 *  the first line that shows it @param {TableFlat} a @param {TableFlat} b @param {number} [enough] */
function apart(a, b, enough = Infinity) {
  if (a.lo >= b.hi - 0.05 || b.lo >= a.hi - 0.05) return Infinity;
  const A = a.p, B = b.p, round = a.r + b.r; let most = -Infinity;
  const look = (/** @type {number} */ nx, /** @type {number} */ ny) => {
    const l = Math.sqrt(nx * nx + ny * ny); if (l < 1e-9) return false; nx /= l; ny /= l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const pt of A) { const v = pt[0] * nx + pt[1] * ny; if (v < a0) a0 = v; if (v > a1) a1 = v; }
    for (const pt of B) { const v = pt[0] * nx + pt[1] * ny; if (v < b0) b0 = v; if (v > b1) b1 = v; }
    const m = Math.max(b0 - a1, a0 - b1); if (m > most) most = m;
    return most - round >= enough;
  };
  if (enough < Infinity && look(b.x - a.x, b.y - a.y)) return most - round; // (most often it shows along the line between their middles)
  if (A.length > 1) for (let i = 0; i < A.length; ++i) { const e = A[i], f = A[(i + 1) % A.length]; if (e && f && look(f[1] - e[1], e[0] - f[0])) return most - round; }
  if (B.length > 1) for (let i = 0; i < B.length; ++i) { const e = B[i], f = B[(i + 1) % B.length]; if (e && f && look(f[1] - e[1], e[0] - f[0])) return most - round; }
  for (const e of A) for (const f of B) if (look(f[0] - e[0], f[1] - e[1])) return most - round;
  return (most === -Infinity ? 0 : most) - round;
}
/** @param {TableBody} a @param {TableBody} b */
const gap = (a, b) => { let least = Infinity; for (const p of flats(a)) for (const q of flats(b)) least = Math.min(least, apart(p, q)); return least; };

// ---------------------------------------------------------------- where there is room
/** @param {TableBody} a @param {readonly TableBody[]} others @param {number} [air] */
const clear = (a, others, air = -HAIR) => {
  const A = flats(a);
  for (const b of others) { if (a.id === b.id) continue; const B = flats(b); for (const p of A) for (const q of B) { if (p.lo >= q.hi || q.lo >= p.hi) continue; const x = p.x - q.x, y = p.y - q.y, r = p.far + q.far + air; if (r > 0 && x * x + y * y < r * r && apart(p, q, air) < air) return false; } }
  return true;
};
/** the ties between bodies that are all here, but for those of one of them: each with the ids it may touch @param {readonly TableBody[]} here @param {readonly TableTie[]} ties @param {string} [not] */
const lines = (here, ties, not) => ties.flatMap(t => { const a = here.find(q => q.id === t.ends[0]), b = here.find(q => q.id === t.ends[1]); return a && b && (not === undefined || !t.ends.includes(not)) ? [{ ends: t.ends, body: t.line(a, b) }] : []; });
/** whether a stands free where it is, and all that is tied to it @param {TableBody} a @param {readonly TableBody[]} here @param {readonly TableTie[]} ties @param {{ ends: [string, string], body: TableBody }[]} others @param {number} [air] */
const stands = (a, here, ties, others, air) => clear(a, here, air) && others.every(l => clear(a, [l.body], air))
  && lines([a, ...here.filter(b => b.id !== a.id)], ties.filter(t => t.ends.includes(a.id))).every(l => clear(l.body, here.filter(b => !l.ends.includes(b.id)), air));
/** @param {TableBody} a @param {readonly TableBody[]} here @param {readonly TableTie[]} [ties] @param {number} [clearance] @returns {TableVec2} */
const near = (a, here, ties = [], clearance = -HAIR) => {
  const others = lines(here, ties, a.id); let mine = ties.some(t => t.ends.includes(a.id));
  // (asked some thousands of times: its own solids are carried along, not made again, and the one it struck last is asked first)
  // An automatic placement needs room for a hand above the whole footprint.
  const space = Math.max(AIR, clearance + .1);
  const own = clearance > 0 ? flats(a).map(p => ({ ...p, lo: -Infinity, hi: Infinity })) : flats(a);
  const ring = Math.max(...own.map(p => Math.hypot(p.x - a.x, p.y - a.y) + p.far)), all = [...here, ...others.map(l => l.body)].filter(b => b.id !== a.id).flatMap(b => flats(b));
  const hits = (/** @type {TableFlat} */ q, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ air) => {
    if (Math.hypot(x - q.x, y - q.y) >= ring + q.far + air) return false;
    const dx = x - a.x, dy = y - a.y;
    return own.some(p => !(p.lo >= q.hi || q.lo >= p.hi) && Math.hypot(p.x + dx - q.x, p.y + dy - q.y) < p.far + q.far + air && apart({ ...p, x: p.x + dx, y: p.y + dy, p: p.p.map(e => /** @type {TableVec2} */ ([e[0] + dx, e[1] + dy])) }, q, air) < air);
  };
  const ok = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ air) => {
    for (let i = 0; i < all.length; ++i) {
      const f = all[i];
      if (f && hits(f, x, y, air)) { if (i) { const moved = all.splice(i, 1)[0]; if (moved) all.unshift(moved); } return false; }
    }
    return !mine || stands({ ...a, x, y, flat: undefined }, here, ties, others, air);
  };
  if (ok(r1(a.x), r1(a.y), clearance)) return [r1(a.x), r1(a.y)];
  const TURNS = 60;
  /** @type {[number, number, number]} */
  const best = [a.x, a.y, Infinity];
  // (a ring round where it was meant to be, wider and wider; then back along the line it was found on)
  for (let d = 0.5, was = 0; d < FAR; was = d, d += Math.max(1, d * 0.06)) {
    if (mine && d > LONG) { mine = false; d = 0.5; was = 0; } // (then without it)
    for (let i = 0; i < TURNS; ++i) {
      const g = i / TURNS * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); if (!ok(a.x + c * d, a.y + s * d, space)) continue;
      let lo = was, hi = d; for (let k = 0; k < 6; ++k) { const m = (lo + hi) / 2; if (ok(a.x + c * m, a.y + s * m, space)) hi = m; else lo = m; }
      const x = r1(a.x + c * hi), y = r1(a.y + s * hi); if (hi < best[2] && ok(x, y, Math.max(0, clearance))) { best[0] = x; best[1] = y; best[2] = hi; }
    }
    if (best[2] < Infinity) break;
  }
  return [r1(best[0]), r1(best[1])];
};
/** @param {readonly TableBody[]} bodies @param {readonly TableTie[]} [ties] @returns {TableBody[]} the same list; those that had to go elsewhere have their new x and y */
const settle = (bodies, ties = []) => {
  const here = bodies.slice();
  here.forEach((b, i) => {
    const before = here.slice(0, i); if (stands(b, before, ties, lines(before, ties, b.id))) return;
    const [x, y] = near(b, here, ties); here[i] = { ...b, x, y, flat: undefined };
  });
  return here;
};

// ---------------------------------------------------------------- what is long and thin
/** @param {readonly TableVec3[]} points @param {number} r @param {number} [half] how far up and down it goes @returns {TableFlat[]} */
const line = (points, r, half = r) => points.slice(1).map((b, i) => {
  const a = points[i] || b;
  return { p: [[a[0], a[1]], [b[0], b[1]]], r, lo: Math.min(a[2], b[2]) - half, hi: Math.max(a[2], b[2]) + half, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, far: r + Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 };
});
/** the way out of a flat shape for a point that is in it or closer to it than r: [dx, dy], or null @param {TableFlat} f @param {number} x @param {number} y @param {number} r @returns {TableVec2 | null} */
const way = (f, x, y, r) => {
  const n = f.p.length, reach = f.r + r; let far = Infinity, ox = 0, oy = 0, inside = n > 2;
  for (let i = 0; i < Math.max(1, n > 2 ? n : n - 1); ++i) {
    const a = f.p[i], b = f.p[(i + 1) % n]; if (!a || !b) continue;
    const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1)));
    const dx = x - a[0] - ex * t, dy = y - a[1] - ey * t, d = Math.hypot(dx, dy); if (n > 2 && ex * (y - a[1]) - ey * (x - a[0]) < 0) inside = false;
    if (d < far) { far = d; ox = dx; oy = dy; }
  }
  if (!inside && far >= reach) return null;
  const l = far || 1, by = inside ? -(far + reach) : reach - far; return far < 1e-6 ? [reach, 0] : [ox / l * by, oy / l * by];
};
/** @param {readonly TableVec3[]} points [x, height, y] @param {readonly TableBody[]} bodies @param {number} r @returns {TableVec3[]} */
const round = (points, bodies, r) => {
  const n = points.length, pts = points.map(p => /** @type {TableVec3} */ ([p[0], p[1], p[2]])), all = bodies.flatMap(b => flats(b)).filter(f => points.some(p => Math.hypot(p[0] - f.x, p[2] - f.y) < f.far + 14));
  if (!all.length) return pts;
  for (let k = 0; k < 60; ++k) {
    let moved = false;
    for (let i = 1; i < n - 1; ++i) {
      const p = pts[i], a = pts[i - 1], b = pts[i + 1]; if (!p || !a || !b) continue;
      if (k) { p[0] += ((a[0] + b[0]) / 2 - p[0]) * 0.5; p[2] += ((a[2] + b[2]) / 2 - p[2]) * 0.5; }
      for (const f of all) if (p[1] - r < f.hi && p[1] + r > f.lo) { const o = way(f, p[0], p[2], r); if (o) { p[0] += o[0]; p[2] += o[1]; moved = true; } }
    }
    if (!moved && !k) return pts;
  }
  return pts;
};

root.S88TableSolid = { AIR, HAIR, flats, apart, gap, clear, near, settle, line, round };
})();
