import type { MidiNote } from '../music-kit/index.js';
import type { Input, MidiNoteNumber } from '../shared/units.js';

/** A written course with fractional sixteenth-note start s (0..65536) and
 * length l (0.01..256), integer MIDI key n and optional v (1..127, default 84).
 * Octaves need a key >=12. Turns use an explicit, different key in the same tuning. */
export type QanunNote = MidiNote & (
  | { readonly gesture?: 'plain' | 'roll' | 'octave' }
  | { readonly gesture: 'turn'; readonly neighbor: Input<MidiNoteNumber> }
);

/** Expand alternating rolls, lower octaves and turns into newly owned,
 * onset-sorted strokes for cell.newNotes. BPM is quarter notes per minute
 * (1..400). Very short ornaments fall back to a single pluck. Velocities
 * round to the nearest integer and never exceed the written attack.
 * Pass fractional s instead of stored offsets. Invalid input throws a typed SDK error. */
export declare function qanun(
  notes: readonly QanunNote[], options: { readonly bpm: number }
): Required<MidiNote>[];
