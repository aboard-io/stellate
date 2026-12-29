export declare const LFO_SHAPES: readonly string[];
export declare const MOD_SOURCES: readonly string[];

export interface LanePoint {
  bar: number;
  val: number;
  to?: 'LINEAR' | 'HOLD';
}

export declare function evaluateLfo(
  lfo: { shape?: number; uni?: boolean | number; steps?: number[] },
  cycles: number
): number;

export declare function evaluateLane(points: LanePoint[], bar: number): number;

export declare function createModPart(opts?: {
  name?: string;
  sources?: string[];
  targets?: string[];
  maxRoutes?: number;
}): { name: string; state: any; commands: Record<string, any> };
