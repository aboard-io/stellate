// zoom-atlas/prove: what an atlas does, as a graph that can be walked: its own commands and those of plug-ins. It needs no page.
import type { Item } from './data.js';
import type { Fuzzed, Graph, Slices, WalkOptions, Waits } from './graph.js';
import type { Plugin } from './plugin.js';
import type { State } from './shell.js';
export type { Broken, Fuzzed, Graph, Slices, Step } from './graph.js';
export { asItems } from './graph.js';

/** The state of everything in a proof. What the map has besides may change with any version */
export type Whole<P extends readonly Plugin[] = readonly Plugin[]> = Slices<P> & {
  readonly '': Omit<State, 'plugins'>;
  readonly map: { readonly chosen: string | null; readonly lock: { readonly state: string; readonly id: string | null } };
};
/** What was found, as in `zoom-atlas/graph` */
export interface Proof<P extends readonly Plugin[] = readonly Plugin[]> extends Omit<Graph<P>, 'states'> {
  states: readonly (Omit<Graph['states'][number], 'state'> & { state: Whole<P> })[];
}
/** The library's own state is under '', the map's under 'map', and that of each plug-in under its name. `words`: the ids of all items,
 * when nothing is said. `only`: the commands of the plug-ins, when nothing is said */
export interface ProofOptions<P extends readonly Plugin[] = readonly Plugin[]> extends Omit<WalkOptions<P>, 'engine' | 'outside' | 'word' | 'always' | 'see'> {
  /** what must be so in every state: true, or what is wrong, in words */
  always?(state: Whole<P>, waits: readonly Waits[]): boolean | string | void;
  /** the part of the state that tells two apart. What is left out here must make no difference to the commands that are tried */
  see?(state: Whole<P>): unknown;
  /** what is on the map */
  items?: readonly Item[];
  /** how large the map is. A phone's, when nothing is said */
  window?: { w: number; h: number };
}
/** Every state, as in `zoom-atlas/graph`. The map is there and nobody sees it, and the eye is where it was sent last */
export function explore<const P extends readonly Plugin[]>(use: P, o?: ProofOptions<P>): Proof<P>;
export function fuzz<const P extends readonly Plugin[]>(use: P, o?: ProofOptions<P> & { seed?: number; steps?: number }): Fuzzed;
/** Is the help right, in every state? As `vouch` of `zoom-atlas/graph`: each hint can be done somewhere where it is given, and each example too */
export function vouch<const P extends readonly Plugin[]>(use: P, o?: ProofOptions<P>): { whole: boolean; wrong: string[] };
