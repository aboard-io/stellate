import type { Json } from '../../kits/command-kit/index.js';
import type {
  AppBlueprint,
  AppBundle,
  BuildLlmPromptOptions,
  ParsedSplApp,
  ParseSplAppOptions,
  SdkPalette,
  BlueprintValidation,
} from '../../kits/spl-kit/builder.js';

export interface S88SplBuilderKitApi {
  readonly normalizeBlueprint: (raw: AppBlueprint | Readonly<Record<string, Json>>) => AppBlueprint;
  readonly validateBlueprint: (blueprint: AppBlueprint) => BlueprintValidation;
  readonly blueprintToSpl: (blueprint: AppBlueprint) => string;
  readonly parseSplApp: (source: string, opts?: ParseSplAppOptions) => ParsedSplApp;
  readonly blueprintToAppBundle: (blueprint: AppBlueprint) => AppBundle;
  readonly buildLlmPrompt: (blueprint: AppBlueprint, palette: SdkPalette, opts?: BuildLlmPromptOptions) => string;
}

export interface S88SplBuilderWorkshopApi {
  readonly families?: Readonly<Record<string, readonly string[]>>;
}

export interface S88SplBuilderOptions {
  readonly splKit: S88SplBuilderKitApi;
  readonly palette?: SdkPalette;
  readonly initialBlueprint?: AppBlueprint;
  readonly initialSpl?: string;
  readonly initialMode?: 'design' | 'split' | 'code' | 'run';
  readonly workshop?: S88SplBuilderWorkshopApi | null;
  readonly t?: (key: string, vars?: Readonly<Record<string, string | number | boolean>>) => string;
  /** what is typed in the code editor, at each key, before it is applied and whether or not it reads */
  readonly onDraft?: (source: string) => void;
  readonly onSplChange?: (spl: string, bp: AppBlueprint) => void;
  readonly onPlay?: (bp: AppBlueprint, state: Readonly<Record<string, Json>>) => void;
  readonly onStop?: () => void;
  readonly onPlayNote?: (
    voiceId: string,
    midi: number,
    vel: number,
    bp: AppBlueprint,
    state: Readonly<Record<string, Json>>
  ) => void;
  /** a file of the app, written by the page the builder is in. Without it the builder hands the file over itself. False: it was not saved */
  readonly saveFile?: (kind: "spl" | "json" | "bundle", bp: AppBlueprint) => unknown;
  readonly onExport?: (kind: string, bundle: AppBundle, bp: AppBlueprint, state: AppBlueprint["state"]) => void;
}

export interface S88SplBuilderInstance {
  readonly getBlueprint: () => AppBlueprint;
  readonly getSpl: () => string;
  readonly setSpl: (source: string) => boolean;
  readonly setBlueprint: (nextBp: AppBlueprint) => void;
  readonly setMode: (nextMode: 'design' | 'split' | 'code' | 'run') => void;
  readonly stop: () => void;
  readonly dispose: () => void;
}

declare global {
  interface Window {
    S88SplBuilder?: {
      mount(container: HTMLElement, options: S88SplBuilderOptions): S88SplBuilderInstance;
    };
  }
}

export {};
