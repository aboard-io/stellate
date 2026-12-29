// Stellate 88 — Pure Music Theory Library TypeScript Contract (MIT)

/** A chord specification or symbol understood by Chords. */
export interface ChordSpec {
  readonly deg?: string;
  readonly root?: number | string;
  readonly qual?: string;
  readonly inv?: number;
  readonly bass?: number | string;
  readonly bars?: number;
  readonly steps?: number;
}

/** Song key/scale context passed to theory helpers. */
export interface SongHarmonyContext {
  readonly key?: number;
  readonly scale?: string | readonly number[];
  readonly chords?: readonly ChordSpec[];
}

/** A chord entry in the chord library. */
export interface ChordLibraryEntry {
  readonly id?: string;
  readonly name: string;
  readonly chords: readonly (string | ChordSpec)[];
  readonly about?: string;
}

/** A musical note event in a pattern. */
export interface PatternNote {
  readonly s: number;
  readonly n: number;
  readonly l: number;
  readonly v?: number;
}

/** A rule violation or diagnostic mark from Counterpoint, Harmony, Bass, or Drums. */
export interface TheoryMark {
  readonly step?: number;
  readonly bar?: number;
  readonly voice?: number | string;
  readonly rule: string;
  readonly severity?: 'error' | 'warn' | 'info' | string;
  readonly message?: string;
}

/** A candidate repair returned by Counterpoint.mends. */
export interface CounterpointMend {
  readonly step: number;
  readonly from: number;
  readonly to: number;
  readonly clears: number;
  readonly label?: string;
}

/** Four-part voice lines in bass, tenor, alto, soprano order. */
export interface FourVoices {
  readonly bass?: readonly PatternNote[];
  readonly tenor?: readonly PatternNote[];
  readonly alto?: readonly PatternNote[];
  readonly soprano?: readonly PatternNote[];
}

/** Identified chord name and intervals from Harmony.identify. */
export interface IdentifiedChord {
  readonly root: number;
  readonly quality: string;
  readonly name: string;
  readonly intervals: readonly number[];
}

/** Parsed phrase output from Phrase.read. */
export interface ReadPhraseResult {
  readonly notes: PatternNote[];
  readonly steps?: number;
  readonly errors?: readonly string[];
}

/** Engraved ABC score SVG result. */
export interface EngravedScore {
  readonly svg: string;
  readonly notes?: readonly { readonly x: number; readonly y: number; readonly step?: number; readonly pitch?: number }[];
}

/**
 * Look up chord qualities, spell notes and suggest a following chord. Intervals count semitones from the root.
 *
 * @example
 * import { Chords } from './kits/music-kit/index.mjs'
 * Chords.intervals('MAJ7') // [0, 4, 7, 11]
 */
export declare const Chords: {
  readonly QUALS: readonly string[];
  readonly DEGREES: readonly string[];
  readonly ROOTS: readonly string[];
  readonly LIBRARY: readonly ChordLibraryEntry[];
  intervals(quality: string): number[];
  qualityName(quality: string): string;
  fifths(signature: number): { readonly key: number; readonly sharps: number; readonly flats: number; readonly name: string };
  rootPc(chord: string | ChordSpec, song?: SongHarmonyContext): number;
  diatonic(deg: string, song?: SongHarmonyContext): string;
  spellChord(chord: string | ChordSpec, song?: SongHarmonyContext, near?: readonly number[]): number[];
  suggest(chord: string | ChordSpec, song?: SongHarmonyContext, genre?: string): ChordSpec[];
};

/** Read a compact pattern into notes or write notes back as text. Use `name` to spell a MIDI pitch in a key. Names here use lowercase letters. */
export declare const Phrase: {
  readonly BAR: number;
  readonly SCALES: Readonly<Record<string, readonly number[]>>;
  read(text: string, opts?: { readonly key?: number; readonly scale?: string | readonly number[]; readonly steps?: number }): ReadPhraseResult;
  write(notes: readonly PatternNote[], opts?: { readonly key?: number; readonly scale?: string | readonly number[]; readonly steps?: number }): string;
  name(midi: number, key?: number, scale?: string | readonly number[]): string;
  pitch(name: string): number | null;
  scaleOf(key: number, scale?: string | readonly number[]): number[];
};

