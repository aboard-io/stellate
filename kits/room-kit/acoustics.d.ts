/** An acoustic finish and its visual appearance. */
export interface RoomMaterialSpec {
  readonly back: number;
  readonly dull: number;
  readonly colour: readonly [number, number, number];
  readonly texture: number;
  readonly absorption: number;
}

/** Available wall treatments, keyed by uppercase name. */
export declare const ROOM_MATERIALS: Readonly<Record<'CURTAIN' | 'WOOD' | 'PLASTER' | 'STONE' | 'FELT' | 'GLASS', RoomMaterialSpec>>;
/** Supported template dimensions in metres. */
export declare const ROOM_LIMITS: Readonly<{
  minWidth: number; maxWidth: number;
  minDepth: number; maxDepth: number;
  minHeight: number; maxHeight: number;
}>;
/** Estimate decay time in seconds using the Sabine equation for a rectangular room. */
export declare function estimateRt60(room: { width?: number; depth?: number; height?: number; material?: string }): number;
/** Apply Barron’s model. Distance r is in metres, db and wet are decibels, pan spans −100 to 100. An explicit mic overrides micPair. */
export declare function seatAcoustics(
  hall: { material?: string; micPair?: [number, number, number]; mic?: [number, number, number]; volume?: number; width?: number; depth?: number; height?: number; rt60?: number; seconds?: number; near?: number },
  seat: [number, number] | [number, number, number]
): { r: number; db: number; wet: number; pan: number };
/** Estimate low-frequency boost in decibels at freqHz. Use lean 0 for omni, 0.5 for cardioid or 1 for ribbon. */
export declare function micProximity(lean: number, metres: number, freqHz?: number): number;
/** Band arrays start with gain in dB and frequency in Hz. The cut frequency is in Hz. */
export interface MicEq {
  low?: number[];
  mid?: number[];
  high?: number[];
  cut?: number;
  [key: string]: unknown;
}
/** Merge microphone and channel EQ into a new object, limiting each band to ±12 dB. */
export declare function applyMicEq(baseEq: MicEq | undefined, mic: { lean?: number; eq?: MicEq }, metres?: number): MicEq;
