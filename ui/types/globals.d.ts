// What the screen's scripts share as globals, for TypeScript's checker (tsconfig.json). Not loaded by the page.
declare var module: { exports: unknown } | undefined;
declare function require(id: string): unknown;
// the screen's other modules (each file's own window.S88X), and what the hosts give
/** the engine's backend in a browser (ui/web-backend.js) or on the native machine (src/machine/js/host.js); none in the plugin */
interface S88SoundBufferApi {
  SIZES: (AudioContextLatencyCategory | number)[];
  CHOICES: string[];
  READY: number[];
  HAND: number[];
  sizeFor(s: { choice: string; grown: number }): number;
  watch(): {
    look(wall: number, behind: number, heard: boolean): boolean;
    tooMany(wall: number): boolean;
    forget(): void;
    readonly counted: { gaps: number; lost: number };
  };
  kept(store?: Storage | null): { choice: string; grown: number; save(more: Partial<{ choice: string; grown: number }>): { choice: string; grown: number } };
  create(o: { store: Storage | null; reopen(hint: AudioContextLatencyCategory | number): Promise<boolean>; changed?: () => void }): {
    readonly waits: boolean; readonly hint: AudioContextLatencyCategory | number; readonly choice: string;
    ready(hand: boolean): number;
    readonly told: { gaps: number; lost: number; choice: string; size: number };
    choose(c: string, playing?: boolean): void;
    look(q: { wall: number; behind: number; dry?: number; heard: boolean; rest: boolean }): void;
  };
}
interface S88AheadHandle {
  want(blocks: number): void;
  ready(): number; late(): number; dry(): number; heard(): number; beats(): number; woke(): number;
  playing(on: boolean): void;
}
interface S88AheadApi {
  SIZE: number; MOST: number;
  wanted(ac: AudioContext, asked: unknown, safari: boolean): boolean;
  node(ac: AudioContext, o: { files: string[]; program: WebAssembly.Module | null; memory: number; inputs: number; blocks?: number | undefined; status?: SharedArrayBuffer | undefined }): AudioWorkletNode & { ahead: S88AheadHandle };
}
interface S88StatusReader {
  take(words: Int32Array, from?: number): void;
  status(): EngineStatus | null;
}
interface S88StatusRing {
  H: Int32Array; T: Float64Array;
  room(): boolean;
  write(heap: Int32Array, p: number, block: number): boolean;
  beat(wall: number, behind: number, now: number, due: number): void;
  lives(): void;
  all(block: number): void;
  plays(): boolean;
  read(reader: S88StatusReader, heard: number): number;
  waits(): boolean;
  sleep(): boolean;
  awake(): void;
  beats(): number;
  playing(on: boolean): void;
}
interface S88StatusApi {
  bytes: number;
  STIR: { type: 'stir' };
  reader(): S88StatusReader;
  ring(sab: SharedArrayBuffer): S88StatusRing;
}
interface S88AutomationApi {
  curves: readonly string[];
  forEngine(song: SongData, expand?: ((x: unknown) => unknown) | null, plan?: unknown): { id: string; [k: string]: unknown }[];
  tempoLine(song: SongData): unknown;
  on(lane: unknown): boolean;
  ofPage(song: SongData, page?: string): unknown[];
  place(lane: unknown, bar: number, fallback?: number): number;
  goes(song: SongData, lane: unknown): { path?: (string | number)[]; [k: string]: unknown } | null;
  params: readonly { id: string; lo: number; hi: number; paramKey: string; label?: string; send?: number; opPath?: (string | number)[]; padPath?: (string | number)[] }[];
  pads: Record<string, { at: (string | number)[]; lo: number; hi: number }>;
  clean(pts: unknown[]): unknown[];
  eval(lane: unknown, bar: number): number | null;
  engineParam(song: SongData, lane: unknown): number;
}
interface S88L10nApi {
  octave?: S88Model['octave'] | undefined;
}
interface S88FaultsApi {
  use(source: Pick<S88Model, 'song' | 'transport' | 'status'>): void;
  roomId?(): string;
  onCommand?(id: string): void;
  error(what: unknown, e?: unknown, more?: Record<string, unknown>): void;
  warn(what: unknown, e?: unknown, more?: Record<string, unknown>): void;
  run<T, A extends unknown[]>(f: (...a: A) => T, ...a: A): T | undefined;
  did(id: string): void;
  command(e: unknown, id: string, args?: Record<string, unknown>): boolean;
  told(e: Error): Error;
  post(port: { postMessage(msg: unknown): void }, e: unknown, what?: string): void;
  ready(): Promise<unknown>;
  readonly list: string[];
  readonly others: number;
  text(): string;
  clear(): void;
  [k: string]: unknown;
}
interface S88SoundCarryApi {
  changes(m: Record<string, unknown>): boolean;
  atWork(st: EngineStatus | null | undefined): string;
  journal(): {
    note(m: Record<string, unknown>): void;
    again(st?: EngineStatus | null): Record<string, unknown>[];
  };
  fill(to: (msg: unknown, transfer?: Transferable[]) => Promise<unknown>, o: {
    from?: ((msg: unknown, transfer?: Transferable[]) => Promise<unknown>) | null;
    roms: { lib?: { json: string; bytes: number } | null; tables?: { json: string; bytes: number } | null; pnet?: { name: string; buf: ArrayBuffer }[] };
    cards: { name: string; json: string; blob: Blob }[];
    still?: () => void;
  }): Promise<void>;
}
interface S88RehearsalApi {
  soundsOf(s: SongData): { tracks: string[][]; fx: string[] };
  create(o: Record<string, unknown>): {
    want(text: string): Promise<void>;
    fresh(s: SongData): string[];
    readonly running: boolean;
    ready(ms: number): Promise<unknown>;
  };
  [k: string]: unknown;
}
declare var S88SoundBuffer: S88SoundBufferApi;
declare var S88Ahead: S88AheadApi;
declare var S88Status: S88StatusApi;
declare var S88Automation: S88AutomationApi;
declare var S88StickyData: { fxStickies: Record<string, unknown>[]; modStickies: Record<string, unknown>[] };
/** what is said when something goes wrong (ui/faults.js): loaded first in every page, room, worker and audio worklet; not in node */
declare var S88Faults: S88FaultsApi;
interface GlitchRow {
  ms: number; time: string; release: string; browser: string;
  kind: 'gap' | 'slow' | 'jump' | 'silence'; count: number; amount: number;
  blocks: number; call: string; callMs: number; bar: number | null;
  view: string; size: string; press: number | null; scroll: number | null;
  scrolling: boolean; command: string; commandAgo: number | null; songAgo: number | null;
  stall: number; avg: number; peak: number; heap: number | null;
}
declare var S88Glitches: {
  list: GlitchRow[]; text(): string; reset(): void; stood(state: string): void; command(id: string): void;
  status(at: number, data: unknown, bar?: number): void;
};
declare var S88SoundCarry: S88SoundCarryApi;
declare var S88Rehearsal: S88RehearsalApi;
declare var S88Web: S88WebApi | undefined;
/** an app's web view, only there */
declare var __S88_APP__: AppGlobal | undefined;
/** CPU A's natives, only on the native machine */
declare var __s88: S88Natives;
/** claude.ai's page API, only inside an artifact */
declare var claude: ClaudeHost | undefined;
declare var webkitAudioContext: typeof AudioContext;
declare var S88FitReferences: Record<string, string[]> | undefined;
interface S88BenchDial { id: string; rest: number }
interface S88BenchKind { dials: S88BenchDial[] }
interface S88TabletopApi {
  kind(id: string): S88BenchKind;
}
interface S88ClipAnalysisResult {
  hits: number[];
  tempo?: { bpm: number; down: number; beat?: number; sure?: number } | null;
}
interface S88ClipAnalysisApi {
  onsets(x: Float32Array, rate: number, nov?: unknown, sensitivity?: number): number[];
  hits(x: Float32Array, rate: number): { at: number; loud: number }[];
  tempo(x: Float32Array, rate: number, hits: number[], nov?: unknown): { bpm: number; beat: number; down: number; sure: number } | null;
  novelty(x: Float32Array, rate: number): { all: Float32Array; low: Float32Array; n: number; E: Float32Array[] };
  all(x: Float32Array, rate: number, sensitivity?: number): S88ClipAnalysisResult;
}
interface S88TakesApi {
  ready(): Promise<void>;
  picture(id: number): Float32Array | Int8Array | null;
  coarse(frames: number): Int8Array;
  summarize(pair: Float32Array, at: number, out: Int8Array): void;
  PEAK: number;
  outlined(x: Float32Array, at: number, to: Float32Array): void;
  read(id: number, fn: (x: Float32Array, at: number) => void | Promise<void>): Promise<void>;
  part(id: number, k: number): Promise<Float32Array | null>;
  localPart(id: number, k: number): Promise<Float32Array | null>;
  stored(id: number, part: number): Promise<Float32Array<ArrayBuffer> | Int16Array<ArrayBuffer>>;
  whole(id: number): Promise<Float32Array>;
  heard(id: number, sensitivity?: number): Promise<{ hits: number[]; tempo?: { bpm: number; down: number; sure: number } }>;
  inside(G: ClipGeo, hits: number[]): number[];
  put(id: number, meta: { name?: string; rate?: number; bpm?: number; pack?: number; mono?: number }, frames: number, part: (k: number) => Float32Array | Promise<Float32Array>): Promise<number>;
  add(meta: { name?: string; rate?: number; bpm?: number; pack?: number; mono?: number }, x: Float32Array): Promise<number>;
  sync(): Promise<void>;
  have(ids: number[]): Promise<void>;
  lost(s: SongData): number[];
  file(f: File): Promise<number>;
  open(id: number): Promise<void>;
  fromFile(f: File): Promise<number>;
  idsOf(s: SongData): number[];
  info(id: number): Take | undefined;
  kept(): Promise<Set<number>>;
  onForget?(id:number):void;
  forget(id: number): Promise<void>;
  trouble(): string;
}
interface S88DawClipsPicture {
  wave(
    ctx: CanvasRenderingContext2D,
    clip: { media: number; gain?: number; fadeIn?: number; fadeOut?: number; curve?: number; rev?: number; from?: number; len?: number; loops?: number },
    geo: { from: number; len: number; loops: number; at(s: number): number },
    x0: number,
    w: number,
    y0: number,
    h: number,
    stepAt: (x: number) => number,
    px: number,
    color: string
  ): void;
  ready(clip: { media: number }): boolean;
  watch(fn: () => void): () => void;
}
interface S88DawClipsApi {
  picture: S88DawClipsPicture;
  preview(canvas: HTMLCanvasElement, clip: AudioClip, ink: string, comp?: AudioComp | null): void;
  inputMeter(t: number): HTMLElement;
  compPanel(body:HTMLElement, g:object, t:number, id:string, room?:boolean):boolean;
  closeComp(body:HTMLElement):void;
  closeEditors(box:HTMLElement):void;
  draw(...args: unknown[]): void;
  trimPreview(...args: unknown[]): void;
  editor(body: HTMLElement, g: object, t: number, room?: boolean): void;
  compAudition?: {
    lane(id: string): number;
    clear(t: number, id: string): boolean;
    toggle(t: number, comp: { id: string; lanes: { name?: string }[] }, i: number, g?: { say?: (s: string) => void }): number;
  };
}
interface S88PerformanceApi {
  keep(g: object, el: HTMLElement): void;
  /** the next pad struck taps the tempo, or none does from now on */
  tapPad(): Promise<unknown>;
  freeze(g: object, t: number): Promise<void>;
  frozen(tr: Track): string;
  bounce(g: object, t: number, what?: string, k?: number, range?: object | null): void;
  drawBounce(g: object, box: HTMLElement): void;
  quick(g: object, t: number, what?: string, k?: number, range?: object | null): Promise<void>;
}
interface S88UndoHost {
  mark?(): unknown;
  gather?(m: unknown): void;
}
interface S88PlainApi {
  _undo?: S88UndoHost | null;
  _waveGroup?: ((name: string) => string) | null;
  _audio?: { context?(): AudioContext | null; masterScope?(): Float32Array | null } | null;
}
interface S88HwControlsApi {
  setUndo?(u: S88UndoHost | null): void;
}
interface S88TrueApi {
  setAudio?(a: { context?(): AudioContext | null; masterScope?(): Float32Array | null } | null): void;
}
interface S88ControlsApi {
  setWaveGroup?(fn: (name: string) => string): void;
}
interface S88SongsApi {
  run(src: string): Promise<{ ok: boolean; song?: SongData; error?: string; line?: number; out?: unknown[] }>;
  cell(...args: unknown[]): Promise<{ ok: boolean; song?: SongData; error?: string; line?: number; out?: unknown[]; cmds?: string[]; shot?: unknown }>;
  picture(song: unknown, step: number, status?: unknown): Promise<{ w: number; h: number; data?: Uint8ClampedArray } | null>;
  release?(): void;
}
interface Window {
  S88SongPack: typeof import('../song-pack.js');
  S88DawPicture: typeof import('../daw-picture.js');
  S88Tabletop?: S88TabletopApi;
  S88Takes: S88TakesApi;
  S88ClipAnalysis?: S88ClipAnalysisApi;
  S88DawClips: S88DawClipsApi;
  S88SurfaceBars: {
    make(g:object): {show(q:object):()=>void; last(box:HTMLElement):number; whole(box:HTMLElement):number; still():void; zoom(by:number):void; moved(q:object|null, from:number):void};
    pinch(box:HTMLElement, can:(by:number)=>boolean, move:(times:number,x:number,x0:number,dy:number)=>void, axis?:HTMLElement): (()=>void)|undefined;
    anchored(first:number,x0:number,x:number,before:number,after:number):number;
  };
  S88Performance: S88PerformanceApi;
  S88Songs: S88SongsApi;
  S88Plain?: S88PlainApi;
  S88HwControls?: S88HwControlsApi;
  S88True?: S88TrueApi;
  S88Controls?: S88ControlsApi;
}
