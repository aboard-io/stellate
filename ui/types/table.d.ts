// STELLATE 88: shared declarations for ui/table/*.js (The Room / Tabletop).
// Zero `any`; merges into existing global interfaces (video-synth.d.ts, classics.d.ts, etc.)
// without duplicating any `declare var`.

// ======================================================================= geometry & math
type TableVec2 = [number, number];
type TableVec3 = [number, number, number];
type TableRgb = [number, number, number];
type TableMat4 = Float32Array;
type TableQuatTuple = [number, number, number, number];

interface TableQuat {
  x: number;
  y: number;
  z: number;
  w: number;
}

// ======================================================================= solids (ui/table/solid.js)
type TableSolidBox = ['box', number, number, number, number, number, number, number?, number?];
type TableSolidCylinder = ['cylinder', number, number, number, number, number];
type TableSolidSphere = ['sphere', number, number, number, number];
type TableSolidCapsule = ['capsule', number, number, number, number, number, number?];
type TableSolidSpec = TableSolidBox | TableSolidCylinder | TableSolidSphere | TableSolidCapsule;

interface TableFlat {
  p: TableVec2[];
  r: number;
  lo: number;
  hi: number;
  x: number;
  y: number;
  far: number;
}

interface TableBody {
  id: string;
  x: number;
  y: number;
  turn: number;
  solids: Array<TableSolidSpec | TableFlat>;
  flat?: TableFlat[] | undefined;
  key?: string | undefined;
}

interface TableTie {
  ends: [string, string];
  line(a: TableBody, b: TableBody): TableBody;
}

interface S88TableSolidApi {
  AIR: number;
  HAIR: number;
  flats(b: TableBody): TableFlat[];
  apart(a: TableFlat, b: TableFlat, enough?: number): number;
  gap(a: TableBody, b: TableBody): number;
  clear(a: TableBody, others: readonly TableBody[], air?: number): boolean;
  near(a: TableBody, here: readonly TableBody[], ties?: readonly TableTie[], clearance?: number): TableVec2;
  settle(bodies: readonly TableBody[], ties?: readonly TableTie[]): TableBody[];
  line(points: readonly TableVec3[], r: number, half?: number): TableFlat[];
  round(points: readonly TableVec3[], bodies: readonly TableBody[], r: number): TableVec3[];
}

// ======================================================================= physics hands (ui/table/hands.js)
interface TableHandWasm {
  memory: WebAssembly.Memory;
  _initialize?(): void;
  begin(): void;
  end(): void;
  thing(x: number, y: number, a: number, fixed: number, mine: number): number;
  solid(n: number, which: number, a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number): void;
  weighs(n: number, m: number, z: number, flat: number, round: number): void;
  carried(n: number, on: number): void;
  unbelt(): void;
  belt(x: number, y: number, lo: number, long: number, w: number, h: number, deg: number): void;
  tied(n: number): void;
  sends(n: number, vx: number, vy: number, vz: number, wz: number): void;
  step(dt: number): void;
  is(n: number): number;
  numbers(): number;
}

interface TableHandPose {
  x: number;
  y: number;
  z: number;
  q: TableQuatTuple;
}

interface TableHandPlaces {
  things: Array<[number, number, number, number]>;
  mics: Array<[number, number, number]>;
}

interface TableHandGrip {
  to(x: number, y: number): void;
  turn(degrees: number): void;
  let_go(): void;
  step(dt: number): boolean;
  places(): TableHandPlaces;
  pose(id: string): TableHandPose | null;
  end(): void;
  song?: Song;
}

interface S88TableHandsApi {
  load(bytes?: BufferSource | null): Promise<boolean>;
  ready(): boolean;
  own(): TableHandWasm | null;
  make(T: S88TabletopApi, s: TableState, loop: readonly TableSolidSpec[], id: string): TableHandGrip | null;
  push(T: S88TabletopApi, s: TableState, loop: readonly TableSolidSpec[], id: string, x: number, y: number, turn?: number | null): TableHandPlaces | null;
}

// ======================================================================= tabletop model & kinds
interface TableWearEntry {
  slot?: number;
  count?: number;
  at?: number;
  depth?: number;
  indexed?: number;
}

interface TableHolderSpec {
  type: string;
  shift: TableVec3;
  target: TableVec3;
}

interface TableTakeSpec {
  what: string;
  name: string;
  lo: number;
  hi: number;
  unit?: string;
  hint?: string;
}

interface TableNearSpec {
  at: TableVec3;
  wide: number;
  high: number;
  from?: number;
  down?: number;
  lean?: number;
  phone?: Partial<TableNearSpec>;
}

interface TableGearSpec {
  steps: number | string;
  step: number;
  high: number;
  drives: boolean;
  alone: boolean;
  reach: number;
  rim: number[];
  arbors: Array<[number, number, number]>;
}

type TableBodyForm = [string, ...TableSolidSpec[]];

interface TableMadePart {
  part: string;
  of: readonly string[];
}

interface TableRoomFinish {
  back: number;
  dull: number;
  colour: TableRgb;
  texture: number;
}

interface TableRoll {
  name?: string;
  length: number;
  from?: number;
  again?: number;
  notes: number[];
}

interface TableRollHoles {
  length: number;
  again: boolean | number;
  parts: number;
  holes: Array<[number, number, number, number]>;
}

type TableLie = [string, number, number];
type TablePin = [number, number];
type TableString = [number, number, number, number, number, number?];
type TableMic = [number, number, number] & { lean?: TableHandPose };
type TableThrown = [string, number, number, number, number, number, number, number, number];

interface TableRoomBox {
  w: number;
  d: number;
  h: number;
  walls: string;
  mix: number;
  dragging?: boolean;
}

interface TableThing {
  slot: number;
  kind: string;
  x: number;
  y: number;
  turn: number;
  set: Record<string, number>;
  pins: TablePin[];
  lies: TableLie[];
  roll?: TableRoll | null;
  worn?: number[];
  box?: TableVec3 | null;
  horn?: [number, number, number] | null;
  knob?: string | null;
  hears?: boolean;
  seq?: unknown;
  video?: {
    channel?: string;
    hold?: number | null;
    arm?: number | null;
    B?: unknown;
    bank?: Array<{ name: string; item: VideoPatchState }>;
    wire?: Record<string, string>;
    [key: string]: unknown;
  };
  lean?: TableHandPose;
  transform?: TransformProgram;
}

interface TableState {
  things: TableThing[];
  strings: TableString[];
  mics: TableMic[];
  thrown?: TableThrown[];
  flings?: Array<[number, number, (number | null)?, ...unknown[]]>;
  flingVersion?: number;
  room?: TableRoomBox | null;
  chosen: number;
  cloth?: boolean;
  light?: number;
  style?: string;
  direct?: boolean | number;
  seed: number;
  from?: string;
}

interface TableStartPreset {
  id: string;
  name: string;
  folder?: string;
  from?: string;
  tape?: string;
  nearSlot?: number;
  playerIds?: undefined;
  path?: string;
  things: ReadonlyArray<Record<string, unknown> & { slot: number; kind: string }>;
  strings?: ReadonlyArray<readonly number[]>;
  mics?: ReadonlyArray<readonly number[]>;
  room?: TableRoomBox;
  chosen?: number;
  bars?: number;
  light?: number;
  level?: number;
  machine?: boolean;
  thrown?: ReadonlyArray<readonly (string | number)[]>;
  players?: readonly unknown[];
  [key: string]: unknown;
}

interface TableThingRaw {
  id: string;
  v?: number;
  title: string;
  about?: string;
  dials: ReadonlyArray<Record<string, unknown>>;
  groups: ReadonlyArray<readonly [string, readonly string[]]>;
  ins: readonly string[];
  outs: readonly string[];
  belt?: boolean | readonly number[] | undefined;
  prints?: boolean | undefined;
  one?: boolean | undefined;
  handles: ReadonlyArray<readonly string[]>;
  presets: ReadonlyArray<readonly unknown[]>;
  when?: Record<string, string> | undefined;
  main?: string | undefined;
  native?: string | undefined;
  price?: number | undefined;
  size: readonly number[];
  grams: number;
  solids: ReadonlyArray<readonly (string | number)[]>;
  gear?: Record<string, unknown> | null | undefined;
  pins?: boolean | undefined;
  pegs?: ReadonlyArray<readonly number[]> | undefined;
  wears?: boolean | undefined;
  wear?: Record<string, TableWearEntry> | undefined;
  holder?: Record<string, unknown> | undefined;
  lays?: readonly string[] | undefined;
  takes?: ReadonlyArray<Record<string, unknown>> | undefined;
  roll?: boolean | undefined;
  near?: Record<string, unknown> | undefined;
  shelf?: string | undefined;
  shoe?: readonly unknown[] | undefined;
  finishes?: readonly string[] | undefined;
  bodies?: ReadonlyArray<readonly unknown[]> | undefined;
  made?: ReadonlyArray<TableMadePart> | undefined;
  strings?: boolean | readonly number[] | undefined;
  breaks?: boolean | undefined;
  [key: string]: unknown;
}

interface TableStatus {
  things?: Record<number, number[]>;
  loose?: Array<[number, number, number, number, number, number]>;
  bodies?: number[][];
  pos?: unknown;
  [key: string]: unknown;
}

interface TableTrain {
  root: number;
  ratio: number;
  sign: number;
  by: number;
  jam: boolean;
  belt?: boolean;
  on: [number, number];
}

interface TableRimPos {
  x: number;
  y: number;
  r?: number;
}

interface TableWornInfo {
  told: number[];
  more: number[];
}

interface TableStandsApi {
  read(song: Song): TableState | null;
  stood(state: TableState | null, kind: string, at: object): { why: string } | { next: TableState; slot: number };
  stands(slot: number, name: string): NonNullable<Track['host']>;
  kept(song: Song, next: TableState): Op[];
  sing(song: Song, body: TableThing): Op[];
  connect(song: Song, t: number): Op[];
  figure(slot: number): number | undefined;
  chorus(slot: number): number[];
  PLAYED: readonly string[];
  SYNTH: string;
  SPEAKER: string;
  cannot(song: Song, k: number): boolean;
  rackAt(song: Song, k: number): unknown;
  slotAt(song: Song, k: number): number;
  deskWidth?(song: Song): number;
  at(song: Song, slot: number): number[];
  named(name: string): string;
}

// Merge tabletop properties into S88BenchDial, S88BenchKind, S88TabletopApi (declared in video-synth.d.ts)
interface S88BenchDial {
  id: string;
  lo: number;
  hi: number;
  unit?: string;
  rest: number;
}

interface S88BenchKind {
  nativeCount?: number;
  id: string;
  about?: string;
  dials: S88BenchDial[];
  handles: ReadonlyArray<readonly [string, string]>;
  size: TableVec3;
  grams: number;
  solids: TableSolidSpec[];
  gear?: TableGearSpec | null;
  pins?: boolean;
  pegs?: TablePin[];
  wear?: Record<string, TableWearEntry>;
  holder?: TableHolderSpec;
  lays?: string[];
  takes?: TableTakeSpec[];
  roll?: boolean;
  near?: TableNearSpec;
  shelf?: string;
  shoe?: [TableSolidSpec, string];
  finishes?: string[];
  bodies?: TableBodyForm[];
  made?: TableMadePart[];
  strings?: boolean;
  breaks?: boolean;
}

