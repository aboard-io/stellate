// Stellate 88 SDK Umbrella — 16-Kit Layered Export Surface (MIT)
// Re-exports every Kit as a collision-free namespace plus manifest metadata.
import * as LocaleKit from './locale-kit/index.mjs';
import * as CommandKit from './command-kit/index.mjs';
import * as MusicKit from './music-kit/index.mjs';
import * as SongKit from './song-kit/index.mjs';
import * as AudioKit from './audio-kit/index.mjs';
import * as SPLKit from './spl-kit/index.mjs';
import * as ModelKit from './model-kit/index.mjs';
import * as EffectKit from './effect-kit/index.mjs';
import * as ModKit from './mod-kit/index.mjs';
import * as VideoKit from './video-kit/index.mjs';
import * as AtlasKit from './atlas-kit/index.mjs';
import * as ControlKit from './control-kit/index.mjs';
import * as RoomKit from './room-kit/index.mjs';
import * as StudioKit from './studio-kit/index.mjs';
import * as DocKit from './doc-kit/index.mjs';
import * as VerifyKit from './verify-kit/index.mjs';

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

export const KIT_IDS = Object.freeze([
  'locale-kit',
  'command-kit',
  'music-kit',
  'song-kit',
  'audio-kit',
  'spl-kit',
  'model-kit',
  'effect-kit',
  'mod-kit',
  'video-kit',
  'atlas-kit',
  'control-kit',
  'room-kit',
  'studio-kit',
  'doc-kit',
  'verify-kit',
]);

/** URL pointing to `kits/manifest.json`. */
export const manifestUrl = new URL('./manifest.json', import.meta.url);

/** Load `kits/manifest.json` in Node or browser environments. */
export async function loadManifest() {
  if (typeof process !== 'undefined' && process.versions?.node) {
    const fs = await import('node:fs');
    return JSON.parse(fs.readFileSync(manifestUrl, 'utf8'));
  }
  const res = await fetch(manifestUrl);
  if (!res.ok) throw new Error(`Failed to load kits/manifest.json: ${res.status}`);
  return res.json();
}
