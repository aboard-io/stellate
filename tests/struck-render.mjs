// S88_ENGINE_DIR=build/keys-engine node tests/struck-render.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { engine, rms, db } from './table/harness.mjs';
import patches from '../ui/presets/patches.json' with { type: 'json' };
import models from '../tools/model-lab-voices.json' with { type: 'json' };
import gm from '../ui/os/doc/gm-table.js';

function preset(/** @type {string} */ id) {
  const entry = patches.find(x => x.patch.instrument?.id === id || x.patch.name === id);
  assert(entry, id);
  return structuredClone(entry.patch);
}
const bytes = (/** @type {Float32Array} */ a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
/** @param {object} patch */
async function start(patch, note = 60, velocity = 90) {
  const e = await engine();
  assert(e.call('setSong', JSON.stringify({ v: 5, seed: 37, tracks: [{ midiCh: 1, patch, sends: [] }],
    mix: { comp: 0, tape: 0, dither: 0, limiter: 0, glue: 0 } })));
  e.midi(144, note, velocity);
  return e;
}

// Attack, mid-note edit, restrike, pedal and release, from the pre-KEYS engine.
async function vibes() {
  const hash = createHash('sha256');
  for (const pitch of [53, 92]) {
    const patch = preset('vibraphone');
    assert(patch.instrument && 'motor' in patch.instrument.controls);
    patch.instrument.controls.motor = 65;
    const e = await start(patch, pitch);
    const take = (/** @type {number} */ seconds) => { const a = e.render(seconds); hash.update(bytes(a.L)).update(bytes(a.R)); };
    take(.31);
    assert(e.call('setValues', [[['tracks', 0, 'patch', 'instrument', 'controls', 'motor'], 0]]));
    take(.12);
    e.midi(176, 64, 127);
    e.midi(128, pitch, 0);
    e.midi(144, pitch, 100, 39);
    take(.25);
    e.midi(128, pitch, 0);
    e.midi(176, 64, 0, 75);
    take(.32);
  }
  assert.equal(hash.digest('hex'), 'e5bb7b4f505e9ddf0a937910b00a19cbd01bae5989a8499d8ea91aacd75c635b');
}
await vibes();

// Frozen before KEYS, including the separate built preparation.
for (const [id, expected] of Object.entries({
  'concert-grand': '8af23fbcb28c369febe65da4e4ac254c3b021c9f904837bacb9d93ff337fe3c0',
  'clav-keys': '206d0e3910410ed04d8f60ac083dc8776331c1fc59d06dbd223c3e889a9a7382',
  'Prepared piano, built': 'e47dda5db3f5f263d8e54e68e6ae2a15819a06875fa556996e861a9e7c3b36ff',
})) {
  const e = await engine();
  const patch = preset(id);
  assert(e.call('setSong', JSON.stringify({ v: 5, tracks: [{ midiCh: 1, patch, sends: [0, 0, 0] }],
    mix: { dither: 0, comp: 0, tape: 0, limiter: 0, glue: 0 } })));
  e.midi(144, 60, 94);
  const a = e.render(.27);
  e.midi(128, 60, 0);
  const b = e.render(.15);
  assert.equal(createHash('sha256').update(bytes(a.L)).update(bytes(a.R)).update(bytes(b.L)).update(bytes(b.R)).digest('hex'), expected, id);
}

for (const [program, id] of /** @type {const} */ ([[6, 'harpsichord'], [10, 'music-box']])) {
  // Bare mechanical instruments pluck at fixed displacement (< 4 dB across velocity).
  const bare = preset(id);
  for (const note of [60, 84]) {
    const levels = [];
    for (const v of [30, 60, 90, 115]) levels.push(db(rms((await start(bare, note, v)).render(.25))));
    const first = levels[0], last = levels.at(-1);
    assert(first !== undefined && last !== undefined && first > -80 && Math.max(...levels) - Math.min(...levels) < 4, id + ' bare ' + note);
  }
  // GM mechanical tweak (c357348b2) adds post-pluck dynamic range (~9 dB) via velocity routes.
  const patch = gm.patch(program, { patches });
  assert(!patch.mod.some((/** @type {{src:number,dst:string,amt:number}} */ m) => m.src === 5 && m.dst === 'LEVEL' && m.amt < 0));
  for (const note of [60, 84]) {
    const levels = [];
    for (const v of [30, 60, 90, 115]) levels.push(db(rms((await start(patch, note, v)).render(.25))));

    const first = levels[0], last = levels.at(-1);
    assert(first !== undefined && last !== undefined && first > -80 && last - first > 6 && last - first < 12, 'GM ' + program + ' ' + note);
    assert.deepEqual(levels, [...levels].sort((a, b) => a - b));
  }
}

/** @type {['L', 'R']} */
const channels = ['L', 'R'];
// Compare each ear to its own dry pickup over the same 4.2 Hz half turns.
// A dry side added around the microphones won't follow their phase.
for (const route of [{}, { micPair: 1, micLX: 23, micLY: 84, micRX: 76, micRY: 34 }, { opLinks: [[0, 1, 2, 25]] }]) {
  /** @type {{L:Float32Array,R:Float32Array}[]} */
  const pair = [];
  for (const cons of [0, 100]) {
    const op = { type: 'STRUCK', wave: 0, vel: 0, cons, pos: 64, posY: 64, posZ: 64, snap: 50, damp: 50, level: 100 };
    pair.push((await start({ ...route, ops: [op], filter: 0, algo: 11, player: 0 })).render(.75));
  }
  for (const c of channels) {
    const gain = (/** @type {number} */ time) => {
      const a = Math.round(time * 48000);
      const [dry, wet] = pair.map(b => Math.hypot(...b[c].subarray(a - 600, a + 600)));
      assert(wet !== undefined && dry !== undefined);
      return wet / dry;
    };
    const first = gain(.25 / 4.2), second = gain(.75 / 4.2);
    console.log(route, c, first.toFixed(3), second.toFixed(3));
    assert((first - second) * (c === 'L' ? 1 : -1) > .65);
    assert(Math.abs(first ** 2 + second ** 2 - 2) < .12);
  }
}

// A click adds an isolated step to the natural slope. Subtract the
// slope interpolated from either side and compare that excess with the
// largest normal slope within 10 ms. Start a fresh note for each knob.
function at(/** @type {number[]} */ samples, /** @type {number} */ i) {
  const x = samples[i];
  assert(x !== undefined);
  return x;
}
let worst = 0, where = '';
for (const [id, model] of Object.entries(models)) {
  if (model.type !== 'STRUCK' || id === 'clav-keys') continue;
  const patch = preset(id);
  assert(patch.instrument);
  const controls = new Map(Object.entries(patch.instrument.controls));
  for (const [key, bounds] of Object.entries(model.limits)) {
    const e = await start(patch, id === 'music-box' ? 60 : 48, 100);
    let prev = e.render(.27);
    const original = controls.get(key);
    assert(original != null, id + key);
    for (const value of [...bounds, original]) {
      assert(e.call('setValues', [[['tracks', 0, 'patch', 'instrument', 'controls', key], value]]), id + key);
      const next = e.render(.065);
      for (const channel of channels) {
        const samples = [...prev[channel].slice(-480), ...next[channel]];
        const delta = samples.slice(1).map((x, i) => x - at(samples, i));
        const slopes = delta.map(Math.abs);
        for (let i = 479; i < slopes.length - 480; ++i) {
          if (at(slopes, i) <= at(slopes, i - 1) || at(slopes, i) <= at(slopes, i + 1)) continue;
          const adjacent = Math.max(.00001, ...slopes.slice(i - 479, i), ...slopes.slice(i + 1, i + 481));
          const ratio = Math.abs(at(delta, i) - (at(delta, i - 1) + at(delta, i + 1)) * .5) / adjacent;
          if (ratio > worst) { worst = ratio; where = id + ' ' + key + ' ' + value; }
        }
      }
      prev = next;
    }
  }
}
console.log('Largest step relative to neighbouring slope', worst, where);
assert(worst < 1);
