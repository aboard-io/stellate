// STELLATE 88: shared declarations for ui/generators/*.js

type GenRng = () => number;
type GenWeighted<T extends string = string> = T | Record<string, number>;
type GenCellSet = { a: number[]; b: number[]; c: number[]; d: number[]; [key: string]: number[] | undefined };

interface GenBarNote {
  at: number;
  len: number;
  deg: number;
  o?: number;
  next?: number;
  single?: number;
  alt?: number;
  w?: string;
  exact?: number;
}

interface GenEventNote {
  s: number;
  n: number;
  l: number;
  v: number;
  o?: number;
  a?: number;
  g?: number;
  p?: number;
  c?: number;
  r?: number;
  tune?: number;
  hush?: number;
}

interface GenSection {
  role: string;
  start: number;
  bars: number;
  label?: string;
  nth?: number;
  inner?: boolean;
  with?: string[];
  calls?: string[];
  tempo?: number | number[];
  into?: string | number;
  own?: {
    key?: number;
    chords?: unknown;
    lead?: string[];
  };
}

interface GenHarmonyBar {
  r: number;
  r2: number;
  split?: boolean;
  pc: number[];
  pc2?: number[];
  mode: number[];
  a?: unknown;
  q?: unknown;
  a2?: unknown;
  q2?: unknown;
}

interface GenSubVar {
  notes?: GenEventNote[];
}

interface GenSub {
  s: number;
  len: number;
  lo: number;
  hi: number;
  vars: GenSubVar[];
}

interface GenPattern {
  notes?: GenEventNote[];
  subs?: GenSub[];
}

type GenFieldKind = 'percent' | 'pair' | 'degrees' | 'cells' | 'figures' | 'phrases' | 'words' | 'style';
type GenFieldDef = readonly [GenFieldKind, string, (readonly [number, number] | Record<string, unknown>)?];

interface GenRhythmParams {
  bar?: number;
  notes?: [number, number];
  rhythms?: number[][];
  triplets?: number;
}

interface GenPlace {
  seed: string;
  N: number;
  BT: number;
  starts: number[];
  steady?: boolean;
}

interface GenRhythmChar {
  offbeat: number;
  full: number;
  change?: number;
}

interface GenModel<TParams extends Record<string, unknown>, TPlace, TOut> {
  name: string;
  STYLES: Record<string, Partial<TParams> & { about?: string; bar?: number }>;
  FIELDS: Record<string, GenFieldDef>;
  PLAIN: TParams;
  params(m: Partial<TParams> & { style?: string } | null | undefined, N: number): TParams;
  check(name: string, v: unknown, N: number): string;
  compose(m: Partial<TParams> & { style?: string } | null | undefined, place: TPlace): TOut;
}

interface TheoryShelfRecord {
  king?: number;
  rests?: number[];
  phrases?: number[][];
  id: string;
  name: string;
  kind: string;
  steps?: number[];
  keys?: number[];
  period?: number;
  pulses?: number;
  groups?: number[];
  step?: number;
  triple?: boolean;
  ends?: boolean;
  tempo?: number;
  hands?: string[];
  strokes?: string;
  hits?: Record<string, string[]>;
  lines?: Record<string, string>;
  late?: Record<string, number[]>;
  kit?: { name: string; from: string; level: number; by?: number }[];
}

interface S88TheoryShelfApi {
  list: TheoryShelfRecord[];
  get(id: string | undefined): TheoryShelfRecord | null;
}

interface S88L10nApi {
  card(id: string, fallback: string): string;
  t(id: string, vars?: Record<string, string | number | undefined>): string;
}

interface S88StylesApi {
  bassline: Record<string, Record<string, unknown>>;
  beat: Record<string, Record<string, unknown>>;
  comping: Record<string, Record<string, unknown>>;
  melody: Record<string, Record<string, unknown>>;
  flow: Record<string, Record<string, unknown>>;
}

