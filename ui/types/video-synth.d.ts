// STELLATE 88: shared declarations for ui/video-synth/*.js

type VideoParamMap = Record<string, number>;
type VideoWireMap = Record<string, string>;

interface VideoMoveSpec {
  by: string;
  track?: number;
  lfo?: number;
  lane?: string;
  deep: number;
}

interface VideoSoundSample {
  level: number;
  line?: Float32Array;
  left?: Float32Array;
  right?: Float32Array;
  trace?: [Float32Array, Float32Array];
  failed?: boolean;
}

interface VideoPatchState {
  set: VideoParamMap;
  wire: VideoWireMap;
  moves?: Record<string, VideoMoveSpec>;
  clip?: string;
  photo?: string;
  text?: string;
  bank?: Array<{ name: string; item: VideoPatchState }>;
  sound?: VideoSoundSample | null | undefined;
  input?: Uint8ClampedArray | HTMLCanvasElement | null;
}

interface VideoHistoryEntry {
  f: number;
  p: VideoParamMap;
  wire: VideoWireMap;
  patch: VideoPatchState;
  spin: [number, number, number];
  transform: [number, number];
  gain: number;
}

interface VideoStages {
  In?: Uint8ClampedArray;
  Shape?: Uint8ClampedArray;
  Mix?: Uint8ClampedArray;
  Colour?: Uint8ClampedArray;
  Feedback?: Uint8ClampedArray;
  Scan?: Uint8ClampedArray;
  Out: Uint8ClampedArray;
  sweep?: ScopeSweep | null;
  cursor?: ScopeCursor | null;
  failed?: boolean;
  [key: string]: Uint8ClampedArray | ScopeSweep | ScopeCursor | boolean | null | undefined;
}

interface VideoPlayShot {
  image: HTMLCanvasElement | null;
  w: number;
  h: number;
  stages: VideoStages;
  light: [number, number, number];
}

interface ScopeSweep {
  a: Float32Array;
  b: Float32Array;
  start: number;
  length: number;
  rate: number;
  locked: boolean;
}

interface ScopeCursor {
  ms: number;
  hz: number;
  note: string;
  a: [number, number];
  b: [number, number];
}

interface BenchPlace {
  t?: number;
  bus?: number;
  slot?: number;
  thing?: number;
  end?: number;
  auto?: boolean;
}

interface BenchInput {
  at: BenchPlace;
  row: number;
  gain: number;
}

interface VideoThing {
  kind: string;
  slot: number;
  video?: {
    channel?: string;
    hold?: number | null;
    arm?: number | null;
    B?: unknown;
    bank?: Array<{ name: string; item: VideoPatchState }>;
    [key: string]: unknown;
  };
  v?(key: string): number;
  at?(key: string): number;
}

interface VideoDeskState {
  on?: boolean;
  fast?: boolean;
  name?: string;
  in?: string;
  key?: string;
  set?: VideoParamMap;
  moves?: Record<string, VideoMoveSpec>;
  [key: string]: unknown;
}

interface S88VideoScoreApi {
  modules: ReadonlyArray<readonly [string, ReadonlyArray<readonly [string, string, number, (readonly string[])?]>]>;
  caps?: readonly string[];
  tube: ReadonlyArray<readonly [string, string, number, (readonly string[])?]>;
  sockets: Record<string, string>;
  words: Record<string, string>;
  pictures: ReadonlyArray<readonly [string, string, Record<string, number>?, Record<string, VideoMoveSpec>?]>;
  axes: readonly [string, string];
  vary: Record<string, number>;
}

interface S88VideoPatchApi {
  find(song: Song, slot: number): VideoThing | undefined;
  table(song: Song): number;
  patch(thing: VideoThing): VideoPatchState & { moves: Record<string, VideoMoveSpec> };
  accepts(socket: string, from: string): boolean;
}

interface S88PictureBusApi {
  defaults: VideoParamMap;
  groups: ReadonlyArray<readonly [string, readonly string[]]>;
  presets: ReadonlyArray<readonly [string, string]>;
  read(song: Song): VideoDeskState;
  valid(song: Song, ref: string): boolean;
  unplug?(song: Song, slot: number): void;
}

