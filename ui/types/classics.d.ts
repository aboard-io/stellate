// STELLATE 88: shared declarations for ui/kit/classics/*.js and classic panel infrastructure

type ClassicRect = readonly [number, number, number, number];
type ClassicPoint = readonly [number, number];

interface ClassicKnobRef {
  node: string;
  param: string;
  value: number;
  label?: string;
}

interface ClassicFace {
  name: string;
  node: string;
  seen?: Array<number | null> | null;
  module: {
    knobs: ClassicKnobRef[];
  };
}

interface ClassicHand {
  note?(note: number, vel?: number): void;
  off?(): void;
}

interface ClassicPartsKit {
  plate(x: number, y: number, w: number, h: number, fill: string, finish?: string, r?: number, cls?: string): string;
  word(t: string, x: number, y: number, opts?: Record<string, unknown>): string;
  line(x1: number, y1: number, x2: number, y2: number, opts?: Record<string, unknown>): string;
  path(d: string, opts?: Record<string, unknown>): string;
  jewel(x: number, y: number, attr?: string, colour?: string): string;
  screw(x: number, y: number, r?: number): string;
  key(opts: Record<string, unknown>): string;
  ink(svgOrClass: string, fill?: string): string;
  wide(t: string, size: number, track?: number): number;
  jack?(x: number, y: number, label?: string): string;
  lamp?(x: number, y: number, opts?: Record<string, unknown>): string;
  knob?(opts: Record<string, unknown>): string;
  [key: string]: unknown;
}

interface ClassicLayoutG {
  phone: boolean;
  places: Record<string, [number, number, number, number]>;
  w: number;
  h: number;
  top?: number;
  room?: number;
  over?: Array<[string, number]>;
  Z: { type: number; title: number; finger: number; r: number };
  box: [number, number, number, number];
  scene?: ClassicSceneInstance;
}

type ClassicTickReturn = (() => void) & { pause?: () => void };

type ClassicControlSpec = string
  | readonly [string, string, Record<string, unknown>?]
  | readonly [number, string, {
      as: 'keys';
      keys: readonly (readonly [string, string, string])[];
    }];
type ClassicGroupSpec = readonly [string, readonly ClassicControlSpec[]];

interface ClassicLaySpec {
  name: string;
  noName?: boolean;
  face: string;
  ink: string;
  laneInk?: string;
  knob: string;
  point: string;
  model?: string;
  wheel?: string;
  fader?: string;
  key?: string;
  keyInk?: string;
  lit?: string;
  litInk?: string;
  made?: boolean;
  list?: string[];
  per?: number;
  eyes?: string[];
  voices?: number;
  groups: Record<string, ClassicGroupSpec>;
  desk: {
    w: number;
    h: number;
    draw?: [number, number, number, number];
    areas: ReadonlyArray<readonly [number, number, number, number, readonly string[]]>;
    bands?: ReadonlyArray<readonly [number, number, number, number, string]>;
    keys?: Record<string, unknown>;
    programs?: Record<string, unknown>;
    line?: Record<string, unknown> | ((G: ClassicLayoutG) => Record<string, unknown>);
    controls?: Array<Record<string, unknown>> | ((G: ClassicLayoutG) => Array<Record<string, unknown>>);
    jacks?: unknown;
    size?: Partial<ClassicLayoutG['Z']>;
  };
  phone: {
    h: number;
    room?: number;
    order: readonly string[];
    bands?: ReadonlyArray<readonly [number, number, number, number, string]>;
    line?: Record<string, unknown> | ((G: ClassicLayoutG) => Record<string, unknown>);
    controls?: Array<Record<string, unknown>> | ((G: ClassicLayoutG) => Array<Record<string, unknown>>);
    jacks?: unknown;
    size?: Partial<ClassicLayoutG['Z']>;
  };
  scene?(G: ClassicLayoutG): ClassicSceneInstance;
  body(P: ClassicPartsKit, face: ClassicFace, G: ClassicLayoutG): string;
  print?(P: ClassicPartsKit, face: ClassicFace, G: ClassicLayoutG): string;
  over?(P: ClassicPartsKit, face: ClassicFace, o: unknown, G: ClassicLayoutG): string;
  tick?(box: HTMLElement, track: number, face: ClassicFace, hand: ClassicHand | undefined, G: ClassicLayoutG): ClassicTickReturn;
}

interface S88ClassicLayApi {
  define(id: string, q: ClassicLaySpec): void;
  pick(face: ClassicFace, c: Record<string, unknown>): string;
  esc(s: unknown): string;
  W: number;
}

