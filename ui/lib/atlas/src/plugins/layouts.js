// @ts-check
// WHERE THINGS GO IN THE BOX THEY ARE IN, as a plug-in. Numbers in, numbers out, and the same answer each time: no page, no
// clock, no chance. Of the layouts that fit, the last wins. Each keeps the order it is given, leaves nothing outside, puts
// nothing over anything else, and moves little when one thing more comes. MIT
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/data.js').Size} Size */
/** @typedef {import('../../../../../types/plugin.js').Layout} Layout */
/** @typedef {import('../../index.js').Rect} Rect */
/** what a loop inside a list reads of it, which is there @param {readonly number[]} l @param {number} i */
const num = (l, i) => /** @type {number} */ (l[i]);

// ---- how much ground each has
/** a size as ground: damped, so that small things can be read beside large ones, and in steps of a half power of 2, so that an
 * edit seldom moves anything @param {number} w */
const step = w => Math.pow(2, Math.round(1.4 * Math.log2(Math.max(w, 1))) / 2);
/** which of a few classes a step is in: the large come first, and in a class the caller's order stays @param {number} s */
const classOf = s => Math.round(Math.log2(s) / 2);
/** Weights brought nearer to each other, so that small things have room for their names: the power 0.6, and none under a
 * quarter of an even share. The order of sizes stays @param {number[]} weights @returns {number[]} */
const fair = weights => {
  const p = weights.map(w => Math.pow(Math.max(0, w), 0.6));
  const least = p.reduce((a, b) => a + b, 0) / Math.max(1, p.length) / 4;
  return p.map(w => Math.max(w, least, 1e-9));
};

// ---- the three that the map has always had
/** An ordered treemap in strips. The rectangles come in the caller's order
 * @param {number[]} weights @param {Rect} box @returns {Rect[]} */
function strips(weights, box) {
  const n = weights.length, g = weights.map(step);
  const order = g.map((_, i) => i).sort((a, b) => classOf(num(g, b)) - classOf(num(g, a)) || a - b), w = order.map(i => num(g, i));
  const out = /** @type {Rect[]} */ (new Array(n));
  let done = 0, left = { x: box.x, y: box.y, w: box.w, h: box.h }, rest = w.reduce((a, b) => a + b, 0);
  // (a strip is laid along the shorter side of the ground that is left, as many things in it as keep them squarest.
  // A tall box is as bad as one that is wider by a fifth: names run across, and in a tall one a word has no room)
  while (done < n) {
    const down = left.w >= left.h, len = down ? left.h : left.w, k = left.w * left.h / rest;
    const bad = (/** @type {number} */ j) => {
      let a = 0, s = 0;
      for (let q = done; q < j; ++q) a += num(w, q) * k;
      const t = a / len;
      for (let q = done; q < j; ++q) {
        const l = num(w, q) * k / t, high = down ? l / t : t / l;
        s += high > 1 ? 1.2 * high : 1 / high;
      }
      return s / (j - done);
    };
    let j = done + 1, was = bad(j);
    while (j < n) {
      const next = bad(j + 1);
      if (next > was) break;
      was = next;
      ++j;
    }
    let a = 0, p = 0;
    for (let q = done; q < j; ++q) a += num(w, q);
    const t = j === n ? (down ? left.w : left.h) : a * k / len;
    for (let q = done; q < j; ++q) {
      const l = num(w, q) / a * len;
      out[num(order, q)] = down ? { x: left.x, y: left.y + p, w: t, h: l } : { x: left.x + p, y: left.y, w: l, h: t };
      p += l;
    }
    left = down ? { x: left.x + t, y: left.y, w: left.w - t, h: left.h }
      : { x: left.x, y: left.y + t, w: left.w, h: left.h - t };
    rest -= a;
    done = j;
  }
  return out;
}
/** What has an order of its own (the parts of a file, chapters, bars), laid as words are on a page: in rows, from the left, and
 * from the top. Where the rows end is chosen so that all of them together come nearest to boxes a little wider than high
 * @param {number[]} weights @param {Rect} box @returns {Rect[]} */