interface S88ScopeApi {
  time(v: VideoParamMap): number;
  volts(v: VideoParamMap): number;
  span(v: VideoParamMap, rate: number): number;
  trigger(data: Float32Array, rate: number, v: VideoParamMap, from?: number): number;
  sample(data: Float32Array, at: number): number;
  sweep(a: Float32Array, b: Float32Array, rate: number, v: VideoParamMap, hit?: number): ScopeSweep | null;
  cursor(q: ScopeSweep | null | undefined, v: VideoParamMap): ScopeCursor | null;
}

interface S88BenchKind {
  title: string;
  ins: readonly string[];
  outs: readonly string[];
  presets: ReadonlyArray<readonly [string, unknown, string]>;
  groups: ReadonlyArray<readonly [string, readonly string[]]>;
}

interface S88BenchDial {
  name: string;
  hint?: string;
  marks?: readonly string[];
  curve?: string;
}

interface S88BenchApi {
  readonly generation: number;
  /** the row of a menu that puts a scope on a place */ item(at: { t?: number; g?: number; slot?: number }): { label: string; go(): unknown };
  live(slot: number | null | undefined): boolean;
  inputs(song: Song, thing: VideoThing): BenchInput[];
  enginePlace(song: Song, at: BenchPlace): BenchPlace;
  settings(thing: VideoThing): VideoParamMap;
  kind(): S88BenchKind;
  current(): VideoThing | null;
  preview?: S88BeamApi['preview'];
  openPanel?: (scope?: number | null) => void;
  closePanel?: () => void;
  releaseVideo?: () => void;
}

interface S88TabletopApi {
  kind(id: string): S88BenchKind & { title: string; outs: readonly string[] };
  dial(kind: S88BenchKind, key: string): S88BenchDial;
  shown(dial: S88BenchDial, value: number): string;
  value(thing: VideoThing, key: string): number;
  called(table: unknown, thing: VideoThing): string;
}

interface VideoFilmProject {
  shape?: string;
  scenes: Array<{
    objects?: Array<{ clip?: string; fx?: Array<{ with?: { clip?: string } }> }>;
    [key: string]: unknown;
  }>;
}

interface VideoFilmAt {
  sceneIdx: number;
  localFrac: number;
  start: number;
  inTrans?: boolean;
  prevIdx?: number;
  prevFrac?: number;
  trans?: unknown;
  transProg?: number;
}

interface S88VideoEngineApi {
  W: number;
  H: number;
  BUILTIN_CLIPS: ReadonlyArray<{ id: string; name?: string }>;
  filmProject(song: Song): VideoFilmProject | null;
  setShape(shape: string): void;
  resolveAtBar(film: VideoFilmProject, bar: number): VideoFilmAt;
  still(canvas: HTMLCanvasElement, scene: unknown, frac: number, sec: number, cv: unknown, opts: Record<string, unknown>): void;
  change(out: HTMLCanvasElement, a: HTMLCanvasElement, b: HTMLCanvasElement, trans: unknown, prog: number): void;
  getPhoto(file: string): HTMLImageElement | null;
}

type S88PlainRangeEl = RangeControl;

interface S88PlainApi {
  dragging?: boolean;
  h(tag: string, props?: Record<string, unknown> | null, ...children: unknown[]): HTMLElement;
  range(opts: Record<string, unknown>): S88PlainRangeEl;
  icon(name: string, size?: number): Node;
  lfos(label: string): Node;
  choice<T>(
    label: string,
    options: ReadonlyArray<readonly [T, string]>,
    value: T | undefined,
    onChange: (value: T) => void,
  ): HTMLElement;
}

