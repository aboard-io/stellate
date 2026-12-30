import type { Hz, Input, Metres, Scalar } from '../shared/units.js';

/** Acoustic room wall finish key. */
export type RoomMaterialName = 'CURTAIN' | 'WOOD' | 'PLASTER' | 'STONE' | 'FELT' | 'GLASS';

/** An acoustic finish and its visual appearance. */
export interface RoomMaterialSpec {
  readonly back: number;
  readonly dull: number;
  readonly colour: readonly [number, number, number];
  readonly texture: number;
  readonly absorption: number;
}

/** Input room dimensions and finish for estimateRt60. */
export interface RoomDimensionsInput {
  readonly width?: number;
  readonly depth?: number;
  readonly height?: number;
  readonly material?: string;
}

/** Input hall geometry and microphone placement for seatAcoustics. */
export interface HallAcousticsInput extends RoomDimensionsInput {
  readonly micPair?: readonly [number, number, number];
  readonly mic?: readonly [number, number, number];
  readonly volume?: number;
  readonly rt60?: number;
  readonly seconds?: number;
  readonly near?: number;
}

/** Acoustic measurement for one seat relative to the stereo mic pair. */
export interface SeatAcousticsResult {
  readonly r: number;
  readonly db: number;
  readonly wet: number;
  readonly pan: number;
}

/** Band arrays start with gain in dB and frequency in Hz. The cut frequency is in Hz. */
export interface MicEq {
  low?: number[];
  mid?: number[];
  high?: number[];
  cut?: number;
}

/** Optional low, mid and high equalizer bands and cut setting for a microphone. */
export interface MicEqInput {
  readonly low?: readonly number[];
  readonly mid?: readonly number[];
  readonly high?: readonly number[];
  readonly cut?: number;
}

/** Microphone profile input accepted by applyMicEq. */
export interface MicProfileInput {
  readonly lean?: number;
  readonly eq?: MicEqInput;
}

/** Available wall treatments, keyed by uppercase name (deeply frozen). */
export declare const ROOM_MATERIALS: Readonly<Record<RoomMaterialName, RoomMaterialSpec>>;
/** Supported template dimensions in metres (frozen). */
export declare const ROOM_LIMITS: Readonly<{
  minWidth: 2;
  maxWidth: 40;
  minDepth: 2;
  maxDepth: 40;
  minHeight: 2;
  maxHeight: 15;
}>;
/** Estimate decay time in seconds using the Sabine equation for a rectangular room. */
export declare function estimateRt60(room: RoomDimensionsInput): number;
/** Apply Barron’s model (returns a fresh result). Distance r is in metres, db and wet are decibels, pan spans −100 to 100. */
export declare function seatAcoustics(
  hall: HallAcousticsInput,
  seat: readonly [number, number] | readonly [number, number, number]
): SeatAcousticsResult;
/** Estimate low-frequency boost in decibels at freqHz. Use lean 0 for omni, 0.5 for cardioid or 1 for ribbon. */
export declare function micProximity(
  lean: Scalar, metres: Input<Metres>, freqHz?: Input<Hz>
): number;
/** Merge microphone and channel EQ into a fresh object, limiting each band to ±12 dB. */
export declare function applyMicEq(baseEq: MicEqInput | undefined, mic: MicProfileInput, metres?: Input<Metres>): MicEq;
