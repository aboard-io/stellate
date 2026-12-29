/** Pitch spelling is independent of the interface language. */
export type NoteNamingMode = 'letter' | 'solfege' | 'german';

/** Language metadata from the Stellate Fluent catalog. */
export interface LocaleMeta {
  name: string;
  dir: 'ltr' | 'rtl';
  font: string;
  numerals: string;
  plurals: string[];
  words: boolean;
  files?: string[];
}

/** Layout policy for music in right-to-left interfaces. */
export interface LtrMusicalRules {
  readonly direction: 'ltr';
  readonly keepLtr: readonly string[];
  readonly mirrorControls: boolean;
  readonly isolateEmbeddedTokens: boolean;
  readonly noteNamingIsIndependent: boolean;
}

/** Named values supplied to a Fluent message. */
type Variables = Record<string, string | number | Date>;
/** Set a fixed or maximum decimal precision and show positive signs on request. */
type Digits = { places?: number; upTo?: number; sign?: boolean };

/** Format a Fluent message with English fallback. Unknown IDs are returned unchanged. */
export declare function t(id: string, args?: Variables): string;
/** Bind a live element to its translated label and attributes. */
export declare function el<T extends Element>(node: T, id: string, args?: Variables): T;
/** Build an object once and refresh its properties in place on language changes. */
export declare function table<T extends object>(factory: () => T): T;
/** Subscribe to language changes. Call the returned function to unsubscribe. */
export declare function onChange(fn: (code: string) => void): () => boolean;
/** Wait for the current translation load to finish, including a fallback to English. */
export declare function ready(): Promise<void>;
/** Change direction and number formatting now. Await ready() for text. Pass false to avoid saving. */
export declare function setLang(code: string, save?: boolean): string;
/** Match language tags in preference order, falling back to English. */
export declare function choose(choices: readonly string[]): string;
/** Read the active language code. */
export declare function lang(): string;
/** Read text direction. Use LTR_MUSICAL_RULES for the musical timeline. */
export declare function dir(): 'ltr' | 'rtl';
/** Check whether the English catalog contains a message value. */
export declare function has(id: string): boolean;
/** Format a number using the active language and Intl.NumberFormat options. */
export declare function number(n: number, options?: Intl.NumberFormatOptions): string;
/** Format a date or Unix time in milliseconds. */
export declare function date(d: number | Date, options?: Intl.DateTimeFormatOptions): string;
/** Join labels using the language's punctuation and conjunctions. */
export declare function list(values: string[], options?: Intl.ListFormatOptions): string;
/** Format a quantity with an Intl unit identifier such as "second". */
export declare function unit(n: number, unitName: string, options?: Intl.NumberFormatOptions): string;
/** Format percentage points. Pass 50 to display 50%. */
export declare function percent(n: number, options?: Intl.NumberFormatOptions): string;
/** Fallback counts keyed by language and message ID. */
export declare const missing: Map<string, number>;
/** Supported languages indexed by language tag. */
export declare const locales: Readonly<Record<string, LocaleMeta>>;
/** The shared Fluent runtime used by Stellate. */
export declare const L10n: {
  t: typeof t; el: typeof el; table: typeof table; onChange: typeof onChange;
  ready: typeof ready; setLang: typeof setLang; choose: typeof choose; lang: typeof lang;
  dir: typeof dir; has: typeof has; number: typeof number; date: typeof date;
  list: typeof list; unit: typeof unit; percent: typeof percent;
  missing: typeof missing; languages: typeof locales;
  fromSource(id: string, text: string): string;
  refresh(): void;
  stretch(text: string, rtl?: boolean): string;
};
/** Format audio labels. Hertz and milliseconds switch to kHz and seconds at 1000. */
export declare const Units:
  Record<'number' | 'percent' | 'db' | 'ms' | 'seconds' | 'semitones' | 'degrees', (n: number, how?: Digits) => string>
  & Record<'hz' | 'bpm' | 'cents' | 'metres' | 'bytes' | 'pan' | 'year', (n: number) => string>;

/** Note spellings used by the shared UI. The cde option uses letter names. */
type NoteSystem = 'cde' | 'solfege' | 'german';
/** Return true if a label fits in the available space. */
type Fits = (text: string) => boolean;
/** Time signature and optional rhythmic groups for a bar or repeating cycle. */
interface Meter {
  num: number;
  den: number;
  groups?: readonly number[];
  unmetered?: number;
  cycleName?: string;
  signs?: readonly string[];
  ends?: boolean;
}
/** Scale intervals in cents with an optional mapping from keys to scale degrees. */
interface Tuning {
  scale: readonly number[];
  map?: readonly (number | null)[];
  root?: number;
  keyed?: boolean;
  name?: string;
}

/** Shared UI helpers for notes, meters, words and line breaks. */
export declare const MusicLabels: {
  units: typeof Units;
  NOTE_SYSTEMS: readonly NoteSystem[];
  NOTE_SYSTEM_LABELS: Readonly<Record<NoteSystem, string>>;
  NOTE_TABLES: Readonly<Record<NoteSystem, readonly string[]>>;
  METER_PRESETS: readonly (Meter & { id: string; label(): string })[];
  noteName(pitch: number, withOctave?: boolean, track?: unknown): string;
  noteSystem(): NoteSystem;
  setNoteSystem(system: NoteSystem): NoteSystem;
  meterInfo(meter: Meter, stepsPerBar: number): {
    num: number; den: number; groups: number[]; total: number; cycleName: string;
    unmetered: boolean; label: string; shortLabel?: string;
    accents: { step: number; group: number; kind: string; len?: number }[];
  };
  /** Return null for standard equal temperament without a key map. */
  microtonalLabel(note: number, tuning: Tuning, baseKey: number): {
    label: string; degree: number; steps?: number; cents: number; offset: number;
    accidental: string; note?: string; unmapped: boolean; title?: string;
  } | null;
  sentence(text: string): string;
  hasCJK(text: string): boolean;
  segmentWords(text: string, locale?: string): string[];
  segmentGraphemes(text: string, locale?: string): string[];
  wrapLines(text: string, width: number, lines: number, measure: (text: string) => number,
    locale?: string): string[] & { over: boolean };
  nameIn(name: string, fits: Fits): string;
  wholeIn(list: readonly string[], fits: Fits, gap?: string): string;
};
/** Supported pitch spelling modes in menu order. */
export declare const NOTE_NAMING_MODES: readonly ['letter', 'solfege', 'german'];
/** Round a finite MIDI note to the nearest semitone. Middle C is C4. Nonfinite notes throw RangeError. */
export declare function formatPitchName(midi: number, mode?: NoteNamingMode, withOctave?: boolean): string;
/** Surfaces that keep increasing time and pitch from left to right. */
export declare const LTR_MUSICAL_RULES: LtrMusicalRules;