interface S88TabletopApi {
  MOST: number;
  LAID: number;
  LAY: [number, number];
  KEYS: [number, number];
  HOLES: number;
  WALLS: readonly string[];
  BREAKS: readonly string[];
  SINGER_BREAKS: readonly string[];
  START: TableStartPreset[];
  acts: { take(state: TableState, args: {slot:number}): TableState | string;
    add(state: TableState, args: {kind:string}, loop: TableSolidSpec[]): TableState | string };
  stands: TableStandsApi;
  clamp(v: number, lo: number, hi: number): number;
  at(s: TableState | null | undefined, slot: number): TableThing | undefined;
  state(raw: TableStartPreset | TableState, loop?: readonly TableSolidSpec[]): TableState;
  bodies(s: TableState, loop?: readonly TableSolidSpec[]): TableBody[];
  belts(s: TableState): TableTie[];
  near: S88TableSolidApi['near'];
  loop(song: Song): TableSolidSpec[];
  meant(dial: S88BenchDial, value: number): number;
  asked(dial: S88BenchDial, meantValue: number): number;
  value(thing: TableThing | VideoThing, key: string): number;
  called(table: TableState | null | undefined, thing: TableThing | VideoThing): string;
  plain(kind: string): boolean;
  playable(kind: string): boolean;
  onCastors(thing: TableThing | undefined, status: TableStatus | null | undefined): TableThing | undefined;
  lying(s: TableState, q: TableThrown): ThrowPlaced | null;
  holes(roll: TableRoll): TableRollHoles;
  punched(parts: unknown, opts: { name?: string; pedal?: boolean }): { notes: number[]; name: string; length: number };
  more(status: TableStatus | null | undefined, slot: number): number[] | null;
  asWorn(thing: TableThing | undefined): TableWornInfo | null;
  reach(kind: S88BenchKind, thing: TableThing): number;
  steps(thing: TableThing): number;
  rim(thing: TableThing): number;
  rims(thing: TableThing): TableRimPos[];
  arm(thing: TableThing): number;
  trains(s: TableState): Record<number, TableTrain>;
  sided(was: TableState, now: TableState): TableState;
  sizeOf(thing: TableThing): TableVec3;
  noteAt(thing: TableThing, high: number, song: Song): number | null;
  material(thing: TableThing, part: string, one?: string): string;
  carried(s: TableState, micIndex: number, pos: unknown): TableMic;
  setTransform(s: TableState, slot: number, prog: TransformProgram | null): TableState;
  runTransform(thing: TableThing | null | undefined, notes: TransformNote[], ctx: TransformCtxInput): TransformNote[];
}

// ======================================================================= thrown (ui/table/throw.js, throw-hand.js)
type TableThrowKind = 'brick' | 'ball' | 'coin' | 'mallet' | 'axe' | 'shot';

interface ThrowPlaced {
  x: number;
  y: number;
  z: number;
  q: TableQuat;
}

interface ThrowAimResult {
  from: TableVec3;
  way: TableVec3;
}

interface ThrowHandOptions {
  run: TableRunFn;
  room: TapeRoomInstance;
  table: () => TableState | null;
  says: (xy: TableVec2, text: string) => void;
  hush: () => void;
  chosen: () => number | undefined;
  paint: () => void;
  stage: HTMLElement;
}

interface ThrowHandController {
  box: HTMLElement;
  paint(s: TableState | null, hidden: boolean): void;
  begin(ev: PointerEvent, xy: TableVec2, canvas: HTMLCanvasElement): boolean;
  move(ev: PointerEvent): boolean;
  end(ev: PointerEvent): boolean;
  busy(): boolean;
  off(): void;
}

interface ThrowLookDrawArg {
  T: S88TabletopApi;
  state: TableState;
  late: number;
  frame(m: TableMat4): TableMat4;
}

interface S88TableThrowApi {
  KINDS: TableThrowKind[];
  placed(T: S88TabletopApi, s: TableState, q: TableThrown): ThrowPlaced | null;
  throws(
    call: (cmd: string, ...args: unknown[]) => Promise<unknown>,
    T: S88TabletopApi,
    s: TableState,
    o: { what: string; from: TableVec3; way: TableVec3; spin?: number; one?: number }
  ): Promise<number[] | null>;
  aim(
    T: S88TabletopApi,
    s: TableState,
    o: { what?: string; slot?: number | null; to?: TableVec2 }
  ): ThrowAimResult;
  roof(T: S88TabletopApi, s: TableState, x: number, y: number): number;
  turned(q: TableQuat): TableQuat;
  corners(w: string): TableVec3[];
  spun(q: TableQuat, v: TableVec3): TableVec3;
  poseOf(what: string): TableQuat;
  make(o: ThrowHandOptions): ThrowHandController;
  look: {
    shapes(K: StandShapeKit): Record<string, RoomMeshData>;
    draw(P: StandDrawPen, t: ThrowLookDrawArg): void;
  };
  flying(): boolean;
}

// ======================================================================= 3D shapes, stand, looks, works, piano-life
interface RoomMeshData {
  v: number[];
  i: number[];
  transient?: boolean;
}

interface RoomMeshHandle {
  v: number[];
  i: number[];
  drop(): void;
}

interface RoomFilmHandle {
  tex: WebGLTexture;
  put(canvas: HTMLCanvasElement): void;
  end(): void;
}

interface StandPartOwner {
  kind: string;
  one: number;
  id: number;
  batch?: string;
}

type RoomDrawRow = [
  RoomMeshHandle,
  TableMat4,
  number,
  TableRgb,
  number,
  (WebGLTexture | null | undefined)?,
  (StandPartOwner | null | undefined)?,
  (number[] | null | undefined)?
];

interface StandTransformOpts {
  x?: number;
  y?: number;
  z?: number;
  turn?: number;
  tip?: number;
  roll?: number;
  size?: number | TableVec3 | number[];
  glow?: number;
  how?: number[] | null;
}

interface StandFilmSource {
  canvas?: HTMLCanvasElement | null;
  label?: string | null;
  stamp?: string | number | null;
  tex?: WebGLTexture | null;
  pending?: boolean;
}

interface StandFractureSource {
  name: string;
  ids?: number[];
  axes: [number, number];
  grain: number;
  rib?: boolean;
  pitch?: number;
  skin?: number;
  side?: number;
  cap?: number | string;
  wood?: string;
  material: string;
  colour?: TableRgb | null;
  how?: number[] | null;
  move?: TableVec3;
  fixed?: [number, number, number, number, number, number];
  stride?: [number, number];
  dense?: Record<number, [number, number]>;
}

interface StandFracturePart {
  name: string;
  role: string;
  shape: RoomMeshData;
  material: string;
  colour?: TableRgb | null;
  how?: number[] | null;
}

interface StandShapeKit {
  readonly TEETH: number;
  readonly TAU: number;
  fracture(form: TableBodyForm, sources: StandFractureSource[], mesh: (name: string) => RoomMeshData | null | undefined): StandFracturePart[][];
  torn(surface: (a: number, v: number, oval: number) => TableVec3, length: number, n: number, ends: number): RoomMeshData;
  plate(out: (a: number) => number, inner: number, y0: number, y1: number, n?: number): RoomMeshData;
  tower(r: number, top: number, belt?: number): RoomMeshData;
  gear(steps: number, r: number, y0: number, y1: number, spokes?: number, compact?: boolean): RoomMeshData;
  lathe(rings: ReadonlyArray<readonly [number, number]>, sides?: number): RoomMeshData;
  box(w: number, h: number, d: number, edge?: number): RoomMeshData;
  tube(points: ReadonlyArray<readonly [number, number, number]>, r: number, sides?: number): RoomMeshData;
  sheet(at: (u: number, v: number) => TableVec3, nu?: number, nv?: number, thick?: number): RoomMeshData;
  join(...list: Array<[RoomMeshData, TableMat4?]>): RoomMeshData;
  at(x?: number, y?: number, z?: number): TableMat4;
  turn(a: number): TableMat4;
  tip(a: number): TableMat4;
  roll(a: number): TableMat4;
  size(x?: number, y?: number, z?: number): TableMat4;
  mul(a: TableMat4, b: TableMat4): TableMat4;
}

interface StandOpticRecord {
  kind: string;
  wake: () => void;
  model: TableMat4;
  w: number;
  h: number;
  depth: number;
  settings: unknown[];
  keep: Record<string, unknown> | undefined;
}

interface StandDrawPen {
  joint?(name: string, material: string, colour: TableRgb | null, pose: StandTransformOpts, child?: StandTransformOpts): void;
  cut(form: string, mask: number, finish?: Partial<{ material: string; colour: TableRgb | null; how: number[] | null }>): void;
  list: RoomDrawRow[];
  room: TapeRoomInstance | null;
  spots: number[];
  M: TableMat4;
  meshes: Record<string, RoomMeshHandle | null>;
  own: StandPartOwner;
  woke(): void;
  optic(kind: string, w: number, h: number, depth: number, ...settings: unknown[]): StandOpticRecord;
  retain(kind: string, names: string[]): boolean;
  part(name: string, material: string, colour?: string | TableRgb | null, o?: StandTransformOpts): void;
  picture(name: string, film: StandFilmSource | null, o?: { x?: number; y?: number; z?: number; size?: TableVec3 }): void;
  in(o: Pick<StandTransformOpts, 'x' | 'y' | 'z' | 'turn' | 'tip' | 'roll'>, fn: () => void): void;
  light(x: number, y: number, z: number, r: number, colour: string | TableRgb, strength: number): void;
}

interface StandRimState {
  at: number;
  sign: number;
  jam: boolean;
  steps: number;
  r: number;
  arm: number;
  teeth: number;
  arbors: Array<{ x: number; y: number; k: number; teeth: number }>;
  pace: number;
}

interface StandThingBodyPose {
  x: number;
  y: number;
  z: number;
  tip: number;
  fast: number;
}

interface TablePlayMapGrip {
  at: readonly [number, number, number];
  vector?: number;
  channel?: number;
  basis?: ReadonlyArray<readonly [number, number, number]>;
}

interface TablePlayMapBow {
  at: readonly [number, number, number];
  dir: readonly [number, number, number];
  len: number;
  frog: readonly [number, number, number];
  tip: readonly [number, number, number];
  travel: number;
  vector?: number;
  basis?: ReadonlyArray<readonly [number, number, number]>;
  offset?: readonly [number, number, number];
}

interface TablePlayMapSlide {
  at: readonly [number, number, number];
  dir: readonly [number, number, number];
  span: number;
}

interface TablePlayMapSpec {
  kind: string;
  player?: string;
  selfWhy?: string;
  axis?: string;
  up?: readonly [number, number, number];
  front?: readonly [number, number, number];
  range?: readonly [number, number];
  wide?: number;
  frets?: number;
  fretless?: boolean;
  manuals?: number;
  bass?: readonly [number, number, number] | boolean;
  hold?: readonly [number, number, number];
  mouth?: readonly [number, number, number];
  bell?: readonly [number, number, number];
  bag?: readonly [number, number, number];
  pedal?: readonly [number, number, number];
  bow?: TablePlayMapBow;
  grips?: readonly TablePlayMapGrip[];
  items?: ReadonlyArray<readonly number[]>;
  strings?: ReadonlyArray<readonly number[]>;
  holes?: ReadonlyArray<readonly (number | null)[]>;
  valves?: ReadonlyArray<readonly number[]>;
  valveTold?: readonly (number | undefined)[];
  slide?: TablePlayMapSlide;
  heads?: ReadonlyArray<readonly number[]>;
}

