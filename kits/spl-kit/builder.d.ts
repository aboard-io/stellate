import type { Json } from '../command-kit/index.js';

/** Effect Lab identifiers available across EffectKit and SPL apps. */
export type EffectLabId =
  | 'VERBLAB'
  | 'DELAYLAB'
  | 'FREQLAB'
  | 'FILTERLAB'
  | 'FUZZLAB'
  | 'LIMITLAB'
  | 'MODLAB'
  | 'PITCHLAB'
  | 'BEATLAB'
  | 'LOOPLAB';

/** Visual palette categories shown in the SPL App Builder. */
export type ComponentCategory = 'controls' | 'instruments' | 'effects' | 'visuals' | 'layout';

/** Descriptor for one draggable component in the SPL App Builder palette. */
export interface SdkComponentDescriptor {
  readonly id: string;
  readonly label: string;
  readonly category: ComponentCategory;
  readonly kit: string;
  readonly splFn: string;
  readonly summary: string;
  readonly icon: string;
  readonly accent: string;
  readonly defaultNode: AppLayoutNode;
}

/** One SDK kit summary read from `kits/manifest.json`. */
export interface SdkKitSummary {
  readonly id: string;
  readonly name: string;
  readonly layer: number;
  readonly about: string;
  readonly env: readonly string[];
  readonly uses: readonly string[];
  readonly entry: string;
  readonly skill: string;
}

/** Full palette payload loaded by `loadSdkPalette()`. */
export interface SdkPalette {
  readonly kits: readonly SdkKitSummary[];
  readonly components: readonly SdkComponentDescriptor[];
  readonly labs: readonly EffectLabId[];
  readonly templates: readonly AppTemplateDescriptor[];
}

/** Metadata block for an SPL-authored Stellate app. */
export interface AppBlueprintMeta {
  readonly id: string;
  /** An empty title uses a localized caption at display time and the app ID in the manifest. */
  readonly title: string;
  readonly about: string;
  readonly shell: 'instrument' | 'daw' | 'minimal';
  readonly color: string;
  readonly kits: readonly string[];
}

/** A blend of two factory voices played through a resonator. */
export interface AppVoiceFactory {
  readonly kind: 'factory';
  readonly id: string;
  readonly name: string;
  readonly voiceA: string;
  readonly voiceB: string;
  readonly blend: number;
  readonly resonator: string;
}

/** A physical model assembled from an exciter, a body and a radiator. */
export interface AppVoiceModel {
  readonly kind: 'model';
  readonly id: string;
  readonly name: string;
  readonly exciter: string;
  readonly body: string;
  readonly radiator: string;
  readonly touch: number;
  readonly ring: number;
}

/** A modular voice defined by its modules and the cables between them. */
export interface AppVoiceRack {
  readonly kind: 'rack';
  readonly id: string;
  readonly name: string;
  readonly modules: readonly string[];
  readonly cables: readonly string[];
}

/** A synth preset with filter and drive settings. */
export interface AppVoiceSynth {
  readonly kind: 'synth';
  readonly id: string;
  readonly name: string;
  readonly preset: string;
  readonly cutoff: number;
  readonly res: number;
  readonly drive: number;
}

/** A voice in an app blueprint. Use `kind` to select its settings. */
export type AppVoice = AppVoiceFactory | AppVoiceModel | AppVoiceRack | AppVoiceSynth;

/** Effect Lab insert inside an app blueprint. */
export interface AppFxNode {
  readonly kind: 'lab';
  readonly id: string;
  readonly lab: EffectLabId | string;
  readonly mix: number;
  readonly params: Readonly<Record<string, number>>;
}

/** Action payload triggered by buttons, rules, or keys. */
export interface AppAction {
  readonly do: string;
  readonly bpm?: number;
  readonly voiceId?: string;
  readonly midi?: number;
  readonly vel?: number;
  readonly notes?: readonly number[];
  readonly key?: string;
  readonly value?: Json;
  readonly cmd?: string;
  readonly args?: Readonly<Record<string, Json>>;
  readonly format?: string;
  readonly room?: string;
}

/** Reactive rule connecting state changes, beats, keys, or impacts to actions. */
export interface AppRule {
  readonly on: 'change' | 'beat' | 'key' | 'impact';
  readonly key?: string;
  readonly every?: number;
  readonly source?: string;
  readonly action: AppAction;
}

/** Hardware/keyboard binding entry. */
export interface AppKeyBinding {
  readonly key: string;
  readonly action: AppAction;
}

/** Tab entry inside a `tabs` layout node. */
export interface AppTabItem {
  readonly label: string;
  readonly body: AppLayoutNode;
}

