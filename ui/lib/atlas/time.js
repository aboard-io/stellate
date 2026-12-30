// @ts-check
// A MAP WHOSE AXIS IS TIME (docs/ZUI-SPACES.md): what is seen, by which steps, and where each event is on
// it. It draws nothing and knows no page.
// Time runs down and it alone is zoomed. Across are the subjects, as in a printed table of history: Earth and
// life when there was nothing else, and then arts, states and the rest, each from when it begins to be one. A
// window too narrow for them has them under one another in each box. How long a year is goes by how long ago it was, on one
// scale for everything: a decade is as good as even on it, and over all of time every power of ten has as much room as the
// next. So a moment has one place for good, and all of time is not a line of blank with a history at its end. Events are named one by one where there is room, and where there is not they are gathered
// by the calendar: "312 events, 1789 to
// 1799", with the names of some. What is known only to its year is never put on a day: it is told beside
// the days, as "some time in 1789". Zooming in goes to what there is, and not to the blank beside it. MIT
import * as W from './when.js';

/** @typedef {{ id: string, from: number, to: number, about: string, text: string, title: string, weight:
 * number }} Moment */
/** @typedef {{ from: number, to: number, n: number, counts: number[], mid: number, some: Moment[], rest: number, since?: number }} Step */
/** @typedef {{ from: number, to: number }} Span */
/** @typedef {import('./when.js').Unit} Unit */
/** @typedef {import('../command-graph/index.js').Schema} Schema */
/** what is asked for, with the numbers of where. steps: what is in each step from one moment to another. near: the first event after a moment, or before it. event: one, by its id
 * @typedef {{ (what: 'steps', q: Record<string, string | number>): Promise<{ steps: Step[] } | null>, (what: 'near' | 'event', q: Record<string, string | number>): Promise<Moment | null> }} Ask */
/** @typedef {{ id: string, name: string, color: string, since: number, n: number }} Subject */
/** An event where it is put, and in how many lines @typedef {{ m: Moment, x: number, y: number, w: number, h: number, lines: number, date: string }} Row */
/** @typedef {{ id: string, x: number, y: number, w: number }} Label */
/** @typedef {{ x: number, y: number, w: number, n: number }} More */
/** @typedef {{ key: string, step: Step, y: number, h: number, top: number, head: string, rows: Row[], labels: Label[],
 * mores: More[] }} Box */
/** the headings of the columns, from a height in the window on @typedef {{ y: number, columns: Array<{ id: string, x: number, w: number }> }} Strip */

const HEAD = 28, LINE = 17, GAP = 6, PAD = 6, COLUMN = 140, STRIP = 32, LABEL = 22, LEAST = HEAD + 5 * LINE + 2 * PAD;
// (there is room before the first event, so that the heading held at the top does not cover it)
const FIRST = -14.8e9, SHORTEST = 2 / 525600, TILE = 64, KEPT = 240;
/** the places to go to at once. The last moment is given by the page: it is now */
const AGES = /** @type {Array<{ id: string, name: string, from: number, to: number, ago?: number }>} */ ([
  { id: 'all', name: 'All time', from: FIRST, to: 0 },
    { id: 'life', name: 'Animals and plants', from: -6e8, to: 0 },
    { id: 'people', name: 'People', from: -3e6, to: 0 },
  { id: 'writing', name: 'Since writing', from: -2999, to: 0 },
    { id: 'modern', name: 'Since 1500', from: 1500, to: 0 },
    { id: 'century', name: 'The last 100 years', from: 0, to: 0, ago: 100 },
    { id: 'now', name: 'Now', from: 0, to: 0, ago: 1 },
]);
const clamp = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b) =>
  Math.max(a, Math.min(b, x));
/** what is read of a list that has it @template T @param {readonly T[]} l @param {number} i */
const nth = (l, i) => /** @type {T} */ (l[i]);

// ---- THE SCALE: s = -log(1 + (end of this year - t) / LONG), and even after that. Only the way between two moments is ever
// reckoned, and never the place of one, so that two minutes are told apart as well as two eras
const LONG = 300;
/** @param {number} now @returns {{ apart: (a: number, b: number) => number, away: (t: number, d: number) => number, per: (t: number) => number }} */
function scaleOf(now) {
  const T = Math.floor(now) + 1;
  /** how many years one of it is at a moment @param {number} t */
  const per = t => LONG + Math.max(0, T - t);
  /** the way from one moment to another, less than 0 when it is back @param {number} a @param {number} b @returns {number} */
  const apart = (a, b) => a > b ? -apart(b, a) : a >= T ? (b - a) / LONG
    : b > T ? apart(a, T) + (b - T) / LONG : per(a) > 2 * per(b) ? Math.log(per(a) / per(b)) : -Math.log1p(-(b - a) / per(a));
  /** the moment that is so far from another @param {number} t @param {number} d @returns {number} */
  const away = (t, d) => {
    if (t > T) return t + d * LONG >= T ? t + d * LONG : away(T, d + (t - T) / LONG);
    if (d <= 0) return t - per(t) * Math.expm1(-d);
    const left = apart(t, T);
    return d > left ? T + (d - left) * LONG : t - per(t) * Math.expm1(-d);
  };
  return { apart, away, per };
}