function rows(weights, box) {
  const WIDE = 1.7, n = weights.length, before = [0];
  for (const w of weights) before.push(num(before, before.length - 1) + Math.max(w, 1e-9));
  const all = before[n] || 1;
  const high = (/** @type {number} */ a, /** @type {number} */ b) => (num(before, b) - num(before, a)) / all * box.h;
  const bad = (/** @type {number} */ a, /** @type {number} */ b) => {
    const h = high(a, b), row = num(before, b) - num(before, a);
    let s = 0;
    for (let i = a; i < b; ++i) {
      const r = (num(before, i + 1) - num(before, i)) / row * box.w / h / WIDE;
      s += Math.max(r, 1 / r);
    }
    return s;
  };
  // (the best rows for the first so many are the best for fewer and one row more. A row has 40 at the most)
  const least = [0], from = [0];
  for (let b = 1; b <= n; ++b) {
    least[b] = Infinity;
    for (let a = b - 1; a >= 0 && a >= b - 40; --a) {
      const s = num(least, a) + bad(a, b);
      if (s < num(least, b)) { least[b] = s; from[b] = a; }
    }
  }
  const out = /** @type {Rect[]} */ (new Array(n));
  for (let b = n; b > 0; b = num(from, b)) {
    const a = num(from, b), row = num(before, b) - num(before, a), y = box.y + num(before, a) / all * box.h;
    for (let i = a; i < b; ++i) out[i] = { x: box.x + (num(before, i) - num(before, a)) / row * box.w, y,
      w: (num(before, i + 1) - num(before, i)) / row * box.w, h: high(a, b) };
  }
  return out;
}
/** @typedef {{ weight: number, main?: unknown, aside?: unknown }} Part */
/** The parts of a thing that has the same parts as others: the main ones beside each other, and the rest in a row under them
 * @param {readonly Part[]} parts @param {Rect} box
 * @param {number} [least] the smaller of two has this much at least @param {number} [foot] how high the row under them is
 * @returns {Rect[]} */
function plan(parts, box, least = 0.36, foot = 0) {
  const large = parts.filter(k => k.main && !k.aside);
  const main = large.length ? large : parts.some(k => k.aside) ? parts.filter(k => !k.aside) : [];
  const rest = parts.filter(k => !main.includes(k)), out = /** @type {Map<Part, Rect>} */ (new Map());
  const low = !rest.length ? 0 : !main.length ? 1 : foot ? Math.min(0.4, foot / box.h) : 0.24, h = box.h * low;
  const row = (/** @type {typeof rest} */ l, /** @type {Rect} */ b, /** @type {number[]} */ ws) => {
    const sum = ws.reduce((x, y) => x + y, 0);
    let at = 0;
    l.forEach((k, i) => {
      const w = b.w * num(ws, i) / sum;
      out.set(k, { x: b.x + at, y: b.y, w, h: b.h });
      at += w;
    });
  };
  if (main.length) {
    const f = fair(main.map(k => k.weight)), sum = f.reduce((x, y) => x + y, 0);
    const share = (/** @type {number} */ w) => Math.max(least, Math.min(1 - least, w / sum));
    row(main, { x: box.x, y: box.y, w: box.w, h: box.h - h }, f.length === 2 ? f.map(share) : f);
  }
  row(rest, { x: box.x, y: box.y + box.h - h, w: box.w, h }, rest.map(k => k.aside ? 0.6 : 1));
  return parts.map(k => /** @type {Rect} */ (out.get(k)));
}
/** things called by number (bar 1, bar 2 … bar 10), which are looked for in that order
 * @param {readonly { name: string }[]} things */
function numbered(things) {
  const [first] = things;
  if (!first || things.length < 3) return false;
  const stem = /^\D*(?=\d)/.exec(first.name)?.[0];
  return stem !== undefined && things.every(k => k.name.startsWith(stem) && /\d/.test(k.name[stem.length] || ''));
}

// ---- and two more
/** Names in columns, all as large as each other, down and then to the right. There are places for a few more than there are, so
 * that one more moves nothing until they are full @param {number} n @param {Size} box @returns {Rect[]} */
function columns(n, box) {
  const WIDE = 5, room = Math.ceil(Math.pow(2, Math.ceil(2 * Math.log2(Math.max(1, n)) - 1e-9) / 2));
  let across = 1, least = Infinity;
  for (let c = 1; c <= room; ++c) {
    const r = box.w / c / (box.h / Math.ceil(room / c)) / WIDE, bad = Math.max(r, 1 / r);
    if (bad < least) { least = bad; across = c; }
  }
  const down = Math.ceil(room / across), w = box.w / across, h = box.h / down;
  return Array.from({ length: n }, (/** @type {undefined} */ _, i) => ({ x: Math.floor(i / down) * w, y: i % down * h, w, h }));
}
/** Things at their time, which runs down. What was at once is side by side, and what was short is still high enough to be seen
 * @param {readonly (readonly [number, number])[]} when @param {Size} box @returns {Rect[]} */
