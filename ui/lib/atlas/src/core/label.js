// @ts-check
// WORDS IN A BOX: which of the six sizes, how wide, cut or on more lines. It is given what words are measured with, and
// keeps nothing but what it has measured. Words are cut between whole characters, by src/draw/words.js. No page in it. MIT
import * as Words from '../draw/words.js';

/** Six sizes and no others (docs/ZUI-DESIGN.md, Type and spacing) */
const LEAST = 11, STEPS = [LEAST, 12, 14, 17, 21, 26];
/** What words are set with. unit: how large a "pixel" of the rules is. wide: how wide words are at size 1.
 * fits: the labels that were set before, since the same ones are asked for in every frame. whole: names are not cut
 * @typedef {{ unit: number, wide: (text: string, weight: number) => number, fits: Map<string, string[] | null>,
 *   whole?: boolean }} Type */

/** @param {(text: string, weight: number) => number} measure @param {number} unit
 * @param {import('./look.js').Look} look its weights and its capitals @returns {Type} */
function typeOf(measure, unit, look) {
  /** @type {Map<string, number>} */ const widths = new Map();
  const wide = (/** @type {string} */ text, /** @type {number} */ weight) => {
    const key = weight + text;
    let w = widths.get(key);
    if (w == null) {
      w = measure(saidAs(text, weight, look), look.weight(weight));
      if (widths.size > 50000) widths.clear();
      widths.set(key, w);
    }
    return w;
  };
  return { unit, wide, fits: new Map(), whole: !look.cuts };
}
/** a heading as the theme writes it @param {string} text @param {number} weight @param {import('./look.js').Look} look */
const saidAs = (text, weight, look) => weight >= 700 && look.type.case.heading === 'upper' ? text.toUpperCase() : text;
/** Words are laid out in the six weights of the rules, and drawn in those of the theme @param {import('../../index.js').Op[]} list marks
 * @param {import('./look.js').Look} look */
function setIn(list, look) {
  if (look.plainType) return;
  for (const q of list) if (q.op === 'text' && q.weight && q.role !== 'sign') {
    q.text = saidAs(q.text, q.weight, look);
    q.weight = look.weight(q.weight);
  }
}
/** the largest step that is no larger than a size @param {number} size @param {number} unit */
const stepUnder = (size, unit) => STEPS.findLast(q => q * unit <= size) ?? LEAST;
/** @param {number} step */
const stepBelow = step => STEPS[STEPS.indexOf(step) - 1] ?? LEAST;
/** the room left at the sides of a box @param {number} w @param {number} unit */
const padOf = (w, unit) => (w < 96 * unit ? 5 : 8) * unit;

/** A size on its way to its step. It gets there in a moment, and is not dragged along by the zoom: the end depends on this
 * view alone @typedef {{ step: number, at: number }} Sized
 * @param {Sized | undefined} was @param {number} step @param {{ dt: number, still: boolean }} time @returns {Sized} */
function sizeTo(was, step, time) {
  const at = !was || time.still ? step : step + (was.at - step) * Math.exp(-time.dt / 60);
  return { step, at: Math.abs(at - step) < 0.05 ? step : at };
}

/** words cut to a width, whole or with an ellipsis; '' when three letters do not go in
 * @param {Type} type @param {string} text @param {number} size @param {number} most @param {number} weight */
const clip = (type, text, size, most, weight) => Words.cut(text, t => type.wide(t, weight) * size, most, 3);
/** a name for a width. Where names are not cut (`type.cut: false` in a theme) it is all of it or ''
 * @param {Type} type @param {string} text @param {number} size @param {number} most @param {number} weight */
const cut = (type, text, size, most, weight) =>
  !type.whole ? clip(type, text, size, most, weight) : type.wide(text, weight) * size <= most ? text : '';

/** A way cut at its beginning. Keep the destination at the right end, including in a narrow held row.
 * @param {Type} type @param {string} text @param {number} size @param {number} room @param {number} weight
 * @param {string} last what it ends with, which is worth more than a part of the way */
function suffix(type, text, size, room, weight, last) {
  const fits = (/** @type {string} */ t) => type.wide(t, weight) * size <= room;
  if (fits(text)) return text;
  if (type.whole) return fits(last) ? last : '';
  const letters = Words.letters(text);
  let lo = 0, hi = letters.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (fits('…' + letters.slice(mid).join(''))) hi = mid;
    else lo = mid + 1;
  }
  const tail = '…' + letters.slice(lo).join('');
  if (!tail.endsWith(last) && fits(last)) return last;
  return lo < letters.length ? tail : '';
}

