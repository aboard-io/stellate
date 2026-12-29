import type { Command } from '../command-kit/index.js';

/** Track source identifiers understood by the song editor. */
export declare const SOUND_KINDS: readonly ['MODEL', 'QUARTET', 'CUBE', 'SAMPLE', 'AUDIO', 'STUDIO', 'VOICE'];
/** Sources that can occupy a Quartet corner. Quartets cannot nest. */
export declare const QUARTET_SLOT_KINDS: readonly ['MODEL', 'CUBE', 'SAMPLE', 'STUDIO', 'VOICE'];

/** One corner. Gain is linear, transpose is in semitones and pan runs from −1 to 1. */
export interface QuartetSlot {
  kind: (typeof QUARTET_SLOT_KINDS)[number];
  ref: string;
  gain: number;
  transpose: number;
  pan: number;
  mute: boolean;
}

/** A complete four-corner mix with coupling routes and up to four macros. */
export interface QuartetSpec {
  name: string;
  slots: QuartetSlot[];
  blend: { x: number; y: number };
  coupling: Array<{ from: number; to: number; amount: number }>;
  macros: Array<{ name: string; value: number }>;
}

/** Supply all four slots or omit them to use the built-in instruments. */
export type QuartetInput = Partial<Omit<QuartetSpec, 'slots' | 'blend'>> & {
  slots?: readonly (Partial<QuartetSlot> & Pick<QuartetSlot, 'kind'>)[];
  blend?: Partial<QuartetSpec['blend']>;
};

/** Create an independent mix. Non-finite values or a nonempty list other than four slots throw RangeError. */
export declare function createQuartet(spec?: QuartetInput): QuartetSpec;
/** Return bilinear weights in top-left, top-right, bottom-left, bottom-right order. Coordinates clamp to 0..1. */
export declare function blendWeights(x: number, y: number): [number, number, number, number];
/** Multiply each corner weight by its gain. Muted corners contribute zero without rescaling the others. */
export declare function evaluateQuartetMix(quartet: QuartetSpec): Array<{
  index: number;
  kind: QuartetSlot['kind'];
  ref: string;
  weight: number;
  effectiveGain: number;
  pan: number;
  transpose: number;
  mute: boolean;
}>;
/** Create undoable slot commands. Blend and macro values use five integer positions from 0 to 4. */
export declare function createQuartetPart(initial?: QuartetInput): {
  name: string;
  state: { name: string; slots: QuartetSlot[]; blendX: number; blendY: number; macros: number[] };
  commands: Record<string, Command>;
};
