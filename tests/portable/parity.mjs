// The module's sound beside the browser's engine, which is another build of the same source for another machine:
//   node tests/portable/parity.mjs RAW BANK     RAW is what `portable_host ... --raw` wrote: 16-bit stereo; BANK is bank.txt
// Both play the tune in tests/portable/host.cpp. Where the engine is under 0.9 the two may differ by 1 of 32767, the rounding;
// over that the module bends the sound to keep it from full scale.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const ROOT = path.resolve(import.meta.dirname, '../..'), [raw, bank] = process.argv.slice(2);
const engine = createRequire(import.meta.url)(path.join(ROOT, 'ui/s88engine.js'));
assert(raw && bank && typeof engine === 'function');
const e = await engine({ wasmBinary: fs.readFileSync(path.join(ROOT, 'ui/s88engine.wasm')), print() {}, printErr() {} });
const text = (/** @type {string} */ s) => { const b = Buffer.from(s + '\0'), p = e._malloc(b.length); e.HEAPU8.set(b, p); return p; };
const source = fs.readFileSync(path.join(import.meta.dirname, 'host.cpp'), 'utf8');
const tune = [...source.match(/TUNE\[\]\[4\] = \{([\s\S]*?)\};/)?.[1]?.matchAll(/\{ (\d+), 0x(\w+), (\d+), (\d+) \}/g) ?? []]
  .map(m => /** @type {const} */ ([Number(m[1]), parseInt(String(m[2]), 16), Number(m[3]), Number(m[4])]));
const heard = fs.readFileSync(raw), mine = new Int16Array(heard.buffer, heard.byteOffset, heard.length / 2);
if (!tune.length || !mine.some(Boolean)) throw new Error('nothing to compare');

e._s88_init(44100, 128);
const song = JSON.parse(fs.readFileSync(bank, 'utf8').split('\n')[0] ?? '').song;
e._s88_call(text('setSong'), text(JSON.stringify([JSON.stringify(song)])));
let most = 0, over = 0;
for (let b = 0; b < mine.length / 256; ++b) {
  for (const [at, status, note, velocity] of tune) if (at === b) e._s88_midi(0, status, note, velocity);
  e._s88_process(128);
  [e._s88_out_left(), e._s88_out_right()].forEach((p, c) => {
    /** @type {Float32Array} */
    const x = e.HEAPF32.subarray(p >> 2, (p >> 2) + 128);
    x.forEach((v, i) => { if (Math.abs(v) < 0.9) most = Math.max(most, Math.abs(v * 32767 - Number(mine[b * 256 + 2 * i + c]))); else ++over; });
  });
}
console.log(`${most <= 1 ? 'ok  ' : 'FAIL'} beside the browser's engine: ${most.toFixed(2)} of 32767 apart at most (${over} samples over 0.9 left out)`);
process.exit(most <= 1 ? 0 : 1);
