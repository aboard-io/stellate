/** One hit. s is a zero-based sixteenth, o its offset in hundredths,
 * n a zero-based index into rows, v a MIDI velocity (1–127). */
export interface CycleHit { s: number; o: number; n: number; v: number; word?: string }
/** A repeating rhythmic cycle with pulse groupings and drum-row hit events. */
export interface Cycle {
  id: string;
  name: string;
  /** Duration in sixteenths. */
  steps: number;
  /** Group lengths in pulses. */
  groups: number[];
  /** Number of sixteenths per pulse. */
  step: number;
  rows: string[];
  hits: CycleHit[];
}
/** Resolve a rhythm shelf id, or an Arabic short name such as "maqsum".
 * Returns an independent copy. Unknown rhythms throw KitTypeError. */
export declare function cycle(id: string): Cycle;

/** A new passage of 1–256 bars, or a return to a previous zero-based section index.
 * Omit cycle to reserve time without a percussion part. */
export type FormPart = { readonly name: string } & (
  | { readonly bars: number; readonly cycle?: string; readonly repeat?: never }
  | { readonly repeat: number; readonly bars?: never; readonly cycle?: never }
);
/** Arranged section returned by form(), with absolute start time and relative cycle hits. */
export interface FormSection {
  name: string;
  bars: number;
  /** Zero-based original section index, including for repeated returns. */
  source: number;
  /** Absolute start and duration in sixteenths. */
  start: number;
  steps: number;
  /** Null in unmeasured passages. */
  cycle: Cycle | null;
  /** Hit times are relative to this section. */
  hits: CycleHit[];
}
/** Arrange 1–1024 passages in a common meter of 1–128 sixteenths per bar
 * (default 16 for 4/4). Up to 65,536 total steps. Whole cycles may span
 * multiple bars. Returns fresh sections and hits, including on repeats.
 * Throws a typed SDK error on partial cycles or invalid input. */
export declare function form(parts: readonly FormPart[], stepsPerBar?: number): {
  steps: number; sections: FormSection[];
};
