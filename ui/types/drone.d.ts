// STELLATE 88: Drone Lab declarations (ui/drone-{tunings,kinds,voices,machine,desk,lab}.js, ui/os/core/drone-player.js).
// Not loaded by the page.

type DroneTuningRatio = [string, number];

interface DroneTuningTry {
  name: string;
  ratios: number[];
  about: string;
}

interface DroneTuning {
  id: string;
  name: string;
  group: string;
  readonly about: string;
  pitches: DroneTuningRatio[];
  tries: DroneTuningTry[];
  home: number;
}

interface S88DroneTuningsApi {
  LIST: DroneTuning[];
  GROUPS: string[];
  get(id?: string): DroneTuning;
  nearest(tn: { pitches: readonly DroneTuningRatio[] }, r: number): number;
  beside(r: number): { cents: number; key: number; off: number };
}

interface DroneLabVoice {
  orbit: number;
  size: number;
  stretch: number;
  turn: number;
  tilt: number;
  period: number;
  start: number;
  back: number;
  still: number;
  shut: number;
  fall: number;
  holes: number;
  pegs: number[];
  mute: number;
  solo: number;
  ratio: number;
  fine: number;
  level: number;
  pan: number;
  noise: number;
  color: number;
  cube: string;
  x: number;
  y: number;
  z: number;
}

interface DroneLabModule {
  kind: string;
  tune: number;
  tone: number;
  level: number;
}

interface DroneLabLfo {
  shape: number;
  rate: number;
  div: number;
  depth: number;
  phase: number;
  table: string;
  x: number;
  y: number;
  z: number;
  wheel: number;
  over: number;
  under: number;
}

interface DroneLabInsert {
  id: number;
  type: string;
  gear: number;
  mode: number;
  on: number;
  mix: number;
  p: number[];
}

interface DroneLabTie {
  from: string;
  to: string;
  amt: number;
}

interface DroneLabWire {
  from: string;
  to: string;
  amt: number;
  own?: boolean;
}

interface DroneLabRoute {
  lfo: number;
  to: string;
  amt: number;
}

interface DroneLabDelay {
  time: number;
  div: number;
  feedback: number;
  tone: number;
  mix: number;
}

interface DroneLabOrbits {
  for: 'PHONES' | 'SPEAKERS';
  speed: number;
  doppler: number;
}

interface DroneLabPulse {
  rate: number;
  div: number;
  soft: number;
  swing: number;
  follower: number;
  bar: number;
}

interface DroneLabPlainState {
  preset: string;
  root: number;
  oct: number;
  tuning: string;
  glide: number;
  drive: number;
  space: number;
  level: number;
  feed: number;
  spread: number;
  delay: DroneLabDelay;
  orbit: DroneLabOrbits;
  pulse: DroneLabPulse;
  arrange: number[];
  bank: number[];
  voices: DroneLabVoice[];
  modules: DroneLabModule[];
  lfos: DroneLabLfo[];
  inserts: DroneLabInsert[];
  ties: DroneLabTie[];
  wires: DroneLabWire[];
  routes: DroneLabRoute[];
}

interface DroneLabTravel {
  to: string;
  n: number;
  secs: number;
  at: number;
  hold: number;
  from: DroneLabPlainState;
}

type DroneLabStopKey = 'A' | 'B' | 'C' | 'D';

interface DroneLabState extends DroneLabPlainState {
  weight: number;
  secs: number;
  stops: Partial<Record<DroneLabStopKey, DroneLabPlainState>>;
  travel: DroneLabTravel | null;
}

interface DroneLabVoiceInput extends Partial<Omit<DroneLabVoice, 'pegs'>> {
  pegs?: readonly number[] | null;
}

interface DroneLabInsertInput {
  id: number;
  type: string;
  gear?: number;
  mode?: number;
  on?: number;
  mix?: number;
  p?: number[] | Record<string, number> | null;
}

