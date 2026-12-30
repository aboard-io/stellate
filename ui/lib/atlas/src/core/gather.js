// @ts-check
// NOTHING WITHOUT ITS NAME (docs/ZUI.md, 14). The names of what is in a thing at this size, and what is too small to be
// named, gathered in one box at the end that has a name. The strips are laid with the large first, so what is left after
// any of them is a rectangle, and there is never a hole. It is reckoned from sizes alone, not from what is in the window,
// so a pan changes nothing. No page in it. MIT
import * as A from '../../math.js';
import { STEPS, cut, label, moreText, padOf, sizeTo, stepBelow, stepUnder } from './label.js';

/** @typedef {import('./label.js').Type} Type */
/** @typedef {import('./label.js').Sized} Sized */
/** @typedef {import('../../math.js').Tree} Tree */
/** What is written on a closed box. mark: it has a place of its own and may have no name. per, wide, lh: a short list, so
 * many lines in a column, how wide one is and how high a line
 * @typedef {{ lines: string[], size: number, weight: number, sign?: string, mark?: boolean, sub?: string | null,
 *   per?: number, wide?: number, lh?: number }} Label */
/** things that are one box, in parts of the chunk @typedef {{ x: number, y: number, w: number, h: number, ks: number[],
 *   name: string, label: Label }} Bundle */
/** What is drawn of a thing's inside. packed: the ids that have no box of their own. share: how much of the ground has names
 * @typedef {{ names: Map<number, Label>, bundles: Bundle[], lost: number, share: number, gap: number, packed: string[],
 *   type: Sized }} Brood */

/** what a loop inside a list reads of it, which is there @param {readonly number[]} l @param {number} i */
const num = (l, i) => /** @type {number} */ (l[i]);

// ---- where the boxes are
const round = (/** @type {number[]} */ r, /** @type {number[]} */ ks) => {
  let x = Infinity, y = Infinity, x1 = 0, y1 = 0;
  for (const k of ks) {
    const x0 = num(r, 4 * k), y0 = num(r, 4 * k + 1);
    x = Math.min(x, x0);
    y = Math.min(y, y0);
    x1 = Math.max(x1, x0 + num(r, 4 * k + 2));
    y1 = Math.max(y1, y0 + num(r, 4 * k + 3));
  }
  return { x, y, x1, y1 };
};

/** the strips that were found, by the rectangles they are of @type {WeakMap<number[], Map<number, number[][] | null>>} */
const found = new WeakMap();
/** The strips things were laid in, found again from where they are. null: they are not in strips (a song's clips)
 * @param {number[]} rects of the whole chunk @param {number} at whose children @param {number[]} kids
 * @returns {number[][] | null} */
function strips(rects, at, kids) {
  let of = found.get(rects);
  if (!of) found.set(rects, of = new Map());
  let q = of.get(at);
  if (q === undefined) of.set(at, q = peel(rects, kids, { n: 400 }));
  return q;
}
/** A strip lies along the left or along the top. Where both could be, the one that leaves strips behind it is right
 * @param {number[]} r @param {number[]} left @param {{ n: number }} tries @returns {number[][] | null} */
function peel(r, left, tries) {
  if (!left.length) return [];
  if (--tries.n < 0) return null;
  const b = round(r, left);
  for (const d of [0, 1]) {
    const from = d ? b.y : b.x, long = d ? b.x1 - b.x : b.y1 - b.y;
    const strip = left.filter(k => num(r, 4 * k + d) - from < 0.02 * Math.min(num(r, 4 * k + 2), num(r, 4 * k + 3)));
    let sum = 0, least = Infinity, most = 0;
    for (const k of strip) {
      const deep = num(r, 4 * k + 2 + d);
      sum += num(r, 4 * k + 3 - d);
      least = Math.min(least, deep);
      most = Math.max(most, deep);
    }
    if (!(sum > 0.93 * long && most - least < 0.12 * most)) continue;
    const taken = new Set(strip), rest = peel(r, left.filter(k => !taken.has(k)), tries);
    if (rest) return [strip, ...rest];
  }
  return null;
}
/** Neighbours in a row that are too small, of things that are not in strips: each run of them is a box, as long as it meets
 * no other @param {number[]} r @param {number[]} kids @param {Set<number>} out */