/** the step to gather by: the smallest that is still tall enough to hold a heading and a name @param
 * {number} scale pixels a year, in the middle of the window @param {number} [type] */
function unitFor(scale, type = 1) {
  const good = W.UNITS.filter(u => u.bin);
  let best = nth(good, 0);
  for (const u of good) if (u.years * scale >= LEAST * type) best = u;
  return best;
}
/** the step of the axis' own labels: twos as well, as there are no events to share out @param {number}
 * scale @param {number} least pixels between two */
function tickFor(scale, least) {
  let best = nth(W.UNITS, 0);
  for (const u of W.UNITS) if (u.years * scale >= least) best = u;
  return best;
}

/** a view of so much time that no steps of one length fit it: its last year is more than three times as long on it as its first */
const WIDE = 1.15;

/** The labels of the axis: where, and what. The first is held at the top, and says all of its date
 * @param {Span} v @param {number} h @param {number} [type] @param {number} [now] @returns {Array<{ y: number, text: string, held:
 * boolean, t: number }>} */
function ticks(v, h, type = 1, now = 2027) {
  const { apart, away, per } = scaleOf(now), k = h / apart(v.from, v.to), out = /** @type {ReturnType<typeof ticks>} */ ([]);
  if (k * WIDE < h) {
    // (reckoned from the first of them on, wherever the window is, so that moving does not change which are told)
    // (a label of so long ago is two or three lines)
    const u = /** @type {Unit} */ (W.unit(k * Math.LN2 < 54 * type ? 'ago' : 'ago3'));
    /** @type {number | null} */ let last = null;
    for (const e of u.edges || []) {
      const t = Math.max(e, -13.8e9);
      if (t > now || last != null && apart(last, t) * k < (t < -1e5 ? 38 : 24) * type) continue;
      last = t;
      const y = apart(v.from, t) * k, text = W.label(t, u, true);
      if (y < 0) out[0] = { y: 0, text, held: true, t };
      else if (y <= h) out.push({ y, text, held: false, t });
    }
    const [a, b] = out;
    if (a && b && a.held && b.y < 24 * type) out.shift();
    return out;
  }
  const u = tickFor(k / per(away(v.from, h / k / 2)), 58 * type);
  let t = W.floor(v.from, u);
  for (let n = 0; n < 80 && t <= v.to; ++n) {
    const y = apart(v.from, t) * k, next = W.next(t, u), after = apart(v.from, next) * k;
    // (what is above the window is told at its top, until the next label comes there)
    if (t < FIRST) { /* nothing was */ }
    else if (y < 0 && after > 24 * type) out.push({ y: 0, text: W.label(t, u, true), held: true, t });
    else if (y >= 0) out.push({ y, text: out.length ? W.label(t, u) : W.label(t, u, true), held: false, t });
    if (!(next > t)) break;
    t = next;
  }
  return out;
}

/** Which subjects stand side by side, and which must share a column because the window is narrow @param {Subject[]} all
 * @param {number} width @param {number} [type] @returns {Array<{ x: number, w: number, ids: string[] }>} */
function columns(all, width, type = 1) {
  const n = Math.min(all.length, Math.max(1, Math.floor(width / (COLUMN * type)))), w = width / Math.max(1, n);
  return Array.from({ length: n }, (/** @type {undefined} */ _, i) => ({ x: i * w, w,
    ids: all.slice(Math.round(i * all.length / n), Math.round((i + 1) * all.length / n)).map(s => s.id) }));
}

/** How many lines a text takes, broken at its spaces @param {string} text @param {number} w @param {(t: string) => number} measure */
function linesOf(text, w, measure) {
  const space = measure(' ');
  let n = 1, x = 0;
  for (const word of text.split(' ')) {
    const wide = measure(word);
    if (x && x + space + wide > w) {
      ++n;
      x = 0;
    }
    x += (x ? space : 0) + wide;
    while (x > w && w > 0) {
      ++n;
      x -= w;
    }
  }
  return n;
}

/** What is in one column of a step's box. Where there is room each event is beside its own moment. Where there is not, the ones
 * most is written about, and how many more there are. What is known only to a day, or a year, was all through that time: it
 * stays in sight as long as the day does.
 * @param {{ step: Step, groups: Array<{ id: string, n: number, l: Moment[] }>, x: number, w: number, top: number, h: number,
 *   seen: number, type: number, labels: boolean, measure: (t: string) => number, chosen: string, place?: (t: number) => number }} q
 * place: how far down in the box a moment is
 * seen: how far down in the box what is in sight begins. top: how far its headings reach
 * @returns {{ rows: Row[], labels: Label[], mores: More[] }} */
