// Shared declarations for the headless node harness (tests/headless.js) and its offline WASM engine.

interface OfflineEngineStatus {
  left?: number;
  grown: number;
  pdc?: { total?: number; tracks?: number[] };
  looper?: object;
  tapeTable?: object;
  audioRec?: object;
}

interface OfflineEngine {
  readonly rate: number;
  stream(readPart: (id: number, k: number) => Promise<Float32Array | Int16Array>): Promise<void>;
  live(): void;
  call(cmd: string, ...args: unknown[]): unknown;
  takePart(part: { id: number; data: Float32Array; meta: object }): void;
  probe(spec: number[]): (n: number) => [Float32Array, Float32Array];
  idle(): void;
  status(): OfflineEngineStatus;
  process(n: number): [Float32Array, Float32Array];
  openStems(raw?: boolean): { tracks: number; buses: number };
  stem(k: number, n: number): [Float32Array, Float32Array];
  midi(): { frame: number; port: number; b: number[] }[];
}

interface HeadlessPreset {
  name: string;
  json: string;
}

interface HeadlessSaved {
  songs: Map<string, string>;
  presets: Record<string, HeadlessPreset[]>;
  exported?: { name: string; base64: string; mime: string };
  importNext?: unknown;
}

interface HeadlessTransport {
  playing: boolean;
  rec?: boolean;
  mode?: string;
}

interface HeadlessBootOptions {
  hash?: string;
  search?: string;
  later?: boolean | 'trace';
  around?: (file: string, run: () => unknown) => unknown;
}

interface HeadlessSampleRegion {
  sample: number;
}

interface HeadlessTrack {
  name?: string;
  mode?: number;
  mute?: number;
  solo?: number;
  cur?: number;
  patch?: {
    sampler?: { regions: HeadlessSampleRegion[] };
  };
  clips?: { media: number; at: number; name?: string; len?: number; from?: number; lock?: number; bpm?: number; mute?: number; rev?: number; cuts?: number[]; slices?: number[]; passes?: number[] }[];
  patterns?: { name?: string; len?: number; notes?: { s: number; n: number; l?: number; v?: number }[] }[];
  freeze?: { media: number; stale?: number };
  bounce?: { media: number; delay?: number; from?: number; end?: number; added?: number; moved?: number; mute?: number; solo?: number };
}

interface HeadlessScene {
  id: string;
  name?: string;
  pats: number[];
}

interface HeadlessSection {
  scene: string;
  bars: number;
  repeat?: number;
}

interface HeadlessSong {
  name?: string;
  bpm?: number;
  swing?: number;
  tracks: HeadlessTrack[];
  scenes: HeadlessScene[];
  sections: HeadlessSection[];
  buses?: { name?: string; out?: number; level?: number; pan?: number; mute?: number; solo?: number; inserts?: object[] }[];
  micro?: { tool?: string; name?: string; about?: string; graph?: unknown; error?: unknown }[];
}

interface HeadlessTake {
  id: number;
  name?: string;
  rate: number;
  frames: number;
  kind?: string;
}

interface HeadlessSampleRecord {
  pcm: string;
  right?: string;
  group?: string;
  cat?: string;
  root?: number;
  lo?: number;
  hi?: number;
  rr?: number;
  loop?: number;
  loopEnd?: number;
}

interface HeadlessModel {
  song: HeadlessSong;
  takes: HeadlessTake[];
  transport: { playing: boolean; mode: string; rec: boolean };
  audioRec: { media?: number };
  cards?: object;
  call(cmd: string, ...args: unknown[]): Promise<unknown>;
  refreshTakes(): Promise<void>;
  putStereo(
    frames: number,
    rate: number,
    name: string,
    wrap: boolean,
    read: (at: number, n: number) => Int16Array | Promise<Int16Array>,
    signal?: AbortSignal,
    quiet?: boolean
  ): Promise<number>;
  sampleZone(id: number, spec: { group?: string; sfz?: number; root?: number; lo?: number; hi?: number; rr?: number; loop?: [number, number] }): Promise<unknown>;
  stop(): void;
}

interface HeadlessLib {
  songPNG(name: string): Promise<Uint8Array>;
  songFromPNG(png: Uint8Array): Promise<HeadlessSong>;
  linkSong(song: HeadlessSong): string;
  songFromLink(link: string): Promise<HeadlessSong>;
  mediaOf(song: object): number[];
  remapMedia<T>(song: T, map: Record<number, number>): T;
}

