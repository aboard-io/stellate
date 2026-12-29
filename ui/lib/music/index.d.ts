// Stellate 88 — Pure Music Theory Library TypeScript Contract (MIT)
/**
 * Look up chord qualities, spell notes and suggest a following chord. Intervals count semitones from the root.
 *
 * @example
 * import { Chords } from './kits/music-kit/index.mjs'
 * Chords.intervals('MAJ7') // [0, 4, 7, 11]
 */
export declare const Chords: {
  QUALS: string[];
  DEGREES: string[];
  ROOTS: string[];
  LIBRARY: any[];
  intervals(quality: string): number[];
  qualityName(quality: string): string;
  fifths(signature: number): any;
  rootPc(chord: any, song?: any): number;
  diatonic(deg: string, song?: any): string;
  spellChord(chord: any, song?: any, near?: number[]): number[];
  suggest(chord: any, song?: any, genre?: string): any[];
  [key: string]: any;
};

/** Read a compact pattern into notes or write notes back as text. Use `name` to spell a MIDI pitch in a key. Names here use lowercase letters. */
export declare const Phrase: {
  BAR: number;
  SCALES: Record<string, number[]>;
  read(text: string, opts?: any): any;
  write(notes: any[], opts?: any): string;
  name(midi: number, key?: number, scale?: string | number[]): string;
  scaleOf(key: number, scale?: string | number[]): number[];
  [key: string]: any;
};

/** Check a second line against a given melody. Each mark identifies the step and voice where a rule was broken. Use `mends` to find possible edits. */
export declare const Counterpoint: {
  SPECIES: any;
  RULES: any;
  RULESETS: any;
  check(cantus: any[], line: any[], opts?: any): any;
  verticals(cantus: any[], line: any[]): any[];
  mends(cantus: any[], line: any[], opts?: any): any[];
  [key: string]: any;
};

/** Identify chords and check four voices for range, spacing, crossings and parallel motion. Supply the voices in bass, tenor, alto and soprano order. */
export declare const Harmony: {
  VOICES: any;
  RANGE: any;
  RULES: any;
  RULESETS: any;
  identify(notes: number[]): any;
  split(notes: any[]): any;
  check(voices: any, opts?: any): any;
  [key: string]: any;
};

/** Check a bass line against chord changes. Marks flag missing roots, weak notes on strong beats and leaps outside the chosen style. */
export declare const Bass: Record<string, any>;
/** Compare a pattern of drum hits with a groove. Marks identify the pad and step to revisit, including timing, accents and fills. */
export declare const Drums: Record<string, any>;

/** Generate evenly distributed pulses with `euclid`, or rank steps by their rhythmic weight. Pulse positions start at zero. A positive rotation turns the pattern left. */
export declare const Rhythm: {
  FEELS: string[];
  euclid(steps: number, pulses: number, rotate?: number): number[];
  metric(steps: number): number[];
  syncopated(steps: number): number[];
  fromHits(hits: number[], steps?: number): number[];
  [key: string]: any;
};

/** Convert between Stellate patterns and ABC notation. Use `engrave` to draw an SVG score and locate notes for pointer interaction. */
export declare const Abc: {
  patternToAbc(pattern: any, opts?: any): string;
  abcToPattern(abc: string, opts?: any): any;
  engrave(abc: string, opts?: any): any;
  [key: string]: any;
};

/** Generate a repeatable sequence of cell grids from a rule and seed. Read a generation with `frame` and convert a grid to pattern notes with `notes`. */
export declare const Automata: {
  RULES: any;
  FAMILIES: any;
  begin(opts: { rule: string; rows: number; cols: number; seed?: number; fill?: number; wrap?: boolean; end?: string }): { rule: any; rows: number; cols: number; frame(i: number): { cells: Uint8Array; loud: Uint8Array }; length(): number };
  notes(grid: any, opts?: any): any;
  nameOf(rule: string): string;
  [key: string]: any;
};
