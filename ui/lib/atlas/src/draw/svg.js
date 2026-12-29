// @ts-check
// A LIST OF MARKS AS SVG: for a page with no canvas, a preview and a print. The same marks at the same places; the words are
// words, to be found and copied. Strings in, a string out. No page in it. MIT
import { FONTS } from './measure.js';
import { colorIn } from './paints.js';
import { pictured } from './pictures.js';
import { fromRight, pieces, plain } from './words.js';

/** @typedef {import('./ops.js').Mark} Mark */
const CODES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
/* eslint-disable no-control-regex */
/** as text in a file of XML, which some letters may not be in at all @param {string} s */
const safe = s =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, c => CODES[/** @type {keyof typeof CODES} */ (c)]);
const EMOJI = /\p{Emoji_Presentation}|\ufe0f/u;
const num = (/** @type {number} */ n) => String(Math.round(n * 1000) / 1000);

/** @param {readonly Mark[]} list @param {number} w @param {number} h
 * @param {{ look?: import('./ops.js').DrawLook, ground?: string, measure?: import('./ops.js').Measure, say?: string,
 *   id?: string }} [o] measure: so that code is as wide as its columns. say: what the picture is of. id: begins every id in it,
 *   where a page has more than one
 * @returns {string} */
function svg(list, w, h, o = {}) {
  const colorOf = (/** @type {string} */ c) => colorIn(o.look?.paints || {}, c), type = { ...FONTS, ...o.look?.type };
  const name = String(o.id || 'za').replace(/[^a-zA-Z0-9_-]/g, '_') || 'za';
  /** @type {string[]} */ const out = [];
  let clips = 0;
  const tag = (/** @type {string} */ t, /** @type {Record<string, string | number | undefined>} */ q, inside = '') => {
    const said = Object.entries(q).filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => ` ${k}="${typeof v === 'number' ? num(v) : safe(String(v))}"`).join('');
    return `<${t}${said}` + (inside ? `>${inside}</${t}>` : '/>');
  };
  const share = (/** @type {number} */ a) => a < 1 ? a : undefined;
  /** the start of a group that is cut @param {{ x: number, y: number, w: number, h: number }} q */
  function cutTo(q) {
    const id = `${name}-cut-${++clips}`;
    out.push(tag('clipPath', { id }, tag('rect', { x: q.x, y: q.y, width: Math.max(0, q.w), height: Math.max(0, q.h) })));
    out.push(`<g clip-path="url(#${safe(id)})">`);
  }
  /** @param {readonly Mark[]} l */
  function marks(l) {
    let deep = 0;
    for (const q of l) {
      if (q.op === 'clip') { cutTo(q); ++deep; }
      else if (q.op === 'unclip') { if (deep) { out.push('</g>'); --deep; } }
      else if (q.a < 0.004) continue;
      else if (q.op === 'rect') rect(q);
      else if (q.op === 'text') text(q);
      else if (q.op === 'image') {
        if (pictured(q.src)) out.push(tag('image', { x: q.x, y: q.y, width: q.w, height: q.h, href: q.src.trim(),
          opacity: share(q.a) }, q.say ? tag('title', {}, safe(q.say)) : ''));
      } else if (q.op === 'line') {
        const d = q.points.reduce((s, v, i) => s + (i % 2 ? ' ' : i ? 'L' : 'M') + num(v), '');
        out.push(tag('path', { d, fill: 'none', stroke: colorOf(q.color), 'stroke-width': q.width, 'stroke-linecap': 'round',
          'stroke-linejoin': 'round', opacity: share(q.a) }));
      } else if (q.op === 'sign') {
        const at = `translate(${num(q.x)} ${num(q.y)}) scale(${num(q.size / 24)})`;
        out.push(tag('path', { d: q.path, transform: at, fill: 'none', stroke: colorOf(q.color), 'stroke-width': 2,
          'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: share(q.a) }));
      } else {
        cutTo(q);
        out.push(`<g transform="translate(${num(q.x)} ${num(q.y)}) scale(${num(q.unit)})"${q.a < 1 ? ` opacity="${num(q.a)}"` : ''}>`);
        marks(q.marks);
        out.push('</g></g>');
      }
    }
    while (deep--) out.push('</g>');
  }
  /** @param {Extract<Mark, { op: 'rect' }>} q */
  function rect(q) {
    const frame = q.line === undefined && q.r < 0, line = q.line ?? (frame ? -q.r : 0), half = Math.min(q.w, q.h) / 2;
    if (half <= 0) return;
    const r = Math.min(half, frame ? Math.min(-q.r, half) + 4 : Math.max(0, q.r)), color = colorOf(q.color);
    // (a line of SVG lies on its middle, so the box is half of it smaller)
    if (line && line < half) out.push(tag('rect', { x: q.x + line / 2, y: q.y + line / 2, width: q.w - line,
      height: q.h - line, rx: Math.max(0, r - line / 2) || undefined, fill: 'none', stroke: color, 'stroke-width': line,
      opacity: share(q.a) }));
    else out.push(tag('rect', { x: q.x, y: q.y, width: q.w, height: q.h, rx: r || undefined, fill: color, opacity: share(q.a) }));
  }
  /** @param {Extract<Mark, { op: 'text' }>} q @param {boolean} [alone] one letter, or one word whose letters join */
  function text(q, alone = false) {
    if (!q.text.trim()) return;
    const code = !q.weight && o.measure && q.text.length > 1 ? o.measure : null;
    if (o.measure && !alone && !plain(q.text) && (code || EMOJI.test(q.text))) {
      // (letters of code are in cells, and a wide one takes two. A browser spaces an emoji otherwise at each size)
      let x = q.x;
      for (const p of pieces(q.text)) {
        text({ ...q, text: p.text, x }, true);
        x += o.measure(p.text, q.weight) * q.size;
      }
      return;
    }
    const right = fromRight(q.text), long = code && !alone ? code(q.text, 0) * q.size : undefined;
    out.push(tag('text', { x: q.x, y: q.y, 'font-size': q.size, 'font-weight': q.weight || 500,
      'font-family': q.weight ? undefined : type.code, fill: colorOf(q.color), opacity: share(q.a),
      direction: right ? 'rtl' : undefined, 'text-anchor': right ? 'end' : undefined, textLength: long }, safe(q.text)));
  }
  if (o.ground) out.push(tag('rect', { width: w, height: h, fill: colorOf(o.ground) }));
  marks(list);
  const head = tag('svg', { xmlns: 'http://www.w3.org/2000/svg', width: w, height: h, viewBox: `0 0 ${num(w)} ${num(h)}`,
    role: o.say ? 'img' : undefined, 'aria-label': o.say, 'font-family': type.text,
    style: 'white-space:pre;font-variant-ligatures:none' });
  return `${head.slice(0, -2)}>${out.join('')}</svg>`;
}
export { svg };
