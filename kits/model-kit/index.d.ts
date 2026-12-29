/** One engine component with parameters and the names a fitter may adjust. */
export interface ModelPartSpec {
  id: string;
  kind: string;
  set: Record<string, unknown>;
  fit: string[];
}

/** A binding from a control to one part parameter. Exponential bounds must be positive. */
export interface ModelMoveSpec {
  part: string;
  param: string;
  lo: number;
  hi: number;
  curve: 'linear' | 'exp';
}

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
  joins: Array<Record<string, unknown>>;
  radiate: Array<{ from: string; to: string }>;
  controls: ModelControlSpec[];
  play: { exciters: string[]; dampers: string[]; soft: number; loud: number; release: number;
    /** Optional player. Moves the named control at 100 Hz without adding audio. */
    gesture?: { role: 'bow' | 'brass' | 'wind'; control: string };
  };
  gain: number;
  range: [number, number];
}

/** Size limits for parts, controls and labels. */
export declare const BUILT_LIMITS: Readonly<{
  maxParts: number;
  maxControls: number;
  maxControlName: number;
  maxTipLen: number;
}>;
/** Parts that store energy and resonate. */
export declare const RESONATORS: readonly string[];
/** Parts that drive resonators. */
export declare const EXCITERS: readonly string[];
/** Parts that send vibrations to the output. */
export declare const RADIATORS: readonly string[];
/** Start a mutable graph with empty parts and a MIDI range of 36..96. */
export declare function createModelSpec(name?: string): ModelSpec;
/** Append one uniquely named component and return the same graph. */
export declare function addPart(spec: ModelSpec, id: string, kind: string, set?: Record<string, unknown>, fit?: string[]): ModelSpec;
/** Connect parts or ports. See the instrument SPL library for coupling forms. */
export declare function addJoin(spec: ModelSpec, join: Record<string, unknown>): ModelSpec;
/** Bind a named macro to parameters. Moves default to a linear curve. */
export declare function addControl(spec: ModelSpec, name: string, tip: string, value?: number, moves?: Array<Omit<ModelMoveSpec, 'curve'> & { curve?: ModelMoveSpec['curve'] }>): ModelSpec;
/** Update playback settings in place, keeping fields omitted by the caller. */
export declare function setPlay(spec: ModelSpec, opts?: Partial<ModelSpec['play']>): ModelSpec;
/** Check engine limits, part references and control curves. Read errors when ok is false. */
export declare function validateModelSpec(spec: unknown): { ok: boolean; errors: string[] };
/** Serialize a previously validated graph to an SPL instrument script. */
export declare function modelSpecToSpl(spec: ModelSpec): string;

/** A physical model calibrated to a ROM sample. Each vector follows the order of `params`. */
export interface FittedModel {
  id: number;
  prog: number;
  name: string;
  family: string;
  sample: string;
  params: string[];
  baseVec: number[];
  bestVec: number[];
  baseScore: number;
  bestScore: number;
  delta: number;
  rmsDb: number;
  nans: number;
  [key: string]: unknown;
}

/** One calibration run. Scores include the whole catalogue even for a partial refit. */
export interface ModelFitRun {
  timestamp: string;
  modelCount: number;
  refitCount?: number;
  scope?: 'percussion' | 'all';
  backend?: string;
  avgScore: number;
  totalNans: number;
  byFamily: Record<string, number>;
}

/** Read the bundled fits or an empty catalogue if absent. Only Node lists local directories. */
export declare function loadModelRegistry(): Promise<{
  registry: { models: FittedModel[]; runs: ModelFitRun[]; latest: ModelFitRun | null };
  instruments: string[];
  parts: string[];
}>;