interface ClassicPanelDef {
  face: string;
  w: number;
  h: number;
  ink: string;
  laneInk?: string;
  pen?: number;
  controls: Array<Record<string, unknown>>;
  bands?: ReadonlyArray<readonly [number, number, number, number, string]>;
  wheels?: Array<Record<string, unknown>>;
  programs?: Record<string, unknown>;
  keys?: Record<string, unknown>;
  drums?: Record<string, unknown>;
  jacks?: Array<Record<string, unknown>>;
  line?: Record<string, unknown>;
  led?: { x: number; y: number; w: number; h: number };
  eyes?: string[];
  made?: boolean;
  small?: ClassicPanelDef & { lay?: Record<string, unknown> };
  body(P: ClassicPartsKit, face: ClassicFace): string;
  print?(P: ClassicPartsKit, face: ClassicFace): string;
  over?(P: ClassicPartsKit, face: ClassicFace, o?: unknown): string;
  tick?(box: HTMLElement, track: number, face: ClassicFace, hand?: ClassicHand): ClassicTickReturn;
  turn?(track: number, set: Record<string, number>, label: string): void;
  more?(el: HTMLElement, track: number, face: ClassicFace, hand: ClassicHand): { see: (t?: number) => void; stop: () => void };
}

interface S88ClassicsApi {
  /** every panel that has been read, by its name */
  defs: Record<string, ClassicPanelDef>;
  define(id: string, def: ClassicPanelDef): void;
  lazy(id: string, make: () => unknown): void;
  read(el: { dataset: Record<string, string | undefined>; closest?(sel: string): Element | null } | HTMLElement, value: number): string;
  kit: ClassicPartsKit;
}

interface ClassicSceneReader {
  (name: string): number;
  raw(name: string): number;
  key(name: string): string;
  fresh(): boolean;
  put(name: string, v: number): void;
  told(name: string, v: number): number;
}

interface ClassicSceneGrip {
  id: string;
  say: string;
  x?: string;
  y?: string;
  also?: string[];
  step?: Record<string, number>;
  words?: Record<string, string[]>;
  hit?: number | readonly [number, number];
  at(V: ClassicSceneReader): readonly [number, number];
  art(V: ClassicSceneReader, shift?: number): string;
  to?(px: number, py: number, V: ClassicSceneReader): Record<string, number>;
  press?(V: ClassicSceneReader): Record<string, number>;
  pressed?(V: ClassicSceneReader): boolean;
  always?(V: ClassicSceneReader): Record<string, number>;
}

interface ClassicSceneLight {
  html: string;
  tick(box: HTMLElement, track: number, V: ClassicSceneReader): ((seen: Array<number | null>, held: string | null) => void) & { pause?: () => void; was?: string; at?: string };
}

interface ClassicSceneDef {
  box: [number, number, number, number];
  least?: number;
  edge?: number;
  eyes?: string[];
  light?: ClassicSceneLight;
  apart?: { of: [string, string]; by: number };
  art(V: ClassicSceneReader): string;
  over?(V: ClassicSceneReader): string;
  live?(V: ClassicSceneReader, seen: Array<number | null>, at: number): string;
  grips: ClassicSceneGrip[] | ((V: ClassicSceneReader) => ClassicSceneGrip[]);
}

interface ClassicSceneInstance {
  light?: ClassicSceneLight;
  still(face: ClassicFace): string;
  tick(box: HTMLElement, track: number, face: ClassicFace, hand?: ClassicHand): ClassicTickReturn;
}

interface S88SceneApi {
  make(def: ClassicSceneDef): ClassicSceneInstance;
  f(v: number): string;
  clamp(v: number, a?: number, b?: number): number;
  word(t: string, x: number, y: number, ink: string, size?: number, opts?: Record<string, unknown>): string;
  mark(way: string): string;
  bead(r?: number, way?: string): string;
  tab(word: string, w?: number, h?: number): string;
  key(word: string, w?: number, h?: number, on?: boolean): string;
  audition(hand?: ClassicHand): { on(note?: number): void; off(): void };
  sayer(box: HTMLElement): (t: string, x?: number, y?: number) => void;
}

