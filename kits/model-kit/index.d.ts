export interface ModelPartSpec {
  id: string;
  kind: string;
  set: Record<string, any>;
  fit: string[];
}

export interface ModelMoveSpec {
  part: string;
  param: string;
  lo: number;
  hi: number;
  curve: 'linear' | 'exp';
}

export interface ModelControlSpec {
  name: string;
  tip: string;
  value: number;
  moves: ModelMoveSpec[];
}

export interface ModelSpec {
  instrument: string;
  parts: ModelPartSpec[];
  joins: Array<Record<string, any>>;
  radiate: Array<{ from: string; to: string }>;
  controls: ModelControlSpec[];
  play: { exciters: string[]; dampers: string[]; soft: number; loud: number; release: number };
  gain: number;
  range: [number, number];
}

export declare const BUILT_LIMITS: Readonly<{
  maxParts: number;
  maxControls: number;
  maxControlName: number;
  maxTipLen: number;
}>;
export declare const RESONATORS: readonly string[];
export declare const EXCITERS: readonly string[];
export declare const RADIATORS: readonly string[];
export declare function createModelSpec(name?: string): ModelSpec;
export declare function addPart(spec: ModelSpec, id: string, kind: string, set?: Record<string, any>, fit?: string[]): ModelSpec;
export declare function addJoin(spec: ModelSpec, join: Record<string, any>): ModelSpec;
export declare function addControl(spec: ModelSpec, name: string, tip: string, value?: number, moves?: Partial<ModelMoveSpec>[]): ModelSpec;
export declare function setPlay(spec: ModelSpec, opts?: Partial<ModelSpec['play']>): ModelSpec;
export declare function validateModelSpec(spec: ModelSpec): { ok: boolean; errors: string[] };
export declare function modelSpecToSpl(spec: ModelSpec): string;
export declare function loadModelRegistry(): Promise<{ registry: Record<string, any>; instruments: string[]; parts: string[] }>;
