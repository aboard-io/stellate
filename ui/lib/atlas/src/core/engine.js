// @ts-check
// ALL CHANGES GO THROUGH HERE (decisions 6, 14 and 15 of docs/LIBRARY.md). A command is asked and answers at once with what
// is to change. All of it is done, or nothing. What waits is an effect, whose answer is a command of its own. Everything
// is in a log, and the log played again gives the same state without asking anybody. MIT
import { fault, near, told } from './faults.js';
import { filled, frozen, plain, same, wrong } from './json.js';
import { full, register } from './registry.js';
/** @typedef {import('../../../../../types/command.js').LogLine} LogLine */
/** @typedef {import('../../../../../types/command.js').Later} Later */
/** @typedef {import('../../../../../types/atlas.js').Ran} Ran */
/** @typedef {import('../../../../../types/fault.js').Fault} Fault */
/** @typedef {import('./registry.js').Entry} Entry */
/** the library's own state is under '' @typedef {Readonly<Record<string, any>>} Slices */
/** @typedef {readonly [string, any?]} Call */
/** @typedef {{ slices: Record<string, any>, say: string[], later: any[], n: number, chosen?: string | null }} Work */
/** what one press of undo takes back @typedef {{ group?: string, calls: { command: string, args: any, at: number, chosen?: string | null }[], back: Call[] }} Step */

const DONE = ['set', 'run', 'say', 'later', 'back'], LATER = ['effect', 'input', 'key', 'done', 'failed'];
const STEPS = 200, MOST = 1000, LINES = 2000;
/** Going about. Each says all that the ones named after it said, so of a row of them the last is enough */
const MOVES = /** @type {Record<string, string[]>} */ ({ 'choose': ['choose', 'choose.out'], 'eye.at': ['eye.at'] });
class Refused extends Error {}
/** @param {string} why @returns {never} */
const refuse = why => { throw new Refused(why); };

/** @param {{ parts: readonly import('./registry.js').Part[], thing?: (id: string) => any, data?: any, now?: () => number,
 *   keys?: Record<string, any>, history?: import('../../../../../types/command.js').History,
 *   place?: (own: any) => any, setting?: (own: any, name: string) => any,
 *   from?: any, log?: number, refuse?: (own: any, command: string) => string, fault?: (f: Fault) => void, check?: boolean, still?: boolean }} o
 * place, setting: how the library's own state says them. refuse: why nothing but some commands can be done now. check: each
 * command is done twice and taken back, on the side, and what differs is a fault. still: effects are not begun (replay). from: the
 * engine that this one goes on from, with other plug-ins: its state, its history, its log and what it waits for.
 * log: the most lines that are kept, 2,000 when nothing is said. Infinity keeps all */
