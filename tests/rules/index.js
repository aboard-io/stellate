// Every rule of Stellate (song.js, acts.js, commands.js), and how a command is held against them: tried aside on the song that is
// open, undone, redone, run again, run on a fresh copy, and its needs followed. Nothing stays of it.
'use strict';
const path = require('path');
/** @param {any} H the commands with no screen (tests/headless.js) @param {any} W tests/command-walk.js's @param {any} g command-graph */
module.exports = (H, W, g) => {
  const G = /** @type {any} */ (globalThis), { S88Schema: S, S88Ops: O, S88: M, S88C: C, S88App: A, S88State: State, S88Doc: Doc } = G.window || G;
  const small = (() => { /** @type {any} */ let s; return () => s ||= S.readSong({ v: 5, name: 'S', tracks: [0, 1].map(k => M.newTrack(k, { name: ['ONE', 'TWO'][k], mode: 0, patch: M.patch({}) })) }); })();
  const kind = (/** @type {any} */ v) => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
  /** every picture there is by name, as ui/kit/icons.js finds it */
  const pictures = () => { const f = (/** @type {string} */ n) => path.join(__dirname, '..', '..', 'ui', 'kit', n); const w = G.window || G; if (!w.S88IconSvgs) require(f('iconsvg.js')); return w.S88IconSvgs.icons; };
  const env = { S, O, M, C, small, aims: W.aims, loose: W.loose, placeOk: C.placeOk, icons: pictures(),
    where: (/** @type {any} */ a, /** @type {any} */ b) => O.diff(a, b).map((/** @type {any} */ op) => op.path.join('.')),
    pages: () => A.pages.map((/** @type {any} */ p) => p.key),
    shape: (/** @type {any} */ u) => Object.entries(State.SHAPE).flatMap(([k, d]) => u[k] === undefined || d === null || u[k] === null || kind(d) === kind(u[k]) ? [] : [`${k} is ${kind(u[k])}, and was declared ${kind(d)}`]) };
  const song = require('./song.js')(env), acts = require('./acts.js')(env), commands = require('./commands.js')(env), whole = require('./commands.js').whole(env);
  const steps = [...g.manners, ...g.undoing, ...song, ...acts];

  /** the song without what only says where it is: the part and the patterns in front, which playing moves too, and no undo takes back @type {WeakMap<object, any>} */ const bared = new WeakMap();
  const bare = (/** @type {any} */ s) => { let x = s && bared.get(s.song); if (s && !x) bared.set(s.song, x = { ...s.song, curScene: 0, tracks: s.song.tracks.map((/** @type {any} */ t) => ({ ...t, cur: 0 })) }); return s && { ...s, song: x }; };
  /** the song without the mutes of a set that is played by hand: they go back when it is over (ui/os/app/live.js) @param {any} s */
  const unplayed = s => { const was = s?.ui?.live?.muted; return was && Object.keys(was).length ? { ...s, song: { ...s.song, tracks: s.song.tracks.map((/** @type {any} */ t, /** @type {number} */ k) => (k in was ? { ...t, mute: was[k] } : t)) } } : s; };
  /** the rules that a step breaks @param {any} got */
  const judged = got => { const step = { ...got, before: unplayed(got.before), after: unplayed(got.after), undone: unplayed(got.undone), redone: unplayed(got.redone) }; return [
    // (a step of undo that only says which pattern plays is a step: this one is asked of the song as it is)
    ...g.judge(g.undoing.filter((/** @type {any} */ r) => r.id === 'no-empty-step'), step),
    ...g.judge([...g.manners, ...g.undoing.filter((/** @type {any} */ r) => r.id !== 'no-empty-step')], { ...step, before: bare(step.before), after: bare(step.after), undone: bare(step.undone), redone: bare(step.redone) })
      // (a value that is so already needs no words: whoever set it sees it)
      .filter((/** @type {any} */ b) => b.id !== 'never-silent' || step.args?.value === undefined),
    ...g.judge([...song, ...acts], step)]; };

  /** a command held against every rule, on the song that is open. One that cannot be done there is tried where what it needs was done first
   * @param {string} id @param {any} args @returns {{ step: any, broken: { id: string, why: string }[] } | null} null: it reaches outside, or asks */
  const held = (id, args) => {
    const first = once(id, args); if (!first || first.step.ok || first.step.way !== 'ok') return first;
    const then = C.engine.apart(() => { const a = led(id, args).args; return once(id, a); });
    return then ? { step: then.step, broken: [...first.broken, ...then.broken] } : first;
  };
  /** @param {string} id @param {any} args */
  const once = (id, args) => {
    // (what a part makes when it is first looked at is there before)
    C.when(id, args);
    C.engine.faults.length = 0;
    const c = C.get(id), step = C.engine.trial(id, O.clone(args), { again: true });
    // (one that is not tried says why: `outside`. The engine finds what reaches outside, or waits, and is silent about it)
    // (what it only tries is asked of the song once it is taken off: nothing of it may stay)
    if (step?.ok && c.tries) { const after = C.engine.apart(() => { C.exec(id, O.clone(args), { confirmed: true }); C.exec(id, O.clone(c.tries), { confirmed: true }); return { ...step.after, song: M.song }; }); Object.assign(step, { after, changed: step.changed || step.before.song !== after.song }); }
    if (!step) { const f = C.engine.faults.find((/** @type {any} */ x) => x.code === 'command.outside'); return f ? { step: { ok: true }, broken: [{ id: 'says-what-it-reaches', why: f.found }] } : null; }
    if (step.ok) {
      if (step.steps) step.named = C.engine.apart(() => { C.exec(id, O.clone(args), { confirmed: true }); return String(Doc.history.at(-1)?.label ?? ''); });
      if (c.toggles && c.on && args.value === undefined) step.lit = C.engine.apart(() => [0, 1, 2].map(k => { if (k) C.exec(id, O.clone(args), { confirmed: true }); return !!C.engine.pressed(id, args); }));
      if (step.before.song !== step.after.song) step.twin = unplayed(C.engine.trial(id, O.clone(args))?.after)?.song;
      if (c.value && typeof args.value === 'number' && !c.value.map && !c.value.unshow) {
        const r = C.range(id, args), is = C.engine.apart(() => { C.exec(id, O.clone(args), { confirmed: true }); return C.getValue(id, args); });
        const near = Math.min(r?.max ?? Infinity, Math.max(r?.min ?? -Infinity, args.value)); step.reads = { asked: args.value, is, same: typeof is !== 'number' || Math.abs(is - near) <= (r?.step || 1) };
      }
    } else step.way = C.engine.apart(() => led(id, args).way);
    return { step, broken: judged(step) };
  };
  /** do what it says it needs, and with what it can be done then: what it was given, or what it would take there (a name that the
   * song has now) @param {string} id @param {any} args @returns {{ way: string | undefined, args: any }} */
  const led = (id, args) => {
    const far = reach(id, args, 5), way = far === UNTOLD ? undefined : far, c = C.get(id); if (way === 'ok' || !c.needs?.(C.ctx(), args) && way === undefined) return { way, args };
    for (const seed of [977, 1954, 7]) { const a = (W.WAYS[id] || c.gen)?.(C.ctx(), W.rng(seed)); if (a && C.when(id, a)) return { way: 'ok', args: a }; }
    return { way, args };
  };
  /** what it needs goes on outside, where a trial does not follow */
  const UNTOLD = 'cannot be told';
  /** do what it says it needs, as deep as that goes: 'ok', the reason it still cannot, or nothing where it names no command
   * @param {string} id @param {any} args @param {number} deep @returns {string | undefined} */
  const reach = (id, args, deep) => {
    if (C.when(id, args)) return 'ok';
    const c = C.get(id); if (!c) return `there is no ${id}`;
    const n = c.needs?.(C.ctx(), args), first = C.whyNot(id, args); if (!n || !n.length) return undefined;
    if (!deep) return 'it needs something that needs something, without end';
    for (const [other, a] of typeof n[0] === 'string' ? [n] : n) {
      if (C.get(other)?.outside) return UNTOLD;
      const r = reach(other, a || {}, deep - 1); if (r === UNTOLD) return r; if (r !== 'ok') return `${other} cannot be done either${r ? ': ' + r : ''}`;
      // (what goes on outside, a sound, a card being read, a job in a worker, is not done here: whether it is enough cannot be told)
      const far = C.engine.trial(other, O.clone(a || {})); if (!far || far.reached?.length) return UNTOLD;
      C.exec(other, O.clone(a || {}), { confirmed: true });
    }
    // (what it needs is the next step: there may be another after it)
    const now = C.when(id, args) ? null : c.needs?.(C.ctx(), args);
    if (C.when(id, args)) return 'ok';
    if (now && now.length && !O.equal(now, n)) return reach(id, args, deep - 1);
    // (another reason than the first, and no command named for it: a step nearer, and the next is the person's own to choose)
    const why = C.whyNot(id, args); return !(now && now.length) && why !== first ? undefined : why || 'it cannot';
  };
  /** what a command is tried with: its examples, its own gen twice, and nothing where it needs nothing @param {any} c @param {number[]} [seeds] */
  const cases = (c, seeds = [977, 1954]) => {
    const l = (c.examples || []).map((/** @type {any} */ e) => e.args || {});
    for (const seed of seeds) { const a = (W.WAYS[c.id] || c.gen)?.(C.ctx(), W.rng(seed)); if (a) l.push(a); }
    if (!c.value && !c.prompt && Object.values(c.args || {}).every((/** @type {any} */ t) => t.endsWith('?'))) l.push({});
    return l.filter((/** @type {any} */ a, /** @type {number} */ k) => l.findIndex((/** @type {any} */ b) => O.equal(a, b)) === k);
  };
  return { cases, judged, song, acts, commands, whole, steps, all: [...steps, ...commands], held, env };
};