/** Recursive declarative layout node matching `ui/spl/libraries/app.spl`. */
export interface AppLayoutNode {
  readonly kind: string;
  readonly id?: string;
  readonly key?: string;
  readonly label?: string;
  readonly title?: string;
  readonly value?: Json;
  readonly placeholder?: string;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly count?: number;
  readonly low?: number;
  readonly octaves?: number;
  readonly x?: string;
  readonly y?: string;
  readonly cols?: number;
  readonly options?: readonly string[];
  readonly voiceId?: string;
  readonly lab?: string;
  readonly clef?: string;
  readonly bars?: number;
  readonly scene?: string;
  readonly mode?: string;
  readonly maxSeconds?: number;
  readonly prog?: string;
  readonly bpm?: number;
  readonly formats?: readonly string[];
  readonly action?: AppAction;
  readonly body?: AppLayoutNode;
  readonly items?: readonly AppLayoutNode[];
  readonly tabs?: readonly AppTabItem[];
}

/** Complete normalized blueprint for a Stellate app built in SPL. */
export interface AppBlueprint {
  readonly kind: 'app';
  readonly meta: AppBlueprintMeta;
  readonly state: Readonly<Record<string, Json>>;
  readonly voices: readonly AppVoice[];
  readonly fx: readonly AppFxNode[];
  readonly layout: AppLayoutNode;
  readonly rules: readonly AppRule[];
  readonly keys: readonly AppKeyBinding[];
}

/** Starter template descriptor shown in the App Builder gallery. */
export interface AppTemplateDescriptor {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly color: string;
  readonly tags: readonly string[];
  readonly blueprint: AppBlueprint;
}

/** Validation diagnostic returned by `validateBlueprint()`. */
export interface BlueprintIssue {
  readonly severity: 'error' | 'warn';
  readonly path: string;
  readonly message: string;
}

/** Result of `validateBlueprint()`. */
export interface BlueprintValidation {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly issues: readonly BlueprintIssue[];
}

/** Options accepted by `parseSplApp()`. */
export interface ParseSplAppOptions {
  readonly evaluate?: (source: string) => Json | null | undefined;
}

/** Result returned by `parseSplApp()`. */
export interface ParsedSplApp {
  readonly ok: boolean;
  readonly blueprint: AppBlueprint | null;
  readonly errors: readonly string[];
  readonly engine: 'evaluator' | 'parser';
}

/** App manifest matching StudioKit's `validateAppManifest()` contract. */
export interface AppBundleManifest {
  readonly id: string;
  readonly title: string;
  readonly about: string;
  readonly entry: string;
  readonly shell: 'instrument' | 'daw' | 'pocket';
  readonly color: string;
  readonly kits: readonly string[];
}

/** Standalone app files produced by `blueprintToAppBundle()`. */
export interface AppBundle {
  readonly manifest: AppBundleManifest;
  readonly files: {
    readonly 'app.json': string;
    readonly 'index.html': string;
    readonly 'main.mjs': string;
    readonly 'app.spl': string;
  };
}

/** Options for `buildLlmPrompt()`. */
export interface BuildLlmPromptOptions {
  readonly goal?: string;
  readonly includeCatalog?: boolean;
}

/** Canonical list of all 10 Effect Lab identifiers. */
export declare const EFFECT_LAB_IDS: readonly EffectLabId[];

/** Built-in draggable SDK component palette across all categories. */
export declare const SDK_COMPONENTS: readonly SdkComponentDescriptor[];

/** Built-in starter app blueprints. */
export declare const APP_TEMPLATES: readonly AppTemplateDescriptor[];

/** Load the full SDK palette from `kits/manifest.json` with built-in component and template catalogs. */
export declare function loadSdkPalette(): Promise<SdkPalette>;

/** Normalize a partial or raw blueprint into a fresh, validated-shape `AppBlueprint`. */
export declare function normalizeBlueprint(raw: AppBlueprint | Readonly<Record<string, Json>>): AppBlueprint;

/** Validate an `AppBlueprint` for missing IDs, invalid labs, duplicate voice IDs, or broken references. */
export declare function validateBlueprint(blueprint: AppBlueprint): BlueprintValidation;

/** Serialize an `AppBlueprint` into clean, idiomatic `use "app"` SPL source code. */
export declare function blueprintToSpl(blueprint: AppBlueprint): string;

/** Parse `use "app"` SPL source code back into a normalized `AppBlueprint` without eval. */
export declare function parseSplApp(source: string, opts?: ParseSplAppOptions): ParsedSplApp;

/** Export an `AppBlueprint` as a standalone AppKit bundle (`app.json`, `index.html`, `main.mjs`, `app.spl`). */
export declare function blueprintToAppBundle(blueprint: AppBlueprint): AppBundle;

/** Build a structured co-creation prompt for an LLM to edit or generate SPL App Builder code. */
export declare function buildLlmPrompt(
  blueprint: AppBlueprint,
  palette: SdkPalette,
  opts?: BuildLlmPromptOptions
): string;
