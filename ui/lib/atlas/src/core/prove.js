// @ts-check
// WHAT AN ATLAS DOES, AS A GRAPH: its own commands and those of plug-ins, walked by ui/lib/command-graph/graph.js with no page. The things are given,
// the map is one that nobody sees (src/core/unseen.js), and what a page would say of itself is an edge like any other. MIT
import { asItems, explore as all, fuzz as far } from '../../../command-graph/graph.js';
import { vouch as sound } from '../../../command-graph/help.js';
import { part } from '../../commands.js';
import { places, refuseAsked, rules } from './places.js';
import { register } from '../../../command-graph/registry.js';
import * as SHELLS from './shells.js';
import { unseen } from './unseen.js';
/** @typedef {import('../../../../../types/data.js').Item} Item */
/** @typedef {import('../../../../../types/data.js').Thing} Thing */
/** @typedef {import('../../../../../types/prove.js').ProofOptions & { seed?: number, steps?: number }} Options */
/** @typedef {readonly import('../../../command-graph/registry.js').Part[]} Parts */

/** @template T @param {(parts: Parts, o: import('../../../command-graph/index.js').WalkOptions & { seed?: number, steps?: number }) => T} walk @returns {(use: Parts, o?: Options) => T} */
const atlas = walk => (use, o = {}) => {
  /** @type {Map<string, Thing>} */ const things = new Map();
  (function put(/** @type {readonly Item[]} */ l, /** @type {string | null} */ up) {
    for (const t of l) { const id = t.id ?? t.name, kids = t.children === true ? [] : t.children || []; things.set(id, { kind: '', size: 1, ...t, id, up, count: kids.length }); put(kids, id); }
  })(o.items || [], null);
  const map = unseen([...things.values()], o.window);
  /** @type {Parts} */ const parts = [places({ shells: () => SHELLS, settings: () => reg.settings, up: id => things.get(id)?.up ?? null, shell: 'map' }), part(), ...use], reg = register(parts);
  /** @type {Partial<import('../../../command-graph/engine.js').Options>} */ const engine = { ...rules, thing: id => things.get(id), things: () => things.values(), refuse: refuseAsked, world: map.see,
    setting: (/** @type {unknown} */ own, /** @type {string} */ n) => /** @type {import('./places.js').Own} */ (own).settings[n] ?? reg.settings.get(n)?.default };
  return walk(parts, { word: () => [...things.keys()], only: (/** @type {string} */ c) => /^(?!map:).*:/.test(c), ...o, outside: map.says, engine });
};
const explore = atlas(all), fuzz = atlas(far), vouch = atlas(sound);
export { asItems, explore, fuzz, vouch };
