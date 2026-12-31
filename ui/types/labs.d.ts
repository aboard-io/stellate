// STELLATE 88: shared lab store extensions and unruly sequencer kit (ui/os/core/lab-store.js, seq-kit.js).
// Not loaded by the page.

interface LabSettingDef<S extends object = object> {
  path: (string | number)[];
  name: string;
  short?: string;
  tip?: string;
  lo?: number;
  hi?: number;
  step?: number;
  int?: boolean | number;
  def?: number | string;
  names?: string[];
  values?: (string | number)[] | undefined;
  show?: (v: number) => string;
  read?: (text: string, shown?: string) => number | null;
  also?: (s: S, v: string | number) => [(string | number)[], unknown][];
}

interface LabAction<S, A> { run(s: S, a: A, env?: object): string | undefined | void }
interface LabDefInput<S extends object = object, A extends object = object> {
  id: string;
  title: string;
  fresh(): S;
  read(o: unknown): S;
  keys?(s?: S): string[];
  setting?(s: S, k: string): LabSettingDef<S> | null;
  tidy?(o: unknown): S;
  acts?: Record<string, LabAction<S, A>["run"]>;
  rest?(was: S, is: S): [string, object][];
  follow?(was: S, is: S): Op[];
  env?(): object;
  no?(s: S, a: A): string;
  sheet?(tr: Track | null | undefined): Pattern | null;
  from?(s: S, tr: Track | null | undefined): S;
  into?(s: S, tr: Track | null | undefined, t: number, act?: string): Op[];
  presets?: readonly unknown[];
  NAMES?: Record<string, string>;
  KINDS?: string;
  kindAt?(s: S, r: number, c: number): string;
  RULES?: readonly unknown[];
}

interface LabArguments { control?: string; value?: unknown }
type LabScreen = (...args: never[]) => unknown;
interface LabStates { synthbook: SynthbookState; visualLab: S88VisualLabState; life: LifeLabState; west: WestState; builder: BuilderState; yard: YardState; drone: DroneLabState; radiophonic: RadioBenchState; chordHarp: ChordHarpState }
interface LabPageOptions<S extends object = object> {
  t?(): number | null | undefined;
  own?(): { state: object; changed(state: object): void } | null;
  moved(state: S): void;
}
type StoredLab = { run?(s: SeqBaseState, e: SeqEnv, from: number, len: number): SeqRunResult } & LabDefInput & Required<Pick<LabDefInput, "keys" | "acts">> & { setting(s: object, k: string | undefined): LabSettingDef | null };
interface LabPage<S> { now(): S; run(act: string, args?: object): unknown; push(state: S): [string, object][]; stop(): void }
interface S88LabStoreApi {
  prop(o: unknown, k: string): unknown;
  unref(timer: unknown): void;
  get(id: string): StoredLab | undefined;
  all(): string[];
  state<K extends keyof LabStates>(id: K, t?: number): LabStates[K];
  state(id: string, t?: number): object;
  base(id: string, t?: number): Path;
  opsTo(id: string, next: object, t?: number, act?: string): Op[];
  ops(id: string, act: string, args?: object, t?: number): { ops: Op[]; no: string };
  acts(id: string, was: object, is: object): [string, object][];
  follow(id: string, was: object, is: object, t?: number): Op[];
  run(id: string, act: string, args?: object, options?: { t?: number; merge?: string }): unknown;
  page<K extends keyof LabStates>(id: K, options: LabPageOptions<LabStates[K]>): LabPage<LabStates[K]>;
  page(id: string, options: LabPageOptions): { now(): object; run(act: string, args?: object): unknown; push(state: object): [string, object][]; stop(): void };
  screen(name: string, fn?: LabScreen): LabScreen | null;
  nameOf(setting: LabSettingDef, value: unknown): unknown;
  define<S extends object, A extends object = object>(l: LabDefInput<S, A>): LabDefInput<S, A>;
  same(a: unknown, b: unknown): boolean;
  clone<T>(x: T): T;
  raw(id: string, t?: number): unknown;
  at(o: unknown, path: readonly (string | number)[]): unknown;
  kept<S extends object = object>(x: LabSettingDef<S>, v: unknown): string | number | undefined;
  change(id: string, s: object, act: string, a?: object, env?: object): { state: object; no: string };
}

interface S85TrackInfo { id: string; name: string; lo: number; hi: number; controls: [string, (v: number) => string][] }
interface S85Note { s: number; n: number; l: number; a?: number; w?: string }
interface S85Pat { len: number; notes: S85Note[][] }
interface S85TrackState { code: string; level: number; mute: number }
interface S85Piece { v: number; name: string; bpm: number; tracks: S85TrackState[]; pats: S85Pat[]; chain: number[] }
interface S85LabState { part: string; plays: string; piece: S85Piece }

