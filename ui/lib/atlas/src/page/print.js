// @ts-check
// THE WINDOW AS IT IS, FOR SOMETHING THAT IS NOT A PAGE: its elements and the marks of the map as one list of marks, and that
// as SVG or as letters. The words are words. Pictures that a body draws on a canvas of its own are left out. MIT
import * as Scene from '../../scene.js';
import * as Term from '../../term.js';

/** @typedef {import('../../index.js').Op} Mark */
/** @typedef {{ el: HTMLElement, marks: () => readonly Mark[], space: import('../../space.js').Space, view: import('../../index.js').View, look: import('../look/compile.js').Look }} MapNow a map
 * that is seen */

/** the same mark, so much further on @param {Mark} q @param {number} x @param {number} y @returns {Mark} */
const moved = (q, x, y) => q.op === 'unclip' ? q
  : q.op === 'line' ? { ...q, points: q.points.map((v, i) => v + (i % 2 ? y : x)) }
    : { ...q, x: q.x + x, y: q.y + y };
/** a color of the page as #rrggbb and how much of it, or null for none @param {string} c @returns {[string, number] | null} */
function color(c) {
  const srgb = c.startsWith('color('), l = c.replace(/^color\(\s*[\w-]+/, '').match(/[\d.]+(e-?\d+)?/g)?.map(Number);
  if (!l || l.length < 3 || l[3] === 0) return null;
  return ['#' + l.slice(0, 3).map(v => Math.round(Math.min(255, srgb ? v * 255 : v)).toString(16).padStart(2, '0')).join(''), l[3] ?? 1];
}
/** what is written, by its lines @param {Text} n @returns {{ text: string, r: DOMRect }[]} */
function linesOf(n) {
  const text = n.data, range = document.createRange();
  if (!text.trim()) return [];
  range.selectNodeContents(n);
  const all = range.getClientRects(), [first] = all;
  if (all.length <= 1) return first ? [{ text: text.replace(/\s+/g, ' ').trim(), r: first }] : [];
  /** @type {{ text: string, r: DOMRect }[]} */ const out = [];
  for (const m of text.matchAll(/\S+/g)) {
    range.setStart(n, m.index);
    range.setEnd(n, m.index + m[0].length);
    const r = range.getClientRects()[0], was = out.at(-1);
    if (!r) continue;
    if (was && Math.abs(was.r.top - r.top) < 2) was.text += ' ' + m[0]; else out.push({ text: m[0], r });
  }
  return out;
}
/** @param {HTMLElement} el the atlas @param {readonly HTMLElement[]} frames from the one at the back to the one in front
 * @param {MapNow | null} map @returns {Mark[]} in px from the top left of the atlas */
function marksOf(el, frames, map) {
  const o = el.getBoundingClientRect();
  /** @type {Mark[]} */ const out = [];
  /** @param {Element} e */
  function walk(e) {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (s.display === 'none' || s.visibility !== 'visible' || !r.width || !r.height || e.classList.contains('za-out')) return;
    const x = r.x - o.x, y = r.y - o.y, a = Number(s.opacity), round = Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.height / 2);
    const box = (/** @type {string} */ c, /** @type {number} */ dx, /** @type {number} */ w, /** @type {number} */ dy, /** @type {number} */ h, /** @type {number} */ k, thick = 0) => {
      const q = color(c);
      if (q) out.push({ op: 'rect', x: x + dx, y: y + dy, w, h, r: k, color: q[0], a: q[1] * a, ...(thick ? { line: thick } : {}) });
    };
    const line = (/** @type {'Top' | 'Right' | 'Bottom' | 'Left'} */ k) => s[`border${k}Style`] === 'none' ? 0 : parseFloat(s[`border${k}Width`]), t = line('Top'), l = line('Left'), b = line('Bottom'), rr = line('Right');
    if (t && l && b && rr) { box(s.backgroundColor, 0, r.width, 0, r.height, round); box(s.borderTopColor, 0, r.width, 0, r.height, round, t); }
    else {
      box(s.backgroundColor, 0, r.width, 0, r.height, round);
      if (t) box(s.borderTopColor, 0, r.width, 0, t, 0);
      if (b) box(s.borderBottomColor, 0, r.width, r.height - b, b, 0);
      if (l) box(s.borderLeftColor, 0, l, 0, r.height, 0);
      if (rr) box(s.borderRightColor, r.width - rr, rr, 0, r.height, 0);
    }
    const cuts = s.overflowX !== 'visible' || s.overflowY !== 'visible';
    const path = e.matches('.za-sign') && e.querySelector('path')?.getAttribute('d'), ink = path && color(s.color);
    if (path && ink) { out.push({ op: 'sign', path, x, y, size: r.width, color: ink[0], a: ink[1] * a }); return; }
    if (cuts) out.push({ op: 'clip', x, y, w: r.width, h: r.height });
    if (map && e === map.el) {
      out.push({ op: 'rect', x, y, w: r.width, h: r.height, r: 0, color: map.look.colors.ground, a });
      for (const q of map.marks()) out.push(moved(q, x, y));
    } else if (e instanceof HTMLImageElement) out.push({ op: 'image', x, y, w: r.width, h: r.height, a, src: e.currentSrc });
    else if (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement) {
      const words = e instanceof HTMLSelectElement ? e.selectedOptions[0]?.text : ['range', 'checkbox', 'radio', 'password', 'file', 'color'].includes(e.type) ? '' : e.value;
      if (words) word(/** @type {string} */ (words.split('\n')[0]), new DOMRect(r.x + parseFloat(s.paddingLeft), r.y, r.width, e instanceof HTMLTextAreaElement ? parseFloat(s.fontSize) * 2.4 : r.height), s, a);
    } else if (!(e instanceof SVGElement)) for (const k of e.childNodes) if (k instanceof Text) for (const q of linesOf(k)) word(q.text, q.r, s, a); else if (k instanceof Element) walk(k);
    if (cuts) out.push({ op: 'unclip' });
  }
  /** @param {string} text @param {DOMRect} r @param {CSSStyleDeclaration} s @param {number} a */
  function word(text, r, s, a) {
    const q = color(s.color), size = parseFloat(s.fontSize);
    if (q) out.push({ op: 'text', x: r.x - o.x, y: r.y - o.y + r.height / 2 + 0.35 * size, size, weight: Number(s.fontWeight) || 400, color: q[0], a: q[1] * a, text, most: r.width, role: 'face' });
  }
  const ground = color(getComputedStyle(el).backgroundColor);
  if (ground) out.push({ op: 'rect', x: 0, y: 0, w: o.width, h: o.height, r: 0, color: ground[0], a: 1 });
  for (const f of frames) walk(f);
  return out;
}

