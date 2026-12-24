// @ts-check
// A MAP WHOSE AXIS IS TIME (docs/ZUI-SPACES.md): what is seen, by which steps, and where each event is on
// it. It draws nothing and knows no page.
// Time runs down, so that names have the width of the window, and it alone is zoomed. One year is as long
// as another, everywhere: a moment has one
// place for good. Events are named one by one where there is room, and where there is not they are gathered
// by the calendar: "312 events, 1789 to
// 1799", with the names of some. What is known only to its year is never put on a day: it is told beside
// the days, as "some time in 1789". MIT
(function (root) {
'use strict';
const W = typeof require === 'function' && typeof module !== 'undefined' ? require('./when.js')
  : /** @type {any} */ (root).S88AtlasWhen;

/** @typedef {{ id: string, from: number, to: number, kind: string, text: string, title: string, weight:
 * number }} Moment */
/** @typedef {{ from: number, to: number, n: number, kinds: number[], some: Moment[], rest: number }} Step */
/** @typedef {{ from: number, to: number }} Span */
/** @typedef {{ m: Moment, x: number, y: number, w: number }} Row */
/** @typedef {{ key: string, step: Step, y: number, h: number, head: string, rows: Row[], more: number }}
 * Box */

const HEAD = 28, ROW = 24, PAD = 6, COLUMN = 300, LEAST = HEAD + 2 * ROW + PAD;
// (there is room before the first event, so that the heading held at the top does not cover it)
const FIRST = -14.8e9, SHORTEST = 2 / 525600, TILE = 64, KEPT = 240;
/** the places to go to at once. The last moment is given by the page: it is now */
const AGES = /** @type {Array<{ id: string, name: string, from: number, to: number }>} */ ([
  { id: 'all', name: 'All time', from: FIRST, to: 0 },
    { id: 'life', name: 'Animals and plants', from: -6e8, to: 0 },
    { id: 'people', name: 'People', from: -3e6, to: 0 },
  { id: 'writing', name: 'Since writing', from: -2999, to: 0 },
    { id: 'modern', name: 'Since 1500', from: 1500, to: 0 },
    { id: 'century', name: 'The last 100 years', from: -100, to: 0 },
]);
const clamp = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b) =>
  Math.max(a, Math.min(b, x));

/** the step to gather by: the smallest that is still tall enough to hold a heading and a name @param
 * {number} scale pixels a year @param {number} [type] */
function unitFor(scale, type = 1) {
  const good = W.UNITS.filter((/** @type {any} */ u) => u.bin);
  let best = good[0];
  for (const u of good) if (u.years * scale >= LEAST * type) best = u;
  return best;
}
/** the step of the axis' own labels: twos as well, as there are no events to share out @param {number}
 * scale @param {number} least pixels between two */
function tickFor(scale, least) {
  let best = W.UNITS[0];
  for (const u of W.UNITS) if (u.years * scale >= least) best = u;
  return best;
}

/** The labels of the axis: where, and what. The first is held at the top, and says all of its date
 * @param {Span} v @param {number} h @param {number} [type] @returns {Array<{ y: number, text: string, held:
 * boolean, t: number }>} */
function ticks(v, h, type = 1) {
  const scale = h / (v.to - v.from), u = tickFor(scale, 58 * type), out = [];
  let t = W.floor(v.from, u);
  for (let n = 0; n < 80 && t <= v.to; ++n) {
    const y = (t - v.from) * scale, next = W.next(t, u), after = (next - v.from) * scale;
    // (what is above the window is told at its top, until the next label comes there)
    if (y < 0 && after > 24 * type) out.push({ y: 0, text: W.label(t, u, true), held: true, t });
    else if (y >= 0) out.push({ y, text: out.length ? W.label(t, u) : W.label(t, u, true), held: false, t });
    if (!(next > t)) break;
    t = next;
  }
  return out;
}

/** The names in a step's box, in time order: each at its own moment when they fit under one another,
 * otherwise in columns, and when there are
 * too many for that the ones most is written about, and how many more there are
 * @param {Step} s @param {number} h @param {number} w @param {number} [type] @param {string} [chosen]
 * @returns {{ rows: Row[], more: number }} */
function fill(s, h, w, type = 1, chosen = '') {
  const head = s.n > 1 ? HEAD * type : 0, row = ROW * type,
    room = Math.max(1, Math.floor((h - head - PAD) / row)),
    cols = Math.max(1, Math.floor(w / (COLUMN * type)));
  if (s.n === s.some.length && s.n <= room) {
    const scale = h / (s.to - s.from), last = h - PAD / 2;
    let y = head;
    return { more: 0, rows: s.some.map((m, i) => {
      y = clamp((m.from - s.from) * scale, y, last - (s.n - i) * row);
      const at = y;
      y += row;
      return { m, x: 0, y: at, w };
    }) };
  }
  const cap = room * cols, whole = s.n === s.some.length && s.n <= cap;
  let l = s.some;
  if (!whole) {
    const keep = new Set([...l].sort((a, b) => (b.id === chosen ? 1 : 0) - (a.id === chosen ? 1 : 0) ||
      b.weight - a.weight).slice(0, Math.max(1, cap - (cap > 1 ? 1 : 0))));
    l = l.filter(m => keep.has(m));
  }
  const used = Math.min(cols, Math.max(1, Math.ceil((l.length + (whole ? 0 : 1)) / room))), wide = w / used;
  return { more: s.n - l.length,
    rows: l.map((m, i) => ({ m, x: Math.floor(i / room) * wide, y: head + (i % room) * row, w: wide })) };
}

/** The step that now is in has only begun, and can be too short to say what is in it: then it is told with
 * the one before, up to now
 * @param {Step[]} l @param {number} now @param {number} least the shortest, in years @returns {Step[]} */
function short(l, now, least) {
  const b = l[l.length - 1], a = l[l.length - 2];
  if (!b || b.to <= now) return l;
  const end = { ...b, to: now };
  if (!a || now - b.from >= least || b.from - a.to > least) return [...l.slice(0, -1), end];
  const some = [...a.some, ...b.some], n = a.n + b.n;
  return [...l.slice(0, -2),
    { from: a.from, to: now, n, kinds: a.kinds.map((x, i) => x + b.kinds[i]), some, rest: n - some.length }];
}

/** The date of an event, without what the heading over it has said already @param {Moment} m @param {Step}
 * s */
function dated(m, s) {
  const said = W.said(m.from, m.to), day = s.n > 1 && s.to - s.from < 1.1 / 365;
  if (day) return said.includes(':') ? said.split(',')[0] : '';
  return s.to - s.from < 1.01 && s.n > 1 ? said.replace(/ (AD )?\d+( BC)?$/, '') : said;
}

/** what is said of a step @param {Step} s */
const heading = s =>
  `${s.n.toLocaleString('en')} ${s.n === 1 ? 'event' : 'events'}, ${W.span(s.from, s.to)}`;
/** a span to see an event in, with what was near it: the shorter it was, the closer @param {Span} m
 * @returns {Span} */
function around(m) {
  const long = m.to - m.from, wide = long < 1e-4 ? 0.5 / 365 : long < 0.01 ? 40 / 365 : long < 0.2 ? 1
    : long * 8, mid = (m.from + m.to) / 2;
  return { from: mid - wide / 2, to: mid + wide / 2 };
}

const obj = (/** @type {Record<string, any>} */ properties, /** @type {string[]} */ required = []) =>
  ({ type: 'object', properties, required, additionalProperties: false });
/** Everything that can be done, each once: a key, a finger, a button, a script and a model all come through
 * here
 * @type {Array<{ id: string, doc: string, keys?: string[], input: any, does: (m: any, a: any) => any }>} */
const COMMANDS = [
  { id: 'time.home', doc: 'Shows all of time', keys: ['0', 'Home'], input: obj({}),
    does: m => m.go(m.age('all')) },
  { id: 'time.closer', doc: 'Zooms in, at a height in the window or in its middle', keys: ['+', '='],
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
  { id: 'time.like', doc: 'Shows one kind of event alone, or all of them again',
    input: obj({ like: { type: 'string', maxLength: 40 } }, ['like']), does: (m, a) => m.like(a.like) },
  { id: 'time.type', doc: 'Sets the size of the type, 1 being as it was drawn',
    input: obj({ size: { type: 'number', minimum: 1, maximum: 2 } }, ['size']),
    does: (m, a) => m.type(a.size) },
  { id: 'time.back', doc: 'Goes back to where you were', keys: ['Escape', 'Backspace'], input: obj({}),
    does: m => m.back() },
];

/** @param {{ ask: (what: string, q: Record<string, string | number>) => Promise<any>, now?: number,
 * height?: number, width?: number, changed?: () => void,
 *   say?: (words: string) => void, opened?: (id: string) => void, still?: () => boolean, clock?: () =>
 * number }} o */
function create(o) {
  const now = o.now || 2027, clock = o.clock || (() => Date.now()),
    changed = () => { if (o.changed) o.changed(); }, say = o.say || (() => {});
  /** @type {Span} */ let v = { from: FIRST, to: now };
  let height = o.height || 800, width = o.width || 1000, like = '', type = 1;
  /** @type {Moment | null} */ let chosen = null;
  /** @type {{ from: Span, to: Span, t0: number, ms: number, done: (r: boolean) => void } | null} */
  let way = null;
  /** @type {Span[]} */ const past = [];
  /** @type {Map<string, { steps: Step[] | null, wait: Promise<any> | null }>} */ const tiles = new Map();
  /** the last picture that was whole, which stays until the next one is @type {{ unit: any, steps: Step[]
   * }} */ let last = { unit: null, steps: [] };

  const longest = () => now - FIRST;
  /** the least that can be seen at once. Far back a number cannot tell two minutes apart, so it is more there
   * @param {number} t */
  const shortest = t => Math.max(SHORTEST, Math.abs(t) * 1e-11);
  /** @param {Span} q @returns {Span} */
  const good = q => {
    let long = clamp(q.to - q.from, shortest(q.from), longest()), from = q.from + (q.to - q.from - long) / 2;
    // (there is a little room after the last moment, so that what was just now is not at the very edge)
    const end = now + Math.min(long * 0.06, 60);
    if (from + long > end) from = end - long;
    if (from < FIRST) from = FIRST;
    return { from, to: from + long };
  };
  const scale = () => height / (v.to - v.from);
  const age = (/** @type {string} */ id) => { const a = AGES.find(x => x.id === id) || AGES[0];
    return { from: a.id === 'century' ? now - 100 : a.from, to: now }; };

  /** the parts of the axis that are asked for at once, for a unit @param {any} u */
  const wanted = u => {
    const wide = TILE * u.years, out = [];
    for (let k = Math.floor(v.from / wide) - (W.floor(v.from, u) < Math.floor(v.from / wide) * wide ? 1 : 0);
      k * wide < v.to; ++k) out.push({ key: `${u.id}|${k}|${like}`, from: k * wide, to: (k + 1) * wide });
    return out;
  };
  /** what is seen now, by the unit that fits it, or by the last one while that is on its way */
  function see() {
    const u = unitFor(scale(), type), want = wanted(u);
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
      /** @type {{ steps: Step[] | null, wait: Promise<any> | null }} */
      const t = { steps: null, wait: null };
      tiles.set(w.key, t);
      t.wait = o.ask('steps', { unit: u.id, from: w.from, to: w.to, like })
        .then(r => { t.steps = r ? r.steps : []; }, () => { tiles.delete(w.key);
        say('The events could not be fetched'); }).then(changed);
    }
    while (tiles.size > KEPT) tiles.delete(/** @type {string} */ (tiles.keys().next().value));
    if (whole) last = { unit: u, steps: want.flatMap(w => /** @type {any} */ (tiles.get(w.key)).steps) };
    return { unit: last.unit, steps: last.steps.filter(s => s.to > v.from && s.from < v.to), whole };
  }
  /** everything there is to draw, in pixels of the window @param {number} [left] the width of the axis */
  function picture(left = 0) {
    const q = see(), k = scale();
    /** @type {Box[]} */ const boxes = short(q.steps, now, LEAST * type / k).map(s => {
      const y = (s.from - v.from) * k, h = (s.to - s.from) * k,
        f = fill(s, h, width - left, type, chosen ? chosen.id : '');
      return { key: String(s.from), step: s, y, h, head: s.n > 1 ? heading(s) : '', rows: f.rows,
        more: f.more };
    });
    return { boxes, ticks: ticks(v, height, type), unit: q.unit, whole: q.whole,
      title: W.span(Math.max(v.from, -13.8e9), Math.min(v.to, now)) };
  }
  /** what holds what is seen, the widest first: 1700 to 1799, 1789, July 1789 */
  const holders = () =>
    ['1000', '100', '10', '1', 'm', 'd'].map(id => W.UNITS.find((/** @type {any} */ u) => u.id === id))
    .flatMap(u => {
    const from = W.floor(v.from, u), to = W.next(from, u);
    return to >= v.to && to - from > (v.to - v.from) * 1.3 ? [{ from, to, name: W.span(from, to) }] : [];
  });

  const set = (/** @type {Span} */ q) => { v = good(q); changed(); };
  /** @param {Span} to @param {boolean} [keep] it is not a place to come back to */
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
      w0 = a.to - a.from, w1 = b.to - b.from;
    const w = w0 * (w1 / w0) ** e, f = Math.abs(w1 / w0 - 1) < 1e-6 ? e : (w - w0) / (w1 - w0),
      from = a.from + (b.from - a.from) * f;
    v = x >= 1 ? b : { from, to: from + w };
    if (x < 1) return true;
    const { done } = way;
    way = null;
    done(true);
    return false;
  }
  /** @param {number} by @param {number} [at] a height in the window @param {boolean} [slowly] */
  function zoom(by, at = height / 2, slowly = false) {
    const base = slowly && way ? way.to : v, long = clamp((base.to - base.from) / by, shortest(base.from), longest()),
      t = base.from + (base.to - base.from) * at / height, from = t - long * at / height,
      to = { from, to: from + long };
    if (slowly) return go(to, true);
    stop();
    set(to);
    return Promise.resolve(true);
  }
  const stop = () => { if (way) { const { done } = way; way = null; done(false); } };
  /** @param {number} px @param {boolean} [slowly] */
  function pan(px, slowly = false) {
    const base = slowly && way ? way.to : v, d = px * (base.to - base.from) / height,
      to = { from: base.from + d, to: base.to + d };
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
    const long = v.to - v.from;
    await go({ from: m.from - long / 2, to: m.from + long / 2 }, true);
    return true;
  }
  const api = {
    get view() { return { ...v }; }, get height() { return height; }, get width() { return width; },
      get chosen() { return chosen; }, get liked() { return like; }, get size() { return type; },
    get moving() { return !!way; }, get canBack() { return past.length > 0; }, AGES, commands: COMMANDS,
    age, picture, holders, go, zoom, pan, set, stop, tick, choose, step, pick,
    /** the time at a height in the window @param {number} y */
    at: y => v.from + (v.to - v.from) * y / height,
    /** @param {number} w @param {number} h */
    resize(w, h) { width = Math.max(200, w); height = Math.max(100, h); changed(); },
    /** @param {string} id */ like(id) { like = like === id ? '' : id; changed(); return like; },
    /** @param {number} n */ type(n) { type = clamp(n, 1, 2); changed(); return type; },
    /** @param {string} [id] */
    open(id) { const q = id || (chosen && chosen.id); if (q && o.opened) o.opened(q); return !!q; },
    back() { const q = past.pop(); return q ? go(q, true) : false; },
    /** all that is needed for what is seen has come */
    async ready() { see();
    for (;;) { const l = [...tiles.values()].flatMap(t => t.steps ? [] : [t.wait]); if (!l.length) return;
    await Promise.all(l); } },
    /** @param {string} id @param {any} [a] */
    run(id, a = {}) {
      const c = COMMANDS.find(x => x.id === id);
      if (!c) throw Error('there is no command ' + id);
      for (const k of c.input.required) if (a[k] == null) throw Error(`${id} needs ${k}`);
      for (const [k, x] of Object.entries(a)) {
        const p = c.input.properties[k];
        if (!p || typeof x !== p.type || p.type === 'number' && !Number.isFinite(x) || p.enum &&
          !p.enum.includes(x)) throw Error(`${id} does not take ${k}: ${x}`);
      }
      return c.does(api, a);
    },
  };
  return api;
}

const api = { create, clamp, unitFor, tickFor, ticks, fill, short, dated, heading, around, AGES, COMMANDS,
  HEAD, ROW, LEAST };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
/** @type {any} */ (root).S88AtlasTime = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
