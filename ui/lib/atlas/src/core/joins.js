// @ts-check
// WHAT FEEDS WHAT: lines between things on the map, for a plug-in that says so (`joins` of an overlay). A line goes from the right
// side of one thing to the left side of another, so it is of use where a layout puts the second to the right of the first. An
// end that is not seen is taken from what it is in; where both ends are in the same thing there is nothing to say. MIT
/** @typedef {import('../../../../../types/plugin.js').Join} Join */
/** @typedef {import('./walk.js').Shown} Shown */
/** @typedef {import('../../index.js').Rect} Rect */
/** where a curve is at t, from 0 to 1 @typedef {(t: number) => readonly [x: number, y: number]} Curve */
const STEPS = 14, FAINT = 0.13;
/** what a loop inside a list reads of it, which is there @param {readonly number[]} l @param {number} i */
const num = (l, i) => /** @type {number} */ (l[i]);
/** with more lines than this, none looks for a way round */ const ROUND = 80;

/** @param {readonly Join[]} joins @param {{ shown: readonly Shown[], win: { w: number, h: number }, unit: number,
 *   way: (id: string) => readonly string[], colorOf: (color: string) => string }} o
 * @returns {{ ops: import('../../index.js').Op[], live: boolean }} live: something goes through one of them now */
function joined(joins, { shown, win, unit: u, way, colorOf }) {
  const by = new Map(shown.map(s => [s.id, s])), /** @type {import('../../index.js').Op[]} */ ops = [];
  let live = false;
  const at = (/** @type {string} */ id) => by.get(id) || by.get(way(id).findLast(q => by.has(q)) || '');
  for (const j of joins) {
    const a = at(j.from), b = at(j.to);
    if (!a || !b || a === b) continue;
    if (j.any) {
      if (Math.max(a.x + a.w, b.x + b.w) < 0 || Math.min(a.x, b.x) > win.w || Math.max(a.y + a.h, b.y + b.h) < 0 || Math.min(a.y, b.y) > win.h) continue;
      const others = joins.length > ROUND ? [] : shown.filter(s => s.up === a.up && s !== a && s !== b);
      for (const points of arrow(a, b, others, u)) ops.push({ op: 'line', points, width: (1 + 2 * (j.much ?? 0.3)) * u, color: colorOf(j.color), a: j.faint ? 0.3 : 0.9, id: `${j.from} to ${j.to}` });
      continue;
    }
    if (b.x < a.x + a.w - 1) continue;
    const level = Math.max(0, Math.min(1, j.level?.() || 0)), gap = b.x - a.x - a.w;
    if (level > 0.01) live = true;
    const x0 = a.x + a.w, y0 = a.y + a.h / 2, x1 = b.x, y1 = b.y + b.h / 2;
    if (x1 < 0 || x0 > win.w || Math.max(y0, b.y + b.h) < 0 || Math.min(y0, b.y) > win.h) continue;
    const width = (1 + 2 * (j.much ?? 0.3) + 3 * level) * u, alpha = Math.min(1, (j.faint ? FAINT : 0.75) + level * 0.3);
    /** @type {number[]} */ let points = [];
    if (j.under) {
      // (the gap is that beside what it comes from, before the next thing)
      const next = shown.filter(s => s.x >= x0 - 1 && s.x < x1 && s.up === b.up).reduce((x, s) => Math.min(x, s.x), x1);
      const x = x0 + (next - x0) * 0.4, y = b.y + b.h - Math.min(6 * u, b.h / 12);
      points = [x0, y0, x, y0, x, y, x1, y];
    } else for (let i = 0; i <= STEPS; ++i) {
      const t = i / STEPS, s = t * t * (3 - 2 * t);
      points.push(x0 + gap * t, y0 + (y1 - y0) * s);
    }
    ops.push({ op: 'line', points, width, color: colorOf(j.color), a: alpha, id: `${j.from} to ${j.to}` });
  }
  return { ops, live };
}
/** From one side to the nearest of the other, the way that all of it goes, with a point at its end. What goes back goes round the
 * outside. It is the first curve, from the straightest on, that touches no box and stays where the others are; when there is none
 * it goes behind them, for a line over a thing would say that it is a part of the way
 * @param {Rect} a @param {Rect} b @param {readonly Rect[]} others @param {number} u @returns {number[][]} */
