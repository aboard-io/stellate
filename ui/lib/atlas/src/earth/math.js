// @ts-check
// THE EARTH UNDER A MAP (docs/ZUI-EARTH.md): where a place is on a flat map, where the eye is, and which places stand together from how
// close. No page, no clock: numbers in, numbers out. All of the earth is a square of 1 by 1 (Mercator, as far as 85 degrees), and it goes round. MIT

/** @typedef {import('../../../../../types/earth.js').Eye} Eye */
/** @typedef {import('../../../../../types/earth.js').Win} Window */
/** @typedef {import('../../../../../types/earth.js').XY} XY */
/** @typedef {import('../../../../../types/earth.js').Spot} Spot */
/** @typedef {import('../../../../../types/earth.js').Round} Round */
/** @typedef {import('../../../../../types/earth.js').Gathered} Gathered */
/** @typedef {import('../../../../../types/earth.js').Mark} Mark */
/** left, top, right, bottom @typedef {[number, number, number, number]} Q */

/** as near the poles as the map goes, in degrees */ const RIM = 85.05112878;
/** the closest one comes: a pixel is 76 metres at the equator */ const CLOSEST = 19;
/** two marks are at least so far apart, in pixels */ const APART = 30;
/** where one begins: all of the earth @type {Eye} */ const START = { x: 0.53, y: 0.4, z: 0 };
/** more than there are cells in a row */ const MANY = 2 ** 24;
const RAD = Math.PI / 180, clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));