interface DroneLabStateInput {
  preset?: string;
  root?: number;
  oct?: number;
  tuning?: string;
  glide?: number;
  drive?: number;
  space?: number;
  level?: number;
  feed?: number;
  spread?: number;
  delay?: Partial<DroneLabDelay> | null;
  orbit?: Partial<DroneLabOrbits> | null;
  pulse?: Partial<DroneLabPulse> | null;
  arrange?: readonly number[];
  bank?: readonly number[];
  voices?: readonly (DroneLabVoiceInput | undefined)[];
  modules?: readonly (Partial<DroneLabModule> | undefined)[];
  lfos?: readonly (Partial<DroneLabLfo> | undefined)[];
  inserts?: readonly DroneLabInsertInput[];
  ties?: readonly DroneLabTie[];
  wires?: readonly DroneLabWire[];
  routes?: readonly DroneLabRoute[];
  weight?: number;
  secs?: number;
  stops?: Partial<Record<DroneLabStopKey, DroneLabStateInput>>;
  travel?: {
    to?: string;
    n?: number;
    secs?: number;
    at?: number;
    hold?: number;
    from?: DroneLabStateInput;
  } | null;
}

interface DronePreset {
  id: string;
  name: string;
  group: string;
  readonly about: string;
  state: DroneLabStateInput;
}

interface DroneControl {
  id: string;
  name: string;
  label: string;
  lo: number;
  hi: number;
  step: number;
  fine: number;
  def: number;
  show(v: number): string;
  read(text: string, shown?: string): number | null;
  get(): number;
  set(v: number): void;
  list?: string[] | null;
}

interface DroneSoundPreset {
  name: string;
  label: string;
  mix: number | undefined;
  p: number[];
}

