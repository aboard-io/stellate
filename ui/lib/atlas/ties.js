// @ts-check
// CONNECTIONS, with no lines (docs/ZUI.md, 10). What the chosen thing uses and what uses it stay lit where they are, each with a
// word and a number, and the rest goes pale. A line between boxes says little, and thirty say nothing. The whole list is words,
// at the top of the window. Nothing here knows of a page. MIT
(function (root) {
'use strict';
const need = (/** @type {string} */ f, /** @type {string} */ g) => typeof module !== 'undefined' && module.exports ? require(f) : /** @type {any} */ (root)[g];
const L = need('./links.js', 'S88AtlasLinks');
/** @typedef {import('./index').Links} Links */
/** @typedef {{ id: string, uses: number, used: number }} Tie */
const COLORS = {
  paper: { uses: '#1846c7', used: '#a33d00', chip: '#ffffff' },
  white: { uses: '#1846c7', used: '#a33d00', chip: '#ffffff' },
  black: { uses: '#9dbcff', used: '#ffb27a', chip: '#000000' },
};

/** What is tied to a thing, as far as it is drawn: each once, with how many ways it goes there and back.
 * @param {Links} links @param {Map<string, any>} drawn by id @param {string} chosen @returns {Tie[]} */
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
 * @returns {{ uses: { id: string, n: number, kinds: string[] }[], used: { id: string, n: number, kinds: string[] }[] }} */
function all(links, inside) {
  const uses = new Map(), used = new Map();
  links.from.forEach((a, i) => {
    const b = links.to[i], ina = inside(links.ids[a]), inb = inside(links.ids[b]);
    if (ina === inb) return;
    const side = ina ? uses : used, id = links.ids[ina ? b : a], kind = links.kinds[links.kind[i]];
    const q = side.get(id) || { id, n: 0, kinds: [] };
    q.n += links.n[i];
    if (!q.kinds.includes(kind)) q.kinds.push(kind);
    side.set(id, q);
  });
  const sorted = (/** @type {Map<string, any>} */ m) => [...m.values()].sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
  return { uses: sorted(uses), used: sorted(used) };
}

/** What a chip says. "is used by" is what the chosen thing says of itself, so of the other it is "uses this" @param {Tie} t */
const said = t => t.uses && t.used ? 'both ways' : t.uses ? 'used' + (t.uses > 1 ? ' ' + t.uses : '') : 'uses it' + (t.used > 1 ? ' ' + t.used : '');

/** What is drawn over the map: a ring on each, and a chip where it covers no name.
 * @param {any[]} shown @param {{ w: number, h: number }} win @param {Tie[]} ties
 * @param {{ unit?: number, ground?: string, top?: number, measure: (t: string, w: number) => number }} o @returns {any[]} */
function draw(shown, win, ties, o) {
  const u = o.unit || 1, by = new Map(shown.map(s => [s.id, s])), out = [];
  const c = COLORS[/** @type {'paper'} */ (o.ground || 'paper')] || COLORS.paper;
  const size = 11 * u, high = 20 * u;
  for (const t of ties) {
    const s = by.get(t.id);
    if (!s || s.w < 6 || s.h < 6 || s.x > win.w || s.y > win.h || s.x + s.w < 0 || s.y + s.h < (o.top || 0)) continue;
    const color = t.uses ? c.uses : c.used, x1 = Math.min(win.w, s.x + s.w) - 4 * u, y1 = Math.min(win.h, s.y + s.h) - 4 * u;
    out.push({ op: 'rect', x: s.x + 1, y: s.y + 1, w: s.w - 2, h: s.h - 2, r: -2 * u, color, a: 1, id: t.id + ' tie' });
    const words = said(t), w = o.measure(words, 600) * size + 12 * u;
    // (at its lower right corner: names are at the upper left)
    if (w > x1 - Math.max(s.x, 0) - 8 * u || y1 - high < Math.max(s.y, o.top || 0) + Math.max(28 * u, Math.min(s.head || 0, 34 * u))) continue;
    out.push({ op: 'rect', x: x1 - w, y: y1 - high, w, h: high, r: 4 * u, color, a: 1, id: t.id + ' tie chip' });
    out.push({ op: 'text', x: x1 - w + 6 * u, y: y1 - 6 * u, size, weight: 600, color: c.chip, a: 1, text: words, most: w, id: t.id, role: 'note' });
  }
  return out;
}

const api = { near, all, said, draw, COLORS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasTies = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
