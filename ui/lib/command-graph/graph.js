// @ts-check
// State-space exploration and fuzzing for command Maps.
// `explore` performs exhaustive BFS over reachable states and effect outcomes.
// `fuzz` runs seeded random walks and shrinks any counterexample to a minimal path.
// Domain-agnostic and DOM-free; hosts supply external events via `outside`. MIT
import { createEngine } from './engine.js';
import { follow, open } from './invariants.js';
import { chance, made, range } from './json.js';
/** @typedef {import('./index.js').WalkOptions} Options */
/** @typedef {import('./index.js').Step} Step */
/** @typedef {import('./index.js').Json} Json */
/** @typedef {import('./index.js').Schema} Schema */
/** @typedef {import('./index.js').Waits} Waits */
/** @typedef {import('./engine.js').Slices} Slices */
/** @typedef {readonly import('./registry.js').Part[]} Parts */
/** @typedef {{ slices: Slices, waits: readonly Waits[] }} State what is so, and the effects that have not answered yet */
/** @typedef {{ to?: State, why?: string, broken?: string }} Went */
const TRIES = 200, NEAR = 24;

/** Inputs that a schema has: each choice, each number of a short range, and where there are too many the least and the most, with and without
 * what may be left out @param {Schema | undefined} s @param {(name: string) => readonly (string | number)[] | undefined} named what somebody said to try for a name
 * @param {(name: string) => void} some told of what has more than is tried here @param {string} [name] @returns {Generator<Json>} */
function* every(s, named, some, name = '') {
  if (s?.enum) yield* s.enum;
  else if (s?.type === 'boolean') yield* [false, true];
  else if (s?.type === 'string') { const l = named(name)?.filter(v => typeof v === 'string'); if (!l) some(name); yield* l ?? WORDS; }
  else if (s?.type === 'number' || s?.type === 'integer') {
    const l = named(name)?.filter(v => typeof v === 'number'), [least, most] = range(s), over = s.exclusiveMinimum;
    // (where only one end is said, the other is one step from it. What it must be over is not tried itself)
    let lo = least ?? Math.min(0, (most ?? 1) - 1); const hi = most ?? Math.max(1, lo + 1), n = hi - lo + 1;
    if (s.type === 'number' && over !== undefined && lo <= over) lo = over + (hi - over) / 2;
    if (l?.length) yield* l;
    else if (s.type === 'integer' && least !== undefined && most !== undefined && n <= NEAR) yield* [...Array(n).keys()].map(i => lo + i);
    else { if (lo !== hi) some(name); yield* new Set([lo, hi]); }
  }
  else if (s?.type === 'array') { if (s.maxItems !== 0 && s.maxItems !== 1) some(name); yield []; for (const q of every(s.items, named, some, name)) yield [q]; }
  else if (s?.type === 'object' || !s) {
    const l = Object.entries(s?.properties || {});
    /** @param {number} i @param {{ readonly [k: string]: Json }} got @returns {Generator<Json>} */
    const from = function* (i, got) {
      const at = l[i];
      if (!at) { yield got; return; }
      const [k, q] = at;
      if (!s?.required?.includes(k)) yield* from(i + 1, got);
      for (const v of every(q, named, some, k)) yield* from(i + 1, { ...got, [k]: v });
    };
    yield* from(0, {});
  } else yield null;
}
const WORDS = ['a', 'b'];

/** An engine with nothing outside it: where it begins, what can be tried, and where that leads
 * @param {Parts} parts @param {Options} o */
