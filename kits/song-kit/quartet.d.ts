import type { Command, Goal } from '../command-kit/index.js';

/** Track source identifiers understood by the song editor (frozen). */
export declare const SOUND_KINDS: readonly ['MODEL', 'QUARTET', 'CUBE', 'SAMPLE', 'AUDIO', 'STUDIO', 'VOICE'];
/** Union of valid track sound kinds. */
export type SoundKind = (typeof SOUND_KINDS)[number];
/** Sources that can occupy a Quartet corner. Quartets cannot nest (frozen). */
export declare const QUARTET_SLOT_KINDS: readonly ['MODEL', 'CUBE', 'SAMPLE', 'STUDIO', 'VOICE'];
/** Union of valid Quartet slot kinds. */
export type QuartetSlotKind = (typeof QUARTET_SLOT_KINDS)[number];

/** One corner. Gain is linear, transpose is in semitones and pan runs from −1 to 1. */
export interface QuartetSlot {
  kind: QuartetSlotKind;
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

/** Evaluated per-slot mix contribution. */
export interface QuartetMixEntry {
  readonly index: number;
  readonly kind: QuartetSlotKind;
  readonly ref: string;
  readonly weight: number;
  readonly effectiveGain: number;
  readonly pan: number;
  readonly transpose: number;
  readonly mute: boolean;
}

/** Command-graph part state for a Quartet. */
export interface QuartetPartState {
  name: string;
  slots: QuartetSlot[];
  blendX: number;
  blendY: number;
  macros: number[];
}

/** Command-graph part returned by createQuartetPart. */
export interface QuartetPart {
  name: string;
  state: QuartetPartState;
  commands: Record<string, Command<QuartetPartState>>;
}

/** Create an independent mix (returns a fresh copy). Invalid inputs throw KitTypeError or KitRangeError. */
export declare function createQuartet(spec?: QuartetInput): QuartetSpec;
/** Return bilinear weights in top-left, top-right, bottom-left, bottom-right order. Coordinates clamp to 0..1. */
export declare function blendWeights(x: number, y: number): [number, number, number, number];
/** Multiply each corner weight by its gain (returns a fresh array). Muted corners contribute zero without rescaling. */
export declare function evaluateQuartetMix(quartet: QuartetSpec): QuartetMixEntry[];
/** What people come to a Quartet to do, for `matchGoals` and `goalPaths`. */
export declare const QUARTET_GOALS: readonly Goal[];
/** Create undoable slot commands. Blend and macro values use five integer positions from 0 to 4. */
export declare function createQuartetPart(initial?: QuartetInput): QuartetPart;
