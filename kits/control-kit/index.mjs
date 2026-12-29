// Stellate 88 ControlKit — Layer 2 (MIT)
// Accessible music controls, audio visuals, Sketch SVG panels, and command-bound bindControl().
// Plain DOM widgets (ui/lib/plain/) are loaded lazily so Node imports never fail on missing window.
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

/** Lazy-load browser DOM controls & 445 SVG icons (`ui/lib/plain/index.mjs`). */
export async function loadPlain() {
  if (typeof window === 'undefined') {
    throw new Error('ControlKit.loadPlain() requires a browser DOM environment');
  }
  return import('../../ui/lib/plain/index.mjs');
}

/** Semantic audio parameter hues matching ui/kit/controls.js. */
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