interface S88GeneratorsApi {
  dice(name: string): GenRng;
  pick<T>(r: GenRng, list: ReadonlyArray<readonly [T, number]>): T;
  some(v: unknown, other?: string): Array<[string, number]>;
  one<T>(r: GenRng, l: readonly T[]): T;
  isMap(v: unknown): v is Record<string, unknown>;
  generator<TParams extends Record<string, unknown>, TPlace, TOut, TMore extends Record<string, unknown>>(
    name: string,
    spec: {
      STYLES: Record<string, Partial<TParams> & { about?: string; bar?: number }>;
      FIELDS: Record<string, GenFieldDef>;
      PLAIN: TParams;
      compose(m: Partial<TParams> & { style?: string } | null | undefined, place: TPlace): TOut;
    } & TMore
  ): GenModel<TParams, TPlace, TOut> & TMore;
  cells(T: GenRhythmParams, C: GenRhythmChar, c: GenPlace, name: string): GenCellSet;
  threes(r: GenRng, cell: number[], c: Pick<GenPlace, 'N' | 'BT'>, how: number): number[];
  thick(r: GenRng, cell: number[], c: Pick<GenPlace, 'N' | 'BT'>, by: number): number[];
  thin(cell: number[], c: Pick<GenPlace, 'N' | 'starts'>, keep: number): number[];
  textOf(bars: ReadonlyArray<ReadonlyArray<GenBarNote>>, N: number): string;
}

interface S88ScalesApi {
  NAMED: Record<string, number[]>;
  IDS: Record<string, string>;
  WAITING: Record<string, number[]>;
  record(id: string | null | undefined): { id?: string; name: string; kind: string; steps: number[]; keys?: number[]; period?: number } | null;
  on(id: string | null | undefined): string;
  steps(id: string | null | undefined): number[] | null;
  keys(id: string | null | undefined): number[] | null;
  tuning(id: string | null | undefined): unknown;
  label(id: string | null | undefined): string;
  check(v: unknown): string;
  idOf(v: string | number[]): string;
  wordOf(id: string | null | undefined): string | number[] | null | undefined;
  exact(id: string | null | undefined): number[] | null;
}

type GenNeck = readonly [readonly number[], number];

interface S88EnsembleApi {
  COURSES: Record<string, GenNeck>;
  offBeats(p: GenPattern, kit?: boolean): void;
  hushed(p: GenPattern): Set<number> | null;
  secAt(secs: readonly GenSection[], b: number): GenSection;
  looped(bars: ReadonlyArray<GenEventNote[] | undefined>, secs: readonly GenSection[], steps: number, N: number): GenEventNote[][];
  strummed(bars: Array<GenEventNote[] | undefined>, N: number): number;
  chopped(bars: ReadonlyArray<GenEventNote[] | undefined>, often: number, seed: string, BT: number, N: number): GenEventNote[][];
  rebarred(bars: ReadonlyArray<GenEventNote[] | undefined>, of: { N: number; T: number }, into: { N: number; T: number }, count: number): GenEventNote[][];
  moved(bars: Array<GenEventNote[] | undefined>, s: GenSection, by: number, range: readonly [number, number]): void;
  leading(secs: readonly GenSection[], b: number): string;
  handed(tune: ReadonlyArray<GenEventNote[] | undefined>, secs: readonly GenSection[], name: string, range: readonly [number, number]): Array<GenEventNote[] | null> | null;
  varied(c: { seed: string; bars: ReadonlyArray<GenEventNote[] | undefined>; N: number; BT: number; scale: readonly number[]; key: number; range: readonly [number, number] }): GenEventNote[][];
  timeline(bars: ReadonlyArray<GenEventNote[] | undefined>, t: { steps?: readonly number[]; follow?: number }, c: { seed: string; N: number; BT: number }): GenEventNote[][];
  replying(turns: readonly [number, number] | null | undefined, secs: readonly GenSection[], b: number): boolean;
  refrain(c: {
    seed: string;
    bars: ReadonlyArray<GenEventNote[] | undefined>;
    secs: readonly GenSection[];
    N: number;
    BT: number;
    starts: readonly number[];
    key: number;
    scale: readonly number[];
    range: readonly [number, number];
    turns?: readonly [number, number] | null;
    seat?: string;
    hook?: ReadonlyArray<ReadonlyArray<GenBarNote>> | null;
    made?: ReadonlyArray<GenEventNote[]> | null;
  }): GenEventNote[][];
  seated(bars: GenEventNote[][], secs: readonly GenSection[], name: string): GenEventNote[][];
  calling(bars: Array<GenEventNote[] | undefined>, secs: readonly GenSection[], name: string): void;
  pace(secs: readonly GenSection[]): Array<[number, number]> | null;
  leadsIn(ratio: number): boolean;
  ringing(c: { hands: Array<Array<GenEventNote[] | undefined>>; sound: string; N: number; strums?: boolean; chord(bar: number, step: number): number[] }): number;
  stopped(neck: GenNeck | null | undefined, n: number, hand?: number): { string: number; fret: number };
  fingered(neck: GenNeck, notes: readonly number[], hand?: number): Array<number | null>;
  strung(sound: string): GenNeck | null;
}

