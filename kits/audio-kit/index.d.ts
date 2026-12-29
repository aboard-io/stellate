export * from './hosts.d.ts';
import type { AudioHost, AudioHostKind, RenderedAudio } from './hosts.d.ts';

export interface AudioEngine {
  readonly host: AudioHost;
  readonly kind: AudioHostKind;
  readonly sampleRate: number;
  readonly blockSize: number;
  call(cmd: string, ...args: any[]): Promise<any>;
  start(): Promise<void>;
  stop(): Promise<void>;
  setSong(song: string | Record<string, any>): Promise<any>;
  noteOn(track: number, note: number, vel?: number): Promise<any>;
  noteOff(track: number, note: number): Promise<any>;
  sendMidi(status: number, d1?: number, d2?: number, offset?: number): void;
  renderBlocks(count: number, frames?: number): RenderedAudio;
  subscribeStatus(fn: (status: any) => void): () => void;
  subscribeTaps(fn: (bytes: Uint8Array, len: number) => void): () => void;
  dispose(): void;
}

export declare const CPP_TARGETS: ReadonlyArray<{ id: string; about: string }>;
export declare function createAudioEngine(host: AudioHost): AudioEngine;