interface TablePlayMapHandHit {
  note?: number;
  at: TableVec3;
  manual?: number;
  finger?: number;
  string?: number;
  semi?: number;
  frac?: number;
  hole?: number;
  down?: boolean;
  valve?: number;
  travel?: number;
}

interface TablePlayMapAssign {
  left: TablePlayMapHandHit[];
  right: TablePlayMapHandHit[];
  bow: { string: number; contact: TableVec3; active: boolean } | null;
  breath: boolean;
  pedal: boolean;
}

interface TablePlayMapBounds {
  lo: TableVec3;
  hi: TableVec3;
  c: TableVec3;
  s: TableVec3;
}

interface S88TablePlayMapApi {
  touch(
    play: TablePlayMapSpec | null | undefined,
    up: (h: number) => TableVec2 | null,
    t: StandTouchContext | null | undefined,
    only?: string,
    ray?: { from: TableVec3; dir: TableVec3 } | null
  ): StandTouchHit | null;
  spot(play: TablePlayMapSpec | null | undefined, what: string, k?: number | string, manual?: number): TableVec3;
  close(play: TablePlayMapSpec, what: string, at: number | TableVec2 | null | undefined, wide: number): StandCloseView;
  assign(play: TablePlayMapSpec, activeNotes?: readonly number[], opts?: { channels?: ArrayLike<number>; alt?: number }): TablePlayMapAssign;
  notes(play: TablePlayMapSpec | null | undefined): number[];
  bounds(play: TablePlayMapSpec): TablePlayMapBounds;
  pickString(play: TablePlayMapSpec, k: number): { index: number; s: readonly number[]; semi: number; frac: number } | null;
  bind(play: TablePlayMapSpec, extra?: Partial<Pick<TableLookSpec, 'wide' | 'spot' | 'close' | 'touch'>>): {
    play: TablePlayMapSpec;
    wide: number;
    spot: (what: string, which: number | string) => TableVec3;
    close: (what: string, at: number | TableVec2 | null | undefined, wide: number) => StandCloseView;
    touch: (up: (h: number) => TableVec2 | null, t: StandTouchContext, only?: string, ray?: { from: TableVec3; dir: TableVec3 } | null) => StandTouchHit | null;
  };
}

interface RobotPlayerPen {
  meshes: Record<string, RoomMeshHandle | null>;
  begin(): void;
  in(o: Pick<StandTransformOpts, 'x' | 'y' | 'z' | 'turn' | 'tip' | 'roll'>, fn: () => void): void;
  part(name: string, material: string, colour?: string | TableRgb | null, o?: StandTransformOpts): void;
  submit(list: RoomDrawRow[], pose: TableMat4): void;
}

interface TableRobotAction {
  channels: Float32Array;
  read(i: number): number;
  notes: number[];
  next: number[];
  seen: Map<number, number>;
  pending: Uint8Array;
  down: Uint8Array;
  version: number;
  pose: number;
  alt: number;
  tracks?: number[];
  state?: TableState;
  song?: Song;
  slot?: number;
  chosen?: number;
  touching?: boolean;
  pen?: RobotPlayerPen;
}

interface TableRobotCtx {
  userTouching?: (slot: number) => boolean;
  liveNotes?: (slot: number) => Iterable<number> | null;
}

interface S88TableRobotApi {
  shapes(K: StandShapeKit): Record<string, RoomMeshData>;
  wantsRobot(t: TableThing, look: TableLookSpec | null | undefined, state: TableState): boolean;
  prepare(
    t: TableThing,
    g: StandThingArg,
    look: TableLookSpec | null | undefined,
    state: TableState,
    status: EngineStatus | null | undefined,
    ctx?: TableRobotCtx
  ): boolean;
  draw(
    P: Pick<StandDrawPen, 'part' | 'in'>,
    t: TableThing,
    g: StandThingArg,
    look: TableLookSpec | null | undefined,
    state: TableState,
    ctx?: TableRobotCtx
  ): boolean | void;
}

interface StandThingArg {
  posed?: TableThing | undefined;
  flight?: boolean;
  bare?: boolean;
  v(id: string): number;
  at(id: string): number;
  loud: number;
  wind: TableVec2;
  told: number[];
  eased(i: number): number;
  goes(i: number, j: number): number;
  detached?(form: number): number;
  body(i: number): StandThingBodyPose | null;
  stroke(falls: number): number;
  secs: number;
  still: boolean;
  chosen: boolean;
  taken: string;
  rim: StandRimState | null;
  pins: TablePin[];
  dice(n: number): number;
  age: number;
  px: number;
  eye: TableVec3;
  slot: number;
  singer?: number | null | undefined;
  wire?: Record<string, string> | undefined;
  seq?: unknown;
  box?: TableVec3 | null | undefined;
  horn?: [number, number, number] | null | undefined;
  knob?: string | null | undefined;
  roll?: TableRoll | null;
  lies: TableLie[];
  made(part: string, one?: string): string;
  keep: Record<string, unknown>;
  dt: number;
  more(i: number): number;
  action?: TableRobotAction | null;
  channels?: Float32Array | number[] | null;
  units?: TableRackUnit[];
  floor?: TableMat4;
  world?(p: TableVec3): TableVec3;
}

interface StandTouchContext {
  slot: number;
  roll: TableRoll | null;
  lies: TableLie[];
  at(id: string): number;
  px: number;
}

interface StandTouchHit {
  is: string;
  mode?: string;
  key?: number | string;
  along?: number;
  at?: number;
  across?: number;
  vel?: number;
  how?: number;
  deep?: number;
  what?: string;
  one?: number;
  manual?: number;
  string?: number;
  fret?: number;
  head?: number;
  zone?: string;
  x?: number;
  y?: number;
  z?: number;
}

interface StandGripRaw {
  at: TableVec3;
  by?: readonly [number, number, number] | undefined;
  dial?: string;
  showDrag?: boolean;
  tap?: boolean;
  spring?: boolean;
  part?: number;
  along?: number;
  lies?: number;
  way?: (f: number) => TableVec3;
  remove?: number;
  r?: number;
  edge?: boolean;
}

interface StandGripItem extends StandGripRaw {
  xy: TableVec3;
  to?: TableVec3 | undefined;
}

interface StandWireRaw {
  key: number;
  name: string;
  a: TableVec3;
  b: TableVec3;
}

interface StandWireItem extends StandWireRaw {
  xy: TableVec3;
  to: TableVec3;
}

interface StandRemadeRaw {
  part: string;
  at?: TableVec3;
  r?: number;
}

interface StandRemadeItem extends StandRemadeRaw {
  xy?: TableVec3 | undefined;
}

interface StandPieceBody {
  form: string;
  r: number;
  parts?: number;
  boards?: Array<[number, number, number, number, number, number]>;
}

interface StandCloseView {
  pts: TableVec3[];
  turn?: number;
  pitch?: number;
}

interface StandWorksView {
  at: TableVec3;
  pitch: number;
}

interface StandHoleInfo {
  n: number;
  tracks: number[];
  r: number;
  h: number;
  sign: number;
  a: number;
  x: number;
  y: number;
  spot(step: number, high?: number): TableVec3;
  at: TableVec3[];
  pace: number;
}

interface StandMiniCrop {
  y0?: number;
  y1?: number;
  skip?: string[];
}

interface PianoStringSpec {
  k: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  L: number;
}

interface PianoLifeKeyInfo {
  off: boolean;
  hammer: boolean;
  damper: boolean;
  gone: number;
  went: number;
  bare: number;
}

interface PianoLifeApi {
  key(k: number): PianoLifeKeyInfo;
  rest(px: number): void;
}

interface TableLookWear {
  channel: number;
  note: number;
  loss: number;
  count?: number;
  slot?: number;
}

interface TableLookMotion {
  rpm?: number;
  centre?: boolean;
  told?: number;
  dial?: string;
  channel?: number;
  raw?: boolean;
  unit?: boolean;
  feedback?: number;
  stroke?: ReadonlyArray<readonly [number, number]>;
  oneShot?: boolean;
  pressure?: boolean;
  osc?: number;
  period?: number;
  on?: number;
  rest?: number;
  factor?: number;
  min?: number;
  bias?: number;
  pitch?: boolean;
  wave?: string;
  restSpin?: number;
  phase?: number;
  full?: boolean;
  gain?: number;
  threshold?: number;
  vector?: number;
  pivot?: readonly [number, number, number];
  roll?: number;
  tip?: number;
  turn?: number;
  move?: readonly [number, number, number];
  scale?: readonly [number, number, number];
  reverseTravel?: boolean;
}

type TableLookMotionRef = string | number | TableLookMotion | ReadonlyArray<string | number | TableLookMotion> | null | undefined;

interface TableLookHandle {
  dial: string;
  by?: readonly [number, number, number];
  at: readonly [number, number, number];
  motion?: TableLookMotionRef;
  shape?: string;
}

interface TableLookStand {
  type?: string;
  centre?: readonly [number, number, number];
  span?: number | readonly number[];
  pose: {
    x: number;
    y: number;
    z: number;
    tip: number;
    roll: number;
    turn?: number;
  };
}

interface TableLookSpiralSpec {
  radius: number;
  apex: number;
  turns: number;
  growth: number;
  spire: number;
  pitch: number;
  canal: number;
  knobs: number;
  relief: number;
  flare: number;
  slit: number;
  angle: number;
  wall?: number;
  of?: string;
  lip?: string;
}

interface TableLookPiece {
  of: string;
  at: readonly [number, number, number];
  piece: number;
  size?: readonly [number, number, number];
  rod?: readonly [number, number];
  rings?: ReadonlyArray<readonly [number, number]>;
  line?: ReadonlyArray<readonly [number, number, number]>;
  radii?: readonly number[];
  radius?: number;
  depth?: number;
  inlet?: number;
  curvature?: number;
  undercut?: number;
  arch?: ReadonlyArray<readonly [number, number, number, number?, number?]>;
  side?: number;
  outline?: ReadonlyArray<readonly [number, number]>;
  thickness?: number;
  edge?: number;
  spiral?: number | TableLookSpiralSpec;
  group?: number;
  axis?: 'x' | 'y' | 'z' | string;
  angle?: number;
  turn?: number;
  offset?: number;
  mount?: Pick<StandTransformOpts, 'x' | 'y' | 'z' | 'turn' | 'tip' | 'roll'>;
  motion?: TableLookMotionRef;
  colour?: string | readonly [number, number, number] | null;
  holder?: boolean;
  stretch?: boolean;
  bloom?: TableLookMotion;
  until?: number;
  flat?: number | readonly number[];
  glow?: string | TableLookMotion;
}

interface TableLookDescription {
  stand?: TableLookStand | null;
  path?: ReadonlyArray<readonly [number, number, number, number]>;
  draw: readonly TableLookPiece[];
  motions: Readonly<Record<string, TableLookMotion>>;
  handles: readonly TableLookHandle[];
  wear?: Readonly<Record<string, TableLookWear>>;
  outlets: ReadonlyArray<readonly number[] | undefined>;
  frames?: ReadonlyArray<readonly number[]>;
  play?: TablePlayMapSpec | null;
}