interface S88DroneVoicesApi {
  VOICES: number;
  MODULES: number;
  LFOS: number;
  INSERTS: number;
  TRAY: number;
  BANDS: number[];
  bandName(b: number, unit?: boolean | number): string;
  NOTES: string[];
  CUBES: string[];
  COLORS: string[];
  MODULE_KINDS: [string, string][];
  SLOWEST: number;
  FASTEST: number;
  RANDOM: number[];
  rateAt(secs: number): number;
  rateOf(secs: number): number;
  lfoSecs(l: Pick<DroneLabLfo, 'rate'> & Partial<Pick<DroneLabLfo, 'wheel' | 'div' | 'over' | 'under'>>, bpm?: number, s?: DroneLabPlainState): number | null;
  lfoTime(l: Pick<DroneLabLfo, 'rate'> & Partial<Pick<DroneLabLfo, 'wheel' | 'div' | 'over' | 'under'>>, bpm?: number): string;
  GEAR: number;
  gears: { over: number; under: number }[];
  lfo(o?: Partial<DroneLabLfo> | null): DroneLabLfo;
  tooth(beat: number, swing: number): number;
  tied(s: DroneLabPlainState, k: number): number[];
  metres(v: number): number;
  sizeOf(m: number): number;
  turnSecs(v: number): number;
  periodOf(secs: number): number;
  sweep(m: number, e: number): number;
  orbitAt(v: Pick<DroneLabVoice, 'size' | 'stretch' | 'turn' | 'tilt'>, E: number): [number, number, number];
  orbits(o?: Partial<DroneLabOrbits> | null): DroneLabOrbits;
  HOLES: number;
  ticks(v: number): number;
  rateFor(n: number): number;
  pulse(o?: Partial<DroneLabPulse> | null): DroneLabPulse;
  voice(o?: DroneLabVoiceInput | null, i?: number): DroneLabVoice;
  peg(v: DroneLabVoice, i: number, high?: number | null): void;
  module(o?: Partial<DroneLabModule> | null, i?: number): DroneLabModule;
  sounds(type: string): DroneSoundPreset[];
  soundOf(x: Pick<DroneLabInsert, 'type' | 'p'>): DroneSoundPreset | null;
  knobs(type: string): number;
  insert(type: string, id: number, o?: Partial<DroneLabInsertInput> | null): DroneLabInsert;
  EFFECTS(): string[];
  tuning(s: Pick<DroneLabPlainState, 'tuning'>): DroneTuning;
  ratio(s: Pick<DroneLabPlainState, 'tuning'>, v: Pick<DroneLabVoice, 'ratio'>): DroneTuningRatio;
  retune(s: DroneLabPlainState, id: string): void;
  example(s: DroneLabPlainState, i: number): void;
  root(s: Pick<DroneLabPlainState, 'oct' | 'root'>): number;
  pitch(s: Pick<DroneLabPlainState, 'oct' | 'root' | 'tuning'>, v: Pick<DroneLabVoice, 'ratio' | 'fine'>): { note: number; hz: number };
  heard(s: Pick<DroneLabPlainState, 'voices'>, v: Pick<DroneLabVoice, 'solo' | 'mute'>): boolean;
  reads: {
    plain(text: string): number | null;
    list(list: readonly string[]): (text: string) => number | null;
    time(lo: number, hi: number, at: (v: number) => number): (text: string, shown?: string) => number | null;
  };
  ratioOf(text: string): number | null;
  span(t: number): string;
  label(id: string): string;
  control(s: DroneLabState, id: string): DroneControl | null;
  ratePaused(s: DroneLabPlainState, to: string): boolean;
  route(s: DroneLabPlainState, lfo: number, to: string): DroneLabRoute | null;
  routes(s: DroneLabPlainState, to: string): DroneLabRoute[];
  connect(s: DroneLabState, lfo: number, to: string, amt?: number | null): DroneLabRoute | null;
  unroute(s: DroneLabPlainState, lfo: number, to: string): void;
  NODES: string[];
  tie(s: DroneLabPlainState, from: string, to: string, amt?: number | null): DroneLabTie | null;
  untie(s: DroneLabPlainState, from: string, to: string): void;
  sources(s: DroneLabPlainState): string[];
  tray(id: number): 1 | 2;
  PLACES: string[];
  onward(s: DroneLabPlainState, id: string): string;
  joins(from: string, to: string): boolean;
  wire(s: DroneLabPlainState, from: string, to: string, amt?: number | null): DroneLabWire | null;
  mix(s: DroneLabPlainState, from: string, amt: number): DroneLabWire | null;
  unwire(s: DroneLabPlainState, from: string, to: string): void;
  wires(s: DroneLabPlainState): DroneLabWire[];
  addInsert(s: DroneLabPlainState, type: string, tray?: 1 | 2, o?: Partial<DroneLabInsertInput> | null): DroneLabInsert | null;
  branch(s: DroneLabPlainState, k: number): { on: DroneLabInsert[]; off: DroneLabInsert[]; end: string };
  fit(s: DroneLabPlainState, x: DroneLabInsert, k: number): void;
  through(s: DroneLabPlainState, x: DroneLabInsert): void;
  carry(s: DroneLabState, id: number, k: number | null): DroneLabInsert | false;
  without(s: DroneLabPlainState, id: number): void;
  removeInsert(s: DroneLabPlainState, id: number): void;
  state(o?: DroneLabStateInput | null): DroneLabState;
  DELAY_DIVS: number;
  delay(o?: Partial<DroneLabDelay> | null): DroneLabDelay;
  delayTime(v: number): string;
  delayAt(secs: number): number;
  STOPS: DroneLabStopKey[];
  HEAVIEST: number;
  LONGEST: number;
  plain(s: DroneLabPlainState): DroneLabPlainState;
  store(s: DroneLabState, letter: string, x?: number): boolean;
  here(s: DroneLabState, x?: number): DroneLabPlainState;
  go(s: DroneLabState, letter: string, x?: number): boolean;
  back(s: DroneLabState, x?: number): boolean;
  stay(s: DroneLabState, x?: number): boolean;
  between(a: DroneLabPlainState, b: DroneLabPlainState, x: number): DroneLabPlainState;
  spec(s: DroneLabState): string;
  PRESETS: DronePreset[];
  GROUPS: string[];
  preset(id?: string): DroneLabState;
  beats(f1: number, f2: number): { a: number; b: number; hz: number } | null;
  partials(db: ArrayLike<number>, binHz: number, n?: number, floor?: number): { hz: number; db: number }[];
  noteName(hz: number): { name: string; cents: number };
  track(s: DroneLabState, i?: number): Track;
  song(s: DroneLabState): Song;
  told(s: DroneLabState, track?: number): [Path, string | number][];
  kept(s: DroneLabState, i: number, E: S88EditsApi, bars?: number): Track;
  newSong(s: DroneLabState, E: S88EditsApi, bpm?: number, bars?: number): Song;
  keep(s: DroneLabState, song: Song, O: S88OpsApi, E: S88EditsApi, bars?: number): { ops: Op[] } | { error: string; full: boolean };
}

// ======================================================================= drone-player.js & live telemetry

interface DroneLiveSnapshot {
  lfo?: number[][];
  cube?: number[][];
  hz?: number[];
  node?: number[];
  insert?: number[];
  out?: number;
  open?: number[];
  place?: [number, number][];
  turns?: number[];
  tick?: number;
  moved?: number;
  bands?: Float32Array | number[] | null;
}

interface DroneInsideReading {
  lfo: Float32Array;
  bands: Float32Array;
}

interface DroneEngineHandle {
  node: AudioWorkletNode;
  context: AudioContext;
  call(cmd: string, ...args: unknown[]): Promise<unknown>;
  dispose(): void;
}