function runs(r, kids, out) {
  const l = kids.slice().sort((a, b) => num(r, 4 * a + 1) - num(r, 4 * b + 1) || num(r, 4 * a) - num(r, 4 * b));
  /** @type {number[][]} */ const all = [];
  /** @type {number[]} */ let run = [];
  const end = () => { if (run.length > 1) all.push(run); run = []; };
  for (const k of l) {
    if (!out.has(k) || run.length && Math.abs(num(r, 4 * k + 1) - num(r, 4 * num(run, 0) + 1)) > 1e-6) end();
    if (out.has(k)) run.push(k);
  }
  end();
  return all;
}
/** Strips of one thing each, one after another on the same side, are a row @param {number[]} r @param {number[][]} strips */
function rowsOf(r, strips) {
  const side = (/** @type {number} */ k, /** @type {number} */ n) => [0, 1].some(d =>
    Math.abs(num(r, 4 * k + d) - num(r, 4 * n + d)) < 1e-6 && Math.abs(num(r, 4 * k + 2 + d) - num(r, 4 * n + 2 + d)) < 1e-6);
  /** @type {{ of: number[], one: boolean }[]} */ const rows = [];
  for (const l of strips) {
    const was = rows[rows.length - 1], one = l.length === 1, k = num(l, 0);
    if (one && was?.one && side(num(was.of, was.of.length - 1), k) && (was.of.length < 2 || side(num(was.of, 0), k)))
      was.of.push(k);
    else rows.push({ of: l.slice(), one });
  }
  return rows.map(q => q.of);
}

// ---- the names of what has a box of its own
/** One size for all: from the box that has the middle of the ground, small ones apart
 * @param {{ w: number, h: number }[]} box @param {number} sum */
function middle(box, sum) {
  let half = sum / 2, mid = 0;
  for (const b of box.slice().sort((a, b) => b.w * b.h - a.w * a.h)) {
    mid = Math.sqrt(Math.max(0, b.w) * Math.max(0, b.h));
    half -= b.w * b.h;
    if (half <= 0) break;
  }
  return mid;
}
/** nothing of it was cut @param {string[] | null} lines */
const isWhole = lines => !!lines && !lines.at(-1)?.endsWith('…');
/** The name of one thing in its box. null: it has no room for one
 * @param {Type} type @param {Sized} sized @param {{ name: string, holds: boolean, mark: boolean, sign: string }} n
 * @param {{ w: number, h: number }} box @returns {Label | null} */
function nameIn(type, sized, n, box) {
  const U = type.unit, { w, h } = box, weight = n.holds ? 600 : 500, rows = n.holds && !type.whole ? 2 : 3;
  let sign = n.sign, beside = sign ? 1.5 * sized.step * U : 0, step = sized.step;
  const at = (/** @type {number} */ q) => label(type, n.name, q, { w: w - beside, h }, rows, weight);
  let lines = at(step);
  // (smaller before a word of it is cut)
  for (let q = step; q > 11 && !isWhole(lines);) {
    q = stepBelow(q);
    const less = at(q);
    if (isWhole(less) || q === 11 && !lines) { step = q; lines = less; }
  }
  if (sign && (!lines || lines[0] !== n.name)) {
    const plain = label(type, n.name, step, box, 2, weight);
    if (plain) { lines = plain; sign = ''; beside = 0; }
  }
  if (!lines) return n.mark ? { lines: [], size: 11 * U, weight, mark: true } : null;
  const widest = Math.max(...lines.map(t => type.wide(t, weight)));
  const limit = Math.max(step * U, (w - beside - 2 * padOf(w, U)) / widest);
  const size = step === sized.step ? Math.min(sized.at * U, limit) : step * U;
  return { lines, size, weight, sign, mark: n.mark };
}
/** A sign is on all of a group or on none: one that comes and goes with the length of a name seems to say something
 * @param {Type} type @param {Map<number, Label>} names
 * @param {{ k: number, w: number, h: number, name: string, sign: string }[]} box */
function evenSigns(type, names, box) {
  const U = type.unit, named = [...names.values()].filter(n => n.lines.length);
  const signed = named.filter(n => n.sign).length;
  if (!signed || signed === named.length) return;
  const able = box.filter(b => names.has(b.k) && b.sign), keep = signed >= able.length * 0.7;
  for (const b of able) {
    const n = /** @type {Label} */ (names.get(b.k));
    if (!n.lines.length) continue;
    if (!keep) { n.sign = ''; continue; }
    if (n.sign) continue;
    const lines = label(type, b.name, 11, { w: b.w - 1.5 * 11 * U, h: b.h }, 2, n.weight);
    if (lines) Object.assign(n, { lines, size: 11 * U, sign: b.sign });
  }
}