function createEngine(o) {
  const reg = register(o.parts, o.keys), clock = o.now || Date.now;
  const old = o.from?.hand();
  // (a plug-in that has another sort of state now begins with its own; key order does not wipe live state)
  const shapeOf = (/** @type {any} */ v) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  const kept = (/** @type {string} */ n, /** @type {any} */ s) => {
    const was = old?.slices[n];
    if (!was) return s;
    if (n === '') return was;
    const a = Object.keys(s).sort(), b = Object.keys(was).sort();
    if (a.length !== b.length || a.some((k, i) => k !== b[i])) return s;
    for (const k of a) if (s[k] !== null && was[k] !== null && shapeOf(s[k]) !== shapeOf(was[k])) return s;
    return was;
  };
  /** @type {Slices} */ let slices = Object.freeze(Object.fromEntries([...reg.states].map(([n, s]) => [n, kept(n, s)])));
  /** @type {Step[]} */ let past = old?.past ?? [];
  /** @type {Step[]} */ let future = old?.future ?? [];
  /** @type {LogLine[]} */ const log = old?.log ?? [];
  const most = Math.max(4, o.log ?? LINES);
  /** how everything stood at some lines of the log, the oldest first. It is cut at one of these, and so can be played again from there
   * @type {{ line: number, was: any }[]} */ let marks = old?.marks ?? [];  /** @type {Fault[]} */ const faults = old?.faults ?? [];
  /** effects that have begun @type {Map<number, any>} */ const waiting = new Map();
  for (const [n, l] of old?.waiting ?? []) {
    const eff = reg.effects.get(full(l.owner, l.effect));
    const e = !!eff && (!l.fn || eff.does === l.fn) && [l.done, l.failed].every(c => c === undefined || reg.find(c, l.owner));
    if (e) waiting.set(n, { ...l, stop: l.stop || new AbortController() });
  }
  /** the engine that goes on from here @type {any} */ let heir = null;
  /** @type {Set<(e: any) => void>} */ const hears = old?.hears ?? new Set();
  /** @type {any[]} */ const news = [];
  let begun = old?.begun ?? 0, at = old?.at ?? 0, asking = false, telling = false, shut = false;
  const tick = () => (at = Math.max(at, clock()));
  const blame = (/** @type {Fault} */ f) => { faults.push(Object.freeze(f)); if (faults.length > 500) faults.shift(); o.fault?.(f); };
  /** a command is wrong, not what it was given: the plug-in's maker is told, and a person hears that it could not be done
   * @param {Entry} e @param {string} code @param {string} found @param {string} want @param {string} repair @param {unknown} [cause]
   * @returns {never} */
  const wrongly = (e, code, found, want, repair, cause) => {
    const f = fault(code, `${e.owner || 'the library'} commands.${e.name}`, found, want, repair, cause);
    if (!quiet) blame(f);
    return refuse(`${e.id} could not be done: ${found}`);
  };
  /** (what is only asked leaves no faults) */ let quiet = false;

  /** @param {string} owner @param {Work} w @param {number} now */
  function context(owner, w, now) {
    const own = w.slices[''];
    return Object.freeze({
      state: w.slices[owner], now, place: o.place?.(own) ?? null, chosen: w.chosen !== undefined ? w.chosen : own.chosen ?? null, front: own.front ?? null, open: own.open ?? [],
      setting: (/** @type {string} */ n) => o.setting ? o.setting(own, reg.settings.has(full(owner, n)) ? full(owner, n) : n) : undefined,
      thing: (/** @type {string} */ id) => { const t = o.thing?.(id); return t == null ? null : frozen(t); },
    });
  }
  /** the command and what it takes, or why not @param {string} name @param {any} given @param {string} from @param {boolean} inner */
  function read(name, given, from, inner) {
    const e = reg.find(name, from);
    if (!e || !inner && e.command.touch === 'inner') {
      const n = near(name, [...reg.commands.values()].filter(q => inner || q.command.touch !== 'inner').map(q => q.id));
      if (e) return refuse(`${name} is run by other commands only. Run the one that leads to it`);
      return refuse(`There is no command ${name}. ` + (n ? `Did you mean ${n}?` : 'See atlas.commands for all of them'));
    }
    let args = given;
    try { args = plain(given === undefined || given === null ? {} : given, 'the input'); } catch (x) { return refuse(`${e.id}: ${told(x)}`); }
    const s = e.command.input;
    if (s) { args = plain(filled(s, args)); }
    // (what an inner command is given is its caller's to say)
    const why = s ? wrong(s, args) : e.command.touch === 'inner' ? '' : wrong({ type: 'object' }, args);
    return why ? refuse(`${e.id}: ${why}`) : { e, args };
  }

  /** does one command on the side. Gives how to take it back
   * @param {string} name @param {any} given @param {string} from @param {boolean} inner @param {Work} w @param {number} now @returns {Call[]} */
  function step(name, given, from, inner, w, now) {
    if (++w.n > MOST) return refuse(`${name} runs other commands without end. Let it stop`);
    const { e, args } = read(name, given, from, inner), { command, owner } = e;
    const ctx = context(owner, w, now);
    /** @type {any} */ let can = true, d;
    try { can = command.can ? command.can(ctx, args) : true; } catch (x) {
      wrongly(e, 'command.throws', `can() threw "${told(x)}"`, 'true, or why not', 'return true or a sentence', x);
    }
    if (can !== true) {
      if (typeof can !== 'string' || !can) wrongly(e, 'command.can', `can() gave ${JSON.stringify(can) ?? 'nothing'}`, 'true, or why not, in words', `|| 'say here why not'`);
      return refuse(can);
    }
    const does = () => {
      try { return command.does(ctx, args); } catch (x) {
        return wrongly(e, 'command.throws', `does() threw "${told(x)}"`, 'what is to change', 'ask in can() what must be so. The state is frozen: give back a new one in `set`', x);
      }
    };
    d = does();
    if (d && typeof (/** @type {any} */ (d)).then === 'function') {
      /** @type {any} */ (d).then(null, () => {});
      wrongly(e, 'command.waits', 'does() gave a promise', 'an answer at once', `later: [{ effect: 'load', done: 'loaded' }], and the waiting in effects.load`);
    }
    if (!d || typeof d !== 'object') wrongly(e, 'command.done', 'does() gave ' + (JSON.stringify(d) ?? 'nothing'), 'an object', 'return {}');
    for (const k of Object.keys(d)) if (!DONE.includes(k)) wrongly(e, 'command.done', `"${k}" is not something a command gives back`, DONE.join(', '), near(k, DONE) || 'leave it out');
    if (o.check && !quiet && !same(JSON.parse(JSON.stringify(d)), JSON.parse(JSON.stringify(does())))) {
      wrongly(e, 'command.pure', 'does() gave two answers to one question', 'the same answer each time', 'use ctx.now for the time, and no chance');
    }

    if (d.set !== undefined) {
      const was = w.slices[owner], names = Object.keys(reg.states.get(owner) || {});
      /** @type {any} */ let set;
      try { set = plain(d.set, 'set'); } catch (x) { wrongly(e, 'command.set', told(x), 'plain JSON', 'numbers, text, lists and objects', x); }
      for (const k of Object.keys(set)) if (!names.includes(k)) wrongly(e, 'command.set', `there is no "${k}" in its state`, names.join(', ') || 'a state', near(k, names) || `state: { ${k}: … } in the plug-in`);
      if (Object.keys(set).some(k => !same(was[k], set[k]))) {
        w.slices = { ...w.slices, [owner]: plain(Object.fromEntries(names.map(k => [k, Object.hasOwn(set, k) && !same(was[k], set[k]) ? set[k] : was[k]]))) };
      }
    }
    if (d.say !== undefined) {
      if (typeof d.say !== 'string') wrongly(e, 'command.say', 'say is not text', 'words', `say: 'Done'`);
      if (d.say) w.say.push(d.say);
    }
    for (const l of d.later || []) {
      const x = reg.effects.get(full(owner, l?.effect));
      if (!x) wrongly(e, 'command.later', `there is no effect "${l?.effect}"`, 'the name of one of its effects', near(String(l?.effect), Object.keys(partOf(owner)?.effects || {})) || `effects: { ${l?.effect}: { doc, does } }`);
      for (const k of Object.keys(l)) if (!LATER.includes(k)) wrongly(e, 'command.later', `"${k}" is not something an effect is begun with`, LATER.join(', '), near(k, LATER) || 'leave it out');
      for (const k of [l.done, l.failed]) if (k !== undefined && !reg.find(k, owner)) wrongly(e, 'command.later', `there is no command "${k}" to take the answer`, 'the name of a command', near(k, [...reg.commands.keys()].map(q => q.replace(owner + ':', ''))) || `commands: { ${k}: … }`);
      let input = null;
      try { input = plain(l.input === undefined ? null : l.input, 'input'); } catch (z) { wrongly(e, 'command.later', told(z), 'plain JSON', 'input: { id: … }', z); }
      const why = wrong(/** @type {any} */ (x).input, input);
      if (why) wrongly(e, 'command.later', `the effect ${l.effect} does not take it: ${why}`, 'what its input says', 'input: { … }');
      w.later.push({ owner, effect: l.effect, input, key: l.key, done: l.done, failed: l.failed });
    }
    /** @type {Call[]} */ let under = [];
    for (const c of d.run || []) {
      if (!Array.isArray(c) || typeof c[0] !== 'string') wrongly(e, 'command.run', `run has ${JSON.stringify(c)}`, 'commands, each with what it takes', `run: [['choose', { id: 'a' }]]`);
      under = [...step(c[0], c[1], owner, true, w, now), ...under];
    }
    // (one that says how it is taken back says it for all that it ran)
    if (d.back === undefined) return under;
    /** @type {Call[]} */ const back = [];
    for (const c of d.back) {
      const q = Array.isArray(c) && typeof c[0] === 'string' ? reg.find(c[0], owner) : null;
      if (!q) wrongly(e, 'command.back', `there is no command ${JSON.stringify(c?.[0])}`, 'commands that take it back', `back: [['${e.name}', { … }]]`);
      try { back.push([/** @type {Entry} */ (q).id, plain(c[1] ?? {}, 'back')]); } catch (x) { wrongly(e, 'command.back', told(x), 'plain JSON', 'an id in place of a thing', x); }
    }
    return back;
  }
  const partOf = (/** @type {string} */ owner) => [...o.parts].reverse().find(p => p.name === owner);

  /** several commands on the side, all or none. Each may have a time of its own
   * @param {{ command: string, args: any, at: number, chosen?: string | null }[]} calls chosen: what was chosen when it was done first @param {boolean} inner */
  function work(calls, inner) {
    if (asking) throw Error('A command was run from inside can() or does(). Give it back in `run`');
    asking = true;
    /** @type {Work} */ const w = { slices, say: [], later: [], n: 0 };
    try {
      /** @type {Call[]} */ let back = [];
      for (const c of calls) w.chosen = c.chosen, back = [...step(c.command, c.args, '', inner, w, c.at), ...back];
      return { w, back, why: '' };
    } catch (x) {
      if (x instanceof Refused) return { w: null, back: [], why: x.message };
      throw x;
    } finally { asking = false; }
  }
  /** @template T @param {() => T} f @returns {T} */
  const quietly = f => { const was = quiet; quiet = true; try { return f(); } finally { quiet = was; } };

  /** how it all stands: what another engine needs to go on from here */
  const stands = () => ({ slices, past, future, begun, at, waiting: [...waiting].map(([n, { stop, fn, ...l }]) => [n, l]) });
  /** @param {any} line what is about to be done, and is not done yet */
  function write(line) {
    const last = marks.at(-1);
    if (!marks.length || log.length - /** @type {any} */ (last).line >= most / 4) marks.push({ line: log.length, was: stands() });
    else if (line.command in MOVES) for (let q; log.length > /** @type {any} */ (last).line && (q = /** @type {any} */ (log.at(-1))).command && MOVES[line.command].includes(q.command);) log.pop();
    log.push(Object.freeze(line));
    if (log.length <= most) return;
    const cut = marks.find(m => m.line >= log.length - most) || /** @type {any} */ (marks.at(-1)), n = cut.line;
    log.splice(0, n);
    marks = marks.filter(m => m.line >= n).map(m => ({ ...m, line: m.line - n }));
  }

  /** the state is now this @param {Work} w @param {any} what */
  function commit(w, what) {
    const was = slices;
    slices = Object.freeze(w.slices);
    for (const l of w.later) begin(l);
    news.push({ ...what, was, now: slices, said: w.say.join('. ') });
    if (telling) return;
    telling = true;
    try {
      for (let e; (e = news.shift());) for (const f of [...hears]) {
        try { f(e); } catch (x) { blame(fault('listener.throws', 'atlas.on', told(x), 'a listener that does not throw', 'catch it there', x)); }
      }
    } finally { telling = false; }
  }

  // ---- what waits
  /** @param {any} l */
  function begin(l) {
    const id = ++begun, stop = new AbortController();
    if (l.key !== undefined) for (const [n, q] of waiting) if (q.owner === l.owner && q.key === l.key) { waiting.delete(n); q.stop.abort(); }
    const x = /** @type {any} */ (reg.effects.get(full(l.owner, l.effect)));
    waiting.set(id, { ...l, stop, fn: x?.does });
    if (o.still) return;
    Promise.resolve().then(() => stop.signal.aborted ? null : x.does(l.input, { signal: stop.signal, data: o.data })).then(
      a => {
        let answer;
        try { answer = plain(a === undefined ? null : a, 'the answer'); } catch (z) { settle(id, { why: told(z) }, z); return; }
        settle(id, { answer });
      },
      z => settle(id, { why: told(z) }, z));
  }
  /** an answer has come. One that nobody waits for any more is dropped
   * @param {number} id @param {{ answer?: any, why?: string }} got @param {unknown} [cause] @param {number} [when] */
  function settle(id, got, cause, when) {
    if (heir) return heir.take(id, got, cause, when);
    const l = waiting.get(id);
    if (!l || shut) return false;
    const now = when ?? tick();
    write({ at: now, effect: full(l.owner, l.effect), id, input: l.input, ...(l.key === undefined ? {} : { key: l.key }), ...got });
    waiting.delete(id);
    const name = got.why === undefined ? l.done : l.failed;
    if (name === undefined) {
      if (got.why !== undefined) blame(fault('effect.failed', `${l.owner || 'the library'} effects.${l.effect}`, got.why, 'an answer', `failed: '…', the command that tells a person`, cause));
      commit({ slices, say: [], later: [], n: 0 }, { effect: l.effect });
      return true;
    }
    const args = got.why === undefined ? { input: l.input, answer: got.answer } : { input: l.input, why: got.why };
    const command = /** @type {Entry} */ (reg.find(name, l.owner)).id;
    const { w, back, why } = work([{ command, args, at: now }], true);
    if (!w) {
      blame(fault('effect.answer', `${l.owner || 'the library'} effects.${l.effect}`, `${command} did not take the answer: ${why}`, 'a command that takes every answer', `let can() of ${command} be true`));
      return true;
    }
    if (back.length) keep({ calls: [{ command, args: plain(args), at: now }], back });
    commit(w, { command, effect: l.effect });
    return true;
  }

  // ---- what was changed, and how to take it back
  /** @param {Step} s */
  function keep(s) {
    const top = past.at(-1);
    future = [];
    if (s.group !== undefined && top?.group === s.group) past = [...past.slice(0, -1), { group: s.group, calls: [...top.calls, ...s.calls], back: [...s.back, ...top.back] }];
    else past = [...past, s].slice(-STEPS);
  }
  /** (a drag that goes on after an undo is another one) @param {Step} s @returns {Step} */
  const closed = ({ calls, back }) => ({ calls, back });
  /** One step back or on. What cannot be done any more, such as a change that a failure took back already, is passed over
   * @param {boolean} back @param {number} now */
  function turn(back, now) {
    const l = back ? past : future, none = back ? 'There is nothing to take back' : 'There is nothing to do again';
    let first = '';
    for (let i = l.length - 1; i >= 0; --i) {
      const s = l[i];
      // (done again, it is done as of the time that it was done first, and so gives the same)
      // (and to what was chosen then, whatever is chosen now)
      const calls = back ? s.back.map(([command, args]) => ({ command, args, at: now })) : s.calls;
      const { w, back: b, why } = work(calls, true);
      if (w) return { w, i, s, b, why: '' };
      first ||= why;
    }
    return { w: null, i: -1, s: null, b: [], why: first ? `${none}: ${first}` : none };
  }
  const lent = o.history;

  /** @param {'undo' | 'redo'} name @param {number} now @returns {Ran} */
  function history(name, now) {
    const back = name === 'undo';
    if (lent) {
      if (!(back ? lent.canUndo : lent.canRedo)) return { ok: false, why: back ? 'There is nothing to take back' : 'There is nothing to do again' };
      lent[name]();
      return { ok: true };
    }
    const { w, i, s, b, why } = turn(back, now);
    if (!w || !s) return { ok: false, why };
    write({ at: now, command: name });
    if (back) { past = past.slice(0, i); future = [...future, closed(s)]; }
    else { future = future.slice(0, i); past = [...past, { calls: s.calls, back: b }]; }
    const said = back ? 'Taken back' : 'Done again';
    w.say = [said];
    commit(w, { command: name });
    return { ok: true, said };
  }

  /** @param {string} command @param {any} args @param {{ group?: string, inner?: boolean, at?: number }} q @returns {Ran} */
  function run(command, args, q = {}) {
    if (shut) return { ok: false, why: 'This atlas is closed' };
    const now = q.at ?? tick(), no = o.refuse?.(slices[''], command);
    if (no && !q.inner) return { ok: false, why: no };
    if (command === 'undo' || command === 'redo') return history(command, now);
    const chosen = slices[''].chosen ?? null, { w, back, why } = work([{ command, args, at: now }], !!q.inner);
    if (!w) return { ok: false, why };
    const { e, args: read1 } = read(command, args, '', true);
    /** @type {any} */ const line = { at: now, command: e.id };
    if (Object.keys(read1).length || Array.isArray(read1)) line.args = read1;
    if (q.group !== undefined) line.group = q.group;
    if (q.inner) line.inner = true;
    write(line);
    if (o.check) proven(e, w, back, now);
    if (back.length && !lent) keep({ ...(q.group === undefined ? {} : { group: q.group }), calls: [{ command: e.id, args: read1, at: now, chosen }], back });
    const said = w.say.join('. ');
    commit(w, { command: e.id, args: read1 });
    return said ? { ok: true, said } : { ok: true };
  }
  /** with `check`: taken back at once, on the side, it must give the state that was @param {Entry} e @param {Work} w @param {Call[]} back @param {number} now */
  function proven(e, w, back, now) {
    if (!back.length) return;
    const was = slices, at1 = `${e.owner || 'the library'} commands.${e.name}`;
    slices = w.slices;
    const r = work(back.map(([command, args]) => ({ command, args, at: now })), true);
    slices = was;
    const differs = r.w ? Object.keys(was).filter(k => !same(was[k], /** @type {Work} */ (r.w).slices[k])) : [];
    if (!r.w) blame(fault('command.back', at1, `it cannot be taken back: ${r.why}`, 'commands that can be done after it', 'back: [[…]]'));
    else if (differs.length) blame(fault('command.back', at1, `taking it back leaves another state in ${differs.map(k => k || 'the library').join(', ')}`, 'the state that was', 'give the old value to the command that sets it'));
  }

  /** @type {any} */ let self;
  const api = {
    run: (/** @type {string} */ command, /** @type {any} */ args, /** @type {{ group?: string }} */ q = {}) => run(command, args, { group: q.group }),
    /** for the library alone: also what only commands run @param {string} command @param {any} [args] */
    inner: (command, args) => run(command, args, { inner: true }),
    /** true, or why not. All of it is tried on the side, with what it runs, and nothing is changed
     * @param {string} command @param {any} [args] @returns {true | string} */
    can(command, args) {
      const no = o.refuse?.(slices[''], command);
      if (no) return no;
      const now = Math.max(at, clock());
      if (command === 'undo' || command === 'redo') {
        if (lent) return (command === 'undo' ? lent.canUndo : lent.canRedo) || (command === 'undo' ? 'There is nothing to take back' : 'There is nothing to do again');
        return quietly(() => turn(command === 'undo', now)).why || true;
      }
      return quietly(() => work([{ command, args, at: now }], false)).why || true;
    },
    /** whether it is on, or null for what is not on or off @param {string} command @returns {boolean | null} */
    pressed(command) {
      const e = reg.find(command, '');
      if (!e?.command.pressed) return null;
      try { return e.command.pressed(context(e.owner, { slices, say: [], later: [], n: 0 }, Math.max(at, clock()))) === true; } catch (x) {
        blame(fault('command.throws', `${e.owner || 'the library'} commands.${e.name}`, `pressed() threw "${told(x)}"`, 'true or false', 'return a boolean', x));
        return false;
      }
    },
    history: lent || Object.freeze({
      get canUndo() { return self.can('undo') === true; },
      get canRedo() { return self.can('redo') === true; },
      undo() { run('undo', {}); },
      redo() { run('redo', {}); },
    }),
    get slices() { return slices; },
    /** the state as a plug-in sees it @param {string} owner */
    slice: owner => slices[owner],
    /** what a plug-in is told, outside a command @param {string} owner */
    context: owner => context(owner, { slices, say: [], later: [], n: 0 }, Math.max(at, clock())),
    registry: reg, log: /** @type {readonly LogLine[]} */ (log), faults: /** @type {readonly Fault[]} */ (faults), blame,
    /** how many steps can be taken back, at most @returns {{ past: number, future: number }} */
    get steps() { return { past: past.length, future: future.length }; },
    get waiting() { return waiting.size; },
    /** @param {(e: { command?: string, effect?: string, args?: any, said: string, was: Slices, now: Slices }) => void} f */
    on(f) { hears.add(f); return () => { hears.delete(f); }; },
    /** for a replay: the answer to an effect, by its number @param {any} line */
    answer: line => settle(line.id, 'why' in line ? { why: line.why } : { answer: line.answer ?? null }, undefined, line.at),
    /** for a replay @param {any} line */
    again(line) { at = Math.max(at, line.at); return run(line.command, line.args, { group: line.group, inner: line.inner, at: line.at }); },
    /** how it all stood before the first line of the log */
    get base() { return marks[0]?.was ?? stands(); },
    /** for the engine that goes on from here: all that it needs. This one is closed by `close(engine)` then */
    hand: () => ({ slices, past, future, log, marks, faults, hears, begun, at, waiting }),
    /** an answer that another began to wait for */ take: settle,
    /** whether this engine took over an in-flight effect @param {number} n */ waits: n => waiting.has(n),
    /** @param {any} [other] the engine that goes on from here, with those who listen, and with what is waited for */
    close(other = null) {
      shut = true;
      heir = other;
      if (!other) { for (const q of waiting.values()) q.stop.abort(); hears.clear(); }
      else { for (const [n, q] of waiting) if (!other.waits?.(n)) q.stop.abort(); }
      waiting.clear();
    },
  };
  self = api;
  return api;
}

/** Plays a log again, with nothing asked: the effects have their answers from it. It throws when a line cannot be done
 * @param {Parameters<typeof createEngine>[0]} o @param {readonly LogLine[]} log
 * @param {any} [base] how it all stood before the first line, as `base` of the engine gives it. Without it, as at the start */
function replay(o, log, base) {
  const e = createEngine({ ...o, still: true, ...(base ? { from: { hand: () => base } } : {}) });
  for (const [i, line] of log.entries()) {
    const l = /** @type {any} */ (line);
    if ('effect' in line) { if (!e.answer(l)) throw Error(`line ${i}: nothing waits for the answer ${l.id} of ${l.effect}`); }
    else {
      const r = e.again(l);
      if (!r.ok) throw Error(`line ${i}: ${l.command} was done and now is not: ${r.why}`);
    }
  }
  return e;
}

export { createEngine, replay };
