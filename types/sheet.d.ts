// A sheet: what a thing says, as data. The library sets it at every size, in every theme, for every reader.

/** a name, its value, and the id of a thing to go to */
export type Fact = readonly [name: string, value: string, go?: string];
/** `parts` may be empty when there are facts, or an `about` */
export interface Sheet { name: string; about?: string; facts?: readonly Fact[]; parts: readonly Part[] }
/** A part has a name and one form */
export type Part = { name: string } & Form;
export type Form =
  | { facts: readonly Fact[] }
  | { table: { names: readonly string[]; right?: readonly boolean[]; rows: readonly (readonly string[])[] } }
  | { list: readonly string[] }
  | { text: string }
  /** how deep, name, note */
  | { tree: readonly (readonly [number, string, string?])[] }
  /** name, 0 to 1, what is said of it */
  | { bars: readonly (readonly [string, number, string])[] }
  /** a pattern in time: each row's cells are 0 to 1, `group` of them to a beat */
  | { steps: { group: number; rows: readonly (readonly [string, readonly number[]])[] } }
  | { grid: readonly (readonly [string, readonly string[]])[] }
  /** a line through [x, y], each 0 to 1, and what its ends are called */
  | { curve: { points: readonly (readonly [number, number])[]; from: string; to: string } }
  /** start, pitch, length */
  | { notes: readonly (readonly [number, number, number])[] }
  | { colors: readonly (readonly [string, string])[] };
