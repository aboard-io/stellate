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
export { asItems, explore as proveExplore, fuzz as proveFuzz } from '../../types/prove.js';
export { default as flowPlugin, flow } from '../../types/flow.js';

export declare const MUSIC_SHELLS: Readonly<{
  daw: any;
  instrument: any;
  pocket: any;
}>;
