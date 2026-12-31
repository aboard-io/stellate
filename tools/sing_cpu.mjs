// The singing voice's CPU in WebAssembly (ui/s88engine.wasm, as the browser runs it), per engine (spec 21): a POLY track
// holding an 8-note chord ("ah"), 1 and 4 singers a voice, 4 s, block 128, best of 3, % of one core. A chip budget prices
// the engines from these (and build/s88sing cpu, the native numbers).
//   node tools/sing_cpu.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
const require = createRequire(import.meta.url);
const S88Engine = require(ui('s88engine.js'));
const wasmBinary = readFileSync(ui('s88engine.wasm'));
const sr = 48000, block = 128, secs = 4;
const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(sr, block);
const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return JSON.parse(r); };

console.log(`WASM CPU of the singing voice: an 8-note chord held, ${secs} s, % of one core (best of 3), block ${block}`);
for (const [e, name] of [[0, 'KLATT'], [1, 'TUBE'], [2, 'FOF']]) for (const singers of [1, 4]) {
  const notes = [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ s: 0, n: 48 + k * 3, l: 64, v: 100 }));
  const song = { v: 5, name: 'CPU', bpm: 120, tracks: [{ name: 'V', mode: 0, level: 80, lyric: 'ah', patch: { name: 'V', algo: 11, filter: 0, speech: { rate: 100, size: 100, vib: 30, glide: 35 },
    ops: [{ type: 'VOICE', level: 100, choir: singers, harmony: 0, engine: e, env: { a: 20, d: 500, s: 100, r: 300 } }] }, patterns: [{ name: 'A', len: 64, notes }] }] };
  let best = 1e9;
  for (let rep = 0; rep < 3; ++rep) {
    call('setSong', JSON.stringify(song), 1); call('allOff'); call('play');
    for (let n = 0; n < 0.3 * sr; n += block) m._s88_process(block);
    const t0 = process.hrtime.bigint();
    for (let n = 0; n < secs * sr; n += block) m._s88_process(block);
    best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e9 / secs);
    call('stop');
    for (let n = 0; n < 200; ++n) m._s88_process(block);
  }
  console.log(`   ${name.padEnd(6)} 8 voices x ${singers} singer${singers > 1 ? 's' : ' '} ${(best * 100).toFixed(2).padStart(6)}%  (${(best * 100 / (8 * singers)).toFixed(3)}% a singer)`);
  console.log(`M cpu.wasm.sing.${name}.${singers} ${(best * 100).toFixed(3)}`);
}
