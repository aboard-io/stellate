// Timing probe for a quiet machine. Run with S88_ENGINE_DIR=build/engine node tests/brush-first.mjs.
// A fresh process per rate prevents V8 from reusing the first run's compiled code.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rate = Number(process.argv[2]);
if (!rate) {
  for (const sr of [48000, 192000])
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), String(sr)], { stdio: 'inherit' });
} else {
  const require = createRequire(import.meta.url);
  const dir = resolve(process.env.S88_ENGINE_DIR || 'build/engine');
  const wasmBinary = readFileSync(resolve(dir, 's88engine.wasm'));
  const load = require(resolve(dir, 's88engine.js'));
  assert.ok(typeof load === 'function');
  const engine = await load({ wasmBinary, print() {} });
  const kits = require('../ui/presets/kits.json');
  assert.ok(Array.isArray(kits));
  const kit = kits.find((/** @type {{name:string}} */ k) => k.name === 'Jazz kit, model');
  assert.ok(kit);
  const patch = kit.kit.find((/** @type {{name:string}} */ p) => p.name === 'BRUSH SNARE');
  assert.ok(patch);
  const brush = patch.ops[0];
  assert.ok(brush && 'inst' in brush && brush.inst);
  const part = brush.inst.parts[1];
  assert.ok(part && 'program' in part.set);
  assert.equal(part.set.program, 163);
  const frames = 128;
  engine._s88_init(rate, frames);
  const put = (/** @type {string} */ text) => {
    const bytes = Buffer.from(text + '\0');
    const p = engine._malloc(bytes.length);
    engine.HEAPU8.set(bytes, p);
    return p;
  };
  const name = put('setSong'), args = put(JSON.stringify([{ v: 4, tracks: [{ patch, mode: 0 }] }]));
  assert.ok(JSON.parse(engine.UTF8ToString(engine._s88_call(name, args))));
  engine._free(name);
  engine._free(args);
  engine._s88_process(frames); // adopt the song with no keys held
  const start = performance.now();
  engine._s88_midi(0, 0x90, 60, 103);
  engine._s88_process(frames);
  const elapsed = performance.now() - start, limit = 1000 * frames / rate;
  console.log(`First brush block at ${rate} Hz took ${elapsed.toFixed(3)} ms of ${limit.toFixed(3)} ms`);
  assert.ok(elapsed < limit, 'first strike exceeded the audio block budget');
  let peak = 0;
  for (let i = 0; i < 24; ++i) {
    const at = engine._s88_out_left() >>> 2;
    for (let j = 0; j < frames; ++j) peak = Math.max(peak, Math.abs(engine.HEAPF32[at+j]));
    engine._s88_process(frames);
  }
  assert.ok(Number.isFinite(peak) && peak > 1e-4, 'first hit must be audible');
}
