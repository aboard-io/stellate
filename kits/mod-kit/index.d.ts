import type { Bar, Input } from '../shared/units.js';

import type { Command, Goal } from '../command-kit/index.js';

/** Waveform names in engine index order (frozen). */
export declare const LFO_SHAPES: readonly string[];
/** Source IDs for connecting a controller or signal to a parameter (frozen). */
export declare const MOD_SOURCES: readonly string[];

/** LFO settings passed to evaluateLfo. */
export interface LfoSpec {
  readonly shape?: number;
  readonly uni?: boolean | 0 | 1;
  readonly steps?: readonly number[];
}

/** A value at a bar position. The outgoing segment defaults to linear interpolation. */
export interface LanePoint {
  readonly bar: Input<Bar>;
  readonly val: number;
  readonly to?: 'LINEAR' | 'HOLD';
}

/** Options for createModPart. */
export interface ModPartOptions {
  readonly name?: string;
  readonly sources?: readonly string[];
  readonly targets?: readonly string[];
  readonly maxRoutes?: number;
}

/** State managed by createModPart. */
export interface ModPartState {
  routes: Array<{ src: string; dst: string; amt: number }>;
  lfos: Array<{ shape: number; rate: number; depth: number; uni: boolean }>;
  lanes: Record<string, LanePoint[]>;
}

/** Command-graph part returned by createModPart. */
export interface ModPart {
  name: string;
  state: ModPartState;
  commands: Record<string, Command<ModPartState>>;
}

/** Preview one fractional cycle position. Set uni for a 0..1 output instead of −1..1. Drawn steps use percent. */
export declare function evaluateLfo(lfo: LfoSpec, cycles: number): number;

/** Sample unsorted points without changing them. Last edit wins at a shared bar. Empty lanes return 0.5. */
export declare function evaluateLane(points: readonly LanePoint[], bar: Input<Bar>): number;

/** What people come to modulation to do, for `matchGoals` and `goalPaths`. Give the name of the part. */
export declare function modGoals(name?: string): readonly Goal[];
/** Create a command graph part for routes and automation. Amounts range from −100 to 100. */
export declare function createModPart(opts?: ModPartOptions): ModPart;
