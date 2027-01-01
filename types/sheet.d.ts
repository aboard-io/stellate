// Declarative Sheet data rendered consistently across screen sizes, themes, and renderers.

/** Key-value fact tuple with an optional target item ID for navigation. */
export type Fact = readonly [name: string, value: string, go?: string];
/** Structured preview document. `parts` may be empty when `facts` or `about` is populated. */
export interface Sheet { name: string; about?: string; facts?: readonly Fact[]; parts: readonly Part[] }
/** A named section within a Sheet. */
export type Part = { name: string } & Form;
export type Form =
  | { facts: readonly Fact[] }
  | { table: { names: readonly string[]; right?: readonly boolean[]; rows: readonly (readonly string[])[] } }
  | { list: readonly string[] }
  | { text: string }
  /** Hierarchical rows: `[depth, label, optionalNote]`. */
  | { tree: readonly (readonly [number, string, string?])[] }
  /** Proportional horizontal bars: `[label, fraction 0..1, displayValue]`. */
  | { bars: readonly (readonly [string, number, string])[] }
  /** Step-sequencer pattern: rows of `[label, velocities 0..1]` grouped by beat. */
  | { steps: { group: number; rows: readonly (readonly [string, readonly number[]])[] } }
  | { grid: readonly (readonly [string, readonly string[]])[] }
  /** Normalized line plot `[x, y]` in `[0, 1]` with endpoint labels. */
  | { curve: { points: readonly (readonly [number, number])[]; from: string; to: string } }
  /** Musical note events: `[start, pitch, duration]`. */
  | { notes: readonly (readonly [number, number, number])[] }
  | { colors: readonly (readonly [string, string])[] };
