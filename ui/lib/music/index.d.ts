// Stellate 88 — Pure Music Theory Library TypeScript Contract (GPL-3.0-or-later)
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

export declare const Phrase: {
  BAR: number;
  SCALES: Record<string, number[]>;
  read(text: string, opts?: any): any;
  write(notes: any[], opts?: any): string;
  name(midi: number, key?: number, scale?: string | number[]): string;
  scaleOf(key: number, scale?: string | number[]): number[];
  [key: string]: any;
};

export declare const Counterpoint: {
  SPECIES: any;
  RULES: any;
  RULESETS: any;
  check(cantus: any[], line: any[], opts?: any): any;
  verticals(cantus: any[], line: any[]): any[];
  mends(cantus: any[], line: any[], opts?: any): any[];
  [key: string]: any;
};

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

export declare const Bass: Record<string, any>;
export declare const Drums: Record<string, any>;

export declare const Rhythm: {
  FEELS: string[];
  euclid(steps: number, pulses: number, rotate?: number): number[];
  metric(steps: number): number[];
  syncopated(steps: number): number[];
  fromHits(hits: number[], steps?: number): number[];
  [key: string]: any;
};

export declare const Abc: {
  patternToAbc(pattern: any, opts?: any): string;
  abcToPattern(abc: string, opts?: any): any;
  engrave(abc: string, opts?: any): any;
  [key: string]: any;
};

export declare const Automata: {
  RULES: any;
  FAMILIES: any;
  begin(opts: { rule: string; rows: number; cols: number; seed?: number; fill?: number; wrap?: boolean; end?: string }): { rule: any; rows: number; cols: number; frame(i: number): { cells: Uint8Array; loud: Uint8Array }; length(): number };
  notes(grid: any, opts?: any): any;
  nameOf(rule: string): string;
  [key: string]: any;
};
