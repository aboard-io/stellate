import { KitTypeError } from './errors.mjs';
import { assertSafeInteger } from './validate.mjs';
/** @param {Float32Array} x */
export function pcm(x) {
  if (!(x instanceof Float32Array) || !x.length || !x.every(Number.isFinite))
    throw new KitTypeError('INVALID_TYPE', 'pcm', 'Expected nonempty finite Float32 PCM.');
}
/** @param {number} hz */
export const rate = (hz) => assertSafeInteger(hz, 8000, 192000, 'sampleRate', 'Sample rate');
