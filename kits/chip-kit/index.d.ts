/** The voices of a sound chip. */
export type ChipVoice = 'OFF' | 'PULSE' | 'TRI' | 'WAVE' | 'NOISE' | 'BUZZ';
/** What a macro can move. */
export type ChipMacroKey = 'arp' | 'pitch' | 'vol' | 'duty' | 'noise' | 'cube' | 'cubeY' | 'cubeZ';

/** Steps played one after another while a note sounds: the values, where they loop, and where a release goes. */
export interface ChipMacro {
  v: number[];
  loop: number;
  rel: number;
  mode: number;
}

/** The chip part of a patch. */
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

/** A named place to begin. */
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

/** The names of the voices, in the engine's order. */
export declare const CHIP_VOICES: readonly ['OFF', 'PULSE', 'TRI', 'WAVE', 'NOISE', 'BUZZ'];
/** The names of the macros. */
export declare const CHIP_MACROS: readonly ['arp', 'pitch', 'vol', 'duty', 'noise', 'cube', 'cubeY', 'cubeZ'];
/** A sine in 32 steps of four bits. */
export declare const DEFAULT_WRAM: readonly number[];
/** The places to begin that come with the kit. */
export declare const CHIP_STARTS: readonly ChipStart[];

/** Make a macro of up to 64 steps. */
export declare function createMacro(values?: readonly number[], loop?: number, rel?: number, mode?: number): ChipMacro;
/** Make a chip part with every voice off. */
export declare function createChip(): ChipPatch;
/** A chip part made from a named start, or null if there is none. */
export declare function applyChipStart(name: string): ChipPatch | null;
