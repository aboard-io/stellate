/** Audio backend identifier. */
export type AudioHostKind = 'web-worklet' | 'native-juce' | 'node-headless' | 'mock';
/** Optional banks for the headless engine. */
export type AudioBankName = 'samples' | 'tables' | 'gm';

/** Stereo measurements. Levels use linear amplitude and dBFS. Silence is −Infinity dBFS. */
export interface AudioMetrics {
  frames: number;
  peak: number;
  peakDb: number;
  rms: number;
  rmsDb: number;
  dcOffset: number;
  clipped: boolean;
  hasNaN: boolean;
}

/** Stereo samples with one value per frame for each channel. */
export interface RenderedAudio {
  left: Float32Array;
  right: Float32Array;
  metrics: AudioMetrics;
}

/** A playback driver. Sample rate is in Hz, block size and MIDI offsets are in frames. Offline methods depend on the driver. */
export interface AudioHost {
  readonly kind: AudioHostKind;
  readonly sampleRate: number;
  readonly blockSize: number;
  readonly banksLoaded?: readonly AudioBankName[];
  call(cmd: string, ...args: unknown[]): Promise<unknown>;
  callSync?(cmd: string, ...args: unknown[]): unknown;
  status?(tape?: boolean | number): Record<string, unknown>;
  start(): Promise<void>;
  stop(): Promise<void>;
  sendMidi(status: number, d1?: number, d2?: number, offset?: number): void;
  renderBlock?(frames?: number): { left: Float32Array; right: Float32Array };
  renderBlocks?(count: number, frames?: number): RenderedAudio;
  subscribeStatus(fn: (status: unknown) => void): () => void;
  subscribeTaps(fn: (bytes: Uint8Array, len: number) => void): () => void;
  dispose(): void;
}

/** Measure paired frames up to the shorter channel. Non-finite pairs set hasNaN and are excluded from averages. */
export declare function analyzeBuffer(left: Float32Array, right: Float32Array): AudioMetrics;
/** Load the WASM engine in Node. Set loadBanks to true for samples and tables, or list banks explicitly to include gm. */
export declare function createNodeHeadlessHost(opts?: {
  engineDir?: string;
  sampleRate?: number;
  blockSize?: number;
  loadBanks?: boolean | AudioBankName[];
}): Promise<AudioHost & Required<Pick<AudioHost, 'renderBlock' | 'renderBlocks' | 'callSync' | 'status' | 'banksLoaded'>>>;

/** The browser backend owns audio playback. Status listener cleanup is delegated to the adapter. */
export interface BrowserBackend {
  call(cmd: string, ...args: unknown[]): unknown;
  start?(): unknown;
  midi?(status: number, data1: number, data2: number): void;
  addEventListener?(name: 's88status', listener: (status: unknown) => void): void;
  removeEventListener?(name: 's88status', listener: (status: unknown) => void): void;
}

/** Adapt an existing web worklet or JUCE bridge. This host does not render offline. */
export declare function createBrowserHost(
  backend: BrowserBackend,
  opts?: { kind?: AudioHostKind; sampleRate?: number; blockSize?: number }
): AudioHost;

/** Record calls in memory. Running the mock produces a 440 Hz test tone. */
export declare function createMockHost(
  handlers?: Record<string, (...args: any[]) => unknown>,
  opts?: { sampleRate?: number; blockSize?: number }
): AudioHost & {
  readonly log: Array<{ cmd: string; args: unknown[] }>;
  renderBlocks(count: number, frames?: number): RenderedAudio;
};
