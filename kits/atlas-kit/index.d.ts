import type { Shell } from '../../types/shell.js';
import type { Plugin } from '../../types/plugin.js';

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
} from '../../types/index.js';
export { check, tell } from '../../types/check.js';
export {
  asItems,
  explore as proveExplore,
  /** Exercise plugin commands with seeded random inputs and report the first failing path. */
  fuzz as proveFuzz,
} from '../../types/prove.js';
export { flow } from '../../types/flow.js';
/** Register the Atlas flow layout. List destination IDs in each item's data.to array. */
export declare const flowPlugin: Plugin;

/** Atlas layouts for a sidebar workstation, an instrument and a compact list. */
export declare const MUSIC_SHELLS: Readonly<Record<'daw' | 'instrument' | 'pocket', Shell>>;