interface S88S85Api {
  HEX: string;
  LENS: number[];
  MAX_PATS: number;
  MAX_CHAIN: number;
  NAME_MAX: number;
  SOUNDS: { name: string; code: string }[][];
  withDigit(code: string, k: number, n: number): string;
  isCode(v: string): boolean;
  clean(x: unknown): S85Piece;
  fit(t: number, notes: unknown[], len: number): S85Note[];
  tracks(p: S85Piece, E?: S88EditsApi, base?: number): Track[];
  starts(p: S85Piece): number[];
  volumeOf(level: number): number;
  digits(code: string): number[];
  blank(): S85Piece;
}

interface S88Lab85Api {
  read(x: unknown): S85LabState;
  tracks(state: S85LabState): Track[];
  loud(state: S85LabState, t: number): number;
  keys(s: S85LabState): number[] | undefined;
  PARTS: string[];
}

declare var S88Lab85: S88Lab85Api;

interface S88Model {
  envPlayed?: (song: Song) => Song;
  editsBetween?: (was: SongData, is: SongData) => [Path, unknown][] | null;
}

interface Window {
  S88TheoryShelf?: { list?: Partial<WorldThing>[] };
}

interface RackPlayerRound {
  notes: { s: number; n: number; l: number; v?: number; a?: number }[];
  len: number;
  bpm?: number;
}

interface RackPlayerSpec {
  rack(): { path: string; name: string };
  track(): number;
  dial?(g: MicroGraph): void;
  kit?(): boolean;
  round?(): RackPlayerRound | null;
  solo?(): Song | null;
  drone?(): number | null;
}

interface RackPlayerHeld {
  t: number;
  n: number;
  at: number;
  until: number;
}

interface RackPlayerRun {
  engine: DroneEngineHandle;
  gain: GainNode;
  tap: AnalyserNode;
  x: Float32Array<ArrayBuffer>;
  text: string;
  was: Song;
  len: number;
  pending: ReturnType<typeof setTimeout> | number;
}

interface RackPlayerInstance {
  on: boolean;
  held: RackPlayerHeld | null;
  step: number;
  changed: (() => void) | null;
  run: RackPlayerRun | null;
  say: string;
  build(): Promise<{ kit: true } | { graph: MicroGraph; entry: MicroProg; name: string; about?: string }>;
  play(note?: number | null, vel?: number): Promise<boolean>;
  off(): void;
  stop(): void;
  own(): Float32Array | null;
  wave(track: Float32Array | null): Float32Array | null;
}

interface S88RackPlayerApi {
  of(id: string, o?: RackPlayerSpec): RackPlayerInstance | null;
}

declare var S88RackPlayer: S88RackPlayerApi;

interface SeqEnv {
  scale: number[];
  tonic: number;
  span: number;
  beat: number;
  pads: number;
  mono: boolean;
}

interface SeqNote {
  s: number;
  n: number;
  l: number;
  v: number;
}

interface SeqBaseState {
  seed: number;
  from: number;
  bars: number;
  low: number;
  loud: number;
  preset?: string;
}

type SeqOwnDef = [string, string, string, number, number, number, ((v: number) => string)?];

interface SeqPreset<P extends object = object> {
  id: string;
  say: string;
  make(): P;
}

interface SeqRunResult<F = unknown> {
  notes: SeqNote[];
  lane: number[];
  film: F;
}

interface SeqPlayResult<F = unknown> extends SeqRunResult<F> {
  len: number;
  from: number;
}

interface SeqActArgs {
  value?: unknown;
  by?: number;
  frog?: number;
  rock?: number;
  x?: number;
  y?: number;
  note?: number;
  bar?: number;
  step?: number;
  stitch?: number;
  row?: number;
  kind?: string;
  line?: number;
  why?: string;
  on?: number;
  and?: number;
}

interface SeqLabSpec<S extends SeqBaseState, P extends object = Partial<S>, F = unknown> {
  id: string;
  title: string;
  own: SeqOwnDef[];
  presets: SeqPreset<P>[];
  read(o: unknown, s: SeqBaseState): S;
  run(s: S, e: SeqEnv, from: number, len: number): SeqRunResult<F>;
  acts: Record<string, (s: S, a: SeqActArgs) => string | undefined | void>;
  NAMES?: Record<string, string>;
  KINDS?: string;
  kindAt?(s: S, r: number, c: number): string;
  RULES?: readonly unknown[];
}

interface S88SeqKitApi {
  hash(...l: number[]): number;
  env(song: Song, t: number): SeqEnv;
  PLAIN: SeqEnv;
  key(e: SeqEnv, degree: number, low: number): number;
  degree(e: SeqEnv, n: number, low: number): number;
  finish(notes: SeqNote[], e: SeqEnv, len: number): SeqNote[];
  play(id: string, e: SeqEnv, o?: { from?: number; state?: SeqBaseState }): SeqPlayResult;
  define<S extends SeqBaseState, P extends object = Partial<S>, F = unknown>(l: SeqLabSpec<S, P, F>): LabDefInput<S, SeqActArgs>;
  barsOf(s: SeqBaseState, e: SeqEnv): number;
  clamp(v: number, lo: number, hi: number): number;
  mod(a: number, b: number): number;
  whole(v: unknown, lo: number, hi: number, def: number): number;
  MOST: number;
  FAR: number;
}

