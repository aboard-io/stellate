import type { Hz, Input, SampleFrame } from '../shared/units.js';

/** Audio backend identifier. */
export type AudioHostKind = 'web-worklet' | 'native-juce' | 'node-headless' | 'wasm-offline' | 'mock';
/** Optional banks for the headless engine. */
export type AudioBankName = 'samples' | 'tables' | 'gm';

/** Stereo measurements. Levels use linear amplitude and dBFS. Silence is −Infinity dBFS. */
export interface AudioMetrics {
  readonly frames: number;
  readonly peak: number;
  readonly peakDb: number;
  readonly rms: number;
  readonly rmsDb: number;
  readonly dcOffset: number;
  readonly clipped: boolean;
  readonly hasNaN: boolean;
}

/** Stereo samples with one value per frame for each channel. */
export interface RenderedAudio {
  readonly left: Float32Array;
  readonly right: Float32Array;
  readonly metrics: AudioMetrics;
}

/** Engine status snapshot returned by AudioHost.status(). */
export interface AudioHostStatus {
  readonly transport?: {
    readonly playing: boolean;
    readonly bar?: number;
    readonly step?: number;
    readonly bpm?: number;
    readonly mode?: string;
  };
  readonly cpu?: number;
  readonly peakL?: number;
  readonly peakR?: number;
}

/** A playback driver. Sample rate is in Hz, block size and MIDI offsets are in frames. Offline methods depend on the driver. */
export interface AudioHost {
  readonly kind: AudioHostKind;
  readonly sampleRate: number;
  readonly blockSize: number;
  readonly banksLoaded?: readonly AudioBankName[];
  call(cmd: string, ...args: readonly unknown[]): Promise<unknown>;
  callSync?(cmd: string, ...args: readonly unknown[]): unknown;
  status?(tape?: boolean | number): AudioHostStatus;
  start(): Promise<void>;
  stop(): Promise<void>;
  sendMidi(status: number, d1?: number, d2?: number, offset?: Input<SampleFrame>): void;
  renderBlock?(frames?: Input<SampleFrame>): { readonly left: Float32Array; readonly right: Float32Array };
  renderBlocks?(count: number, frames?: Input<SampleFrame>): RenderedAudio;
  subscribeStatus(fn: (status: unknown) => void): () => void;
  subscribeTaps(fn: (bytes: Uint8Array, len: number) => void): () => void;
  dispose(): void;
}

/** Options for createNodeHeadlessHost. */
export interface NodeHeadlessHostOptions {
  readonly engineDir?: string;
  readonly sampleRate?: Input<Hz>;
  readonly blockSize?: Input<SampleFrame>;
  readonly loadBanks?: boolean | readonly AudioBankName[];
}

/** Node headless AudioHost with guaranteed offline rendering and status inspection. */
export type NodeHeadlessAudioHost = OfflineAudioHost<'node-headless'>;
/** An audio host that renders offline through WebAssembly or headless Node. */
export interface OfflineAudioHost<K extends 'wasm-offline'|'node-headless'> extends AudioHost {
  readonly kind: K;
  readonly banksLoaded: readonly AudioBankName[];
  callSync(cmd: string, ...args: readonly unknown[]): unknown;
  status(tape?: boolean | number): AudioHostStatus;
  renderBlock(frames?: Input<SampleFrame>): { readonly left: Float32Array; readonly right: Float32Array };
  renderBlocks(count: number, frames?: Input<SampleFrame>): RenderedAudio;
}

/** Measure paired frames up to the shorter channel (returns a fresh metrics object). Non-finite pairs set hasNaN and are excluded from averages. */
export declare function analyzeBuffer(left: Float32Array, right: Float32Array): AudioMetrics;
/** Load the WASM engine in Node. Set loadBanks to true for samples and tables, or list banks explicitly to include gm. */
export declare function createNodeHeadlessHost(opts?: NodeHeadlessHostOptions): Promise<NodeHeadlessAudioHost>;

/** The browser backend owns audio playback. Status listener cleanup is delegated to the adapter. */
export interface BrowserBackend {
  call(cmd: string, ...args: readonly unknown[]): unknown;
  start?(): unknown;
  midi?(status: number, data1: number, data2: number): void;
  addEventListener?(name: 's88status', listener: (status: unknown) => void): void;
  removeEventListener?(name: 's88status', listener: (status: unknown) => void): void;
}

/** Options for createBrowserHost. */
export interface BrowserHostOptions {
  readonly kind?: AudioHostKind;
  readonly sampleRate?: Input<Hz>;
  readonly blockSize?: Input<SampleFrame>;
}

/** Adapt an existing web worklet or native plug-in bridge. This host does not render offline. */
export declare function createBrowserHost(backend: BrowserBackend, opts?: BrowserHostOptions): AudioHost;

/** One recorded call on a mock AudioHost. */
export interface MockCallRecord {
  readonly cmd: string;
  readonly args: readonly unknown[];
}

/** Command handler map for createMockHost. */
export type MockHostHandlers = Readonly<Record<string, (...args: readonly unknown[]) => unknown>>;

/** Options for createMockHost. */
export interface MockHostOptions {
  readonly sampleRate?: Input<Hz>;
  readonly blockSize?: Input<SampleFrame>;
}

/** Mock AudioHost with defensive log snapshot and deterministic 440 Hz tone when running. */
export interface MockAudioHost extends AudioHost {
  readonly kind: 'mock';
  /** Defensive copy of the recorded call log. */
  readonly log: readonly MockCallRecord[];
  renderBlocks(count: number, frames?: Input<SampleFrame>): RenderedAudio;
}

/** Record calls in memory. Running the mock produces a 440 Hz test tone. */
export declare function createMockHost(handlers?: MockHostHandlers, opts?: MockHostOptions): MockAudioHost;

/** Exports of a Stellate WASM instance. Use a fresh instance per host. */
export interface WasmModule {
  _s88_init(sr: number, bs: number): void;
  _s88_call(cmd: number, args: number): number;
  _s88_status(tape: number): number;
  _s88_midi(off: number, s: number, d1: number, d2: number): void;
  _s88_process(n: number): void;
  _s88_out_left(): number;
  _s88_out_right(): number;
  _malloc(n: number): number;
  _free(p: number): void;
  lengthBytesUTF8(s: string): number;
  stringToUTF8(s: string, p: number, n: number): void;
  UTF8ToString(p: number): string;
  HEAPF32: Float32Array;
}
/** Initialize a worker-local engine, 8000–192000 Hz and 1–2048 frames per block. */
export function createOfflineHost(mod:WasmModule,sampleRate?:number,blockSize?:number):OfflineAudioHost<"wasm-offline">;
