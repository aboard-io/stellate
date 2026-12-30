// @ts-check
// COASTS AS TEXT: every ring of a shape as steps from point to point, in letters. A ring ends at a space, a shape (with its holes) at a line. MIT
import { onMap } from './math.js';

/** @typedef {{ rings: Float64Array[], box: [number, number, number, number] }} Shape */
const FIRST = 63, letters = (/** @type {number} */ v) => { let n = v < 0 ? -v * 2 - 1 : v * 2, s = ''; do { const five = n & 31; n >>>= 5; s += String.fromCharCode(FIRST + five + (n ? 32 : 0)); } while (n); return s; };
/** @param {number[][][][]} shapes in degrees, east first, as GeoJSON has them @param {number} fine how many steps to a degree */
const packed = (shapes, fine) => shapes.map(rings => rings.map(ring => {
  let x = 0, y = 0, out = ''; for (const [lon, lat] of /** @type {Array<[number, number]>} */ (ring)) { const a = Math.round(lon * fine), b = Math.round(lat * fine); if (out && a === x && b === y) continue; out += letters(a - x) + letters(b - y); x = a; y = b; } return out;
}).join(' ')).join('\n');
/** @param {string} text @param {number} fine @returns {Shape[]} */
const unpacked = (text, fine) => !text ? [] : text.split('\n').map(shape => {
  /** @type {Shape['box']} */ const box = [Infinity, Infinity, -Infinity, -Infinity];
  const rings = shape.split(' ').map(s => {
    /** @type {number[]} */ const out = [], /** @type {[number, number]} */ at = [0, 0]; let i = 0, /** @type {0 | 1} */ k = 0;
    while (i < s.length) { let n = 0, by = 0, c = 0; do { c = s.charCodeAt(i++) - FIRST; n += (c & 31) * 2 ** by; by += 5; } while (c & 32); at[k] += n % 2 ? -(n + 1) / 2 : n / 2; if (k) { const [x, y] = onMap(at[0] / fine, at[1] / fine); out.push(x, y); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } k = k ? 0 : 1; }
    return Float64Array.from(out);
  });
  return { rings, box };
});
export { packed, unpacked };
