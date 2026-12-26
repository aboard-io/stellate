// WHAT A PERSON TYPES ON A CONTROL, READ AS THE CONTROL SHOWS IT. A control says its value in words of its own: a level as
// decibels, a place along a filter as hertz, a pan as "25 left". What is typed is looked up among those words, so -12 dB is
// wherever the control says -12 dB, and nobody has to know the number that the song keeps. It knows
//   units         6k, 6 kHz, 250 ms, 1.5 m, 2 min. A bare number has the unit that is showing, or another that the control uses
//   signs         a minus, or the control's own word: 25 left, L25, Down 4
//   notes         D#3 and Eb3 are one key
//   fractions     1/8, 8/5
//   digits        of any script
// It draws nothing and knows no page. read(o, text, shown) gives the value, or NaN. Defines window.S88Typed.
(function (root) {
'use strict';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** the zeros of the scripts that have digits of their own; the other nine follow each */
const ZEROS = [0x660, 0x6F0, 0x966, 0x9E6, 0xA66, 0xAE6, 0xB66, 0xBE6, 0xC66, 0xCE6, 0xD66, 0xE50, 0xED0, 0xF20, 0x1040, 0x17E0, 0xFF10];
/** one way to write it: plain digits, a plain minus, small letters, single spaces */
function plain(text) {
  const digit = c => { const at = c.codePointAt(0), zero = ZEROS.find(z => at >= z && at < z + 10); return zero == null ? c : String(at - zero); };
  return Array.from(String(text), digit).join('')
    .replace(/[\u200e\u200f\u061c\u2066-\u2069]/g, '').replace(/\u066c/g, '').replace(/\u066b/g, '.')
    .replace(/[\u2212\u2013]/g, '-').replace(/\u266f/g, '#').replace(/\u266d/g, 'b')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

/** what a unit measures, and how much of it one is */
const UNITS = {
  hz: ['hz', 1], khz: ['hz', 1000],
  s: ['s', 1], sec: ['s', 1], ms: ['s', 0.001], '\u00b5s': ['s', 1e-6], '\u03bcs': ['s', 1e-6], us: ['s', 1e-6], min: ['s', 60],
  m: ['m', 1], cm: ['m', 0.01], mm: ['m', 0.001], km: ['m', 1000],
  db: ['db', 1],
};
const SEMITONE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** a key by its name, as a number: c4 is 60. null: it is no key */
function noteOf(text) {
  const m = /^([a-g])(#|s|b)?(-?\d)$/.exec(text.replace(/ /g, ''));
  return m && 12 * (+m[3] + 1) + SEMITONE[m[1]] + (m[2] === 'b' ? -1 : m[2] ? 1 : 0);
}
/** the number in some words, its unit, and the words that are left. n: null when there is none */
function measure(text) {
  const said = plain(text), m = /(-|\+)? ?(\d+(?:[.,]\d+)?|[.,]\d+)(?: ?\/ ?(\d+))? ?(k(?![a-z])|[a-z\u00b5\u03bc]+)?/.exec(said);
  if (!m) return { said, n: null, words: said.split(' ').filter(Boolean) };
  const number = Number(m[2].replace(',', '.')) / (m[3] ? Number(m[3]) || 1 : 1), kilo = m[4] === 'k', unit = kilo ? null : UNITS[m[4]];
  const rest = said.slice(0, m.index) + ' ' + (unit || kilo ? '' : m[4] || '') + ' ' + said.slice(m.index + m[0].length);
  return { said, n: (m[1] === '-' ? -number : number) * (kilo ? 1000 : 1), unit: unit ? m[4] : '', kind: unit ? unit[0] : kilo ? 'k' : '', scale: unit ? unit[1] : 1, words: rest.split(/[^\p{L}#]+/u).filter(Boolean) };
}
/** every word that was typed begins a word that is shown: l for left */
const holds = (shown, typed) => typed.every(w => shown.some(s => s.startsWith(w)));
/** the middle one of those that say the same, in the first unbroken run of them */
function middle(list) {
  let n = 1; while (n < list.length && list[n].i === list[n - 1].i + 1) ++n;
  return list[(n - 1) >> 1];
}

/** the values a control can stand at, and what it says at each. A long one is looked at in steps, and closely only where it matters */
function places(o) {
  const lo = o.min ?? 0, hi = o.max ?? 100, step = o.step || (hi - lo > 20 ? 1 : (hi - lo) / 100);
  const most = o.curve ? 4000 : clamp(Math.round((hi - lo) / step), 1, 4000), known = new Map(), LOOK = 250;
  const valueAt = i => {
    if (o.curve) return clamp(o.curve.to(i / most), lo, hi);
    return clamp(Math.round((lo + (hi - lo) * i / most) / step) * step, lo, hi);
  };
  const at = i => {
    if (!known.has(i)) { const v = valueAt(i), short = o.short ? plain(o.short(v)) : ''; known.set(i, { i, v, short, ...measure(o.format(v)) }); }
    return known.get(i);
  };
  const some = (from, to) => { const by = Math.max(1, Math.ceil((to - from) / LOOK)), l = []; for (let i = from; i < to; i += by) l.push(at(i)); l.push(at(to)); return { l, by }; };
  /** the best one: what is found among the coarse steps is looked for again between their neighbours */
  const best = (fits, off) => {
    let from = 0, to = most;
    for (;;) {
      const { l, by } = some(from, to), good = l.filter(fits); if (!good.length) return null;
      const least = Math.min(...good.map(off)), found = middle(good.filter(q => off(q) <= least + 1e-9));
      if (by === 1) return found;
      from = Math.max(0, found.i - by); to = Math.min(most, found.i + by);
    }
  };
  return { all: some(0, most).l, best, lo, hi };
}

/** the value that a control should go to for what was typed. o: the control's own min, max, step, curve, format, short.
 *  shown: what it says now */
function read(o, text, shown = '') {
  const typed = measure(text); if (!typed.said) return NaN;
  if (!o.format) return typed.n == null ? NaN : typed.n;
  const { all, best, lo, hi } = places(o);
  // its own words, letter for letter: Silent, 1/8, C, -12.0 dB
  const word = q => q.said === typed.said || !!q.short && q.short === typed.said, own = all.some(word) ? best(word, () => 0) : null;
  if (own) return own.v;
  // the name of a key
  const key = noteOf(typed.said);
  if (key != null && all.some(q => noteOf(q.said) != null)) return best(q => noteOf(q.said) != null, q => Math.abs(noteOf(q.said) - key)).v;
  // the beginning of one of its words
  if (typed.n == null) return all.some(q => q.n == null && holds(q.words, typed.words)) ? best(q => q.n == null && holds(q.words, typed.words), () => 0).v : NaN;

  const told = all.filter(q => q.n != null), names = !told.length || told.every(q => noteOf(q.said) != null);
  if (names) return typed.words.length ? NaN : typed.n; // (a list of names has no number to look for but its own)
  // a control that says which side in words has no minus: then the side is that of the value
  const sided = lo < 0 && hi > 0 && !told.some(q => q.n < 0), side = q => sided ? Math.sign(q.v) * Math.abs(q.n) : q.n;
  const worded = typed.words.length > 0 && told.some(q => holds(q.words, typed.words)), among = q => q.n != null && (!worded || holds(q.words, typed.words));
  const seen = told.filter(among), amount = q => (worded && sided ? Math.abs(q.n) : side(q)) * q.scale;

  // its unit: the one that was typed; or the one that is showing, or another that the control uses, if the number is anywhere it goes
  const kinds = new Set(seen.map(q => q.kind)), now = measure(shown);
  let kind = typed.kind, want = typed.n * typed.scale;
  if (kind === 'k') kind = kinds.has('hz') ? 'hz' : [...kinds][0];
  else if (!kind) {
    const units = [now, ...seen].filter(q => q.n != null && kinds.has(q.kind)), tried = new Set(), fit = q => {
      const l = seen.filter(p => p.kind === q.kind).map(amount), x = typed.n * q.scale;
      return x >= Math.min(...l) - 1e-9 && x <= Math.max(...l) + 1e-9;
    };
    // (after those, the unit alone: 250 beside 8 kHz is 250 Hz)
    const list = units.filter(q => !tried.has(q.unit) && tried.add(q.unit)).concat(units.length && units[0].kind ? [{ ...units[0], scale: 1 }] : []);
    const unit = list.find(fit) || list[0]; kind = unit.kind; want = typed.n * unit.scale;
  }
  if (!kinds.has(kind)) return NaN; // (seconds, on a control that has none)
  if (worded && sided) want = Math.abs(want);

  const alike = seen.filter(q => q.kind === kind), far = alike.reduce((a, q) => Math.abs(q.v) > Math.abs(a.v) ? q : a);
  // what it shows is its value, or its value times something: then what is typed may lie between two that it shows
  const times = amount(far) ? far.v / amount(far) : 0;
  if (times > 0 && !worded && alike.every(q => Math.abs(amount(q) * times - q.v) <= (hi - lo) / 100)) return clamp(want * times, lo, hi);
  return best(q => among(q) && q.kind === kind, q => Math.abs(amount(q) - want)).v;
}

const api = { read, measure, plain };
if (typeof module === 'object' && module.exports) module.exports = api;
root.S88Typed = api;
})(typeof window === 'object' ? window : globalThis);