declare var S88SeqKit: S88SeqKitApi;

interface SextantAlg {
  mods: number[];
  out: number;
  fb: [number, number];
}

interface SextantVoiceState {
  fm: ArrayLike<number>;
  alg?: SextantAlg | null;
}

interface SextantState {
  fm: number[];
  alg: SextantAlg | null;
  smooth: number;
  preset?: string;
  from?: { family: string; seed: number };
}

interface S88SextantVoiceApi {
  OPS: number;
  AT(i: number): number;
  alg(s: SextantVoiceState): SextantAlg;
  classic(): SextantAlg[];
  ratio(f: ArrayLike<number>, i: number, hz?: number): number;
  nearest(r: number): [number, number];
  hzOf(key: number): number;
  curves(s: SextantVoiceState, o?: { key?: number; vel?: number; secs?: number; hold?: number; n?: number; early?: boolean }): { step: number; n: number; g: Float32Array[]; stages: Uint8Array[] };
  times(s: SextantVoiceState, i: number, o?: { key?: number; vel?: number }): number[];
  waves(s: SextantVoiceState, g: ArrayLike<number>, o?: { key?: number; cycles?: number; n?: number; late?: boolean }): { out: Float32Array; ops: Float32Array[]; n: number; cycles: number };
  spectrum(x: ArrayLike<number>, cycles: number, floor?: number): { at: number; amp: number }[];
  bright(s: SextantVoiceState, o?: { key?: number; vel?: number; secs?: number; hold?: number; n?: number; early?: boolean }): { step: number; n: number; loud: Float32Array; bright: Float32Array };
  play(s: SextantVoiceState, o?: { key?: number; vel?: number; secs?: number; hold?: number; sr?: number }): Float32Array;
}

declare var S88SextantVoice: S88SextantVoiceApi;

interface S88SextantApi {
  PRESETS: { id: string; family: string; readonly name: string; make(): SextantState }[];
  read(x: unknown): SextantState;
}

interface S88MachineBuilderApi {
  ID: string;
  START: { id: string; name: string }[];
  SET: Record<string, LabSettingDef<BuilderState>>;
  start(program?: string): BuilderState;
  read(x: unknown): BuilderState;
  seat(s: unknown): number;
  song(s: unknown): Song;
  voices(s: unknown, song?: Song): number[];
  held(len: number): Note[];
  told(s: unknown, at: number): [(string | number)[], unknown][];
  spec(s: unknown, extra: unknown): unknown;
  mounts: unknown;
  from(s: unknown, tr?: Track): unknown;
  track(s: unknown, t: number, song: Song): Track;
}

interface S88AuditionApi {
  furnish(engine: DroneEngineHandle, song: Song, sent: Set<unknown>): Promise<void>;
  takes(engine: DroneEngineHandle, song: Song, sent: Set<unknown>): Promise<void>;
}

interface MachinePlayerRun {
  status: (Pick<EngineStatus, "left"> & { fourth?: unknown }) | null;
  heard: number;
  pending: ReturnType<typeof setTimeout> | number;
  turn: number;
  waits: boolean;
  sent: Set<unknown>;
  bpm: number;
  at: number;
  song: unknown[];
  engine: DroneEngineHandle;
  gain: GainNode;
  ac: AudioContext;
}

interface S88MachinePlayerApi {
  run: MachinePlayerRun | null;
  busy: object | null;
  say: string;
  changed: (() => void) | null;
  able(): boolean;
  now(): unknown;
  start(): Promise<boolean>;
  stop(): void;
  pluck(note: number, v?: number): void;
  touch(i: number, radians: number, far: number): void;
}
declare var S88MachinePlayer: S88MachinePlayerApi;

interface RadioDeckState {
  source: string;
  begin: number;
  end: number;
  speed: number;
  start: number;
  count: number;
  level: number;
  reverse: number;
}
interface RadioBenchState { decks: RadioDeckState[] }
interface ChordHarpState { chord: string; grid: number; take: number[] }
interface S88LabBenchesApi {
  mix(s: RadioBenchState, only?: number): { data: Float32Array<ArrayBuffer>; no: string };
  sound(name: string, k?: number): { data: Float32Array; loop: boolean };
  pitch(s: ChordHarpState, i: number): number;
  CHORDS: Record<string, [number, number, number, number]>;
  player: {
    can(): boolean;
    context(): AudioContext;
    play(data: Float32Array<ArrayBuffer>): void;
    playing(): boolean;
    stop(): void;
  };
}

interface LifeLabState {
  life: LifeSettings & { cells?: number[] | null };
  rows: 8 | 12 | 16 | '8' | '12' | '16';
  len: number;
  gen: number;
  auto: number;
}
interface S88LifePlayApi {
  on: boolean;
  step: number;
  changed: (() => void) | null;
  gen(): number;
  start(t: number): void;
  stop(): number;
  box(s: LifeLabState): Sub;
  grid(s: LifeLabState): LifeGrid;
  notes(s: LifeLabState, gen: number): Note[];
  full(l: unknown): LifeSettings & { cells?: number[] | null };
  spare(l: Partial<SubLifeData> | null | undefined): SubLifeData | null;
}

