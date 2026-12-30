import type { PatternNote } from '../../ui/lib/music/index.js';
import type { JsonObject } from '../shared/validate.js';
/** A versioned JSON project. The application owns validation of the state shape on import. */
export function pack<T extends object>(app: string, state: T): string;
/** Read project state from a versioned envelope for the specified application. */
export function unpack(app: string, text: string): JsonObject;
/** Encode a song using the workstation's URL codec, including all embedded data. */
export function studioLink<T extends object>(song: { tracks: readonly T[] }, base?: string): Promise<string>;
/** Decode a workstation link into a song object. */
export function readSong(link: string): Promise<JsonObject>;
/** New stereo PCM16 WAV bytes. Mono is duplicated, samples outside ±1 clip. */
export function wave(left: Float32Array, sampleRate: number, right?: Float32Array): Uint8Array;
/** Type 1 Standard MIDI File. Sixteenth-note steps, tempo 1–400 BPM. */
export function midi(notes: readonly PatternNote[], bpm?: number): Uint8Array;