/** Lines of a name, broken between its words and at its other joints. Only the final line may need an ellipsis. @param {Type} type @param {string} name @param {number} size @param {number} room
 * @param {number} rows @param {number} weight @returns {string[]} */
function wrap(type, name, size, room, rows, weight) {
  const over = (/** @type {string} */ t) => type.wide(t, weight) * size > room;
  /** @type {string[]} */ const lines = [];
  let rest = name;
  while (rows-- > 0 && rest) {
    if (!over(rest)) { lines.push(rest); break; }
    if (!rows) {
      const last = cut(type, rest, size, room, weight);
      if (!last) return [];
      lines.push(last);
      break;
    }
    let { end, joint } = breakAt(rest, over);
    if (!end) return [];
    // A word is never broken: it is cut, and who asked may try a smaller size. Where words have no space between them there
    // is none to break.
    const word = !joint && Words.plain(rest.slice(0, end + 1)) && /^[\p{L}\p{M}'’]+[,;:.!?)]*(?=\s|$)/u.exec(rest)?.[0];
    if (word && word.length > end) {
      const last = cut(type, rest, size, room, weight);
      if (last) lines.push(last);
      else if (type.whole) return [];
      break;
    }
    // Avoid leaving the last letter of a single word on a line alone.
    if (!joint && end > 2 && rest.length === end + 1) {
      const half = Math.ceil(rest.length / 2);
      if (!over(rest.slice(half))) end = half;
    }
    lines.push(rest.slice(0, joint || end).trimEnd());
    rest = rest.slice(joint || end).trimStart();
  }
  return lines;
}
/** how many letters go in a line, and the last joint among them @param {string} text @param {(t: string) => boolean} over */
function breakAt(text, over) {
  let end = 0, joint = 0;
  for (const char of Words.letters(text)) {
    const next = end + char.length;
    if (over(text.slice(0, next).trimEnd())) break;
    end = next;
    if (/[\s/_.-]/.test(char) || /[a-z][A-Z]/.test(text.slice(end - 1, end + 1))) joint = end;
  }
  return { end, joint };
}

/** A name in a box from its top left: whole, on up to `rows` lines broken at its own joints, or cut when six letters or
 * more are left. null: it cannot be named
 * @param {Type} type @param {string} name @param {number} step @param {{ w: number, h: number }} box
 * @param {number} rows @param {number} weight @returns {string[] | null} */
function label(type, name, step, box, rows, weight) {
  const U = type.unit, size = step * U;
  // Round before measuring as well as caching. Otherwise a slightly wider previous view can decide whether this label fits.
  const room = Math.floor((box.w - 2 * padOf(box.w, U)) / U) * U;
  const most = Math.min(rows, Math.floor((box.h - 4 * U) / (size * 1.2)));
  if (most < 1 || room < 18 * U) return null;
  const key = [name, step, room, most, weight, U].join('|');
  const was = type.fits.get(key);
  if (was !== undefined) return was;
  const lines = wrap(type, name, size, room, most, weight);
  const good = lines.length && !(lines.at(-1)?.endsWith('…') && lines.join('').length < 7);
  if (type.fits.size > 20000) type.fits.clear();
  type.fits.set(key, good ? lines : null);
  return good ? lines : null;
}

/** 1,204, 12k or 1.2M @param {number} n */
function count(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + 'M';
  if (n >= 1e4) return Math.round(n / 1000) + 'k';
  return String(n).replace(/\B(?=(\d{3})+$)/g, ',');
}
/** how much is in a thing, as its heading says it @param {number} size @param {string} note */
function howMuch(size, note) {
  if (!size) return '';
  if (note !== 'KB') return count(size);
  return size >= 1000 ? (size / 1024).toFixed(size < 10240 ? 1 : 0) + ' MB' : size + ' KB';
}
/** how many more there are, in the source's own words when it has some @param {{ more?: (count: number) => string }} source @param {number} n */
const moreText = (source, n) => source.more?.(n) ?? n + ' more';

export { STEPS, typeOf, stepUnder, setIn, stepBelow, padOf, sizeTo, cut, clip, suffix, wrap, label, count, howMuch, moreText };
