export * from './hosts.js';
import type { AudioHost, AudioHostKind, RenderedAudio } from './hosts.js';

/** Transport, notes and offline rendering for one audio host. Call dispose when finished. */
export interface AudioEngine {
  readonly host: AudioHost;
  readonly kind: AudioHostKind;
  readonly sampleRate: number;
  readonly blockSize: number;
  call(cmd: string, ...args: unknown[]): Promise<unknown>;
  start(): Promise<void>;
  stop(): Promise<void>;
  setSong(song: string | Record<string, unknown>): Promise<unknown>;
  noteOn(track: number, note: number, vel?: number): Promise<unknown>;
  noteOff(track: number, note: number): Promise<unknown>;
  sendMidi(status: number, d1?: number, d2?: number, offset?: number): void;
  renderBlocks(count: number, frames?: number): RenderedAudio;
  subscribeStatus(fn: (status: unknown) => void): () => void;
  subscribeTaps(fn: (bytes: Uint8Array, len: number) => void): () => void;
  dispose(): void;
}

/** CMake targets for native DSP and engine builds. */
export declare const CPP_TARGETS: ReadonlyArray<{ id: string; about: string }>;
/** Wrap one driver. Calling renderBlocks on a live-only host throws an Error. */
export declare function createAudioEngine(host: AudioHost): AudioEngine;
