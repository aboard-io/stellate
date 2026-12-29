// Stellate 88 SDK Umbrella — Layered Export Surface (MIT)
// Re-exports every Kit as a collision-free namespace plus manifest metadata and typed errors.
import { readJson } from './shared/assets.mjs';
import { KitError, KitTypeError, KitRangeError, KitSyntaxError, isKitError } from './shared/errors.mjs';
import * as LocaleKit from './locale-kit/index.mjs';
import * as CommandKit from './command-kit/index.mjs';
import * as MusicKit from './music-kit/index.mjs';
import * as SongKit from './song-kit/index.mjs';
import * as AudioKit from './audio-kit/index.mjs';
import * as SPLKit from './spl-kit/index.mjs';
import * as InstrumentKit from './instrument-kit/index.mjs';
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
  KitError,
  KitTypeError,
  KitRangeError,
  KitSyntaxError,
  isKitError,
};

/** @type {readonly ['locale-kit', 'command-kit', 'music-kit', 'song-kit', 'audio-kit', 'spl-kit', 'instrument-kit', 'model-kit', 'effect-kit', 'mod-kit', 'video-kit', 'atlas-kit', 'control-kit', 'room-kit', 'studio-kit', 'doc-kit', 'verify-kit']} */
export const KIT_IDS = Object.freeze(/** @type {const} */ ([
  'locale-kit',
  'command-kit',
  'music-kit',
  'song-kit',
  'audio-kit',
  'spl-kit',
  'instrument-kit',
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
]));

/** URL pointing to `kits/manifest.json`. */
export const manifestUrl = new URL('./manifest.json', import.meta.url);

/**
 * Load `kits/manifest.json` in Node or browser environments. Returns a fresh parsed copy.
 * @returns {Promise<import('./index.d.ts').SdkManifest>}
 */
export async function loadManifest() {
  const data = await readJson(manifestUrl);
  return /** @type {import('./index.d.ts').SdkManifest} */ (data);
}

export * from './shared/units.mjs';
