import type { JsonObject } from '../shared/validate.js';
import type { PatternNote } from '../music-kit/index.js';
/** One step is a sixteenth note. Notes must fit entirely inside the section. */
export interface WrittenNote extends PatternNote {
  readonly w?: string;
}
/** Notes and duration in sixteenth steps with optional transposition in semitones. */
export interface Section {
  readonly notes: readonly WrittenNote[];
  readonly steps: number;
  readonly transpose?: number;
}
/** A named part with notes, duration and optional instrument patch and track level (0 to 100). */
export interface Track extends Omit<Section, 'transpose'> {
  readonly name: string;
  readonly patch?: JsonObject;
  readonly level?: number;
}
/** A workstation song with tempo, tracks, patterns and scene order. */
export interface Song {
  v: 5;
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
/** Tempo, family, performers and drum assignments for a musical style. */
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