function model(parts, o) {
  /** @type {string[]} */ const faults = [];
  const e = createEngine({ ...o.engine, parts, check: true, still: true, fault: f => faults.push(`${f.at}: ${f.found}`) });
  const named = (/** @type {string} */ n) => o.words?.[n] ?? o.word?.(n), word = (/** @type {string} */ n) => (named(n) ?? WORDS).filter(v => typeof v === 'string');
  const commands = [...new Set(e.registry.commands.values())].filter(q => q.command.touch !== 'inner' && (o.only ? o.only(q.id) : q.owner !== ''));
  /** what must be so, and is not @param {State} s */
  const wrongIn = s => {
    try { const r = o.always?.(s.slices, s.waits); return r === undefined || r === true ? '' : r || 'what must always be so is not'; }
    catch (x) { return String(x); }
  };
  const nodeOf = o.node ?? ((/** @type {Slices} */ s) => JSON.stringify(s));
  const rules = o.trace ?? [];
  /** where a step has come to, as the rules about order see it @param {Slices} at @param {Step | null} by @returns {import('./index.js').TraceStep} */
  const move = (at, by) => { const name = by?.command ?? by?.effect ?? by?.outside; return { to: nodeOf(at), ...(name === undefined ? {} : { by: name }) }; };
  /** @param {State} s @param {Step} c @returns {Went} */
  function go(s, c) {
    if (c.outside) return next(s, s.waits, c.outside, c.args, true);
    const l = c.effect === undefined ? null : s.waits[c.wait ?? 0], rest = l ? s.waits.filter(q => q !== l) : s.waits;
    if (c.effect !== undefined && l?.effect !== c.effect) return { why: 'Nothing waits for that' };
    const name = l ? c.why === undefined ? l.done : l.failed : c.command;
    return next(s, rest, name, l ? c.why === undefined ? { input: l.input, answer: c.answer ?? null } : { input: l.input, why: c.why } : c.args, !!l);
  }
  /** @param {State} s @param {readonly Waits[]} rest what waits still @param {string | undefined} name @param {Json | undefined} args @param {boolean} told by the world, which cannot be refused @returns {Went} */
  function next(s, rest, name, args, told) {
    faults.length = 0;
    const r = name === undefined ? { to: s.slices, why: '' } : e.after(s.slices, name, args, told);
    if (faults[0]) return { broken: faults[0] };
    if (r.why || !r.to) return told ? { broken: `${name} did not take an answer: ${r.why}` } : { why: r.why };
    // (a newer one with the same key takes the place of an older one)
    const later = r.later ?? [], to = { slices: r.to, waits: [...rest.filter(q => !later.some(n => n.key !== undefined && n.key === q.key && n.owner === q.owner)), ...later] };
    const broken = wrongIn(to);
    return broken ? { to, broken } : { to };
  }
  /** what the world may answer, and what it may say of itself @param {State} s @returns {Step[]} */
  const answers = s => [...(o.outside?.(s.slices) || []).map(([outside, args = {}]) => ({ outside, args })), ...s.waits.flatMap((q, wait) => [...(o.answers?.[q.effect] ?? [null]).map(answer => ({ effect: q.effect, wait, answer })), { effect: q.effect, wait, why: 'failed' }])];
  return { start: /** @type {State} */ ({ slices: e.slices, waits: [] }), commands, named, word, go, answers, wrongIn, rules, move };
}

/** @param {import('./index.js').TraceRule} rule */
const against = rule => `trace invariant violated (${rule.id || rule.kind})`;

/** Every state, from the first one out, so that what is found is found by the shortest way
 * @param {Parts} parts @param {Options} [o] @returns {import('./index.js').Graph} */