/** Check a second line against a given melody. Each mark identifies the step and voice where a rule was broken. Use `mends` to find possible edits. */
export declare const Counterpoint: {
  readonly SPECIES: Readonly<Record<string, string | number>>;
  readonly RULES: readonly { readonly id: string; readonly name?: string; readonly about?: string }[];
  readonly RULESETS: Readonly<Record<string, readonly string[]>>;
  check(
    cantus: readonly PatternNote[],
    line: readonly PatternNote[],
    opts?: { readonly species?: number; readonly ruleset?: string; readonly key?: number; readonly scale?: string | readonly number[] }
  ): readonly TheoryMark[];
  verticals(cantus: readonly PatternNote[], line: readonly PatternNote[]): readonly { readonly step: number; readonly cantus: number; readonly line: number; readonly interval: number }[];
  mends(
    cantus: readonly PatternNote[],
    line: readonly PatternNote[],
    opts?: { readonly species?: number; readonly ruleset?: string; readonly key?: number; readonly scale?: string | readonly number[] }
  ): readonly CounterpointMend[];
};

/** Identify chords and check four voices for range, spacing, crossings and parallel motion. Supply the voices in bass, tenor, alto and soprano order. */
export declare const Harmony: {
  readonly VOICES: readonly string[];
  readonly RANGE: Readonly<Record<string, readonly [number, number]>>;
  readonly RULES: readonly { readonly id: string; readonly name?: string; readonly about?: string }[];
  readonly RULESETS: Readonly<Record<string, readonly string[]>>;
  identify(notes: readonly number[]): IdentifiedChord | null;
  split(notes: readonly PatternNote[]): FourVoices;
  check(
    voices: FourVoices | readonly (readonly PatternNote[])[],
    opts?: { readonly ruleset?: string; readonly key?: number; readonly scale?: string | readonly number[] }
  ): readonly TheoryMark[];
};

/** Check a bass line against chord changes. Marks flag missing roots, weak notes on strong beats and leaps outside the chosen style. */
export declare const Bass: {
  readonly RULES?: readonly { readonly id: string; readonly name?: string }[];
  readonly RULESETS?: Readonly<Record<string, readonly string[]>>;
  check(
    notes: readonly PatternNote[],
    chords: readonly (string | ChordSpec)[],
    opts?: { readonly ruleset?: string; readonly key?: number; readonly scale?: string | readonly number[] }
  ): readonly TheoryMark[];
};

/** Compare a pattern of drum hits with a groove. Marks identify the pad and step to revisit, including timing, accents and fills. */
export declare const Drums: {
  readonly RULES?: readonly { readonly id: string; readonly name?: string }[];
  readonly RULESETS?: Readonly<Record<string, readonly string[]>>;
  check(
    hits: readonly PatternNote[],
    opts?: { readonly ruleset?: string; readonly steps?: number; readonly feel?: string }
  ): readonly TheoryMark[];
};

/** Generate evenly distributed pulses with `euclid`, or rank steps by their rhythmic weight. Pulse positions start at zero. A positive rotation turns the pattern left. */
export declare const Rhythm: {
  readonly FEELS: readonly string[];
  euclid(steps: number, pulses: number, rotate?: number): number[];
  metric(steps: number): number[];
  syncopated(steps: number): number[];
  fromHits(hits: readonly number[], steps?: number): number[];
};

/** Convert between Stellate patterns and ABC notation. Use `engrave` to draw an SVG score and locate notes for pointer interaction. */
export declare const Abc: {
  patternToAbc(
    pattern: { readonly notes?: readonly PatternNote[]; readonly steps?: number; readonly name?: string },
    opts?: { readonly title?: string; readonly key?: string; readonly meter?: string; readonly bpm?: number }
  ): string;
  abcToPattern(abc: string, opts?: { readonly stepsPerBar?: number }): { readonly notes: PatternNote[]; readonly steps: number };
  engrave(abc: string, opts?: { readonly width?: number; readonly scale?: number }): EngravedScore;
};

/** One cellular automaton rule descriptor. */
export interface AutomataRule {
  readonly id: string;
  readonly name: string;
  readonly family?: string;
}

/** Generate a repeatable sequence of cell grids from a rule and seed. Read a generation with `frame` and convert a grid to pattern notes with `notes`. */
export declare const Automata: {
  readonly RULES: readonly AutomataRule[];
  readonly FAMILIES: readonly string[];
  begin(opts: {
    readonly rule: string;
    readonly rows: number;
    readonly cols: number;
    readonly seed?: number;
    readonly fill?: number;
    readonly wrap?: boolean;
    readonly end?: string;
  }): {
    readonly rule: AutomataRule;
    readonly rows: number;
    readonly cols: number;
    frame(i: number): { readonly cells: Uint8Array; readonly loud: Uint8Array };
    length(): number;
  };
  notes(
    grid: { readonly cells: Uint8Array; readonly loud?: Uint8Array; readonly rows?: number; readonly cols?: number },
    opts?: { readonly scale?: readonly number[]; readonly root?: number; readonly steps?: number }
  ): PatternNote[];
  nameOf(rule: string): string;
};