function cell(q) {
  // (what is held over the box takes its room: what is in it is set below that, and no line is cut through)
  const { step: s, type: u, w } = q, line = LINE * u, begin = Math.min(Math.max(q.top, q.seen), Math.max(q.top, q.h - 2 * LINE * u)), room = q.h - begin - PAD * u,
    place = q.place || (t => (t - s.from) * q.h / (s.to - s.from));
  const groups = q.groups.filter(g => g.n), total = groups.reduce((a, g) => a + g.n, 0);
  /** @type {{ rows: Row[], labels: Label[], mores: More[] }} */ const out = { rows: [], labels: [], mores: [] };
  if (!groups.length) return out;
  const row = (/** @type {Moment} */ m, /** @type {number} */ most) => {
    const date = dated(m, s), n = Math.min(most, linesOf((date ? date + '  ' : '') + m.text, w - 20 * u, q.measure));
    return { m, x: q.x, y: 0, w, h: n * line + GAP * u, lines: n, date };
  };
  const label = q.labels ? LABEL * u : 0;
  const named = groups.reduce((a, g) => a + g.l.length, 0),
    // (when there is no room for a line of each, how many lines each would take is not asked)
    least = groups.length * label + named * (line + GAP * u), whole = least > q.h - q.top ? [] : groups.map(g => g.l.map(m => row(m, 8))),
    tall = whole.length ? whole.reduce((a, l) => a + label + l.reduce((b, r) => b + r.h, 0), 0) : least;
  if (tall + (named < total ? line : 0) <= q.h - q.top - PAD * u) {
    let y = q.top, left = tall;
    groups.forEach((g, i) => {
      if (label) {
        out.labels.push({ id: g.id, x: q.x, y, w });
        y += label;
        left -= label;
      }
      for (const r of nth(whole, i)) {
        if (!label) {
          const from = place(r.m.from), to = place(r.m.to);
          y = clamp(Math.max(from, Math.min(q.seen, to - r.h)), y, Math.max(y, q.h - left - PAD * u));
        }
        if (y >= Math.min(q.seen, q.top + tall) - 1) out.rows.push({ ...r, y });
        y += r.h;
        left -= r.h;
      }
    });
    if (named < total) out.mores.push({ x: q.x, y, w, n: total - named });
    // (when all of it would be under what is held over the box, it is set below that as if there were less room)
    if (out.rows.length || out.mores.length || room < line + GAP * u) return out;
    out.labels = [];
  }
  // (of every subject the first before the second of any)
  const queue = groups.map(g => g.l.slice().sort((a, b) => (b.id === q.chosen ? 1 : 0) - (a.id === q.chosen ? 1 : 0) || b.weight - a.weight)),
    kept = groups.map(() => /** @type {Row[]} */ ([]));
  let used = line, n = 0;
  // (and those with the most in them before the others, when there is no room for each)
  const order = groups.map((_, i) => i).sort((a, b) => nth(groups, b).n - nth(groups, a).n);
  for (let turn = 0, more = true; more; ++turn) {
    more = false;
    order.forEach(i => {
      const m = nth(queue, i)[turn], mine = nth(kept, i);
      if (!m) return;
      for (const most of [4, 2, 1]) {
        const r = row(m, most), cost = r.h + (mine.length ? 0 : label);
        // (one name says more than how many there are, so in a low box it has that line too. And it is cut short only there)
        if ((n ? used : used - line) + cost > room || most === 1 && n) continue;
        mine.push(r);
        used += cost;
        ++n;
        more = true;
        break;
      }
    });
  }
  let y = begin;
  groups.forEach((g, i) => {
    const mine = nth(kept, i);
    if (!mine.length) return;
    if (label) {
      out.labels.push({ id: g.id, x: q.x, y, w });
      y += label;
    }
    for (const r of mine.sort((a, b) => a.m.from - b.m.from || a.m.to - b.m.to)) {
      out.rows.push({ ...r, y });
      y += r.h;
    }
  });
  if (n < total && used <= room) out.mores.push({ x: q.x, y, w, n: total - n });
  return out;
}

/** The step that now is in has only begun, and can be too short to say what is in it: then it is told with
 * the one before, up to now
 * @param {Step[]} l @param {number} now @param {number} least the shortest, in years @returns {Step[]} */
function short(l, now, least) {
  const b = l[l.length - 1], a = l[l.length - 2];
  if (!b || b.to <= now) return l;
  const end = { ...b, to: now };
  if (now - b.from >= least) return [...l.slice(0, -1), end];
  // (with nothing before it, it takes of the blank what room it needs. Its heading says what it is of)
  if (!a || b.from - a.to > least) return [...l.slice(0, -1), { ...end, from: now - least, since: b.from }];
  const some = [...a.some, ...b.some], n = a.n + b.n, mid = a.n > b.n ? a.mid : b.mid;
  return [...l.slice(0, -2),
    { from: a.from, to: now, n, mid, counts: a.counts.map((x, i) => x + nth(b.counts, i)), some, rest: n - some.length }];
}

/** Steps of many lengths, of which some are too low to say what is in them: such a one is told with the next, and the last with the
 * one before. With all of the steps given, wherever the window is, they are joined in the same way as one moves
 * @param {Step[]} l @param {(a: number, b: number) => number} tall @param {number} least @returns {Step[]} */
