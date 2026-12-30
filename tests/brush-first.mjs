// Timing probe for a quiet machine. Run with S88_ENGINE_DIR=build/engine node tests/brush-first.mjs.
// A fresh process per rate prevents V8 from reusing the first run's compiled code.
import assert from 'node:assert/strict';
import kits from '../ui/presets/kits.json' with { type: 'json' };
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
  /** @typedef {{
   *   HEAPU8: Uint8Array, HEAPF32: Float32Array, UTF8ToString(p: number): string,
   *   _malloc(n: number): number, _free(p: number): void, _s88_call(a: number, b: number): number,
   *   _s88_init(rate: number, frames: number): void, _s88_process(n: number): void,
   *   _s88_midi(port: number, status: number, key: number, velocity: number): void, _s88_out_left(): number
   * }} BrushEngine */
  /** @param {unknown} factory @returns {factory is (options: {wasmBinary: Buffer, print(): void}) => Promise<BrushEngine>} */
  function isFactory(factory) { return typeof factory === 'function' && 'of' in factory; }
  const create = require(resolve(dir, 's88engine.js'));
  assert.ok(isFactory(create));
  const engine = await create({ wasmBinary, print() {} });
  const patch = kits.find(k => k.name === 'Jazz kit, model')?.kit.find(p => p.name === 'BRUSH SNARE');
  assert.ok(patch);
  const op = patch.ops?.[0];
  assert.ok(op && 'inst' in op && op.inst);
  const set = op.inst.parts[1]?.set;
  assert.ok(set && 'program' in set);
  assert.equal(set.program, 163);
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
    for (let j = 0; j < frames; ++j) peak = Math.max(peak, Math.abs(engine.HEAPF32[at + j] ?? NaN));
    engine._s88_process(frames);
  }
  assert.ok(Number.isFinite(peak) && peak > 1e-4, 'first hit must be audible');
}
