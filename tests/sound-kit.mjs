// One sound played by the WASM engine and measured, for the tests of filters and envelopes (tests/filter-types.test.mjs,
// tests/envelope-kinds.test.mjs). S88_ENGINE_DIR=build/heap for a local build.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RATE = 48000, SIZE = 8192, need = createRequire(import.meta.url);
const base = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine');
const engine = await need(base + '.js')({ wasmBinary: readFileSync(base + '.wasm'), print() {}, printErr() {} });
engine._s88_init(RATE, 128);
const text = s => { const n = engine.lengthBytesUTF8(s) + 1, p = engine._malloc(n); engine.stringToUTF8(s, p, n); return p; };
const call = (name, ...args) => { const a = text(name), b = text(JSON.stringify(args)); engine._s88_call(a, b); engine._free(a); engine._free(b); };

/** SECS of what the engine plays now, its left side */
export function run(secs) {
  const out = [];
  while (out.length < secs * RATE) { engine._s88_process(128); const at = engine._s88_out_left() >> 2; for (let i = 0; i < 128; ++i) out.push(engine.HEAPF32[at + i]); }
  return out;
}
/** a note of SECS on a sound, and then AFTER seconds more once it is let go. bpm: the song's. rest: what is left out before the next note */
export function note(patch, { secs = 1.5, after = 0, skip = 0.1, bpm = 120, rest = 0.5, track = {}, fresh = false } = {}) {
  // Stop before setSong opens a performance with its own voices and dice.
  if (fresh) call('stop');
  call('setSong', JSON.stringify({ v: 5, bpm, tracks: [{ mode: 0, level: 80, patch: { algo: 11, slop: 0, width: 0, keytrack: 0, ...patch }, ...track }] }));
  run(0.2); call('noteOn', 0, 60, 100);
  run(skip); const held = run(secs);
  call('noteOff', 0, 60); const gone = run(after);
  run(rest); return after ? held.concat(gone) : held;
}
/** a sound played by hand: STEPS are ['on', key], ['off', key], ['pedal', 0 or 127] and numbers, which are seconds. mode: 0 poly, 1 mono, 2 legato */
export function played(patch, steps, mode = 0) {
  call('setSong', JSON.stringify({ v: 5, bpm: 120, tracks: [{ mode, level: 80, patch: { algo: 11, slop: 0, width: 0, keytrack: 0, ...patch } }] })); run(0.2);
  const out = steps.flatMap(s => { if (typeof s === 'number') return run(s); engine._s88_midi(0, ...(s[0] === 'pedal' ? [176, 64, s[1]] : [s[0] === 'on' ? 144 : 128, s[1], 100])); return []; });
  engine._s88_midi(0, 176, 64, 0); call('panic'); run(0.5); return out;
}
/** noise, as loud from its start to its end */
export const NOISE = [{ type: 'OSC', wave: 6, level: 30, env: { a: 0, d: 10, s: 100, r: 10 } }];

/** the middles of the bands that bands() measures: half an octave apart, 40 Hz to 20 kHz */
export const BANDS = Array.from({ length: 19 }, (_, i) => 40 * 2 ** (i / 2));
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; ++i) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let l = 2; l <= n; l <<= 1) for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; ++k) {
    const c = Math.cos(-2 * Math.PI / l * k), s = Math.sin(-2 * Math.PI / l * k), p = i + k, q = p + l / 2, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c;
    re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y;
  }
}
/** how loud SOUND is in each band, in decibels */
export function bands(sound) {
  const power = new Float64Array(SIZE / 2);
  for (let at = 0; at + SIZE <= sound.length; at += SIZE / 2) {
    const re = Float64Array.from({ length: SIZE }, (_, i) => sound[at + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / SIZE))), im = new Float64Array(SIZE);
    fft(re, im); for (let k = 0; k < SIZE / 2; ++k) power[k] += re[k] ** 2 + im[k] ** 2;
  }
  return BANDS.map(hz => {
    const from = Math.max(1, Math.floor(hz / 1.19 / RATE * SIZE)), to = Math.min(SIZE / 2 - 1, Math.ceil(hz * 1.19 / RATE * SIZE)); let sum = 0;
    for (let k = from; k <= to; ++k) sum += power[k];
    return 10 * Math.log10(sum / (to - from + 1) + 1e-20);
  });
}
/** how loud SOUND is, MS at a time */
export function loudness(sound, ms = 10) {
  const n = Math.round(ms / 1000 * RATE), out = [];
  for (let at = 0; at + n <= sound.length; at += n) out.push(Math.sqrt(sound.slice(at, at + n).reduce((s, v) => s + v * v, 0) / n));
  return out;
}