function joined(l, tall, least) {
  /** @type {Step[]} */ const out = [];
  const one = (/** @type {Step} */ a, /** @type {Step} */ b) => {
    const some = [...a.some, ...b.some], n = a.n + b.n;
    return { from: a.from, to: b.to, n, mid: a.n > b.n ? a.mid : b.mid, counts: a.counts.map((x, i) => x + nth(b.counts, i)), some, rest: n - some.length };
  };
  for (const s of l) {
    const a = out[out.length - 1];
    if (a && tall(a.from, a.to) < least) out[out.length - 1] = one(a, s);
    else out.push(s);
  }
  const b = out[out.length - 1], a = out[out.length - 2];
  if (a && b && tall(b.from, b.to) < least) out.splice(-2, 2, one(a, b));
  return out;
}

/** The date of an event, without what the heading over it has said already @param {Moment} m @param {Step}
 * s */
function dated(m, s) {
  const said = W.said(m.from, m.to), day = s.n > 1 && s.to - s.from < 1.1 / 365;
  if (day) return said.includes(':') ? nth(said.split(','), 0) : '';
  return s.to - s.from < 1.01 && s.n > 1 ? said.replace(/ (AD )?\d+( BC)?$/, '') : said;
}

/** what is said of a step @param {Step} s */
const heading = s =>
  `${s.n.toLocaleString('en')} ${s.n === 1 ? 'event' : 'events'}, ${W.span(Math.max(s.since ?? s.from, -13.8e9), s.to)}`;
/** a span to see an event in, with what was near it: the shorter it was, the closer @param {Span} m
 * @returns {Span} */
function around(m) {
  const long = m.to - m.from, wide = long < 1e-4 ? 0.5 / 365 : long < 0.01 ? 40 / 365 : long < 0.2 ? 1
    : long * 8, mid = (m.from + m.to) / 2;
  return { from: mid - wide / 2, to: mid + wide / 2 };
}

/** @template const P @template {readonly string[]} [const R=[]] @param {P} properties @param {R} [required] */
const obj = (properties, required = /** @type {R} */ (/** @type {readonly string[]} */ ([]))) =>
  ({ type: /** @type {const} */ ('object'), properties, required, additionalProperties: false });
/** what a command came to @typedef {boolean | string | number | Promise<boolean>} Came */
/** what the commands are done to, which `create` makes
 * @typedef {{ readonly height: number, age(id: string): Span, go(to: Span): Promise<boolean>, zoom(by: number, at?: number, slowly?: boolean): Promise<boolean>, pan(px: number, slowly?: boolean): Promise<boolean>,
 *   step(back: boolean): Promise<boolean>, choose(id: string): Promise<boolean>, open(id?: string): boolean, like(id: string): string, type(n: number): number, back(): Came }} Time */
/** @template A @template I @typedef {{ id: string, doc: string, keys?: readonly string[], input: I, does(m: Time, a: A): Came }} Doable */
/** a command, whatever it takes @typedef {Doable<{ readonly [name: string]: unknown }, { readonly properties: Readonly<Record<string, Schema>>, readonly required: readonly string[] }>} Command */
/** what each takes follows from its `input` @template {readonly unknown[]} const I
 * @param {{ [K in keyof I]: Doable<import('../../../types/plugin.js').Taken<I[K]>, I[K]> }} l */
const written = l => /** @type {readonly Command[]} */ (l);
/** Everything that can be done, each once: a key, a finger, a button, a script and a model all come through
 * here */
const COMMANDS = written([
  { id: 'time.home', doc: 'Shows all of time', keys: ['0', 'Home'], input: obj({}),
    does: m => m.go(m.age('all')) },
  { id: 'time.closer', doc: 'Zooms in, at a height in the window or in its middle, towards what there is', keys: ['+', '='],
    input: obj({ at: { type: 'number' }, by: { type: 'number', minimum: 1.01, maximum: 100 } }),
    does: (m, a) => m.zoom(a.by || 2.5, a.at, true) },
  { id: 'time.farther', doc: 'Zooms out', keys: ['-', '_'],
    input: obj({ at: { type: 'number' }, by: { type: 'number', minimum: 1.01, maximum: 100 } }),
    does: (m, a) => m.zoom(1 / (a.by || 2.5), a.at, true) },
  { id: 'time.later', doc: 'Moves to what is after', keys: ['ArrowDown', 'PageDown'],
    input: obj({ by: { type: 'number', description: 'windows' } }),
    does: (m, a) => m.pan((a.by || 0.4) * m.height, true) },
  { id: 'time.earlier', doc: 'Moves to what is before', keys: ['ArrowUp', 'PageUp'],
    input: obj({ by: { type: 'number', description: 'windows' } }),
    does: (m, a) => m.pan(-(a.by || 0.4) * m.height, true) },
  { id: 'time.age', doc: 'Goes to one of the ages',
    input: obj({ age: { type: 'string', enum: AGES.map(a => a.id) } }, ['age']),
    does: (m, a) => m.go(m.age(a.age)) },
  { id: 'time.show', doc: 'Shows what is between two moments, in years: 1789.53 is in July, 0 is 1 BC',
    input: obj({ from: { type: 'number' }, to: { type: 'number' } }, ['from', 'to']),
    does: (m, a) => m.go(a) },
  { id: 'time.next', doc: 'Chooses the next event, and goes to it', keys: ['j', 'n'], input: obj({}),
    does: m => m.step(false) },
  { id: 'time.before', doc: 'Chooses the event before, and goes to it', keys: ['k', 'p'], input: obj({}),
    does: m => m.step(true) },
  { id: 'time.choose', doc: 'Chooses an event, and goes to it if it is not in sight',
    input: obj({ id: { type: 'string' } }, ['id']), does: (m, a) => m.choose(a.id) },
  { id: 'time.open', doc: 'Opens the article of the event that is chosen', keys: ['Enter'],
    input: obj({ id: { type: 'string' } }), does: (m, a) => m.open(a.id) },
  { id: 'time.like', doc: 'Shows one subject alone, or all of them again',
    input: obj({ like: { type: 'string', maxLength: 40 } }, ['like']), does: (m, a) => m.like(a.like) },
  { id: 'time.type', doc: 'Sets the size of the type, 1 being as it was drawn',
    input: obj({ size: { type: 'number', minimum: 1, maximum: 2 } }, ['size']),
    does: (m, a) => m.type(a.size) },
  { id: 'time.back', doc: 'Goes back to where you were', keys: ['Escape', 'Backspace'], input: obj({}),
    does: m => m.back() },
]);

