export type AudioHostKind = 'web-worklet' | 'native-juce' | 'node-headless' | 'mock';
export type AudioBankName = 'samples' | 'tables' | 'gm';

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

export interface RenderedAudio {
  left: Float32Array;
  right: Float32Array;
  metrics: AudioMetrics;
}

export interface AudioHost {
  readonly kind: AudioHostKind;
  readonly sampleRate: number;
  readonly blockSize: number;
  readonly banksLoaded?: readonly AudioBankName[];
  call(cmd: string, ...args: any[]): Promise<any>;
  callSync?(cmd: string, ...args: any[]): any;
  status?(tape?: boolean | number): Record<string, any>;
  start(): Promise<void>;
  stop(): Promise<void>;
  sendMidi(status: number, d1?: number, d2?: number, offset?: number): void;
  renderBlock?(frames?: number): { left: Float32Array; right: Float32Array };
  renderBlocks?(count: number, frames?: number): RenderedAudio;
  subscribeStatus(fn: (status: any) => void): () => void;
  subscribeTaps(fn: (bytes: Uint8Array, len: number) => void): () => void;
  dispose(): void;
}

export declare function analyzeBuffer(left: Float32Array, right: Float32Array): AudioMetrics;
export declare function createNodeHeadlessHost(opts?: {
  engineDir?: string;
  sampleRate?: number;
  blockSize?: number;
  loadBanks?: boolean | AudioBankName[];
}): Promise<AudioHost>;
export declare function createBrowserHost(backend: any, opts?: { kind?: AudioHostKind; sampleRate?: number; blockSize?: number }): AudioHost;
export declare function createMockHost(handlers?: Record<string, (...args: any[]) => any>, opts?: { sampleRate?: number; blockSize?: number }): AudioHost;