interface DisplayPen {
  w: number;
  h: number;
  dot?: number;
  glow: number;
  ink: readonly number[];
  air: number[];
  mote: number[];
  line(pts: ArrayLike<number>, bright: number, opts?: Record<string, unknown>): void;
  trace(pts: ArrayLike<number>, bright: number, opts?: Record<string, unknown>): void;
  dot_(x: number, y: number, level?: number, wide?: number): void;
  point(x: number, y: number, level?: number, wide?: number): void;
  cut(pts: ArrayLike<number>, foot: number, left?: number): void;
  area(pts: ArrayLike<number>, foot: number, level?: number): void;
  word(t: string, x: number, y: number, bright: number, opts?: Record<string, unknown>): void;
  keep(id: string, key: string | number, fn: () => void): void;
  rod(x1: number, y1: number, x2: number, y2: number, thick: number, level: number, ink?: readonly number[]): void;
  plate(x: number, y: number, w: number, h: number, fill: number, level: number, ink?: readonly number[]): void;
  beam(x0: number, y0: number, x1: number, y1: number, level: number, ink: readonly number[]): void;
  part(x: number, y: number, w: number, h: number): void;
  bar(x: number, wide: number, tall: number, level: number, ink: readonly number[]): void;
  mark(x: number, y: number, w: number, h: number, level: number, ink: readonly number[]): void;
  pane(x: number, top: number, foot: number): void;
  wire(pts: ArrayLike<number>, heat: ArrayLike<number>, wide?: number): void;
  bead(x: number, y: number, size?: number): void;
  arc?(x: number, y: number, r: number, a0: number, a1: number, bright: number, opts?: Record<string, unknown>): void;
  ring?(x: number, y: number, r: number, bright: number, opts?: Record<string, unknown>): void;
  cell?(col: number, row: number, level: number, ink?: readonly number[]): void;
  set?(col: number, row: number, level: number): void;
  flip?(col: number, row: number, level: number): void;
  fill?(level: number): void;
  clear?(): void;
  [key: string]: unknown;
}

interface DisplayViewBase {
  canvas: HTMLCanvasElement;
  visible(): boolean;
  pause(): void;
  readonly frames?: number;
  readonly dirty?: boolean;
}

interface DisplayView extends DisplayViewBase {
  tick(key: string | number, moving: boolean, draw: (pen: DisplayPen, secs: number) => void, held?: boolean): number;
}

interface DisplayCellView extends DisplayViewBase {
  tick(key: string | number, moving: boolean, put: (cells: Float32Array, secs: number) => void, held?: boolean): number;
}

interface DisplayCellGridView extends DisplayViewBase {
  tick(key: string | number, moving: boolean, put: (cells: Float32Array, seg: Float32Array, secs: number) => void, held?: boolean): number;
}

interface DisplayBulbs {
  frames: number;
  still: boolean;
  there: Promise<void>;
  show(levels: number[], secs?: number): boolean;
  set?(levels: ArrayLike<number>): void;
  pause?(): void;
}

interface S88DisplayApi {
  screen(at: ClassicRect, attr?: string, cls?: string): string;
  shine(at: ClassicRect, cls?: string): string;
  house(kind: string, at: ClassicRect, k?: number): string;
  view(el: Element | null, kind: 'leds' | 'grid', opts?: Record<string, unknown>): DisplayCellGridView;
  view(el: Element | null, kind: 'flips' | 'neon' | 'panes', opts?: Record<string, unknown>): DisplayCellView;
  view(el: Element | null, kind: string, opts?: Record<string, unknown>): DisplayView;
  bulbs(el: Element | null, opts?: Record<string, unknown>): DisplayBulbs;
  gas(wide: number, tall: number): { low: number; high: number };
  ring(way?: string, r?: number, cls?: string): string;
  tab(t: string, w?: number, h?: number, cls?: string, goes?: string): string;
  slide(ink: string): string;
  slot(x: number, y: number, tall: number, ink: string): string;
  cap(w: number, h: number, word: string, on: boolean, lit?: string, plain?: string, ink?: string): string;
  hand(g: CanvasRenderingContext2D, x: number, y: number, way?: string, lit?: boolean): void;
  dots?(pts: unknown): string;
  strokes?(pts: unknown): string;
  [key: string]: unknown;
}

interface TrueVoiceSlot {
  level: number;
  note: number;
  held?: boolean;
  age?: number;
  pan?: number;
}

declare var S88Keybed: {
  lay(low: number, high: number): { whites: number; keys: { n: number; x: number; w: number; black: boolean }[] };
  LONG: number;
  WIDE: number;
  lean(note: number): number;
};
interface S88TrueApi {
  loud(level: number): number;
  rms(signal: Float32Array | null): number;
  needle(): { at(level: number): number; to(level: number, seconds: number): number };
  sounds(track: number, voice?: number | null): boolean | null;
  clock(): number;
  still(): boolean;
  seen(el: Element | null, initial?: boolean): boolean;
  pace(box: Element | (() => Element | null)): { due(ts: number, held?: boolean): number; now?(): void };
  voices(target: () => { t: number } | null): { slot(i: number): TrueVoiceSlot | null; stop(): void };
  units(target: () => { t: number } | null): { said(name: string): Float32Array | null; live?(): boolean; stop(): void };
  wave(target: () => { t: number } | null): { samples(): Float32Array | null; readonly rate: number; stop(): void };
  level(target: () => { t: number } | null): { rms(): number; peak?(): number; stop(): void };
  setAudio?(a: { context?(): AudioContext | null; masterScope?(): Float32Array | null } | null): void;
  [key: string]: unknown;
}