interface S88VisualMark { tool: string; wide: number; at: number; x: number[]; y: number[] }
interface S88VisualStep {
  type: string;
  amount?: number;
  seed?: number;
  drive?: string;
  a?: number;
  b?: number;
  set?: Record<string, string | number>;
  off?: boolean;
  with?: S88VisualSource;
  marks?: S88VisualMark[];
  moves?: Record<string, VisualMover>;
}
interface S88VisualSource {
  kind: string;
  name: string;
  pic?: string;
  palette?: string;
  clip?: string;
  rate?: number;
  photo?: string;
  gen?: string;
  speed?: number;
  scene?: string;
  every?: number;
  tapePrint?: unknown;
  moves?: Record<string, VisualMover>;
}
interface S88VisualThing extends S88VisualSource { fx: S88VisualStep[] }
interface S88VisualHome { i: number; id: string; sc: string; was: string }
interface S88VisualLabState { thing: S88VisualThing; home: S88VisualHome | null; to: number }
interface S88VisualKnob {
  k: string;
  label: string;
  at: (string | number)[];
  lo?: number;
  hi?: number;
  def?: number;
  step?: number;
  unit?: string;
  names?: string[];
}
interface S88VisualPreset { id: string; readonly name: string; picture?: Record<string, string | number>; steps: S88VisualStep[] }
interface S88VisualLabApi {
  KINDS: string[];
  TOOLS: string[];
  MOST: number;
  MARKS: number;
  PLACE: string[];
  PRESETS: S88VisualPreset[];
  source(o: unknown): S88VisualSource;
  whole(t: unknown): S88VisualThing;
  step(f: unknown): S88VisualStep;
  stepsOf(p: S88VisualPreset): S88VisualStep[];
  knobs(f: S88VisualStep): S88VisualKnob[];
  own(t: S88VisualSource): [string, number, number, number, string, number?][];
  moverAt(s: S88VisualLabState, key: string): { of: { moves?: Record<string, VisualMover> }; k: string } | null;
}
declare var S88VisualLab: S88VisualLabApi;

interface YardThing {
  id: number;
  kind: string;
  note?: number;
  loud?: number;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  every?: number;
  long?: number;
  lean?: number;
  wide?: number;
  turn?: number;
  hits?: number;
  steps?: number;
  chord?: number;
  drops?: number;
  fast?: number;
  tilt?: number;
}

interface YardLfo {
  to: string;
  rate: number;
  depth: number;
  shape: number;
}

interface YardState {
  tempo: number;
  gravity: number;
  bounce: number;
  air: number;
  wind: number;
  len: number;
  low: number;
  loud: number;
  near: number;
  most: number;
  bars: number;
  seed: number;
  track: number;
  follow: number;
  stand: number;
  ground: string;
  tight: number;
  voice: string;
  things: YardThing[];
  lfos: YardLfo[];
  lock?: object;
  preset?: string;
}

interface YardPreset {
  id: string;
  say: string;
  make(): object;
}

interface S88YardApi {
  KINDS: Record<string, string[]>;
  FIELDS: Record<string, [number, number, number, number?]>;
  WORLD: Record<string, [number, number, number, ((v: number) => string)?]>;
  CHOICES: Record<string, [string | number, string][]>;
  SHAPES: number[];
  WIDE: number;
  HIGH: number;
  MOST: number;
  LFOS: number;
  swayed(s: YardState): string[];
  named(t: YardThing): string;
  presets: YardPreset[];
  usual(kind: string, f: string): number;
  mod(a: number, b: number): number;
  hash(...l: number[]): number;
}

interface YardEvent {
  b: number;
  id: number;
  d: number;
  v: number;
  len: number;
  low: number;
  x: number;
  y: number;
  hand?: boolean;
  grid?: boolean;
}

interface YardScheduledEvent extends YardEvent {
  at: number;
}

interface YardPose {
  key: string;
  id: number;
  kind: string;
  t: YardThing;
  x: number;
  y: number;
  a: number;
  at: [number, number] | null;
  long: number | undefined;
  wide: number | undefined;
  r: number;
  v: [number, number];
  since: number;
}

interface YardWorldInstance {
  out: YardEvent[];
  step(): void;
  readonly beat: number;
  readonly state: YardState;
  change(next: YardState): void;
  hold(key: string, x: number, y: number): boolean;
  drop(): void;
  strum(id: string | number, power?: number): void;
  poses(): YardPose[];
  still(): boolean;
  free(): void;
}

