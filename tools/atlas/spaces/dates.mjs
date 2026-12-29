// DATES AS THEY ARE WRITTEN IN AN ENCYCLOPEDIA, as a from and a to in years (ui/lib/atlas/when.js). What is
// not known of a date is kept as its
// length: "1789" is all of 1789, and "18th century" is a hundred years, so that nothing says more than its
// source. MIT

import * as W from '../../../ui/lib/atlas/when.js';
const MONTH = '(January|February|March|April|May|June|July|August|September|October|November|December)';
const MONTH_NO = new Map(W.MONTHS.map((m, i) => [m, i]));
const ERA = '(?:\\s*(BC|BCE|AD|CE)\\b)?', DASH = '[\\u2013\\u2014-]';
/** a number of thousands of years, and the words that say it is counted back from now */
const BIG = '(\\d{1,3}(?:,\\d{3})+|\\d{4,6})', AGO = '(?:years\\s+(?:ago|before\\s+(?:the\\s+)?present)|(?:years\\s+)?(?:cal\\.?\\s+)?BP\\b)';
const PART = '(early|mid|middle|late)', TH = '(\\d{1,2})(?:st|nd|rd|th)';

/** the words a pattern found and what each of its groups took of them; '' for one that took nothing
 * @typedef {[all: string, a: string, b: string, c: string, d: string, e: string]} Found */
/** @param {RegExpExecArray} m */
const groups = m => /** @type {Found} */ (Array.from(m, (/** @type {string | undefined} */ q) => q ?? ''));
/** @param {RegExp} rx @param {string} s */
const found = (rx, s) => {
  const m = rx.exec(s);
  return m && groups(m);
};

/** the ways a date is written, the fullest first. Each gives [from, to]
 * @type {Array<[RegExp, (m: Found) => [number, number] | null]>} */