interface ClassicHandAxis {
  k: string;
  per?: number;
  log?: boolean;
  step?: number;
  key?: number;
  place?(v: number): number;
  back?(px: number): number;
}

interface ClassicHandGripSpec<T = unknown> {
  x?: ClassicHandAxis;
  y?: ClassicHandAxis;
  name: string;
  says(): string;
  home?: Record<string, number>;
  also?(): Record<string, number>;
  note?: number;
  free?: {
    k: string;
    span?: [number, number, () => number];
    grab(): T;
    move(from: T, dx: number, dy: number): Record<string, number>;
    key(across: number, up: number): Record<string, number>;
    done?(): void;
  };
}

interface ClassicHandsInstance {
  val: Record<string, number>;
  has: Record<string, { min: number; max: number }>;
  look(): boolean;
  put(set: Record<string, number>, label: string, merge?: string): void;
  grip<T = unknown>(el: Element | null, o: ClassicHandGripSpec<T>): { tell(): void };
}

interface S88ClassicHandsApi {
  of(box: HTMLElement, track: number, face: ClassicFace, hand?: ClassicHand): ClassicHandsInstance;
  pick(face: ClassicFace, k: string, i: number, label: string, title: string, at: ClassicRect): string;
  act(what: string, label: string, title: string, at: ClassicRect): string;
  stage(name: string, at: ClassicRect, inside: string): string;
  bead(data: string, r?: number, way?: string): string;
}

interface PicturedState {
  w: number;
  h: number;
  small: boolean;
  v: Record<string, number>;
  seen: Record<string, number | null>;
  on: boolean;
  wave: Float32Array | null;
  rate?: number;
  loud: number;
  t: number;
  dt: number;
  still: boolean;
  bpm: number;
  hold: string;
  keep: Record<string, unknown>;
  within?: [number, number, number, number];
}

interface PicturedGrip {
  id: string;
  name?: string;
  x: number;
  y: number;
  glyph?: string;
  loose?: boolean;
  keys: string[];
  own?: [number, number];
  drag(p: { x: number; y: number }, from: { x: number; y: number }, v: Record<string, number>, s: PicturedState): Record<string, number>;
}

interface PicturedGlassSpec {
  kind: string;
  wide: [number, number, number, number];
  small: [number, number, number, number];
  house?: string;
  o?: Record<string, unknown>;
}

interface PicturedSpecBase {
  unit?: string;
  known?: Map<string, string>;
  back: string;
  plate: string;
  ink: string;
  word: string;
  cap: string;
  point: string;
  tall: number;
  eyes: string[];
  say?: Record<string, string>;
  picks?: { k: string; name: string; words: string[] };
  groups: Record<string, ClassicGroupSpec>;
  desk: readonly string[];
  order: readonly string[];
  grips(s: PicturedState): PicturedGrip[];
  words?(G: ClassicLayoutG): string;
  write?(s: PicturedState): Record<string, string>;
  live(s: PicturedState): boolean;
}

type PicturedSpec =
  | (PicturedSpecBase & { glass: PicturedGlassSpec; draw(pen: DisplayPen, s: PicturedState): void })
  | (PicturedSpecBase & { glass?: undefined; draw(g: CanvasRenderingContext2D, s: PicturedState): void });

interface S88PicturedApi {
  define(unit: string, spec: PicturedSpec): void;
  fold(x: number): number;
  wound(wave: Float32Array | null | undefined, hz: number, n: number): Float32Array | null;
  clamp(v: number, lo?: number, hi?: number): number;
  TAU: number;
  state(spec: PicturedSpec, v: Record<string, number>, size: { w: number; pic: number }): PicturedState;
  settings(spec: PicturedSpec, face: ClassicFace): Record<string, number>;
}

interface S88TypeApi {
  draw(text: string, opts?: Record<string, unknown>): { d: string; w: number };
  use<T>(face: string, fn: () => T): T;
  at(box: Element, fn: () => void): void;
  nib(size: number): number;
  [key: string]: unknown;
}

interface S88TypedApi {
  plain(text: string): string;
  read(spec: Record<string, unknown>, text: string, fmt: (v: number) => string): number;
  measure(text: string): { n: number | null; kind?: string; scale: number };
}

