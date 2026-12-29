// @ts-check
// A LIST OF MARKS ON A CANVAS, for where there is no WebGL 2, for a thumbnail and for a print. It is slower, and shows the same
// words at the same places. MIT
import { CELL, setFont } from './measure.js';
import { colorIn } from './paints.js';
import { whole } from './pictures.js';
import { plain } from './words.js';

/** @typedef {import('./ops.js').Mark} Mark */
/** @param {CanvasRenderingContext2D} cx
 * @param {{ type: import('./measure.js').Measurer, colorOf?: (color: string) => string,
 *   picture?: (src: string) => HTMLImageElement | null }} o
 * @returns {(list: readonly Mark[]) => { rects: number, glyphs: number }} */
function drawer(cx, o) {
  const colorOf = o.colorOf || (c => colorIn({}, c));
  /** @param {Extract<Mark, { op: 'rect' }>} q */
  function rect(q) {
    const frame = q.line === undefined && q.r < 0, line = q.line ?? (frame ? -q.r : 0), half = Math.min(q.w, q.h) / 2;
    if (half <= 0) return;
    const r = frame ? Math.min(-q.r, half) + 4 : Math.max(0, q.r), to = Math.min(r, half);
    cx.beginPath();
    cx.fillStyle = colorOf(q.color);
    if (to) cx.roundRect(q.x, q.y, q.w, q.h, to);
    else cx.rect(q.x, q.y, q.w, q.h);
    // (its line is what is between the box and one that is so much smaller)
    if (line && line < half) {
      const x = q.x + line, y = q.y + line, w = q.w - 2 * line, h = q.h - 2 * line;
      if (to > line) cx.roundRect(x, y, w, h, to - line);
      else cx.rect(x, y, w, h);
    }
    cx.fill('evenodd');
  }
  /** @param {Extract<Mark, { op: 'text' }>} q */
  function text(q) {
    const { size, weight } = q, font = o.type.fontOf(weight, size), face = o.type.face(weight);
    cx.fillStyle = colorOf(q.color);
    cx.textBaseline = 'alphabetic';
    cx.textAlign = 'left';
    if (plain(q.text)) {
      // (letters of code are as far apart as columns are)
      setFont(cx, font, true, weight ? 0 : (CELL - face.cell) * size);
      cx.fillText(q.text, q.x, q.y);
      return;
    }
    // (each letter, or word whose letters join, at its own place: a browser spaces an emoji otherwise at each size)
    setFont(cx, font, false);
    o.type.places(face, q.text, (t, x) => cx.fillText(t, q.x + x * size, q.y));
  }
  let rects = 0, glyphs = 0;
  /** @param {readonly Mark[]} list @param {number} share how much of it is seen */
  function marks(list, share) {
    let deep = 0;
    for (const q of list) {
      if (q.op === 'clip') {
        cx.save();
        cutTo(q);
        ++deep;
        continue;
      }
      if (q.op === 'unclip') { if (deep) { cx.restore(); --deep; } continue; }
      if (q.a * share < 0.004) continue;
      cx.globalAlpha = Math.min(1, q.a * share);
      if (q.op === 'rect') { rect(q); ++rects; }
      else if (q.op === 'text') { text(q); glyphs += q.text.length; }
      else if (q.op === 'image') {
        const img = o.picture?.(q.src) || q.until && o.picture?.(q.until);
        cx.imageSmoothingQuality = 'high';
        if (img && q.w > 0 && q.h > 0) cx.drawImage(img, ...whole(q, img));
      } else if (q.op === 'drawing') {
        cx.save();
        // (its sides are in its own measure, as its marks are)
        cutTo({ ...q, w: q.w * q.unit, h: q.h * q.unit });
        cx.translate(q.x, q.y);
        cx.scale(q.unit, q.unit);
        marks(q.marks, share * q.a);
        cx.restore();
      } else {
        cx.lineCap = cx.lineJoin = 'round';
        cx.strokeStyle = colorOf(q.color);
        cx.save();
        const p = q.op === 'sign' ? new Path2D(q.path) : new Path2D();
        if (q.op === 'sign') {
          cx.translate(q.x, q.y);
          cx.scale(q.size / 24, q.size / 24);
          cx.lineWidth = 2;
        } else {
          cx.lineWidth = q.width;
          for (let i = 0; i + 1 < q.points.length; i += 2) p.lineTo(/** @type {number} */ (q.points[i]), /** @type {number} */ (q.points[i + 1]));
        }
        cx.stroke(p);
        cx.restore();
      }
    }
    while (deep--) cx.restore();
  }
  /** on whole pixels @param {{ x: number, y: number, w: number, h: number }} q */
  function cutTo(q) {
    const { a, d, e, f } = cx.getTransform();
    const on = (/** @type {number} */ v, /** @type {number} */ k, /** @type {number} */ at) => (Math.round(v * k + at) - at) / k;
    const x = on(q.x, a, e), y = on(q.y, d, f);
    cx.beginPath();
    cx.rect(x, y, Math.max(0, on(q.x + q.w, a, e) - x), Math.max(0, on(q.y + q.h, d, f) - y));
    cx.clip();
  }
  return list => {
    rects = glyphs = 0;
    marks(list, 1);
    cx.globalAlpha = 1;
    return { rects, glyphs };
  };
}
export { drawer };
