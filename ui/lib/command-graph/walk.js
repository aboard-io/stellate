// @ts-check
// A WALK OVER THE REAL THING, by chance: a page, a program, anything that takes its time. `explore` and `fuzz` try the commands on the
// side, where a state is all there is. Here a step is done, and then the thing itself is looked at, by rules that are any functions.
// The same seed takes the same steps. Of the way to what is broken, only the steps that are needed are left. MIT
import { told } from './faults.js';
import { chance, made } from './json.js';
/** @typedef {import('./index.js').Act} Act */
/** @typedef {import('./index.js').StrollOptions} Options */

/** @param {Options} o @returns {Promise<import('./index.js').Strolled>} */
async function stroll(o) {
  const rnd = chance(o.seed ?? 1), acts = new Map(o.acts.map(a => [a.name, a])), names = [...acts.keys()], often = o.acts.flatMap(a => Array(a.often ?? 1).fill(a.name)), /** @type {Record<string, number>} */ ran = {};
  let refused = 0;
  /** one step and what it broke, or null when it cannot be done now @param {any} real @param {{ act: string, args: any }} step @param {any} note */
  async function go(real, step, note) {
    const act = /** @type {Act} */ (acts.get(step.act));
    try {
      if (act.can && await act.can(real, step.args) !== true) return null;
      await act.do(real, step.args);
      await o.settle?.(real);
    } catch (e) { return { rule: 'throws', why: told(e) }; }
    for (const [rule, f] of Object.entries(o.rules)) {
      const why = await f(real, step, note);
      if (why && !o.known?.({ rule, why })) return { rule, why };
    }
    return undefined;
  }
  /** what these break, from the start @param {readonly any[]} way */
  async function breaks(way) {
    const real = await o.start(), note = {};
    for (const [i, s] of way.entries()) { const b = await go(real, s, note); if (b) return { ...b, way: way.slice(0, i + 1) }; }
    return null;
  }
  const real = await o.start(), note = {}, /** @type {any[]} */ way = [], steps = o.steps ?? 100;
  for (let n = 0; n < steps; ++n) {
    const act = /** @type {Act} */ (acts.get(often[Math.floor(rnd() * often.length)])), step = { act: act.name, args: (await act.make?.(rnd, real)) ?? {} };
    const b = await go(real, step, note);
    if (b === null) { ++refused; continue; }
    ran[act.name] = (ran[act.name] || 0) + 1; way.push(step);
    if (!b) continue;
    // (what does not break again from the start, as it was, is told as it was found)
    let least = await breaks(way), left = o.shrink ?? 60;
    const again = !!least;
    for (let size = Math.ceil(way.length / 2); least && size && left > 0; size = size > 1 ? Math.ceil(size / 2) : 0) {
      for (let i = least.way.length - size; i > -size && left > 0; i -= size) {
        const less = await breaks(least.way.toSpliced(Math.max(0, i), size + Math.min(0, i))); --left;
        if (less?.rule === b.rule) least = less;
      }
    }
    return { tried: n + 1, refused, ran, never: names.filter(a => !ran[a]), broken: { ...b, way, ...least, again } };
  }
  return { tried: steps, refused, ran, never: names.filter(a => !ran[a]), broken: null };
}

/** The commands of an engine as acts @param {any} engine @param {{ words?: (name: string) => readonly string[], only?: (id: string) => boolean }} [o] @returns {Act[]} */
const acts = (engine, o = {}) => [...new Map([...engine.registry.commands.values()].map(q => [q.id, q])).values()].filter(q => q.command.touch !== 'inner' && (o.only?.(q.id) ?? true)).map(q => ({
  name: q.id, make: rnd => made(q.command.input, rnd, n => { const l = o.words?.(n) || ['a', 'b']; return l[Math.floor(rnd() * l.length)] ?? ''; }),
  can: (_, args) => engine.can(q.id, args) === true, do: (_, args) => { engine.run(q.id, args); },
}));
export { acts, stroll };
