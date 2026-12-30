import type { Command, Json } from '../command-kit/index.js';

export { FxMeasure, FxPictures } from '../../ui/lib/audio-visuals/index.js';

/** A processor and its front-panel controls in display order. */
export interface EffectLabSummary {
  readonly id: string;
  readonly name: string;
  readonly front: readonly string[];
  readonly about: string;
}

/** A numeric control. A fractional step allows non-integer values. */
export interface EffectLabParamSpec {
  readonly label?: string;
  readonly tip?: string;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly def?: number;
  readonly unit?: string;
}

/** A nonempty list of choices. The first is the default unless def is set. */
export interface EffectLabChoiceSpec {
  readonly label?: string;
  readonly tip?: string;
  readonly values: readonly (string | number)[];
  readonly def?: string | number;
}

/** One front-panel face entry from kits/effect-kit/faces.json. */
export interface EffectLabFace {
  readonly name: string;
  readonly line: string;
  readonly front: readonly unknown[];
}

/** Parameter and choice state map managed by an EffectLab part. */
export type EffectLabState = Record<string, Json>;

/** Input specification passed to defineEffectLab. */
export interface EffectLabSpec {
  readonly id: string;
  readonly title?: string;
  readonly params?: Readonly<Record<string, EffectLabParamSpec>>;
  readonly choices?: Readonly<Record<string, EffectLabChoiceSpec>>;
  readonly acts?: Readonly<Record<string, Command<EffectLabState>>>;
  readonly initial?: Readonly<Record<string, Json>>;
}

/** Immutable definition returned by defineEffectLab. */
export interface EffectLabDefinition {
  readonly id: string;
  readonly title: string;
  readonly params: Readonly<Record<string, EffectLabParamSpec>>;
  readonly choices: Readonly<Record<string, EffectLabChoiceSpec>>;
  readonly initialState: Readonly<Record<string, Json>>;
  toCommandPart(): { name: string; state: EffectLabState; commands: Record<string, Command<EffectLabState>> };
}

/** Engine limits for a DSP-88 effect (frozen). */
export declare const EFFECT_LIMITS: Readonly<{
  maxKnobs: 16;
  maxDelayLines: 8;
  maxDelaySec: 25.6;
  supportsDrawingTables: true;
}>;
/** Signal flow through an Effect Lab, in processing order (frozen). */
export declare const SOUND_PATH_STAGES: readonly string[];
/** The bundled effects and their main controls (deeply frozen). */
export declare const EFFECT_LABS: readonly EffectLabSummary[];
/** Load front-panel layouts, or an empty object if the optional asset is missing. */
export declare function loadEffectLabFaces(): Promise<Record<string, never> | readonly EffectLabFace[]>;
/** Build undoable controls (returns frozen metadata). Invalid defaults, ranges or duplicate names throw before the part is created. */
export declare function defineEffectLab(spec: EffectLabSpec): EffectLabDefinition;