interface TableLookSpec {
  /** Parts of the support or player left out of an instrument portrait. */
  accessories?: readonly string[];
  play?: TablePlayMapSpec | null | undefined;
  frames?: ReadonlyArray<readonly number[]> | undefined;
  shapes(K: StandShapeKit): Record<string, RoomMeshData>;
  draw(P: StandDrawPen, t: StandThingArg): void;
  ends?: { in?: ReadonlyArray<readonly number[] | undefined>; out?: ReadonlyArray<readonly number[] | undefined>; wheel?: readonly [number, number, number, number] };
  moving?: ((t: StandThingArg) => boolean) | undefined;
  steep?: number;
  front?: boolean;
  batch?: string;
  sits?: boolean;
  overview?: boolean;
  optical?: boolean;
  members?: boolean;
  view?: [number, number];
  wide?: number | undefined;
  hull?(set: (id: string) => number): TableVec3[];
  near?(t: TableThing, room: TapeRoomInstance): TableNearSpec | null | undefined;
  lift?(t: StandThingArg): number;
  more?(K: StandShapeKit, name: string): RoomMeshData | 'wait' | null;
  model?: string;
  asked?: boolean;
  take?(buffer: ArrayBuffer | null): void;
  surfaces?(form: string): StandFractureSource[];
  piece?(P: StandDrawPen, b: StandPieceBody, t: StandThingArg): void;
  body?: ((P: StandDrawPen, b: StandPieceBody, t: StandThingArg) => void) & ((P: StandDrawPen, t: StandThingArg, life: PianoLifeApi) => void);
  loose?(P: StandDrawPen, b: { r: number; rolled: number; x: number; y: number; z: number }): void;
  grips?(t: StandThingArg): StandGripRaw[];
  wires?(t: StandThingArg): StandWireRaw[];
  parts?(t: StandThingArg): StandRemadeRaw[];
  touch?: ((up: (h: number) => TableVec2 | null, t: StandTouchContext, only?: string, ray?: { from: TableVec3; dir: TableVec3 } | null) => StandTouchHit | null) | undefined;
  faceAt?(up: (h: number) => TableVec2 | null, t: StandTouchContext, only?: string): StandTouchHit | null;
  close?: ((what: string, at: number | TableVec2 | null | undefined, wide: number) => StandCloseView) | undefined;
  spot?: ((what: string, which: number | string) => TableVec3) | undefined;
  works?(set: (id: string) => number, at: number): StandWorksView | null;
  ring?(r: number): [number, number];
  drum?: number;
  gears?: number[];
  radius?(r: number, high: number): number;
  LOW?: number;
  KEYS?: number;
  STRINGS?: PianoStringSpec[];
  isBlack?(n: number): boolean;
  keyAt?(k: number): number;
  place?(k: number, along: number): TableVec3;
  wound?(k: number): boolean;
  strings?(k: number): number;
  thick?(k: number): number;
  [pictureName: string]: unknown;
}

interface StandSingingState {
  gape: number;
  lips: number;
  tongue: number;
  nose: number;
  phone: number;
  yaw: number;
  bass: number;
  swell: number;
  sway: number;
  split: number;
  leak: number;
}

interface S88TableStandInstance {
  table(s: TableState | null): void;
  now(n: TableStatus | null, t: number, dt: number, calm: boolean): void;
  grip(g: TableHandGrip | null): void;
  draft(d: { from: number; end: number; to: TableVec3 } | null): void;
  string(i: number): void;
  near(x: number, y: number, reach?: number): number;
  along(i: number): TableVec3 | null;
  world(t: TableThing, p: TableVec3): TableVec3;
  patch(p: unknown): void;
  leadAt(xy: TableVec2, reach: number, touch?: boolean): number;
  endAt(slot: number, side: 'in' | 'out', i: number): TableVec3 | null;
  loud(slot: number): number;
  holes(slot: number): StandHoleInfo | null;
  touch(slot: number, px: number, py: number, only?: string): StandTouchHit | null;
  close(slot: number, what: string, at: number | TableVec2 | null | undefined, wide: number): void;
  hasNear(slot: number): boolean;
  canLock(slot: number): boolean;
  /** whether the page shows a lock over it: something to turn or play */
  offersLock(slot: number): boolean;
  lockFrame(slot: number, panX?: number, panY?: number, slowly?: boolean): {
    slot: number;
    panX: number;
    panY: number;
    maxPanX: number;
    maxPanY: number;
    viewW: number;
    viewH: number;
    totalW: number;
    totalH: number;
  } | null;
  goNear(slot: number, slowly?: boolean): boolean;
  userTouch?(slot: number, active: boolean): void;
  liveNote?(slot: number, note: number, on: boolean): void;
  sees(slot: number, x: number, y: number): boolean;
  take(slot: number, dial: string | null): void;
  works(slot: number, at: number, wide: number, rect: [number, number, number, number] | null): boolean;
  lift(fn: ((slot: number) => number) | null): void;
  assemble(reduced?: boolean): void;
  assembling(): boolean;
  onLoad(fn: () => void): () => void;
  miniature(kind: string, rootMatrix: TableMat4, sc: number, outList: RoomDrawRow[], opts?: { instrument?: boolean; crop?: StandMiniCrop | null; singer?: number | null | undefined }): void;
  miniatureBounds(kind: string, crop?: StandMiniCrop | null, singer?: number | null): TableVec3[] | null;
  readonly waits: boolean;
  grips(slot: number): StandGripItem[];
  wires(slot: number): StandWireItem[];
  remade(slot: number): StandRemadeItem[];
  gripAt(slot: number, p: TableVec3): TableVec3;
  spot(slot: number, p: TableVec3): TableVec3 | null;
  look(kind: string): TableLookSpec | undefined;
  line(slot: number, x: number, y: number): { from: TableVec3; dir: TableVec3 } | null;
  eye(slot: number): TableVec3 | null;
  step(slot: number): number;
  size(slot: number): TableVec3;
  parts(): number;
}

interface S88TableStandApi {
  figure?(fallback: number): TableLookSpec;
  make(room: TapeRoomInstance, T: S88TabletopApi, units?: (t: TableThing) => TableRackUnit[]): S88TableStandInstance;
  boards(form: TableBodyForm, parts: number): Array<[number, number, number, number, number, number]>;
  LOOKS: Record<string, TableLookSpec>;
  K: StandShapeKit;
  MATERIAL: Record<string, number>;
  COLOUR: Record<string, TableRgb>;
  singing(
    out: TableVec3,
    shapes: (K: StandShapeKit) => Record<string, RoomMeshData>,
    draw: (P: StandDrawPen, state: StandSingingState, t: StandThingArg) => void
  ): TableLookSpec;
}

// ======================================================================= works (ui/table/works.js)
interface WorksCamSpec {
  b: number;
  from: number;
  by: number;
  at: TableVec2;
  roller: number;
}

interface S88WorksApi {
  beam(P: StandDrawPen, name: string, material: string, colour: string | TableRgb | null, a: TableVec3, b: TableVec3, thick?: number): void;
  ball(P: StandDrawPen, material: string, colour: string | TableRgb | null, at: TableVec3, r?: number): void;
  limb(P: StandDrawPen, a: TableVec3, b: TableVec3, long: number, bend?: TableVec3, thick?: number, material?: string): TableVec3;
  far(t: StandThingArg, i: number): number;
  place(t: StandThingArg, i: number): TableVec3 | null;
  due(t: StandThingArg): [number, number];
  player(K: StandShapeKit): Record<string, RoomMeshData>;
  CAMS: Record<string, WorksCamSpec>;
  rollerAt(q: WorksCamSpec, up: number): TableVec2;
  height(c: number): number;
  turned(up: number, l: number, falls: number, whole: number): number;
  out(name: string, a: number): number;
  more(K: StandShapeKit, name: string): RoomMeshData | null;
  shapes(K: StandShapeKit): Record<string, RoomMeshData>;
  between(P: StandDrawPen, name: string, material: string, colour: string | TableRgb | null, a: TableVec2, b: TableVec2, z: number, thick?: number): void;
  chain(P: StandDrawPen, a: TableVec2, b: TableVec2, z: number, gone: number): void;
  drive(P: StandDrawPen, t: StandThingArg, to: TableVec2, turn?: number, plane?: number): number;
  cam(P: StandDrawPen, name: string, up: number, c: number, z: number, wheel: [number, number]): void;
  latch(P: StandDrawPen, at: TableVec2, z: number, free: number, secs: number): void;
  freed(t: StandThingArg, falls: number): number;
}

// ======================================================================= piano-life (ui/table/piano-life.js)
interface S88PianoLifeApi {
  gone(more: number[], i: number): number;
  stand(look: TableLookSpec, P: StandDrawPen, t: StandThingArg): void;
  marks(P: StandDrawPen, t: StandThingArg, form: number, parts?: number): void;
  more(K: StandShapeKit, name: string, given: (name: string) => RoomMeshData | 'wait' | null | undefined): RoomMeshData | 'wait' | null | undefined;
  level(slot: number, up: (h: number) => TableVec2 | null): (h: number) => TableVec2 | null;
  paper(up: (h: number) => TableVec2 | null): { is: 'roll'; at: number; key: number; across: number } | null;
  readonly WORN: number;
  readonly WORSE: number;
  readonly desk: TableVec2;
  over(k: number): number;
}

// ======================================================================= hands, panels, players, tape, page
type TableRunFn = (id: string, args?: Record<string, unknown>, merge?: string, at?: unknown) => unknown;

interface TablePanelBtnOpts {
  menu?: boolean;
  k?: string;
  tip?: string;
  on?: boolean;
  off?: boolean;
  name?: string;
  cls?: string;
}

type TablePanelBtnFn = (label: string | null, icon: string | null, onclick: (el: HTMLElement) => void, opts?: TablePanelBtnOpts) => HTMLElement;
type TablePanelSetFn = (title: string, ...children: Array<Node | string | null | undefined | false>) => HTMLElement;
type TablePanelByDragFn = (
  label: string,
  value: number,
  min: number,
  max: number,
  fmt: (v: number) => string,
  set: (v: number, g: string) => void,
  opts?: { def?: number; about?: string; id?: string; step?: number }
) => HTMLElement;

interface TableHandsContext {
  run: TableRunFn;
  say: (text: string) => void;
  keep?: (slot: number, key: string, value: number) => void;
  worn: (slot: number) => TableWornInfo | null;
  says: (xy: TableVec2, text: string) => void;
  hush: () => void;
  linger: () => void;
  stand: S88TableStandInstance;
  room: TapeRoomInstance;
  table: () => TableState | null;
  choose: (id: string) => void;
  press: (n: number, on: boolean, e?: unknown, how?: number) => void;
  takes?: (slot: number) => void;
  kept: () => void;
  deeper: () => void;
  mine?: (slot: number) => boolean;
  chosen?: (slot: number) => void;
  twice: (slot: number) => void;
  paint: () => void;
}

interface TableHandSubController {
  begin(ev: PointerEvent, xy: TableVec2, others: boolean): boolean;
  move(ev: PointerEvent, xy: TableVec2): boolean;
  end(ev: PointerEvent, xy?: TableVec2): boolean;
  over(xy: TableVec2, only?: string): unknown;
  off(): void;
}

interface TableGripController extends TableHandSubController {
  aboveKeys(xy: TableVec2): boolean;
  has(id: number): boolean;
  set(t: TableThing, ui: { btn: TablePanelBtnFn; set: TablePanelSetFn; byDrag: TablePanelByDragFn }): HTMLElement;
}

interface S88TableGripApi {
  make(o: TableHandsContext): TableGripController;
}

interface PianoRollGesture {
  slot: number;
  id: string;
  t0: number;
  q: StandTouchHit;
  key?: number;
  key2?: number;
  across?: number;
  at0?: number;
  moved?: boolean;
  when?: number;
  ran?: number;
  goes?: number;
  on?: StandTouchHit;
  set?: number | null;
  had?: number;
  pulls?: ReturnType<typeof setInterval>;
  lost?: boolean;
  tears?: boolean;
  place?: number;
  wide?: number;
}

