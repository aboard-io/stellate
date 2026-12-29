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

// Zoom Atlas validates each shell and freezes the result. Keep fresh nested
// objects so composing one layout never mutates the others.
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

/** Ready-to-use layouts. Width thresholds use Atlas scaled pixels. */
export const MUSIC_SHELLS = Object.freeze({
  daw: musicShell('daw', 'map', 820, true),
  instrument: musicShell('instrument', 'map', 640),
  pocket: musicShell('pocket', 'list'),
});
