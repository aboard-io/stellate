// A fast passage on a struck or a plucked model: every note let go rings on under those after it, and when there are more than the
// engine has strings for, the quietest fades out before its string is wanted. None is ever stopped dead, which is a click
// (src/stellate88/Room.cpp: roomFor, spareMems). A click is a burst above 6 kHz four times as high as the 12 ms either side of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { resonator } from '../tools/instruments/resonator.mjs';

const require = createRequire(import.meta.url), offline = require('../tools/spl-engine.js'), RATE = 48000, MS = RATE / 1000;
const all = JSON.parse(fs.readFileSync(new URL('../ui/presets/patches.json', import.meta.url), 'utf8'));
const named = n => { const p = (all.patches || all).find(q => q.name === n); assert.ok(p, n); return structuredClone(p.patch || p); };

/** @param {any} patch @param {number[][]} notes step, key, length @param {number} secs */
async function play(patch, notes, secs) {
  const e = await offline(RATE), x = new Float32Array(Math.floor(secs * RATE / 128) * 128);
  e.call('setSong', JSON.stringify({
    v: 5, name: 'T', bpm: 160, seed: 7, tracks: [{ name: 'P', mode: 0, level: 74, patch, patterns: [{ name: 'A', len: 128, notes: notes.map(([s, n, l]) => ({ s, n, l, v: 60 })) }] }],
    scenes: [{ id: 's', name: 'S', pats: [0] }], sections: [{ scene: 's', bars: 8 }],
  }));
  e.call('transport', { mode: 'SONG' }); e.call('play');
  let most = 0;
  for (let i = 0; i < x.length; i += 128) { const [l, r] = e.process(128); for (let k = 0; k < 128; ++k) x[i + k] = (l[k] + r[k]) / 2; if (i % 1280 === 0) most = Math.max(most, e.status().voices); }
  return { x, most, stolen: e.status().stolen[0] };
}
/** @param {Float32Array} x */
function clicks(x) {
  const y = Float64Array.from(x); let sum = 0;
  for (const v of x) sum += v * v;
  for (const q of [.5412, 1.3066]) { // (a Butterworth high-pass, 24 dB an octave)
    const w = 2 * Math.PI * 6000 / RATE, c = Math.cos(w), a = Math.sin(w) / 2 / q; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; ++i) { const v = y[i], o = ((1 + c) / 2 * (v - 2 * x1 + x2) + 2 * c * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
  }
  const p = Array.from({ length: Math.floor(y.length / MS) }, (_, i) => y.subarray(i * MS, (i + 1) * MS).reduce((a, v) => Math.max(a, Math.abs(v)), 0)), floor = Math.sqrt(sum / x.length) * 0.08;
  let n = 0;
  for (let i = 12; i < p.length - 12; ++i) {
    if (p[i] < floor || p[i] < p[i - 1] || p[i] < p[i + 1]) continue; // (22 dB under the music, at least)
    const near = [...p.slice(i - 12, i - 1), ...p.slice(i + 2, i + 13)].sort((a, b) => a - b);
    if (p[i] > 4 * near[11]) ++n;
  }
  return n;
}
// sixteenths at 160 in the right hand, triplets under them
const two = []; for (let i = 0; i < 128; ++i) two.push([i, 61 + [0, 3, 7, 12, 15, 12, 7, 3][i % 8] + (i >> 3) % 5, 1]);
for (let i = 0; i < 96; ++i) two.push([i * 4 / 3, 37 + [0, 7, 12, 16, 12, 7][i % 6] + (i >> 4) % 3, 1.3]);

// (a harp's own plucks at the top have an edge, alone too: a few of them count)
for (const [name, own] of /** @type {[string, number][]} */ ([['Grand piano, model', 0], ['Harp, model', 8]]))
  test('two fast hands: ' + name, async t => {
    const { x, most, stolen } = await play(named(name), two, 12), n = clicks(x);
    t.diagnostic(`${n} clicks, ${stolen} notes stopped, ${most} at once`);
    assert.ok(n <= own, 'clicks'); assert.equal(stolen, 0, 'there is a string for every note');
  });

test('more notes than there are strings for', async t => {
  const patch = resonator(named('Grand piano, model')), chords = [];
  for (let k = 1; k < 4; ++k) patch.ops[k] = { ...patch.ops[0], level: 60 };
  patch.algo = 7; // (four pianos side by side in every note)
  for (let i = 0; i < 128; i += 2) for (const n of [0, 4, 7, 12, 16, 19]) chords.push([i, 40 + n + i * 5 % 24, 2]);
  const { x, stolen } = await play(patch, chords, 12), n = clicks(x);
  t.diagnostic(`${n} clicks, ${stolen} notes gave way`);
  assert.ok(stolen > 50, 'notes do give way'); assert.equal(n, 0, 'and none of them clicks');
});
