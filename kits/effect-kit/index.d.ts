export { FxMeasure, FxPictures } from '../../ui/lib/audio-visuals/index.d.ts';

export interface EffectLabSummary {
  id: string;
  name: string;
  front: string[];
  about: string;
}

export interface EffectLabParamSpec {
  label?: string;
  tip?: string;
  min?: number;
  max?: number;
  step?: number;
  def?: number;
  unit?: string;
}

export interface EffectLabChoiceSpec {
  label?: string;
  tip?: string;
  values: Array<string | number>;
  def?: string | number;
}

export declare const EFFECT_LIMITS: Readonly<{
  maxKnobs: number;
  maxDelayLines: number;
  maxDelaySec: number;
  supportsDrawingTables: boolean;
}>;
export declare const SOUND_PATH_STAGES: readonly string[];
export declare const EFFECT_LABS: readonly EffectLabSummary[];
export declare function loadEffectLabFaces(): Promise<Record<string, any> | Array<Record<string, any>>>;
export declare function defineEffectLab(spec: {
  id: string;
  title?: string;
  params?: Record<string, EffectLabParamSpec>;
  choices?: Record<string, EffectLabChoiceSpec>;
  acts?: Record<string, any>;
  initial?: Record<string, any>;
}): {
  id: string;
  title: string;
  params: Record<string, EffectLabParamSpec>;
  choices: Record<string, EffectLabChoiceSpec>;
  initialState: Record<string, any>;
  toCommandPart(): { name: string; state: Record<string, any>; commands: Record<string, any> };
};