interface S88KeepApi {
  stale(box: Element): void;
  [key: string]: unknown;
}

interface DrumMachineVoiceTuple extends Array<string | number> {
  0: string;
  1: string;
  2: number;
  3: string;
}

interface DrumMachineDef {
  id?: string;
  voices: DrumMachineVoiceTuple[];
}

interface DrumBeatInfo {
  name: string;
  swing: number;
  div: number;
  lines: unknown[];
  at: [number, number];
}

interface DrumBeatHitOpts {
  v?: number;
  a?: number;
  r?: number;
  p?: number;
  f?: number;
  t?: number;
}

interface DrumBeatData {
  hits: Array<[number, number, DrumBeatHitOpts]>;
  len: number;
  shuffle?: number;
}

interface DrumBenchState {
  /** the knob that the sliders are, and a recording taken at 45 */
  hold?: string;
  slow?: boolean;
  voice: number;
  page: number;
  half?: number;
  under?: number;
  [key: string]: unknown;
}

interface DrumBenchHand {
  id: string | number;
  x: number;
  y: number;
  way: 'up' | 'across' | 'both';
  held?: boolean;
}

interface DrumBenchContext {
  w: number;
  h: number;
  phone: boolean;
  place: Record<string, unknown>;
  machine: DrumMachineDef;
  state: DrumBenchState;
  now: number;
  voice: number;
  step: number;
  playing: boolean;
  pat: Pattern | null;
  kit?: CratePad[] | null;
  dirty: boolean;
  still: boolean;
  beats: DrumBeatInfo[];
  grip?: number;
  hold?: string | number | null;
  gone?: number;
  ran?: number;
  sees?: {
    at: number[];
    step: number;
    pat?: Pattern | null;
    own?: unknown;
    all?: number[];
    rhythms: Array<{ len: number; steps: Set<number> }>;
  };
  hit(k: number): number;
  knob(voice: string, label: string): number;
  set(list: Array<[string, string, number]>, label: string, merge?: string): unknown;
  run(cmd: string, args: Record<string, unknown>, how?: Record<string, unknown>): unknown;
  pick(k: number): void;
  beat(): number;
  put(b: DrumBeatData, merge?: string): unknown;
}

interface DrumBenchPictureLightPen {
  kind: 'bars' | 'wires' | 'plasma';
  house: string;
  o(w: number, h: number, phone: boolean): Record<string, unknown>;
  put(c: DrumBenchContext, pen: DisplayPen): void;
  over?(g: CanvasRenderingContext2D, c: DrumBenchContext): void;
}

interface DrumBenchPictureLightGrid {
  kind: 'grid' | 'leds';
  house: string;
  o(w: number, h: number, phone: boolean): Record<string, unknown>;
  put(c: DrumBenchContext, cells: Float32Array, seg: Float32Array): void;
  over?(g: CanvasRenderingContext2D, c: DrumBenchContext): void;
}

interface DrumBenchPictureLightPanes {
  kind: 'panes';
  house: string;
  o(w: number, h: number, phone: boolean): Record<string, unknown>;
  put(c: DrumBenchContext, lamps: Float32Array): void;
  over?(g: CanvasRenderingContext2D, c: DrumBenchContext): void;
}

interface DrumBenchPictureSpec {
  h: number;
  small: number;
  byStep?: boolean;
  print?(P: ClassicPartsKit, w: number, h: number, phone: boolean): string;
  draw?(g: CanvasRenderingContext2D, c: DrumBenchContext): void;
  light?: DrumBenchPictureLightPen | DrumBenchPictureLightGrid | DrumBenchPictureLightPanes;
  hands?(c: DrumBenchContext): DrumBenchHand[];
  near?(h: DrumBenchHand, x: number, y: number): boolean;
  grab?(c: DrumBenchContext, h: DrumBenchHand, x: number, y: number): { move(u: number, v: number): void; up?(): void };
  tap?(c: DrumBenchContext, x: number, y: number): void;
}

/** large pads in rows over the steps */
interface DrumBenchPads { above: number; x: number; y: number; w: number; h: number; dx: number; dy: number; per: number; cap: string }
/** a row of a list that an act opens: its word, what it does or the list in it, is it now */
type DrumBenchRow = [word: string, to: DrumBenchRow[] | (() => unknown), now?: boolean];
/** a key done to the drum in hand; what RUN gives back, if it is a list, is opened */
type DrumBenchAct = [id: string, word: () => string, tip: () => string, run: (c: DrumBenchContext) => DrumBenchRow[] | void,
  is?: ((c: DrumBenchContext) => unknown) | null, can?: (c: DrumBenchContext) => unknown];

