import * as LocaleKit from './locale-kit/index.d.ts';
import * as CommandKit from './command-kit/index.d.ts';
import * as MusicKit from './music-kit/index.d.ts';
import * as SongKit from './song-kit/index.d.ts';
import * as AudioKit from './audio-kit/index.d.ts';
import * as SPLKit from './spl-kit/index.d.ts';
import * as ModelKit from './model-kit/index.d.ts';
import * as EffectKit from './effect-kit/index.d.ts';
import * as ModKit from './mod-kit/index.d.ts';
import * as VideoKit from './video-kit/index.d.ts';
import * as AtlasKit from './atlas-kit/index.d.ts';
import * as ControlKit from './control-kit/index.d.ts';
import * as RoomKit from './room-kit/index.d.ts';
import * as StudioKit from './studio-kit/index.d.ts';
import * as DocKit from './doc-kit/index.d.ts';
import * as VerifyKit from './verify-kit/index.d.ts';

export {
  LocaleKit,
  CommandKit,
  MusicKit,
  SongKit,
  AudioKit,
  SPLKit,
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

export declare const KIT_IDS: readonly string[];
export declare const manifestUrl: URL;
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