interface HeadlessUiState {
  page: string;
  transport: unknown;
  spl: { src: string };
  audio?: { clip: number };
}

interface HeadlessCanvasState {
  menu: unknown;
  dialog: unknown;
  edit: unknown;
  drag: unknown;
  hits: unknown[];
  cancelEdit(): void;
  now(): number;
  lint?: Map<unknown, unknown>;
  cmdless?: Map<unknown, unknown>;
  tipless?: Map<unknown, unknown>;
  rowLint?: Map<unknown, unknown>;
  overlaps?: Map<unknown, unknown>;
  bounds?: Map<unknown, unknown>;
}

interface HeadlessHarness {
  errors: string[];
  calls: unknown[][];
  saved: HeadlessSaved;
  T: HeadlessTransport;
  elements: unknown[];
  winH: Record<string, (e: unknown) => void>;
  listeners: Record<string, ((data: unknown) => void)[]>;
  origErr: (...data: unknown[]) => void;
  eng(cmd: string, args?: unknown[]): unknown;
  engAudio(secs: number, amp?: number, hz?: number, receive?: ((l: Float32Array, r: Float32Array) => void) | null): unknown;
  offlineEngine(rate: number): Promise<OfflineEngine>;
  D: unknown;
  L: HeadlessLib;
  P: unknown;
  V: unknown;
  K: HeadlessCanvasState;
  clone<T>(x: T): T;
  undo(): boolean;
  write(f: (song: HeadlessSong) => void): void;
  page(key: string): void;
  frames(n?: number): void;
  until(cond: () => boolean, ms?: number, real?: number): Promise<boolean>;
  tick(n?: number): Promise<void>;
  wait(ms: number): void;
  realSetTimeout: typeof setTimeout;
  reset(): void;
  ready: Promise<HeadlessHarness>;
  statusCur?: number[] | undefined;
  statusPatch?: object | undefined;
  replyOverride?: ((cmd: string, args: unknown[]) => unknown) | undefined;
}

interface HeadlessComposeTrack extends HeadlessTrack {
  level?: number;
  pan?: number;
  sends?: number[];
  inserts?: { keyPad?: number }[];
  patch?: {
    name?: string;
    ops?: { wave?: number; pos?: number }[];
    sampler?: { regions: HeadlessSampleRegion[] };
  };
  patterns?: { name?: string; len?: number; mangles?: unknown[]; lanes?: unknown[]; notes?: { s: number; n: number; l?: number; v?: number; o?: number; p?: number; c?: number; r?: number; g?: number; a?: number; w?: string; ph?: string; x?: { b?: number[] } }[] }[];
}
interface HeadlessComposeSong extends HeadlessSong {
  key?: number;
  scale?: string;
  tuning?: { name?: string; scale?: number[]; keyed?: number };
  theory?: { scale?: string };
  meter?: { num: number; den: number; groups?: number[]; cycleName?: string; step?: number };
  curScene?: number;
  play?: unknown;
  mix?: { comp?: number; consoleOn?: number; dither?: number };
  sections: (HeadlessSection & { transition?: { mode?: string } })[];
  tracks: HeadlessComposeTrack[];
}
interface HeadlessComposeModel {
  song: HeadlessComposeSong;
}
interface HeadlessTheoryRecord {
  id: string;
  name: string;
  steps?: number[];
  keys?: number[];
  pulses?: number;
  groups?: number[];
  step?: number;
  triple?: boolean;
}
interface HeadlessTheoryShelfApi {
  get(id: string): HeadlessTheoryRecord | undefined;
}
interface HeadlessWorldApi {
  meter(r: HeadlessTheoryRecord | undefined): { num: number; den: number; groups?: number[]; cycleName?: string; step?: number };
  keys(r: { steps?: number[]; keys?: number[] }): string[];
  tuning(r: { name?: string; steps?: number[]; keys?: string[] | number[] }): { name?: string; scale?: number[]; keyed?: number };
  degree(r: { steps?: number[]; keys?: string[] | number[] }, d: number): number;
}
interface HeadlessComposeWin {
  S88C: {
    exec(id: string, args?: object, opts?: object): unknown;
    run(id: string, args?: object): Promise<{ ok: boolean; why?: string; value?: unknown }>;
    get(id: string): { value?: { def?: number }; min?: number; max?: number } | undefined;
  };
  S88Schema: { validate(song: object): string[] };
  S88Edits: { sceneOf(song: HeadlessSong, k: number): HeadlessScene };
}