interface DrumBenchSpec {
  pads?: DrumBenchPads;
  holds?: string[];
  acts?: DrumBenchAct[];
  face: string;
  wide?: number;
  case: string;
  finish?: string;
  ink: string;
  level: string;
  knob: string;
  point: string;
  on: string;
  keys: string;
  colours?: string[];
  order?: number[];
  model?: string;
  made?: boolean;
  step?(i: number): number;
  dials?: { r: number; w: number; h: number; across: number };
  light?: { kind: string; house: string };
  picture?: DrumBenchPictureSpec;
  card?: Array<[string, string, string, (c: DrumBenchContext) => void]>;
}

interface S88DrumBenchApi {
  make(id: string, spec: DrumBenchSpec): void;
  hand(g: CanvasRenderingContext2D, x: number, y: number, way?: string, held?: boolean): void;
  letters(g: CanvasRenderingContext2D, face: string, t: string, x: number, y: number, ink: string): void;
  [key: string]: unknown;
}

interface S88DrumBeatsApi {
  read(machine: DrumMachineDef, beat: DrumBeatInfo): DrumBeatData;
  of(id: string): DrumBeatInfo[];
}

/** a step that is struck (S88ClassicDrums.read): its accent, how often it is struck, and its note */
interface DrumStepHit { a: number; r: number; was: Note }
/** what is set on a machine's panel and is no part of the song (S88ClassicDrums.stateOf) */
interface DrumPanelState extends DrumBenchState {
  mode: string;
  wait: Set<number>;
  struck: { k: number; at: number } | null;
  bank: number;
  copy?: number | null;
  side?: number;
  redraw?(): void;
}

interface S88ClassicDrumsApi {
  MODES: string[];
  keyWord(k: string): string;
  modeWord(mode: string): string;
  bankName(n: number): string | undefined;
  voiceName(m: DrumMachineSpec, k: number, tr?: Partial<Track> | null): string;
  keyStatus(place: object, tr: Track, p: number, n: number): 'queued' | 'current' | 'full' | 'empty';
  stateOf(place: object): DrumPanelState;
  read(pat: Pattern, voices: number): (DrumStepHit | null)[][];
  accented(pat: Pattern, step: number): boolean;
  extras(pat: Pattern, k: number, step: number, hit: DrumStepHit | null | undefined): string[];
  pattern(place: Record<string, unknown>): { tr: Track; p: number; pat: Pattern };
  turnTo(state: DrumBenchState, step: number): void;
  [key: string]: unknown;
}

interface RackLabHoldHandle<S = Record<string, unknown>, N = Record<string, unknown>> {
  st(): S;
  now(): N | null;
  push(s?: unknown, on?: boolean): void;
  done(): void;
  run(name: string, args?: Record<string, unknown>, label?: string): boolean;
  set(set: Record<string, unknown>, label?: string | null): void;
  hand(name: string, ...more: unknown[]): void;
  stop(): void;
}

interface RackLabListKit {
  h: S88PlainApi['h'];
  btn(k: string, label: string, go: () => void, o?: { on?: boolean; say?: string; icon?: string }): HTMLElement;
  pick(k: string, label: string, value: string, options: Array<[string, string] | { name: string; list: Array<[string, string]> }>, go: (v: string) => void): HTMLElement;
  one(s: object, k: string, label?: string): HTMLElement | null;
  nice(t: string): string;
  rack: RackLabHoldHandle;
}

interface RackLabListGroup<S = Record<string, unknown>> {
  id: string;
  title: string;
  keys?: string[];
  open?: boolean;
  is?: unknown;
  body?(s: S, kit: RackLabListKit): HTMLElement;
}

interface S88RackLabFaceApi {
  hold(track: number, face: ClassicFace, hand: ClassicHand, opts: { id: 'drone'; busy?: () => boolean; tell?: (t: string) => void }): RackLabHoldHandle<DroneLabState, DroneLiveSnapshot>;
  hold(track: number, face: ClassicFace, hand: ClassicHand, opts: Record<string, unknown>): RackLabHoldHandle;
  list(el: Element, track: number, face: ClassicFace, hand: ClassicHand, opts: { id: 'drone'; groups: (s: DroneLabState) => RackLabListGroup<DroneLabState>[] }): {
    see(t?: number): void;
    stop(): void;
  };
  list(el: Element, track: number, face: ClassicFace, hand: ClassicHand, opts: { id: string; groups: (s: Record<string, unknown>) => RackLabListGroup[] }): {
    see(t?: number): void;
    stop(): void;
  };
  [key: string]: unknown;
}