interface PianoRollController {
  free(g: PianoRollGesture): void;
  begin(g: PianoRollGesture, xy: TableVec2): void;
  move(g: PianoRollGesture, xy: TableVec2, far: number): void;
  end(g: PianoRollGesture, done: boolean): void;
  ruin(t: TableThing): string;
  sets(t: TableThing, ui: { btn: TablePanelBtnFn; set: TablePanelSetFn }): HTMLElement[];
  retell(t: TableThing, box: Element): void;
}

interface S88PianoRollApi {
  make(o: TableHandsContext): PianoRollController;
  partWear(wear: Record<string, TableWearEntry>, told: readonly number[]): string[];
}

interface TablePianoController extends TableHandSubController {
  has(id: number): boolean;
  close(): boolean;
  ruin(t: TableThing): string;
  retell(t: TableThing, box: Element): void;
  sets(t: TableThing, ui: { btn: TablePanelBtnFn; set: TablePanelSetFn }): HTMLElement[];
  follow(): void;
  set(t: TableThing, ui: { btn: TablePanelBtnFn; set: TablePanelSetFn; byDrag: TablePanelByDragFn }): HTMLElement[];
}

interface S88TablePianoApi {
  make(o: TableHandsContext): TablePianoController;
}

interface TableRackUnit {
  slot: number;
  type: string;
  on: boolean;
  mix: number;
  p?: number[];
  mode?: number;
  sync?: number;
  prog?: number;
}

interface TableRackRow {
  t: number;
  slot: number | null;
  name: string;
  units: TableRackUnit[];
}

interface TablePlayersOptions {
  btn: TablePanelBtnFn | (() => null);
  set: TablePanelSetFn | (() => null);
  byDrag: TablePanelByDragFn | (() => null);
  run: TableRunFn;
  say: (text: string) => void;
  choose: (id: string) => void;
}

interface TablePlayersController {
  at(t: TableThing): HTMLElement | null;
  about(s: TableState): HTMLElement | null;
  kinds(): PlainMenuItem[];
  synths(): PlainMenuItem[];
  rooms(): Array<PlainMenuItem | '-'>;
  hand(slot: number, own: number): number;
  knob(slot: number, key: string): string;
  turns(t: TableThing): HTMLElement | null;
  hears(t: TableThing): HTMLElement | null;
  panel(t: TableThing): HTMLElement | null;
  speaker(t: TableThing): HTMLElement | null;
  snapshot(): TableRackRow[];
  rack(slot: number | null): HTMLElement[];
  cabinet(t: TableThing): HTMLElement[];
  units(t: TableThing): TableRackUnit[];
}

interface S88TablePlayersApi {
  make(on: TablePlayersOptions): TablePlayersController;
  racks(song: Song, owner: number, inserts: (tr: Track) => Array<Insert | null | undefined>): TableRackRow[];
}

interface TapePartDrag {
  what: 'pull' | 'turn' | 'along' | 'move';
  pick: string;
  k?: number;
  group?: string[] | null;
  a?: number;
  turn?: number;
  s?: number;
  path?: TapeSolvedPath;
  wait?: ReturnType<typeof setTimeout>;
  held?: boolean;
  up?: number;
  air?: TableVec2 | false;
  dx?: number;
  dy?: number;
  ball?: boolean;
  trail?: Array<[number, number, number]>;
}

interface WaveSource {
  readonly frames: number;
  readonly read: (part: number) => Promise<Float32Array>;
}
interface WaveRange {
  readonly first: number;
  readonly last: number;
  readonly reverse: boolean;
  readonly ink: string;
  readonly spectrum?: boolean;
}
interface WaveOverview {
  readonly source: WaveSource;
  readonly parts: Map<number, Float32Array>;
  readonly pending: Map<number, Promise<void>>;
  readonly peaks: Map<number, Int8Array[]>;
  readonly bands: Map<number, HTMLCanvasElement>;
  overview: HTMLCanvasElement | null;
  readonly summarized: Set<number>;
  remember(k: number, levels: Uint8Array): void;
  load(k: number, detail: boolean): Promise<void>;
  sample(f: number, ch?: number): number;
  crossing(f: number, radius: number): Promise<number>;
  draw(ctx: CanvasRenderingContext2D, range: WaveRange, width: number, height: number): void;
}
interface Window {
  S88WaveView: {
    new (source: WaveSource): WaveOverview;
    outline(pair: Float32Array, size: number): Int8Array;
    overview(frames:number, pcm:(start:number,end:number)=>Promise<string>, current:()=>boolean): Promise<WaveOverview | null>;
  };
}

interface TableTapeOptions {
  run: TableRunFn;
  btn: TablePanelBtnFn | (() => null);
  set: TablePanelSetFn | (() => null);
  say: (text: string) => void;
  says: (xy: TableVec2, text: string) => void;
  hush: () => void;
  room: TapeRoomInstance | null;
  table: () => TableState | null;
  taped: () => TableTapedMachine | null;
  choose: (id: string) => void;
  sel: () => string;
  paint: () => void;
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
}

interface TableTapeController {
  ids(): string[];
  at(id: string): string;
  named(id: string): string;
  mine(id: string): boolean;
  called(id: string): string;
  sets(id: string, many?: boolean): HTMLElement[];
  shelf(): PlainMenuItem[];
  begin(xy: TableVec2, touch: boolean, got: TapeRoomPick | null): TapePartDrag | null;
  move(q: TapePartDrag, xy: TableVec2, ev: PointerEvent, id: string): void;
  end(q: TapePartDrag, ev: PointerEvent, id: string): void;
  key(ev: KeyboardEvent): boolean;
  frame(ms: number): void;
  stamp(): string;
  off(): void;
}

interface S88TableTapeApi {
  make(on: TableTapeOptions): TableTapeController;
}

interface TablePageHost {
  playing?(): boolean;
  recording?(): boolean;
  /** the page has its own bar over this, with Play, the time and the way out */
  barred?: boolean;
  drawn?(ok: boolean): void;
  play?(): void;
  selectedTrack?(): number;
  changed?(t: number): void;
  toast?(text: string): void;
  roomStarts?(): Array<{ table: string; name: string; src: { folder?: string; path?: string } }>;
}

interface TablePageInstance {
  box: HTMLElement;
  room: TapeRoomInstance | null;
  stand: S88TableStandInstance | null;
  hud: RoomHudController | null;
  choose(id: string, quiet?: boolean, merge?: string): void;
  readonly sel: string;
  readonly grip: TableHandGrip | null;
  readonly locked?: {
    slot: number;
    panX: number;
    panY: number;
    maxPanX: number;
    maxPanY: number;
    viewW: number;
    viewH: number;
    totalW: number;
    totalH: number;
    savedView: TapeRoomView;
  } | null;
  off(): void;
}

interface S88TableApi {
  mount(el: HTMLElement, host?: TablePageHost): void;
  stop(): void;
  targets(
    width: number,
    height: number,
    views: HTMLElement | null | undefined,
    tray: HTMLElement | null | undefined,
    pin: HTMLElement | null | undefined
  ): (x: number, y: number, name?: number) => TableVec2 | null;
  readonly page: TablePageInstance | null;
}

// ======================================================================= external room / tape / material globals
interface TapeHeadItem {
  kind: string;
  at: number;
  off?: boolean;
  after?: string;
  gap?: number;
  set?: Record<string, number>;
}

interface TapeThingItem {
  kind: string;
  x: number;
  y: number;
  z?: number;
  at: number;
  turn?: number;
  every?: number;
  off?: boolean;
  after?: string;
  gap?: number;
}

interface TapeTableState {
  name?: string;
  lock?: string;
  grid?: number;
  rocks?: number;
  flicks?: unknown[];
  always?: boolean;
  hold?: boolean;
  run?: boolean;
  back?: boolean;
  from: number;
  start?: number;
  ox?: number;
  oy?: number;
  tape?: unknown;
  heads: TapeHeadItem[];
  things: TapeThingItem[];
  way?: number[];
}

interface TableTapedMachine {
  slot: number;
  x: number;
  y: number;
  tape: TapeTableState;
}

interface TapeNowState {
  state?: string;
  done?: number;
  later?: number;
  laps?: number;
  left?: number;
  dry?: boolean;
  dub?: boolean;
  speed?: number;
  works?: number[];
  moves?: number[];
  rate?: number;
  age?: number;
  when?: number;
}

interface TapeSectionItem {
  a: string;
  b: string;
  at: number;
  part: number;
  steps: number;
  secs: number;
  kept: number;
  off: number;
}

interface TapeHangInfo {
  k: number;
  c: number[];
  m: number[];
  mid: number[];
  half: number;
  r: number;
  flat: boolean;
  size: number;
  off: number;
}

type TapeArcPart = { arc: true, k: number, cx: number, cy: number, r: number, side?: number, a: number, turn: number, from: number, len: number, z0: number, z1: number, layer?: number, hang?: boolean, sag?: number, low?: number };
type TapeLinePart = { arc: false, k: number, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, from: number, len: number, hung?: number, sag?: number, low?: number };
interface TapeHang { k: number; c: number[]; m: number[]; mid: number[]; half: number; r: number; flat: boolean; size: number; off: number }
type TapePathPart = (TapeArcPart | TapeLinePart) & { h0?: TapeHang; h1?: TapeHang; hung?: number };
type TapeGeometry = { length: number; parts: TapePathPart[] };
type TapeVisit = { id: number, k: number, s: number, l: number, own: boolean, i: number, from: number, len: number, begins: number, arc: number, at: number };
type TapeRub = { k: number, at: number, on: number, len: number, press: number, dir: number, face: number };
type TapeSolvedPath = { length: number, parts: TapePathPart[], at: number[], side: number[], more: { k: number, at: number }[], touch: boolean[], visits: TapeVisit[], rubs: TapeRub[], pull?: number };
type TapeSolvedPart = TapePathPart;

interface TapeBody {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  r: number;
  off: number;
  z: number;
  lo: number;
  hi: number;
}

interface S88TapePathApi {
  readonly LOGS: readonly string[];
  readonly MID: number;
  free(x: TapeHeadItem | TapeThingItem): boolean;
  hangs(x: { kind: string }): boolean;
  wraps(x: TapeHeadItem | TapeThingItem): boolean;
  pull?(things: TapeThingItem[]): number;
  height(x: TapeHeadItem | TapeThingItem): number;
  radius(x: TapeThingItem): number;
  body(p: TapeSolvedPath, t: TapeHeadItem | TapeThingItem, s: number): TapeBody;
  round(t: TapeHeadItem | TapeThingItem): TapeBody;
  between(a: TapeBody, b: TapeBody): number;
  solve(tape: TapeTableState): TapeSolvedPath;
  point(p: TapeGeometry, s: number): { x: number; y: number; z: number; k: number; ux: number; uy: number; climb?: number };
  nearest(p: TapeSolvedPath, x: number, y: number, z?: number, range?: number): { s: number; d: number };
}

