// zoom-atlas/prove: headless state-space exploration and help verification for Atlas plugins.
import type { Item } from './data.js';
import type { Fuzzed, Graph, Slices, WalkOptions, Waits } from './graph.js';
import type { Plugin } from './plugin.js';
import type { State } from './shell.js';
export type { Broken, Fuzzed, Graph, Slices, Step } from './graph.js';
export { asItems } from './graph.js';

/** Combined state snapshot during exploration (`''` holds Atlas state; `'map'` holds selection and lock state). */
export type Whole<P extends readonly Plugin[] = readonly Plugin[]> = Slices<P> & {
  readonly '': Omit<State, 'plugins'>;
  readonly map: { readonly chosen: string | null; readonly lock: { readonly state: string; readonly id: string | null } };
};
/** Exploration result matching `zoom-atlas/graph`, typed with Atlas `Whole` state. */
export interface Proof<P extends readonly Plugin[] = readonly Plugin[]> extends Omit<Graph<P>, 'states'> {
  states: readonly (Omit<Graph['states'][number], 'state'> & { state: Whole<P> })[];
}
/** Exploration options. `words` defaults to all item IDs; `only` defaults to plugin commands. */
export interface ProofOptions<P extends readonly Plugin[] = readonly Plugin[]> extends Omit<WalkOptions<P>, 'engine' | 'outside' | 'word' | 'always' | 'see'> {
  /** Invariant checked in every reachable state. Return `true`/`undefined` when valid, or an error string. */
  always?(state: Whole<P>, waits: readonly Waits[]): boolean | string | void;
  /** Projection used for state deduplication. Omitted fields must not affect explored commands. */
  see?(state: Whole<P>): unknown;
  /** Items present on the headless map. */
  items?: readonly Item[];
  /** Simulated viewport size (defaults to phone dimensions). */
  window?: { w: number; h: number };
}
/** Exhaustively explore reachable states of the given plugins against a headless map model. */
export function explore<const P extends readonly Plugin[]>(use: P, o?: ProofOptions<P>): Proof<P>;
export function fuzz<const P extends readonly Plugin[]>(use: P, o?: ProofOptions<P> & { seed?: number; steps?: number }): Fuzzed;
/** Verify help metadata (hints, prerequisites, and examples) across all reachable states. */
export function vouch<const P extends readonly Plugin[]>(use: P, o?: ProofOptions<P>): { whole: boolean; wrong: string[] };
