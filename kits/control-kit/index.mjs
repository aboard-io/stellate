// Stellate 88 ControlKit — Layer 2 (MIT)
// Accessible music controls, audio visuals, Sketch SVG panels, and command-bound bindControl().
// Plain DOM widgets (ui/lib/plain/) are loaded lazily so Node imports never fail on missing window.
import { KitError } from '../shared/errors.mjs';

export { bindControl, inferControlKind } from './bind.mjs';
export {
  FxMeasure,
  FxPictures,
  Sketch,
  drawEffectPicture,
  effectKindOf,
  compileSketchPage,
  handWrite,
} from '../../ui/lib/audio-visuals/index.mjs';

/**
 * Runtime contract check for the lazy-loaded plain DOM module.
 * @param {unknown} mod
 * @returns {mod is typeof import('../../ui/lib/plain/index.js')}
 */
function isPlainModule(mod) {
  if (typeof mod !== 'object' || mod === null) return false;
  for (const name of ['Plain', 'Controls', 'Icons', 'knob', 'slider', 'choice']) {
    if (Reflect.get(mod, name) === undefined) return false;
  }
  return true;
}

/**
 * Lazy-load browser DOM controls & 445 SVG icons (`ui/lib/plain/index.mjs`).
 * @returns {Promise<typeof import('../../ui/lib/plain/index.js')>}
 */
export async function loadPlain() {
  if (typeof window === 'undefined') {
    throw new KitError('UNSUPPORTED_ENV', '', 'ControlKit.loadPlain() requires a browser DOM environment.');
  }
  /** @type {unknown} */
  const mod = await import('../../ui/lib/plain/index.mjs');
  if (!isPlainModule(mod)) {
    throw new KitError('IO_ERROR', 'plain', 'Plain DOM widget module failed runtime contract check.');
  }
  return mod;
}

/**
 * Semantic audio parameter hues matching ui/kit/controls.js (frozen).
 * @type {Readonly<Record<'level' | 'tone' | 'pitch' | 'time' | 'space' | 'grit' | 'move' | 'voice' | 'plain', string>>}
 */
export const HUES = Object.freeze({
  level: '#22875a',
  tone: '#d9541e',
  pitch: '#3a63cc',
  time: '#7d4cc2',
  space: '#0f8193',
  grit: '#c02a45',
  move: '#a26c00',
  voice: '#bd3783',
  plain: '#59626a',
});