interface S88YardWorldApi {
  on: boolean;
  ready(): Promise<boolean>;
  make(s: YardState): YardWorldInstance;
  tape(s: YardState, beats: number): YardEvent[];
  warm(s: YardState, beats: number, then: () => void): boolean;
  notes(s: YardState, e: SeqEnv, events: YardEvent[], len: number, song: Song, lock?: (step: number, key: number) => { n: number; x?: unknown }): (SeqNote & { x?: unknown })[];
  tight(s: YardState, b: number): number;
  shaper(): (s: YardState, q: YardScheduledEvent, ms: number) => YardScheduledEvent | null;
  perBeat(e: SeqEnv, song: Song): number;
  value(s: YardState, k: string, b: number): number;
  marks(hits: number, steps: number): number[];
  STEPS: number;
}

interface RapierVec3 { x: number; y: number; z: number }
interface RapierQuat { x: number; y: number; z: number; w: number }
interface RapierCollider {
  handle: number;
  setRestitution(v: number): void;
}
interface RapierColliderDesc {
  setTranslation(x: number, y: number, z: number): RapierColliderDesc;
  setRotation(q: RapierQuat): RapierColliderDesc;
  setRestitution(v: number): RapierColliderDesc;
  setRestitutionCombineRule(r: number): RapierColliderDesc;
  setDensity(d: number): RapierColliderDesc;
  setCollisionGroups(g: number): RapierColliderDesc;
  setFriction(f: number): RapierColliderDesc;
  setSensor(on: boolean): RapierColliderDesc;
  setActiveCollisionTypes(t: number): RapierColliderDesc;
  setActiveEvents(e: number): RapierColliderDesc;
}
interface RapierRigidBodyDesc {
  enabledTranslations(x: boolean, y: boolean, z: boolean): RapierRigidBodyDesc;
  lockRotations(): RapierRigidBodyDesc;
  setCanSleep(v: boolean): RapierRigidBodyDesc;
  setLinearDamping(d: number): RapierRigidBodyDesc;
  setTranslation(x: number, y: number, z: number): RapierRigidBodyDesc;
  setRotation(q: RapierQuat): RapierRigidBodyDesc;
  setLinvel(x: number, y: number, z: number): RapierRigidBodyDesc;
  setCcdEnabled(v: boolean): RapierRigidBodyDesc;
  setGravityScale(g: number): RapierRigidBodyDesc;
  setAdditionalMassProperties(mass: number, com: RapierVec3, inertia: RapierVec3, frame: RapierQuat): RapierRigidBodyDesc;
}
interface RapierRigidBody {
  translation(): RapierVec3;
  rotation(): RapierQuat;
  linvel(): RapierVec3;
  angvel(): RapierVec3;
  mass(): number;
  isDynamic(): boolean;
  numColliders(): number;
  collider(i: number): RapierCollider;
  setTranslation(v: RapierVec3, wake: boolean): void;
  setRotation(q: RapierQuat, wake: boolean): void;
  setNextKinematicTranslation(v: RapierVec3): void;
  setNextKinematicRotation(q: RapierQuat): void;
  setLinvel(v: RapierVec3, wake: boolean): void;
  setAngvel(v: RapierVec3, wake: boolean): void;
  setLinearDamping(d: number): void;
  applyImpulse(v: RapierVec3, wake: boolean): void;
}
interface RapierJoint {
  configureMotorModel(m: number): void;
  configureMotorPosition(target: number, stiffness: number, damping: number): void;
  setLimits(lo: number, hi: number): void;
}
interface RapierEventQueue {
  drainCollisionEvents(cb: (a: number, b: number, started: boolean) => void): void;
  free(): void;
}
interface RapierWorld {
  timestep: number;
  numSolverIterations: number;
  gravity: RapierVec3;
  createRigidBody(desc: RapierRigidBodyDesc): RapierRigidBody;
  createCollider(desc: RapierColliderDesc, body: RapierRigidBody): RapierCollider;
  createImpulseJoint(data: object, a: RapierRigidBody, b: RapierRigidBody, wake: boolean): RapierJoint;
  removeRigidBody(body: RapierRigidBody): void;
  step(queue: RapierEventQueue): void;
  free(): void;
}
interface RapierModule {
  init(): Promise<void>;
  World: new (gravity: RapierVec3) => RapierWorld;
  EventQueue: new (autoDrain: boolean) => RapierEventQueue;
  RigidBodyDesc: {
    dynamic(): RapierRigidBodyDesc;
    fixed(): RapierRigidBodyDesc;
    kinematicPositionBased(): RapierRigidBodyDesc;
    kinematicVelocityBased(): RapierRigidBodyDesc;
  };
  ColliderDesc: {
    ball(r: number): RapierColliderDesc;
    cuboid(hx: number, hy: number, hz: number): RapierColliderDesc;
  };
  JointData: {
    revolute(a1: RapierVec3, a2: RapierVec3, axis: RapierVec3): object;
  };
  ActiveCollisionTypes: { ALL: number };
  ActiveEvents: { COLLISION_EVENTS: number };
  CoefficientCombineRule: { Multiply: number };
  MotorModel: { AccelerationBased: number };
}

