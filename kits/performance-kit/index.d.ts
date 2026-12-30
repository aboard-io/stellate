import type { PatternNote } from '../music-kit/index.js';
/** Press times and signed errors in milliseconds relative to beat zero. Tempo in 1–400 BPM. */
export function practice(
  notes: readonly PatternNote[],
  bpm: number,
  mode?: 'normal' | 'close' | 'wide',
): {
  press(
    note: number,
    ms: number,
  ):
    | { target: { n: number; s: number; beat: number; delta: number }; delta: number; reason?: never }
    | { reason: string; target?: never; delta?: never };
  result(): { hits: number; extra: number; total: number; median: number | null };
};
/** A MIDI note event with channel 0–15, velocity 0–127 and time in milliseconds. */
export interface NoteInput {
  note: number;
  velocity: number;
  channel: number;
  time: number;
}
/** MIDI channels 0–15, velocities 0–127, time in milliseconds. Detach releases all held notes. */
export function listenMidi(input: EventTarget, receive: (event: NoteInput) => void): () => void;
/** Increasing timestamps in milliseconds, gaps of 1–60000 ms. Returns BPM. */
export function tapTempo(times: readonly number[]): number;
