// @ts-check
// WHAT AN ATLAS DOES, AS A GRAPH: its own commands and those of plug-ins, walked by ui/lib/command-graph/graph.js with no page. The things are given,
// the map is one that nobody sees (src/core/unseen.js), and what a page would say of itself is an edge like any other. MIT
import { asItems, explore as all, fuzz as far } from '../../../command-graph/graph.js';
import { part } from '../../commands.js';
import { places, refuseAsked, rules } from './places.js';
import { register } from '../../../command-graph/registry.js';
import * as SHELLS from './shells.js';
import { unseen } from './unseen.js';
/** @typedef {import('../../../../../types/prove.js').ProofOptions} Options */

/** @template T @param {(parts: readonly any[], o: any) => T} walk @returns {(use: readonly any[], o?: Options & { seed?: number, steps?: number }) => T} */
const atlas = walk => (use, o = {}) => {
  /** @type {Map<string, any>} */ const things = new Map();
  (function put(/** @type {readonly any[]} */ l, /** @type {string | null} */ up) {
    for (const t of l) { const id = t.id ?? t.name; things.set(id, { kind: '', size: 1, ...t, id, up, count: t.children?.length || 0 }); put(t.children || [], id); }
  })(o.items || [], null);
  const map = unseen([...things.values()], o.window);
  const parts = [places({ shells: () => SHELLS, settings: () => reg.settings, up: id => things.get(id)?.up ?? null, shell: 'map' }), part(), ...use], reg = register(parts);
  return walk(parts, {
    word: () => [...things.keys()], only: (/** @type {string} */ c) => /^(?!map:).*:/.test(c), ...o, outside: map.says,
    engine: { ...rules, thing: (/** @type {string} */ id) => things.get(id), things: () => things.values(), refuse: refuseAsked, world: map.see,
      setting: (/** @type {any} */ own, /** @type {string} */ n) => own.settings[n] ?? reg.settings.get(n)?.default },
  });
};
const explore = atlas(all), fuzz = atlas(far);
export { asItems, explore, fuzz };