// ---- the names of what is gathered
/** Things too small for a box of their own, where there is room for some lines: they are a list, in their order, and its
 * last line says how many it leaves out
 * @param {Type} type @param {string[]} names @param {(n: number) => string} more @param {{ w: number, h: number }} box
 * @returns {Label | null} */
function listOf(type, names, more, { w, h }) {
  const U = type.unit, size = 12 * U, lh = 1.5 * size, pad = padOf(w, U), room = w - 2 * pad;
  const per = Math.floor((h - 2 * pad) / lh);
  let cols = Math.max(1, Math.min(4, Math.floor(room / (170 * U))));
  if (per < 3 || room < 70 * U) return null;
  // (names that are not cut have as many columns as the longest of them leaves room for)
  if (type.whole) cols = Math.min(cols, Math.floor(room / (Math.max(...names.map(t => type.wide(t, 500))) * size + 10 * U)));
  if (!cols) return null;
  const all = names.length <= per * cols, shown = all ? names.length : per * cols - 1;
  const used = Math.ceil((shown + (all ? 0 : 1)) / per), wide = room / used;
  const lines = names.slice(0, shown).map(t => cut(type, t, size, wide - 10 * U, 500));
  if (lines.some(t => t.length < 2)) return null;
  if (!all) lines.push(cut(type, more(names.length - shown), size, wide - 10 * U, 500));
  return { lines, size, weight: 500, sub: null, per, wide, lh };
}
/** What a box of several things says: their names when they go in, or how many there are. null: neither goes in
 * @param {Type} type @param {string[]} given their names as they were gathered @param {string[]} names and in their order
 * @param {(n: number) => string} more @param {{ w: number, h: number }} box @param {number} step
 * @returns {{ name: string, label: Label } | null} */
function saidOf(type, given, names, more, box, step) {
  const U = type.unit, n = names.length, many = more(n);
  const few = n < 5 ? given.join(', ') : '';
  const all = few && label(type, few, 11, box, 1, 500);
  const whole = all && all[0] === few ? all : null;
  const lines = whole || label(type, many, step, box, 1, 500);
  if (!lines || !whole && lines[0] !== many) return null;
  const list = listOf(type, names, more, box);
  if (list) return { name: many, label: list };
  if (whole) return { name: few, label: { lines, size: 11 * U, weight: 500, sub: null } };
  const span = `${names[0]} – ${names[n - 1]}`;
  const under = label(type, span, 11, { w: box.w, h: box.h - step * 1.35 * U - 8 * U }, 1, 400);
  return { name: `${many}: ${span}`, label: { lines, size: step * U, weight: 500, sub: under?.[0] ?? null } };
}

/** What is drawn of a thing's inside at this size
 * @param {Type} type @param {Tree} own @param {number} at the node whose inside it is
 * @param {{ w: number, h: number }} whole the whole chunk's size on the screen
 * @param {{ most: number, was: Sized | undefined, dt: number, still: boolean, source: { more?: (count: number) => string },
 *   sign: (k: number) => string }} o most: the step of the heading over it. was: its size a moment ago
 * @returns {Brood} */
