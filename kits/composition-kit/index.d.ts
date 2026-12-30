import type { JsonObject } from '../shared/validate.js';
import type { PatternNote } from '../music-kit/index.js';
/** One step is a sixteenth note. Notes must fit entirely inside the section. */
export interface WrittenNote extends PatternNote {
  readonly w?: string;
}
export interface Section {
  readonly notes: readonly WrittenNote[];
  readonly steps: number;
  readonly transpose?: number;
}
export interface Track extends Omit<Section, 'transpose'> {
  readonly name: string;
  readonly patch?: JsonObject;
  readonly level?: number;
}
export interface Song {
  name: string;
  bpm: number;
  tracks: {
    name: string;
    mode: number;
    level: number;
    pan: number;
    patch?: JsonObject;
    patterns: { name: string; len: number; notes: WrittenNote[] }[];
    cur: number;
  }[];
  scenes: { id: string; name: string; pats: number[] }[];
  sections: { scene: string; bars: number }[];
}
/** Transpose by integer semitones. Return new notes. Out-of-range pitches throw. */
export function arrange(sections: readonly Section[]): { notes: WrittenNote[]; steps: number };
/** Build one scene of 1–16 tracks with 1–256 steps each. Tempo 1–400 BPM. */
export function song(name: string, tracks: readonly Track[], bpm?: number): Song;
export interface Genre {
  name: string;
  bpm: number;
  family: string;
  who: string[];
  drums: Record<string, string>;
}
/** Case-insensitive lookup. Null means the genre is absent. */
export function genre(name: string): Promise<Genre | null>;
export * from './ensemble.js';
export * from './cycles.js';
export * from './maqam.js';
