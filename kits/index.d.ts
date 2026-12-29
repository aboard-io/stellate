import * as LocaleKit from './locale-kit/index.js';
import * as CommandKit from './command-kit/index.js';
import * as MusicKit from './music-kit/index.js';
import * as SongKit from './song-kit/index.js';
import * as AudioKit from './audio-kit/index.js';
import * as SPLKit from './spl-kit/index.js';
import * as InstrumentKit from './instrument-kit/index.js';
import * as ModelKit from './model-kit/index.js';
import * as EffectKit from './effect-kit/index.js';
import * as ModKit from './mod-kit/index.js';
import * as VideoKit from './video-kit/index.js';
import * as AtlasKit from './atlas-kit/index.js';
import * as ControlKit from './control-kit/index.js';
import * as RoomKit from './room-kit/index.js';
import * as StudioKit from './studio-kit/index.js';
import * as DocKit from './doc-kit/index.js';
import * as VerifyKit from './verify-kit/index.js';

export {
  LocaleKit,
  CommandKit,
  MusicKit,
  SongKit,
  AudioKit,
  SPLKit,
  InstrumentKit,
  ModelKit,
  EffectKit,
  ModKit,
  VideoKit,
  AtlasKit,
  ControlKit,
  RoomKit,
  StudioKit,
  DocKit,
  VerifyKit,
};

/** Kit identifiers in the order used by the SDK catalog. */
export declare const KIT_IDS: readonly string[];
/** Absolute URL of the catalog, resolved from the SDK module. */
export declare const manifestUrl: URL;
/** Read the catalog from disk in Node or over HTTP in a browser. */
export declare function loadManifest(): Promise<{
  schemaVersion: number;
  name: string;
  description: string;
  upstreams: Record<string, { repo: string; path: string; commit: string }>;
  kits: Array<{
    id: string;
    name: string;
    layer: number;
    optional: boolean;
    env: string[];
    uses: string[];
    about: string;
    entry: string;
    types: string;
    skill: string;
    sources: string[];
  }>;
  contentPacks: Array<{ id: string; path: string; about: string }>;
  apps: Array<{ id: string; name: string; group: string; shell: string; about: string }>;
}>;
