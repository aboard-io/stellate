// An isolated key is the input signal. Compare the same preset and DSP chain
// in fresh engine instances, changing just the lane in question.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = resolve(process.env.S88_ENGINE_DIR || fileURLToPath(new URL('../ui/', import.meta.url)), 's88engine');
const engine = require(base + '.js');
const wasmBinary = readFileSync(base + '.wasm');
require('../tools/genre-effects.js');
const B = require('../ui/stellate.js');
async function render(song) {
  const m = await engine({wasmBinary}), block = 128;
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
  call('setSong', JSON.stringify(song));
  call('play');
  const out = new Float32Array(48000 * 4);
  for (let i = 0; i < out.length; i += block) {
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), i);
  }
  return out;
}
for (const [genre, role, dest] of [
  ['ACID HOUSE', 1, 'RESONANCE'], ['AMBIENT', 2, 'SEND C'],
  ['DUB', 3, 'FX A P2'], ['TRANCE', 2, 'SEND A']
]) {
  const s = B.build(null, { genre, seed: 7 }), tr = s.tracks[s.band.members[role]];
  const lane = tr.patterns.flatMap(p => p.lanes).find(l => l.dst === dest);
  assert(lane);
  // Compress a long sweep to one test bar. Keep the exact endpoints,
  // including a short throw at the very end.
  lane.vals = Array.from({length: 16}, (_, i) => lane.vals[Math.round(i * (lane.vals.length - 1) / 15)]);
  tr.patterns = [{ name: 'TEST', len: 16, lanes: [lane], notes: [{ s: 0, n: 60, l: 16, p: 100, v: 90 }], mangles: [] }];
  tr.cur = 0;
  tr.follow = 'OFF';
  const song = { ...B.initSong(0), bpm: 120, buses: s.buses, tracks: [tr], scenes: [{id:'one', pats:[0]}], sections: [{scene:'one', bars:2}] };
  const on = await render(song);
  tr.patterns[0].lanes = [];
  const off = await render(song);
  const rms = (a,b) => Math.sqrt(a.reduce((sum, v, i) => sum + (v - (b ? b[i] : 0)) ** 2, 0) / a.length);
  const delta = rms(on, off);
  console.log(genre, dest, 'signal', rms(on), 'difference', delta);
  assert(rms(on) > 1e-5 && rms(off) > 1e-5 && delta > 1e-6, genre);
}