interface S88TapeTimeApi {
  LENGTHS: ReadonlyArray<readonly [string, number]>;
  GRIDS: ReadonlyArray<readonly [string, number]>;
  say(steps: number): string;
  near(part: number, grid: number): number;
  gap(a: number, b: number, n: number): number;
  item(t: TapeTableState, id: string): TapeHeadItem | TapeThingItem | undefined;
  placed(x: TapeHeadItem | TapeThingItem | null | undefined): boolean;
  ids(t: TapeTableState): string[];
  stops(t: TapeTableState, ids?: string[]): string[];
  free(t: TapeTableState, id: string, s: number, path?: TapeSolvedPath): boolean;
  keep(t: TapeTableState, steps: number, path?: TapeSolvedPath): { table: TapeTableState; off: string[] };
  one(s: number): number;
}

interface TapeHeadSet {
  worn: number;
  dirt: number;
  cakes: number;
  tilt: number;
  magnet: number;
  loose: number;
  crack: number;
  left: number;
  right: number;
  hum: number;
  mains: number;
  cross: number;
  bias: number;
  dc: number;
  unsteady: number;
  drive: number;
}

interface TapeHeadNow {
  light?: TableRgb;
  lamp?: number;
  caked?: readonly number[];
  off?: number;
  valve?: number;
  secs?: number;
  floor?: number;
}

type TapeHeadSolidRow = [string, Float32Array, number, TableRgb, number];
type TapeHeadSpot = [number, number, number, number, number, number, number, number];

interface S88TapeHeadsApi {
  GOOD: Readonly<Record<string, number>>;
  RANGES: Readonly<Record<keyof TapeHeadSet, readonly [number, number]>>;
  PRESETS: Record<string, Record<string, Record<string, number>>>;
  shapes(): Record<string, RoomMeshData>;
  solids(head: { kind: string; set?: Partial<TapeHeadSet> | Record<string, number> | null }, now: TapeHeadNow | null | undefined, frame: Float32Array): TapeHeadSolidRow[];
  shine(head: { kind: string; set?: Partial<TapeHeadSet> | Record<string, number> | null }, now: TapeHeadNow | null | undefined, frame: Float32Array): TapeHeadSpot | null;
  faults(set?: Partial<TapeHeadSet> | Record<string, number> | null, kind?: string): string[];
}

interface TapeRoomView {
  x: number;
  y: number;
  d: number;
  h: number;
  lens?: number;
  yaw: number;
  pitch: number;
}

interface TapeRoomPick {
  id: string;
  d: number;
  all: string[];
}

interface TapeRoomGuest {
  key: string;
  video?: boolean;
  optics: StandOpticRecord[] | null;
  lost?(): void;
  end?(): void;
  headroom(): number;
  enclosure(): TableRoomBox | null | undefined;
  crane?(tall: boolean): CameraFrame | null;
  all(): unknown[];
  spots(X: number, Z: number): number[];
  obstacles?(): RoomSafeObstacle[];
  feet(X: number, Z: number): { floor: number[][]; near: number[][] };
  solids(X: number, Z: number, small: (x: number, y: number, r: number, h: number) => boolean): RoomDrawRow[];
  take?(q: { table: TableState; told: TableStatus | null; secs: number }): void;
}

interface TapeRoomState {
  sel?: string;
  w: number;
  h: number;
  unit: number;
  view: TapeRoomView;
  goal: TapeRoomView | null;
  follow: boolean;
  quick: boolean;
  shown: boolean;
  over: string;
  bpm: number;
  locked?: boolean;
  guests: TapeRoomGuest | null;
}

interface TapeRoomInstance {
  portrait(rows: RoomDrawRow[]): HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  state: TapeRoomState;
  mesh(data: RoomMeshData): RoomMeshHandle;
  film(): RoomFilmHandle;
  renewed?(fn: () => void): (() => void) | void;
  guests(g: TapeRoomGuest): void;
  table(t: Record<string, unknown>): void;
  now(n: TapeNowState | null): void;
  select(id: string): void;
  setFocus?(id: string, locked?: boolean): void;
  hover(id: string): void;
  held(on: boolean): void;
  still(on: boolean): void;
  pads(l: number, t: number, r: number, b: number): void;
  draw(secs: number): void;
  end(): void;
  at(p: TableVec3 | HudVec3): TableVec3;
  floor(x: number, y: number, h?: number): TableVec2 | null;
  ray(x: number, y: number): { from: TableVec3; dir: TableVec3 };
  eye(): TableVec3;
  pick(x: number, y: number, reach?: number): TapeRoomPick | null;
  middle(id: string): [number, number, number, number] | null;
  where(k: number): { x: number; y: number };
  pan(from: TableVec2, to: TableVec2): void;
  pinch(x: number, y: number, by: number, twist: number): void;
  zoom(x: number, y: number, by: number): void;
  turn(yaw: number, pitch: number): void;
  step(x: number, y: number): void;
  all(straight?: boolean): void;
  overview(): void;
  go(list: string[]): void;
  crane(frame: CameraFrame, slowly?: boolean): void;
  near(pts: TableVec3[], yaw: number, pitch?: number, slowly?: boolean): void;
  about(spot: TableVec3 | null, x: number, y: number, factor: number): void;
  window(spec: { rect: [number, number, number, number]; at: TableVec3; yaw: number; pitch: number; wide: number } | null): void;
  isHidden?(id: string): boolean;
  clearFraming?(): void;
}

interface TapeRoomFeed {
  barks(): void;
  now(): TapeNowState;
  map(t: number, n: TapeNowState): void;
  end(): void;
}

interface S88TapeRoomApi {
  readonly PICTURE: number;
  shapes: {
    shape(): RoomMeshData;
    push(m: RoomMeshData, p: TableVec3, n: TableVec3, u: number, v: number): void;
    lathe(rings: ReadonlyArray<readonly [number, number]>, sides?: number): RoomMeshData;
    box(w: number, h: number, d: number, edge?: number): RoomMeshData;
    tube(points: ReadonlyArray<readonly [number, number, number]>, r: number, sides?: number): RoomMeshData;
  };
  mul(a: TableMat4, b: TableMat4): TableMat4;
  make(canvas: HTMLCanvasElement): TapeRoomInstance | null;
  feed(room: TapeRoomInstance, w: Window & typeof globalThis): TapeRoomFeed;
}

interface S88TableMaterialsApi {
  NUMBER: Record<string, number>;
  COLOUR: Record<string, TableRgb>;
}

interface S88TapeMaterialsApi {
  NUMBER: Record<string, number>;
  KIND?: Record<string, number>;
  FIRST?: number;
  SEEN?: string;
  MADE?: string;
  MOVED?: string;
  picture?(gl: WebGL2RenderingContext, program: unknown, lit: string): unknown;
}

interface RoomHudControl {
  label?: string;
  [key: string]: unknown;
}

interface RoomHudController {
  onPointerDown(ev: PointerEvent, xy: TableVec2): boolean;
  onPointerMove(ev: PointerEvent, xy: TableVec2): boolean;
  onPointerUp(ev: PointerEvent): boolean;
  onKeyDown(ev: KeyboardEvent): boolean;
  openRing(slot: number): void;
  closeRing(): void;
  ringSlot?(): number;
  openPlate(slot: number): void;
  closePlate?(slot?: number | null): void;
  openPlates(): number[];
  readonly bar: HTMLElement;
  addAt(xy: TableVec2): void;
  announce(text: string): void;
  panning(): boolean;
  setPan(on: boolean): void;
  isModal(): boolean;
  liftOf(slot: number): number;
  step(dt: number, ms: number): boolean;
  off(): void;
}

interface S88RoomHudApi {
  make(opts: Record<string, unknown>): RoomHudController;
}

interface RoomHandController extends TableHandSubController {
  adjust(q: RoomHudControl, delta: number, xy: TableVec2, merge?: string): void;
  tap(xy: TableVec2, touch: boolean, slot?: number): boolean;
  hitAt?(xy: TableVec2, touch?: boolean): { t: TableThing; q: { zoom?: boolean; p?: RoomHudControl } } | null;
}

interface S88RoomHandApi {
  make(opts: Record<string, unknown>): RoomHandController;
  shown(q: RoomHudControl): string;
  panelAt(state: TableState | null, stand: S88TableStandInstance, room: TapeRoomInstance, xy: TableVec2, touch?: boolean): { distance: number } | null;
}

interface RoomCablesController extends TableHandSubController {
  start(slot: number, kind: string): void;
  watching(pointerId: number): boolean;
  key(ev: KeyboardEvent, chosen: TableThing | null): boolean;
}

interface S88RoomCablesApi {
  make(opts: Record<string, unknown>): RoomCablesController;
  draw(P: StandDrawPen, t: TableThing, state: TableState, patch: unknown): void;
  lines(
    state: TableState,
    out: (t: TableThing, p: TableVec3) => TableVec3,
    patch: unknown,
    cb: (i: number, pts: TableVec3[], c: TableRgb, glow: number, kind: string) => void,
    laidLine: (id: string, from: string, to: string, a: TableVec3, b: TableVec3, ca: TableVec2, cb: TableVec2) => TableVec3[]
  ): void;
}

interface S88RoomDeskApi {
  listen?(time?: number): void;
  laid: Map<unknown, unknown>;
  focus: Map<number, unknown>;
  panel?(song: Song, bank?: number): { strips?: ReadonlyArray<{ x: number; at: { t: number; g?: number | null }; controls: readonly HudDeskControl[] }>; controls: readonly HudDeskControl[] };
  under?(t: TableThing, line: { from: TableVec3; dir: TableVec3 } | null, touch: boolean, unit: number, scribble?: boolean, room?: TapeRoomInstance): { z: number } | null;
}

interface RoomSessionController {
  toggle(): void;
  isOpen(): boolean;
  paint(): void;
  off(): void;
}

interface S88RoomSessionApi {
  make(opts: Record<string, unknown>): RoomSessionController;
}

interface S88RoomOpticsApi {
  release(gl: WebGL2RenderingContext): void;
}

interface S88RoomPartsApi {
  rackFaces(list: { whole: { page?: string; lab?: string } }[]): Promise<void> | null;
  load?: ((url: string) => Promise<unknown>) | null;
}

interface S88RoomsApi {
  addIO(): void;
  visit?(id: string): void;
  known?(id: string): boolean;
  title(words: string): HTMLElement | string;
  pairs(bar: HTMLElement): void;
  under(words: string): void;
  LIST: Record<string, { name: string; files: string[]; for?: string[]; lessons?: boolean; gone?: () => boolean }>;
  made: Record<string, (el: HTMLElement, g: Record<string, unknown>, id: string) => unknown>;
  of(id?: string): { key: string; name: string; files: string[]; for?: string[]; lessons?: boolean; gone?: () => boolean } | null;
  need(...files: string[]): Promise<unknown>;
  mount(id: string, el: HTMLElement, g: Record<string, unknown>): Promise<Record<string, unknown>>;
  stand(spec: { bare?: boolean; view: () => string; go: (raw: string) => unknown; shows?: () => string }): void;
  opened(view: string): void;
  go(view: string): void;
  view(): string;
  shows(): string;
  doors?: Record<string, [string, () => string][]>;
  page?: unknown;
  enter?: (id: string) => unknown;
  roomId?: () => string;
  inRoom?: () => boolean;
  inMap?: () => boolean;
}

interface S88UnitHow {
  places?: number;
  upTo?: number;
  sign?: boolean;
}

interface S88UnitsApi {
  number(n: number, how?: S88UnitHow): string;
  percent(v: number, how?: S88UnitHow): string;
  db(n: number, how?: S88UnitHow): string;
  hz(n: number): string;
  ms(n: number, how?: S88UnitHow): string;
  seconds(s: number, how?: S88UnitHow): string;
  bpm(n: number): string;
  cents(n: number): string;
  semitones(n: number, how?: S88UnitHow): string;
  degrees(n: number, how?: S88UnitHow): string;
  metres(n: number): string;
  bytes(n: number): string;
  pan(n: number): string;
  year(y: number): string;
}

