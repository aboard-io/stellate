// @ts-check
// THE MATH OF THE ZOOMABLE INTERFACE (docs/ZUI-MATH.md; the numbers of the sections are its). No page, no pixels, no clock: numbers in,
// numbers out. A port is right when it gives tests/atlas-vectors.json the same answers. MIT
import { classOf, fair, rows, step, strips } from './src/plugins/layouts.js';
/** @typedef {import('./index.js').View & { mapPoint?: MapPoint }} View */
/** @typedef {(x: number, y: number, from: number, to: number) => { x: number, y: number }} MapPoint */
/** @typedef {import('./index.js').Rect} Rect */
/** @typedef {{ w: number, h: number }} Size */
/** @typedef {import('./index.js').Insets} Insets */
/** a place on the screen @typedef {readonly [x: number, y: number]} Point */
const RHO = Math.SQRT2, FAR = 160, BACK = 0.86, OPEN_MS = 260, TAU = 325, DEEP = 2 ** 30;
const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, v));
const smooth = (/** @type {number} */ t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// A chunk's rectangles are relative to the whole chunk. Give each parent
// its own transform so an inline subtree and a cut one work the same way.
/** @typedef {{ c: import('./index.js').Chunk, kids: number[][] }} Tree */
/** @typedef {{ h: Tree, i: number }} NodeRef */
/** what the math asks of a space: space.js @typedef {{ source: { root: string }, peek(id: string): Tree | null }} Trees */
/** @param {Rect} f @param {Tree} h @param {number} i @returns {Rect} */
function child(f, h, i) {
  const r = h.c.rects, j = 4 * i;
  return { x: f.x + /** @type {number} */ (r[j]) * f.w, y: f.y + /** @type {number} */ (r[j + 1]) * f.h,
    w: /** @type {number} */ (r[j + 2]) * f.w, h: /** @type {number} */ (r[j + 3]) * f.h };
}

/** what a loop inside a list reads of it, which is there @param {readonly number[]} l @param {number} i */
const num = (l, i) => /** @type {number} */ (l[i]);
/** the children of a node @param {Tree} h @param {number} i */
const kidsOf = (h, i) => /** @type {number[]} */ (h.kids[i]);

/** @type {WeakMap<Tree, number[]>} */ const roofs = new WeakMap();
/** How high a heading's band is, from the room that the layout left for it. As soon as a thing can be opened (at 11 of room)
 * its heading has 18, or what is in it would lie over its name; on the way there it grows evenly
 * @param {number} room @param {number} high how high the thing is @param {number} unit */
function bandOf(room, high, unit) {
  const [from, opens, least] = [8 * unit, 11 * unit, 18 * unit];
  if (room <= from || room >= least) return room;
  const grown = from + (room - from) * (least - from) / (opens - from);
  return Math.max(room, Math.min(grown, least, 0.4 * high));
}
/** @param {Tree} h @param {number} i @returns {number} */
function roof(h, i) {
  let cache = roofs.get(h);
  if (!cache) roofs.set(h, cache = []);
  const had = cache[i];
  if (had != null) return had;
  const r = h.c.rects;
  let y = Infinity;
  for (const k of kidsOf(h, i)) {
    // Empty space above a note on a staff is part of the data.
    if (num(h.c.more, k) & 4) return cache[i] = 0;
    y = Math.min(y, num(r, 4 * k + 1));
  }
  return cache[i] = clamp((y - num(r, 4 * i + 1)) / num(r, 4 * i + 3), 0, 1);
}

/** @type {WeakMap<Tree, Array<[left: number, right: number, foot: number]>>} */ const ends = new WeakMap();
/** Where what is in a thing begins and stops, as shares of its box: left, right, bottom.
 * @param {Tree} h @param {number} i @returns {[left: number, right: number, foot: number]} */
function reach(h, i) {
  let cache = ends.get(h);
  if (!cache) ends.set(h, cache = []);
  const had = cache[i];
  if (had) return had;
  const r = h.c.rects, j = 4 * i;
  let left = Infinity, right = -Infinity, foot = -Infinity;
  for (const k of kidsOf(h, i)) {
    // (a note on a staff stands where it is)
    if (num(h.c.more, k) & 4) return cache[i] = [0, 1, 1];
    left = Math.min(left, num(r, 4 * k));
    right = Math.max(right, num(r, 4 * k) + num(r, 4 * k + 2));
    foot = Math.max(foot, num(r, 4 * k + 1) + num(r, 4 * k + 3));
  }
  const x = num(r, j), w = num(r, j + 2);
  return cache[i] = [clamp((left - x) / w, 0, 1), clamp((right - x) / w, 0, 1),
    clamp((foot - num(r, j + 1)) / num(r, j + 3), 0, 1)];
}

/** The outer entry owns the facts even at a chunk boundary.
 * @param {NodeRef} owner @param {Tree} h @param {number} i */
function single(owner, h, i) {
  const c = owner.h.c, j = owner.i, kids = kidsOf(h, i);
  return kids.length === 1 && !(num(c.more, j) & 30) && !c.notes[j]
    && !(num(h.c.more, num(kids, 0)) & 4);
}

/** The cap follows visual depth, independent of opening, loading and
 * font animation. Preserve the bottom and stretch from there to the band.
 * At the sides and the foot there is room for the frame to be seen whole:
 * the layout's gutter is a share of the box, which is nothing in a small one.
 * x1, x2, y1, y2: where what is in it begins and stops.
 * @param {Tree} h @param {number} i @param {Rect} s @param {number} depth
 * @param {number} unit @param {NodeRef} owner */
function inner(h, i, s, depth, unit, owner) {
  const r = h.c.rects, join = depth > 0 && single(owner, h, i);
  const j = 4 * i;
  // (the outermost has its name in the bar, so its room for one goes to what is in it)
  const share = join ? 0 : roof(h, i);
  // One line at 1.5 times the largest heading for this level.
  const cap = num([0, 21, 17, 14, 12], Math.min(4, depth)) * 1.5 * unit;
  const band = Math.min(bandOf(share * s.h, s.h, unit), cap);
  const height = share > 0 && share < 1 ? (s.h - band) / (1 - share) : s.h;
  const [left, right, foot] = reach(h, i);
  // (half the widest gap round the frame, and as much again as will do for its line and the focus)
  const least = depth > 0 && !join && kidsOf(h, i).length && !(i === 0 && h.c.keeps) ? Math.min(9 * unit, 0.05 * Math.min(s.w, s.h)) : 0;
  const x1 = s.x + Math.max(left * s.w, least), x2 = s.x + s.w - Math.max((1 - right) * s.w, least);
  // (a gutter at the foot is as wide as those at the sides. More than one is room that was left empty on purpose)
  const under = (1 - foot) * s.h, beside = Math.max(left, 1 - right) * s.w;
  const y1 = s.y + (share < 1 ? band : s.h);
  const y2 = s.y + s.h - Math.max(foot > 0.95 && beside > 0 ? Math.min(under, beside) : under, least);
  const wide = right > left ? (x2 - x1) / (right - left) : s.w;
  const high = share < 1 && foot > share ? (y2 - y1) / (foot - share) : height;
  const w = wide / num(r, j + 2), ht = high / num(r, j + 3);
  return { x: x1 - left * wide - num(r, j) * w, y: (share < 1 ? y1 - share * high : s.y) - num(r, j + 1) * ht,
    w, h: ht, band, join, x1, x2, y1, y2 };
}

/** A point between two of the stops of one box, at the same share between those of another
 * @param {number} p @param {number[]} a @param {number[]} b */
function along(p, a, b) {
  let n = 0;
  while (n < a.length - 2 && p > num(a, n + 1)) ++n;
  const at = num(a, n), wide = num(a, n + 1) - at, to = num(b, n);
  return to + (wide > 0 ? (p - at) / wide : 0) * (num(b, n + 1) - to);
}
/** Carry a point between two scales. At each level invert the old
 * transform and apply the new one. Stop in the band, gutter, leaf or
 * pending chunk. Pan is a translation, so no iteration is needed.
 * @param {Trees} space @param {number} unit @param {number} x @param {number} y
 * @param {number} from @param {number} to @returns {{ x: number, y: number }} */
function remap(space, unit, x, y, from, to) {
  let h = space.peek(space.source.root), i = 0, depth = 0;
  const scaled = x * to / from;
  if (!h) return { x: scaled, y: y * to / from };
  let a = { x: 0, y: 0, w: from, h: from / h.c.aspect };
  let b = { x: 0, y: 0, w: to, h: to / h.c.aspect };
  for (;;) {
    const owner = { h, i };
    if (i && num(h.c.more, i) & 1) {
      h = space.peek(/** @type {string} */ (h.c.ids[i]));
      i = 0;
    }
    const t = (y - a.y) / a.h;
    if (!h || !kidsOf(h, i).length || t < 0 || t > 1 || x < a.x || x > a.x + a.w)
      return { x: b.x + (x - a.x) * b.w / a.w, y: b.y + t * b.h };
    const f = inner(h, i, a, depth, unit, owner);
    const g = inner(h, i, b, depth, unit, owner);
    if (f.join) {
      i = num(kidsOf(h, i), 0);
      continue;
    }
    const u = (x - f.x) / f.w, v = (y - f.y) / f.h, r = h.c.rects;
    const k = kidsOf(h, i).find(k => {
      const j = 4 * k;
      return u >= num(r, j) && v >= num(r, j + 1) && u < num(r, j) + num(r, j + 2) && v < num(r, j + 1) + num(r, j + 3);
    });
    if (k == null) return {
      x: along(x, [a.x, f.x1, f.x2, a.x + a.w], [b.x, g.x1, g.x2, b.x + b.w]),
      y: along(y, [a.y, f.y1, f.y2, a.y + a.h], [b.y, g.y1, g.y2, b.y + b.h])
    };
    a = child(f, h, k);
    b = child(g, h, k);
    ++depth;
    i = k;
  }
}

/** Keep the local projection out of saved views and command arguments.
 * @param {View} v @param {Trees} space @param {number} unit @returns {View} */
function camera(v, space, unit) {
  return Object.defineProperty({ x: v.x, y: v.y, z: v.z }, 'mapPoint', {
    value: remap.bind(null, space, unit)
  });
}

// ---- 1, 2, 3, 4: the view and the hands
/** @param {View} v @param {number} x @param {number} y */
const toScreen = (v, x, y) => {
  if (!v.mapPoint) return { x: (x - v.x) * v.z, y: (y - v.y) * v.z };
  const p = v.mapPoint(x, y, 1, v.z);
  return { x: p.x - v.x * v.z, y: p.y - v.y * v.z };
};
/** @param {View} v @param {number} x @param {number} y */
const toWorld = (v, x, y) => v.mapPoint
  ? v.mapPoint(v.x * v.z + x, v.y * v.z + y, v.z, 1)
  : { x: v.x + x / v.z, y: v.y + y / v.z };
/** A named target may have been found at a different scale.
 * @param {View} v @param {Rect & { at?: (z: number) => Rect }} target @returns {Rect} */
function place(v, target) {
  const r = target.at ? target.at(v.z) : target;
  return { x: (r.x - v.x) * v.z, y: (r.y - v.y) * v.z, w: r.w * v.z, h: r.h * v.z };
}
/** the same world point stays under (px, py) @param {View} v @param {number} z @param {number} px @param {number} py @returns {View} */
const zoomTo = (v, z, px, py) => {
  if (!v.mapPoint) return { z, x: v.x + px * (1 / v.z - 1 / z), y: v.y + py * (1 / v.z - 1 / z) };
  const p = v.mapPoint(v.x * v.z + px, v.y * v.z + py, v.z, z);
  const next = { z, x: (p.x - px) / z, y: (p.y - py) / z };
  return Object.defineProperty(next, 'mapPoint', { value: v.mapPoint });
};
/** two fingers, from where the gesture began: `from` is the view then. Points are [x, y] on the screen
 * @param {View} from @param {Point} a0 @param {Point} b0 @param {Point} a @param {Point} b @param {number} [lo] @param {number} [hi] @returns {View} */
function pinch(from, a0, b0, a, b, lo = 0, hi = Infinity) {
  const far = (/** @type {Point} */ p, /** @type {Point} */ q) => Math.max(24, Math.hypot(q[0] - p[0], q[1] - p[1]));
  const z = clamp(from.z * far(a, b) / far(a0, b0), lo, hi);
  const x = (a0[0] + b0[0]) / 2, y = (a0[1] + b0[1]) / 2;
  const v = zoomTo(from, z, x, y);
  v.x += (x - (a[0] + b[0]) / 2) / z;
  v.y += (y - (a[1] + b[1]) / 2) / z;
  return v;
}
const wheelFactor = (/** @type {number} */ d) => Math.exp(-0.01 * clamp(d, -50, 50));
const notch = (/** @type {number} */ n) => Math.pow(1.25, n);
/** how far a let-go eye has gone after t ms, and whether it has stopped. v in units a second @param {number} v @param {number} t */
const coast = (v, t) => ({ d: v * TAU / 1000 * (1 - Math.exp(-t / TAU)), done: Math.abs(v) * Math.exp(-t / TAU) < 10 });

// ---- 5: hold a rectangle
/** @param {Rect} r @param {Size} win @param {{ share?: number, insets?: Insets, lo?: number, hi?: number }} [o] @returns {View} */
function hold(r, win, o = {}) {
  const i = o.insets || {}, l = i.left || 0, t = i.top || 0, w = Math.max(1, win.w - l - (i.right || 0)), h = Math.max(1, win.h - t - (i.bottom || 0));
  const z = clamp((o.share == null ? 0.9 : o.share) * Math.min(w / r.w, h / r.h), o.lo || 0, o.hi || Infinity);
  return { z, x: r.x + r.w / 2 - (l + w / 2) / z, y: r.y + r.h / 2 - (t + h / 2) / z };
}

// ---- 6: the way over
/** how far apart two views feel, how long the way takes, and where the eye is at t (0..1)
 * @param {View} a @param {View} b @param {Size} win */
function flight(a, b, win) {
  const w0 = win.w / a.z, w1 = win.w / b.z, k = win.h / win.w, cx = a.x + w0 / 2, cy = a.y + w0 * k / 2, dx = b.x + w1 / 2 - cx, dy = b.y + w1 * k / 2 - cy, u = Math.hypot(dx, dy);
  /** @type {(s: number) => [number, number]} how much of the way, and the width */ let at, S = 0;
  if (u < 1e-6 * Math.min(w0, w1)) { const l = Math.log(w1 / w0); S = Math.abs(l) / RHO; at = s => [S ? s / S : 1, w0 * Math.exp(Math.sign(l) * RHO * s)]; }
  else {
    const r2 = RHO * RHO, r4 = r2 * r2, b0 = (w1 * w1 - w0 * w0 + r4 * u * u) / (2 * w0 * r2 * u), b1 = (w1 * w1 - w0 * w0 - r4 * u * u) / (2 * w1 * r2 * u), r0 = -Math.asinh(b0), r1 = -Math.asinh(b1);
    S = (r1 - r0) / RHO; at = s => [w0 / r2 * Math.sinh(RHO * s) / Math.cosh(RHO * s + r0) / u, w0 * Math.cosh(r0) / Math.cosh(RHO * s + r0)];
  }
  const same = S < 0.002;
  return { S, ms: same ? 0 : clamp(420 * Math.pow(S, 0.6), 120, 1100),
    /** @param {number} t @returns {View} */ at(t) { if (t >= 1 || same) return { x: b.x, y: b.y, z: b.z }; if (t <= 0) return { x: a.x, y: a.y, z: a.z }; const [q, w] = at(S * smooth(t)); return { z: win.w / w, x: cx + dx * q - w / 2, y: cy + dy * q - w * k / 2 }; } };
}

// ---- 7: as deep as you like. r is in the parent's widths, both ways
/** @param {View} v @param {Rect} r @returns {View} */
const into = (v, r) => ({ x: (v.x - r.x) / r.w, y: (v.y - r.y) / r.w, z: v.z * r.w });
/** @param {View} v @param {Rect} r @returns {View} */
const outOf = (v, r) => ({ x: v.x * r.w + r.x, y: v.y * r.w + r.y, z: v.z / r.w });
const deep = (/** @type {View} */ v) => v.z > DEEP ? 1 : v.z < 1 / DEEP ? -1 : 0;

// ---- 8: what to draw, what to ask for
/** past a line, which is nearer going back than coming @param {number} e @param {number} line @param {boolean} was */
const past = (e, line, was) => e >= (was ? line * BACK : line);
/** how large a thing looks: the side of the square with as much ground. Width alone would leave a tall thin thing far for ever @param {Rect} s */
const extent = s => Math.sqrt(s.w * s.h);
/** near enough for what is in it to be drawn: large enough, or most of the window whatever its shape @param {Rect} s @param {Size} win @param {boolean} was @param {number} [far] */
const isNear = (s, win, was, far = FAR) => past(extent(s), far, was) || past(cover(s, win), 0.6, was) && past(Math.min(s.w, s.h), far / 8, was);
/** how open a thing is a moment later @param {number} q @param {boolean} near @param {number} dt */
const opening = (q, near, dt) => near ? Math.min(1, q + dt / OPEN_MS) : Math.max(0, q - dt / OPEN_MS);
const faceOf = (/** @type {number} */ q) => 1 - smooth(2 * q), underOf = (/** @type {number} */ q) => smooth(2 * q - 1);
/** @param {Rect} s on the screen @param {Size} win */
const inSight = (s, win) => s.x < win.w && s.y < win.h && s.x + s.w > 0 && s.y + s.h > 0;
/** the least is asked for first @param {Rect} s @param {Size} win */
function cost(s, win) { const cx = win.w / 2, cy = win.h / 2, dx = Math.max(s.x - cx, 0, cx - s.x - s.w), dy = Math.max(s.y - cy, 0, cy - s.y - s.h); return Math.hypot(dx, dy) / Math.sqrt(Math.max(1, s.w * s.h)); }

// ---- 9: where things go
// (how much ground each has, strips and rows are in src/plugins/layouts.js)
/** how much of the top of a thing is its heading's. The layout keeps it free and the drawing keeps to it @param {{ w: number, h: number }} r */
const head = r => Math.min(0.12 * r.h, 0.08 * r.w);
/** the ground inside a thing, under its heading @param {Rect} r @returns {Rect} */
const ground = r => { const g = 0.012 * Math.min(r.w, r.h), t = head(r); return { x: r.x + g, y: r.y + t, w: r.w - 2 * g, h: r.h - t - g }; };
/** a thing with the gap round it @param {Rect} r @param {number} g @returns {Rect} */
const inset = (r, g) => { const q = Math.min(g, r.w * 0.1, r.h * 0.1); return { x: r.x + q, y: r.y + q, w: r.w - 2 * q, h: r.h - 2 * q }; };
/** how much a new layout moved what stayed: 0 not at all @param {Record<string, Rect>} a @param {Record<string, Rect>} b @param {Rect} box */
function movedBy(a, b, box) { let s = 0, n = 0; for (const id in a) { const p = a[id], q = b[id]; if (p && q) { s += Math.hypot(p.x + p.w / 2 - q.x - q.w / 2, p.y + p.h / 2 - q.y - q.h / 2); ++n; } } return n ? s / n / Math.hypot(box.w, box.h) : 0; }

// ---- 10: lock
/** from where it is on the screen to the window, p from 0 to 1, with no swim @param {Rect} R @param {Rect} L @param {number} p @returns {Rect} */
function between(R, L, p) {
  /** @type {(x0: number, w0: number, x1: number, w1: number) => [number, number]} */ const axis = (x0, w0, x1, w1) => { if (!(w0 > 0 && w1 > 0)) return [x0 + (x1 - x0) * p, w0 + (w1 - w0) * p]; const c0 = x0 + w0 / 2, c1 = x1 + w1 / 2, w = w0 * Math.pow(w1 / w0, p); if (Math.abs(w0 - w1) < 1e-3 * w1) return [c0 + (c1 - c0) * p - w / 2, w]; const f = (c1 * w0 - c0 * w1) / (w0 - w1); return [f + (c0 - f) * w / w0 - w / 2, w]; };
  const [x, w] = axis(R.x, R.w, L.x, L.w), [y, h] = axis(R.y, R.h, L.y, L.h); return { x, y, w, h };
}
/** how much of the window a thing takes, of what is in sight @param {Rect} s @param {Size} win */
const cover = (s, win) => inSight(s, win) ? Math.max((Math.min(win.w, s.x + s.w) - Math.max(0, s.x)) / win.w, (Math.min(win.h, s.y + s.h) - Math.max(0, s.y)) / win.h) : 0;
/** the cover that counts for locking by coming near: none for a thing that is thin in the window, such as a row right across it, which is read and not entered @param {Rect} s @param {Size} win */
const faced = (s, win) => { if (!inSight(s, win)) return 0; const w = (Math.min(win.w, s.x + s.w) - Math.max(0, s.x)) / win.w, h = (Math.min(win.h, s.y + s.h) - Math.max(0, s.y)) / win.h; return Math.min(w, h) < 0.3 ? 0 : Math.max(w, h); };
/** how much smaller a locked thing is while it is pulled @param {number} f the gesture's scale so far @param {number} line */
const give = (f, line) => f >= 1 ? 1 : 1 - 0.12 * Math.min(1, (1 - f) / (1 - line));

// ---- 11: without a pointer
/** the next thing that way, or -1 @param {Rect} from @param {Rect[]} all @param {number} dx @param {number} dy */
function nextTo(from, all, dx, dy) { const cx = from.x + from.w / 2, cy = from.y + from.h / 2; let best = -1, least = Infinity; all.forEach((r, i) => { const x = r.x + r.w / 2 - cx, y = r.y + r.h / 2 - cy, along = x * dx + y * dy; if (along <= 1e-9 * Math.max(from.w, from.h)) return; const c = along + 2 * Math.hypot(x - along * dx, y - along * dy); if (c < least) { least = c; best = i; } }); return best; }

export { inner, child, camera, FAR, BACK, clamp, smooth, toScreen, toWorld, place,
  zoomTo, pinch, wheelFactor, notch, coast, hold, flight, into, outOf, deep, past, extent,
  isNear, opening, faceOf, underOf, inSight, cost, step, classOf, strips, rows, fair, head,
  ground, inset, movedBy, between, cover, faced, give, nextTo };
