// @ts-check
// WHAT A THING SAYS, IN ITS PLACE: a text in columns, single values, or a sheet, as marks. Only what is in the window is
// made. How it was set is kept with the text itself, so that nothing jumps. No page of a browser in it. MIT
import * as A from '../../math.js';
import * as Reading from '../../reading.js';
import * as Sheet from '../../sheet.js';
import { cells, letters as lettersIn, plain } from '../draw/words.js';
import { padOf } from './label.js';
import { mix } from './look.js';

/** @typedef {import('../../index.js').Op} Op */
/** @typedef {import('../../index.js').Rect} Rect */
/** What is in a thing, with how it was set. laid: its values, by how many letters across and down. set: its sheet, by its size. wide: how many columns its
 * lines need, reckoned when `of` pages of it were here
 * @typedef {import('../../reading.js').Laid & { by?: Map<number, import('../../reading.js').Laid['spans']> }} Values
 * @typedef {import('../../space.js').Text & { laid?: Map<string, Values>, set?: Map<string, import('../../sheet.js').Laid>, wide?: number, of?: number }} Text */
/** What is needed to set a text. top: how far down the window something lies over it. bar: how much of the box is its
 * heading's. a: how much of it is seen. look: how it is drawn
 * @typedef {{ id: string, name: string, s: Rect, top: number, bar: number, a: number, look: import('./look.js').Row }} At
 * @typedef {{ space: import('../../space.js').Space, type: import('./label.js').Type, win: { w: number, h: number }, look: import('./look.js').Look,
 *   }} Setting */

/** the sizes data is read at */ const READ = [14, 12, 11];
/** a text is set as if it had this many lines at least */ const FEW = 10;
/** under the first, lines are bars; over the second, words */ const LINE_LOW = 7, LINE_FULL = 9;
/** The color of a sort of word in code, so that it can be read here. A sort that the theme does not know has the ink
 * @param {Setting} o @param {At} n @param {string} sort */
const wordInk = ({ look }, n, sort) => {
  const c = /** @type {Record<string, string>} */ (look.colors.code)[sort];
  return c && look.inkOn(n.look.paper, c);
};
// Code stands in columns. A letter takes one, a wide one two, and what only sits on another none
/** how many columns a text takes @param {string} text */
const across = text => plain(text) ? text.length : lettersIn(text).reduce((n, c) => n + cells(c), 0);
/** where in a text so many columns are full @param {string} text @param {number} most */
function within(text, most) {
  if (plain(text) || text.length * 2 <= most) return Math.min(text.length, most);
  let at = 0, n = 0;
  for (const c of lettersIn(text)) {
    n += cells(c);
    if (n > most) break;
    at += c.length;
  }
  return at;
}

/** @param {Setting} o @param {At} n @returns {Op[]} */
function pageOf(o, n) {
  const U = o.type.unit, { s, bar, a, id } = n, t = /** @type {Text} */ (o.space.text(id, 0));
  if (t.type === 'image' && t.url) return [{ op: 'image', x: s.x + 8 * U, y: s.y + bar + 4 * U, w: s.w - 16 * U,
    h: s.h - bar - 12 * U, a, src: t.url, id }];
  if (t.total <= 0) return [];
  return t.sheet ? sheet(o, n, t, t.sheet) : t.form ? values(o, n, t, t.form) : lines(o, n, t);
}

/** Data in its place. Its letters have one of the sizes that are read: the largest at which all of it is there, or the
 * smallest, and then it says how much more there is @param {Setting} o @param {At} n @param {Text} t @param {import('../../reading.js').Form} form @returns {Op[]} */
