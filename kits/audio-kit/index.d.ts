import type { Input, MidiNoteNumber, TrackIndex, SampleFrame } from '../shared/units.js';
import type { JsonObject } from '../shared/validate.js';

export * from './hosts.js';
import type { AudioHost, AudioHostKind, RenderedAudio } from './hosts.js';

/** One CMake static library tier descriptor. */
export interface CppTargetDescriptor {
  readonly id: string;
  readonly about: string;
}

/** Serialized or structured song payload sent to the engine. */
export type SongDocumentInput = string | JsonObject;

/** Transport, notes and offline rendering for one audio host. Call dispose when finished. */
export interface AudioEngine {
  readonly host: AudioHost;
  readonly kind: AudioHostKind;
  readonly sampleRate: number;
  readonly blockSize: number;
  call(cmd: string, ...args: readonly unknown[]): Promise<unknown>;
  start(): Promise<void>;
  stop(): Promise<void>;
  setSong(song: SongDocumentInput): Promise<unknown>;
  noteOn(track: Input<TrackIndex>, note: Input<MidiNoteNumber>, vel?: number): Promise<unknown>;
  noteOff(track: Input<TrackIndex>, note: Input<MidiNoteNumber>): Promise<unknown>;
  sendMidi(status: number, d1?: number, d2?: number, offset?: Input<SampleFrame>): void;
  renderBlocks(count: number, frames?: Input<SampleFrame>): RenderedAudio;
  subscribeStatus(fn: (status: unknown) => void): () => void;
  subscribeTaps(fn: (bytes: Uint8Array, len: number) => void): () => void;
  dispose(): void;
}

/** CMake targets for native DSP and engine builds (deeply frozen). */
export declare const CPP_TARGETS: readonly CppTargetDescriptor[];
/** Wrap one driver. Calling renderBlocks on a live-only host throws KitError (UNSUPPORTED_OPERATION). */
export declare function createAudioEngine(host: AudioHost): AudioEngine;
