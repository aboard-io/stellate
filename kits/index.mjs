// Stellate 88 SDK Umbrella — Layered Export Surface (MIT)
// Re-exports every Kit as a collision-free namespace plus manifest metadata and typed errors.
import { readJson } from './shared/assets.mjs';
import { KitError, KitTypeError, KitRangeError, KitSyntaxError, isKitError } from './shared/errors.mjs';
import { assertDenseArray, assertFiniteNumber, assertNonEmptyString, readFields } from './shared/validate.mjs';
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
import * as CompositionKit from './composition-kit/index.mjs';
import * as PerformanceKit from './performance-kit/index.mjs';
import * as PerformerKit from './performer-kit/index.mjs';
import * as AnalysisKit from './analysis-kit/index.mjs';
import * as SamplingKit from './sampling-kit/index.mjs';
import * as NotationKit from './notation-kit/index.mjs';
import * as PhysicsKit from './physics-kit/index.mjs';
import * as PublishKit from './publish-kit/index.mjs';
import * as AppKit from './app-kit/index.mjs';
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
  CompositionKit,
  PerformanceKit,
  PerformerKit,
  AnalysisKit,
  SamplingKit,
  NotationKit,
  PhysicsKit,
  PublishKit,
  AppKit,
  KitError,
  KitTypeError,
  KitRangeError,
  KitSyntaxError,
  isKitError,
};

/** @type {readonly ['locale-kit', 'command-kit', 'music-kit', 'song-kit', 'audio-kit', 'spl-kit', 'instrument-kit', 'model-kit', 'effect-kit', 'mod-kit', 'video-kit', 'atlas-kit', 'control-kit', 'room-kit', 'studio-kit', 'doc-kit', 'verify-kit', 'composition-kit', 'performance-kit', 'performer-kit', 'analysis-kit', 'sampling-kit', 'notation-kit', 'physics-kit', 'publish-kit', 'app-kit']} */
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
  'composition-kit',
  'performance-kit',
  'performer-kit',
  'analysis-kit',
  'sampling-kit',
  'notation-kit',
  'physics-kit',
  'publish-kit',
  'app-kit',
]));

/** URL pointing to `kits/manifest.json`. */
export const manifestUrl = new URL('./manifest.json', import.meta.url);

/**
 * Validate parsed `kits/manifest.json` at runtime.
 * @param {unknown} raw
 * @returns {import('./index.d.ts').SdkManifest}
 */
function parseSdkManifest(raw) {
  const m = readFields(raw, 'manifest', 'SDK manifest');
  const schemaVersion = assertFiniteNumber(m.get('schemaVersion'), 'manifest.schemaVersion', 'Schema version');
  const name = assertNonEmptyString(m.get('name'), 'manifest.name', 'Manifest name');
  const description = typeof m.get('description') === 'string' ? String(m.get('description')) : '';

  /** @type {Record<string, { readonly repo: string; readonly path: string; readonly commit: string }>} */
  const upstreams = {};
  const rawUpstreams = readFields(m.get('upstreams'), 'manifest.upstreams', 'Manifest upstreams');
  for (const [k, v] of rawUpstreams.entries()) {
    const u = readFields(v, `manifest.upstreams.${k}`, `Upstream ${k}`);
    upstreams[k] = {
      repo: assertNonEmptyString(u.get('repo'), `manifest.upstreams.${k}.repo`, 'Upstream repo'),
      path: assertNonEmptyString(u.get('path'), `manifest.upstreams.${k}.path`, 'Upstream path'),
      commit: assertNonEmptyString(u.get('commit'), `manifest.upstreams.${k}.commit`, 'Upstream commit'),
    };
  }

  /** @param {unknown} arr @param {string} p @returns {string[]} */
  const stringList = (arr, p) => assertDenseArray(arr, p, p).map((item, i) => {
    if (typeof item !== 'string') throw new KitTypeError('INVALID_TYPE', `${p}[${i}]`, `${p}[${i}] must be a string.`);
    return item;
  });

  const kits = assertDenseArray(m.get('kits'), 'manifest.kits', 'Manifest kits').map((item, i) => {
    const k = readFields(item, `manifest.kits[${i}]`, `Kit ${i}`);
    return {
      id: assertNonEmptyString(k.get('id'), `manifest.kits[${i}].id`, 'Kit id'),
      name: assertNonEmptyString(k.get('name'), `manifest.kits[${i}].name`, 'Kit name'),
      layer: assertFiniteNumber(k.get('layer'), `manifest.kits[${i}].layer`, 'Kit layer'),
      optional: Boolean(k.get('optional')),
      env: stringList(k.get('env'), `manifest.kits[${i}].env`),
      uses: stringList(k.get('uses'), `manifest.kits[${i}].uses`),
      about: typeof k.get('about') === 'string' ? String(k.get('about')) : '',
      entry: assertNonEmptyString(k.get('entry'), `manifest.kits[${i}].entry`, 'Kit entry'),
      types: assertNonEmptyString(k.get('types'), `manifest.kits[${i}].types`, 'Kit types'),
      skill: assertNonEmptyString(k.get('skill'), `manifest.kits[${i}].skill`, 'Kit skill'),
      sources: stringList(k.get('sources'), `manifest.kits[${i}].sources`),
    };
  });

  const contentPacks = assertDenseArray(m.get('contentPacks'), 'manifest.contentPacks', 'Content packs').map((item, i) => {
    const p = readFields(item, `manifest.contentPacks[${i}]`, `Content pack ${i}`);
    return {
      id: assertNonEmptyString(p.get('id'), `manifest.contentPacks[${i}].id`, 'Content pack id'),
      path: assertNonEmptyString(p.get('path'), `manifest.contentPacks[${i}].path`, 'Content pack path'),
      about: typeof p.get('about') === 'string' ? String(p.get('about')) : '',
    };
  });

  const apps = assertDenseArray(m.get('apps'), 'manifest.apps', 'Manifest apps').map((item, i) => {
    const a = readFields(item, `manifest.apps[${i}]`, `App ${i}`);
    return {
      id: assertNonEmptyString(a.get('id'), `manifest.apps[${i}].id`, 'App id'),
      name: assertNonEmptyString(a.get('name'), `manifest.apps[${i}].name`, 'App name'),
      group: typeof a.get('group') === 'string' ? String(a.get('group')) : '',
      shell: typeof a.get('shell') === 'string' ? String(a.get('shell')) : '',
      about: typeof a.get('about') === 'string' ? String(a.get('about')) : '',
    };
  });

  return { schemaVersion, name, description, upstreams, kits, contentPacks, apps };
}

/**
 * Load `kits/manifest.json` in Node or browser environments. Returns a fresh parsed copy.
 * @returns {Promise<import('./index.d.ts').SdkManifest>}
 */
export async function loadManifest() {
  const data = await readJson(manifestUrl);
  return parseSdkManifest(data);
}

export * from './shared/units.mjs';
