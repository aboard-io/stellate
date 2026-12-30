// Stellate 88 VideoKit — Layer 1 (optional, MIT)
// Fantasy video chip (VSE-88) constants, modes, budgets, and instantiable facade.
import { KitError, KitRangeError, KitTypeError } from '../shared/errors.mjs';
import { assertFiniteNumber, assertNonEmptyString, deepFreeze } from '../shared/validate.mjs';

/**
 * @typedef {import('./index.d.ts').VideoSpec} VideoSpec
 * @typedef {import('./index.d.ts').VideoModeDescriptor} VideoModeDescriptor
 * @typedef {import('./index.d.ts').VideoHost<unknown>} AnyVideoHost
 */

/** @type {VideoSpec} */
export const VIDEO_SPEC = deepFreeze({
  chip: /** @type {const} */ ('VSE-88'),
  cmakeTarget: /** @type {const} */ ('vse88'),
  maxInstructions: 64,
  presets: {
    classic: { width: 320, height: 200 },
    wide: { width: 384, height: 216 },
  },
  glitchEffects: 16,
  wipes: 10,
});

/** @type {readonly VideoModeDescriptor[]} */
export const VIDEO_MODES = deepFreeze([
  { id: 'plasma', name: 'Plasma' },
  { id: 'munch', name: 'Munching squares' },
  { id: 'tunnel', name: 'Tunnel' },
  { id: 'kaleido', name: 'Kaleidoscope' },
  { id: 'orbit', name: 'Orbits' },
  { id: 'bloom', name: 'Bloom' },
  { id: 'spiral', name: 'Spiral' },
  { id: 'pendwave', name: 'Pendulums' },
  { id: 'lava', name: 'Lava' },
  { id: 'scope', name: 'Bars' },
]);

/**
 * @param {unknown} value
 * @param {string} path
 * @returns {number}
 */
function dimension(value, path) {
  const n = assertFiniteNumber(value, path, 'Dimension');
  const pixels = Math.round(n);
  if (!Number.isSafeInteger(pixels) || pixels < 1) {
    throw new KitRangeError('OUT_OF_RANGE', path, 'Expected a positive pixel count.');
  }
  return pixels;
}

/**
 * Wrap a VSE-88 backend host (WASM or mock) in a clean VideoEngine interface.
 * @template Result
 * @param {import('./index.d.ts').VideoHost<Result>} host
 * @returns {import('./index.d.ts').VideoEngine<Result>}
 */
export function createVideoEngine(host) {
  if (!host || typeof host !== 'object' || typeof host.call !== 'function') {
    throw new KitTypeError('INVALID_TYPE', 'host', 'createVideoEngine requires a host with .call(cmd, ...args).');
  }
  let disposed = false;
  const ensureOpen = () => {
    if (disposed) throw new KitError('DISPOSED', 'engine', 'VideoEngine has been disposed.');
  };
  return {
    spec: VIDEO_SPEC,
    modes: VIDEO_MODES,
    call: (cmd, ...args) => {
      ensureOpen();
      assertNonEmptyString(cmd, 'cmd', 'Video command');
      return host.call(cmd, ...args);
    },
    setMode: mode => {
      ensureOpen();
      const name = assertNonEmptyString(mode, 'mode', 'Video mode');
      return host.call('setMode', name);
    },
    setSize: (width, height) => {
      ensureOpen();
      return host.call('setSize', dimension(width, 'width'), dimension(height, 'height'));
    },
    renderFrame(time = 0) {
      ensureOpen();
      const seconds = assertFiniteNumber(time, 'time', 'Frame time');
      if (seconds < 0) {
        throw new KitRangeError('OUT_OF_RANGE', 'time', 'Frame time must be nonnegative.');
      }
      return host.call('renderFrame', seconds);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      host.dispose?.();
    },
  };
}
