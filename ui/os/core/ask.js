// What the commands' engine (C.engine, ui/os/core/commands.js) is asked beside running one, each made when it is first wanted:
//   C.run(id, args)   { ok, said?, why?, try?, changed, gave? }: never throws for a name that there is not, never says no without why
//   C.help            find a command by any words, about one, the way to one that cannot be done yet, what to do next, and
//                     where the work went (ui/lib/command-graph/help.js)
//   C.hand            what a pointer does, as commands: press, drag, scroll, pinch, on a named thing at a place in its own terms
//                     (hand.js; as commands of the graph they are pointer.*, ui/os/app/pointer.js; a page writes them by ui/kit/seen.js)
// A command says more of itself with: words (what else people call it), examples [{ say, args }], next(ctx, args) (what goes
// well after it: [{ command, args?, ask?, why }]), spares [ids] (it does a row of these at once) and goes (it only goes about).
(function () {
'use strict';
const C = window.S88C, M = window.S88, G = window.S88CommandGraph, engine = C.engine;
/** the commands in the order of their files: what is found first is what comes first */
const commands = { get: (/** @type {string} */ id) => engine.registry.commands.get(id), values: () => engine.ordered() };
/** What a map gives a command: always by name @param {unknown} v @returns {v is CommandArgs} */
const named = v => typeof v === 'object' && v !== null && !Array.isArray(v);
const ownArgs = (/** @type {unknown} */ v) => named(v) ? v : {};
/** The commands as a map reads them: their words. Their fields are C.surface's own.
 * @param {import('../../lib/command-graph/index.js').LiveEntry} e @returns {NonNullable<ReturnType<import('../../lib/command-graph/index.js').CommandMapSource['registry']['commands']['get']>>} */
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
    history: engine.history,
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
      'Pattern unavailable' : C.withFront(at, () => engine.can(id, ownArgs(args))),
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
first('help', () => {
  const help = G.createHelp({ registry: { commands }, can: engine.can, context: engine.context, get parts() { return engine.parts; }, heard: f => { hears = f; return C.heard(f); } }, { start: () => [{ command: 'score.begin', args: {}, ask: ['meter', 'key'], why: 'An empty piece for two hands, in the metre and key you say' }] });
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
  const { group, ...how } = o, first = engine.run(id, args, { ...how, confirmed: true, answer: true, ...(group ? { merge: group } : {}) }), r = first.waits ? await first.waits : first;
  // (a motion is not heard as something asked for: the hand has written why it could not be done)
  if (!r.ok) return no(id, args, /^pointer\./.test(id) && r.gave === false && C.hand.log.at(-1)?.why || r.why);
  const { gave } = r, isOps = Array.isArray(gave) && !!gave[0]?.path;
  return { ok: true, changed: r.changed, ...(r.said ? { said: r.said } : !r.changed && !commands.get(id)?.command.goes ? { said: 'Nothing changed: it is so already' } : {}), ...(gave !== true && gave != null && !isOps ? { gave } : {}) };
};
})();
