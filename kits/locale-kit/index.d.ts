export type NoteNamingMode = 'letter' | 'solfege' | 'german';

export interface LocaleMeta {
  name: string;
  dir: 'ltr' | 'rtl';
  font: string;
  numerals: string;
  plurals: string[];
  words: boolean;
  files?: string[];
}

export interface LtrMusicalRules {
  readonly direction: 'ltr';
  readonly keepLtr: readonly string[];
  readonly mirrorControls: boolean;
  readonly isolateEmbeddedTokens: boolean;
  readonly noteNamingIsIndependent: boolean;
}

export declare function t(id: string, args?: Record<string, string | number>): string;
export declare function el(node: Element | null, id: string, args?: Record<string, string | number>): void;
export declare function table<T extends object>(factory: () => T): T;
export declare function onChange(fn: (code: string) => void): () => boolean;
export declare function ready(): Promise<void>;
export declare function setLang(code: string, save?: boolean): string;
export declare function choose(choices: string[]): string;
export declare function lang(): string;
export declare function dir(): 'ltr' | 'rtl';
export declare function has(id: string): boolean;
export declare function number(n: number, options?: Intl.NumberFormatOptions): string;
export declare function date(d: number | Date, options?: Intl.DateTimeFormatOptions): string;
export declare function list(values: string[], options?: Intl.ListFormatOptions): string;
export declare function unit(n: number, unitName: string, options?: Intl.NumberFormatOptions): string;
export declare function percent(n: number, options?: Intl.NumberFormatOptions): string;
export declare const missing: Map<string, unknown>;
export declare const locales: Readonly<Record<string, LocaleMeta>>;
export declare const L10n: Record<string, any>;
export declare const Units: Record<string, any>;
export declare const MusicLabels: Record<string, any>;
export declare const NOTE_NAMING_MODES: readonly ['letter', 'solfege', 'german'];
export declare function formatPitchName(midi: number, mode?: NoteNamingMode, withOctave?: boolean): string;
export declare const LTR_MUSICAL_RULES: LtrMusicalRules;
