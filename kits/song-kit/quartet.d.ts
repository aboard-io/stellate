export declare const SOUND_KINDS: readonly ['MODEL', 'QUARTET', 'CUBE', 'SAMPLE', 'AUDIO', 'STUDIO', 'VOICE'];
export declare const QUARTET_SLOT_KINDS: readonly ['MODEL', 'CUBE', 'SAMPLE', 'STUDIO', 'VOICE'];

export interface QuartetSlot {
  kind: (typeof QUARTET_SLOT_KINDS)[number];
  ref: string;
  gain: number;
  transpose: number;
  pan: number;
  mute: boolean;
}

export interface QuartetSpec {
  name: string;
  slots: QuartetSlot[];
  blend: { x: number; y: number };
  coupling: Array<{ from: number; to: number; amount: number }>;
  macros: Array<{ name: string; value: number }>;
}

export declare function createQuartet(spec?: Partial<QuartetSpec>): QuartetSpec;
export declare function blendWeights(x: number, y: number): [number, number, number, number];
export declare function evaluateQuartetMix(quartet: QuartetSpec): Array<{
  index: number;
  kind: string;
  ref: string;
  weight: number;
  effectiveGain: number;
  pan: number;
  transpose: number;
  mute: boolean;
}>;
export declare function createQuartetPart(initial?: Partial<QuartetSpec>): {
  name: string;
  state: any;
  commands: Record<string, any>;
};
