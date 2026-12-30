import type { Engine, Json, Ran, Slices } from '../command-kit/index.js';

/** Options for createSplHost. */
export interface SplHostOptions<State = Slices, Library = unknown> {
  readonly graph: Pick<Engine, 'registry' | 'run' | 'slices'> & Partial<Pick<Engine, 'can'>>;
  readonly readState?: () => State;
  readonly libraries?: Readonly<Record<string, Library>>;
}

/** SPL command access. Read state each time to see the latest graph edits. */
export interface SplHost<State = Slices, Library = unknown> {
  has(id: string): boolean;
  check(id: string, args?: Json): boolean;
  whyNot(id: string, args?: Json): string;
  exec(id: string, args?: Json): Ran;
  lib(name: string): Library | null;
  readonly state: State;
  readonly song: State;
}

/** A layout group, tab, panel or view. */
export interface StudioNode {
  readonly kind?: string;
  readonly title?: string;
  readonly label?: string;
  readonly items?: readonly StudioNode[];
  readonly body?: StudioNode;
  readonly command?: string;
  readonly args?: Readonly<Record<string, Json | undefined>>;
}

/** Top-level studio specification accepted by compileSplStudioToAtlas. */
export interface StudioSpec extends StudioNode {
  readonly id?: string;
  readonly tree?: StudioNode;
}

/** Options for compileSplStudioToAtlas. */
export interface CompileStudioOptions {
  readonly graph?: unknown;
  readonly renderKind?: (leafKind: string) => unknown;
}

/** Shell definition emitted by compileSplStudioToAtlas. */
export interface CompiledStudioShell {
  readonly name: string;
  readonly area: string[];
  readonly columns: string[];
  readonly rows: string[];
  readonly regions: Record<string, { readonly view: string }>;
  readonly layers: Record<string, { readonly over: string; readonly size: string; readonly from: string }>;
  readonly routes: Array<{ readonly to: string }>;
  readonly narrow: Array<{ readonly under: number; readonly shell: string }>;
}

/** Atlas shell, plugin and a flat list of views in traversal order. */
export interface CompiledAtlasStudio {
  shell: CompiledStudioShell;
  plugin: {
    name: string;
    api: 1;
    version: string;
    about: string;
    kinds: Record<string, { name: string; say(item: { name: string }): string; open?: unknown }>;
  };
  data: {
    id: string;
    name: string;
    kind: 'folder';
    children: Array<{ id: string; name: string; kind: string; data: { sdkNode: StudioNode; graphBound: boolean } }>;
  };
  leafKinds: string[];
}

/** One domain entry in `kits/spl-kit/spec.json` (`effect`, `instrument`, `studio`, or `lesson`). */
export interface SplDomainSpec {
  readonly description: string;
  readonly library?: string;
  readonly applyCommand?: string;
  readonly limits?: Readonly<Record<string, number>>;
  readonly builtins?: readonly string[];
  readonly scales?: readonly string[];
  readonly chipOps?: readonly string[];
  readonly disallowed?: readonly string[];
  readonly parts?: Readonly<Record<string, readonly string[]>>;
  readonly joinHelpers?: readonly string[];
  readonly controlHelpers?: readonly string[];
  readonly requiredMeta?: readonly string[];
  readonly requiredFields?: readonly string[];
  readonly surfaces?: readonly string[];
  readonly helpers?: readonly string[];
}

/** Parsed SPL language catalog from kits/spl-kit/spec.json. */
export interface SplSpecCatalog {
  readonly schemaVersion: number;
  readonly language: string;
  readonly keywords: readonly string[];
  readonly builtinFunctions: readonly string[];
  readonly domains: Readonly<Record<string, SplDomainSpec>>;
  readonly commands: Readonly<Record<string, readonly string[]>>;
  readonly libraries: Readonly<Record<string, { readonly uses: readonly string[]; readonly exports: readonly string[] }>>;
}

/** One static or runtime diagnostic from verifySplFile. */
export interface SplDiagnostic {
  readonly severity?: 'error' | 'warn' | 'info' | string;
  readonly code?: string;
  readonly message: string;
  readonly line?: number;
  readonly col?: number;
}

/** Result returned by verifySplFile. */
export interface SplVerifyResult {
  readonly ok: boolean;
  readonly file: string;
  readonly kind: string;
  readonly meta: Readonly<Record<string, string>>;
  readonly diagnostics: readonly SplDiagnostic[];
  readonly compile: { readonly ok: boolean; readonly error?: string; readonly details?: unknown };
  readonly audio: { readonly frames?: number; readonly peak?: number; readonly rms?: number; readonly hasNaN?: boolean; readonly clipped?: boolean } | null;
}

/** Bind a CommandKit graph using its slices as state. Exact IDs win, followed by dotted and colon-separated aliases. */
export declare function createSplHost<
  State extends Slices = Slices,
  Library = unknown,
>(
  opts: Omit<SplHostOptions<State, Library>, 'readState'> & (
    (<T>() => T extends State ? 1 : 2) extends (<T>() => T extends Slices ? 1 : 2)
      ? { readonly readState?: undefined }
      : { readonly readState: () => State }
  )
): SplHost<State, Library>;
/** Bind a CommandKit graph with an explicit state reader. Exact IDs win, followed by dotted and colon-separated aliases. */
export declare function createSplHost<State, Library = unknown>(
  opts: SplHostOptions<State, Library> & { readonly readState: () => State }
): SplHost<State, Library>;

/** Compile a declarative studio into fresh Atlas definitions. A cycle in the layout throws KitTypeError. */
export declare function compileSplStudioToAtlas(
  studioSpec: StudioSpec,
  opts?: CompileStudioOptions
): CompiledAtlasStudio;

/** Read the language catalogue, or null when the optional asset cannot be loaded. */
export declare function loadSplSpec(): Promise<SplSpecCatalog | null>;

/** Node only. Resolve paths from the caller's working directory. Inspect ok for compiler failures. */
export declare function verifySplFile(filePath: string, opts?: { readonly audition?: string }): Promise<SplVerifyResult>;

export * from './builder.js';