interface WestLead {
  fromCh: number;
  fromOut: number;
  toKind: 'mix' | 'dist';
  toCh: number;
  toIdx: number;
}

interface WestState {
  power?: boolean;
  running: boolean | number;
  preset: string;
  scale: string;
  rootMidi: number;
  master: number;
  spring: number;
  mixer: number[][];
  inputMute: (boolean | number)[][];
  distLevel: number[];
  vsKnobs: number[][];
  compass: { x: number; y: number }[];
  rates: number[];
  leads: WestLead[];
  matrixBias: number[][];
}

interface WestPreset {
  id: string;
  name: string;
  scale: string;
  rootMidi: number;
  master: number;
  spring: number;
  mixer: number[][];
  distLevel: number[];
  vsKnobs: number[][];
  rates: number[];
  matrixBias: number[][];
}

interface WestDspApi {
  CHANNELS: { id: number; code: string; name: string; short: string; inputs: string[]; baseOct: number }[];
  SCALES: Record<string, number[]>;
  PRESETS: Record<string, WestPreset> & { sf1966: WestPreset };
  createState(presetId?: string): WestState;
  applyPreset(state: WestState, presetId: string): WestState;
  repatchLead(state: WestState, fromCh: number, fromOut: number, toKind: 'mix' | 'dist', toCh: number, toIdx: number): void;
  resetLeads(state: WestState): void;
  toggleMatrixPin(state: WestState, ch: number, out: number): void;
}

interface SynthbookControlSpec { id: string; name?: string; label?: string; val?: number; on?: boolean; x0?: number; y0?: number; rows?: number; cols?: number; rowLabels?: string[]; colLabels?: string[]; def?: number[] | number[][]; count?: number }
interface SynthbookPageSpec {
  knobs?: SynthbookControlSpec[];
  sliders?: SynthbookControlSpec[];
  rockers?: SynthbookControlSpec[];
  xys?: SynthbookControlSpec[];
  ribbon?: SynthbookControlSpec;
  matrices?: SynthbookControlSpec[];
  bars?: SynthbookControlSpec[];
  steps?: SynthbookControlSpec[];
}
interface SynthbookNote { s: number; n: number; l: number; v: number; a?: number; g?: number }
interface SynthbookPage {
  id: string;
  num: number;
  title: string;
  rackPath: string;
  kit?: string;
  mono?: boolean;
  bpm?: number;
  beat?: number;
  held?: number;
  len?: number;
  drone?: number;
  fx?: string[];
  riff?: (number | number[])[];
  fixed?: Record<string, number>;
  wire?: Record<string, string>;
  more?(v: Record<string, number>): Record<string, number>;
  notes?(v: Record<string, number>): SynthbookNote[];
  spec?: SynthbookPageSpec;
}
interface SynthbookState {
  page: string;
  riff: number;
  sheets: Record<string, Record<string, number>>;
}
interface SynthbookControl { name: string; def: number; flag: boolean }
interface SynthbookWire { control: string; place: string; lo: number; hi: number; curve: string }
interface SynthbookWholeNode {
  fx?: Insert[];
  sheet?: Record<string, number>;
  inner: { nodes: MicroNode[] };
}
interface SynthbookWholeRef {
  name: string;
  whole: { page?: string };
  node: SynthbookWholeNode;
}
interface SynthbookHostParam { module: string; node: string; param: string; why?: string }
interface SynthbookBuilt { graph?: MicroGraph; entry?: MicroProg; name?: string; kit?: boolean }
interface S88SynthbookPagesApi { PAGES: SynthbookPage[] }
interface S88SynthbookLabApi {
  PAGES: SynthbookPage[];
  rack(): { path: string; name: string };
  kit(): boolean;
  dial(g: MicroGraph): number;
  track(any?: boolean, song?: Song): number;
  pageAt(song: Song | null | undefined, t: number): SynthbookPage | null;
  round(): { notes: SynthbookNote[]; len: number; bpm: number } | null;
  drone(): number | null;
  tune(): { notes: SynthbookNote[]; len: number };
  tuneOf(p: SynthbookPage, v: Record<string, number>): { notes: SynthbookNote[]; len: number };
  bpmOf(p: SynthbookPage, v: Record<string, number>): number;
  sheetOf(p: SynthbookPage): Record<string, number> | undefined;
  set(g: MicroGraph, at: Map<string, number>, name0?: string): number;
  solo(song?: Song): Song | null;
  mount(song: Song, t: number, built: SynthbookBuilt, p?: SynthbookPage, v?: Record<string, number>): Op[];
  follow(was: SynthbookState, is: SynthbookState, song?: Song): Op[];
  controls(id: string): Map<string, SynthbookControl>;
  wiresOf(p: SynthbookPage): SynthbookWire[];
  namesOf(p: SynthbookPage): Map<string, string>;
  knobOf(x: SynthbookWholeRef, k: string, list: SynthbookHostParam[]): SynthbookHostParam | null;
  places(p: SynthbookPage, v: Record<string, number>): Map<string, number>;
  faceOf(x: SynthbookWholeRef): Record<string, number>;
  turned(song: Song, t: number, _at: unknown, x: SynthbookWholeRef, set: object | null | undefined, quick: boolean): { error: string; ops: Op[] };
  menu(x: SynthbookWholeRef): { key: string; say: string; set?: string; run?: string }[];
  tuneAt(x: SynthbookWholeRef): { notes: SynthbookNote[]; len: number } | null;
  pageOf(id: unknown): SynthbookPage | undefined;
}