// ======================================================================= interface merges into existing globals
interface PlainMenuItem {
  label?: string | undefined;
  head?: string | undefined;
  on?: boolean | undefined;
  /** it cannot be done now: true, or why */
  off?: boolean | string | undefined;
  sub?: boolean;
  go?: (() => unknown) | undefined;
  /** the menu it opens */
  items?: PlainMenuRow[] | (() => PlainMenuRow[] | Promise<PlainMenuRow[]>);
  check?: boolean | undefined;
  bad?: boolean | undefined;
  icon?: string;
  /** the keys that do the same */
  keys?: string | undefined;
  /** its data-k */
  k?: string;
}
type PlainMenuRow = PlainMenuItem | Node | '-' | null | undefined | false;

interface PlainButtonProps {
  type?: 'button' | 'submit';
  class?: string; title?: string; disabled?: boolean; onclick?: (event: MouseEvent) => void;
  'data-k'?: string; 'aria-label'?: string; 'aria-pressed'?: string | null;
  /** its place on a command map */ 'data-key'?: string; 'aria-disabled'?: string;
}
interface PlainActionOptions {
  variant?: 'standard' | 'primary' | 'quiet' | 'toggle' | 'danger';
  command?: string; symbol?: string; compact?: boolean;
}
interface PlainChoiceItem<T extends string | number = string | number> {
  value: T;
  label: string;
  ariaLabel?: string;
  content?: unknown;
  key?: string;
}
interface PlainChoiceGroupOptions<T extends string | number = string | number> {
  label: string;
  items: ReadonlyArray<PlainChoiceItem<T>>;
  read: () => T;
  choose: (value: T) => void;
  id?: string;
  className?: string;
  buttonClass?: string;
  nearest?: boolean;
  keys?: boolean;
  decorate?: (button: HTMLButtonElement, item: PlainChoiceItem<T>, index: number) => void;
}
interface PlainStepGridOptions {
  count?: number;
  label?: string;
  readPattern: () => number;
  readLength?: () => number;
  onChange: (pattern: number) => void;
  stepLabel?: (index: number) => string;
  className?: string;
  decorate?: (button: HTMLButtonElement, index: number) => void;
}
interface S88WidgetsApi {
  choiceGroup<T extends string | number>(o: PlainChoiceGroupOptions<T>): HTMLDivElement & { show(): void };
  stepGrid(o: PlainStepGridOptions): { el: HTMLDivElement; show(): void; buttons: HTMLButtonElement[] };
}
interface TractBoxState {
  pos: number;
  posY: number;
  pull: number;
  nasal: number;
  len: number;
  customLen: boolean;
  larynxX: number;
  larynxLabel: string;
  path?: { on?: number; from?: { x: number; y: number }; stages?: { x?: number; y?: number; time?: number }[] } | null;
}
interface TractBoxOptions {
  engine?: HTMLElement;
  operator?: number;
  singer?: boolean;
  track: number;
  read: () => TractBoxState;
  setSquare: (x: number, y: number, merge: string, pull?: number) => void;
  setNasal: (value: number, merge: string) => void;
  setLarynx: (len: number, xFrac: number, merge: string) => void;
  resetLarynx: () => void;
  onResetShape: () => void;
  onAimPoint: (x: number, y: number) => void;
  onPathToggle: () => void;
  onPathClear: () => void;
  speech?: () => (Partial<SpeechNow> & { f1: number }) | SpeechNow | undefined;
  playing?: () => boolean;
  done: () => void;
}
interface VibratoBoxOptions {
  label: string;
  depth: HTMLElement;
  rate?: HTMLElement | null;
  delay?: HTMLElement | null;
  open?: boolean;
  flip?: () => void;
}
interface StageBoxOptions {
  label: string;
  singers: number;
  width: HTMLElement;
  timing: HTMLElement;
  open?: boolean;
  flip?: () => void;
}
interface S88TractBoxApi {
  tract(o: TractBoxOptions): HTMLDivElement & { sync(): void };
  vibrato(o: VibratoBoxOptions): HTMLElement;
  stage(o: StageBoxOptions): HTMLElement;
}
interface SpaceCubeVoice {
  key: string;
  strip: StageStrip;
  name: string;
  sign: string;
  color: string;
  x: number;
  height: number;
  depth: number;
  lfo: SpaceLfo;
  selected: boolean;
  mute: boolean;
  solo: boolean;
  drum: boolean;
  voiceIndex?: number;
  voiceCount?: number;
  canSplit?: boolean;
}
interface SpaceCubeWing {
  key: string;
  strip: StageStrip;
  name: string;
  sign: string;
  color: string;
}
interface SpaceCubeOptions {
  small?: boolean;
  voices: () => SpaceCubeVoice[];
  wings: () => SpaceCubeWing[];
  selected: () => SpaceCubeVoice | null;
  stageOn: () => boolean;
  readAspect: () => number;
  setAspect: (value: number, merge: string) => void;
  readEar: () => number;
  readWalls: () => number;
  clock?: () => { playing: boolean; bpm: number; pos16: number };
  meter: (strip: StageStrip) => number;
  place: (strip: StageStrip, to: { x?: number; height?: number; depth?: number }, merge: string) => void;
  enter: (strip: StageStrip) => void;
  leave: (strip: StageStrip) => void;
  choose: (strip: StageStrip) => void;
  solo?: (strip: StageStrip) => void;
  mute?: (strip: StageStrip) => void;
  setLfo: (strip: StageStrip, patch: Partial<SpaceLfo>, merge?: string) => void;
  split?: (t: number, count: number) => void;
  canon: (strip: StageStrip) => void;
  inCanon: (strip: StageStrip) => { can: boolean; on: boolean; tip: string };
  done: () => void;
}
interface SpaceCubeStageMount {
  small?: boolean;
  each: StageStrip[];
  /** as it is now: a hand moves one in it many times between two paintings */
  song: () => Song;
  act: (cmd: string, args?: Record<string, unknown>, merge?: string) => unknown;
  paint: () => void;
  St: S88AppApi['stage'];
  keyOf: (a: StageStrip) => string;
  nameOf: (a: StageStrip) => string;
  signOf: (a: StageStrip) => string;
  hueOf: (a: StageStrip) => string;
  chosen: (a: StageStrip) => boolean;
  choose: (a: StageStrip) => void;
  isMute: (a: StageStrip) => unknown;
  put: (a: StageStrip, to: { x?: number; depth?: number; height?: number }, merge?: string) => void;
  once: () => string;
  side?: HTMLElement;
  clock?: () => { playing: boolean; bpm: number; pos16: number };
  meter?: (strip: StageStrip) => number;
}
interface S88SpaceCubeApi {
  create(o: SpaceCubeOptions): HTMLElement;
  mountStage(m: SpaceCubeStageMount): HTMLElement;
  spaceLfoAt(lfo: SpaceLfo, beats: number, seconds: number): [number, number, number];
}
/** the bar for a number that ui/kit/plain.js makes */
interface RangeControl extends HTMLElement {
  /** where it stands along its way, 0 to 1 */ share: number;
  stands(): number;
  /** shows a value that something else has set */ sees(v: number, live?: boolean): void;
  stand(up: boolean): void;
  put(v: number, id: string, live?: boolean, by?: number): void;
  /** a share of its length, as a hand gives it. from: the value it had when the hand began */
  turn(f: number, id: string, live?: boolean, from?: number | null): void;
  settle(): void;
  shown?: (live: boolean) => void;
  modulated?: (now: number | null, range?: number[]) => void;
}
interface S88PlainApi {
  grid(style: CSSStyleDeclaration): { mod: number; unit: number; cell: number; six: number };
  sign(name?: string): HTMLElement | null;
  action(label: string, props?: PlainButtonProps, options?: PlainActionOptions): HTMLButtonElement;
  h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Record<string, unknown> | null, ...children: unknown[]): HTMLElementTagNameMap[K];
  fill(el: HTMLElement, ...children: unknown[]): HTMLElement;
  icon(name: string, size?: number): HTMLElement;
  number(o: Record<string, unknown>): HTMLElement;
  ICONS?: Record<string, string | { lines?: string; d?: string }>;
  valued(o: Record<string, unknown>): HTMLElement;
  range(o: Record<string, unknown>): RangeControl;
  strip(o: Record<string, unknown>): HTMLElement & { rise?: (n: number) => void };
  knob(o: Record<string, unknown>): HTMLElement;
  slider(o: Record<string, unknown>): HTMLElement;
  fader(o: Record<string, unknown>): HTMLElement;
  tools(o: Record<string, unknown>): HTMLElement;
  menu(anchor: Element | null | undefined, items: ReadonlyArray<PlainMenuItem | Node | '-' | null | undefined | false>, opts?: { cls?: string; label?: string; role?: 'dialog'; find?: boolean; returnFocus?: () => void; closed?: () => void }): HTMLElement | void;
  /** One of many: a button that says what is chosen, and its menu. options: [value, label, the group it is under] */
  pick(o: { label: string; value: string; options: ReadonlyArray<readonly [string, string, string?]>; set: (value: string) => void; id?: string; class?: string; empty?: string; disabled?: boolean }): HTMLButtonElement;
  choice(label: string, items: ReadonlyArray<readonly [string, string]>, current: string, onChange: (value: string) => void, signs?: Record<string, string>): HTMLElement;
  closeMenu(): void;
  menuAt?: { x: number; y: number } | null;
  dismissed(e: Event): boolean;
  defs(): HTMLElement;
  dragging?: boolean;
  typing?: boolean;
  _undo?: S88UndoHost | null;
  _waveGroup?: ((name: string) => string) | null;
  _audio?: { context?(): AudioContext | null; masterScope?(): Float32Array | null } | null;
}

interface S88L10nApi {
  el?(element: Element, id: string, vars?: Record<string, string | number | Date>): Element;
  fromKey(id: string, vars?: Record<string, string | number | Date>): string;
  fromSource?(id: string, text: string): string;
  has?(id: string): boolean;
  table?<T extends object>(make: () => T): T;
  languages?: Record<string, { name: string; dir: string; font: string; numerals: string; plurals: string[]; words: boolean; files?: string[] }>;
  missing?: Map<string, number>;
  choose?(choices: string[]): string;
  setLang?(code: string, save?: boolean): string;
  refresh?(): void;
  stretch?(text: string, rtl?: boolean): string;
  lang?(): string;
  dir?(): string;
  ready?(): Promise<void>;
  onChange?(fn: (code: string) => void): () => boolean;
  number?(n: number, options?: Intl.NumberFormatOptions): string;
  date?(d: number | Date, options?: Intl.DateTimeFormatOptions): string;
  list?(values: string[], options?: Intl.ListFormatOptions): string;
  unit?(n: number, unit: string, options?: Intl.NumberFormatOptions): string;
  percent?(n: number, options?: Intl.NumberFormatOptions): string;
}

interface S88TypeApi {
  GLYPHS: Record<string, unknown>;
  draw(name: string, opts: { face: string; size: number; anchor: string; pen: number }): { d: string; w: number };
}

