// The commands, behind the contract of the command-graph package (ui/lib/command-graph; Zoom Atlas). STELLATE's commands
// change a document by operations, so they are not run by the package's engine; everything else is the same for both:
//   C.run(id, args)   { ok, said?, why?, try?, changed, gave? }: never throws for a name that there is not, never says no without why
//   C.heard(f)        all that is asked for from outside, refused or done, from a button, a key, a script or the console
//   C.help            find a command by any words, about one, the way to one that cannot be done yet, what to do next, and
//                     where the work went (ui/lib/command-graph/help.js)
//   C.hand            what a pointer does, as commands: press, drag, scroll, pinch, on a named thing at a place in its own terms
//                     (hand.js; as commands of the graph they are pointer.*, ui/os/app/pointer.js; a page writes them by ui/kit/seen.js)
// A command says more of itself with: words (what else people call it), examples [{ say, args }], next(ctx, args) (what goes
// well after it: [{ command, args?, ask?, why }]), spares [ids] (it does a row of these at once) and goes (it only goes about).
// C.hints(family, ctx => [...]) is what a family would do as things stand.
(function () {
'use strict';
const C = window.S88C, Host = window.S88Host, Doc = window.S88Doc, M = window.S88, G = window.S88CommandGraph;
/** @type {Record<string, string>} */
const TYPE = { int: 'integer', num: 'number', bool: 'boolean', str: 'string', list: 'array', obj: 'object' };
const GOES = /^(go|sel|view|nav|edit\.find|roll|track\.select|section\.select|pattern\.launch|transport|library\.find|score\.read)(\.|$)/;
/** @type {Set<(q: CommandAsked) => void>} */
const ears = new Set();
/** what is said while a command runs, for each that has not ended (one that waits for a sound says it later) @type {Set<string[]>} */
const hearing = new Set();
let deep = 0;
/** @type {Set<(q: CommandAsked) => void>} */
const watching = new Set();
// A recorder needs the selection before a command changes it, and the last
// operation it made. The operation survives a drag or a group being gathered.
const latest = () => Doc.history.at(-1)?.ops.at(-1);

/** @typedef {{ type?: string | string[], description?: string, minimum?: number, maximum?: number }} ArgProp */
/** @typedef {NonNullable<ReturnType<import('../../lib/command-graph/index.js').CommandMapSource['registry']['commands']['get']>>} MapEntry */
/** what a command takes, as JSON Schema @param {string} id */
function input(id) {
  /** @type {Record<string, ArgProp>} */
  const properties = {};
  /** @type {string[]} */
  const required = [];
  for (const a of C.argsOf(id, {}, { now: false })) {
    /** @type {string[]} */
    const kind = [];
    for (const k of a.type.split('|')) { const t = TYPE[k]; if (t) kind.push(t); }
    /** @type {ArgProp} */
    const prop = {};
    if (kind.length > 1) prop.type = kind;
    else if (kind[0]) prop.type = kind[0];
    if (a.tip) prop.description = a.tip;
    if (typeof a.min === 'number') prop.minimum = a.min;
    if (typeof a.max === 'number') prop.maximum = a.max;
    properties[a.name] = prop;
    if (!a.optional) required.push(a.name);
  }
  return { type: 'object', properties, ...(required.length ? { required } : {}) };
}
/** a command as the package has it: what costs something is worked out when it is asked for @param {CommandSpec} c @returns {S88HelpEntry} */
function entry(c) {
  // (words that are about something in the song are about an example of it, so that they never say "undefined")
  /** @param {Lazy<string>} f @returns {string} */
  const told = f => {
    if (typeof f !== 'function') return f;
    const bare = String(f(C.ctx(), {}) ?? '');
    return /undefined|NaN/.test(bare) ? String(f(C.ctx(), C.info(c.id, undefined, { now: false }).example || {})).replace(/^.*(undefined|NaN).*$/, '') : bare;
  };
  /** @template T @param {() => T} read */
  const once = read => {
    /** @type {{ value: T } | undefined} */ let saved;
    return () => (saved ||= { value: read() }).value;
  };
  const doc = once(() => { try { return told(c.tip); } catch { return String(c.id); } });
  const takes = once(() => input(c.id));
  const label = once(() => { try { const l = told(c.label) || c.id; return l.charAt(0) + l.slice(1).toLowerCase(); } catch { return c.id; } });
  return { id: c.id, owner: c.id.split('.')[0] || c.id, name: c.id.split('.').slice(1).join('.'), keys: c.keys || [], command: {
    get doc() { return doc() || c.id; }, get label() { return label(); }, get input() { return takes(); },
    words: c.words, examples: c.examples, next: c.next, spares: c.spares,
    goes: c.goes ?? GOES.test(c.id),
    needs: (ctx, args) => { const n = c.needs?.(ctx, args); return !n ? [] : Array.isArray(n[0]) ? n : [n]; } } };
}
/** @type {Map<string, { c: CommandSpec, e: S88HelpEntry }>} */
const made = new Map();
const commands = {
  /** @param {string} id @returns {S88HelpEntry | undefined} */
  get(id) {
    const c = C.get(id); if (!c) return undefined;
    let cur = made.get(id);
    if (!cur || cur.c !== c) { cur = { c, e: entry(c) }; made.set(id, cur); }
    return cur.e;
  },
  /** @returns {S88HelpEntry[]} */
  values() {
    /** @type {S88HelpEntry[]} */
    const out = [];
    for (const c of C.all()) { const e = commands.get(c.id); if (e) out.push(e); }
    return out;
  },
};

/** what is wrong with what it was given, in words, or '' @param {string} id @param {CommandArgs} args @returns {string} */
function ill(id, args) {
  const bad = C.checkArgs(id, args);
  if (!bad.length) return '';
  const takes = C.argsOf(id, {}, { now: false }), missing = takes.filter(a => !a.optional && args[a.name] === undefined && !(a.name === 'value' && C.get(id)?.prompt));
  if (missing.length) return `It needs ${missing.map(a => a.word + (a.tip ? ` (${a.tip})` : '')).join(', ')}`;
  const strange = Object.keys(args).filter(k => !takes.some(a => a.name === k));
  return strange.length ? `It does not take ${strange.join(', ')}. It takes ${takes.map(a => a.word).join(', ') || 'nothing'}` : (bad[0] || '');
}
/** true, or why not: always in words @param {string} id @param {CommandArgs} [args] @returns {true | string} */
function can(id, args = {}) {
  const c = C.get(id);
  if (!c) return `There is no command ${id}`;
  const bad = ill(id, args);
  if (bad) return bad;
  if (C.when(id, args)) return true;
  const why = C.whyNot(id, args) || C.needsOf(id).filter(n => !/a test of its own/.test(n)).join(', ');
  return why || `${C.labelOf(id, args)} cannot be done with this`;
}
/** @type {Map<string, (ctx: CommandCtx) => CommandHint[]>} */
const hints = new Map();
/** @type {S88HelpSource} */
const source = { registry: { commands }, can, context: () => C.ctx(), heard: f => { hears = f; return C.heard(f); }, get parts() { return [...hints].map(([name, h]) => ({ name, hints: h })); } };

// Everything that is run goes through C.exec, by whatever way it came. What a command runs of others is its own affair
const exec = C.exec, say = Host.say;
Host.say = (...args) => { for (const l of hearing) l.push(String(args[0])); return say(...args); };
/** @param {string} id @param {CommandArgs} args @param {unknown} r @param {boolean} changed @param {string[]} said @param {{ front?: FrontState, tracks?: CommandTrack[] | undefined, step?: Op | undefined }} [extra] @returns {CommandAsked} */
function tell(id, args, r, changed, said, extra = {}) {
  const ok = r !== false && r !== 'no';
  const reason = ok ? '' : said.join('. ') || (() => { const w = can(id, args); return w === true ? 'Nothing came of it' : w; })();
  /** @type {CommandAsked} */
  const q = { command: id, args, ok, changed, ...(ok ? {} : { why: reason }), ...(ok && said.length ? { said: said.join('. ') } : {}), ...(id === 'edit.undo' ? { back: true } : {}) };
  for (const f of [...ears]) f(watching.has(f) ? { ...q, ...extra } : q);
  return q;
}
/** @type {CommandAsked | null} */
let last = null;
C.exec = (id, args = {}, o = {}) => {
  args = window.S88Ops.ours(args);
  // (a motion is not what is asked for: what comes of it is, and that is heard)
  if (/^pointer\./.test(id) || deep || o.played || o.trial || !ears.size && !o.answer) return exec(id, args, o);
  const was = M.song, before = watching.size ? latest() : undefined;
  // Keep the names and positions as they were before a rename, move or removal.
  const tracks = watching.size ? Doc.whos().map(({ id: wid }, i) => ({
    id: wid, name: was.tracks[i]?.name || '', slots: was.tracks[i]?.inserts?.length || 0,
  })) : undefined;
  const front = watching.size ? { ...C.front(), ...o.at } : null;
  /** @type {string[]} */
  const said = [];
  /** @type {unknown} */
  let r;
  hearing.add(said); ++deep;
  try { r = exec(id, args, o); } catch (e) { hearing.delete(said); throw e; } finally { --deep; }
  // (a question put to the person first has not been answered yet: it is told when it has)
  /** @param {unknown} x */
  const end = x => {
    hearing.delete(said);
    if (x !== 'asked') {
      const step = front ? latest() : undefined;
      /** @type {{ front?: FrontState, tracks?: CommandTrack[] | undefined, step?: Op | undefined }} */
      const extra = front ? { front, tracks, step: step !== before ? step : undefined } : {};
      last = tell(id, args, x, M.song !== was, said, extra);
    }
    return x;
  };
  return C.isThenable(r) ? r.then(end, e => { hearing.delete(said); throw e; }) : end(r);
};
C.heard = (f, withFront) => {
  if (withFront) watching.add(f);
  ears.add(f);
  return () => { ears.delete(f); watching.delete(f); };
};
/** What a map gives a command: always by name @param {unknown} v @returns {v is CommandArgs} */
const named = v => typeof v === 'object' && v !== null && !Array.isArray(v);
const ownArgs = (/** @type {unknown} */ v) => named(v) ? v : {};
/** The commands as a map reads them: their words. Their fields are C.surface's own.
 * @param {S88HelpEntry} e @returns {MapEntry} */
const mapEntry = ({ id, owner, command }) => ({ id, owner, command: {
  get doc() { return command.doc; }, get label() { return command.label; }, input: { type: 'object' } } });
/** @type {import('../../lib/command-graph/index.js').CommandMapSource['registry']} */
const mapped = { commands: {
  get(id) { const e = commands.get(id); return e && mapEntry(e); },
  values: () => commands.values().map(mapEntry).values() } };
// A live command map for any renderer. Keep C.exec's normal confirmation and
// prompt handling. C.run is for a caller that has already answered both.
C.surface = options => {
  const at = options && 'at' in options ? options.at : undefined;
  return G.createCommandMap({
    registry: mapped,
    on: refresh => C.heard(refresh),
    history: {
      get canUndo() { return C.when('edit.undo'); }, get canRedo() { return C.when('edit.redo'); },
      undo() { C.exec('edit.undo'); }, redo() { C.exec('edit.redo'); }
    },
    fields(id, bind) {
      // Bindings such as control, track and shape decide which values are legal.
      return C.withFront(at, () => C.argsOf(id, bind)).filter(a => !Object.hasOwn(bind, a.name)).map(a => {
        const choices = a.choices?.map(c => typeof c === 'object' && c !== null ?
          { value: c.value, label: String(c.label ?? c.value) } : { value: c, label: String(c) });
        return {
          name: a.name, label: a.word, required: !a.optional,
          kind: choices?.length ? 'choice' : ['num', 'int'].includes(a.type) ? 'number' :
            a.type === 'str' ? 'text' : a.type === 'bool' ? 'boolean' : 'json',
          ...choices?.length && { choices },
          // With a required parameter still missing (e.g. a MIDI track),
          // its calculated default may not exist yet.
          ...a.now !== undefined && (typeof a.now !== 'number' || Number.isFinite(a.now)) && { value: a.now },
          ...a.min != null && { min: a.min }, ...a.max != null && { max: a.max },
          ...a.step != null ? { step: a.step } : a.type === 'int' ? { step: 1 } : {}
        };
      });
    },
    can: (id, args) => at && !M.song.tracks[at.track]?.patterns[at.pattern] ?
      'Pattern unavailable' : C.withFront(at, () => can(id, ownArgs(args))),
    pressed: (id, args) => C.withFront(at, () => C.describe(id, args).on ?? null),
    run(id, args, how) {
      const input = ownArgs(args);
      /** @type {ExecOpts} */
      const o = {};
      if (at) o.at = at;
      if (how?.group !== undefined) o.merge = how.group;
      const r = C.exec(id, input, o);
      /** @param {unknown} result @returns {import('../../lib/command-graph/index.js').Ran} */
      const done = result => result !== false ? { ok: true } :
        { ok: false, why: C.withFront(at, () => C.whyNot(id, input) || C.labelOf(id, input)) };
      return r instanceof Promise ? r.then(done) : done(r);
    }
  }, options && 'goal' in options ? {
    placements: () => options.goal.actions.map(a => {
      const d = C.goals.describe(a);
      return { key: a.id, command: a.command, bind: a.args || {}, label: d.label,
        tip: d.instruction || d.tip, group: d.group, meta: { widget: d.widget } };
    })
  } : options);
};
// (the hand is made at the first press, and the help at the first question: a song opens without either. The help is told then of
// all that was asked for before)
/** @type {(q: CommandAsked) => void} */
let hears = () => {};
/** @type {CommandAsked[]} */
const before = [];
const early = C.heard(q => { before.push(q); if (before.length > 500) before.shift(); });
/** @template {'hand' | 'help'} K @param {K} k @param {() => S88CApi[K]} make */
const first = (k, make) => {
  /** @param {S88CApi[K]} value */
  const put = value => { Object.defineProperty(C, k, { value, writable: true, enumerable: true, configurable: true }); return value; };
  Object.defineProperty(C, k, { get: () => put(make()), set: put, enumerable: true, configurable: true });
};
first('hand', () => G.createHand({ heard: C.heard, goes: id => !!commands.get(id)?.command.goes }));
C.hints = (family, f) => { hints.set(family, f); };
first('help', () => {
  const help = G.createHelp(source, { start: () => [{ command: 'score.begin', args: {}, ask: ['meter', 'key'], why: 'An empty piece for two hands, in the metre and key you say' }] });
  early();
  for (const q of before.splice(0)) hears(q);
  return help;
});

/** no, why, and what to try in its place @param {string} id @param {CommandArgs} args @param {string} why @returns {CommandAnswer} */
function no(id, args, why) {
  const way = C.get(id) ? C.help.way(id, args) : null;
  /** @type {[string, CommandArgs][]} */
  const near = C.get(id) ? [] : C.help.find(id.replace(/[.:]/g, ' '), { most: 3 }).map(x => [x.id, x.example?.args ?? {}]);
  return { ok: false, why, changed: false, ...(way?.length ? { try: way } : near.length ? { try: near } : {}) };
}
C.run = async (id, args = {}, o = {}) => {
  const why = can(id, args);
  if (why !== true) { tell(id, args, false, false, [why]); return no(id, args, why); }
  const { group, ...how } = o;
  /** @type {unknown} */
  let r;
  last = null;
  try { r = await C.exec(id, args, { ...how, confirmed: true, answer: true, ...(group ? { merge: group } : {}) }); } catch (e) { return no(id, args, String(e != null && Reflect.get(Object(e), 'message') || e)); }
  // (a motion is not heard as something asked for: the hand has written why it could not be done)
  const q = last || { ok: r !== false, changed: false, why: C.hand.log.at(-1)?.why, said: undefined };
  if (last && r === false && /^pointer\./.test(id)) q.ok = false, q.why = C.hand.log.at(-1)?.why;
  if (!q.ok) return no(id, args, q.why || 'Nothing came of it');
  const firstOp = Array.isArray(r) ? r[0] : null;
  const isOps = !!firstOp?.path;
  return { ok: true, changed: q.changed, ...(q.said ? { said: q.said } : !q.changed && !commands.get(id)?.command.goes ? { said: 'Nothing changed: it is so already' } : {}), ...(r !== true && r != null && !isOps ? { gave: r } : {}) };
};
})();
