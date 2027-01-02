// Types several files of the command layer share: a menu's item, a cube on the path, the video chip and its module.
// Not loaded by the page.
/** a colour: a palette name ('ink', 'select', 't3') or '#rrggbb' */
type Colour = string;
/** a canvas to put RGBA bytes into */
interface RgbaCanvas { canvas: HTMLCanvasElement; put(bytes: ArrayLike<number>): void }
/** a choice in a menu (a string is its label) */
interface MenuItem {
  thumbnail?: () => RgbaCanvas | null;
  label?: string; icon?: string | null; tip?: string; col?: Colour; acc?: Colour | null;
  /** a key's name or a note, at the right */
  hint?: string;
  swatch?: Colour;
  /** a picture of its wave beside its name: p (0..1) to a level (-1..1) */
  art?: ((p: number) => number) | null;
  /** a rule (and a caption) */
  sep?: boolean;
  on?: boolean;
  disabled?: boolean;
  cmd?: string; args?: CommandArgs;
  act?: () => void;
  leads?: string[] | null;
  short?: string;
  /** the heading it is listed under */
  group?: string; firstGroup?: boolean;
}
/** a place of a path, 0..127 on each axis; time in ms to reach it from the one before (or sync, a note length) */
interface CubePlace { x: number; y: number; z: number; time?: number; sync?: number; smooth?: number }
/** a path as a cube shows it: its places, its loop and release points, where the engine has it */
interface CubePath { places: CubePlace[]; loop?: number; rel?: number; col?: Colour; live?: number[] | null; song?: boolean; axis?: 'x' | 'y' | 'z'; name?: string }
/** a word over the notes (W.labels): i the note it sits on, e the note it edits, its text, the top of its onset */
interface WordLabel { i: number; e: number; txt: string; top: boolean; g: number[] }
/** the page's buffer (ui/sound-buffer.js) */
interface SoundBuffer { readonly hint: AudioContextLatencyCategory | number; readonly choice: string; readonly told: { gaps: number; lost: number; choice: string; size: number }; choose(choice: string, playing?: boolean): void; ready(hand: boolean): number; look(q: { wall: number; behind: number; dry?: number; heard: boolean; rest: boolean }): void }
interface S88WebApi {
  recordings?: Pick<S88TakesApi, 'put' | 'localPart' | 'stored'>;
  glitches?: Pick<typeof S88Glitches, 'reset' | 'status' | 'stood'>;
  readonly engineTag: string;
  memoryMiB?:number;
  /** whether the status that is read was made after the engine's last answer */
  statusOrder?: { answered(): void; fresh(): boolean; runs(): boolean };
  readonly guestCount?: number;
  compare?(reset: () => void): {
    mine: GainNode; reference: GainNode; output: GainNode; release(): void
  } | null;
  /** Borrowed interleaved stereo, transferred to the worklet as soon as this returns. */
  onSungPart?(job: { media: number; sung: object }, from: number, data: Float32Array): void;
  /** a take's part k (65536 frames at most, stereo) or null; a piece of one put in: its id (44.12) */
  takePart?(take: number, k: number): Promise<Float32Array | null>; takePut?(take: number, meta: object, x: Float32Array): Promise<number>;
  previewSong?(json: string, position: (steps: number) => void, ended: () => void): () => void;
  /** an engine of its own beside the project's, the wave cubes in it, unconnected (web-backend.js) */
  engine?(o?: { memory?: number, signal?: AbortSignal, status?: (s: Record<string, unknown> & Pick<EngineStatus, "left">) => void, failed?: (why: string) => void }): Promise<{ node: AudioWorkletNode, context: AudioContext, call: (cmd: string, ...args: unknown[]) => Promise<unknown>, samples: () => Promise<void>, card: (name: string) => Promise<void>, settled: () => Promise<unknown>, takePut: (take: number, meta: object, x: Float32Array) => Promise<unknown>, dispose: () => void }>;
  masterScope?():Float32Array|null;
  masterSpectrum?():Uint8Array|null;
  masterScopeData?():{mono:Float32Array;l:Float32Array;r:Float32Array;bins:Uint8Array;sampleRate:number}|null;
  loadStudioBanks?():Promise<void>;
  call: EngineCall;
  addEventListener(name: string, fn: (json: string) => void): void;
  removeEventListener(name: string, fn: (json: string) => void): void;
  /** the sound started (after a gesture) */
  start(): boolean;
  wakeFrom(w: Window): void;
  /** the engine's node made again, the ROMs and the song put back (after a failure; web-backend.js) */
  revive?(): Promise<void>;
  /** what plays the song: the engine's node, to look at */
  output?(): AudioWorkletNode | null;
  /** how much sound is kept ready, and the gaps counted (ui/sound-buffer.js) */
  soundBuffer?(): SoundBuffer | null;
  latency?(): number; ahead?(): number;
  /** the audio context, null before it is made (the native machine's is a stand-in: only its state and its rate) */
  context(): AudioContext | null;
  ready(): Promise<void>;
  /** Retry a singer card */ loadSinger?(who?: number): Promise<boolean>;
  /** the song the page begins with, until it has the one that was kept */ firstSong?(): Promise<string>;
  /** the ROMs in the engine: they stream in behind the start */ banks?(): Promise<void>;
  midi(status: number, d1: number, d2: number): void;
  enableMidi(): Promise<boolean>;
  disableMidi(): void;
  keysPlay(t: number, byChannel?: boolean, zoned?: boolean): void;
  keysMoved(t: number, zoned?: boolean): void;
  /** MIDI out and clock in (section 60): the devices, the setup, the clock in's state */
  midiPorts?: () => { inputs: { id: string, name: string }[], outputs: { id: string, name: string }[] };
  midiSetup?: (c: object) => unknown;
  tapWatch?: (placeKind: number, index: number, slot: number, kind: number, hz: number) => Promise<{ id: number; error?: string }>;
  tapStop?: (id: number) => Promise<boolean> | void;
  onTapBytes?: (fn: (bytes: Uint8Array, len: number) => void) => void;
  tapMode?: () => 'sab' | 'transfer';
  midiClock?: () => { lock: boolean, bpm: number, playing: boolean } | null;
  midiSysex?: (b: ArrayLike<number>, port: number) => number;
  /** the memory budget as the screen last read it (os/app/budget.js puts it in) */
  budgetRaw: (() => Partial<EngineBudget> | null) | null;
  /** the native machine's */
  native?: boolean;
  clipboard?: { write(s: string): Promise<unknown> | void; read(): Promise<unknown> };
  keyFocus?: (on: boolean) => unknown;
  /** the native machine's start-up log, and its version (a count of changes) */
}
/** an app's web view: its backend, the native function's events */
interface AppBackend {
  addEventListener<T = unknown>(name: string, fn: (e: T) => void): void; // (each event its own payload)
  emitEvent(name: string, payload: unknown): void;
}
interface AppGlobal { backend: AppBackend }
/** the native machine's own calls: the clock the start-up log reads */
interface S88Natives { clock?: () => number }
/** claude.ai's page API, where the page runs inside an artifact */
interface ClaudeHost { use?(name: 'downloads'): DownloadsCap | Promise<DownloadsCap> }
declare function importScripts(...urls: string[]): void;
/** emscripten's module for the engine (as ui/types/worklet.d.ts has it): the calls compute.js makes */
interface S88EngineModule {
  HEAPF32: Float32Array;
  _s88_sung_build(id: number, request: number): number;
  _s88_take_part(id: number, k: number): number;
  _s88_take_part_frames(id: number, k: number): number;
  _s88_take_put(id: number, meta: number, x: number, frames: number): number;
  HEAPU8: Uint8Array;
  lengthBytesUTF8(s: string): number; stringToUTF8(s: string, p: number, n: number): void; UTF8ToString(p: number): string;
  _malloc(n: number): number; _free(p: number): void;
  _s88_init(rate: number, block: number): void;
  _s88_heap_ask?: (bytes: number) => number; // (src/stellate88/Heap.h)
  _s88_call(cmd: number, args: number): number;
  _s88_load_library(json: number, p: number, n: number): number | boolean;
  _s88_load_card(name: number, json: number, p: number, n: number): number;
  _s88_load_tables(json: number, p: number, n: number): number | boolean;
  _s88_need(includePending: number): number; _s88_piece(id: number, n: number): number;
  _s88_pieces_done(): number; _s88_lacked(): number;
}
/** a file an engine is given: whole in hand or in a blob, and where its data is when that is known */
type EngineFile = ({ buf: ArrayBuffer | Uint8Array; blob?: undefined } | { blob: Blob; buf?: undefined }) & ({ at: number; bytes: number } | { at?: undefined });
/** the data of a file, read a piece at a time */
interface EngineSource { bytes: number; read(at: number, n: number): Uint8Array }
/** a file read at once, a piece of it (wasm/post.js) */
type PieceReader = (file: string, at: number, bytes: number) => Uint8Array | null;
interface EnginePieces {
  list(kind: 'library' | 'tables' | 'card', json: string, bytes: number, name?: string): boolean;
  need(includePending?: boolean): [id: number, file: string, at: number, bytes: number][];
  put(id: number, bytes: Uint8Array | null): boolean;
  done(): boolean;
  lacked(): boolean;
  feed(read: PieceReader): void;
  open(files: { lib?: EngineFile & { json: string }; tables?: EngineFile & { json: string }; cards?: (EngineFile & { name: string; json?: string })[] }): PieceReader;
  run<T>(read: PieceReader, give: () => T): T;
}
interface EngineOptions {
  wasmBinary?: ArrayBuffer; print(): void; printErr(): void;
  instantiateWasm?(imports: WebAssembly.Imports, done: (made: WebAssembly.Instance, program: WebAssembly.Module) => void): object;
}
declare var S88Engine: { (o: EngineOptions): Promise<S88EngineModule>; of(program: WebAssembly.Module | ArrayBuffer, o: { print(): void; printErr(): void }): Promise<S88EngineModule>; pieces(m: S88EngineModule): EnginePieces; wavData(head: ArrayBuffer | Uint8Array): { at: number; bytes: number } | null };
/** in a worker alone: a blob read at once */
declare var FileReaderSync: { new(): { readAsArrayBuffer(b: Blob): ArrayBuffer } };