/** The same in letters. The map is laid out again for a window of so many letters, and the rest stands where it stands on the page
 * @param {HTMLElement} el @param {readonly HTMLElement[]} frames @param {MapNow | null} map @param {number} cols @param {number} rows */
function letters(el, frames, map, cols, rows) {
  const o = el.getBoundingClientRect(), T = Term.create(cols, rows), kx = T.width / o.width, ky = T.height / o.height;
  const place = (/** @type {Exclude<Mark, { op: 'line' | 'unclip' | 'text' }>} */ q) => ({ ...q, x: Math.round(q.x * kx), y: q.y * ky, ...('w' in q ? { w: q.w * kx, h: q.h * ky } : {}) });
  /** @type {Mark[]} */ let own = [];
  if (map) {
    const r = map.el.getBoundingClientRect(), x = Math.round((r.x - o.x) * kx), y = 2 * Math.round((r.y - o.y) * ky / 2), w = Math.max(1, Math.round(r.width * kx)), h = Math.max(1, Math.round(r.height * ky));
    // (as much of the map as the window has, at the larger of the two scales that show it all)
    const k = Math.min(w / r.width, h / r.height), z = map.view.z * k, s = Scene.create({ space: map.space, measure: T.measure, unit: 1 / 11, look: map.look });
    const view = { x: map.view.x - (w / k - r.width) / 2 / map.view.z, y: map.view.y - (h / k - r.height) / 2 / map.view.z, z };
    let list = /** @type {Mark[]} */ ([]);
    // (what opens does so over some frames)
    for (let i = 0; i < 40; ++i) ({ list } = s.build(view, { w, h }, 50));
    own = list.map(q => moved(q, x, y));
  }
  // (the page's own are found first, with a mark that is none where the map's are to be)
  const HERE = /** @type {Mark} */ ({ op: 'unclip' }), list = marksOf(el, frames, map && { ...map, marks: () => [HERE] }), at = list.indexOf(HERE);
  const marks = /** @type {Mark[]} */ (list.map(q => q.op === 'line' || q.op === 'unclip' ? q : q.op === 'text' ? { ...q, x: Math.round(q.x * kx), y: 2 * Math.floor(q.y * ky / 2 - 0.35 * q.size * ky / 2) + 1, size: 0 } : place(q)));
  // (a letter of a terminal is wider than one of the page: words go on as far as the next ones in their line)
  const words = marks.filter(q => q.op === 'text');
  for (const q of words) q.text = [...q.text].slice(0, Math.max(1, Math.min(...words.filter(n => n.y === q.y && n.x > q.x).map(n => n.x - 1)) - q.x)).join('');
  if (at >= 0) marks.splice(at, 1, ...own);
  T.draw(marks);
  return T.plain();
}
export { letters, marksOf };