function explore(parts, o = {}) {
  const m = model(parts, o), most = o.most ?? 5000, first = m.wrongIn(m.start);
  /** @type {{ state: State, by: Step | null, up: number }[]} */ const states = [{ state: m.start, by: null, up: -1 }];
  /** @type {(Step & { from: number, to: number })[]} */ const steps = [], able = /** @type {Set<string>} */ (new Set());
  // (states that `see` takes for one are kept apart where the rules about order tell them apart)
  const key = (/** @type {State} */ s) => JSON.stringify([o.see ? o.see(s.slices) : s.slices, s.waits, ...(o.see && m.rules.length ? [m.move(s.slices, null).to] : [])]), seen = new Map([[key(m.start), 0]]);
  /** inputs of which only some were tried @type {Set<string>} */ const some = new Set();
  let whole = true, refused = 0;
  const calls = m.commands.flatMap(q => {
    const l = [...every(q.command.input, m.named, name => { some.add(`${q.id} ${name}`); }).take(TRIES + 1)];
    if (l.length > TRIES) some.add(q.id);
    if (some.size) whole = false;
    return l.slice(0, TRIES).map(args => ({ command: q.id, args }));
  });
  const way = (/** @type {number} */ i) => { const l = /** @type {Step[]} */ ([]); for (let at = states[i]; at?.by; at = states[at.up]) l.unshift(at.by); return l; };
  const graph = (/** @type {import('./index.js').Broken | null} */ broken) => { const leads = new Set(steps.flatMap(q => q.from === q.to ? [] : [q.from])); return { states: states.map((s, i) => ({ id: i, state: s.state.slices, waits: s.state.waits.length, by: s.by })), steps, refused, whole: whole && !broken, some: [...some], broken,
    never: m.commands.map(q => q.id).filter(id => !able.has(id)), stuck: broken || !whole ? [] : states.flatMap((_, i) => leads.has(i) ? [] : [i]) }; };
  if (first) return graph({ why: first, way: [] });
  /** the steps from each state, for the rules. A step to more states than there is room for leads to -1 @type {{ c: Step, to: number, move: import('./index.js').TraceStep }[][]} */ const from = [];
  for (const [i, { state }] of states.entries()) for (const c of [...calls, ...m.answers(state)]) {
    const r = m.go(state, c);
    if (r.broken) return graph({ why: r.broken, way: [...way(i), c] });
    if (!r.to) { ++refused; continue; }
    if (c.command) able.add(c.command);
    const k = key(r.to);
    let to = seen.get(k);
    const room = to !== undefined || states.length < most;
    if (m.rules.length) (from[i] ??= []).push({ c, to: to ?? (room ? states.length : -1), move: m.move(r.to.slices, c) });
    if (!room) { whole = false; continue; }
    if (to === undefined) {
      seen.set(k, to = states.length);
      states.push({ state: r.to, by: c, up: i });
    }
    steps.push({ from: i, to, ...c });
  }
  /** The shortest way that goes against a rule. What a rule says hangs on the way and not only on the state, so each state is gone to again
   * with each thing that the rule can remember there @returns {import('./index.js').Broken | null} */
  function disorder() {
    /** @type {import('./index.js').Broken | null} */ let least = null;
    for (const rule of m.rules) {
      const begin = follow(rule, 0, m.move(m.start.slices, null));
      if (begin < 0) return { why: against(rule), way: [] };
      const at = [{ state: 0, mark: begin, up: -1, by: /** @type {Step | null} */ (null) }], been = new Set([`0 ${begin}`]);
      const ways = (/** @type {number} */ i, /** @type {Step[]} */ ...end) => { const l = end; for (let q = at[i]; q?.by; q = at[q.up]) l.unshift(q.by); return l; };
      /** @type {Step[] | null} */ let bad = null;
      for (let i = 0; i < at.length && !bad; ++i) {
        const here = /** @type {typeof at[number]} */ (at[i]), leads = from[here.state] ?? [];
        for (const { c, to, move } of leads) {
          const mark = follow(rule, here.mark, move);
          if (mark < 0) { bad = ways(i, c); break; }
          if (to < 0 || been.has(`${to} ${mark}`)) continue;
          been.add(`${to} ${mark}`);
          at.push({ state: to, mark, up: i, by: c });
        }
        // (a deadline still open where nothing leads on is missed)
        if (!bad && whole && open(rule, here.mark) && leads.every(q => q.to === here.state)) bad = ways(i);
      }
      if (bad && (!least || bad.length < least.way.length)) least = { why: against(rule), way: bad };
    }
    return least;
  }
  return graph(disorder());
}

/** Ways with one step less, with the answer to an earlier effect, or without two steps that need each other
 * @param {readonly Step[]} l @returns {Generator<Step[]>} */
