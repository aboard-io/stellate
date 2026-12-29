// @ts-check
// TIME AS ONE NUMBER, AND AS WORDS (docs/ZUI-SPACES.md). A moment is a year with a fraction, 0 being 1 BC,
// so that one number goes from the
// first second of the universe to a minute of this one: near our own time a double tells microseconds
// apart, and at 13.8 billion years ago
// it tells minutes. Dates are read in the calendar that is written now; an old one is put where its own day
// and month say. No page in it. MIT
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
  'October', 'November', 'December'];
const LONG = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], DAY_MIN = 1440;
const leap = (/** @type {number} */ y) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0),
  daysIn = (/** @type {number} */ y) => leap(y) ? 366 : 365;
const monthDays = (/** @type {number} */ y, /** @type {number} */ m) =>
  /** @type {number} */ (LONG[m]) + (m === 1 && leap(y) ? 1 : 0);

/** A date as one number. month: 0 to 11, day from 1, minute from midnight
 * @param {number} y @param {number} [m] @param {number} [d] @param {number} [min] */
function at(y, m = 0, d = 1, min = 0) {
  let n = d - 1;
  for (let i = 0; i < m; ++i) n += monthDays(y, i);
  return y + (n + min / DAY_MIN) / daysIn(y);
}
/** and back. What is left over a minute is dropped, and one that is a hair short of the next is the next
 * @param {number} t */
function of(t) {
  let y = Math.floor(t), min = Math.round((t - y) * daysIn(y) * DAY_MIN * 60) / 60;
  if (min >= daysIn(y) * DAY_MIN) {
    ++y;
    min = 0;
  }
  let d = Math.floor(min / DAY_MIN), m = 0;
  min = Math.floor(min - d * DAY_MIN);
  while (m < 11 && d >= monthDays(y, m)) d -= monthDays(y, m++);
  return { y, m, d: d + 1, min };
}

// ---- the steps that time is cut into, each made of whole ones of the next. A number is years; 'm', 'd',
// 'h' and minutes are what a year is made of
/** @typedef {{ id: string, years: number, bin: boolean, edges?: number[] }} Unit years: how long one is, about. bin: things
 * are gathered by it (twos do not go into fives). edges: where each begins, when they are not of one length */
/** @type {Unit[]} */ const UNITS = [];
for (let p = 10; p >= 0;
  --p) for (const k of [5, 2, 1]) if (k * 10 ** p <= 5e9) UNITS.push(
  { id: String(k * 10 ** p), years: k * 10 ** p, bin: k !== 2 });
for (const [id, n] of /** @type {Array<[string, number]>} */ (
  [['q', 4], ['m', 12], ['w', 73], ['d', 365]])) UNITS.push({ id, years: 1 / n, bin: true });
for (const n of [360, 180, 60, 30, 10, 5, 1]) UNITS.push({ id: n + 'min', years: n / 525600, bin: true });

// ---- and the steps for a view of so much time that no one length fits it: by how long ago. A billion years, a hundred million, and so
// on down to what is written, each a tenth of the one before; 'ago3' has two more in each. They end where anything ends
const BEGIN = -15e9, END = 3000;
/** @param {number[]} parts @param {number[]} late */
const back = (parts, late) => {
  const out = [BEGIN];
  for (let p = 10; p >= 3; --p) for (const k of parts) if (k * 10 ** p <= 10e9 && k * 10 ** p >= 1e4) out.push(1 - k * 10 ** p);
  return [...out.filter((x, i) => i < 1 || x > BEGIN), ...late, END];
};
/** @type {Unit[]} */ const UNEVEN = [
  { id: 'ago', years: 1e10, bin: true, edges: back([1], [1, 1500]).filter(x => x !== 1 - 1e10) },
  { id: 'ago3', years: 1e10, bin: true, edges: back([5, 2, 1], [-4999, -1999, -999, 1, 1000, 1500, 1800, 1900, 2000]) },
];
/** @param {string} id @returns {Unit | undefined} */
const unit = id => UNITS.find(u => u.id === id) || UNEVEN.find(u => u.id === id);

/** The start of the step that a moment is in. There was no year 0: a century before our era is 500 to 401
 * BC, and the first of it is the years 1 to 99
 * @param {number} t @param {Unit} u */
function floor(t, u) {
  if (u.edges) {
    let i = u.edges.length - 1;
    const edge = (/** @type {number[]} */ l) => /** @type {number} */ (l[i]);
    while (i > 0 && edge(u.edges) > t) --i;
    return edge(u.edges);
  }
  if (u.years >= 1) return t < 1 ? Math.floor((t - 1) / u.years) * u.years + 1
    : Math.max(1, Math.floor(t / u.years) * u.years);
  const q = of(t);
  if (u.id === 'q') return at(q.y, Math.floor(q.m / 3) * 3);
  if (u.id === 'm') return at(q.y, q.m);
  if (u.id === 'w') return at(q.y, q.m, Math.min(26, Math.floor((q.d - 1) / 5) * 5 + 1));
  if (u.id === 'd') return at(q.y, q.m, q.d);
  const n = parseInt(u.id, 10);
  return at(q.y, q.m, q.d, Math.floor(q.min / n) * n);
}
/** The start of the next step after one's start @param {number} t @param {Unit} u */
function next(t, u) {
  if (u.edges) return u.edges.find(x => x > t) ?? Infinity;
  if (u.years >= 1) return t < 1 ? t + u.years : Math.round(Math.floor(t / u.years) + 1) * u.years;
  const q = of(t);
  if (u.id === 'q') return q.m >= 9 ? q.y + 1 : at(q.y, q.m + 3);
  if (u.id === 'm') return q.m === 11 ? q.y + 1 : at(q.y, q.m + 1);
  if (u.id === 'w') return q.d >= 26 ? (q.m === 11 ? q.y + 1 : at(q.y, q.m + 1)) : at(q.y, q.m, q.d + 5);
  const n = u.id === 'd' ? DAY_MIN : parseInt(u.id, 10), min = q.min + n;
  if (min < DAY_MIN) return at(q.y, q.m, q.d, min);
  return q.d < monthDays(q.y, q.m) ? at(q.y, q.m, q.d + 1) : q.m === 11 ? q.y + 1 : at(q.y, q.m + 1);
}

