export interface RoomMaterialSpec {
  readonly back: number;
  readonly dull: number;
  readonly colour: readonly [number, number, number];
  readonly texture: number;
  readonly absorption: number;
}

export declare const ROOM_MATERIALS: Readonly<Record<'CURTAIN' | 'WOOD' | 'PLASTER' | 'STONE' | 'FELT' | 'GLASS', RoomMaterialSpec>>;
export declare const ROOM_LIMITS: Readonly<{
  minWidth: number; maxWidth: number;
  minDepth: number; maxDepth: number;
  minHeight: number; maxHeight: number;
}>;
export declare function estimateRt60(room: { width?: number; depth?: number; height?: number; material?: string }): number;
export declare function seatAcoustics(
  hall: { mic?: [number, number, number]; volume?: number; width?: number; depth?: number; height?: number; rt60?: number; seconds?: number; near?: number },
  seat: [number, number] | [number, number, number]
): { r: number; db: number; wet: number; pan: number };
export declare function micProximity(lean: number, metres: number, freqHz?: number): number;
export declare function applyMicEq(baseEq: Record<string, any> | undefined, mic: { lean?: number; eq?: Record<string, any> }, metres?: number): Record<string, any>;
