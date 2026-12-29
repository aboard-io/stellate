// Stellate 88 AtlasKit — Layer 2 (MIT)
// Re-exports ftrain/zoom-atlas (synced via tools/atlas-vendor.mjs) plus standard music app shell presets.
import * as AtlasSrc from '../../ui/lib/atlas/src/index.js';
import * as CheckSrc from '../../ui/lib/atlas/src/look/check.js';
import * as ProveSrc from '../../ui/lib/atlas/src/core/prove.js';
import flowPluginSrc, { flow as flowSrc } from '../../ui/lib/atlas/src/plugins/flow.js';

/** @typedef {typeof import('../../types/index.js')} AtlasIndexMod */
/** @typedef {typeof import('../../types/check.js')} AtlasCheckMod */
/** @typedef {typeof import('../../types/prove.js')} AtlasProveMod */
/** @typedef {typeof import('../../types/flow.js')} AtlasFlowMod */

const atlas = /** @type {AtlasIndexMod} */ (/** @type {unknown} */ (AtlasSrc));
const checkMod = /** @type {AtlasCheckMod} */ (/** @type {unknown} */ (CheckSrc));
const proveMod = /** @type {AtlasProveMod} */ (/** @type {unknown} */ (ProveSrc));

export const AtlasError = atlas.AtlasError;
export const createAtlas = atlas.createAtlas;
export const defaults = atlas.defaults;
export const definePlugin = atlas.definePlugin;
export const defineShell = atlas.defineShell;
export const defineTheme = atlas.defineTheme;
export const fromPages = atlas.fromPages;
export const fromRows = atlas.fromRows;
export const fromServer = atlas.fromServer;
export const fromTree = atlas.fromTree;

export const check = checkMod.check;
export const tell = checkMod.tell;
export const asItems = proveMod.asItems;
export const proveExplore = proveMod.explore;
export const proveFuzz = proveMod.fuzz;
export const flowPlugin = /** @type {import('../../types/plugin.js').Plugin} */ (/** @type {unknown} */ (flowPluginSrc));
export const flow = /** @type {AtlasFlowMod['flow']} */ (/** @type {unknown} */ (flowSrc));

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
