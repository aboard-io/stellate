// Measure isolated key strikes on the factory piano patches through the shipped WASM engine.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary;

const engine = createRequire(import.meta.url)('../ui/s88engine.js');
const read = file => readFileSync(new URL('../ui/' + file, import.meta.url));
const wasmBinary = read('s88engine.wasm'), samples = read('samples.wav'), block = 128;
const patches = JSON.parse(read('presets/patches.json'));
async function piano() {
  const m = await engine({ wasmBinary });
  m._s88_init(48000, block);
  function str(s) {
    const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n);
    m.stringToUTF8(s, p, n);
    return p;
  }
  function call(cmd, ...args) {
    const a = str(cmd), b = str(JSON.stringify(args));
    m._s88_call(a, b);
    m._free(a); m._free(b);
  }
  const data = m._malloc(samples.length), info = str(read('samples.json').toString());
  m.HEAPU8.set(samples, data);
  m._s88_load_library(info, data, samples.length);
  m._free(data); m._free(info);
  return { m, call };
}
const { m, call } = await piano();
function measure(blocks) {
  let sum = 0, peak = 0;
  for (let i = 0; i < blocks; ++i) {
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    for (const x of m.HEAPF32.subarray(p, p + block)) {
      sum += x*x;
      peak = Math.max(peak, Math.abs(x));
    }
  }
  return { db: 10 * Math.log10(sum / (blocks * block)), peak };
}
for (const name of ['Grand piano, sampled', 'Layered grand, sampled']) {
  const { patch } = named(patches, name);
  for (const key of [21, 36, 60, 84, 108]) {
    const levels = [];
    for (const vel of [32, 64, 96, 127]) {
      call('setSong', JSON.stringify({ tracks: [{ patch, sends: [0, 0, 0] }] }));
      measure(50);
      call('noteOn', 0, key, vel);
      const attack = measure(75);
      measure(300);
      const tail = measure(75);
      call('noteOff', 0, key);
      measure(375);
      assert(Number.isFinite(attack.db) && attack.db > -50 && attack.peak < 1);
      assert(tail.db < attack.db && Number.isFinite(tail.db));
      levels.push([attack.db, tail.db, attack.peak].map(x => +x.toFixed(2)));
    }
    const span = levels[3][0] - levels[0][0];
    assert(levels.every(([db], i) => !i || db > levels[i - 1][0]), name + ' velocity response at ' + key);
    if (name === 'Layered grand, sampled') {
      assert(span > 9);
      const decay = levels[3][0] - levels[3][1];
      if (key <= 36) assert(decay < 12);
      if (key >= 84) assert(decay > 30);
    }
    console.log(name, key, span.toFixed(1), 'dB dynamic span, decay', (levels[3][0] - levels[3][1]).toFixed(1));
  }
}

// Hold the very same key throughout. The pedal can change the sound only
// by opening other strings. A note-off here would test ordinary sustain too.
async function strike(board, sympathy, pedal, hammerNoise = 0, key = 48) {
  const { m, call } = await piano();
  const grand = named(patches, 'Layered grand, sampled').patch;
  const patch = { ...grand, board, sympathy, hammerNoise };
  call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  m._s88_process(block);
  m._s88_midi(0, 176, 64, pedal ? 127 : 0);
  m._s88_midi(0, 144, key, 96);
  const out = new Float32Array(block * 192);
  for (let i = 0; i < out.length; i += block) {
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), i);
  }
  return out;
}
const dry = await strike(0, 0, false);
assert.deepEqual(dry, await strike(0, 0, true));
const board = await strike(32, 0, false), strings = await strike(0, 38, false);
const open = await strike(0, 38, true);
const power = a => a.reduce((s, x) => s + x*x, 0);
assert(power(dry) > 0);
function difference(name, a, b) {
  const db = 10 * Math.log10(power(a.map((x, i) => x - b[i])) / power(b));
  console.log(name, db.toFixed(1), 'dB relative to reference');
  assert(db > -55 && db < 0, name);
}
difference('board', board, dry);
difference('held strings', strings, dry);
difference('other open strings', open, strings);

// Measure the residual with pitch, samples, sends and touch held fixed.
// Its level should drop quickly while the long pitched sound continues.
const clean = await strike(32, 38, false);
const felt = await strike(32, 38, false, 56);
assert.deepEqual(felt, await strike(32, 38, false, 56));
const residual = felt.map((x, i) => x - clean[i]);
const early = power(residual.subarray(2400, 9600));
const late = power(residual.subarray(16800, 24000));
console.log('Hammer wash, 50 to 200 ms', (10 * Math.log10(early / power(clean.subarray(2400, 9600)))).toFixed(1), 'dB relative to held note');
assert(early > 10 * late && late > 0);
difference('hammer wash', felt, clean);
const treble = await strike(32, 38, false, 0, 84);
const highFelt = await strike(32, 38, false, 56, 84);
const highResidual = highFelt.map((x, i) => x - treble[i]);
// (against its own note as it is struck, the first 50 ms: a treble string dies sooner than the wash does, so over the whole
// note the ratio is the string's decay)
const struck = a => power(a.subarray(0, 2400)), drop = 10 * Math.log10(struck(residual) / struck(clean) / (struck(highResidual) / struck(treble)));
console.log('hammer wash, key 48 against key 84, as struck', drop.toFixed(1), 'dB;', (10 * Math.log10(power(residual) / power(highResidual))).toFixed(1), 'dB in all');
assert(power(highResidual) > 0 && drop > 1.5 && power(residual) > 4 * power(highResidual), 'the hammer wash recedes in the treble');