interface DronePlayerRun {
  status: { drone?: DroneLiveSnapshot[] | DroneLiveSnapshot; meters?: unknown } | null;
  pending: ReturnType<typeof setTimeout> | number;
  leave?: ReturnType<typeof setTimeout> | number;
  preset: string;
  bpm: number;
  note: number;
  engine: DroneEngineHandle;
  gain: GainNode;
  ac: AudioContext;
  whole: AnalyserNode;
  left: AnalyserNode;
  right: AnalyserNode;
  db: Float32Array<ArrayBuffer>;
  bins: Uint8Array<ArrayBuffer>;
  l: Float32Array<ArrayBuffer>;
  r: Float32Array<ArrayBuffer>;
  mono: Float32Array<ArrayBuffer>;
  eye?: number | null;
  asked?: boolean;
  inside?: DroneInsideReading | null;
  heard?: number;
}

interface S88DronePlayerApi {
  run: DronePlayerRun | null;
  busy: boolean | object;
  say: string;
  source: (() => DroneLabState) | null;
  changed: (() => void) | null;
  other: (() => { status: { drone?: DroneLiveSnapshot[] | DroneLiveSnapshot } | null } | null) | null;
  moved: { n: number; x: number } | null;
  told: number;
  able(): boolean;
  now(): DroneLiveSnapshot | null;
  progress(): number;
  inside(): DroneInsideReading | null;
  start(): Promise<boolean>;
  stop(): void;
  push(): void;
}

// ======================================================================= drone-machine.js & drone-desk.js

interface DroneMachineWheel {
  wave: Float32Array<ArrayBuffer>;
  ver: number;
  theta: number;
  x: number;
  y: number;
  r: number;
  R: number;
  high: number;
  teeth: number;
  inner: number;
  hole: number;
  ring: number;
  band: number;
  hub: number;
  on: number;
  shut: number;
  goal: number;
  disc: number;
  tied: number[];
  key?: string;
  want?: Float32Array<ArrayBuffer>;
  move?: boolean;
  felt?: [number, number, number];
  line?: [number, number][];
  end?: [number, number] | null;
  at?: [number, number];
  goalAt?: [number, number];
  big?: number;
}

interface DroneMachineLayout {
  W: number;
  H: number;
  note: [number, number, number];
  pend: [number, number, number, number];
  seis: [number, number, number, number];
  train: [number, number, number, number];
  lanes: [number, number, number, number];
  room: [number, number, number];
  lane: [number, number];
  out: number;
  bank: [number, number];
  row: number;
  last: [number, number, number, number];
  turn?: number;
  hang: [number, number, number];
  dash: [number, number, number];
  board: [number, number][];
  book: [number, number, number];
  glass: [number, number, number];
}

interface DroneMachineLane {
  k: number;
  y: number;
  b: { on: DroneLabInsert[]; off: DroneLabInsert[]; end: string };
  first: string;
  amt: number;
  x0: number;
  x1: number;
  add: [number, number];
  drop: [number, number][];
  pts: [number, number][];
}

interface DroneMachineStation {
  x: DroneLabInsert;
  k: number;
  y: number;
  z: number;
  i: number;
  most: number;
  cx: number;
  half: number;
  goal: number;
  on: boolean;
  cut?: [number, number];
}

interface DroneMachineGrasp {
  cur: string;
  say(): string;
  sel?: number;
  line?: number;
  part?: number;
  abs?: boolean;
  move?: ((px: number, py: number) => void) | null;
  tap?: ((px: number, py: number) => void) | null;
  drop?: ((px: number, py: number) => void) | null;
  flung?: ((vx: number, vy: number, px: number, py: number) => void) | null;
}

interface DroneMachineDrag {
  h: DroneMachineGrasp;
  x: number;
  y: number;
  past: [number, number, number][];
  on?: boolean;
  to?: [number, number];
  away?: [number, number];
  aim?: number | null;
  metre?: number;
  rod?: number;
  want?: Float32Array<ArrayBuffer>;
  close?: number;
  pen?: [number, number];
  over?: DroneLabStopKey | null;
}

type DroneActArgs = Record<string, string | number | boolean | null | undefined>;

interface DroneMachineMountApi {
  st(): DroneLabState;
  shown(): DroneLabPlainState;
  now(): DroneLiveSnapshot | null;
  push(): void;
  run?(act: string, args?: DroneActArgs, label?: string): unknown;
  bpm(): number;
  voice(k: number): void;
  add?(tray: 1 | 2, x: number, y: number, k: number): void;
  tell(text: string): void;
  progress(): number;
  again?(): void;
  done?(): void;
  bands?(): Float32Array | number[] | null | undefined;
}

