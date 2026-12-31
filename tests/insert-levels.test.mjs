// Track 0 runs a pass-through followed by a switchable zero-gain program.
// Excite the chain with one test note, with the transport stopped.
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
function render(blocks) {
  for (let i = 0; i < blocks; i++) m._s88_process(block);
  return JSON.parse(m.UTF8ToString(m._s88_status(0)));
}
const thru = { mc: 1, name: 'THRU', code: [] };
const zero = { mc: 1, name: 'ZERO', code: [
  ['KSET', 8, 0, 0, 0], ['BMULK', 2, 0, 8], ['BMULK', 3, 1, 8], ['BMOV', 0, 2, 0], ['BMOV', 1, 3, 0]
] };
for (const on of [1, 0]) {
  const inserts = [0, 1].map(prog => ({ type: 'USER', prog, on: prog ? on : 1, mix: 100 }));
  call('setSong', JSON.stringify({ v: 5, micro: [thru, zero], tracks: [{ mode: 0, patch: { ops: [{ type: 'OSC', level: 80 }] }, inserts }] }));
  render(200); // Let the insert wet mix settle before the test pulse.
  call('noteOn', 0, 60, 110);
  const status = render(60);
  const levels = status.mix.userLevels;
  assert.equal(levels.length, 1 + on);
  const peak = levels[0][3];
  assert(peak > 0);
  assert.deepEqual(levels[0], [0, 0, 0, peak, peak]);
  if (on) assert.deepEqual(levels[1], [0, 1, 1, peak, 0]);
  assert.equal(status.meters[0] > 0.0001, !on);
  call('noteOff', 0, 60);
  const quiet = render(1800);
  assert(quiet.meters[0] < 0.0001);
  assert(quiet.mix.userLevels.every(row => row[3] === 0 && row[4] === 0));
}
console.log('Insert peaks agree with pass-through, zero gain, bypass and silence.');