function* smaller(l) {
  for (let i = l.length; i--;) yield l.toSpliced(i, 1);
  for (const [i, c] of [...l.entries()].reverse()) if (c.wait) yield l.with(i, { ...c, wait: c.wait - 1 });
  for (let i = l.length; i--;) for (let j = i; j--;) { const less = l.toSpliced(i, 1).toSpliced(j, 1); yield less; yield less.map((c, n) => n >= j && c.wait ? { ...c, wait: c.wait - 1 } : c); }
}

/** Far, by chance, where there are too many states to try all. The same seed goes the same way
 * @param {Parts} parts @param {Options & { seed?: number, steps?: number, walks?: number }} [o] @returns {import('./index.js').Fuzzed} */
function fuzz(parts, o = {}) {
  const m = model(parts, o), { seed = 1, steps = 1000, walks = 1 } = o;
  /** the rules about order, followed from the start: a function that says what a step goes against */
  const order = () => {
    const marks = m.rules.map(() => 0);
    return (/** @type {State} */ s, /** @type {Step | null} */ by) => {
      if (!m.rules.length) return '';
      const move = m.move(s.slices, by);
      for (const [i, rule] of m.rules.entries()) if ((marks[i] = follow(rule, marks[i] ?? 0, move)) < 0) return against(rule);
      return '';
    };
  };
  /** what breaks when these are done one after another, and those that are refused are left out @param {readonly Step[]} l */
  const breaks = l => {
    const rules = order();
    let q = m.start, why = rules(q, null);
    for (const c of l) {
      if (why) return why;
      const r = m.go(q, c);
      if (r.broken) return r.broken;
      if (r.to) why = rules(q = r.to, c);
    }
    return why;
  };
  const first = breaks([]);
  if (first) return { tried: 0, refused: 0, broken: { why: first, way: [] } };
  let tried = 0, refused = 0;
  /** one walk from the start, and the way that broke something @param {number} seed1 @returns {Step[] | null} */
  const walk = seed1 => {
    const rnd = chance(seed1), rules = order();
    /** @template T @param {readonly T[]} l */
    const one = l => l[Math.floor(rnd() * l.length)];
    /** @type {Step[]} */ const way = [];
    let s = m.start;
    rules(s, null);
    for (let n = 0; n < steps; ++n) {
      const waits = m.answers(s);
      const q = !m.commands.length || waits.length && rnd() < 0.4 ? null : one(m.commands);
      const c = q ? { command: q.id, args: made(q.command.input, rnd, name => one(m.word(name)) ?? 'x') } : one(waits);
      ++tried;
      if (!c) continue;
      const r = m.go(s, c);
      if (r.broken || r.to && rules(r.to, c)) return [...way, c];
      if (r.to) { s = r.to; way.push(c); } else ++refused;
    }
    return null;
  };
  for (let n = 0; n < walks; ++n) {
    const found = walk(seed + n);
    if (!found) continue;
    let way = found;
    for (let i = way.length - 2; i >= 0; --i) { const less = way.toSpliced(i, 1); if (breaks(less)) way = less; }
    for (let less = /** @type {Step[] | undefined} */ (way); less; less = smaller(way).find(breaks)) way = less;
    return { tried, refused, broken: { why: breaks(way), way } };
  }
  return { tried, refused, broken: null };
}

/** A graph as things for an atlas: each state feeds those that it leads to (flow.js) @param {ReturnType<typeof explore>} g */
const asItems = g => g.states.map(s => ({ id: String(s.id), kind: 'state', name: s.by ? (s.by.command ?? s.by.effect ?? s.by.outside ?? '').replace(/^.*:/, '') : 'start',
  note: s.by ? Object.values(s.by.args || {}).join(', ') || (s.by.why ?? '') : '', data: { state: s.state, to: [...new Set(g.steps.filter(q => q.from === s.id && q.to !== s.id).map(q => String(q.to)))] } }));

export { asItems, explore, fuzz };