function values(o, n, t, form) {
  const { type, win } = o, { id, s, top, bar, a, look } = n;
  const U = type.unit, pad = padOf(s.w, U), W = s.w - 2 * pad, H = s.h - bar - 1.5 * pad;
  const kept = t.laid || (t.laid = /** @type {Map<string, Values>} */ (new Map()));
  let laid = /** @type {Values | null} */ (null), size = 0;
  for (const step of READ) {
    const across = Math.floor(W / (0.6 * step * U)), down = Math.floor(H / (1.45 * step * U));
    const key = across + ' ' + down;
    if (across < 8 || down < 1) continue;
    if (kept.size > 40) kept.clear();
    size = step * U;
    laid = kept.get(key) || Reading.lay(form, across, down);
    kept.set(key, laid);
    if (!laid.more) break;
  }
  if (!laid) return [];
  /** @type {Op[]} */ const out = [];
  const lh = size * 1.45, x0 = s.x + pad, y0 = s.y + bar + pad * 0.5;
  const spans = laid.by || (laid.by = Map.groupBy(laid.spans, q => q[0]));
  for (let r = Math.max(0, Math.floor((top - y0) / lh)); r < laid.lines.length && y0 + r * lh < win.h; ++r) {
    const y = y0 + r * lh + lh * 0.72, line = /** @type {string} */ (laid.lines[r]);
    for (const p of pieces(line, (spans.get(r) || []).map(q => [q[1], q[2], wordInk(o, n, q[3])]),
      look.pageInk)) {
      const text = p.text.trim(), skip = p.text.length - p.text.trimStart().length;
      out.push({ op: 'text', x: x0 + across(line.slice(0, p.at + skip)) * 0.6 * size, y, size, weight: 0, color: p.color, a, text,
        most: W, id, role: 'line' });
    }
  }
  return out;
}
/** a line in pieces of one color each, without the empty ones @param {string} line
 * @param {[from: number, to: number, color: string | undefined][]} spans in order @param {string} ink of the rest
 * @param {number} [most] where it ends
 * @returns {{ at: number, text: string, color: string }[]} */
function pieces(line, spans, ink, most = Infinity) {
  /** @type {{ at: number, text: string, color: string }[]} */ const out = [];
  let at = 0;
  const put = (/** @type {number} */ to, /** @type {string} */ color) => {
    const end = Math.min(to, most);
    if (end <= at) return;
    const text = line.slice(at, end);
    if (text.trim()) out.push({ at, text, color });
    at = end;
  };
  for (const [from, to, color] of spans) { put(from, ink); put(to, color || ink); }
  put(line.length, ink);
  return out;
}

/** What a file says, set in its box (sheet.js, docs/ZUI-KINDS.md). It is set again only when the box has another size in
 * whole steps, so that nothing moves by itself @param {Setting} o @param {At} n @param {Text} t @param {import('../../sheet.js').Sheet} said @returns {Op[]} */
function sheet({ type, win, look }, { id, name, s, top, bar, a, look: { paper, pageInk } }, t, said) {
  const U = type.unit, pad = Math.max(padOf(s.w, U), 0.012 * s.w);
  const W = Math.floor((s.w - 2 * pad) / U / 8) * 8, H = Math.floor((s.h - bar - 1.5 * pad) / U / 8) * 8;
  if (W < 48 || H < 16) return [];
  const kept = t.set || (t.set = /** @type {Map<string, import('../../sheet.js').Laid>} */ (new Map())), key = W + ' ' + H;
  let laid = kept.get(key);
  if (!laid) {
    if (kept.size > 40) kept.clear();
    kept.set(key, laid = Sheet.lay(said.name === name ? { ...said, name: '' } : said, W, H, type.wide));
  }
  /** @type {Op[]} */ const out = [];
  const x0 = s.x + pad, y0 = s.y + bar + pad * 0.5, { soft, track, accent } = look.colors;
  /** @type {Record<string, string>} */
  const inks = { ink: pageInk, soft: look.inkOn(paper, soft), track, accent: look.inkOn(paper, accent) };
  for (const m of laid.marks) {
    const x = x0 + m.x * U, y = y0 + m.y * U, color = inks[m.ink] || m.ink;
    if (x > win.w || x + m.w * U < 0 || y - m.size * U > win.h || y + m.h * U < top) continue;
    if (m.op === 'text') out.push({ op: 'text', x, y, size: m.size * U, weight: m.weight, color, a, text: m.text,
      most: W * U, id, role: 'line' });
    else out.push({ op: 'rect', x, y, w: m.w * U, h: m.h * U, r: 0, color, a, id: id + ' line' });
  }
  return out;
}

