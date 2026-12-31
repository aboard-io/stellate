export type ChipVoice = 'OFF' | 'PULSE' | 'TRI' | 'WAVE' | 'NOISE' | 'BUZZ';
export type ChipMacroKey = 'arp' | 'pitch' | 'vol' | 'duty' | 'noise' | 'cube' | 'cubeY' | 'cubeZ';

export interface ChipMacro {
  v: number[];
  loop: number;
  rel: number;
  mode: number;
}

export interface ChipPatch {
  rate: number;
  sync: number;
  voice: number[];
  clock: number;
  mix: number;
  buzz: number;
  ratio: number;
  sq: number;
  semi: number;
  wram: number[][];
  arp: ChipMacro;
  pitch: ChipMacro;
  vol: ChipMacro;
  duty: ChipMacro;
  noise: ChipMacro;
  cube: ChipMacro;
  cubeY: ChipMacro;
  cubeZ: ChipMacro;
}

export interface ChipStart {
  readonly name: string;
  readonly tip: string;
  readonly chip: {
    readonly voice?: readonly number[];
    readonly buzz?: number;
    readonly sq?: number;
    readonly ratio?: number;
    readonly wram?: readonly (readonly number[])[];
  } & { readonly [K in ChipMacroKey]?: ChipMacro };
}

export declare const CHIP_VOICES: readonly ['OFF', 'PULSE', 'TRI', 'WAVE', 'NOISE', 'BUZZ'];
export declare const CHIP_MACROS: readonly ['arp', 'pitch', 'vol', 'duty', 'noise', 'cube', 'cubeY', 'cubeZ'];
export declare const DEFAULT_WRAM: readonly number[];
export declare const CHIP_STARTS: readonly ChipStart[];

export declare function createMacro(values?: readonly number[], loop?: number, rel?: number, mode?: number): ChipMacro;
export declare function createChip(): ChipPatch;
export declare function applyChipStart(name: string): ChipPatch | null;