interface RackStudioInternalState {
  data: { racks: Array<{ id: string; title: string; cabinet?: string; about?: string; tags?: string[]; path?: string; notes?: string }> } | null;
  tab: string;
  rack: string;
  track: number;
  scale: number;
  fit: string;
  cables: boolean;
  side: string;
  more: boolean;
  mode: 'phone' | 'mid' | 'desk';
  sel: string;
  pick: { jack: { dir: string; node: string; port: number; name?: string }; module: string; lifted?: boolean } | null;
  key: number;
  oct: number;
  notes: unknown;
  status: string;
  bad: boolean;
  busy: boolean;
  el: HTMLElement | null;
  host: { scheduleRender?(): void; fits?(box: { w: number; h: number }): void } | null;
  room: boolean;
  only: boolean;
  card: boolean;
  seen: unknown;
  turn: { at: number; graph: unknown; was: unknown; timer: ReturnType<typeof setTimeout> | number } | null;
  narrow?: boolean;
  wholes?: Array<{ name: string; module: ClassicFace['module']; node: { program?: string } }>;
  rack3?: { modules: Array<{ name: string; face?: string; fx?: { unit: string }; jacks: Array<{ dir: string; node: string; port: number; name: string; kind?: string; wired?: boolean }> }>; cables: Array<{ a: string; b: string; kind?: string; from: { node: string; port: number; name: string }; to: { node: string; port: number; name: string } }> } | null;
  lamps?: unknown;
  types?: Map<string, string>;
  corded?: Set<string>;
  mixer?: string;
  classic?: string | null;
  asked?: number;
  byHand?: boolean;
  corner?: string;
  ear?: unknown;
  graph?: unknown;
  held?: unknown;
  hold?: boolean;
  mend?: unknown;
  near?: unknown;
  stage?: HTMLElement | null;
  swap?: unknown;
  watch?: unknown;
}

interface S88RackStudioApi {
  state: {
    seen?: unknown;
    scale?: unknown;
    key?: unknown;
    [key: string]: unknown;
  };
  faceSet(name: string, set: Record<string, unknown>, label?: string | null): void;
  [key: string]: unknown;
}

interface HwKnobSpec {
  val: number;
  min: number;
  max: number;
  step: number;
  curve?: string;
}

interface S88HwControlsApi {
  formatValue(v: number, o: { unit: string }): string;
  bindControl(el: Element, onChange: (key: string, value: number) => string): void;
  plotLayer(box: HTMLElement, w: number, h: number): SVGSVGElement;
  updateKnobElement(el: Element, value: number, text: string): void;
  specOf(el: Element): HwKnobSpec;
  normFor(val: number, min: number, max: number, curve?: string): number;
  valueAt(norm: number, min: number, max: number, curve?: string): number;
  snap(raw: number, min: number, max: number, step: number): number;
  curves(
    svg: SVGSVGElement,
    list: Array<{ path: SVGPathElement; keys: string[]; box: [number, number, number, number] }>,
    get: (k: string) => number,
    put: (values: Record<string, number>, key?: boolean) => void,
    text: (k: string) => string | null,
  ): () => void;
  setUndo?(u: { mark?(): unknown; gather?(m: unknown): void } | null): void;
  [key: string]: unknown;
}

interface S88CubeShape {
  sz: number;
  at(x: number, y: number, z: number): [number, number];
}

interface S88CubeApi {
  shape(w: number, h: number, opts?: Record<string, unknown>): S88CubeShape;
}

interface S88SextantApi {
  OP: Array<[string, ...unknown[]]>;
  ALLV: Array<[string, ...unknown[]]>;
  nameOf(s: Pick<SextantState, 'fm' | 'from' | 'preset'>): string;
}

interface S88SextantFaceInstance {
  page?: unknown;
  mount(el: Element | null, opts: Record<string, unknown>): void;
  see(t: number): void;
  pause(): void;
  stop(): void;
}

interface S88SextantFaceApi {
  picture(c: HTMLCanvasElement, s: Record<string, unknown>, w: number, h: number): void;
  make(): S88SextantFaceInstance;
}

interface S88S85Api {
  TRACKS: S85TrackInfo[];
  letter(i: number): string;
}

interface S88MachineArtApi {
  W: number;
  part(canvas: HTMLCanvasElement, kind: string, size: number, scale: number): void;
  ground(plate: unknown, n: number): CanvasImageSource;
  draw(ctx: CanvasRenderingContext2D, s: unknown, plate: unknown, opts: Record<string, unknown>): void;
}

interface S88MachineBuilderApi {
  KINDS: string[];
  plate(s: BuilderState): unknown;
}

interface S88MachineBuilderPageInstance {
  mount(el: Element | null, opts: Record<string, unknown>): void;
  stop(): void;
  page?: { seeAt(t: number): void };
}