interface S88DroneMachineState {
  api: DroneMachineMountApi | null;
  box: HTMLDivElement | null;
  cvs: HTMLCanvasElement | null;
  said?: HTMLParagraphElement | null;
  was: number;
  soft: Map<string, { v: number; d: number }>;
  wheels: DroneMachineWheel[];
  beat: number;
  run: number;
  turned: number;
  grit: number[];
  phase: number[];
  hz: number[];
  high: number[];
  loud: number;
  bands: Float32Array | number[] | null | undefined;
  busy: boolean;
  calm: boolean;
  drawn: string;
  laid: boolean;
  drag: DroneMachineDrag | null;
  sel: number;
  wide: boolean | null;
  still: { key: string; cvs: HTMLCanvasElement } | null;
  keys: { lay(): void }[];
  paths: Map<number, { key: string; path: Path2D }>;
  ghosts: (() => void)[];
  L?: DroneMachineLayout;
  R: number;
  wall: number;
  z: number;
  scale: number;
  near: number;
  lone?: number;
  rate: number;
  len: number;
  low: number;
  far: number;
  half: number;
  turns: number[];
  told?: number;
  pick?: boolean;
  lanes: DroneMachineLane[];
  stations: DroneMachineStation[];
  adds?: ([number, number] | null)[];
  gate?: { x: number; d: number; n: number };
  end?: { gauge: number; valve: number; horn: number; y: number; way: number };
  seis?: { x0: number; x1: number; mid: number; amp: number; top: number; high: number };
  bend?: [number, number, number][];
  papers?: [number, number, number, string][];
  rod?: [number, number];
  bob?: [number, number];
  rider?: [number, number];
  goalKey?: string;
  goalWave?: Float32Array<ArrayBuffer>;
  hits: { box: [number, number, number, number]; make(x: number, y: number): DroneMachineGrasp | null }[];
  board?: { on: [number, number]; solo: [number, number]; grit: [number, number]; pan: [number, number]; fine: [number, number] }[];
  gauge?: [number, number];
  valve?: [number, number];
  dash?: [number, number];
  pages?: [number, number][];
  pencil?: [number, number];
  ways?: Record<string, [number, number]>;
  glass?: [number, number];
}

interface S88DroneMachineInstance {
  state: S88DroneMachineState;
  picture(s: DroneLabState, w: number): string;
  mount(box: Element, api: DroneMachineMountApi): (t: number) => void;
}

interface S88DroneMachineApi extends S88DroneMachineInstance {
  make(): S88DroneMachineInstance;
}

interface S88EngraveApi {
  INK: string;
  WHITE: string;
  R: number;
  shade(g: CanvasRenderingContext2D, x: number, y: number, r: number, d: number): void;
  disc(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | null, lw: number): void;
  rings(g: CanvasRenderingContext2D, x: number, y: number, r0: number, r1: number, step: number, a: number, b: number, fill?: boolean): void;
  rule(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step: number, lw: number, angle?: number): void;
  box(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill?: string, lw?: number): void;
  line(g: CanvasRenderingContext2D, pts: readonly [number, number][], lw: number, stroke?: string): void;
  ball(g: CanvasRenderingContext2D, x: number, y: number, r: number): void;
  joint(g: CanvasRenderingContext2D, x: number, y: number, vert?: boolean, r?: number): void;
  bend(pts: readonly [number, number][], r: number, step?: number): [number, number][];
  glass(g: CanvasRenderingContext2D, pts: readonly [number, number][], r?: number): void;
  sound(g: CanvasRenderingContext2D, pts: readonly [number, number][], fn: (x: number) => number, amp: number): void;
  path(g: CanvasRenderingContext2D, d: string | Path2D, fill: string | null, lw: number): void;
  draw(g: CanvasRenderingContext2D, type: string, opts: { w: number; turn: number; amp: number; on: number; val: (x: number) => number }): void;
}

interface DroneDeskTools {
  slowly(id: string, to: number): number;
  quick(id: string, to: number): number;
  ghost(f: () => void): void;
  dashed(g: CanvasRenderingContext2D, f: () => void): void;
  words(g: CanvasRenderingContext2D, text: string, x: number, y: number, size?: number, align?: CanvasTextAlign, style?: string): void;
  set(id: string, v: number): void;
  read(id: string): string;
  wait(): string;
  train(R: number[], turn: number[], bite: number[]): [number, number][];
  SIZE(oct: number): number;
}