/** How many columns a text needs: 19 lines in 20 fit, and what is longer runs on to its column's edge. Reckoned once
 * a page of it has come, and kept, so that nothing jumps @param {Text} t */
function lettersOf(t) {
  if (t.wide && t.of === t.pages.size) return t.wide;
  /** @type {number[]} */ const l = [];
  for (let i = 0; i < t.lines.length; i += Math.ceil(t.lines.length / 4000)) { const line = t.lines[i]; if (line) l.push(across(line)); }
  l.sort((a, b) => a - b);
  t.of = t.pages.size;
  t.wide = A.clamp(Math.ceil((l[Math.floor(l.length * 0.95)] || 60) / 8) * 8, 24, 120);
  return t.wide;
}
/** in how many columns the letters of a text are largest @param {number} n lines @param {number} letters across one
 * @param {number} W @param {number} H */
function columnsOf(n, letters, W, H) {
  let cols = 1, size = 0;
  for (let k = 1; k <= 80; ++k) {
    const z = Math.min(W / k / (letters * 0.6), H / Math.ceil(n / k) / 1.4);
    if (z > size) { size = z; cols = k; }
  }
  // (a few words do not grow to fill a large box: the size of letters says nothing about what they say)
  return { cols, size: Math.min(size, H / 1.4 / FEW, W / 0.6 / 32) };
}
/** A text in its place, in as many columns as make its letters largest
 * @param {Setting} o @param {At} n @param {Text} t @returns {Op[]} */
function lines(o, n, t) {
  const { space, type, win, look: { colors } } = o, { id, s, top, bar, a, look } = n;
  const U = type.unit, pad = 0.012 * s.w, W = s.w - 2 * pad, H = s.h - bar - 2 * pad, letters = lettersOf(t) + 2;
  const { cols, size } = columnsOf(t.total, letters, W, H), per = Math.ceil(t.total / cols), lh = size * 1.4;
  const cw = Math.min(W / cols, size * 0.6 * letters), x0 = s.x + pad, y0 = s.y + bar + pad;
  if (size < 0.7 * U) return [];
  const r0 = Math.max(0, Math.floor((top - y0) / lh)), r1 = Math.min(per - 1, Math.ceil((win.h - y0) / lh));
  const c0 = Math.max(0, Math.floor(-x0 / cw)), c1 = Math.min(cols - 1, Math.floor((win.w - x0) / cw));
  if (c1 < c0 || r1 < r0) return [];
  space.text(id, c0 * per + r0, c1 * per + r1);

  /** @type {Op[]} */ const out = [];
  const words = A.clamp((size / U - LINE_LOW) / (LINE_FULL - LINE_LOW), 0, 1);
  const skip = size < 2.4 * U ? Math.ceil(2.4 * U / size) : 1, grey = mix(colors.ground, colors.ink, 0.5);
  for (let c = c0; c <= c1; ++c) for (let r = r0 - r0 % skip; r <= r1; r += skip) {
    const k = c * per + r, line = t.lines[k];
    if (!line) continue;
    const from = line.length - line.trimStart().length, to = within(line, letters);
    const x = x0 + c * cw, y = y0 + r * lh, at = (/** @type {number} */ i) => across(line.slice(0, i)) * 0.6 * size;
    if (to <= from) continue;
    if (words < 1) out.push({ op: 'rect', x: x + at(from), y: y + lh * 0.25, w: at(to) - at(from),
      h: Math.max(1 * U, size * 0.55 * skip), r: 0, color: grey, a: a * (1 - words) * 0.55, id: id + ' line' });
    if (words <= 0) continue;
    const spans = (t.spans.get(k) || []).map(q => /** @type {[number, number, string | undefined]} */ ([q[1], q[2], wordInk(o, n, t.classes[q[3]] ?? '')]));
    for (const p of pieces(line, spans, look.pageInk, to)) out.push({ op: 'text', x: x + at(p.at), y: y + lh * 0.72, size,
      weight: 0, color: p.color, a: a * words, text: p.text, most: cw, id, role: 'line' });
  }
  return out;
}

export { pageOf };