interface S88CompanySeat {
  role: 'DRUMS' | 'BASS' | 'KEYS' | 'LEAD';
  plays: string;
  pan: number;
  level: number;
  sound: string;
  readonly about: string;
}

interface S88CompanyApi {
  SEATS: Record<string, S88CompanySeat>;
  WAYS: Record<'DRUMS' | 'BASS' | 'KEYS' | 'LEAD', Record<string, string>>;
  compose(role: string, plays: string, c: {
    seed: string;
    bars: Array<Array<GenEventNote[] | undefined>>;
    secs: readonly GenSection[];
    total: number;
    N: number;
    BT: number;
    starts: readonly number[];
    key: number;
    scale: readonly number[];
    chords: ReadonlyArray<readonly [readonly number[], readonly number[]]>;
    range: readonly [number, number];
    seat?: string;
    timeline?: { steps?: readonly number[]; follow?: number } | null;
    turns?: readonly [number, number] | null;
    soloing?: ReadonlyArray<GenEventNote[] | undefined> | null;
    hook?: ReadonlyArray<ReadonlyArray<GenBarNote>> | null;
    pattern?: { lanes: Record<string, ReadonlyArray<{ at: number; chance?: number; hard?: boolean }>>; bars?: number } | null;
  }): GenEventNote[][];
}

interface S88ReturnsContext {
  N: number;
  BT: number;
  starts: readonly number[];
  key: number;
  scale: readonly number[];
  H: GenHarmonyBar[];
  secs: readonly GenSection[];
  range(m: number): readonly [number, number];
  ms: number;
  company(way: string, bars: GenEventNote[][][], range: readonly [number, number]): Array<GenEventNote[] | undefined>;
}

interface S88ReturnsApi {
  WAYS: {
    lead: Record<string, string>;
    bass: Record<string, string>;
    chords: Record<string, string>;
    drums: Record<string, string>;
    harmony?: Record<string, string>;
  };
  TUNE: Record<string, string>;
  again(bars: ReadonlyArray<GenEventNote[] | undefined>, secs: readonly GenSection[], tune?: boolean): Array<{ from: number; n: number; name: string; role: string; nth: number }>;
  play(bars: GenEventNote[][][], returns: Record<string, string | string[] | undefined>, c: S88ReturnsContext): Array<{ seat: string; from: number; bars: number; way: string }>;
  beside(own: ReadonlyArray<GenEventNote[] | undefined>, words: string | string[] | undefined, c: S88ReturnsContext, m: number, make?: ((way: string) => Array<GenEventNote[] | undefined>) | null, tune?: ReadonlyArray<GenEventNote[] | undefined> | null): GenEventNote[][];
  harmonised(H: GenHarmonyBar[], secs: readonly GenSection[], returns: { harmony?: string | string[]; turn?: boolean }): GenHarmonyBar[];
  wordFor(words: string | string[] | undefined, nth: number): string;
}

interface S88PlayedHands {
  repeats: string;
  dynamics: string;
  accents: string;
  strums: string;
  room: string;
}

