import type { Engine, Json, Ran, Slices } from '../command-kit/index.js';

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

/** A layout group, tab, panel or view. View-specific options pass through unchanged. */
export interface StudioNode {
  kind?: string;
  title?: string;
  label?: string;
  items?: readonly StudioNode[];
  body?: StudioNode;
  [key: string]: unknown;
}

/** Atlas shell, plugin and a flat list of views in traversal order. */
export interface CompiledAtlasStudio {
  shell: { name: string; area: string[]; columns: string[]; rows: string[]; regions: Record<string, { view: string }>; [key: string]: unknown };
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

/** Bind a CommandKit graph. Exact IDs win, followed by dotted and colon-separated aliases. */
export declare function createSplHost<State = Slices, Library = unknown>(opts: {
  graph: Pick<Engine, 'registry' | 'run' | 'slices'> & Partial<Pick<Engine, 'can'>>;
  readState?: () => State;
  libraries?: Record<string, Library>;
}): SplHost<State, Library>;

/** Compile a declarative studio. A cycle in the layout throws a TypeError. */
export declare function compileSplStudioToAtlas(
  studioSpec: StudioNode & { id?: string; tree?: StudioNode },
  opts?: { graph?: unknown; renderKind?: (leafKind: string) => unknown }
): CompiledAtlasStudio;

/** Read the language catalogue, or null when the optional asset cannot be loaded. */
export declare function loadSplSpec(): Promise<{
  schemaVersion: number;
  language: string;
  keywords: string[];
  builtinFunctions: string[];
  domains: Record<string, Record<string, unknown>>;
  commands: Record<string, string[]>;
  libraries: Record<string, { uses: string[]; exports: string[] }>;
  [key: string]: unknown;
} | null>;

/** Node only. Resolve paths from the caller's working directory. Inspect ok for compiler failures. */
export declare function verifySplFile(filePath: string, opts?: { audition?: string }): Promise<{
  ok: boolean;
  file: string;
  kind: string;
  meta: Record<string, unknown>;
  diagnostics: Array<Record<string, unknown>>;
  compile: { ok: boolean; error?: string; details?: unknown };
  audio: Record<string, unknown> | null;
}>;