interface DroneDeskKeySpec {
  lo: number;
  hi: number;
  step?: number;
  get(): number;
  set?(v: number): void;
  press?(): void;
  text(): string;
}

interface DroneDeskInstance {
  draw(g: CanvasRenderingContext2D, L: DroneMachineLayout, s: DroneLabPlainState, live: DroneLiveSnapshot | null, st: DroneLabState): void;
  keys(
    add: (name: string, at: () => [number, number] | number[] | undefined, c: () => DroneDeskKeySpec, extra?: boolean | 'button') => void,
    ctl: (id: string, name: string, at: () => [number, number] | number[] | undefined) => void,
  ): void;
}

type S88DroneDeskFn = (m: S88DroneMachineState, tools: DroneDeskTools) => DroneDeskInstance;

// ======================================================================= drone-lab.js controller

interface DroneLabHeld {
  kind: 'lfo' | 'tie' | 'wire';
  id: number | string;
}

interface DroneLabPop {
  el: HTMLElement;
  anchor: HTMLElement;
  close(): void;
}

interface DroneLabTap {
  ac: AudioContext;
  past: number[];
  bpm: number;
  whole: AnalyserNode;
  left: AnalyserNode;
  right: AnalyserNode;
  readonly status: { drone?: DroneLiveSnapshot; meters?: unknown } | null;
  off(): void;
  db: Float32Array<ArrayBuffer>;
  bins: Uint8Array<ArrayBuffer>;
  l: Float32Array<ArrayBuffer>;
  r: Float32Array<ArrayBuffer>;
  mono: Float32Array<ArrayBuffer>;
}

interface DroneLabHosted {
  t?: number;
  state(): DroneLabState;
  status(): { drone?: DroneLiveSnapshot; meters?: unknown } | null;
  set?(s: DroneLabState): void;
  push?(s: DroneLabState): void;
}

interface DroneLabHost {
  hosted?: DroneLabHosted;
  scheduleRender?(): void;
  setApp?(name: string): void;
}

interface DroneLabPageHandle {
  run(act: string, args?: DroneActArgs): boolean;
  push(s: DroneLabState): void;
  state(): DroneLabState;
  stop?(): void;
}

interface DroneLabController {
  state: DroneLabState;
  readonly run: DronePlayerRun | null;
  readonly busy: boolean;
  page: DroneLabPageHandle | null;
  say: string;
  box: HTMLElement | null;
  host: DroneLabHost | null;
  timer: number;
  raf: number;
  lfo: number;
  held: DroneLabHeld | null;
  line: string;
  past: number[];
  tap: DroneLabTap | null;
  hosted: DroneLabHosted | null;
  paint: (() => void)[];
  labels: (() => void)[];
  meters: (() => void)[];
  mods: (() => void)[];
  full?: boolean;
  hint?: HTMLElement | null;
  hinted?: ReturnType<typeof setTimeout> | number;
  dragging?: boolean;
  wire?: SVGElement | null;
  dropped?: number;
  longed?: number;
  pop?: DroneLabPop | null;
  view?: 'machine' | 'panel';
  pics?: Record<'spec' | 'wave' | 'roll' | 'xy' | 'part' | 'beat', { cvs: HTMLCanvasElement }> | null;
  head?: HTMLElement | null;
  shown?: { at: number; s: DroneLabPlainState; n: number } | null;
  frame?: string;
}

interface S88DroneLabApi {
  mount(container: HTMLElement, host?: DroneLabHost | null): void;
  refresh(): void;
  stop(): void;
  runtime: DroneLabController;
}

interface S88TrueApi {
  drone(target: () => { t: number } | null): { now(): DroneInsideReading | null; stop?(): void };
}

interface S88LabStoreApi {
  raw(name: string, track?: number): unknown;
}

declare var S88DroneTunings: S88DroneTuningsApi;
declare var S88DroneKinds: DronePreset[];
declare var S88DroneVoices: S88DroneVoicesApi;
declare var S88DronePlayer: S88DronePlayerApi;
declare var S88DroneMachine: S88DroneMachineApi | undefined;
declare var S88DroneDesk: S88DroneDeskFn;
declare var S88DroneLab: S88DroneLabApi;
declare var S88Engrave: S88EngraveApi;