/** @param {number} lon @param {number} lat in degrees @returns {[number, number]} */
const onMap = (lon, lat) => { const s = Math.sin(clamp(lat, -RIM, RIM) * RAD); return [lon / 360 + 0.5, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
/** and back @param {number} x @param {number} y @returns {[number, number]} */
const onEarth = (x, y) => [((x % 1 + 1) % 1 - 0.5) * 360, Math.atan(Math.sinh((0.5 - y) * 2 * Math.PI)) / RAD];

/** the farthest one goes: the earth is as wide as the window, and not lower than most of it @param {Window} win */
const least = win => Math.log2(Math.max(win.w, win.h * 0.72));
/** An eye where it can be: no closer and no farther than there is, and with no more beyond the poles than has to be @param {Eye} e @param {Window} win @returns {Eye} */
const hold = (e, win) => {
  const z = clamp(e.z, least(win), Math.max(CLOSEST, least(win))), half = win.h / 2 / 2 ** z;
  return { x: (e.x % 1 + 1) % 1, y: half >= 0.5 ? 0.5 : clamp(e.y, half, 1 - half), z };
};
/** the ground goes along by so many pixels @param {Eye} e @param {number} dx @param {number} dy @param {Window} win */
const along = (e, dx, dy, win) => hold({ x: e.x - dx / 2 ** e.z, y: e.y - dy / 2 ** e.z, z: e.z }, win);
/** closer by so many doublings; what is at `p` stays there @param {Eye} e @param {number} by @param {{ x: number, y: number } | null} p in pixels of the window @param {Window} win */
const closer = (e, by, p, win) => {
  const z = clamp(e.z + by, least(win), Math.max(CLOSEST, least(win))), px = (p?.x ?? win.w / 2) - win.w / 2, py = (p?.y ?? win.h / 2) - win.h / 2, d = 2 ** -e.z - 2 ** -z;
  return hold({ x: e.x + px * d, y: e.y + py * d, z }, win);
};
/** all of these in the window, no closer than `most` @param {Array<{ x: number, y: number }>} l @param {Window} win @param {number} [most] @returns {Eye} */
const about = (l, win, most = 11) => {
  if (!l.length) return hold(START, win);
  // (they may lie on both sides of where the map is cut: the widest empty stretch is what is left out)
  const xs = l.map(p => p.x).sort((a, b) => a - b); let x0 = /** @type {number} */ (xs[0]), gap = 1 - /** @type {number} */ (xs[xs.length - 1]) + x0;
  for (let i = 1; i < xs.length; ++i) { const a = /** @type {number} */ (xs[i - 1]), b = /** @type {number} */ (xs[i]); if (b - a > gap) { gap = b - a; x0 = b; } }
  let y0 = Infinity, y1 = -Infinity; for (const p of l) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const wide = 1 - gap; return hold({ x: x0 + wide / 2, y: (y0 + y1) / 2, z: Math.min(most, Math.log2(0.8 * Math.min(win.w / Math.max(wide, 1e-9), win.h / Math.max(y1 - y0, 1e-9)))) }, win);
};
/** where that is in the window: the nearest of its places, for the earth goes round @param {Eye} e @param {Window} win @param {number} x @param {number} y */
const seenAt = (e, win, x, y) => { const s = 2 ** e.z, d = x - e.x; return { x: win.w / 2 + (d - Math.round(d)) * s, y: win.h / 2 + (y - e.y) * s }; };
/** what is there @param {Eye} e @param {Window} win @param {{ x: number, y: number }} p */
const under = (e, win, p) => ({ x: e.x + (p.x - win.w / 2) / 2 ** e.z, y: e.y + (p.y - win.h / 2) / 2 ** e.z });

/** the weightiest first, and of the same weight the first @param {Spot[]} l */
const byWorth = l => l.map((_, i) => i).sort((a, b) => /** @type {Spot} */ (l[b]).worth - /** @type {Spot} */ (l[a]).worth || a - b);

/** WHICH STAND TOGETHER. From far off the weightiest stands for what is about it. Closer in, what is far enough from all that stand already stands by itself, the
 * weightiest first; and once it does, it does from every place closer. It depends on how close one is and on nothing else: neither on where one looks, nor on when.
 * @param {ArrayLike<Spot> & Iterable<Spot, unknown, unknown>} l @param {{ apart?: number, least?: number, most?: number, step?: number }} [o] @returns {Gathered} */
const gather = (l, { apart = APART, least = 8, most = CLOSEST, step = 0.5 } = {}) => {
  const n = l.length, all = [...l], order = byWorth(all), from = new Float64Array(n).fill(Infinity), /** @type {Int32Array[]} */ up = [];
  for (let z = least; z <= most + 1e-9; z += step) {
    const near = apart / 2 ** z, side = Math.max(1, Math.floor(1 / near)), /** @type {Map<number, number[]>} */ cells = new Map(), to = new Int32Array(n).fill(-1);
    const cell = (/** @type {number} */ v) => Math.floor(v * side), put = (/** @type {number} */ i) => { const p = /** @type {Spot} */ (all[i]), k = cell(p.y) * side + cell(p.x) % side, c = cells.get(k); if (c) c.push(i); else cells.set(k, [i]); to[i] = i; };
    const nearest = (/** @type {number} */ i) => {
      const p = /** @type {Spot} */ (all[i]), cx = cell(p.x), cy = cell(p.y); let best = -1, d = near * near;
      /** @type {Set<number>} */ const tried = new Set(); for (let a = -1; a <= 1; ++a) for (let b = -1; b <= 1; ++b) { const k = (cy + a) * side + (cx + b + side) % side; if (tried.has(k)) continue; tried.add(k); for (const j of cells.get(k) ?? []) { const o = /** @type {Spot} */ (all[j]); let dx = Math.abs(o.x - p.x); dx = Math.min(dx, 1 - dx); const q = dx * dx + (o.y - p.y) ** 2; if (q < d) { d = q; best = j; } } }
      return best;
    };
    for (const i of order) if (/** @type {number} */ (from[i]) < z) put(i);
    for (const i of order) if (/** @type {number} */ (to[i]) < 0) { if (nearest(i) < 0) { from[i] = z; put(i); } }
    for (const i of order) if (/** @type {number} */ (to[i]) < 0) to[i] = nearest(i);
    up.push(to);
  }
  return { least, step, up, from };
};
/** for each spot, what it stands with from so close @param {Gathered} g @param {number} z */
const together = (g, z) => /** @type {Int32Array} */ (g.up[clamp(Math.floor((z - g.least) / g.step + 1e-6), 0, g.up.length - 1)]);

/** What there is to see: of things in a row, each at a spot, those from `a` until `b`, by what they stand with. The most things first
 * @param {Int32Array} up from `together` @param {{ at: ArrayLike<number>, worth: ArrayLike<number> }} things @param {number} a @param {number} b
 * @param {((i: number) => boolean) | null} [keep] @param {Iterable<number, unknown, unknown>} [more] others that belong here too @returns {Mark[]} */
const tally = (up, things, a, b, keep = null, more = []) => {
  /** @type {Map<number, Mark>} */ const got = new Map();
  const add = (/** @type {number} */ i) => {
    if (keep && !keep(i)) return; const at = /** @type {number} */ (things.at[i]), of = /** @type {number} */ (up[at]), m = got.get(of);
    if (!m) got.set(of, { of, n: 1, best: i, at }); else { ++m.n; if (/** @type {number} */ (things.worth[i]) > /** @type {number} */ (things.worth[m.best])) { m.best = i; m.at = at; } }
  };
  for (let i = a; i < b; ++i) add(i); for (const i of more) if (i < a || i >= b) add(i);
  return [...got.values()].sort((p, q) => q.n - p.n || p.of - q.of);
};
/** how wide a mark of so many is, from its middle: twice the area for four times as many @param {number} n */
const round = n => Math.min(17, 3.5 + 1.9 * Math.log2(1 + n) ** 0.92);

/** WHICH HAVE THEIR NAME BESIDE THEM. The weightiest first, each where nothing stands yet: to the right of its mark, or the left. It does not look at the window's edge, so nothing changes as one goes along
 * @param {Round[]} l in pixels @param {{ w: number, h: number, gap?: number }} size of a name @returns {Array<1 | -1 | 0>} */
const named = (l, { w, h, gap = 6 }) => {
  /** @type {Map<number, Q[]>} */ const cells = new Map(), C = 96;
  const over = (/** @type {Q} */ q, /** @type {(l: Q[], k: number) => boolean} */ f) => { for (let i = Math.floor(q[0] / C); i <= Math.floor(q[2] / C); ++i) for (let j = Math.floor(q[1] / C); j <= Math.floor(q[3] / C); ++j) if (f(cells.get(i * MANY + j) ?? [], i * MANY + j)) return true; return false; };
  const put = (/** @type {Q} */ q) => { over(q, (had, k) => { had.push(q); cells.set(k, had); return false; }); };
  /** @type {Array<1 | -1 | 0>} */ const out = l.map(() => 0), order = byWorth(l);
  // (a mark is in the way of a name only when it is as weighty as most that are named, or a crowd of small ones would leave no name at all)
  for (const i of order) for (const side of /** @type {const} */ ([1, -1])) {
    const m = /** @type {Round} */ (l[i]), x = side > 0 ? m.x + m.r + gap : m.x - m.r - gap - w, q = /** @type {Q} */ ([x, m.y - h / 2, x + w, m.y + h / 2]);
    if (over(q, (had) => had.some(b => q[0] < b[2] && b[0] < q[2] && q[1] < b[3] && b[1] < q[3]))) continue;
    out[i] = side; put(q); put([m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r]); break;
  }
  return out;
};

/** a card that stands beside its mark begins so far over it */ const LIFT = 28;
/** where a card stands: at the right of its mark (1), at the left (-1), or under it (2) @param {{ x: number, y: number, r: number }} m @param {1 | -1 | 2} side @param {{ w: number, h: number }} size @returns {Q} */
const cardAt = (m, side, { w, h }, gap = 8) => { const x = side === 2 ? m.x - w / 2 : side > 0 ? m.x + m.r + gap : m.x - m.r - gap - w, y = side === 2 ? m.y + m.r + gap : m.y - LIFT; return [x, y, x + w, y + h]; };
/** WHICH HAVE ROOM FOR A CARD. Of those that have their name beside them, the weightiest first: each whose card lies over no other mark, no name of one that has no card,
 * and no other card. A crowded place has none, one that stands alone has its own. Like `named` it does not look at the window's edge
 * @param {Round[]} l in pixels @param {Array<1 | -1 | 0>} names from `named` @param {(i: number) => number} high how high its card is
 * @param {{ w: number, name: { w: number, h: number, gap?: number }, under?: boolean }} o `w`: how wide a card is; `under`: only under its mark, where there is no room beside @returns {Array<1 | -1 | 2 | 0>} */
const opening = (l, names, high, { w, name, under = false }) => {
  const C = 256, /** @type {Map<number, Array<{ i: number, q: Q }>>} */ cells = new Map(), gap = name.gap ?? 6, /** @type {Array<1 | -1 | 2 | 0>} */ out = l.map(() => 0);
  const each = (/** @type {Q} */ q, /** @type {(k: number) => boolean} */ f) => { for (let a = Math.floor(q[0] / C); a <= Math.floor(q[2] / C); ++a) for (let b = Math.floor(q[1] / C); b <= Math.floor(q[3] / C); ++b) if (f(a * MANY + b)) return true; return false; };
  const put = (/** @type {number} */ i, /** @type {Q} */ q) => { each(q, k => { const c = cells.get(k), e = { i, q }; if (c) c.push(e); else cells.set(k, [e]); return false; }); };
  l.forEach((m, i) => { put(i, [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r]); const side = names[i]; if (side) { const x = side > 0 ? m.x + m.r + gap : m.x - m.r - gap - name.w; put(i, [x, m.y - name.h / 2, x + name.w, m.y + name.h / 2]); } });
  // (what it lies over may be its own: its name goes when its card is there)
  const free = (/** @type {number} */ i, /** @type {Q} */ q) => !each(q, k => (cells.get(k) ?? []).some(b => b.i !== i && q[0] < b.q[2] && b.q[0] < q[2] && q[1] < b.q[3] && b.q[1] < q[3]));
  for (const i of byWorth(l)) { const by = names[i]; if (by) for (const side of /** @type {Array<1 | -1 | 2>} */ (under ? [2] : [by, -by, 2])) {
    const q = cardAt(/** @type {Round} */ (l[i]), side, { w, h: high(i) }); if (free(i, q)) { out[i] = side; put(i, q); break; }
  } }
  return out;
};

export { APART, CLOSEST, LIFT, RIM, START, about, along, cardAt, closer, gather, hold, least, named, onEarth, onMap, opening, round, seenAt, tally, together, under };