interface S88PlayedContext {
  seat: string;
  seed: string;
  N: number;
  BT: number;
  starts: readonly number[];
  secs: readonly GenSection[];
  key: number;
  scale(s: GenSection): readonly number[];
  range: readonly [number, number];
  chord(bar: number, step: number): number[];
  root(bar: number, step: number): number;
  sound: string;
  line?: boolean;
  drums?: boolean;
  low?: boolean;
  kit?: boolean;
  skin?: boolean;
  poly?: boolean;
  driven?: boolean;
  kept?: string;
  still?: Set<number>;
  tune: ReadonlyArray<GenEventNote[] | undefined>;
  reply?: boolean;
  ms: number;
  dial?: number;
  fine?: number;
  hand?: number;
  others?: ReadonlyArray<ReadonlyArray<GenEventNote[] | undefined>>;
  always?: Record<string, number[]>;
  never?: Record<string, number[]>;
  now?: readonly number[];
  exact?: boolean;
  how?: string;
  blown?: boolean;
  slurs?: boolean;
  struck?: Map<GenEventNote, number>;
}

interface S88PlayedApi {
  REPEATS: Record<string, string>;
  DYNAMICS: Record<string, string>;
  ACCENTS: Record<string, string>;
  STRUMS: Record<string, string>;
  ROOM: Record<string, string>;
  KINDS: Record<string, { repeats: unknown; dynamics: unknown; accents: unknown; room: unknown }>;
  hands(own: Record<string, unknown> | null | undefined, kind: string, seat: string, sound?: string, who?: string, modal?: boolean): S88PlayedHands;
  kept(o: { m?: number; sound?: string; who?: string; way?: string; written?: unknown; practice?: string; cycle?: unknown; loop?: unknown; strokes?: unknown }): string;
  play(bars: GenEventNote[][], c: S88PlayedContext, H: S88PlayedHands): GenEventNote[][];
  voiced(bars: GenEventNote[][], c: S88PlayedContext): GenEventNote[][];
  strummed(bars: GenEventNote[][], c: S88PlayedContext, how: string): GenEventNote[][];
  oneKey(bars: GenEventNote[][], N: number): GenEventNote[][];
  handOf(sound: string): string;
  due(k: number, bars: number): number;
}

declare var S88L10n: S88L10nApi;
declare var S88TheoryShelf: S88TheoryShelfApi;
declare var S88Styles: S88StylesApi;
declare var S88Generators: S88GeneratorsApi;
declare var S88Scales: S88ScalesApi;
declare var S88Bassline: GenModel<Record<string, unknown>, { seed: string; kind: string; N: number; BT: number; starts: number[]; kick?: number[] }, GenBarNote[][]> & {
  sketch(m: Record<string, unknown> | null | undefined, seed: string, o: { N: number; BT: number; starts: number[] }): string;
  WAYS: Record<string, string>;
  TONES: Record<string, number>;
  CHORUS: Record<string, string>;
};
declare var S88Beat: GenModel<Record<string, unknown>, { seed: string; kind: string; N: number; BT: number; bars: Array<Record<string, number[]>> }, Array<Record<string, number[]>>> & {
  CHORUS: Record<string, string>;
};
declare var S88Comping: GenModel<Record<string, unknown>, { seed: string; kind: string; N: number; BT: number; starts: number[] }, GenBarNote[][]> & {
  sketch(m: Record<string, unknown> | null | undefined, seed: string, o: { N: number; BT: number; starts: number[] }): string;
  WAYS: Record<string, string>;
  TONES: Record<string, number>;
  CHORUS: Record<string, string>;
};
declare var S88Flow: GenModel<Record<string, unknown>, { seed: string; nth?: number; N: number; BT: number }, GenBarNote[][]> & {
  ENDS: Record<string, string>;
};
declare var S88Melody: GenModel<Record<string, unknown>, {
  seed: string;
  kind: string;
  nth: number;
  bars: number;
  N: number;
  BT: number;
  starts: number[];
  scale: number[];
  lim: [number, number];
  chord(bar: number, step: number): number[];
  free?: boolean;
}, GenBarNote[][]> & {
  sketch(T: Record<string, unknown> | null | undefined, seed: string, o: { N: number; BT: number; starts: number[]; scale: number[] }): string;
  character(T: Record<string, unknown>, seed: string): Record<string, unknown>;
  inScale(d: number, scale: readonly number[]): number;
  WAYS: Record<string, string>;
  SHAPES: Record<string, (t: number) => number>;
  CHORUS: Record<string, string>;
};
declare var S88Company: S88CompanyApi;
declare var S88Ensemble: S88EnsembleApi;
declare var S88Played: S88PlayedApi;
declare var S88Returns: S88ReturnsApi;
