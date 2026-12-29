import type { Command } from '../command-kit/index.js';

/** Waveform names in engine index order. */
export declare const LFO_SHAPES: readonly string[];
/** Source IDs for connecting a controller or signal to a parameter. */
export declare const MOD_SOURCES: readonly string[];

/** A value at a bar position. The outgoing segment defaults to linear interpolation. */
export interface LanePoint {
  bar: number;
  val: number;
  to?: 'LINEAR' | 'HOLD';
}

/** Preview one fractional cycle position. Set uni for a 0..1 output instead of −1..1. Drawn steps use percent. */
export declare function evaluateLfo(
  lfo: { shape?: number; uni?: boolean | number; steps?: readonly number[] },
  cycles: number
): number;

/** Sample unsorted points without changing them. Last edit wins at a shared bar. Empty lanes return 0.5. */
export declare function evaluateLane(points: readonly LanePoint[], bar: number): number;

/** Create a command graph part for routes and automation. Amounts range from −100 to 100. */
export declare function createModPart(opts?: {
  name?: string;
  sources?: string[];
  targets?: string[];
  maxRoutes?: number;
}): { name: string; state: {
  routes: Array<{ src: string; dst: string; amt: number }>;
  lfos: Array<{ shape: number; rate: number; depth: number; uni: boolean }>;
  lanes: Record<string, LanePoint[]>;
}; commands: Record<string, Command> };
