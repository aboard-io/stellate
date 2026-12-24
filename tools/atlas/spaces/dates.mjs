// DATES AS THEY ARE WRITTEN IN AN ENCYCLOPEDIA, as a from and a to in years (ui/lib/atlas/when.js). What is
// not known of a date is kept as its
// length: "1789" is all of 1789, and "18th century" is a hundred years, so that nothing says more than its
// source. MIT
import { createRequire } from 'node:module';

const W = createRequire(import.meta.url)('../../../ui/lib/atlas/when.js');
const MONTH = '(January|February|March|April|May|June|July|August|September|October|November|December)';
const MONTH_NO = new Map(W.MONTHS.map((/** @type {string} */ m, /** @type {number} */ i) => [m, i]));
const ERA = '(?:\\s*(BC|BCE|AD|CE)\\b)?', DASH = '[\\u2013\\u2014-]';

/** the ways a date is written, the fullest first. Each gives [from, to] @type {Array<[RegExp, (m:
 * RegExpExecArray) => [number, number] | null]>} */
const WAYS = [
  [new RegExp(`\\b(\\d{1,2})(?:\\s*${DASH}\\s*\\d{1,2})?\\s+${MONTH},?\\s+(\\d{1,4})${ERA}`),
    m => day(m[3], m[2], m[1], m[4])],
  [new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:\\s*${DASH}\\s*\\d{1,2})?,\\s*(\\d{3,4})${ERA}`),
    m => day(m[3], m[1], m[2], m[4])],
  [new RegExp(`\\b${MONTH},?\\s+(\\d{3,4})${ERA}`), m => month(m[2], m[1], m[3])],
  [/\b(\d[\d.,]*)(?:\s*(?:\u00b1|[\u2013\u2014-]|to)\s*[\d.]+)?\s*(?:(billion|million)\s+years\s+ago|(Ma|Mya|mya|Ga|Gya))\b/, m => ago(m[1], m[2] || m[3])],
  [/\b(\d{1,2})(?:st|nd|rd|th)[ -]century(?:\s*(BC|BCE))?/i, m => century(+m[1], m[2])],
  [/\b(\d{1,2})(?:st|nd|rd|th)\s+millennium\s*(BC|BCE)?/i, m => thousand(+m[1], m[2])],
  [/\b(\d{3,4})s(?:\s*(BC|BCE))?\b/, m => decade(+m[1], m[2])],
  [/\b(\d{1,3}(?:,\d{3})+|\d{1,5})\s*(?:[\u2013\u2014-]\s*(?:c\.\s*)?[\d,]{1,6}\s*)?(BC|BCE)\b/,
    m => year(+m[1].replace(/,/g, ''), m[2])],
  [/\b(?:AD|CE)\s*(\d{1,4})\b/, m => year(+m[1], '')],
  [/\b(\d{1,4})\s*(?:AD|CE)\b/, m => year(+m[1], '')],
  [/(?:^|[^\d.,/$\u00a3\u20ac#-])(1\d{3}|20[0-3]\d)(?![\d%]|[.,]\d)(?!\s*(?:km|m|ft|kg|lb|mi|miles|metres|meters|people|men|troops|soldiers|words|pages|seats)\b)/, m => year(+m[1], '')],
];

/** @param {string | undefined} era */
const before = era => /^B/.test(era || '');
/** @param {number} y @param {string | undefined} era @returns {[number, number] | null} */
function year(y, era) {
  if (!y) return null;
  const n = before(era) ? 1 - y : y;
  return [n, n + 1];
}
/** @param {string} y @param {string} m @param {string} d @param {string} [era] @returns {[number, number] |
 * null} */
function day(y, m, d, era) {
  const n = before(era) ? 1 - +y : +y, k = MONTH_NO.get(m), q = +d;
  // ("21 July 20" is not a year, unless it says which)
  if (!+y || y.length < 3 && !era || k == null || q < 1 || q > W.monthDays(n, k)) return null;
  const from = W.at(n, k, q);
  return [from, from + 1 / (W.leap(n) ? 366 : 365)];
}
/** @param {string} y @param {string} m @param {string} [era] @returns {[number, number] | null} */
function month(y, m, era) {
  const n = before(era) ? 1 - +y : +y, k = MONTH_NO.get(m);
  return +y && k != null ? [W.at(n, k), k === 11 ? n + 1 : W.at(n, k + 1)] : null;
}
/** @param {string} n @param {string} unit @returns {[number, number] | null} */
function ago(n, unit) {
  const v = parseFloat(n.replace(/,/g, '')), k = /^(b|G)/.test(unit) ? 1e9 : 1e6,
    places = (/\.(\d+)/.exec(n) || ['', ''])[1].length;
  if (!(v > 0) || v * k > 14e9) return null;
  const half = k * 10 ** -places / 2;
  return [-v * k - half, -v * k + half];
}
/** @param {number} n @param {string} [era] @returns {[number, number] | null} */
const century = (n, era) => !n || n > 21 && !before(era) ? null : before(era) ? [1 - n * 100, 101 - n * 100]
  : [Math.max(1, (n - 1) * 100), n * 100];
/** @param {number} n @param {string} [era] @returns {[number, number] | null} */
const thousand = (n, era) => !n || n > 3 && !before(era) ? null : before(era)
  ? [1 - n * 1000, 1001 - n * 1000] : [Math.max(1, (n - 1) * 1000), n * 1000];
/** @param {number} n @param {string} [era] @returns {[number, number] | null} */
const decade = (n, era) => n % 10 || n > 2030 ? null : before(era) ? [1 - n - 9, 2 - n] : [n, n + 10];

/** The first date in some words, or the fullest one that begins at the same place; null where there is none
 * @param {string} s @returns {{ from: number, to: number, at: number, length: number } | null} */
export function dateIn(s) {
  /** @type {{ from: number, to: number, at: number, length: number } | null} */ let best = null;
  for (const [rx, make] of WAYS) {
    const m = rx.exec(s);
    if (!m) continue;
    const digits = m[0].search(/[A-Za-z\d]/), at = m.index + Math.max(0, digits);
    if (best && at >= best.at) continue;
    const d = make(m);
    if (d) best = { from: d[0], to: d[1], at, length: m[0].length - Math.max(0, digits) };
  }
  return best;
}

/** a time of day beside a date: "at 20:17 UTC on 20 July 1969". Gives the minute, or null @param {string} s
 * @returns {number | null} */
export function clockIn(s) {
  const m = /\b(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(a\.?m\.?|p\.?m\.?))?/i.exec(s);
  if (!m || +m[2] > 59) return null;
  let h = +m[1];
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = h % 12 + (/^p/i.test(m[3]) ? 12 : 0);
  }
  return h > 23 ? null : h * 60 + +m[2];
}
