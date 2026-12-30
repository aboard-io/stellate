import '../../ui/fit-notes.js';
import { pcm, rate } from '../shared/pcm.mjs';
import { assertSafeInteger as int } from '../shared/validate.mjs';

/** YIN from the studio's model fitter. Analyze up to 8192 frames at the start. */
/** @type {typeof import('./index.d.ts').pitch} */
export const pitch = function (input, sampleRate) {
  pcm(input);
  rate(sampleRate);
  const n = int(Math.min(4096, Math.floor(input.length / 2)), 128, 4096, 'frames', 'Half-window');
  const { f0, ap } = Reflect.get(globalThis, 'S88FitNotes').yin(input, 0, n, sampleRate);
  return { hz: f0, confidence: Math.max(0, 1 - ap) };
};
/** @type {typeof import('./index.d.ts').detectNotes} */
export const detectNotes = function (input, sampleRate) {
  pcm(input);
  rate(sampleRate);
  return Reflect.get(globalThis, 'S88FitNotes').find(input, sampleRate);
};
/** @type {typeof import('./index.d.ts').spectrum} */
export const spectrum = function (input, sampleRate) {
  pcm(input);
  rate(sampleRate);
  const n = 2 ** Math.floor(Math.log2(Math.min(input.length, 16384)));
  int(n, 8, 16384, 'frames', 'FFT size');
  const re = new Float64Array(n),
    im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = (input[i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  Reflect.get(globalThis, 'S88FitNotes').fft(re, im);
  return Float32Array.from(
    { length: n / 2 + 1 },
    (_, i) => (Math.hypot(re[i] ?? 0, im[i] ?? 0) * (i === 0 || i === n / 2 ? 2 : 4)) / n,
  );
};