interface S88HoldApi {
  capture(el: HTMLElement, begin: (e: PointerEvent) => void, actions: { move?(e: PointerEvent): void; end?(e: PointerEvent): void; cancel?(): void }): void;
  start(e: PointerEvent, opts?: { move?(e: PointerEvent): void; end?(e?: PointerEvent): void; cancel?(): void; waits?: boolean }): unknown;
  /** a finger that rests on EL or goes across it, and one that taps it */
  over(el: Element, begin: (e: PointerEvent) => void, tap?: (e: PointerEvent) => void): void;
  finish(e?: PointerEvent): void;
  cancel(): void;
}

interface S88NewSchoolClock {
  bar: number;
  level(): number;
  read(track: number): Array<{ pitch?: number; velocity?:number; age?:number }>;
}

interface VisualMover {
  by: string;
  deep?: number;
  rate?: number;
  phase?: number;
  track?: number;
  shape?: string;
}

interface S88NewSchoolApi {
  clock(song: Song, bar: number): S88NewSchoolClock;
  sense(move: Record<string, unknown>, cv: S88NewSchoolClock, fallback: number): number;
  movers?(o: unknown): Record<string, VisualMover>;
  mover?(o: unknown): VisualMover | null;
  WAYS?: string[];
}

interface S88MovingPicturesApi {
  PICTURES: { id: string; name: string }[];
  PALETTES: Record<string, object>;
  SETTINGS: [string, number, number, number][];
  timeAt(o: unknown, sec: number): number;
  draw(g: CanvasRenderingContext2D, w: number, h: number, v: unknown): void;
  paint(g: CanvasRenderingContext2D, w: number, h: number, o: unknown, sec: number): void;
}
declare var S88MovingPictures: S88MovingPicturesApi | undefined;

interface CameraFrame {
  reserve?: boolean;
  pts: TableVec3[];
  yaw: number;
  pitch: number;
}
interface CameraStandPose {
  face: number; head: number;
  feet: number[]; crown: TableVec3; shoulder: TableVec3; hinge: TableVec3; elbow: TableVec3; wrist: TableVec3;
  eye: TableVec3; tail: TableVec3; trim: TableVec3; viewer: TableVec3 | null;
  round: number; pitch: number; bend: number; yaw: number; tilt: number; roll: number;
  turns: number; compact: boolean; filming: boolean;
}

interface S88RoomCameraApi {
  FPS: number;
  frameAt(beat: number, bpm: number): number;
  frame(s: TableState, tall: boolean, slot?: number, playing?: boolean): CameraFrame | null;
  finder(eye: TableVec3, viewer: TableVec3, head: number, room: TapeRoomInstance | null, big: boolean, face?: number, yaw?: number, tilt?: number): {centre: TableVec3, turn: number, roll: number, scale: number};
  guest(s: TableState, t: TableThing, room: TapeRoomInstance): {hull: TableVec3[], picks: number[][], middle: number[], h: number};
  stands(t: StandThingArg): CameraStandPose;
  live(): { on: { thing(slot: number): TableThing | undefined }; pos: number } | null;
  taking?: { pos: number; on: { bpm: number }; still?: boolean } | null;
  lfo(f: unknown, beat: number, bpm: number): number;
}

interface S88ExportPageApi {
  plan(song: Song, opts: { rate: number; tail: number; format: string }): { error?: string; probe?: number[]; [key: string]: unknown };
  listenWorker(opts: { job: Record<string, unknown>; measure(l: Float32Array, r: Float32Array): void }, signal: AbortSignal): Promise<void>;
}

/** where a route goes: a setting of a track's sound, or of a drum's */
interface S88MoverTo { t: number; pad: number; id: string; key?: string }
interface S88MoversApi {
  /** the sources of a route, as places in M.MOD_SRCS */ LFOS: number[]; ENVELOPES: number[]; PLAYED: number[]; OTHERS: number[]; ALL: number[];
  lfo(src: number): number; name(src: number | string): string; route(to: S88MoverTo, src: number): { k: number; r: unknown } | null;
  /** what mod.wire is told */ wiring(to: S88MoverTo, src: number, o?: { amt?: number; lfo?: object }): CommandArgs;
  short(src: number): string; first(id: string): number; uses(r: unknown, src: number): boolean;
  at(place: string, page: { pad: number; t: number }): S88MoverTo | null; wire(to: S88MoverTo, src: number, o?: { amt?: number; lfo?: object; merge?: string }): unknown;
  sync(to: S88MoverTo, k: number, value: number): unknown; amount(to: S88MoverTo, k: number, value: number, merge?: string): unknown; off(to: S88MoverTo, k: number, merge?: string): unknown;
  sound(target: { t: number; pad: number }): { lfo?: unknown[] } | null;
}

