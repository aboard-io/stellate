import type { Input, MidiNoteNumber, Step } from '../shared/units.js';

/** A note with its MIDI pitch recalculated and all other fields retained. */
export type Transposed<T extends MidiNote> = Omit<T, 'n'> & { n: number };
/** A note with its start step recalculated and all other fields retained. */
export type Quantized<T extends MidiNote> = Omit<T, 's'> & { s: number };

export * from '../../ui/lib/music/index.js';

/** A note with start s and length l in pattern steps, MIDI pitch n and optional velocity v. */
export interface MidiNote {
  readonly s: Input<Step>;
  readonly n: Input<MidiNoteNumber>;
  readonly l: number;
  readonly v?: number;
}

/** Round a finite MIDI value in 0..127 and write it with sharps. Middle C is C4. Invalid values throw KitRangeError or KitTypeError. */
export declare function midiToName(midi: Input<MidiNoteNumber>): string;
/** Accept a MIDI number or scientific pitch such as E♭3. Throws KitRangeError or KitTypeError for invalid pitches. */
export declare function nameToMidi(name: string | number): number;
/** Copy notes, shift pitches by whole semitones and clamp them to 0..127. Returns a fresh array of shallow copies. */
export declare function transposeNotes<T extends MidiNote>(notes: readonly T[], semitones: number): Transposed<T>[];
/** Copy notes and snap starts to the nearest multiple of grid. The grid must be positive and finite. Returns a fresh array of shallow copies. */
export declare function quantizeNotes<T extends MidiNote>(notes: readonly T[], grid?: Input<Step>): Quantized<T>[];
