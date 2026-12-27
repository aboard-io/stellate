// zoom-atlas/prove: what an atlas does, as a graph that can be walked: its own commands and those of plug-ins. It needs no page.
import type { Item } from './data.js';
import type { Fuzzed, Graph, WalkOptions } from './graph.js';
import type { Plugin } from './plugin.js';
export type { Broken, Fuzzed, Graph, Slices, Step } from './graph.js';
export { asItems } from './graph.js';

/** The library's own state is under '', the map's under 'map', and that of each plug-in under its name. `words`: the ids of all items,
 * when nothing is said. `only`: the commands of the plug-ins, when nothing is said */
export interface ProofOptions extends Omit<WalkOptions, 'engine' | 'outside' | 'word'> {
  /** what is on the map */
  items?: readonly Item[];
  /** how large the map is. A phone's, when nothing is said */
  window?: { w: number; h: number };
}
/** Every state, as in `zoom-atlas/graph`. The map is there and nobody sees it, and the eye is where it was sent last */
export function explore(use: readonly Plugin[], o?: ProofOptions): Graph;
export function fuzz(use: readonly Plugin[], o?: ProofOptions & { seed?: number; steps?: number }): Fuzzed;
