/** Pitch spelling is independent of the interface language. */
export type NoteNamingMode = 'letter' | 'solfege' | 'german';

/** Language metadata from the Stellate Fluent catalog. */
export interface LocaleMeta {
  readonly name: string;
  readonly dir: 'ltr' | 'rtl';
  readonly font: string;
  readonly numerals: string;
  readonly plurals: readonly string[];
  readonly words: boolean;
  readonly files?: readonly string[];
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
export type MessageVariables = Readonly<Record<string, string | number | Date>>;
/** Set a fixed or maximum decimal precision and show positive signs on request. */
export interface UnitDigits {
  readonly places?: number;
  readonly upTo?: number;
  readonly sign?: boolean;
}

/** Format a Fluent message with English fallback. Unknown IDs are returned unchanged. */
export declare function t(id: string, args?: MessageVariables): string;
/** Bind a live element to its translated label and attributes. */
export declare function el<T extends Element>(node: T, id: string, args?: MessageVariables): T;
/** Build a plain record once and refresh its properties in place on language changes. */
export declare function table<T extends Record<string, unknown>>(factory: () => T): T;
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
export declare function list(values: readonly string[], options?: Intl.ListFormatOptions): string;
/** Format a quantity with an Intl unit identifier such as "second". */
export declare function unit(n: number, unitName: string, options?: Intl.NumberFormatOptions): string;
/** Format percentage points. Pass 50 to display 50%. */
export declare function percent(n: number, options?: Intl.NumberFormatOptions): string;
/** Fallback counts keyed by language and message ID. */
export declare const missing: Map<string, number>;
/** Supported languages indexed by language tag (readonly). */
export declare const locales: Readonly<Record<string, LocaleMeta>>;

/** The shared Fluent runtime used by Stellate. */
export interface L10nRuntime {
  readonly t: typeof t;
  readonly el: typeof el;
  readonly table: typeof table;
  readonly onChange: typeof onChange;
  readonly ready: typeof ready;
  readonly setLang: typeof setLang;
  readonly choose: typeof choose;
  readonly lang: typeof lang;
  readonly dir: typeof dir;
  readonly has: typeof has;
  readonly number: typeof number;
  readonly date: typeof date;
  readonly list: typeof list;
  readonly unit: typeof unit;
  readonly percent: typeof percent;
  readonly missing: typeof missing;
  readonly languages: typeof locales;
  fromSource(id: string, text: string): string;
  refresh(): void;
  stretch(text: string, rtl?: boolean): string;
}

/** The shared Fluent runtime used by Stellate. */
export declare const L10n: L10nRuntime;

/** Format audio labels. Hertz and milliseconds switch to kHz and seconds at 1000. */
export type UnitsFormatter = Readonly<
  Record<'number' | 'percent' | 'db' | 'ms' | 'seconds' | 'semitones' | 'degrees', (n: number, how?: UnitDigits) => string>
  & Record<'hz' | 'bpm' | 'cents' | 'metres' | 'bytes' | 'pan' | 'year', (n: number) => string>
>;

/** Format audio labels. Hertz and milliseconds switch to kHz and seconds at 1000. */
export declare const Units: UnitsFormatter;

/** Note spellings used by the shared UI. The cde option uses letter names. */
export type NoteSystem = 'cde' | 'solfege' | 'german';
/** Return true if a label fits in the available space. */
export type FitsPredicate = (text: string) => boolean;
/** Time signature and optional rhythmic groups for a bar or repeating cycle. */
export interface MeterSpec {
  readonly num: number;
  readonly den: number;
  readonly groups?: readonly number[];
  readonly unmetered?: number;
  readonly cycleName?: string;
  readonly signs?: readonly string[];
  readonly ends?: boolean;
}
/** Scale intervals in cents with an optional mapping from keys to scale degrees. */
export interface TuningSpec {
  readonly scale: readonly number[];
  readonly map?: readonly (number | null)[];
  readonly root?: number;
  readonly keyed?: boolean;
  readonly name?: string;
}

/** Shared UI helpers for notes, meters, words and line breaks. */
export interface MusicLabelsRuntime {
  readonly units: UnitsFormatter;
  readonly NOTE_SYSTEMS: readonly NoteSystem[];
  readonly NOTE_SYSTEM_LABELS: Readonly<Record<NoteSystem, string>>;
  readonly NOTE_TABLES: Readonly<Record<NoteSystem, readonly string[]>>;
  readonly METER_PRESETS: readonly (MeterSpec & { readonly id: string; label(): string })[];
  noteName(pitch: number, withOctave?: boolean, track?: unknown): string;
  noteSystem(): NoteSystem;
  setNoteSystem(system: NoteSystem): NoteSystem;
  meterInfo(meter: MeterSpec, stepsPerBar: number): {
    readonly num: number;
    readonly den: number;
    readonly groups: number[];
    readonly total: number;
    readonly cycleName: string;
    readonly unmetered: boolean;
    readonly label: string;
    readonly shortLabel?: string;
    readonly accents: { readonly step: number; readonly group: number; readonly kind: string; readonly len?: number }[];
  };
  /** Return null for standard equal temperament without a key map. */
  microtonalLabel(note: number, tuning: TuningSpec, baseKey: number): {
    readonly label: string;
    readonly degree: number;
    readonly steps?: number;
    readonly cents: number;
    readonly offset: number;
    readonly accidental: string;
    readonly note?: string;
    readonly unmapped: boolean;
    readonly title?: string;
  } | null;
  sentence(text: string): string;
  hasCJK(text: string): boolean;
  segmentWords(text: string, locale?: string): string[];
  segmentGraphemes(text: string, locale?: string): string[];
  wrapLines(text: string, width: number, lines: number, measure: (text: string) => number,
    locale?: string): string[] & { readonly over: boolean };
  nameIn(name: string, fits: FitsPredicate): string;
  wholeIn(list: readonly string[], fits: FitsPredicate, gap?: string): string;
}

/** Shared UI helpers for notes, meters, words and line breaks. */
export declare const MusicLabels: MusicLabelsRuntime;
/** Supported pitch spelling modes in menu order (frozen). */
export declare const NOTE_NAMING_MODES: readonly ['letter', 'solfege', 'german'];
/** Round a finite MIDI note to the nearest semitone. Middle C is C4. Invalid values throw KitRangeError or KitTypeError. */
export declare function formatPitchName(midi: number, mode?: NoteNamingMode, withOctave?: boolean): string;
/** Surfaces that keep increasing time and pitch from left to right (frozen). */
export declare const LTR_MUSICAL_RULES: LtrMusicalRules;
