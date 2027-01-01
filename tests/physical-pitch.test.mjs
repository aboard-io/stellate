// The physical models that carry a tune: in tune over the keys, never the same twice, louder for a harder touch, and the
// high modes of a struck bar gone first.
import assert from 'node:assert/strict';
import fitNotes from '../ui/fit-notes.js';
import { engine, instruments } from './song-engine.mjs';

const spl = await instruments(), e = await engine();
const { fft } = fitNotes;
/** the loudest partial of all, then which it is: a search round the expected ones alone missed a horn that jumped to 691 Hz
 * @param {Float32Array} x @param {number} key @param {number} unit */
function cents(x, key, unit) {
  const n = 65536, re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < 24000; i++) re[i] = (x[5760 + i] ?? 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / 24000)); // 120 to 620 ms
  fft(re, im);
  const power = (/** @type {number} */ i) => (re[i] ?? 0) ** 2 + (im[i] ?? 0) ** 2;
  let k = 48;
  for (let i = k + 1; i < n / 4; ++i) if (power(i) > power(k)) k = i;
  const a = Math.log(power(k - 1)), b = Math.log(power(k)), c = Math.log(power(k + 1)), hz = (k + .5 * (a - c) / (a - 2 * b + c)) * 48000 / n;
  const f0 = 440 * 2 ** ((key - 69) / 12), h = Math.round(hz / f0 / unit) * unit;
  return 1200 * Math.log2(hz / (h * f0));
}
/** @param {import('./song-engine.mjs').Op} op @param {number} key @param {number} vel */
function play(op, key, vel) {
  e.call('allOff');
  e.call('setSong', JSON.stringify({ v: 5, mix: { monoBass: 0, comp: 0, tape: 0, limiter: 0, dither: 0 }, tracks: [{ mode: 1, level: 100,
    patch: { algo: 11, cut: 127, level: 100, ops: [{ level: 100, env: { a: 0, d: 400, s: 90, r: 100 }, ...op }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] } }] }));
  for (let i = 0; i < 16; ++i) e.block();
  e.call('noteOn', 0, key, vel);
  const x = new Float32Array(270 * 128);
  for (let i = 0; i < x.length; i += 128) x.set(e.block().left, i);
  return x;
}
const energy = (/** @type {Float32Array} */ x) => x.reduce((a, v) => a + v * v, 0);
/** the models that hold one pitch as they come, and the lowest key each speaks truly from. (A brass section, a chamber of strings
 * and a grand's stretched low strings are apart by design.) @type {[number, number][]} */
const TRUE = [[4, 36], [5, 36], [6, 36], [7, 36], [8, 36], [9, 36], [15, 36], [17, 36], [18, 36], [43, 36], [44, 36], [46, 36], [47, 36], [49, 36], [50, 36], [52, 48], [53, 48], [54, 48]];
const named = new Map(spl.meta.physPresets.map(p => [p.model, p.name]));
for (const [model, low] of TRUE) {
  const name = named.get(model), op = { type: 'BUILT', inst: await spl.physicalInstrument(model) };
  assert.ok(name, 'model ' + model + ' is in the library');
  for (const key of [36, 48, 60, 72, 84]) if (key >= low) {
    const x = play(op, key, 84), off = cents(x, key, model === 47 ? .5 : 1), peak = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    assert.ok(Math.abs(off) <= 5, `${name} ${key}: ${off} cents`);
    assert.ok(peak > .005 && peak < .95, `${name} ${key}: peak ${peak}`);
  }
}
// (the reed piano's harder stroke is brighter and no louder; an organ key knows no touch)
for (const p of spl.meta.physPresets) if (![44, 46, 47, 48].includes(p.model)) {
  const op = { type: 'BUILT', inst: await spl.physicalInstrument(p.model) }, dB = 10 * Math.log10(energy(play(op, 60, 118)) / energy(play(op, 60, 44)));
  assert.ok(dB > 2, `${p.name} dynamics ${dB}`);
}
for (const model of [53]) {
  const x = play({ type: 'BUILT', inst: await spl.physicalInstrument(model) }, 60, 84);
  const partial = (/** @type {number} */ h, /** @type {number} */ ms) => {
    let a = 0, b = 0;
    for (let i = 0; i < 4800; ++i) { const w = (x[ms * 48 + i] ?? 0) * (1 - Math.cos(2 * Math.PI * i / 4800)), f = 2 * Math.PI * h * 261.626 * i / 48000; a += w * Math.cos(f); b += w * Math.sin(f); }
    return 10 * Math.log10(a * a + b * b);
  };
  const decay = (/** @type {number} */ h) => partial(h, 520) - partial(h, 40);
  assert.ok(decay(4) < decay(1) - 3, `${named.get(model)}: its high mode goes first`);
}
console.log('Physical models are in tune, answer the touch and lose their high modes first');
