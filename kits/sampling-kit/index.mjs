import { pcm } from '../shared/pcm.mjs';
import { assertSafeInteger as int, assertDenseArray, assertObject } from '../shared/validate.mjs';
import { KitError, KitTypeError } from '../shared/errors.mjs';

const limit = 16_777_216;
/** Main thread collector for chunks from an injected capture device. */
/** @type {typeof import('./index.d.ts').recorder} */
export const recorder = function (capacity) {
  const buffer = new Float32Array(int(capacity, 1, limit, 'capacity', 'Frames'));
  let at = 0,
    closed = false;
  function check() {
    if (closed) throw new KitError('DISPOSED', 'recorder', 'Recording has ended.');
  }
  return {
    write(input) {
      check();
      pcm(input);
      const n = Math.min(input.length, capacity - at);
      buffer.set(input.subarray(0, n), at);
      at += n;
      return n;
    },
    finish() {
      check();
      closed = true;
      return buffer.slice(0, at);
    },
  };
};
/** @type {typeof import('./index.d.ts').slice} */
export const slice = function (input, start, end) {
  pcm(input);
  int(start, 0, input.length - 1, 'start', 'Start');
  int(end, start + 1, input.length, 'end', 'End');
  return input.slice(start, end);
};
/** @type {typeof import('./index.d.ts').playSample} */
export const playSample = function (input, options) {
  pcm(input);
  assertObject(options, 'options', 'Playback options');
  const { note, root, loop = false } = options;
  int(note, 0, 127, 'note', 'Key');
  int(root, 0, 127, 'root', 'Root');
  if (typeof loop !== 'boolean') throw new KitTypeError('INVALID_TYPE', 'loop', 'Expected a boolean.');
  const speed = 2 ** ((note - root) / 12);
  const n = int(options.frames ?? Math.ceil(input.length / speed), 1, limit, 'frames', 'Output frames');
  const result = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    if (!loop && j * speed >= input.length) break;
    const pos = (j * speed) % input.length,
      i = Math.floor(pos),
      w = pos - i;
    result[j] = (input[i] ?? 0) * (1 - w) + (input[i + 1] ?? (loop ? (input[0] ?? 0) : 0)) * w;
  }
  return result;
};

/** @type {typeof import('./index.d.ts').zoneFor} */
export const zoneFor = function (zones, note, velocity = 100) {
  assertDenseArray(zones, 'zones', 'Key map');
  int(note, 0, 127, 'note', 'Key');
  int(velocity, 1, 127, 'velocity', 'Velocity');
  let match = null;
  for (const zone of zones) {
    assertObject(zone, 'zone', 'Sample zone');
    const { low, high, soft = 1, loud = 127, root } = zone;
    int(root, 0, 127, 'root', 'Root key');
    int(low, 0, 127, 'low', 'Lowest key');
    int(high, low, 127, 'high', 'Highest key');
    int(soft, 1, 127, 'soft', 'Minimum velocity');
    int(loud, soft, 127, 'loud', 'Maximum velocity');
    if (note < low || note > high || velocity < soft || velocity > loud) continue;
    if (!match || Math.abs(note - root) < Math.abs(note - match.root)) match = zone;
  }
  return match;
};