/** @param {{ ask: Ask, now?: number,
 * height?: number, width?: number, subjects?: Subject[], measure?: (t: string) => number, changed?: () => void,
 *   say?: (words: string) => void, opened?: (id: string) => void, still?: () => boolean, clock?: () =>
 * number }} o */
function create(o) {
  const now = o.now || 2027, clock = o.clock || (() => Date.now()),
    changed = () => { if (o.changed) o.changed(); }, say = o.say || (() => {});
  /** @type {Span} */ let v = { from: FIRST, to: now };
  let height = o.height || 800, width = o.width || 1000, like = '', type = 1;
  /** @type {Subject[]} */ let subjects = o.subjects || [];
  const measure = (/** @type {string} */ t) => (o.measure ? o.measure(t) : t.length * 6.4) * type;
  /** @type {Moment | null} */ let chosen = null;
  /** @type {{ from: Span, to: Span, t0: number, ms: number, done: (r: boolean) => void } | null} */
  let way = null;
  /** @type {Span[]} */ const past = [];
  /** @type {Map<string, { steps: Step[] | null, wait: Promise<void> | null }>} */ const tiles = new Map();
  /** the last picture that was whole, which stays until the next one is @type {{ unit: Unit | null, steps: Step[]
   * }} */ let last = { unit: null, steps: [] };

  const { apart, away, per } = scaleOf(now), wide = (/** @type {Span} */ q) => apart(q.from, q.to);
  /** the last that can be seen: there is a little room after now, so that what was just now is not at the very edge
   * @param {number} d how much is seen */
  const end = d => away(now, d * 0.035), longest = apart(FIRST, now) * 1.036;
  /** the least that can be seen at once. Far back a number cannot tell two minutes apart, so it is more there
   * @param {number} t */
  const shortest = t => Math.max(SHORTEST, Math.abs(t) * 1e-11);
  /** @param {Span} q @returns {Span} */
  const good = q => {
    const d = wide(q), long = clamp(d, shortest(q.from) / per(q.from), longest), last = end(long);
    let from = long === d ? q.from : away(q.from, (d - long) / 2);
    if (apart(from, last) < long) from = away(last, -long);
    if (from < FIRST) from = FIRST;
    // (what was asked for in years is kept to the last digit)
    return { from, to: from === q.from && long === d ? q.to : away(from, long) };
  };
  /** pixels to one of the scale, and to a year in the middle of the window */
  const tall = () => height / wide(v), scale = () => tall() / per(away(v.from, wide(v) / 2));
  const age = (/** @type {string} */ id) => { const a = AGES.find(x => x.id === id) || nth(AGES, 0), from = a.ago ? now - a.ago : a.from;
    return { from, to: end(apart(from, now)) }; };

  /** the parts of the axis that are asked for at once, for a unit @param {Unit} u @returns {(Span & { key: string })[]} */
  const wanted = u => {
    if (u.edges) return [{ key: `${u.id}|all|${like}`, from: nth(u.edges, 0), to: nth(u.edges, u.edges.length - 1) }];
    const wide = TILE * u.years, out = /** @type {ReturnType<typeof wanted>} */ ([]);
    for (let k = Math.floor(v.from / wide) - (W.floor(v.from, u) < Math.floor(v.from / wide) * wide ? 1 : 0);
      k * wide < v.to; ++k) out.push({ key: `${u.id}|${k}|${like}`, from: k * wide, to: (k + 1) * wide });
    return out;
  };
  /** (a box in which subjects are under one another is a taller one) */
  const crowd = () => type * (columns(about(v.to), width, type).length < about(v.to).length ? 1.8 : 1);
  const unit = () => wide(v) < WIDE ? unitFor(scale(), crowd()) : /** @type {Unit} */ (W.unit(tall() * Math.LN2 < 84 * crowd() ? 'ago' : 'ago3'));
  /** what is seen now, by the unit that fits it, or by the last one while that is on its way */
  function see() {
    const u = unit(), want = wanted(u);
    let whole = true;
    for (const w of want) {
      const had = tiles.get(w.key);
      if (had) {
        tiles.delete(w.key);
        tiles.set(w.key, had);
        whole = whole && !!had.steps;
        continue;
      }
      whole = false;
      /** @type {{ steps: Step[] | null, wait: Promise<void> | null }} */
      const t = { steps: null, wait: null };
      tiles.set(w.key, t);
      t.wait = o.ask('steps', { unit: u.id, from: w.from, to: w.to, like })
        .then(r => { t.steps = r ? r.steps : []; }, () => { tiles.delete(w.key);
        say('The events could not be fetched'); }).then(changed);
    }
    while (tiles.size > KEPT) tiles.delete(/** @type {string} */ (tiles.keys().next().value));
    if (whole) last = { unit: u, steps: want.flatMap(w => tiles.get(w.key)?.steps || []) };
    let all = last.steps;
    if (last.unit && last.unit.edges) {
      const k = tall(), least = 84 * crowd();
      all = joined(all.map(s => s.to > now ? { ...s, to: now } : s), (a, b) => apart(a, b) * k, least);
      // (one alone takes of the blank before it what room it needs. Its heading says what it is of)
      const [s] = all;
      if (s && all.length === 1 && apart(s.from, s.to) * k < least) all = [{ ...s, from: away(s.to, -least / k), since: s.from }];
    }
    return { unit: last.unit, steps: all.filter(s => s.to > v.from && s.from < v.to), whole };
  }
  /** the subjects there are by a moment @param {number} t */
  const about = t => subjects.filter(q => like ? q.id === like : q.since < t);
  /** everything there is to draw, in pixels of the window @param {number} [left] the width of the axis */
  function picture(left = 0) {
    const q = see(), k = tall(), yOf = (/** @type {number} */ t) => apart(v.from, t) * k, across = width - left, head = (/** @type {Step} */ s) => s.n > 1 ? HEAD * type : 0;
    /** @type {Strip[]} */ const strips = [];
    const steps = short(q.steps, now, now - away(now, -LEAST * type / k)), at = (/** @type {Step} */ s) => yOf(s.from);
    // (columns of one subject each have their headings over all the boxes; where the subjects change there is a new line of headings)
    // (where a tenth of the time before is too low a box for headings of its own, all of them are at the top)
    const flat = q.unit && q.unit.edges && k * Math.LN10 < LEAST * type, [first] = steps;
    let of = flat ? about(v.to) : first && at(first) <= 0 ? about(first.to) : about(v.from);
    const strip = (/** @type {number} */ y) => {
      const l = columns(of, across, type);
      if (l.length === of.length && of.length) strips.push({ y, columns: l.map(c => ({ id: nth(c.ids, 0), x: c.x, w: c.w })) });
      return l;
    };
    let l = strip(0);
    /** @type {Box[]} */ const boxes = steps.map(s => {
      const y = at(s), h = yOf(s.to) - y, now1 = flat ? of : about(s.to), fresh = now1.length !== of.length;
      if (fresh) {
        of = now1;
        l = strip(y);
      }
      const labels = l.length < of.length, over = labels ? 0 : STRIP * type,
        top = Math.max(fresh ? over : 0, over - y, 0), 
        // (what is in the first of all is set below the headings, as nothing can be moved from under them)
        inner = (fresh || flat && s.from < FIRST ? over : 0) + head(s) + 2 * type,
        cells = l.map(c => cell({ step: s, x: c.x, w: c.w, top: inner, h, type, labels, measure, chosen: chosen ? chosen.id : '',
          seen: top + head(s) + 2 * type, place: t => yOf(t) - y,
          groups: c.ids.map(id => ({ id, n: s.counts[subjects.findIndex(b => b.id === id)] || 0, l: s.some.filter(m => m.about === id) })) }));
      return { key: String(s.from), step: s, y, h, head: s.n > 1 ? heading(s) : '',
        // (a heading is held under the headings of the columns while what it is of goes by)
        top: Math.min(top, Math.max(0, h - 4 - HEAD * type)), rows: cells.flatMap(c => c.rows), labels: cells.flatMap(c => c.labels), mores: cells.flatMap(c => c.mores) };
    });
    const [one, two] = strips;
    if (one && two && one.y === 0) one.y = Math.min(0, two.y - STRIP * type);
    const nowAt = yOf(now), marks = ticks(v, height, type, now);
    return { boxes, strips, unit: q.unit, whole: q.whole, now: nowAt <= height ? nowAt : null,
      ticks: nowAt <= height ? marks.filter(t => t.held || Math.abs(t.y - nowAt) > 20 * type) : marks,
      title: W.span(Math.max(v.from, -13.8e9), Math.min(v.to, now)) };
  }
  /** what holds what is seen, the widest first: 1700 to 1799, 1789, July 1789 */
  const holders = () =>
    ['1000', '100', '10', '1', 'm', 'd'].flatMap(id => W.UNITS.find(u => u.id === id) || [])
    .flatMap(u => {
    const from = W.floor(v.from, u), to = W.next(from, u);
    return to >= v.to && to - from > (v.to - v.from) * 1.3 ? [{ from, to, name: W.span(from, to) }] : [];
  });

  const set = (/** @type {Span} */ q) => { v = good(q); changed(); };
  /** @param {Span} to @param {boolean} [keep] it is not a place to come back to @returns {Promise<boolean>} */
  function go(to, keep = false) {
    const goal = good(to);
    if (way) way.done(false);
    way = null;
    if (!keep) {
      past.push(v);
      if (past.length > 60) past.shift();
    }
    if (o.still && o.still()) {
      set(goal);
      return Promise.resolve(true);
    }
    return new Promise(done => {
      way = { from: v, to: goal, t0: clock(), ms: keep ? 180 : 520, done };
      changed();
    });
  }
  /** one frame of a journey. The same moment stays where it is on the way, as it does under a finger
   * @returns {boolean} there is more of it */
  function tick() {
    if (!way) return false;
    const x = clamp((clock() - way.t0) / way.ms, 0, 1), e = x * x * (3 - 2 * x), a = way.from, b = way.to,
      w0 = wide(a), w1 = wide(b);
    const w = w0 * (w1 / w0) ** e, f = Math.abs(w1 / w0 - 1) < 1e-6 ? e : (w - w0) / (w1 - w0),
      from = away(a.from, apart(a.from, b.from) * f);
    v = x >= 1 ? b : { from, to: away(from, w) };
    if (x < 1) return true;
    const { done } = way;
    way = null;
    done(true);
    return false;
  }
  // ---- WHAT ONE IS ZOOMING TO. Nearly all of time is blank, and a hand on a wheel is never quite at the place that is meant. So what a
  // person zooms to is taken to be something that is there: what is pointed at, or else what is near and has much in it. With each
  // step in it comes a little nearer to the hand. Moving up and down is never touched: who wants to look at nothing can
  /** @type {{ t: number, m: Moment | null, when: number } | null} */ let meant = null;
  /** the events next to blank time, on both sides @type {{ key: string, before: Moment | null, after: Moment | null } | null} */ let beside = null;
  /** @param {number} at @param {string} id what is pointed at @param {Span} base @returns {number | null} the moment that is meant */
  function aim(at, id, base) {
    const k = height / wide(base), t = away(base.from, at / k), t0 = clock(),
      yOf = (/** @type {number} */ x) => apart(base.from, x) * k;
    // (known to the year, it was all through the year: it is where the hand is)
    const near = (/** @type {Moment} */ m) => clamp(t, m.from, Math.max(m.from, Math.min(m.to, now)));
    const q = picture(), rows = q.boxes.flatMap(b => b.step.some), kept = meant && t0 - meant.when < 450 ? meant : null;
    const on = kept && kept.m || rows.find(m => m.id === id);
    if (on && yOf(on.to) - yOf(on.from) < height / 2) {
      meant = { t: near(on), m: on, when: t0 };
      return meant.t;
    }
    /** @type {number | null} */ let best = null;
    let most = 0;
    const could = (/** @type {number} */ x, /** @type {number} */ n) => {
      const y = yOf(x);
      if (y < 0 || y > height) return;
      const good1 = Math.log2(1 + n) * Math.exp(-Math.abs(y - at) / (height * 0.2)) * (kept && Math.abs(yOf(kept.t) - y) < 12 ? 1.6 : 1);
      if (good1 > most) {
        most = good1;
        best = x;
      }
    };
    for (const m of rows) could(near(m), 1);
    for (const b of q.boxes) if (b.step.n > 1) could(b.step.mid, b.step.n);
    // (now has a line of its own, which can be pointed at)
    if (Math.abs(yOf(now) - at) < 14) could(now, 1e6);
    if (best == null) {
      const l = beside ? [beside.before, beside.after].flatMap(m => m ? [near(m)] : []) : [];
      best = l.sort((a, b) => Math.abs(apart(a, t)) - Math.abs(apart(b, t)))[0] ?? null;
    }
    meant = best == null ? null : { t: best, m: null, when: t0 };
    return best;
  }
  /** in blank time, what is on either side of it is asked for, so that one can be led there */
  function besides() {
    const q = see(), t = (v.from + v.to) / 2;
    if (!q.whole || q.steps.length || !q.unit) return Promise.resolve();
    const key = q.unit.id + like, is = beside;
    if (is && is.key === key && (!is.before || is.before.from < v.from) && (!is.after || is.after.from > v.to)) return Promise.resolve();
    /** @type {NonNullable<typeof beside>} */ const b = beside = { key, before: null, after: null }, within = q.unit.years * 1.03, ask = (/** @type {number} */ back) =>
      o.ask('near', { at: t, back, like, within }).then(m => { b[back ? 'before' : 'after'] = m && m.id ? m : null; }, () => { beside = null; });
    return Promise.all([ask(1), ask(0)]);
  }
  /** @param {number} by @param {number} [at] a height in the window @param {boolean} [slowly] @param {string} [on] the event that is pointed at */
  function zoom(by, at = height / 2, slowly = false, on = '') {
    const base = slowly && way ? way.to : v, k = height / wide(base), goal = by > 1 ? aim(at, on, base) : null;
    let t = away(base.from, at / k), y = at;
    if (goal != null) {
      const off = apart(base.from, goal) * k - at, far = goal < base.from || goal > base.to;
      t = goal;
      y = at + off * by ** (far ? -1 : -0.5);
    }
    // (how close one can come is of the place one comes to)
    const long = clamp(wide(base) / by, shortest(t) / per(t), longest), from = away(t, -long * y / height), to = { from, to: away(from, long) };
    if (slowly) return go(to, true);
    stop();
    set(to);
    return Promise.resolve(true);
  }
  const stop = () => { if (way) { const { done } = way; way = null; done(false); } };
  /** @param {number} px @param {boolean} [slowly] */
  function pan(px, slowly = false) {
    const base = slowly && way ? way.to : v, d = px * wide(base) / height, from = away(base.from, d),
      to = { from, to: away(from, wide(base)) };
    if (slowly) return go(to, true);
    stop();
    set(to);
    return Promise.resolve(true);
  }
  /** @param {Moment | null} m */
  function pick(m) {
    chosen = m;
    if (m) say(`${W.said(m.from, m.to)}. ${m.text}`);
    changed();
  }
  /** @param {string} id @param {boolean} [near] go to it even when it is in sight */
  async function choose(id, near = false) {
    const m = await o.ask('event', { id });
    if (!m) return false;
    pick(m);
    const named = picture().boxes.some(b => b.rows.some(r => r.m.id === id));
    if (near || !named || m.from < v.from || m.from > v.to) await go(around(m));
    return true;
  }
  /** @param {boolean} back */
  async function step(back) {
    const l = picture().boxes.flatMap(b => b.rows.map(r => r.m))
      .filter(m => m.from >= v.from && m.from <= v.to),
      i = chosen ? l.findIndex(m => chosen && m.id === chosen.id) : -1,
      near = i >= 0 ? l[i + (back ? -1 : 1)] : l[back ? l.length - 1 : 0];
    if (near && near !== chosen) {
      pick(near);
      return true;
    }
    const from = chosen || { from: back ? v.from : v.to, to: 0 },
      m = await o.ask('near',
      { at: back ? from.from : from.from + 1e-9 * Math.max(1, Math.abs(from.from)), back: back ? 1 : 0,
      like });
    if (!m || !m.id) {
      say(back ? 'Nothing is before this' : 'Nothing is after this');
      return false;
    }
    pick(m);
    const long = wide(v), first = away(m.from, -long / 2);
    await go({ from: first, to: away(first, long) }, true);
    return true;
  }
  const api = {
    get view() { return { ...v }; }, get height() { return height; }, get width() { return width; },
      get chosen() { return chosen; }, get liked() { return like; }, get size() { return type; },
    get moving() { return !!way; }, get canBack() { return past.length > 0; }, AGES, commands: COMMANDS,
    age, picture, holders, go, zoom, besides, unit,
    get subjects() { return subjects; }, setSubjects(/** @type {Subject[]} */ l) { subjects = l; changed(); }, pan, set, stop, tick, choose, step, pick,
    /** the time at a height in the window @param {number} y */
    at: y => away(v.from, wide(v) * y / height),
    /** and the height of a time @param {number} t */
    yOf: t => apart(v.from, t) * tall(),
    /** @param {number} w @param {number} h */
    resize(w, h) { width = Math.max(200, w); height = Math.max(100, h); changed(); },
    /** @param {string} id */ like(id) { like = like === id ? '' : id; changed(); return like; },
    /** @param {number} n */ type(n) { type = clamp(n, 1, 2); changed(); return type; },
    /** @param {string} [id] */
    open(id) { const q = id || (chosen && chosen.id); if (q && o.opened) o.opened(q); return !!q; },
    /** @returns {Came} */ back() { const q = past.pop(); return q ? go(q, true) : false; },
    /** all that is needed for what is seen has come */
    async ready() { see();
    for (;;) { const l = [...tiles.values()].flatMap(t => t.steps ? [] : [t.wait]); if (!l.length) return;
    await Promise.all(l); } },
    /** @param {string} id @param {{ readonly [name: string]: unknown }} [a] @returns {Came} */
    run(id, a = {}) {
      const c = COMMANDS.find(x => x.id === id);
      if (!c) throw Error('there is no command ' + id);
      for (const k of c.input.required) if (a[k] == null) throw Error(`${id} needs ${k}`);
      for (const [k, x] of Object.entries(a)) {
        const p = c.input.properties[k];
        if (!p || typeof x !== p.type || p.type === 'number' && !Number.isFinite(x) || p.enum &&
          !p.enum.some(q => q === x)) throw Error(`${id} does not take ${k}: ${x}`);
      }
      return c.does(api, a);
    },
  };
  return api;
}

export { create, clamp, scaleOf, unitFor, tickFor, ticks, columns, linesOf, cell, short, joined, dated, heading, around, AGES, COMMANDS,
  HEAD, LINE, STRIP, LABEL, LEAST };
