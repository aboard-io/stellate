import type { Command, Json } from '../command-kit/index.js';

export { FxMeasure, FxPictures } from '../../ui/lib/audio-visuals/index.js';

/** A processor and its front-panel controls in display order. */
export interface EffectLabSummary {
  id: string;
  name: string;
  front: string[];
  about: string;
}

/** A numeric control. A fractional step allows non-integer values. */
export interface EffectLabParamSpec {
  label?: string;
  tip?: string;
  min?: number;
  max?: number;
  step?: number;
  def?: number;
  unit?: string;
}

/** A nonempty list of choices. The first is the default unless def is set. */
export interface EffectLabChoiceSpec {
  label?: string;
  tip?: string;
  values: Array<string | number>;
  def?: string | number;
}

/** Engine limits for a DSP-88 effect. */
export declare const EFFECT_LIMITS: Readonly<{
  maxKnobs: number;
  maxDelayLines: number;
  maxDelaySec: number;
  supportsDrawingTables: boolean;
}>;
/** Signal flow through an Effect Lab, in processing order. */
export declare const SOUND_PATH_STAGES: readonly string[];
/** The bundled effects and their main controls. */
export declare const EFFECT_LABS: readonly EffectLabSummary[];
/** Load front-panel layouts, or an empty object if the optional asset is missing. */
export declare function loadEffectLabFaces(): Promise<Record<string, never> | Array<{ name: string; line: string; front: unknown[] }>>;
/** Build undoable controls. Invalid defaults, ranges or duplicate names throw before the part is created. */
export declare function defineEffectLab(spec: {
  id: string;
  title?: string;
  params?: Record<string, EffectLabParamSpec>;
  choices?: Record<string, EffectLabChoiceSpec>;
  acts?: Record<string, Command>;
  initial?: Record<string, Json>;
}): {
  id: string;
  title: string;
  params: Record<string, EffectLabParamSpec>;
  choices: Record<string, EffectLabChoiceSpec>;
  initialState: Record<string, Json>;
  toCommandPart(): { name: string; state: Record<string, Json>; commands: Record<string, Command> };
};
