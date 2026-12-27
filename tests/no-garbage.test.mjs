// What a block leaves behind on the sound's own threads: nothing (docs/REST.md). A rest for the collector there is a click. The
// worklet's copier and the engine's processor are run in this realm, as many blocks as a minute has, and the heap is measured before
// and after, less what the same loop leaves with a processor that does nothing. What may be left are numbers: V8 puts one that is no
// whole number in 16 bytes when a clock is read or it goes from one function to another. (Safari's engine has them in the value itself.)
// So: one clock in the copier; four and what is made of them in the engine's. An object or a view more a block is over the budget.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import v8 from 'node:v8';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const me = fileURLToPath(import.meta.url), BLOCKS = 22500;
if (!process.argv.includes('here')) { // (a young heap large enough that nothing is collected while it is measured)
  const r = spawnSync(process.execPath, ['--expose-gc', '--max-semi-space-size=256', '--min-semi-space-size=256', me, 'here'], { stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
const G = globalThis, require = createRequire(import.meta.url), ui = f => new URL('../ui/' + f, import.meta.url), run = f => vm.runInThisContext(readFileSync(ui(f), 'utf8'), { filename: f });
const dir = resolve(process.env.S88_ENGINE_DIR || 'ui', 's88engine'), wasmBinary = readFileSync(dir + '.wasm'), m = await require(dir + '.js')({ wasmBinary, print() {}, printErr() {} });
/** @type {any} */ let Made;
G.AudioWorkletProcessor = class { constructor() { this.port = { onmessage: null, postMessage() {} }; } };
G.registerProcessor = (_, c) => { Made = c; }; G.sampleRate = 48000; G.currentFrame = 0; G.currentTime = 0; G.S88Engine = { of: async () => m };
const out = [[new Float32Array(128), new Float32Array(128)]], none = [[]];
/** bytes a block leaves */
function left(p, before = () => {}, blocks = BLOCKS) {
  const go = n => { for (let k = 0; k < n; ++k) { before(); p.process(none, out); G.currentFrame += 128; } };
  go(6000); G.gc(); G.gc();
  const was = v8.getHeapStatistics().used_heap_size; go(blocks); return (v8.getHeapStatistics().used_heap_size - was) / blocks;
}
// (V8 now and then makes its own code anew while it is measured, which adds and never takes away: the least of three. What a block leaves, it leaves each time)
const least = (most, of) => { let x = of(); for (let k = 0; k < 2 && x > most; ++k) x = Math.min(x, of()); return x; };
const nothing = Math.min(...[1, 2, 3].map(() => left({ process() { return true; } }))), said = [];
const none1 = (name, of, most) => { const x = least(nothing + most, of); said.push(name + ' ' + Math.max(0, x - nothing).toFixed(1)); if (process.env.PRINT) return console.log(said.at(-1)); assert.ok(x - nothing <= most, `${name}: ${(x - nothing).toFixed(1)} bytes a block, and at most ${most} may be`); };

run('sound-ahead.js');
{ // the copier
  const sab = new SharedArrayBuffer(128 + 288 * 1024), H = new Int32Array(sab, 0, 16), p = new Made({ processorOptions: { sab } });
  none1('the copier', () => left(p, () => { H[0] = H[1] + 8; }), 20);
}
run('status.js'); run('clockin.js'); run('worklet.js');
const song = readFileSync(ui('songs/river.json'), 'utf8');
for (const [name, options] of [['the engine ahead', { ahead: true }], ['the engine in the worklet', { turns: true }]]) {
  const p = new Made({ processorOptions: { program: null, status: new SharedArrayBuffer(G.S88Status.bytes), ...options } }); await new Promise(f => setTimeout(f, 50));
  const call = (cmd, ...args) => p.port.onmessage({ data: { type: 'call', cmd, args } });
  call('setSong', song); call('play');
  none1(name, () => left(p), 150);
  call('stop');
}
console.log('ok   bytes left by a block: ' + said.join(', '));
process.exit(0);
