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
  id: string;
  title: string;
  kits: string[];
  shell: keyof typeof MUSIC_SHELLS;
  entry: string;
  template?: string;
  plugin?: Record<string, unknown>;
}

/** Catalog of built-in view kinds in registration order. */
export declare const STUDIO_KINDS: readonly StudioKindDescriptor[];
/** Register selected views. Omitting kinds or passing an empty array selects all. */
export declare function createStudioPlugin(opts?: {
  name?: Plugin['name'];
  version?: string;
  about?: string;
  kinds?: readonly string[];
  views?: Record<string, Kind['open']>;
}): Plugin;
/** Check app.json field shapes. This does not resolve files or installed kits. */
export declare function validateAppManifest(manifest: unknown): { ok: boolean; errors: string[] };