interface S88AppApi {
  tabletop(song?: Song): TableState | null;
  tabletopTrack(t?: number): number;
  tabletopTape(s: TableState | null): TableTapedMachine | null;
  standBy(slot: number): number[];
  standOf(t: number): { slot: number; name: string } | null;
  standKinds(): Array<{ value: string; label: string }>;
  /** the kind that is most like what a track plays */ standLike(t: number): string;
  maxTracks(): number;
  inserts(tr: Track): Array<Insert | null | undefined>;
  selectTrack(t: number): void;
  playing(): boolean;
  roomUi?: {
    menu?: { open?: boolean; section?: string; shelf?: string; folder?: string };
    plates?: number[];
    look?: { at: string; slot: number | null };
    lock?: { on: boolean; slot: number | null; pan?: number };
    throwing?: boolean;
    emit?: ((kind: string, data: { open?: boolean; section?: string; shelf?: string; folder?: string; plates?: number[]; at?: string; slot?: number | null; on?: boolean; pan?: number }) => void) | null;
  };
  tapeNow(): TapeNowState | null;
  tapeKit: {
    placeOf(t: TapeTableState, id: string): string;
    nameOf(t: TapeTableState, id: string): string;
    numbers(t: TapeTableState): number[];
  };
  tapeLength(s?: Song): number;
  tapeSteps(s?: Song): number;
  tapeSecs(s?: Song): number;
  tapeSections(ids: string[]): TapeSectionItem[];
  tapeSnap(id: string, s: number): number;
  tapeHeadState(h: TapeHeadItem): string;
  tapeChords: Array<{ id: string; name: string }>;
  tapeTables: Array<{ id: string; name: string; about: string }>;
  tapeKinds: { does: Array<[string, string[]]>; logs: string[] };
  tapeLoops(): Array<'-' | { label?: string; secs: number; on?: boolean; run: [string, Record<string, unknown>?] }>;
}

/** nearer and further by hand (ui/kit/pinch.js) */
interface S88PinchApi {
  on(el: HTMLElement, o: { by(times: number, x: number, y: number, x0: number, y0: number): void; can(times: number): boolean }): () => void;
  keys(el: HTMLElement, o: { step(way: number): void; all(): void }): () => void;
  through(frame: HTMLIFrameElement): void;
  turned(e: WheelEvent): number;
  leaves(f: () => boolean): void;
  readonly over: boolean;
}
/** what the card of a choir is given (ui/daw-choir.js). k: the layer of track t that sings; names: of M.SINGERS */
interface ChoirCard {
  t: number; k: number; o: Operator; singer: boolean; names: string[];
  act(cmd: string, args: CommandArgs): unknown;
  button(key: string, inside: unknown, about: string, press: () => void, more?: { class?: string }): HTMLElement;
  /** paints it again, and lets it be heard */ done(heard: boolean): void;
}
interface S88DawChoirApi {
  face(k: number, size?: number): HTMLElement;
  body(q: ChoirCard): HTMLElement | unknown[];
  partName(sings: number): string;
}

interface Window {
  S88Surface?: S88SurfaceGlobalApi;
  S88Pinch: S88PinchApi;
  S88DawChoir: S88DawChoirApi;
  S88Widgets: S88WidgetsApi;
  S88TractBox: S88TractBoxApi;
  S88SpaceCube: S88SpaceCubeApi;
  S88Frames: {
    modLive?: {
      each(el: Element, draw: (time: number | null) => void): void;
      moved(path: string): { read(): number; now(time: number): number | null; far(): number[] } | null;
      still: boolean;
    };
    each(look: (now: number) => boolean | void): () => void;
    on(box: Element, look: (now?: number) => boolean | void, gone?: () => void): () => void;
    stir(): void;
    alone<T extends Element>(el: T): T;
    sees(box: Element): boolean;
    over(x: number, y: number): string;
    pen(after: (ctx: CanvasRenderingContext2D) => void): unknown;
  };
  S88Hint: { show(el: Element): void; hide?(): void; wire?(el: Element): void };
}
declare var S88Widgets: S88WidgetsApi;
declare var S88TractBox: S88TractBoxApi;
declare var S88SpaceCube: S88SpaceCubeApi;

interface TapeRoomInternalState {
  table: TapeTableState | null;
  path: TapeSolvedPath | null;
  now: {
    state?: string;
    works?: number[];
    pos?: number;
    bpm?: number;
    age?: number;
    lamp?: number[];
    moves?: number[];
    knocks?: number[];
    rubs?: number[];
    sways?: number[];
    pads?: number[];
    turns?: number[];
    swings?: number[];
    heads?: number[];
    run?: number;
    speed?: number;
  } | null;
  at: number;
  pos: number;
  have: number;
  sel: string;
  over: string;
  pads: number[];
  straight: number;
  view: TapeRoomView;
  goal: TapeRoomView | null;
  follow: boolean;
  held: boolean;
  close: [number, number, number];
  slice: number;
  turnAsk: number;
  w: number;
  h: number;
  vp: Float32Array | null;
  eye: [number, number, number];
  eye2?: [number, number, number] | null;
  spots: number[];
  dust: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; r: number; c: number[] }>;
  lamp: number[];
  lampAt?: number[];
  lampCol?: [number, number, number][];
  turns: number[];
  swings: number[];
  still: boolean;
  tapeKey: string;
  sides: Record<number, Record<number, number>>;
  moves: number[] | null;
  moved: number[] | null;
  movedAt: number;
  movedIn: number;
  hidden: Set<string>;
  studio?: {
    clear: [number, number, number];
    room(): { w: number; h: number; d: number; floor?: number; wall?: number };
    sun(d: number, yaw: number): { sun: number[]; lvp: Float32Array };
    level: number;
    light?(): void;
  };
  renewed?: () => void;
  hangs?: Record<number, TapeHangInfo>;
  guests?: TapeRoomGuest | null;
  hud?: TapeRoomGuest | null;
  hudFrame?: RoomDrawRow[] | null;
  bows?: Float32Array;
  bpm?: number;
  calls?: number;
  crisp?: boolean;
  dir?: [number, number, number];
  feet?: { floor: number[][] | number[]; near: number[][] | number[] };
  fine?: number;
  fitted?: string;
  front?: boolean;
  most?: number;
  nowAt?: number;
  pokes?: Float32Array;
  quick?: boolean;
  reach?: number;
  right?: [number, number, number];
  roll?: number;
  run?: number;
  shot?: { eye: [number, number, number]; dir: [number, number, number]; right: [number, number, number]; up: [number, number, number]; fov: number; vp: Float32Array } | null;
  shown?: boolean;
  sized?: string;
  spin?: Record<number, Float32Array>;
  srcs?: Float32Array;
  sunYaw?: number;
  sways?: Float32Array;
  unit?: number;
  up?: [number, number, number];
  was?: Record<number, { x: number; y: number }>;
  window?: { rect: [number, number, number, number]; at: TableVec3; yaw: number; pitch: number; wide: number } | null;
}

interface ParamDef {
  step?: number;
}

// ======================================================================= global var declarations (none duplicated elsewhere)
declare var S88TableSolid: S88TableSolidApi;
declare var S88TableHands: S88TableHandsApi;
declare var S88TableThrow: S88TableThrowApi;
declare var S88TableLook: (name: string, look: TableLookSpec) => void;
declare var S88TableStand: S88TableStandApi;
declare var S88TablePlayMap: S88TablePlayMapApi;
declare var S88TableRobot: S88TableRobotApi;
declare var S88TableGrip: S88TableGripApi;
declare var S88TablePiano: S88TablePianoApi;
declare var S88PianoRoll: S88PianoRollApi;
declare var S88PianoLife: S88PianoLifeApi;
declare var S88TablePlayers: S88TablePlayersApi;
declare var S88TableTape: S88TableTapeApi;
declare var S88Table: S88TableApi;
declare var S88Works: S88WorksApi;
declare var S88RoomFinishes: Record<string, TableRoomFinish>;
declare var S88TableThings: TableThingRaw[];
declare var S88TableStarts: TableStartPreset[];
declare var S88TableMaterials: S88TableMaterialsApi;
declare var S88TapeMaterials: S88TapeMaterialsApi;
declare var S88TapeRoom: S88TapeRoomApi;
declare var S88TapePath: S88TapePathApi;
declare var S88TapeTime: S88TapeTimeApi;
declare var S88TapeHeads: S88TapeHeadsApi;
declare var S88RoomHud: S88RoomHudApi;
declare var S88RoomHand: S88RoomHandApi;
declare var S88RoomCables: S88RoomCablesApi | undefined;
declare var S88RoomDesk: S88RoomDeskApi;
interface RoomSafeObstacle {
  id: string;
  who: number;
  kind: string;
  x: number;
  y: number;
  size?: readonly [number, number, number];
  span?: number;
  person?: boolean;
  dynamic?: boolean;
  flats?: readonly TableFlat[];
}
interface RoomSafeBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  maxY: number;
}
interface RoomSafeOpts {
  focusId?: string | null;
  locked?: boolean;
  motion?: string;
}
interface S88RoomSafeApi {
  PHYSICAL_MIN: number;
  PERSON_KINDS: Set<string>;
  obstacleSpan(obs: RoomSafeObstacle): number;
  clearance(obs: RoomSafeObstacle, opts?: RoomSafeOpts): number;
  dist2DFlat(px: number, pz: number, flat: TableFlat): { d: number; nx: number; nz: number };
  dist3DFlat(eye: TableVec3, flat: TableFlat): number;
  escapeFlat(eye: TableVec3, flat: TableFlat, pad: number, maxY?: number): TableVec3 | null;
  isClear(eye: TableVec3, obstacles: readonly RoomSafeObstacle[], bounds: RoomSafeBounds | null | undefined, padFn: (obs: RoomSafeObstacle) => number): boolean;
  clampBounds(eye: TableVec3, bounds: RoomSafeBounds | null | undefined): TableVec3;
  projectClear(eye: TableVec3, obstacles: readonly RoomSafeObstacle[], bounds: RoomSafeBounds | null | undefined, padFn: (obs: RoomSafeObstacle) => number, fallbackEye?: TableVec3 | null): { eye: TableVec3; collided: boolean; blockedBy: string | null };
  resolveEye(prevEye: TableVec3 | null | undefined, targetEye: TableVec3, obstacles: readonly RoomSafeObstacle[] | null | undefined, bounds: RoomSafeBounds | null | undefined, opts?: RoomSafeOpts): { eye: TableVec3; collided: boolean; slid: boolean; blockedBy: string | null };
  rayHitsFlat(E: TableVec3, P: TableVec3, f: TableFlat): boolean;
  occludersBetween(eye: TableVec3 | null | undefined, targetPts: readonly TableVec3[] | null | undefined, targetId: string | null | undefined, obstacles: readonly RoomSafeObstacle[] | null | undefined): Array<{ id: string; who: number; fraction: number }>;
  minDistance(eye: TableVec3, obstacles: readonly RoomSafeObstacle[] | null | undefined): { distance: number; id: string | null };
}
declare var S88RoomSafe: S88RoomSafeApi;
interface S88RoomMachineApi {
  readonly presetRevision: number;
  wing(panel: unknown, song: Song, page: number): void;
  visible(P: unknown, x: number): boolean;
  modes: readonly string[];
}
declare var S88RoomMachine: S88RoomMachineApi | undefined;

declare var S88RoomSession: S88RoomSessionApi | undefined;
declare var S88RoomOptics: S88RoomOpticsApi;
declare var S88RoomParts: S88RoomPartsApi;
declare var S88Rooms: S88RoomsApi | undefined;
declare var S88Units: S88UnitsApi;
