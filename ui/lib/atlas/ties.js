// @ts-check
// CONNECTIONS, with no lines (docs/ZUI.md, 10). What the chosen thing uses and what uses it stay lit where they are, each with a
// word and a number, and the rest goes pale. A line between boxes says little, and thirty say nothing. The whole list is words,
// at the top of the window. Nothing here knows of a page. MIT
import * as L from './links.js';
import { lookNamed } from './src/look/compile.js';
/** @typedef {import('./index.js').Links} Links */
/** @typedef {import('./src/core/walk.js').Shown} Shown */
/** @typedef {import('./index.js').Op} Op */
/** its name, or a look (src/look/compile.js) @typedef {string | import('./src/look/compile.js').Look} Ground */
/** @typedef {{ id: string, uses: number, used: number }} Tie */
/** one thing at the other end, how many ways go there, and which @typedef {{ id: string, n: number, kinds: string[] }} End */
/** what it uses, what uses it, and the words on both @typedef {{ uses: string, used: string, chip: string }} Colors */
/** @param {Ground} [ground] @returns {Colors} */
function colorsOn(ground) {
  const look = lookNamed(ground), { name: uses, number: used } = look.colors.code;
  return { uses, used, chip: look.inkOn(uses, look.colors.surface) };
}
/** by the grounds that a setting names */
const COLORS = { paper: colorsOn('paper'), white: colorsOn('white'), black: colorsOn('black') };

/** What is tied to a thing, as far as it is drawn: each once, with how many ways it goes there and back.
 * @param {Links} links @param {ReadonlyMap<string, Shown>} drawn by id @param {string} chosen @returns {Tie[]} */
function near(links, drawn, chosen) {
  /** @type {Map<string, Tie>} */
  const by = new Map();
  for (const q of L.roll(links, drawn, chosen, { limit: 200 })) {
    if (q.id === chosen) continue;
    const t = by.get(q.id) || { id: q.id, uses: 0, used: 0 };
    if (q.dir === 'out') t.uses += q.n; else t.used += q.n;
    by.set(q.id, t);
  }
  return [...by.values()].sort((a, b) => b.uses + b.used - a.uses - a.used || (a.id < b.id ? -1 : 1));
}

/** All of it, in words, for the list: the thing itself and its parts on one side, everything else on the other.
 * @param {Links} links @param {(id: string) => boolean} inside whether an id is the chosen thing or in it
 * @returns {{ uses: End[], used: End[] }} */
function all(links, inside) {
  const /** @type {Map<string, End>} */ uses = new Map(), /** @type {Map<string, End>} */ used = new Map();
  const ids = /** @type {(i: number | undefined) => string} */ (i => links.ids[/** @type {number} */ (i)]);
  links.from.forEach((a, i) => {
    const from = ids(a), to = ids(links.to[i]), ina = inside(from), inb = inside(to);
    if (ina === inb) return;
    const side = ina ? uses : used, id = ina ? to : from, kind = /** @type {string} */ (links.kinds[/** @type {number} */ (links.kind[i])]);
    const q = side.get(id) || { id, n: 0, kinds: [] };
    q.n += /** @type {number} */ (links.n[i]);
    if (!q.kinds.includes(kind)) q.kinds.push(kind);
    side.set(id, q);
  });
  const sorted = (/** @type {Map<string, End>} */ m) => [...m.values()].sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
  return { uses: sorted(uses), used: sorted(used) };
}

/** What a chip says. "is used by" is what the chosen thing says of itself, so of the other it is "uses this" @param {Tie} t */
const said = t => t.uses && t.used ? 'both ways' : t.uses ? 'used' + (t.uses > 1 ? ' ' + t.uses : '') : 'uses it' + (t.used > 1 ? ' ' + t.used : '');

/** What is drawn over the map: a ring on each, and a chip where it covers no name.
 * @param {readonly Shown[]} shown @param {{ w: number, h: number }} win @param {readonly Tie[]} ties
 * @param {{ unit?: number | undefined, ground?: Ground | undefined, top?: number | undefined, measure: (t: string, w: number) => number }} o @returns {Op[]} */
function draw(shown, win, ties, o) {
  const u = o.unit || 1, by = new Map(shown.map(s => [s.id, s]));
  /** @type {Op[]} */ const out = [];
  const c = colorsOn(o.ground);
  const size = 11 * u, high = 20 * u;
  for (const t of ties) {
    const s = by.get(t.id);
    if (!s || s.w < 6 || s.h < 6 || s.x > win.w || s.y > win.h || s.x + s.w < 0 || s.y + s.h < (o.top || 0)) continue;
    const color = t.uses ? c.uses : c.used, x1 = Math.min(win.w, s.x + s.w) - 4 * u, y1 = Math.min(win.h, s.y + s.h) - 4 * u;
    out.push({ op: 'rect', x: s.x + 1, y: s.y + 1, w: s.w - 2, h: s.h - 2, r: 4 * u, line: 2 * u, color, a: 1, id: t.id + ' tie' });
    const words = said(t), w = o.measure(words, 600) * size + 12 * u;
    // (at its lower right corner: names are at the upper left)
    if (w > x1 - Math.max(s.x, 0) - 8 * u || y1 - high < Math.max(s.y, o.top || 0) + Math.max(28 * u, Math.min(s.head || 0, 34 * u))) continue;
    out.push({ op: 'rect', x: x1 - w, y: y1 - high, w, h: high, r: 4 * u, color, a: 1, id: t.id + ' tie chip' });
    out.push({ op: 'text', x: x1 - w + 6 * u, y: y1 - 6 * u, size, weight: 600, color: c.chip, a: 1, text: words, most: w, id: t.id, role: 'note' });
  }
  return out;
}

export { near, all, said, draw, COLORS };
