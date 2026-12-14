// Measure isolated key strikes on the factory piano patches through the shipped WASM engine.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const engine = createRequire(import.meta.url)('../ui/s88engine.js');
const m = await engine({ wasmBinary: readFileSync(new URL('../ui/s88engine.wasm', import.meta.url)) });
const block = 128;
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
const read = file => readFileSync(new URL('../ui/' + file, import.meta.url));
const samples = read('samples.wav'), data = m._malloc(samples.length), info = str(read('samples.json').toString());
m.HEAPU8.set(samples, data);
m._s88_load_library(info, data, samples.length);
m._free(data); m._free(info);
const patches = JSON.parse(read('presets/patches.json'));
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
for (const name of ['GRAND PIANO', 'CONCERT GRAND']) {
  const { patch } = patches.find(p => p.name === name);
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
    if (name === 'CONCERT GRAND') {
      assert(span > 9);
      const decay = levels[3][0] - levels[3][1];
      if (key <= 36) assert(decay < 12);
      if (key >= 84) assert(decay > 30);
    }
    console.log(name, key, span.toFixed(1), 'dB dynamic span');
  }
}
