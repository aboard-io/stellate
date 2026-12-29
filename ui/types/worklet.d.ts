// The AudioWorklet's scope, for TypeScript's checker (tsconfig.worklet.json: ui/worklet.js alone, no DOM). TypeScript
// ships no library for this scope, so what worklet.js uses of it is declared here; s88engine.js's module (emscripten's)
// as the worklet calls it. Not loaded by the page.

type WorkletInMessage =
  | { type: 'dispose'; cmd?: undefined }
  | { type: 'restart'; hidden: boolean; cmd?: undefined }
  | { type: 'turn'; playing: boolean; cmd?: undefined }
  | { type: 'pieces'; list: [number, ArrayBuffer | null][]; cmd?: undefined }
  | { type: 'call'; id: number; cmd: string; args?: unknown[]; tries?: number }
  | { type: 'library' | 'tables'; id: number; json: string; bytes: number | ArrayBuffer; cmd?: undefined }
  | { type: 'card'; id: number; name?: string; json?: string; bytes?: number | ArrayBuffer; cmd?: undefined }
  | { type: 'settled'; id: number; cmd?: undefined }
  | { type: 'takePart'; id: number; take: number; k: number; cmd?: undefined }
  | { type: 'takePut'; id: number; take: number; data: Float32Array; meta?: Record<string, unknown>; cmd?: undefined }
  | { type: 'midi'; status: number; d1: number; d2: number; cmd?: undefined }
  | { type: 'clock'; id?: number; on?: boolean; msgs?: unknown[]; cmd?: undefined }
  | { type: 'tapSab'; sab: SharedArrayBuffer | null; cmd?: undefined }
  | { type: 'tapPool'; bufs: ArrayBuffer[]; cmd?: undefined }
  | { type: 'tapReturn'; buf: ArrayBuffer; bytes: Uint8Array; len: number; cmd?: undefined }
  | { type: 'tapWatch'; id: number; placeKind: number; index: number; slot: number; kind: number; cmd?: undefined }
  | { type: 'tapStop'; id?: number; tapId: number; cmd?: undefined };
/** the worklet's port to the page (a MessagePort, as much of it as is used) */
interface WorkletPort {
  onmessage: ((e: { data: WorkletInMessage }) => void) | null;
  postMessage(message: unknown, transfer?: ArrayBuffer[]): void;
  close(): void;
}
declare class AudioWorkletProcessor {
  readonly port: WorkletPort;
  constructor();
}
declare function registerProcessor<TOptions = unknown>(name: string, ctor: new (options: TOptions) => AudioWorkletProcessor & { process(inputs: Float32Array[][], outputs: Float32Array[][], params?: Record<string, Float32Array>): boolean }): void;
declare var sampleRate: number;
declare var currentTime: number;
declare var currentFrame: number;
/** ui/clockin.js: MIDI clock in (section 60) */
interface S88ClockInState { valid: boolean; playing: boolean; bpm: number; pos: number }
declare var S88ClockIn: { ClockIn: new () => { reset(): void; message(st: number, d1: number, d2: number, t: number): void; advance(t: number, out?: S88ClockInState): S88ClockInState; state(t: number): { lock: boolean; bpm: number; playing: boolean; pos: number } }; WINDOW: number; LOST: number } | undefined;

/** a piece of a file: its number, the file, where in its data, how many bytes (0: all) */
type PieceWanted = [id: number, file: string, at: number, bytes: number];
/** the big files a piece at a time (wasm/post.js) */
interface EnginePieces {
  list(kind: 'library' | 'tables' | 'card', json: string, bytes: number, name?: string): boolean;
  need(includePending?: boolean): PieceWanted[]; put(id: number, bytes: Uint8Array | null): boolean; done(): boolean; lacked(): boolean;
}

/** emscripten's module for the engine (src/stellate88/WasmApi.cpp's exports) */
interface S88EngineModule {
  HEAPU8: Uint8Array; HEAP32: Int32Array; HEAPF32: Float32Array;
  lengthBytesUTF8(s: string): number; stringToUTF8(s: string, p: number, n: number): void; UTF8ToString(p: number): string;
  _malloc(n: number): number; _free(p: number): void;
  _s88_init(rate: number, block: number): void;
  _s88_heap_top?: (most: number) => void; _s88_heap_ask?: (bytes: number) => number; // (src/stellate88/Heap.h)
  _s88_call(cmd: number, args: number): number;
  _s88_load_library(json: number, p: number, n: number): number | boolean;
  _s88_load_card(name: number, json: number, p: number, n: number): number;
  _s88_load_tables(json: number, p: number, n: number): number | boolean;
  _s88_take_part(id: number, k: number): number; _s88_take_part_frames(id: number, k: number): number; _s88_take_put(id: number, meta: number, x: number, frames: number): number; // (44.12)
  _s88_midi(port: number, status: number, d1: number, d2: number): void;
  _s88_input?: (on: number) => void; _s88_in_left(): number; _s88_in_right(): number;
  _s88_process(n: number): void; _s88_out_left(): number; _s88_out_right(): number;
  _s88_status(full: number): number;
  _s88_status_numbers?: (full: number) => number; _s88_idle(): void; _s88_resting?: () => number; // (as numbers: ui/status.js)
  _s88_midi_out?: () => number; _s88_midi_out_data(): number; // MIDI out (section 60): the last block's
  _s88_host_clock?: (valid: number, playing: number, bpm: number, pos16: number) => void; // an outside clock, for the next block
  _s88_tap_watch?: (placeKind: number, index: number, slot: number, kind: number) => number;
  _s88_tap_stop?: (id: number) => number;
  _s88_tap_stop_all?: () => void;
  _s88_tap_active?: () => number;
  _s88_tap_pack?: (id: number) => number;
  _s88_tap_data?: () => number;
  _s88_tap_error?: () => number;
}
declare namespace WebAssembly { interface Module {} } // (this scope's library has no name for it)
declare var S88Engine: { (o: { wasmBinary: ArrayBuffer; print(): void; printErr(): void }): Promise<S88EngineModule>; of(program: WebAssembly.Module | ArrayBuffer, o: { print(): void; printErr(): void }): Promise<S88EngineModule>; pieces(m: S88EngineModule): EnginePieces };

// the clocks: the scope may have performance (Chrome's does, Safari's has not); __s88now is the engine's (Prof.h)
declare var performance: { now(): number } | undefined;
declare var __s88now: () => number;

/** the worklet's own timing of process() (the 'cpu' call's worklet: ui/types/bridge.d.ts has it for the page) */
interface WorkletTiming { ms: number; peak: number; late: number; blocks: number; slow?: { cmd: string; ms: number } | null }

/** a rehearsal (ui/rehearsal.js): the notes struck first, [track, key], and the milliseconds it may take */
interface Rehearsal { ms: number; strikes: [number, number][] }
