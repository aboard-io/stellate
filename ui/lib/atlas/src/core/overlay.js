// @ts-check
// WHAT IS SAID ON THINGS, over the map: the marks of plug-ins, each as a small label with its sign and its words. A mark on a
// thing that is inside a closed one is counted on that one. A label stands at the lower right, for names are at the upper
// left; where there is no room for its words it is the sign alone, and then a dot. No page in it. MIT
import { cut } from '../draw/words.js';

/** @typedef {import('../../index.js').Op} Op */
/** @typedef {import('./walk.js').Shown} Shown */
/** @typedef {import('../../../../../types/plugin.js').Mark} Mark */
/** the marks of one overlay. whose: the plug-in, whose colors and signs come first. roll: what a closed thing says of many
 * @typedef {{ whose: string, marks: readonly Mark[],
 *   roll?: (count: number) => string }} Said */
/** @typedef {{ shown: readonly Shown[], win: { w: number, h: number }, top?: number, unit: number,
 *   look: import('../look/compile.js').Look, measure: (text: string, weight: number) => number,
 *   way: (id: string) => readonly string[], sign: (name: string, whose: string) => string | undefined }} Setting way: what a
 *   thing is in, from the outside in, and the thing itself */

const HIGH = 20, SIZE = 11, SIGN = 14, PAD = 6;

/** @param {readonly Said[]} said @param {Setting} o @returns {Op[]} */
function overlaid(said, o) {
  const by = new Map(o.shown.map(s => [s.id, s]));
  /** @type {Op[]} */ const out = [];
  /** how many labels each thing has already, one over the other @type {Map<string, number>} */ const rows = new Map();
  for (const { whose, marks, roll } of said) {
    /** @type {Map<string, { own: Mark[], within: number }>} */ const on = new Map();
    for (const m of marks) {
      const at = o.way(m.on).findLast(id => by.has(id));
      if (at === undefined) continue;
      const q = on.get(at) || { own: [], within: 0 };
      on.set(at, q);
      if (at === m.on) q.own.push(m);
      else if (!by.get(at)?.near) ++q.within;
    }
    for (const [id, { own, within }] of on) {
      const s = by.get(id), first = own[0] || marks[0], n = own.length + within;
      if (!n || !s || !first) continue;
      const text = n === 1 && own.length ? first.text ?? '' : roll ? roll(n) : String(n);
      const color = o.look.names[whose + ':' + first.ink] || o.look.names[first.ink || 'ink'] || o.look.colors.ink;
      const row = rows.get(id) || 0;
      if (label(s, { text, color, sign: first.sign && o.sign(first.sign, whose) || '', say: first.say, row }, o, out))
        rows.set(id, row + 1);
    }
  }
  return out;
}

/** @param {Shown} s @param {{ text: string, color: string, sign: string, say: string, row: number }} q @param {Setting} o
 * @param {Op[]} out */
function label(s, { text, color, sign, say, row }, { win, top = 0, unit: u, look, measure }, out) {
  const right = Math.min(win.w, s.x + s.w) - 8 * u, low = Math.min(win.h, s.y + s.h) - (8 + row * (HIGH + 3)) * u;
  const left = Math.max(0, s.x) + 4 * u, roof = Math.max(top, s.y) + Math.max(26 * u, Math.min(s.head || 0, 34 * u));
  if (s.w < 8 * u || s.h < 8 * u || right < 0 || low < top || left > win.w) return false;
  const id = s.id + ' mark', size = SIZE * u, wide = (/** @type {string} */ t) => measure(t, 600) * size;
  const more = sign ? (SIGN + (text ? 4 : 0)) * u : 0, room = right - left - 2 * PAD * u - more;
  const words = text ? cut(text, wide, room, 2) : '', fits = low - HIGH * u >= roof;
  if (!fits || !words && !sign) {
    // (a dot says that there is something. Nearer, it says what)
    const r = 4 * u;
    out.push({ op: 'rect', x: right - 2 * r, y: low - 2 * r, w: 2 * r, h: 2 * r, r, color, a: 1, id });
    return true;
  }
  const w = 2 * PAD * u + (words ? more + wide(words) : SIGN * u), x = right - w, y = low - HIGH * u, r = look.shape.corner * u;
  const box = { x, y, w, h: HIGH * u, r: Math.min(r, HIGH * u / 2), a: 1, id };
  out.push({ op: 'rect', ...box, color: look.colors.surface }, { op: 'rect', ...box, line: u, color });
  if (sign) out.push({ op: 'sign', path: sign, x: x + PAD * u, y: y + 3 * u, size: SIGN * u, color, a: 1, say, id });
  if (words) out.push({ op: 'text', x: x + PAD * u + more, y: y + 14 * u, size, weight: 600, color: look.inkOn(look.colors.surface, color),
    a: 1, text: words, most: wide(words) + 1, id, role: 'note' });
  return true;
}
export { overlaid };