// ---- in words
const commas = (/** @type {number} */ n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
/** a year, as it is said: 1789, 44 BC, 12,000 BC, 66 million years ago. fine: how small a difference has to
 * be seen, in years
 * @param {number} y @param {number} [fine] */
function year(y, fine = 1) {
  const back = -y;
  if (back >= 1e6 || back >= 1e5 && fine >= 1e4) {
    const big = back >= 1e9 - 1e3, n = back / (big ? 1e9 : 1e6), step = fine / (big ? 1e9 : 1e6),
      places = Math.min(6, Math.max(0, Math.ceil(-Math.log10(step) - 1e-9)));
    return String(Number(n.toFixed(places))) + (big ? ' billion' : ' million') + ' years ago';
  }
  const q = Math.floor(y);
  // (so far back no single year is known, and none is told where the whole is of hundreds)
  if (back > 5000 && fine >= 10) {
    const step = 10 ** Math.floor(Math.log10(fine));
    return commas(Math.round((1 - q) / step) * step) + ' BC';
  }
  return q > 999 ? String(q) : q > 0 ? 'AD ' + q : commas(1 - q) + ' BC';
}
const two = (/** @type {number} */ n) => String(n).padStart(2, '0'),
  clock = (/** @type {number} */ min) => two(Math.floor(min / 60)) + ':' + two(min % 60);
/** The label of a step on the axis. Whole: with all that holds it, for a heading or a screen reader;
 * otherwise only what is new at it
 * @param {number} t its start @param {Unit} u @param {boolean} [whole] */
function label(t, u, whole = false) {
  if (u.edges) return t <= -13.8e9 ? year(-13.8e9, 1e8) : year(t, Math.abs(t) / 10);
  if (u.years >= 1) return year(t, u.years);
  const q = of(t), y = year(q.y), day = `${q.d} ${MONTHS[q.m]}`;
  if (u.id === 'q' || u.id === 'm') return whole ? `${MONTHS[q.m]} ${y}` : q.m === 0 ? y : /** @type {string} */ (MONTHS[q.m]);
  if (u.id === 'w' || u.id === 'd') return whole ? `${day} ${y}` : q.d === 1
    ? (q.m === 0 ? `${day} ${y}` : day) : String(q.d) + ' ' + /** @type {string} */ (MONTHS[q.m]).slice(0, 3);
  return whole ? `${clock(q.min)}, ${day} ${y}` : q.min === 0 ? day : clock(q.min);
}
/** A date as it was given: `to` says how much of it is known, so that a year is not shown as the first of
 * January
 * @param {number} from @param {number} to */
function said(from, to) {
  const long = to - from, q = of(from);
  if (long <= 1.5 / 525600) return `${clock(q.min)}, ${q.d} ${MONTHS[q.m]} ${year(q.y)}`;
  if (long <= 1.5 / 365) return `${q.d} ${MONTHS[q.m]} ${year(q.y)}`;
  if (long <= 1.2 / 12) return `${MONTHS[q.m]} ${year(q.y)}`;
  if (long <= 1.01) return year(q.y);
  if (from < -1e5 && long < -from / 2) return year((from + to) / 2, long);
  return span(from, to);
}
/** From one moment to another, in as few words as tell them apart: "1789 to 1799", "June to August 1944"
 * @param {number} from @param {number} to not itself in it */
function span(from, to) {
  const long = to - from, a = of(from), b = of(to - Math.min(long / 2, 1 / 525600));
  if (long > 1.01) {
    const last = Number.isInteger(to) && long < 1e5 ? to - 1 : to, x = year(from, long / 20),
      z = to >= 2000 && long > 1e4 ? 'now' : to === 1 ? '1 BC' : year(last, long / 20);
    if (x === z) return x;
    const tail = / (BC|(million|billion) years ago)$/.exec(z), both = x.startsWith('AD ') &&
      z.startsWith('AD ');
    return (tail && x.endsWith(tail[0]) ? x.slice(0, -tail[0].length) : x) + ' to ' + (both ? z.slice(3)
      : z);
  }
  if (a.y !== b.y || long > 0.99) return a.y === b.y ? year(a.y)
    : `${MONTHS[a.m]} ${year(a.y)} to ${MONTHS[b.m]} ${year(b.y)}`;
  if (a.m !== b.m) return `${MONTHS[a.m]} to ${MONTHS[b.m]} ${year(a.y)}`;
  if (a.d !== b.d) return long > 27.5 / 366 ? `${MONTHS[a.m]} ${year(a.y)}`
    : `${a.d} to ${b.d} ${MONTHS[a.m]} ${year(a.y)}`;
  return long > 0.9 / 366 ? `${a.d} ${MONTHS[a.m]} ${year(a.y)}`
    : `${clock(a.min)} to ${clock(b.min + 1)}, ${a.d} ${MONTHS[a.m]} ${year(a.y)}`;
}

export { MONTHS, UNITS, UNEVEN, unit, at, of, floor, next, year, label, said, span, leap, monthDays };
