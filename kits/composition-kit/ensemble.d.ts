/** Absolute fractional sixteenth-note steps. Supply a single melodic line, ordered by onset. */
export interface LineNote {s:number; n:number; l:number; v:number}
/** Shared transposition, delay, and velocity adjustments for an ensemble seat. */
interface Seat {
  /** Octave displacement, integer -8..8. Output pitches must remain in MIDI range. */
  octaves?:number;
  /** Delay in sixteenths, default 0. */
  delay?:number;
  /** Added MIDI velocity, integer -126..126. Clamped to 1..127 after addition. */
  gain?:number;
}
/** Companion role definition for ensemble() (shadow, answer, or anchor). */
export type Role = Seat & (
  | {role:'shadow'; /** Minimum written length, in steps. Defaults to 0. */ minLength?:number}
  | {role:'answer'; /** Echo the last 1..8 tones in gaps. Default 2. */ count?:number}
  | {role:'anchor'; /** Resting MIDI keys. Matches across octaves. */ keys:readonly number[]}
);
/** Each part is a fresh array of plain notes in seat order. No pitch interpolation.
 * Steps must be positive and at most 65536. Overlapping notes are allowed.
 * An answer needs a rest long enough to repeat the entire ending at its original pace. */
export function ensemble(line:readonly LineNote[],steps:number,roles:readonly Role[]):LineNote[][];