function arrow(a, b, others, u) {
  const all = [a, b, ...others], edge = 16 * u, MANY = others.length ? 96 : 24, near = 3 * u;
  const left = Math.min(...all.map(o => o.x)) - edge, right = Math.max(...all.map(o => o.x + o.w)) + edge, top = Math.min(...all.map(o => o.y)) - edge, foot = Math.max(...all.map(o => o.y + o.h)) + edge;
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2, tall = foot - top > right - left, below = b.y > a.y + a.h, beside = b.x > a.x + a.w;
  const back = !below && !beside, down = below && (tall || !beside), upright = back ? Math.abs(by - ay) >= Math.abs(bx - ax) : down;
  const unit = Math.max(8 * u, (upright ? Math.min(a.w, b.w) : Math.min(a.h, b.h)) / 5);
  // (along the way that it goes, no line leaves the stretch between the two, so only the boxes there can be in its way. They are four
  // numbers each, one after another, from and to along and across: this is asked some thousand times for a line)
  const start = back ? upright ? ay : ax : down ? a.y + a.h : a.x + a.w, end = back ? upright ? by : bx : down ? b.y : b.x;
  const low = Math.min(start, end) - 1, high = Math.max(start, end) + 1, stretch = /** @type {number[]} */ ([]);
  for (let i = 0; i < all.length; ++i) {
    const o = /** @type {Rect} */ (all[i]), m = i < 2 ? -0.01 : near, l0 = (upright ? o.y : o.x) - m, l1 = upright ? o.y + o.h + m : o.x + o.w + m;
    if (l1 > low && l0 < high) stretch.push(l0, l1, (upright ? o.x : o.y) - m, upright ? o.x + o.w + m : o.y + o.h + m);
  }
  const inside = (/** @type {ReturnType<Curve>} */ q, some = stretch) => {
    const along = upright ? q[1] : q[0], across = upright ? q[0] : q[1];
    for (let i = 0; i < some.length; i += 4) if (along > num(some, i) && along < num(some, i + 1) && across > num(some, i + 2) && across < num(some, i + 3)) return true;
    return false;
  };
  /** @typedef {{ at: Curve, off: number, side: number }} Way */
  /** @param {number} off how far its middle is from where it would be @param {number} side of those that go back @returns {Way} */
  const bent = (off, side) => ({ off, side, at: t => {
    const s = t * t * (3 - 2 * t), o = off * 4 * t * (1 - t), mix = (/** @type {number} */ p, /** @type {number} */ q, k = t) => p + (q - p) * k;
    if (!back) return down ? [mix(ax, bx, s) + o, mix(a.y + a.h, b.y)] : [mix(a.x + a.w, b.x), mix(ay, by, s) + o];
    return upright ? [Math.max(left, Math.min(right, mix(ax + side * a.w / 2, bx + side * b.w / 2) + side * o)), mix(ay, by)]
      : [mix(ax, bx), Math.max(top, Math.min(foot, mix(ay + side * a.h / 2, by + side * b.h / 2) + side * o))];
  } });
  const out = upright ? ax + bx < left + right - 1 ? -1 : 1 : ay + by > top + foot + 1 ? 1 : -1;
  const ways = Array.from({ length: others.length ? 24 : 1 }, (/** @type {undefined} */ _, k) => back ? bent((1 + (k >> 1)) * unit, k % 2 ? -out : out) : bent((k % 2 ? 1 : -1) * Math.ceil(k / 2) * unit / 2, 0));
  // (from the middle out: there it bends most, and is most often in the way of something)
  const free = (/** @type {Way} */ { at: f, off, side }) => {
    // (and across it, none goes further than it is bent)
    const p = (upright ? ax : ay) + side * (upright ? a.w : a.h) / 2, q = (upright ? bx : by) + side * (upright ? b.w : b.h) / 2, far = Math.abs(off) + 1;
    const from = Math.min(p, q) - far, to = Math.max(p, q) + far, some = /** @type {number[]} */ ([]);
    for (let i = 0; i < stretch.length; i += 4) if (num(stretch, i + 3) > from && num(stretch, i + 2) < to) some.push(num(stretch, i), num(stretch, i + 1), num(stretch, i + 2), num(stretch, i + 3));
    for (let i = 0; i <= MANY; ++i) { const q = f((MANY + (i % 2 ? i + 1 : -i)) / 2 / MANY); if (q[0] < left || q[0] > right || q[1] < top || q[1] > foot || inside(q, some)) return false; }
    return true;
  };
  const way = (ways.find(free) || /** @type {Way} */ (ways[0])).at;
  /** a dot that lies on the way from the one before it to the next is not needed @param {number[]} l @param {ReturnType<Curve>} q */
  const add = (l, [x, y]) => {
    const [px, py, qx, qy] = /** @type {[number, number, number, number]} */ (l.slice(-4));
    if (l.length > 3 && Math.abs((qx - px) * (y - py) - (qy - py) * (x - px)) < 0.01 * u * Math.hypot(x - px, y - py)) l.length -= 2;
    l.push(x, y);
  };
  // (cut just where it goes behind)
  /** @type {number[][]} */ const lines = [];
  const last = () => /** @type {number[]} */ (lines.at(-1));
  for (let i = 0, was = true; i <= MANY; ++i) {
    const q = way(i / MANY), hid = inside(q);
    if (i && hid !== was) {
      let p = (i - 1) / MANY, r = i / MANY;
      for (let n = 0; n < 7; ++n) { const m = (p + r) / 2; if (inside(way(m)) === was) p = m; else r = m; }
      if (was) lines.push([]);
      add(last(), way(was ? r : p));
    } else if (!i && !hid) lines.push([]);
    if (!hid) add(last(), q);
    was = hid;
  }
  const [px, py] = way(1 - 2 / MANY), [x, y] = way(1), n = Math.hypot(x - px, y - py) || 1, ex = (x - px) / n * 5 * u, ey = (y - py) / n * 5 * u;
  return [...lines.filter(l => l.length > 2), [x - ex - ey, y - ey + ex, x, y, x - ex + ey, y - ey - ex]];
}
export { joined };