interface PlateRate { n: number; d: number }
interface PlateWay { a: number; kind: 'cross' | 'oval' | 'clutch'; n?: number; hold?: number; lean?: number; when: number }
interface PlateAdds { a: number; b: number | null; ka: number; kb: number }
interface PlateArbor {
  i: number; teeth: number[]; dir: number; even: boolean; zero: number;
  x: number; y: number; rate: PlateRate | null; fast: boolean;
  way?: PlateWay; adds?: PlateAdds; still?: boolean;
}
interface PlateShape { id: number; what: string; x: number; y: number; z: number; r: number }
interface PlateRim { x: number; y: number; r: number; z: number; turn: number; teeth: number; arbor: number }
interface PlateLink {
  kind: string; a: number; to: number; b?: number | null;
  ra?: number; rb?: number; from?: number; part: number;
  x: number; y: number; x2?: number; y2?: number; z: number;
  slots?: number; when?: number; lean?: number; n?: number; hold?: number; grip?: number; ka?: number; kb?: number;
}
interface BuilderNote { s: number; n?: number; l: number; v: number; o?: number }
interface BuilderPart {
  id: number; kind: string; teeth: number;
  by?: number; on?: number; at?: number; x?: number; y?: number;
  to?: number; far?: number; out?: number;
  low?: number; what?: string; hz?: number; pad?: number; spring?: number; note?: number;
  voices?: number; when?: number; slots?: number; lean?: number;
  of?: number; hold?: number; from?: number; grip?: number;
  teeth2?: number; chain?: number;
  len?: number; notes?: BuilderNote[]; came?: BuilderNote[]; cameLen?: number; voice?: number;
}
interface BuilderCore {
  next: number;
  parts: BuilderPart[];
  lock: string;
  comb: { gap: number; stiff: number; held: number };
  drive: { fly: number; error: number; weight: number };
  felt: number;
  board: number;
  level: number;
}
interface BuilderSaved extends BuilderCore { name: string }
interface BuilderState extends BuilderCore {
  preset: string;
  name?: string;
  roomSlot?: number;
  roomKind?: string;
  transform?: object;
  saved?: Record<string, BuilderSaved>;
}
interface PlateState { parts: BuilderPart[] }
interface PlateBuiltPart {
  id: number; p?: BuilderPart; kind: string; teeth: number; parent?: number | null;
  x: number; y: number; z: number; ox?: number; oy?: number;
  arbor: number; out: number; top?: number; second?: number | null;
  rim: PlateRim; gear?: PlateRim; sounder?: { x: number; y: number; r: number };
  shapes: PlateShape[];
}
interface PlateResult {
  parts: Map<number, PlateBuiltPart>;
  arbors: PlateArbor[];
  links: PlateLink[];
  all: PlateShape[];
  order: PlateBuiltPart[];
  first: PlateBuiltPart;
  names?: string[];
}
interface PlateFitResult { how: string; near: number; part: BuilderPart; x: number; y: number }
interface PlateSpec {
  arbors: number[][];
  names: string[];
  links: (string | number)[][];
  box?: object;
  cams: object[];
  bellows: object[];
  rod?: { arbor: number; when: number };
}
interface S88MachinePlateApi {
  W: number; H: number; QUICK: number;
  FIRST: { id: number; x: number; y: number; teeth: number };
  FIXED: { x: number; y: number; r: number }[];
  LIMIT: Record<string, number> & { parts: number; arbors: number };
  DISC: number; CAM: number; OVAL: number; SPROCKET: number;
  BODY: Record<string, number>; ARM: number;
  plate(s: PlateState, but?: BuilderPart): PlateResult;
  turns(P: PlateResult, at: number): number[];
  round(P: PlateResult, v: PlateBuiltPart): number;
  names(P: PlateResult): string[];
  fit(s0: PlateState, p: BuilderPart, x: number, y: number, ease?: number, o?: { was?: Partial<BuilderPart>; far?: number }): PlateFitResult | null;
  drop(s0: PlateState, p: BuilderPart, x: number, y: number, near?: number | null): PlateFitResult | null;
  room(s: PlateState, id: number): { part: number; by: number } | null;
  under(s: PlateState, id: number): number[];
  held(s: PlateState, id: number): number[];
  lifted<S extends PlateState>(s: S, id: number): S;
  joined<S extends PlateState>(s: S): S;
  set<S extends PlateState>(s: S, p: BuilderPart): S;
  clash(P: PlateResult, v: PlateBuiltPart): number | null;
  star(x: number, slots: number): number;
  oval(x: number, lean: number): number;
  clutch(x: number, n: number, hold: number): number;
  way(w: PlateWay, x: number): number;
  high(v: number): number;
  spec(s: PlateState, plays: (p: BuilderPart) => object): PlateSpec;
  over(n: number, d: number): PlateRate;
  mod(v: number, m: number): number;
}

