// THE TAPE TABLE's path (docs/TAPE-TABLE.md): a closed loop of tape pulled tight round what stands on the table. The posts
// and logs are circles seen from above; the tape visits them in the order of their places along it (at), with each on its
// left (side 1: it stands inside the loop) or its right (side -1: it leans in from outside). Between two of them the tape is
// straight, and a thing pushed through the tape comes out on its other side, as it would.
//   solve(things) -> { length, parts, at, side, touch }    at[k]: how far round the loop thing k meets the tape, 0..1
//   point(path, s) -> { x, y, ux, uy, k }                  the place s of the loop, the way the tape runs there, what it lies on
//   nearest(path, x, y) -> { s, d }                        the place nearest to a point, and how far that is
//   Where a straight would go through a thing it goes round that one too: solve().more has those meetings, {k, at}.
//   clear(table, was) -> the table with nothing in anything else (null: no room). clashes(table): the pairs that are
//   settle(things) -> the things with their at and side as the tape finds them
//   carry(was, is, s) -> the place on a changed path of what stood at s: as far along the tape from the same post
//   stretch(things, length) -> the things moved apart or together about their middle until the path is that long
//   zigzag(things, length, folds) -> the things with posts added that the tape goes out to and back, until it is that long
// A unit is a centimetre: a path is as long as its tape, and the tape's length over its speed is the time of a lap.
// The commands and the picture both read it, so what is drawn is what is heard. Pure. Defines window.S88TapePath.
(function (root) {
'use strict';
const TAU = Math.PI * 2, LOGS = ['PINE', 'BIRCH', 'OAK', 'SANDPAPER', 'STONE', 'GLASS', 'FELT', 'IRON', 'TIN', 'ICE', 'HONEY'], WRAPS = ['POST', ...LOGS, 'CAM', 'ARM', 'ROLLER'];
/** @param {any} t */
const wraps = t => !!t && WRAPS.includes(t.kind);
const turn = (/** @type {number} */ a) => ((a % TAU) + TAU) % TAU;
/** how thick each thing is, unless it says */
const SIZE = /** @type {Record<string, number>} */ ({ POST: 2.2, PINE: 6, BIRCH: 4.5, OAK: 7, SANDPAPER: 5, STONE: 6, GLASS: 4, FELT: 6, IRON: 5, TIN: 5, ICE: 6, HONEY: 5, MARBLE: 1.7, CAM: 4.5, ARM: 2.6, ROLLER: 2.6 }); // (and src/stellate88/StudioTape.cpp's SIZES)
/** what lies loose on the floor */
const FREE = ['MARBLE'], free = (/** @type {any} */ t) => !!t && FREE.includes(t.kind);
const radius = (/** @type {any} */ t) => t.r || SIZE[t.kind] || 2;

/** @param {any[]} things @returns {any} */
function solve(things) {
  /** @type {{t: any, k: number, more?: boolean}[]} */ const on = things.map((t, k) => ({ t, k })).filter(e => wraps(e.t)).sort((a, b) => (a.t.at || 0) - (b.t.at || 0) || a.k - b.k);
  const n = on.length, all = on.slice(), at = things.map(t => (t && t.at) || 0), side = /** @type {number[]} */ (things.map(t => (t && t.side < 0 ? -1 : 1)));
  if (n < 2) { // (one thing alone holds no loop: a round one, so there is always something to draw)
    const r = 16, parts = [{ arc: true, k: -1, cx: 0, cy: 0, r, a: -Math.PI / 2, turn: TAU, from: 0, len: TAU * r }];
    return { length: TAU * r, parts, at, side, more: [], touch: things.map(() => false) };
  }
  /** @type {any[]} */ let c = [], s = []; let m = n; /** @type {number[]} */ let dir = [], arc = [];
  const foot = (/** @type {number} */ i, /** @type {number} */ a) => [c[i].x + Math.sin(a) * s[i] * c[i].r, c[i].y - Math.cos(a) * s[i] * c[i].r];
  const lay = () => {
    m = on.length; c = on.map(e => ({ x: +e.t.x || 0, y: +e.t.y || 0, r: radius(e.t) }));
    dir = c.map((p, i) => {
      const q = c[(i + 1) % m], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
      return Math.atan2(dy, dx) - Math.asin(Math.max(-0.999, Math.min(0.999, (s[(i + 1) % m] * q.r - s[i] * p.r) / d)));
    });
    arc = c.map((p, i) => turn(s[i] * (dir[i] - dir[(i + m - 1) % m])));
  };
  s = on.map(e => side[e.k]); lay();
  for (let pass = 0; pass < 2 * n; ++pass) { // a wrap of nearly a whole turn is a thing on the wrong side of the tape
    let worst = -1; for (let i = 0; i < n; ++i) if (arc[i] > Math.PI * 1.5 && (worst < 0 || arc[i] > arc[worst])) worst = i;
    if (worst < 0) break;
    s[worst] = -s[worst]; const was = arc[worst]; lay();
    if (arc[worst] >= was) { s[worst] = -s[worst]; lay(); break; }
  }
  // the tape goes through nothing: where a straight would, it goes round that thing too, on the side it is nearer to
  const not = new Set();
  for (let pass = 0; pass < 3 * n; ++pass) {
    let far = 1e-4, at_ = -1; /** @type {any} */ let what = null;
    for (let i = 0; i < m; ++i) {
      const j = (i + 1) % m, a = foot(i, dir[i]), b = foot(j, dir[i]), dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; if (l2 < 1e-9) continue;
      for (let q = 0; q < n; ++q) {
        const e = all[q]; if (e.k === on[i].k || e.k === on[j].k) continue;
        const x = +e.t.x || 0, y = +e.t.y || 0, r = radius(e.t), f = ((x - a[0]) * dx + (y - a[1]) * dy) / l2; if (f <= 0 || f >= 1) continue;
        const off = ((y - a[1]) * dx - (x - a[0]) * dy) / Math.sqrt(l2), deep = r - Math.abs(off); if (deep <= far || not.has(on[i].k + ' ' + e.k + ' ' + on[j].k)) continue;
        far = deep; at_ = i; what = { ...e, more: true, side: off >= 0 ? 1 : -1 };
      }
    }
    if (!what) break;
    not.add(on[at_].k + ' ' + what.k + ' ' + on[(at_ + 1) % m].k); on.splice(at_ + 1, 0, what); s.splice(at_ + 1, 0, what.side); lay();
    if (arc[at_ + 1] > Math.PI * 1.5) { s[at_ + 1] = -s[at_ + 1]; lay(); }
    if (arc[at_ + 1] > Math.PI * 1.5) { on.splice(at_ + 1, 1); s.splice(at_ + 1, 1); lay(); }
  }
  // from the middle of the first thing's bend, round to it again
  const parts = /** @type {any[]} */ ([]); let from = 0;
  const bend = (/** @type {number} */ i, /** @type {number} */ f0, /** @type {number} */ f1) => {
    const len = arc[i] * (f1 - f0) * c[i].r, din = dir[(i + m - 1) % m];
    parts.push({ arc: true, k: on[i].k, cx: c[i].x, cy: c[i].y, r: c[i].r, side: s[i], a: din + s[i] * arc[i] * f0, turn: s[i] * arc[i] * (f1 - f0), from, len }); from += len;
  };
  bend(0, 0.5, 1);
  /** @type {any[]} */ const more = []; // (a thing the tape meets again on its way: {k, at})
  for (let i = 0; i < m; ++i) {
    const j = (i + 1) % m, [x0, y0] = foot(i, dir[i]), [x1, y1] = foot(j, dir[i]), len = Math.hypot(x1 - x0, y1 - y0);
    parts.push({ arc: false, k: -1, x0, y0, x1, y1, from, len }); from += len;
    if (j) { const start = from; bend(j, 0, 1); const mid = start + (from - start) / 2; if (on[j].more) more.push({ k: on[j].k, at: mid }); else at[on[j].k] = mid; } else bend(0, 0, 0.5);
  }
  at[on[0].k] = 0;
  const length = from || 1;
  on.forEach((e, i) => { if (!e.more) { side[e.k] = s[i]; at[e.k] /= length; } }); more.forEach(e => { e.at /= length; });
  return { length, parts, at, side, more, touch: things.map(t => wraps(t)) };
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
// ---------------------------------------------------------------- nothing stands in anything else
// What a thing takes up on the floor: a round of its size; a head or what hangs by the tape a round beside or over it, a
// magnet as far as it swings. OUT: how far from the tape its middle is.
const GAP = 0.3, HEAD = 3, OUT = 2.9, PARKED = 8.4;
const places = (/** @type {any} */ t) => !wraps(t) && !free(t);
/** @param {any} path @param {any} t a head, or a thing at a place on the tape @param {number} s @returns {{x0: number, y0: number, x1: number, y1: number, r: number, off: number}} */
function body(path, t, s) {
  const p = point(path, s), nx = p.uy, ny = -p.ux;
  if (t.kind === 'MAGNET') { const w = (t.swing ?? 3) * 1.25; return { x0: p.x - nx * w, y0: p.y - ny * w, x1: p.x + nx * w, y1: p.y + ny * w, r: 2.2, off: 0 }; }
  const o = t.kind === 'OFF' ? PARKED : OUT, x = p.x + nx * o, y = p.y + ny * o; return { x0: x, y0: y, x1: x, y1: y, r: HEAD, off: o };
}
const toLine = (/** @type {any} */ b, /** @type {number} */ x, /** @type {number} */ y) => { const dx = b.x1 - b.x0, dy = b.y1 - b.y0, l = dx * dx + dy * dy, f = l > 0 ? Math.max(0, Math.min(1, ((x - b.x0) * dx + (y - b.y0) * dy) / l)) : 0; return Math.hypot(x - b.x0 - dx * f, y - b.y0 - dy * f); };
const cross = (/** @type {any} */ a, /** @type {any} */ b) => { const q = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ x, /** @type {number} */ y) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0); return q(a.x0, a.y0, a.x1, a.y1, b.x0, b.y0) * q(a.x0, a.y0, a.x1, a.y1, b.x1, b.y1) < 0 && q(b.x0, b.y0, b.x1, b.y1, a.x0, a.y0) * q(b.x0, b.y0, b.x1, b.y1, a.x1, a.y1) < 0; };
/** how far apart two bodies are, or how deep in each other @param {any} a @param {any} b */
const between = (a, b) => (cross(a, b) ? 0 : Math.min(toLine(a, b.x0, b.y0), toLine(a, b.x1, b.y1), toLine(b, a.x0, a.y0), toLine(b, a.x1, a.y1))) - a.r - b.r;
const round = (/** @type {any} */ t) => ({ x0: +t.x || 0, y0: +t.y || 0, x1: +t.x || 0, y1: +t.y || 0, r: radius(t), off: 0 });
/** the pairs that stand in each other: [name, name, how deep] (t0.. the things, h0.. the heads; 'tape' where it goes through one) @param {any} table @returns {any[]} */
function clashes(table) {
  const path = solve(table.things), all = /** @type {any[]} */ ([]), out = /** @type {any[]} */ ([]);
  table.things.forEach((/** @type {any} */ t, /** @type {number} */ k) => all.push({ id: 't' + k, b: places(t) ? body(path, t, t.at || 0) : round(t), t }));
  (table.heads || []).forEach((/** @type {any} */ t, /** @type {number} */ k) => all.push({ id: 'h' + k, b: body(path, t, t.at || 0), t }));
  for (let i = 0; i < all.length; ++i) for (let j = 0; j < i; ++j) { const d = between(all[i].b, all[j].b); if (d < 0) out.push([all[j].id, all[i].id, -d]); }
  for (const a of all) { // (against the tape: what stands beside it, only as near as it should)
    const d = nearest(path, a.b.x0, a.b.y0).d, least = a.b.off ? a.b.off : free(a.t) || wraps(a.t) ? a.b.r : 0;
    if (d < least - 0.02) out.push(['tape', a.id, least - d]);
  }
  return out;
}
/** the table with nothing in anything else, or null when there is no room. What was moved gives way, and what stands stays:
 *  was is the table before. A post or a log goes to the nearest clear floor, a head or a magnet along the tape
 *  @param {any} table {things, heads} @param {any} [was] @returns {any} */
function clear(table, was) {
  const same = (/** @type {any} */ a, /** @type {any} */ b) => !!a && !!b && a.kind === b.kind && a.x === b.x && a.y === b.y && radius(a) === radius(b), old = was ? was.things : [];
  let things = table.things.slice(); const on = things.map((/** @type {any} */ _t, /** @type {number} */ k) => k).filter((/** @type {number} */ k) => !places(things[k])), stays = (/** @type {number} */ k) => (old.includes(table.things[k]) || same(old[k], table.things[k]) ? 0 : 1);
  on.sort((/** @type {number} */ a, /** @type {number} */ b) => (free(things[a]) ? 2 : 0) - (free(things[b]) ? 2 : 0) || stays(a) - stays(b) || a - b);
  /** @type {any[]} */ const down = [];
  for (const k of on) { if (!free(things[k])) { const p = berth(things[k], down, 1.5); if (!p) return null; if (p.x !== things[k].x || p.y !== things[k].y) things[k] = { ...things[k], ...p }; } down.push(things[k]); }
  things = settle(things); const path = solve(things), heads = (table.heads || []).slice(), set = things.filter((/** @type {any} */ t) => wraps(t)).map(round);
  for (const k of on) if (free(things[k])) { // (a marble, on clear floor)
    const t = things[k], ok = (/** @type {number} */ x, /** @type {number} */ y) => nearest(path, x, y).d >= radius(t) + GAP && set.every((/** @type {any} */ b) => toLine(b, x, y) >= b.r + radius(t) + GAP); let p = ok(t.x, t.y) ? t : null;
    for (let r = 0.5; !p && r < 400; r *= 1.12) for (let i = 0; i < 24 && !p; ++i) { const x = Math.round((t.x + Math.cos(i / 24 * TAU) * r) * 10) / 10, y = Math.round((t.y + Math.sin(i / 24 * TAU) * r) * 10) / 10; if (ok(x, y)) p = { x, y }; }
    if (!p) return null; if (p !== t) things[k] = { ...t, x: p.x, y: p.y }; set.push(round(things[k]));
  }
  const put = (/** @type {any} */ t) => { // the nearest clear place along the tape
    const ok = (/** @type {number} */ s) => { const b = body(path, t, s); return set.every((/** @type {any} */ o) => between(o, b) >= 0) && (!b.off || nearest(path, b.x0, b.y0).d >= b.off - 0.02); }, at = t.at || 0;
    if (ok(at)) { set.push(body(path, t, at)); return t; }
    const step = Math.min(0.5, path.length / 200) / path.length;
    for (let i = 1; i * step <= 0.5; ++i) for (const d of [i, -i]) if (ok(at + d * step)) {
      let lo = (Math.abs(d) - 1) * Math.sign(d) * step, hi = d * step; for (let q = 0; q < 12; ++q) { const m = (lo + hi) / 2; if (ok(at + m)) hi = m; else lo = m; }
      let s = at + hi; s = fine(s - Math.floor(s)); if (!ok(s)) s = fine(at + d * step - Math.floor(at + d * step)); set.push(body(path, t, s)); return { ...t, at: s };
    }
    return null;
  };
  const moved = (/** @type {any} */ a, /** @type {any} */ b) => (!was || (a && b && a.kind === b.kind && a.swing === b.swing && Math.abs((a.at || 0) - (b.at || 0)) < 1e-9) ? 0 : 1), list = [...heads.map((/** @type {any} */ t, /** @type {number} */ k) => ({ t, k, to: heads, late: moved(was?.heads?.[k], t) + (t.kind === 'OFF' ? 4 : 0) })), ...things.map((/** @type {any} */ t, /** @type {number} */ k) => ({ t, k, to: things, late: moved(old[k], t) })).filter((/** @type {any} */ e) => places(e.t))];
  // (more than one thing has moved along the tape: they were carried, and the one in the hand is not told from them)
  list.sort((a, b) => a.late - b.late);
  for (const e of list) { const p = put(e.t); if (!p) return null; e.to[e.k] = p; }
  const all = { ...table, things, heads }; return clashes(all).length ? null : all;
}
/** the nearest floor clear of what is down @param {any} t @param {any[]} down @param {number} gap */
function berth(t, down, gap) {
  const r = radius(t), x = +t.x || 0, y = +t.y || 0, ok = (/** @type {number} */ a, /** @type {number} */ b) => down.every(o => Math.hypot(a - o.x, b - o.y) >= r + radius(o) + gap - 1e-6); if (ok(x, y)) return { x, y };
  let best = /** @type {any} */ (null), bd = Infinity; const to = (/** @type {number} */ a, /** @type {number} */ b) => { const d = Math.hypot(a - x, b - y); if (d < bd && ok(a, b)) { bd = d; best = { x: a, y: b }; } }, e = 0.02;
  for (const o of down) { const l = r + radius(o) + gap + e, d = Math.hypot(x - o.x, y - o.y); if (d > 1e-6) to(o.x + (x - o.x) / d * l, o.y + (y - o.y) / d * l); else to(o.x + l, o.y); }
  for (let i = 0; i < down.length; ++i) for (let j = 0; j < i; ++j) { // (in the nook of two)
    const a = down[i], b = down[j], ra = r + radius(a) + gap + e, rb = r + radius(b) + gap + e, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d < 1e-6 || d > ra + rb || d < Math.abs(ra - rb)) continue;
    const m = (d * d + ra * ra - rb * rb) / (2 * d), h = Math.sqrt(Math.max(0, ra * ra - m * m)); for (const q of [h, -h]) to(a.x + (dx * m - dy * q) / d, a.y + (dy * m + dx * q) / d);
  }
  return best && { x: Math.round(best.x * 100) / 100, y: Math.round(best.y * 100) / 100 };
}
root.S88TapePath = { FREE, LOGS, free, body, clashes, clear, WRAPS, SIZE, wraps, radius, solve, point, nearest, settle, carry, stretch, zigzag };
if (typeof module !== 'undefined' && module.exports) module.exports = root.S88TapePath;
})(typeof window !== 'undefined' ? window : globalThis);
