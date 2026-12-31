import type { MidiNote } from '../music-kit/index.js';

/** One prediction per input note, in input order. */
export interface Gesture {
  /** Signed displacement in sixteenth notes, up to 256 either way. */
  readonly shift: number;
  /** Additive MIDI velocity change, -127 to 127. */
  readonly gain: number;
  /** Positive duration multiplier up to 8. */
  readonly hold: number;
}
/** A copy of the input note with interpreted start, duration and velocity. */
export type Played<T> = Omit<T,'s'|'l'|'v'> & {s:number; l:number; v?:number};
/**
 * Supply structured-cloneable notes with absolute sixteenth-note s (>=0), positive l,
 * MIDI n and optional v (1..127, default 100). Use fractional s instead of stored offsets.
 * Returns an owned copy in score order. Amount 0..1 blends from the untouched score.
 * Round velocity to nearest and clamp to 1..127. Clamp starts at zero and trim
 * releases before a later re-strike. Invalid input throws a typed SDK error.
 */
export declare function interpret<T extends MidiNote>(
  notes: readonly T[], plan: readonly Gesture[], amount?: number
): Played<T>[];
export * from './qanun.js';
