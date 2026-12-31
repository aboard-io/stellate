// S88_ENGINE_DIR=build/engine node tests/digital-bass.mjs > build/digital-bass.json
// Exact stereo samples through release, including the first 80 ms. Requires the pre-migration revision in local history.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import bank from '../ui/presets/patches.json' with { type: 'json' };
import { engine } from './room/sound.mjs';
import { loudness } from './room/open.mjs';
import { fft, onsetAndAttack } from '../tools/piano_measure.mjs';

const rate = 48000;
const edges = [31.25, 62.5, 80, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 5000, 6000, 8000];
const source = 'df124f310^:ui/presets/patches.json';
/** @type {{name: string, patch: {ops: {type: string}[]}}[]} */
const old = JSON.parse(execFileSync('git', ['show', source], { encoding: 'utf8', maxBuffer: 8 << 20 }));
const before = old.find(p => p.name === 'Digital bass, 4-op')?.patch;
const after = bank.find(p => p.name === 'Digital bass, 6-op')?.patch;
assert.ok(before && after && before.ops[0]?.type === 'FM4' && after.ops?.[0]?.type === 'FM6');

// Hann over the whole hold, zero padded to the next power of two.
// Compare absolute power in every band, including very quiet harmonics.
/** @param {Float32Array} x */
function spectrum(x) {
  const n = 2 ** Math.ceil(Math.log2(x.length)), re = new Float64Array(n), im = new Float64Array(n);
  x.forEach((v, i) => { re[i] = v * (.5 - .5 * Math.cos(2 * Math.PI * i / x.length)); });
  fft(re, im);
  let k = 1;
  return edges.map(hz => {
    let sum = 0;
    for (; k * rate / n <= hz; k++) sum += (re[k] ?? NaN) ** 2 + (im[k] ?? NaN) ** 2;
    return 10 * Math.log10(2 * sum / (n * x.length * .375));
  });
}

// Use one carrier period to avoid mistaking a zero crossing for decay.
// Time from peak running RMS to its last -20 dB crossing, including release.
/** @param {Float32Array} x @param {number} key */
function decayMs(x, key) {
  const period = Math.round(rate / (220 * 2 ** ((key - 69) / 12)));
  let sum = 0, peak = 0, at = 0, end = 0;
  x.forEach((v, i) => {
    sum += v * v - (x[i - period] ?? 0) ** 2;
    if (sum > peak) { peak = sum; at = i; }
    if (sum >= peak / 100) end = i;
  });
  assert.ok(end > at && end < x.length - 1);
  return (end - at) * 1000 / rate;
}

/** @param {object} patch @param {number} key @param {number} velocity @param {number} seconds */
async function measure(patch, key, velocity, seconds) {
  const e = await engine(96); // both holds are exact multiples
  const track = { mode: 0, level: 72, pan: 0, patch, sends: [0, 0, 0] };
  assert.ok(e.call('setSong', JSON.stringify({
    v: 5, name: 'Dry', seed: 1, bpm: 102, master: 85, tracks: [track],
    scenes: [{ id: 's1', name: 'A', pats: [0] }], sections: [{ scene: 's1', bars: 2 }],
    machine: { dac: 'CLEAN' }, mix: { monoBass: 0, comp: 0, tape: 0, limiter: 0, dither: 0 },
  })));
  e.render(.032);
  e.call('noteOn', 0, key, velocity);
  const hold = e.render(seconds, true);
  e.call('noteOff', 0, key);
  const tail = e.render(.5, true);
  assert.ok(hold.L && hold.R && tail.L && tail.R && hold.peak > 0);
  const left = new Float32Array([...hold.L, ...tail.L]), right = new Float32Array([...hold.R, ...tail.R]);
  const mono = left.map((v, i) => (v + (right[i] ?? NaN)) / 2);
  const held = mono.subarray(0, seconds * rate);
  const { attackMs } = onsetAndAttack(held, rate);
  assert.ok(attackMs && attackMs > 0);
  return {
    pcm: Buffer.concat([Buffer.from(left.buffer), Buffer.from(right.buffer)]),
    metrics: { bandsDb: spectrum(held), earlyDb: spectrum(held.subarray(0, .08 * rate)),
      attackMs, decayMs: decayMs(mono, key), lufs: loudness(left, right) },
  };
}

const rows = [];
for (const seconds of [.1, 1]) for (const key of [28, 36, 43, 48, 55]) for (const velocity of [40, 80, 120]) {
  const { metrics: a, pcm: ref } = await measure(before, key, velocity, seconds);
  const { metrics: b, pcm } = await measure(after, key, velocity, seconds);
  const bandDb = Math.max(...a.bandsDb.map((v, i) => Math.abs(v - (b.bandsDb[i] ?? NaN))));
  const attackPct = 100 * Math.abs(b.attackMs / a.attackMs - 1);
  const decayPct = 100 * Math.abs(b.decayMs / a.decayMs - 1);
  const lu = Math.abs(b.lufs - a.lufs);
  const earlyDb = Math.max(...a.earlyDb.map((v, i) => Math.abs(v - (b.earlyDb[i] ?? NaN))));
  const identical = pcm.equals(ref);
  const pass = identical && bandDb === 0 && earlyDb === 0 && attackPct === 0 && decayPct === 0 && lu === 0;
  rows.push({ seconds, key, velocity, before: a, after: b, identical, bandDb, earlyDb, attackPct, decayPct, lu, pass });
}
console.log(JSON.stringify({ source, edges, rows }, null, 2));
const failures = rows.filter(r => !r.pass);
assert.equal(failures.length, 0, `${failures.length} of ${rows.length} dry comparisons outside tolerance`);
