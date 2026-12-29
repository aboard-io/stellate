import type { Plugin, Kind } from '../../types/plugin.js';
import type { MUSIC_SHELLS } from '../atlas-kit/index.js';

/** One available Atlas view, including a short spoken description. */
export interface StudioKindDescriptor {
  readonly id: string;
  readonly name: string;
  readonly about: string;
}

/** Required launch fields and optional template and plugin settings. */
export interface AppManifest {
  readonly id: string;
  readonly title: string;
  readonly kits: readonly string[];
  readonly shell: keyof typeof MUSIC_SHELLS;
  readonly entry: string;
  readonly template?: string;
  readonly plugin?: Readonly<Record<string, unknown>>;
}

/** Options for createStudioPlugin. */
export interface StudioPluginOptions {
  readonly name?: Plugin['name'];
  readonly version?: string;
  readonly about?: string;
  readonly kinds?: readonly string[];
  readonly views?: Readonly<Record<string, Kind['open']>>;
}

/** Validation outcome from validateAppManifest. */
export interface ManifestValidationResult {
  readonly ok: boolean;
  readonly errors: string[];
}

/** Built Atlas plugin returned by createStudioPlugin with guaranteed kinds table. */
export type StudioPlugin = Plugin & { readonly kinds: Readonly<Record<string, Kind>> };

/** Catalog of built-in view kinds in registration order (deeply frozen). */
export declare const STUDIO_KINDS: readonly StudioKindDescriptor[];
/** Register selected views. Omitting kinds or passing an empty array selects all. */
export declare function createStudioPlugin(opts?: StudioPluginOptions): StudioPlugin;
/** Check app.json field shapes. This does not resolve files or installed kits. */
export declare function validateAppManifest(manifest: unknown): ManifestValidationResult;
