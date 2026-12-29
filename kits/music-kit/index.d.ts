export * from '../../ui/lib/music/index.js';

/** A note with start s and length l in pattern steps, MIDI pitch n and optional velocity v. */
export interface MidiNote {
  s: number;
  n: number;
  l: number;
  v?: number;
  [k: string]: unknown;
}

/** Round a finite MIDI value in 0..127 and write it with sharps. Middle C is C4. */
export declare function midiToName(midi: number): string;
/** Accept a MIDI number or scientific pitch such as E♭3. Throws RangeError for invalid pitches. */
export declare function nameToMidi(name: string | number): number;
/** Copy notes, shift pitches by whole semitones and clamp them to 0..127. */
export declare function transposeNotes<T extends MidiNote>(notes: readonly T[], semitones: number): T[];
/** Copy notes and snap starts to the nearest multiple of grid. The grid must be positive and finite. */
export declare function quantizeNotes<T extends MidiNote>(notes: readonly T[], grid?: number): T[];