function brood(type, own, at, whole, o) {
  const U = type.unit, c = own.c, r = c.rects, kids = /** @type {number[]} */ (own.kids[at]);
  const area = num(r, 4 * at + 2) * whole.w * num(r, 4 * at + 3) * whole.h;
  const gap = A.clamp(0.009 * Math.sqrt(area), 2 * U, 10 * U);
  // (what a layout keeps in its place has its own room round it)
  const less = (/** @type {number} */ k) => num(c.more, k) & 4 ? 0 : gap;
  const nameOf = (/** @type {number} */ k) => /** @type {string} */ (c.names[k]);
  const box = kids.map(k => ({ k, w: num(r, 4 * k + 2) * whole.w - less(k), h: num(r, 4 * k + 3) * whole.h - less(k),
    name: nameOf(k), sign: o.sign(k) }));
  const sum = box.reduce((a, b) => a + Math.max(0, b.w) * Math.max(0, b.h), 0), mid = middle(box, sum);
  const heads = Math.min(stepUnder(0.8 * A.head({ w: mid, h: mid * 1.3 }), U), 21, o.most);
  const step = Math.min(stepUnder(mid / 8, U), o.most, num(STEPS, STEPS.indexOf(heads) + 1));
  const sized = sizeTo(o.was, step, o);

  /** @type {Map<number, Label>} */ const names = new Map();
  /** @type {Set<number>} what has no room for its name */ const out = new Set();
  for (const b of box) {
    const more = num(c.more, b.k), holds = !!(more & 1) || !!own.kids[b.k]?.length;
    const n = nameIn(type, sized, { name: b.name, holds, mark: !!(more & 4), sign: b.sign }, b);
    if (n) names.set(b.k, n);
    else out.add(b.k);
  }
  evenSigns(type, names, box);

  /** @type {Bundle[]} */ const bundles = [];
  /** @type {Set<number>} */ const packed = new Set();
  const idsOf = () => [...packed].map(k => /** @type {string} */ (c.ids[k])), more = (/** @type {number} */ n) => moreText(o.source, n);
  /** makes one box of several, if it can say what it holds @param {number[]} ks */
  const bundle = ks => {
    if (ks.length < 2) return false;
    const b = round(r, ks), w = b.x1 - b.x, h = b.y1 - b.y;
    const inOrder = ks.slice().sort((x, y) => x - y).map(nameOf);
    const said = saidOf(type, ks.map(nameOf), inOrder, more,
      { w: w * whole.w - gap, h: h * whole.h - gap }, Math.min(step, 14));
    if (!said) return false;
    bundles.push({ x: b.x, y: b.y, w, h, ks, ...said });
    for (const k of ks) { names.delete(k); packed.add(k); }
    return true;
  };
  const laid = out.size ? strips(r, at, kids) : [];
  if (!laid) for (const l of runs(r, kids, out)) bundle(l);
  else if (out.size) {
    const own = (/** @type {number} */ k) => {
      const w = num(r, 4 * k + 2) * whole.w, h = num(r, 4 * k + 3) * whole.h;
      return names.has(k) && w * h > (120 * U) ** 2 && Math.min(w, h) > 72 * U;
    };
    // (not even one box of all of them can say what it holds: then the thing is shown closed)
    if (!gather(r, laid, { out, packed, own, bundle })) return { names, bundles, lost: out.size, share: 0, gap,
      type: sized, packed: idsOf() };
  }
  let lost = 0, good = 0;
  for (const k of out) if (!packed.has(k)) { ++lost; packed.add(k); }
  for (const b of box) if (names.has(b.k)) good += b.w * b.h;
  return { names, bundles, lost, share: sum > 0 ? good / sum : 0, gap, type: sized,
    packed: idsOf() };
}

/** What is large enough to be looked at on its own is never gathered: the box at the end begins after the last of those, and
 * what is small before it is gathered in its own strip
 * @param {number[]} r @param {number[][]} strips
 * @param {{ out: Set<number>, packed: Set<number>, own: (k: number) => boolean, bundle: (ks: number[]) => boolean }} o
 *   out: what has no name. own: it is never gathered. bundle: makes a box of some, and says whether it could
 * @returns {boolean} false: nothing could be said, of all of them neither */
function gather(r, strips, { out, packed, own, bundle }) {
  const first = strips.findIndex(l => l.some(k => out.has(k)));
  const last = strips.findLastIndex(l => l.some(own));
  let from = Math.max(first, last + 1);
  for (const l of rowsOf(r, strips.slice(first, from))) for (let i = 0; i < l.length; ++i) {
    if (!out.has(num(l, i)) || packed.has(num(l, i))) continue;
    let a = i, b = i;
    while (b + 1 < l.length && out.has(num(l, b + 1))) ++b;
    // (one alone, or a few with no room for their name, take in the smaller of their neighbours until the box can say how
    // many it holds)
    const free = (/** @type {number} */ n) => n >= 0 && n < l.length && !own(num(l, n)) && !packed.has(num(l, n));
    const big = (/** @type {number} */ n) => num(r, 4 * num(l, n) + 2) * num(r, 4 * num(l, n) + 3);
    while (!bundle(l.slice(a, b + 1))) {
      const before = free(a - 1), after = free(b + 1);
      if (!before && !after) break;
      if (before && (!after || big(a - 1) <= big(b + 1))) --a;
      else ++b;
    }
    i = b;
  }
  if (!strips.slice(from).flat().some(k => out.has(k))) return true;
  for (; from > last; --from) if (bundle(strips.slice(from).flat())) return true;
  return from >= 0;
}

export { brood, strips };