interface S88MusicLabelsApi {
  sentence(t: string): string;
  noteName(pc: number, withOct?: boolean, tr?: unknown): string;
  NOTE_SYSTEMS: string[];
  noteSystem(): string;
  setNoteSystem(names: string): string;
  NOTE_SYSTEM_LABELS: { [system: string]: string };
  /** the time signatures there is a name for; kind: uneven, tala or free, and none for the plain ones */
  METER_PRESETS: { id: string; kind?: string; num: number; den: number; groups: number[]; unmetered: number; cycleName?: string; label(): string }[];
}

interface S88ControlsCubeEl extends HTMLElement {
  to(v: number[]): void;
  follow(): void;
}

interface S88ControlsApi {
  cube(opts: Record<string, unknown>): S88ControlsCubeEl;
  control(opts: Record<string, unknown>): HTMLElement;
}

interface S88IconsApi {
  draw(el: HTMLElement, name: string, size?: number, label?: string): void;
  FAMILIES: Record<string, { word: string }>;
  effect(e: string): { family?: string } | undefined;
  set?(): Promise<{ icons?: Record<string, S88IconSvgDef> } | null>;
}

interface S88Model {
  cubeAt(name: string | TableSet | TableSetView | { name: string; frames: Float32Array[]; dims?: number[] }, pos: number, posY: number, p?: number, posZ?: number): number;
}

declare var S88ClassicLay: S88ClassicLayApi;
declare var S88Classics: S88ClassicsApi;
declare var S88ClassicHands: S88ClassicHandsApi;
declare var S88Pictured: S88PicturedApi;
declare var S88Scene: S88SceneApi;
declare var S88Display: S88DisplayApi;
declare var S88True: S88TrueApi;
declare var S88Parts: ClassicPartsKit;
declare var S88Type: S88TypeApi;
declare var S88Typed: S88TypedApi;
declare var S88Keep: S88KeepApi | undefined;
declare var S88DrumBench: S88DrumBenchApi;
declare var S88DrumBeats: S88DrumBeatsApi;
declare var S88ClassicDrums: S88ClassicDrumsApi;
declare var S88RackLabFace: S88RackLabFaceApi;
declare var S88RackStudio: S88RackStudioApi | undefined;
/** the painted shapes of SWITCHBACK's panels (ui/kit/switchback-art.js) */
interface S88SwitchbackArtApi {
  html(m: { name?: string }, L: { w: number, h: number, tables: { x: number, gutter: number, cw: number, rows: { y: number, h: number, cells: ({ name?: string, jack?: unknown, knob?: { value: number } } | null | undefined)[] }[] }[], cells: { x: number, y: number, w: number, h: number, part: { name?: string, jack?: unknown, knob?: { value: number } } }[] }, look: Record<string, string>): string;
}
declare var S88SwitchbackArt: S88SwitchbackArtApi;
declare var S88HwControls: S88HwControlsApi;
declare var S88Cube: S88CubeApi | undefined;
declare var S88Sextant: S88SextantApi;
declare var S88SextantFace: S88SextantFaceApi | undefined;
declare var S88Stellate85: { make(): { mount(el: Element | null, opts: Record<string, unknown>): void; see(): void; stop(): void } } | undefined;
declare var S88S85: S88S85Api;
declare var S88MachineArt: S88MachineArtApi | undefined;
declare var S88MachineBuilder: S88MachineBuilderApi | undefined;
declare var S88MachinePlate: { turns(plate: unknown, at: number): unknown; build?(s: unknown): unknown };
declare var S88MachineBuilderPage: { make(): S88MachineBuilderPageInstance } | undefined;
type FeelCurves = Record<string, { bar: number, val: number }[]>;
interface S88GenreQualApi {
  QUALITIES: { id: string, name: string, col: string, desc: string }[]; ARC_ORDER: string[];
  makePresetCurves(name: string, bars: number): FeelCurves; cleanPoints(points: unknown[], bars: number): { bar: number, val: number }[];
  transformSong(song: Partial<Song>, curves: FeelCurves): { tracks: Track[], scenes: Scene[], swing: number };
}
declare var S88GenreQual: S88GenreQualApi;
/** the songs the page keeps by itself (ui/kept-song.js) */
declare var S88KeptSong: { hasOriginals?: boolean; getSnapshots(): Promise<{ ts: number, name: string, song: Song }[]> };
declare var S88MusicLabels: S88MusicLabelsApi | undefined;
declare var S88LabStore: S88LabStoreApi;
declare var S88Controls: S88ControlsApi | undefined;
declare var S88Icons: S88IconsApi;
