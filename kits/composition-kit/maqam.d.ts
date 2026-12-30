/** Zero-based degree paths on the tonic and the second resting point. */
export type MaqamPhase = 'open' | 'explore' | 'resolve';

export interface Maqam {
  /** Canonical theory record, e.g. scale/arab/bayati. */
  readonly id: string;
  readonly name: string;
  /** MIDI tonic. Set the song key to tonic % 12. */
  readonly tonic: number;
  /** Space-separated integer semitones from the key for song.scale. */
  readonly scale: string;
  /** A fresh keyed tuning for song.tuning, null for twelve-tone equal temperament. */
  readonly tuning: {name: string; scale: number[]; keyed: 1} | null;
  /** Zero-based resting point away from the tonic. */
  readonly pivot: number;
  /** Zero-based resting degrees in the first octave. */
  readonly rests: readonly number[];
  /** MIDI key for a tuned Stellate track. Degree 0 is the tonic, -1 its lower neighbour. */
  key(degree: number): number;
  /** Fractional MIDI pitch at the shelf's reference intonation before expressive bends. */
  pitch(degree: number): number;
  /**
   * Fresh zero-based degree sequence. Open climbs from the tonic to the pivot.
   * Explore leaves the pivot and returns to it. Resolve descends to the tonic.
   * An optional starting degree joins the route by step. Out-of-range keys throw.
   */
  path(phase: MaqamPhase, from?: number): number[];
}

/** Look up an Arabic maqam by short name or shelf id. Supply an integer MIDI tonic 0..127.
 * Degrees are integers with octave wrapping and results must fit 0..127. Unknown modes
 * and invalid arguments throw typed SDK errors. All returned data belongs to the caller.
 */
export declare function maqam(id: string, tonicMidi: number): Maqam;