const WAYS = [
  // (between two moments is not a time that went on from one to the other: it is all that is known)
  [new RegExp(`\\bbetween\\s+(?:about\\s+|c\\.\\s*)?(\\d{3,4})\\s+and\\s+(?:about\\s+|c\\.\\s*)?(\\d{3,4})${ERA}(?!,?\\d|\\s+(?:years|men|people))`),
    m => whole(year(+m[1], m[3]), year(+m[2], m[3]))],
  [new RegExp(`\\bbetween\\s+(?:about\\s+|c\\.\\s*)?${BIG}\\s+and\\s+(?:about\\s+|c\\.\\s*)?${BIG}\\s+${AGO}`),
    m => whole(back(m[1]), back(m[2]))],
  [new RegExp(`\\b(\\d{1,2})(?:\\s*${DASH}\\s*\\d{1,2})?\\s+${MONTH},?\\s+(\\d{1,4})${ERA}`),
    m => day(m[3], m[2], m[1], m[4])],
  [new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:\\s*${DASH}\\s*\\d{1,2})?,\\s*(\\d{3,4})${ERA}`),
    m => day(m[3], m[1], m[2], m[4])],
  [new RegExp(`\\b${MONTH},?\\s+(\\d{3,4})${ERA}`), m => month(m[2], m[1], m[3])],
  [/\b(\d[\d.,]*)(?:\s*(?:\u00b1|[\u2013\u2014-]|to)\s*[\d.]+)?\s*(?:(billion|million)\s+years\s+ago|(Ma|Mya|mya|Ga|Gya))\b/, m => ago(m[1], m[2] || m[3])],
  [new RegExp(`\\b${BIG}(?:\\s*(?:\\u00b1|${DASH}|to)\\s*[\\d,]+)?\\s+${AGO}`), m => back(m[1])],
  [/\b(\d[\d.]*)(?:\s*(?:\u00b1|[\u2013\u2014-]|to)\s*[\d.]+)?\s*(?:thousand\s+years\s+ago|(?:ka|kya)\b|kyr\s+(?:ago|BP)\b)/, m => back(m[1], 1000)],
  [new RegExp(`\\b(?:${PART}[ -])?${TH}\\s+or\\s+(?:${PART}[ -])?${TH}[ -]century(?:\\s*(BC|BCE))?`, 'i'),
    m => whole(part(century(+m[2], m[5]), m[1]), part(century(+m[4], m[5]), m[3]))],
  [new RegExp(`\\b(?:${PART}[ -](?:to[ -]${PART}[ -])?)?${TH}[ -]century(?:\\s*(BC|BCE))?`, 'i'),
    m => part(century(+m[3], m[4]), m[1], m[2])],
  [/\b(\d{1,2})(?:st|nd|rd|th)\s+millennium\s*(BC|BCE)?/i, m => thousand(+m[1], m[2])],
  [new RegExp(`\\b(?:${PART}[ -](?:to[ -]${PART}[ -])?)?(\\d{3,4})s(?:\\s*(BC|BCE))?\\b`, 'i'),
    // (the late 1800s are of the century, and the 1800s alone can be of the ten years)
    m => part(m[1] && +m[3] % 100 === 0 && !m[4] ? [+m[3], +m[3] + 100] : decade(+m[3], m[4]), m[1], m[2])],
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
    places = (/(?<=\.)\d+/.exec(n) || [''])[0].length;
  if (!(v > 0) || v * k > 14e9) return null;
  const half = k * 10 ** -places / 2;
  return [-v * k - half, -v * k + half];
}
/** Thousands of years before now. A round number is taken to be right to two places: 12,000 is 11,500 to 12,500, and 300,000 is
 * 295,000 to 305,000 @param {string} n @param {number} [k] @returns {[number, number] | null} */
function back(n, k = 1) {
  const v = Math.round(parseFloat(n.replace(/,/g, '')) * k);
  if (!(v >= 1000) || v > 14e9) return null;
  let step = 1;
  while (v % (step * 10) === 0 && step * 100 <= v) step *= 10;
  step = Math.min(step, 10 ** (Math.floor(Math.log10(v)) - 1));
  return [2000 - v - step / 2, 2000 - v + step / 2];
}
/** all from the first of one to the last of the other @param {[number, number] | null} a @param {[number, number] | null} b
 * @returns {[number, number] | null} */
const whole = (a, b) => a && b && b[1] > a[0] ? [Math.min(a[0], b[0]), Math.max(a[1], b[1])] : null;
/** The early, middle or late half of a time, or from one of them to another. Halves, as nobody says where late begins
 * @param {[number, number] | null} q @param {string} [a] @param {string} [b] @returns {[number, number] | null} */
function part(q, a, b) {
  if (!q || !a) return q;
  const long = q[1] - q[0], at = (/** @type {string} */ w) => /^e/i.test(w) ? 0 : /^m/i.test(w) ? 0.25 : 0.5,
    from = at(a), to = at(b || a) + 0.5;
  return to - from < 0.5 ? null : [q[0] + Math.floor(long * from), q[0] + Math.ceil(long * to)];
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
    const d = make(groups(m));
    if (d) best = { from: d[0], to: d[1], at, length: m[0].length - Math.max(0, digits) };
  }
  return best;
}

// ---- the date that a line begins with, as lists and tables write one, completed from what the line stands
// under. A year, a month or an era that is left out is the heading's; where nobody says, there is no date

/** What a line's page and headings say: from and to bound every date under them; year is as written
 * @typedef {{ from?: number | undefined, to?: number | undefined, year?: number | undefined, month?: number | undefined,
 * bc?: boolean | undefined }} Under */
/** @typedef {Under & { from: number, to: number, end: number, form: string }} Front end: where the words
 * after the date begin */
/** @typedef {{ form: string, len: number, y?: number | undefined, m?: number | undefined, d?: number | undefined,
 * d2?: number, bc?: boolean | undefined, n?: number | undefined, unit?: string }} One */

const MON = '(January|February|March|April|May|June|July|August|September|October|November|December|(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\b\\.?)';
const AFTER = '(?:\\s*(BCE|BC|AD|CE)\\b)?', ST = '(?:st|nd|rd|th)?',
  YR = '(\\d{3,4})(?![\\d,]|st|nd|rd|th|s\\b)';
const front = (/** @type {string} */ s) => new RegExp('^' + s);
const DAYS2 = front(`(\\d{1,2})\\s*${DASH}\\s*(\\d{1,2})\\s+${MON}(?:,?\\s+${YR}${AFTER})?`),
  DMY = front(`(\\d{1,2})${ST}\\s+${MON}(?:,?\\s+${YR}${AFTER})?`),
  MDY = front(`${MON}\\s+(\\d{1,2})(?!,?\\d)${ST}(?:,?\\s+${YR}${AFTER})?`),
  MY = front(`${MON},?\\s+${YR}${AFTER}`), ISO = /^(\d{4})-(\d\d)-(\d\d)(?!\d)/,
  MONTH_ONLY = front(`${MON}(?=\\s*(?:[\u2013\u2014:,/-]|to\\b|$))`),
  SINCE = /^(\d[\d,]*(?:\.\d+)?)(?:\s*\u00b1\s*[\d.,]+)?\s*(billion\b|million\b|thousand\b)?\s*(years?\s+ago|years?\s+BP|BP\b|Gya\b|Ga\b|Mya\b|mya\b|Ma\b|kya\b|ka\b)/,
  CENT = /^(?:(early|mid|middle|late)[ -])?(\d{1,2})(?:st|nd|rd|th)[ -](century|millennium)(?:\s*(BCE|BC|AD|CE)\b)?/i,
  DEC = /^(?:(early|mid|middle|late)[ -])?(\d{1,3}0)['\u2019]?s\b(?:\s*(BCE|BC|AD|CE)\b)?/i,
  YEAR = front(`(?:(AD|CE)\\s*)?(\\d{1,3}(?:,\\d{3})+|\\d{1,5})(?![\\d%]|[.,]\\d|st\\b|nd\\b|rd\\b|th\\b)${AFTER}`);
const month_ = (/** @type {string} */ m) => W.MONTHS.findIndex(q =>
  q.startsWith(m.slice(0, 3)));
const eraBC = (/** @type {string | undefined} */ e) => e ? /^B/.test(e) : undefined;

/** one date, as it is written, at the very front @param {string} s @returns {One | null} */
function one(s) {
  /** @type {Found | null} */ let m;
  const of = (/** @type {string} */ form, /** @type {Partial<One>} */ q) => ({ form,
    len: m ? m[0].length : 0, ...q });
  const num = (/** @type {string | undefined} */ v) => v ? Number(v.replace(/,/g, '')) : undefined;
  if ((m = found(ISO, s))) return of('day', { y: +m[1], m: +m[2] - 1, d: +m[3] });
  if ((m = found(SINCE, s))) return of('ago', { n: num(m[1]), unit: m[2] || m[3] });
  if ((m = found(DAYS2, s))) return of('day', { d: +m[1], d2: +m[2], m: month_(m[3]), y: num(m[4]),
    bc: eraBC(m[5]) });
  if ((m = found(DMY, s))) return of('day', { d: +m[1], m: month_(m[2]), y: num(m[3]), bc: eraBC(m[4]) });
  if ((m = found(MDY, s))) return of('day', { m: month_(m[1]), d: +m[2], y: num(m[3]), bc: eraBC(m[4]) });
  if ((m = found(MY, s))) return of('month', { m: month_(m[1]), y: num(m[2]), bc: eraBC(m[3]) });
  if ((m = found(CENT, s))) {
    return of('span', { bc: eraBC(m[4]), n: +m[2], unit: m[1], d: /^c/i.test(m[3]) ? 100 : 1000 });
  }
  if ((m = found(DEC, s))) return of('span', { bc: eraBC(m[3]), n: +m[2], unit: m[1], d: 10 });
  if ((m = found(MONTH_ONLY, s))) return of('month', { m: month_(m[1]) });
  if ((m = found(YEAR, s))) return of(m[1] || m[3] ? 'era' : 'year', { y: num(m[2]),
    bc: m[1] ? false : eraBC(m[3]) });
  return null;
}

/** where on the axis, with what it leaves out taken from above @param {One} q @param {Under} u @param
 * {boolean} bc @returns {[number, number] | null} */
function placed(q, u, bc) {
  const era = bc ? 'BC' : '';
  if (q.form === 'ago') {
    const n = String(q.n), k = q.unit || '';
    return /^(b|G)/.test(k) && k !== 'BP' ? ago(n, 'billion') : /^(m|M)/.test(k) ? ago(n, 'million')
      : back(n, /^(t|k)/.test(k) ? 1000 : 1);
  }
  if (q.form === 'span') {
    const n = /** @type {number} */ (q.n);
    return part(q.d === 10 ? decade(n, era) : q.d === 100 ? century(n, era) : thousand(n, era), q.unit);
  }
  const y = q.y ?? u.year, m = q.m ?? (q.d ? u.month : undefined);
  if (y === undefined || !y) return null;
  const n = bc ? 1 - y : y;
  if (n > 2027) return null;
  if (m === undefined) {
    // (a small number with nothing to say it is a year is how many of something)
    if (q.d || q.form === 'year' && !bc && y < 100 && !(u.from !== undefined && u.from < 100)) return null;
    return [n, n + 1];
  }
  if (!q.d) return [W.at(n, m), m === 11 ? n + 1 : W.at(n, m + 1)];
  if (q.d > W.monthDays(n, m)) return null;
  const from = W.at(n, m, q.d);
  return [from, from + 1 / (W.leap(n) ? 366 : 365)];
}

/** words that may stand before a date and change nothing of it, or only make it less sure */
const LEAD_IN = /^(?:[\s("'\u201c*\u2022\u00b7]+|(?:c\.|ca\.|circa\b|about\b|around\b|approximately\b|approx\.|roughly\b|possibly\b|probably\b|perhaps\b|in\b|on\b|by\b|the\b|~|(?:early|mid|late|spring|summer|autumn|fall|winter)\b(?![ -](?:to|\d{1,2}(?:st|nd|rd|th)|\d+0s)))[\s,]*)+/i;
const MARK = /^\s*[)"'\u201d?]?\s*(?:\([^()]{0,40}\)\s*)?(?:[:\u2013\u2014\u2212|;]|-(?=\s)|[,.](?=\s)|$)/;

/** how long those are at the front of a line @param {string} s */
const lead = s => LEAD_IN.exec(s)?.[0].length ?? 0;

/** the year that two last figures stand for, after or before a first one; 0 if for none
 * @param {number | undefined} y @param {number} n @param {boolean} bc */
function shorter(y, n, bc) {
  if (!y || y < 100) return 0;
  const full = y - y % 100 + n;
  return (bc ? full < y : full > y) ? full : 0;
}

/** The date, or the two that bound it, at the front of a line. null where there is none, where it cannot be
 * completed, and where it falls outside what it stands under
 * @param {string} s @param {Under} [u] @returns {Front | null} */
export function dateAt(s, u = {}) {
  let i = lead(s);
  if (/^(before|after|until|till|between|pre-|post-)/i.test(s.slice(i))) return null;
  let a = one(s.slice(i));
  if (!a) return null;
  // (under a month, a line may begin with its day alone)
  if (a.form === 'year' && /** @type {number} */ (a.y) < 32 && u.month !== undefined &&
    u.year !== undefined && !u.bc) a = { form: 'day', len: a.len, d: a.y };
  i += a.len;
  /** @type {One | null} */ let b = null;
  let present = false;
  const sep = /^\s*(?:\u2013|\u2014|\u2212|-|to\b|until\b)\s*/.exec(s.slice(i));
  if (sep) {
    let j = i + sep[0].length;
    j += lead(s.slice(j));
    const rest = s.slice(j), now = /^(present|now|today)\b/i.exec(rest),
      short = found(/^(\d{1,2})(?![\d,]|st|nd|rd|th|\s+[a-z])(?:\s*(BCE|BC)\b)?/, rest),
      tight = !/\s/.test(sep[0]);
    if (now) {
      present = true;
      i = j + now[0].length;
    } else if (short && a.d && a.m !== undefined && +short[1] > a.d && +short[1] <= 31) {
      a = { ...a, d2: +short[1] };
      i = j + short[1].length;
    } else if (short && tight && !short[2] && shorter(a.y, +short[1], a.bc ?? !!u.bc)) {
      // ("1914\u201318"; before our era the years run down, and "305\u201330" ends in 30)
      b = { form: 'year', len: short[0].length, y: shorter(a.y, +short[1], a.bc ?? !!u.bc) };
      i = j + short[0].length;
    } else {
      const q = one(rest), bare = a.form === 'year';
      // ("1969 \u2013 July 20": the second is the day of the first)
      if (q && bare && q.y === undefined && q.m !== undefined && q.form !== 'ago') {
        a = { ...q, y: a.y };
        i = j + q.len;
      } else if (q && (q.form !== 'year' || bare || a.form === 'era')) {
        b = q;
        i = j + q.len;
      }
    }
  }
  // ("26,000 \u2013 20,000 years ago", "4\u20133 Ma"; "June \u2013 August 1914")
  if (b && b.form === 'ago' && a.form === 'year') a = { ...b, n: a.y };
  if (b && a.y === undefined && b.y !== undefined && a.m !== undefined) a = { ...a, y: b.y };
  const bc = a.bc ?? (a.form === 'era' ? false : b?.bc ?? !!u.bc);
  let w = placed(a, u, bc);
  if (!w) return null;
  const form = a.form;
  if (a.d2) {
    const z = placed({ ...a, d: a.d2 }, u, bc);
    if (!z) return null;
    w = [w[0], z[1]];
  }
  if (b) {
    const later = b.bc ?? (b.form === 'era' ? false : bc && !(a.bc && (b.y || 0) > (a.y || 0)));
    const z = placed(b.y === undefined && b.m !== undefined ? { ...b, y: a.y } : b, u, later);
    // (two that run backwards are not understood)
    if (!z || z[1] <= w[0]) return null;
    w = [w[0], Math.max(w[1], z[1])];
  }
  if (present) w = [w[0], 2027];
  if (u.from !== undefined && w[0] < u.from - 1e-7 || u.to !== undefined && w[1] > u.to + 1e-7) return null;
  if (s[i] === '?') ++i;
  const mark = MARK.exec(s.slice(i));
  // (a day or a month may stand before its words with no mark; a number may not)
  if (!mark && !((form === 'day' || form === 'month' || form === 'ago') &&
    /^\s+\p{Lu}/u.test(s.slice(i)))) return null;
  const single = !b && !present && a.form !== 'ago' && a.form !== 'span',
    y = single ? a.y ?? u.year : undefined;
  return { from: w[0], to: w[1], end: i + (mark ? mark[0].length : 0), form, bc: w[0] < 1,
    year: y, month: y === undefined ? undefined : a.m ?? (a.d ? u.month : undefined) };
}

/** What a heading, or the name of a page, says of the dates under it. null: nothing
 * @param {string} text @param {Under} [u] @returns {Under | null} */
export function heading(text, u = {}) {
  const t = text.replace(/\[edit\]/i, '').replace(/\s*\((?:continued|cont\.)\)$/i, '').trim();
  const whole = (/** @type {string} */ s) => {
    const q = dateAt(s, { bc: u.bc });
    return q && q.end >= s.replace(/[\s:.]+$/, '').length ? q : null;
  };
  const year = () => u.year === undefined ? { ...u, month: undefined }
    : { bc: u.bc, year: u.year, ...yearSpan(u.year, !!u.bc) };
  if (/^(date unknown|unknown date|undated|unknown$)/i.test(t)) return year();
  const m = found(front(`${MON}$`), t);
  if (m) {
    const q = year(), k = month_(m[1]);
    if (q.year === undefined) return { ...q, month: k };
    const n = q.bc ? 1 - q.year : q.year;
    return { ...q, month: k, from: W.at(n, k), to: k === 11 ? n + 1 : W.at(n, k + 1) };
  }
  const inside = found(/\(([^()]*\d[^()]*)\)$/, t) || found(/^([^:]*\d[^:]*):/, t);
  const q = whole(t) || (inside ? whole(inside[1]) : null);
  if (q) {
    // ("The 1800s" over a part of a long timeline may be the hundred years)
    const wide = /^(?:the )?\d+00s$/i.test(t) ? q.from + 100 : q.to;
    return { from: q.from, to: wide, bc: q.from < 1 && wide <= 1.01, year: q.year, month: q.month };
  }
  if (!/\d/.test(t) && /\b(BCE?|before christ|before common era)\b/i.test(t)) return { bc: true };
  if (/^(AD|CE|common era|anno domini)$/i.test(t)) return { bc: false };
  return null;
}
/** @param {number} y @param {boolean} bc */
const yearSpan = (y, bc) => ({ from: bc ? 1 - y : y, to: bc ? 2 - y : y + 1 });

/** a time of day beside a date: "at 20:17 UTC on 20 July 1969". Gives the minute, or null @param {string} s
 * @returns {number | null} */
export function clockIn(s) {
  const m = found(/\b(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*(a\.?m\.?|p\.?m\.?))?/i, s);
  if (!m || +m[2] > 59) return null;
  let h = +m[1];
  if (m[3]) {
    if (h < 1 || h > 12) return null;
    h = h % 12 + (/^p/i.test(m[3]) ? 12 : 0);
  }
  return h > 23 ? null : h * 60 + +m[2];
}
