// Stellate 88 AtlasKit — Layer 2 (MIT)
// Re-exports ftrain/zoom-atlas (synced via tools/atlas-vendor.mjs) plus standard music app shell presets.
import * as AtlasSrc from '../../ui/lib/atlas/src/index.js';
import * as CheckSrc from '../../ui/lib/atlas/src/look/check.js';
import * as ProveSrc from '../../ui/lib/atlas/src/core/prove.js';
import flowPluginSrc, { flow as flowSrc } from '../../ui/lib/atlas/src/plugins/flow.js';
import { KitError } from '../shared/errors.mjs';

/** @typedef {typeof import('../../types/index.js')} AtlasIndexMod */
/** @typedef {typeof import('../../types/check.js')} AtlasCheckMod */
/** @typedef {typeof import('../../types/prove.js')} AtlasProveMod */
/** @typedef {typeof import('../../types/flow.js')} AtlasFlowMod */
/** @typedef {import('../../types/plugin.js').Plugin} AtlasPlugin */

/**
 * Runtime contract check for the vendored Zoom Atlas index module.
 * @param {unknown} mod
 * @returns {mod is AtlasIndexMod}
 */
function isAtlasIndex(mod) {
  if (typeof mod !== 'object' || mod === null) return false;
  for (const name of ['AtlasError', 'createAtlas', 'definePlugin', 'defineShell', 'defineTheme', 'fromPages', 'fromRows', 'fromServer', 'fromTree']) {
    if (typeof Reflect.get(mod, name) !== 'function') return false;
  }
  const defs = Reflect.get(mod, 'defaults');
  return typeof defs === 'object' && defs !== null;
}

/**
 * Runtime contract check for the vendored Zoom Atlas theme-check module.
 * @param {unknown} mod
 * @returns {mod is AtlasCheckMod}
 */
function isAtlasCheck(mod) {
  return typeof mod === 'object' && mod !== null
    && typeof Reflect.get(mod, 'check') === 'function'
    && typeof Reflect.get(mod, 'tell') === 'function';
}

/**
 * Runtime contract check for the vendored Zoom Atlas prove module.
 * @param {unknown} mod
 * @returns {mod is AtlasProveMod}
 */
function isAtlasProve(mod) {
  return typeof mod === 'object' && mod !== null
    && typeof Reflect.get(mod, 'asItems') === 'function'
    && typeof Reflect.get(mod, 'explore') === 'function'
    && typeof Reflect.get(mod, 'fuzz') === 'function';
}

/**
 * Runtime contract check for the vendored Zoom Atlas flow plugin.
 * @param {unknown} value
 * @returns {value is AtlasPlugin}
 */
function isAtlasPlugin(value) {
  return typeof value === 'object' && value !== null
    && typeof Reflect.get(value, 'name') === 'string'
    && typeof Reflect.get(value, 'api') === 'number';
}

/**
 * Runtime contract check for the vendored Zoom Atlas flow factory.
 * @param {unknown} value
 * @returns {value is AtlasFlowMod['flow']}
 */
function isFlowFactory(value) {
  return typeof value === 'function';
}

/** @type {unknown} */
const atlasRaw = AtlasSrc;
/** @type {unknown} */
const checkRaw = CheckSrc;
/** @type {unknown} */
const proveRaw = ProveSrc;
/** @type {unknown} */
const flowPluginRaw = flowPluginSrc;
/** @type {unknown} */
const flowRaw = flowSrc;

if (!isAtlasIndex(atlasRaw)) {
  throw new KitError('IO_ERROR', 'atlas', 'Zoom Atlas index module failed runtime contract check.');
}
if (!isAtlasCheck(checkRaw)) {
  throw new KitError('IO_ERROR', 'atlas.check', 'Zoom Atlas check module failed runtime contract check.');
}
if (!isAtlasProve(proveRaw)) {
  throw new KitError('IO_ERROR', 'atlas.prove', 'Zoom Atlas prove module failed runtime contract check.');
}
if (!isAtlasPlugin(flowPluginRaw)) {
  throw new KitError('IO_ERROR', 'atlas.flowPlugin', 'Zoom Atlas flow plugin failed runtime contract check.');
}
if (!isFlowFactory(flowRaw)) {
  throw new KitError('IO_ERROR', 'atlas.flow', 'Zoom Atlas flow factory failed runtime contract check.');
}

export const AtlasError = atlasRaw.AtlasError;
export const createAtlas = atlasRaw.createAtlas;
export const defaults = atlasRaw.defaults;
export const definePlugin = atlasRaw.definePlugin;
export const defineShell = atlasRaw.defineShell;
export const defineTheme = atlasRaw.defineTheme;
export const fromPages = atlasRaw.fromPages;
export const fromRows = atlasRaw.fromRows;
export const fromServer = atlasRaw.fromServer;
export const fromTree = atlasRaw.fromTree;

export const check = checkRaw.check;
export const tell = checkRaw.tell;
export const asItems = proveRaw.asItems;
export const proveExplore = proveRaw.explore;
export const proveFuzz = proveRaw.fuzz;
export const flowPlugin = flowPluginRaw;
export const flow = flowRaw;

/**
 * Zoom Atlas validates each shell and freezes the result. Keep fresh nested
 * objects so composing one layout never mutates the others.
 * @param {string} name
 * @param {'map' | 'list'} view
 * @param {number | undefined} phoneWidth
 * @param {boolean} [sidebar=false]
 * @returns {import('../../types/shell.js').Shell}
 */
function musicShell(name, view, phoneWidth, sidebar = false) {
  return defineShell({
    name: `stellate-${name}`,
    area: sidebar ? ['bar bar', 'side main'] : ['bar', 'main'],
    columns: sidebar ? [240, '*'] : ['*'],
    rows: ['auto', '*'],
    regions: {
      bar: { view: 'bar' },
      ...(sidebar ? { side: { view: 'list' } } : {}),
      main: { view },
    },
    layers: { window: { over: 'main', size: 'all', from: 'place' } },
    routes: [{ to: 'window' }],
    ...(phoneWidth ? { narrow: [{ under: phoneWidth, shell: 'phone' }] } : {}),
  });
}

/**
 * @handbook atlas-music-layouts
 * For an SDK app, choose a preset from `MUSIC_SHELLS`. All three place a toolbar above
 * the main region. The `daw` preset adds a 240-pixel list beside the map and switches to
 * the phone shell below 820 scaled pixels. The `instrument` preset uses the map alone
 * and switches below 640. The `pocket` preset starts with a list and has no breakpoint.
 *
 * Zoom Atlas validates and freezes each layout. To customize one, pass a copy with
 * your changes to `defineShell`. Track sizes accept numbers in scaled pixels, `'auto'`
 * for standard sizing or `'*'` for the remaining space.
 * @endhandbook
 */
/**
 * Ready-to-use layouts (frozen). Width thresholds use Atlas scaled pixels.
 * @type {Readonly<Record<'daw' | 'instrument' | 'pocket', import('../../types/shell.js').Shell>>}
 */
export const MUSIC_SHELLS = Object.freeze({
  daw: musicShell('daw', 'map', 820, true),
  instrument: musicShell('instrument', 'map', 640),
  pocket: musicShell('pocket', 'list', undefined),
});
