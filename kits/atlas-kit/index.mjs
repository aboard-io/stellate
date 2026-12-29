// Stellate 88 AtlasKit — Layer 2 (MIT)
// Re-exports ftrain/zoom-atlas (synced via tools/atlas-vendor.mjs) plus standard music app shell presets.
import { defineShell } from '../../ui/lib/atlas/src/index.js';

export {
  AtlasError,
  createAtlas,
  defaults,
  definePlugin,
  defineShell,
  defineTheme,
  fromPages,
  fromRows,
  fromServer,
  fromTree,
} from '../../ui/lib/atlas/src/index.js';

export { check, tell } from '../../ui/lib/atlas/src/look/check.js';
export { asItems, explore as proveExplore, fuzz as proveFuzz } from '../../ui/lib/atlas/src/core/prove.js';
export { default as flowPlugin, flow } from '../../ui/lib/atlas/src/plugins/flow.js';

/** Reusable Zoom Atlas shell presets for music software (DAW, single instrument, pocket toy). */
export const MUSIC_SHELLS = Object.freeze({
  daw: defineShell({
    name: 'stellate-daw',
    area: ['bar bar', 'side main'],
    columns: [240, '*'],
    rows: ['auto', '*'],
    regions: {
      bar: { view: 'bar' },
      side: { view: 'list' },
      main: { view: 'map' },
    },
    layers: {
      window: { over: 'main', size: 'all', from: 'place' },
    },
    routes: [{ to: 'window' }],
    narrow: [{ under: 820, shell: 'phone' }],
  }),
  instrument: defineShell({
    name: 'stellate-instrument',
    area: ['bar', 'main'],
    columns: ['*'],
    rows: ['auto', '*'],
    regions: {
      bar: { view: 'bar' },
      main: { view: 'map' },
    },
    layers: {
      window: { over: 'main', size: 'all', from: 'place' },
    },
    routes: [{ to: 'window' }],
    narrow: [{ under: 640, shell: 'phone' }],
  }),
  pocket: defineShell({
    name: 'stellate-pocket',
    area: ['bar', 'main'],
    columns: ['*'],
    rows: ['auto', '*'],
    regions: {
      bar: { view: 'bar' },
      main: { view: 'list' },
    },
    layers: {
      window: { over: 'main', size: 'all', from: 'place' },
    },
    routes: [{ to: 'window' }],
  }),
});
