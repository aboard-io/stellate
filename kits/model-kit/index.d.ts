/** Scalar or numeric array parameter value on a physical model part. */
export type ModelParamValue = number | string | boolean | readonly number[];

/** One engine component with parameters and the names a fitter may adjust. */
export interface ModelPartSpec {
  id: string;
  kind: string;
  set: Record<string, ModelParamValue>;
  fit: string[];
}

/** Discriminated coupling join forms supported by ui/spl/libraries/instrument.spl. */
export type ModelJoinSpec =
  | { readonly excite: string; readonly on: string }
  | { readonly bridge: string; readonly strings: readonly string[] }
  | { readonly tie: readonly [string, string]; readonly area?: number }
  | { readonly excite: string; readonly between: readonly [string, string] }
  | { readonly excite: string; readonly junction: readonly string[]; readonly common: 'flow' }
  | { readonly excite: string; readonly junction: readonly string[]; readonly common: 'effort'; readonly areas: readonly number[] };

/** A binding from a control to one part parameter. Exponential bounds must be positive. */
export interface ModelMoveSpec {
  part: string;
  param: string;
  lo: number;
  hi: number;
  curve: 'linear' | 'exp';
}

/** Input binding passed to addControl (curve defaults to 'linear'). */
export type ModelMoveInput = Omit<ModelMoveSpec, 'curve'> & { readonly curve?: ModelMoveSpec['curve'] };

/** A named macro, its initial 0..1 value and its parameter bindings. */
export interface ModelControlSpec {
  name: string;
  tip: string;
  value: number;
  moves: ModelMoveSpec[];
}

/** Serializable instrument graph. The key range uses MIDI note numbers. Release is in seconds. */
export interface ModelSpec {
  instrument: string;
  parts: ModelPartSpec[];
  joins: ModelJoinSpec[];
  radiate: Array<{ from: string; to: string }>;
  controls: ModelControlSpec[];
  play: { exciters: string[]; dampers: string[]; soft: number; loud: number; release: number;
    /** Optional player. Moves the named control at 100 Hz without adding audio. */
  };
  gain: number;
  range: [number, number];
}

/** Validation outcome from validateModelSpec. */
export interface ModelValidationResult {
  readonly ok: boolean;
  readonly errors: string[];
}

/** Size limits for parts, controls and labels (frozen). */
export declare const BUILT_LIMITS: Readonly<{
  maxParts: 32;
  maxControls: 7;
  maxControlName: 8;
  maxTipLen: 79;
}>;
/** Parts that store energy and resonate (frozen). */
export declare const RESONATORS: readonly string[];
/** Parts that drive resonators (frozen). */
export declare const EXCITERS: readonly string[];
/** Parts that send vibrations to the output (frozen). */
export declare const RADIATORS: readonly string[];
/** Start a mutable graph with empty parts and a MIDI range of 36..96 (returns a fresh copy). */
export declare function createModelSpec(name?: string): ModelSpec;
/** Append one uniquely named component and return the same graph. */
export declare function addPart(
  spec: ModelSpec,
  id: string,
  kind: string,
  set?: Readonly<Record<string, ModelParamValue>>,
  fit?: readonly string[]
): ModelSpec;
/** Connect parts or ports. See the instrument SPL library for coupling forms. */
export declare function addJoin(spec: ModelSpec, join: ModelJoinSpec): ModelSpec;
/** Bind a named macro to parameters. Moves default to a linear curve. */
export declare function addControl(
  spec: ModelSpec,
  name: string,
  tip: string,
  value?: number,
  moves?: readonly ModelMoveInput[]
): ModelSpec;
/** Update playback settings in place, keeping fields omitted by the caller. */
export declare function setPlay(spec: ModelSpec, opts?: Partial<ModelSpec['play']>): ModelSpec;
/** Check engine limits, part references and control curves. Read errors when ok is false. */
export declare function validateModelSpec(spec: unknown): ModelValidationResult;
/** Serialize a previously validated graph to an SPL instrument script. */
export declare function modelSpecToSpl(spec: ModelSpec): string;

/** A physical model calibrated to a ROM sample. Each vector follows the order of `params`. */
export interface FittedModel {
  readonly id: number;
  readonly prog: number;
  readonly name: string;
  readonly family: string;
  readonly sample: string;
  readonly params: readonly string[];
  readonly baseVec: readonly number[];
  readonly bestVec: readonly number[];
  readonly baseScore: number;
  readonly bestScore: number;
  readonly delta: number;
  readonly rmsDb: number;
  readonly nans: number;
}

/** One calibration run. Scores include the whole catalogue even for a partial refit. */
export interface ModelFitRun {
  readonly timestamp: string;
  readonly modelCount: number;
  readonly refitCount?: number;
  readonly scope?: 'percussion' | 'all';
  readonly backend?: string;
  readonly avgScore: number;
  readonly totalNans: number;
  readonly byFamily: Readonly<Record<string, number>>;
}

/** Bundled calibration registry payload. */
export interface ModelRegistryData {
  readonly models: readonly FittedModel[];
  readonly runs: readonly ModelFitRun[];
  readonly latest: ModelFitRun | null;
}

/** Loaded model registry plus available instrument and part directory names. */
export interface LoadedModelRegistry {
  readonly registry: ModelRegistryData;
  readonly instruments: string[];
  readonly parts: string[];
}

/** Read the bundled fits or an empty catalogue if absent. Only Node lists local directories. */
export declare function loadModelRegistry(): Promise<LoadedModelRegistry>;