interface S88VideoGlobalApi {
  project?(): VideoFilmProject | null;
  lyrics?(song: Song, bar: number): unknown;
}

interface S88SurfaceGlobalApi {
  page?: { g?: { movers?: {drag:{
    grab(el:HTMLElement,n:number,open:()=>void,local:object):void;
    pick(el:HTMLElement,n:number,local:object):void
  }}; X?: { videoReady(): Promise<void>; laneFor(at:string): {on:boolean;go():void} | null } } };
}

interface S88SignalApi {
  validFrame(n: number): number;
  clock(seconds: number): number;
  draw(w: number, h: number, n: number, read: (f: number) => VideoPatchState, taps?: boolean, feeds?: Map<number, Uint8ClampedArray>): VideoStages;
  safe(n: number, at: (f: number) => Float64Array): number;
  measure(w: number, h: number, a: Uint8ClampedArray): Float64Array;
  rotate(out: Uint8ClampedArray, i: number, src: Uint8ClampedArray, j: number, c: number, s: number, amount: number, base: number): void;
  cycles(v: number): number;
  history(n: number, read: (f: number) => VideoPatchState): VideoHistoryEntry[];
  dyes(p: VideoParamMap): Uint8ClampedArray;
  straight(p: VideoParamMap): boolean;
  rows(w: number, h: number, p: VideoParamMap, time: number): Float32Array;
}

interface S88VideoListenApi {
  read(song: Song, n: number, track: number | number[], wait: (p: Promise<unknown>) => void): VideoSoundSample | null | undefined;
  drop(): void;
  print(song: Song, L: Float32Array, R: Float32Array, start: number, tail?: number): () => void;
}

interface S88SynthGPUDevice {
  draw(width: number, height: number, n: number, get: (f: number) => VideoPatchState, names?: string[]): VideoStages;
  monitor(width: number, height: number, frames: Array<Uint8ClampedArray | null | undefined>, v: VideoParamMap, roll: number): Uint8ClampedArray;
  sleep(): void;
  clear(): void;
}

interface S88SynthGPUApi {
  shared(): S88SynthGPUDevice | null;
  readonly context: WebGL2RenderingContext | null | undefined;
  readonly error: unknown;
}

interface VideoBeamPath {
  single?: { key: string; from: number; hit?: number };
  sweeps?: Map<string, ScopeSweep | null>;
}

interface S88BeamApi extends S88ScopeApi {
  reader(wake: () => void): { read(w: number, h: number, t: VideoThing, v: VideoParamMap): VideoStages; stop(): void };
  preview(canvas: HTMLCanvasElement, a: Float32Array, b: Float32Array, rate: number, v: VideoParamMap): void;
  ages(v: VideoParamMap): number;
  draw(w: number, h: number, v: VideoParamMap, sweeps: Array<ScopeSweep | null | undefined>): VideoStages;
  song(w: number, h: number, t: VideoThing, v: VideoParamMap, n: number, s: Song, wait: (p: Promise<unknown>) => void, path: VideoBeamPath): VideoStages;
}

interface S88VideoPlayApi {
  panelClosed(): void;
  invalidate(): void;
  now(): number;
  frame(slot: number | null | undefined, n: number, missing?: Promise<unknown>[] | null, s?: Song, names?: string[]): VideoPlayShot | null;
  paint(canvas: HTMLCanvasElement, bytes: Uint8ClampedArray, width?: number, height?: number): void;
  settings(t: VideoThing, n: number, wait: (p: Promise<unknown>) => void): VideoPatchState & { moves?: Record<string, VideoMoveSpec> };
  release(): void;
  readonly revision: number;
  monitor(slot: number | null | undefined): VideoPlayShot | null;
  unseen(slot: number | null | undefined): void;
  shot(slot: number | null | undefined, sec: number, missing?: Promise<unknown>[] | null, s?: Song): VideoPlayShot | null;
}