function times(when, box) {
  const n = when.length, first = Math.min(...when.map(t => Math.min(...t))), last = Math.max(...when.map(t => Math.max(...t)));
  if (!(last > first)) return rows(when.map(() => 1), { x: 0, y: 0, ...box });
  const least = box.h / 48, y = (/** @type {number} */ t) => (t - first) / (last - first) * box.h;
  const spans = when.map(([a, b], i) => {
    const top = y(Math.min(a, b)), h = Math.max(least, y(Math.max(a, b)) - top);
    return { i, top: Math.min(top, box.h - h), h, lane: 0, from: Math.min(a, b) };
  }).sort((a, b) => a.top - b.top || a.from - b.from || a.i - b.i);
  const out = /** @type {Rect[]} */ (new Array(n));
  /** those that touch each other in time, and where each lane of them ends */
  let some = /** @type {typeof spans} */ ([]), ends = /** @type {number[]} */ ([]);
  const lay = () => {
    const w = box.w / ends.length;
    for (const s of some) out[s.i] = { x: s.lane * w, y: s.top, w, h: s.h };
    some = [];
    ends = [];
  };
  for (const s of spans) {
    if (some.length && s.top >= Math.max(...ends) - 1e-9) lay();
    const free = ends.findIndex(e => e <= s.top + 1e-9);
    s.lane = free < 0 ? ends.length : free;
    ends[s.lane] = s.top + s.h;
    some.push(s);
  }
  lay();
  return out;
}

// ---- as a plug-in
const quads = (/** @type {Rect[]} */ l) => l.map(r => /** @type {const} */ ([r.x, r.y, r.w, r.h]));
const whole = (/** @type {Size} */ b) => ({ x: 0, y: 0, w: b.w, h: b.h });
const sizes = (/** @type {readonly Thing[]} */ l) => fair(l.map(t => t.size));
const PARTS = 12;
/** what a thing says of itself as a part @param {Thing} t @returns {{ main?: unknown, aside?: unknown }} */
const partOf = t => t.data ?? {};
/** @type {Readonly<Record<'treemap' | 'rows' | 'plan' | 'columns' | 'time', Layout>>} */
const layouts = {
  treemap: { name: 'By size', fits: () => true,
    place: (things, box) => quads(strips(sizes(things), whole(box))) },
  // (sizes go in steps here too, so that what is live moves nothing with every change)
  rows: { name: 'In rows, in order',
    fits: l => numbered(l) || l.length > 1 && l.every(t => t.order !== undefined),
    place: (things, box) => quads(rows(sizes(things).map(step), whole(box))) },
  plan: { name: 'The same parts in the same places',
    fits: l => l.length <= PARTS && l.some(t => partOf(t).main === true || partOf(t).aside === true),
    place: (things, box) => quads(plan(things.map(t => ({ weight: t.size, main: partOf(t).main, aside: partOf(t).aside })),
      whole(box), 0.4)) },
  // (only when it is asked for by its name)
  columns: { name: 'In columns', fits: () => false, place: (things, box) => quads(columns(things.length, box)) },
  time: { name: 'By time',
    fits: l => l.length > 1 && l.every(t => t.when && Number.isFinite(t.when[0]) && Number.isFinite(t.when[1])),
    place: (things, box) => quads(times(things.map(t => t.when || [0, 0]), box)) },
};
/** The one for these things: that which is named, or the last that fits
 * @param {Readonly<Record<string, Layout>>} all @param {readonly Thing[]} things @param {string} [name] @returns {Layout} */
function choose(all, things, name) {
  const own = name && all[name];
  if (own) return own;
  return Object.values(all).findLast(l => l.fits(things)) || layouts.treemap;
}
const plugin = { name: 'zoom-atlas/layouts', version: '1.0.0', api: /** @type {const} */ (1),
  about: 'Where things go: by size, in rows, as a plan, in columns, by time.', layouts };

export { step, classOf, fair, strips, rows, plan, numbered, columns, times, layouts, choose, plugin };
