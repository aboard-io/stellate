// The demo songs' CPU in WebAssembly (ui/s88engine.wasm, as the browser runs it), to set beside s88measure's native
// numbers: 10 s of each song from the start, block 128, best of 3, as % of one core. Prints "M cpu.wasm.<song> <pct>".
//   node tests/s88measure.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { banks } from './banks.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
const S88Engine = require(ui('s88engine.js'));
const wasmBinary = readFileSync(ui('s88engine.wasm'));
const sr = 48000, block = 128, secs = 10;

const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(sr, block);
banks(m, S88Engine);
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };

const songs = ['river', 'acid-jam', 'band-acid-house', 'band-afrobeat', 'band-bossa', 'band-jazz', 'chant-beat', 'choir', 'euclid', 'trance-gate'];
let total = 0;
console.log(`WASM CPU of the demo songs: ${secs} s from the start, % of one core (best of 3), block ${block}`);
for (const s of songs) {
  const js = readFileSync(ui(`songs/${s}.json`), 'utf8');
  let best = 1e9;
  for (let rep = 0; rep < 3; ++rep) {
    call('setSong', js);
    call('allOff');
    call('play');
    const t0 = process.hrtime.bigint();
    for (let n = 0; n < secs * sr; n += block) m._s88_process(block);
    best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e9 / secs);
    call('stop');
    for (let n = 0; n < 200; ++n) m._s88_process(block);
  }
  total += best;
  console.log(`   ${s.padEnd(16)} ${(best * 100).toFixed(2).padStart(6)}%`);
  console.log(`M cpu.wasm.${s} ${(best * 100).toFixed(3)}`);
}
console.log(`   ${'all'.padEnd(16)} ${(total * 100).toFixed(2).padStart(6)}%`);
console.log(`M cpu.wasm.all ${(total * 100).toFixed(3)}`);