interface S88VisionRenderOptions {
  dry?: HTMLCanvasElement;
  song?: Song;
  tube?: number[];
  missing?: Promise<unknown>[];
  reset?: boolean;
  printing?: boolean;
  tape?: HTMLCanvasElement;
  stamp?: string | number;
}

interface S88VisionPath {
  textures: WebGLTexture[];
  w: number;
  h: number;
  feed: WebGLTexture;
  matte: WebGLTexture;
  last: WebGLTexture;
  prev: WebGLTexture;
  next: WebGLTexture;
  a: HTMLCanvasElement;
  b: HTMLCanvasElement;
  song?: Song;
  stamp?: string;
  pending?: boolean;
  n?: number;
  sec?: number;
  documentId?: unknown;
}

interface S88VisionApi {
  time(): number;
  settings(s: Song, sec: number, wait: (p: Promise<unknown>) => void): VideoParamMap;
  width(px: number): number;
  channel(slot: number, fallback?: string): string;
  tuned(slot: number, ch?: number | null): string;
  tv(gl: WebGL2RenderingContext, t: VideoThing, px: number, tape?: { canvas: HTMLCanvasElement; stamp?: string | number } | null): { tex: WebGLTexture; on: boolean; pending: boolean | undefined; roll: number } | null;
  render(gl: WebGL2RenderingContext | null, id: string, w: number, h: number, ref: string, sec: number, options?: S88VisionRenderOptions): S88VisionPath | null;
  release(gl: WebGL2RenderingContext, id?: string | null): void;
  master(canvas: HTMLCanvasElement | null, sec: number, opts?: { song?: Song; force?: boolean; making?: boolean; panel?: boolean; reset?: boolean }, missing?: Promise<unknown>[]): boolean | void;
  source(s: Song, ref: string, sec: number, out: HTMLCanvasElement, wait: (p: Promise<unknown>) => void, dry?: HTMLCanvasElement, printing?: boolean): HTMLCanvasElement;
}

interface S88VideoPanelApi {
  open(slot: number, run: (id: string, args?: Record<string, unknown>, merge?: string) => unknown): void;
  close(): void;
  shown(): boolean;
}

interface S88PictureBayApi {
  open(slot?: number | null, focus?: number | null): void;
  close(): void;
}

interface S88BenchPanelApi {
  open(scope?: number | null): void;
  close(): void;
  shown(): boolean;
}

declare var S88VideoScore: S88VideoScoreApi;
declare var S88VideoPatch: S88VideoPatchApi;
declare var S88PictureBus: S88PictureBusApi;
declare var S88Scope: S88ScopeApi;
declare var S88Bench: S88BenchApi;
declare var S88Tabletop: S88TabletopApi;
declare var S88VideoEngine: S88VideoEngineApi;
declare var S88Plain: S88PlainApi;
declare var S88Hold: S88HoldApi;
declare var S88NewSchool: S88NewSchoolApi;
declare var S88RoomCamera: S88RoomCameraApi | undefined;
declare var S88ExportPage: S88ExportPageApi;
declare var S88Movers: S88MoversApi | undefined;
declare var S88Video: S88VideoGlobalApi | undefined;
declare var S88Surface: S88SurfaceGlobalApi | undefined;

declare var S88Signal: S88SignalApi;
declare var S88VideoListen: S88VideoListenApi;
declare var S88SynthGPU: S88SynthGPUApi | undefined;
declare var S88Beam: S88BeamApi;
declare var S88VideoPlay: S88VideoPlayApi;
declare var S88Vision: S88VisionApi;
declare var S88VideoPanel: S88VideoPanelApi;
declare var S88PictureBay: S88PictureBayApi;
declare var S88BenchPanel: S88BenchPanelApi;