/** ui/os/core/lab-shapes.js: two figures over one scale, and the score they play */
interface ShapesState { mask: number; motion: string; variation: number; seed: number }
interface LabStates { shapes: ShapesState }
interface ShapesVertex { index: number; x: number; y: number; on: boolean; n: number }
interface ShapesFigure { name: string; index: number; vertices: ShapesVertex[]; /** the corner sounding, or -1 */ current: number }
interface ShapesScore extends ShapesState {
  len: number;
  pulse: number;
  playing: boolean;
  track: number;
  shapes: ShapesFigure[];
  notes: SeqNote[];
}
interface S88ShapesApi {
  snapshot(song?: Song, state?: unknown, t?: number): ShapesScore;
  play(t: number): void;
  stop(): void;
  on(shape: number, index: number): boolean;
  /** the eighth being played, or -1 */
  pulse(): number;
}
declare var S88Shapes: S88ShapesApi;

/** a command of a lab (A.labCommands): any command, or one of the lab's own acts */
interface LabCommandSpec extends Partial<CommandSpec> {
  id: string;
  act?: string;
  choices?(state: object, args: CommandArgs): unknown[];
}
interface S88AppApi {
  labCommands(id: string, o: { what: string; icon?: string; track?: boolean; writes?: string[] }, list: LabCommandSpec[]): void;
  /** the track a lab's sound or notes go to, -1 for none */
  labTrack(t: number | null | undefined, prefer?: number): number;
  /** a lab's notes as a new pattern on track t, as ops */
  labNotes(t: number, name: string, notes: SeqNote[], len: number, more?: object): Op[];
}

/** ui/shapes-map.js and ui/shapes-lab.js: the same commands for Atlas, the instrument and a rehearsal */
type ShapesView = import('../../types/command-map.js').CommandView;
interface ShapesMap extends CommandGraphMap {
  score(): ShapesScore;
  views(): ShapesView[];
}
type CommandGraphMap = import('../lib/command-graph/index.js').CommandMap;
interface ShapesHost { getSong(): Song; selectedTrack(): number }
declare var S88ShapesMap: (track: () => number) => ShapesMap;
declare var S88ShapesLab: {
  mount(container: HTMLElement, host: ShapesHost,
    createAtlas?: (box: HTMLElement, map: ShapesMap,
      options: import('../../types/command-map.js').CommandAtlasOptions) => { destroy(): void }): Promise<void>;
  stop(): void;
};

/** ui/tutorials/card.js: a lesson as data, and what a step looks for in the song. Everything counts from 1 */
interface LessonCheck {
  part?: number; track?: number; drum?: number; own?: boolean;
  parts?: number; meter?: string;
  /** bars heard, or the parts heard in this order */ listen?: number | number[];
}
/** a note as it is written: [step, name, length, velocity], or the step of a drum */
type LessonNote = number | [step: number, name?: string | number, length?: number, velocity?: number];
/** what a step's button does */
interface LessonMove {
  say?: string; run?: string; args?: CommandArgs;
  notes?: LessonNote[]; drum?: number; from?: number; own?: boolean | undefined;
}
interface LessonStep {
  fact: string; check: LessonCheck; at: string; do: LessonMove;
  goal: string; why: string; ask: string; recap: string;
  focus?: string | string[] | undefined; after?: string[]; priority?: number;
}
/** a step of a planned lesson, before it is bound to the editor */
interface LessonDraft extends Partial<LessonStep> {
  fact: string; check: LessonCheck;
  example?: Exclude<LessonNote, number>[];
}
interface LessonStart { bpm?: number; key?: string; scale?: string; len?: number; bars?: number; chords?: [string, string, number][]; sounds?: [number, string, number?][] }
interface Lesson {
  title: string; about: string; finish: string; steps: LessonStep[];
  copy?: string; order?: number; song?: string; start?: LessonStart;
  plans?: (string | { wait: string })[][];
}
interface LessonGesture {
  front?: { section: number; track: number; pattern: number } | undefined;
  commands: { id: string; args: CommandArgs }[];
}
interface S88LessonApi {
  read(source: string): Promise<Lesson>;
  prepared(song: Song, start: LessonStart | undefined): Song;
  compile(lesson: Lesson, id: string): CompiledGoal;
  /** the commands of a step as the song stands; null when its place is not there */
  gesture(step: LessonStep, song: Song, move?: LessonMove): LessonGesture | null;
  achieved(step: LessonStep, song: Song, done: boolean): boolean;
  assess(goal: CompiledGoal, lesson: Lesson, song: Song,
    observe: (fact: string) => boolean | undefined): ReturnType<GoalEngine['assess']>;
}
declare var S88Lesson: S88LessonApi;
