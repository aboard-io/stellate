// Stellate 88 — Pure Music Theory Library TypeScript Contract (MIT)

/** A chord specification or symbol understood by Chords. */
export interface ChordSpec {
  readonly deg?: string;
  readonly root?: string;
  readonly q?: string;
  readonly inv?: number;
  readonly bass?: string;
  readonly bars?: number;
  readonly steps?: number;
}

/** Song key/scale context passed to theory helpers. */
export interface SongHarmonyContext {
  readonly key?: number;
  readonly scale?: string;
  readonly chords?: readonly ChordSpec[];
}

/** A chord entry in the chord library. */
export interface ChordLibraryEntry {
  readonly id?: string;
  readonly name: string;
  readonly text: string;
  readonly bars: number;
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
  readonly at: number;
  readonly unit: number;
  readonly voice: string;
  readonly rule: string;
  readonly text: string;
}

/** Whether the music passed the selected rules and the marks they produced. */
export interface CheckResult {
  readonly ok: boolean;
  readonly marks: readonly TheoryMark[];
}

/** Named theory rules and the sets that group them for checking. */
interface Rules {
  readonly RULES: Readonly<Record<string, string>>;
  readonly RULESETS: Readonly<Record<string, {
    readonly rules: readonly string[];
    readonly about: string;
  }>>;
}

/** A sequence of pattern notes for one voice. */
type Line = readonly PatternNote[];
/** Four ordered note lines for part writing. */
export type FourVoices = readonly [Line, Line, Line, Line];

/** The fixed melody and counterpoint line with optional species, key and scale. */
export interface CounterpointInput {
  readonly cf: Line;
  readonly cp: Line;
  readonly species?: number | string;
  readonly key?: number;
  readonly scale?: string;
}

/** A suggested pitch change at step s and the reason for it. */
export interface CounterpointMend {
  readonly s: number;
  readonly from: number;
  readonly to: number;
  readonly text: string;
}

/** A chord analysis returned by the harmony recognizer. */
export interface IdentifiedChord {
  readonly root: number;
  readonly q: string;
  readonly name: string;
  readonly inv: number;
}

/** Parsed phrase output from Phrase.read. */
export interface ReadPhraseResult {
  readonly notes: PatternNote[];
  readonly steps?: number;
  readonly ok: boolean;
  readonly error?: string;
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
  fifths(song: SongHarmonyContext): { readonly home: string; readonly exact: boolean };
  rootPc(chord: ChordSpec, song: SongHarmonyContext): number;
  diatonic(deg: string, song: SongHarmonyContext): string;
  spell(chord: ChordSpec, song: SongHarmonyContext, near?: number): number[];
  suggest(chord: ChordSpec, song: SongHarmonyContext, genre?: string): ChordSpec[];
};

/** Read a compact pattern into notes or write notes back as text. Use `name` to spell a MIDI pitch in a key. Names here use lowercase letters. */
export declare const Phrase: {
  readonly BAR: number;
  readonly SCALES: Readonly<Record<string, readonly number[]>>;
  read(text: string, opts?: { readonly key?: number; readonly scale?: string; readonly steps?: number }): ReadPhraseResult;
  write(notes: readonly PatternNote[], opts?: { readonly key?: number; readonly scale?: string; readonly steps?: number }): string;
  name(midi: number, key?: number, scale?: string | readonly number[]): string;
  pitch(name: string): number | null;
  scaleOf(key: number, scale?: string | readonly number[]): number[];
};

/** Compare cp against the given melody cf. Each mend corresponds to a mark. */
export declare const Counterpoint: Rules & {
  readonly SPECIES: readonly string[];
  check(input: CounterpointInput): CheckResult;
  verticals(cf: Line, cp: Line): readonly {
    readonly at: number;
    readonly iv: number;
    readonly kind: string;
  }[];
  mends(input: CounterpointInput): readonly (CounterpointMend | null)[];
};

/** Supply voices in bass, tenor, alto and soprano order. */
export declare const Harmony: Rules & {
  readonly VOICES: readonly string[];
  readonly RANGE: readonly (readonly number[])[];
  identify(notes: readonly number[], key?: number, scale?: string): IdentifiedChord | null;
  split(notes: Line, count: number): PatternNote[][];
  check(input: {
    readonly voices: readonly Line[];
    readonly rules?: string;
    readonly key?: number;
    readonly scale?: string;
  }): CheckResult;
};

/** A chord spanning l steps from step s, with its root and chord tones. */
export interface BassChord {
  readonly s: number;
  readonly l: number;
  readonly root: number;
  readonly tones: readonly number[];
  readonly name: string;
}

/** Check a bass line against timed chords and a selected rule set. */
export declare const Bass: Rules & {
  check(input: {
    readonly bass: Line;
    readonly chords: readonly BassChord[];
    readonly rules?: string;
    readonly key?: number;
    readonly scale?: string;
  }): CheckResult;
};

/** Check drum hits against rhythmic rules for a pattern of the given length and swing. */
export declare const Drums: Rules & {
  check(input: {
    readonly hits: readonly { s: number; n: number; v?: number }[];
    readonly rules?: string;
    readonly len?: number;
    readonly swing?: number;
  }): CheckResult;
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
    pattern: { readonly notes?: readonly PatternNote[]; readonly len?: number; readonly name?: string },
    opts?: { readonly title?: string; readonly key?: string; readonly meter?: string; readonly bpm?: number }
  ): string;
  abcToPattern(abc: string): { readonly notes: PatternNote[]; readonly len: number };
  engrave(abc: string, opts?: { readonly width?: number; readonly scale?: number }): EngravedScore;
};

/** One cellular automaton rule descriptor. */
export interface AutomataRule {
  readonly rule: string;
  readonly name: string;
  readonly family?: string;
}

/** Generate a repeatable sequence of cell grids from a rule and seed. Read a generation with `frame` and convert a grid to pattern notes with `notes`. */
export declare const Automata: {
  readonly RULES: readonly AutomataRule[];
  readonly FAMILIES: readonly (readonly string[])[];
  begin(opts: {
    readonly rule: string;
    readonly rows: number;
    readonly cols: number;
    readonly seed?: number;
    readonly fill?: number;
    readonly wrap?: boolean;
    readonly end?: string;
  }): {
    readonly rule: { readonly kind: string };
    readonly rows: number;
    readonly cols: number;
    frame(i: number): { readonly cells: Uint8Array; readonly loud: Uint8Array };
    length(): number;
  };
  notes(
    frame: { readonly loud: Uint8Array },
    rows: number,
    cols: number,
    opts: { v: number; most?: number; fresh?: boolean; join?: boolean; flat?: boolean }
  ): { c: number; r: number; len: number; v: number }[];
  nameOf(rule: string): string;
};
