// Compare all GUITAR models with trunk's shipped engine.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const require = createRequire(import.meta.url);


/**
 * @typedef {{
 *   _s88_init(sr: number, bs: number): void;
 *   _s88_midi(a: number, b: number, c: number, d: number): void;
 *   _s88_process(n: number): void;
 *   _s88_out_left(): number;
 *   _s88_call(a: number, b: number): number;
 *   _malloc(n: number): number;
 *   _free(p: number): void;
 *   lengthBytesUTF8(s: string): number;
 *   stringToUTF8(s: string, p: number, n: number): void;
 *   UTF8ToString(p: number): string;
 *   HEAPF32: Float32Array;
 * }} WasmMod
 * @typedef {(opts: { wasmBinary: Buffer; print(): void; printErr(): void }) => Promise<WasmMod>} EngineFactory
 * @typedef {{ m: WasmMod; call: (cmd: string, ...args: unknown[]) => unknown }} EngineHandle
 */

/** @param {unknown} v @returns {v is EngineFactory} */
function isEngineFactory(v) { return typeof v === 'function'; }

/** @param {string} dir @returns {Promise<EngineHandle>} */
async function boot(dir) {
  const S88Engine = require(join(ROOT, dir, 's88engine.js'));
  assert.ok(isEngineFactory(S88Engine), 's88engine factory missing');
  const wasmBinary = readFileSync(join(ROOT, dir, 's88engine.wasm'));
  const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
  m._s88_init(48000, 128);
  /** @param {string} s */
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  /** @param {string} cmd @param {...unknown} args */
  const call = (cmd, ...args) => {
    const a = str(cmd), b = str(JSON.stringify(args));
    const r = m.UTF8ToString(m._s88_call(a, b));
    m._free(a); m._free(b);
    return JSON.parse(r);
  };
  return { m, call };
}

/** @param {EngineHandle} eng @param {string} opType @param {number} wave @param {number} note @param {number} velocity */
function renderOne(eng, opType, wave, note, velocity) {
  const { m, call } = eng;
  const patch = {
    name: 'inv', algo: 11, filter: 0, cut: 127, res: 0, level: 90,
    ops: [
      { type: opType, wave, pos: 64, posY: 64, posZ: 0, damp: 50, snap: 50, cons: 50, level: 100, keytrack: 1, vel: 50, env: { a: 1, d: 400, s: 80, r: 200 } },
      { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' },
    ],
  };
  call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }), 1);
  m._s88_midi(0, 0xB0, 120, 0);
  m._s88_midi(0, 0xB0, 123, 0);
  for (let b = 0; b < 4; b++) m._s88_process(128);
  m._s88_midi(0, 0x90, note, velocity);
  const blocks = 120; // 0.32 s
  const out = new Float32Array(blocks * 128);
  let energy = 0;
  for (let b = 0; b < blocks; b++) {
    if (b === 80) m._s88_midi(0, 0x80, note, 0);
    m._s88_process(128);
    const pl = m._s88_out_left() >> 2;
    const sub = m.HEAPF32.subarray(pl, pl + 128);
    out.set(sub, b * 128);
    for (let i = 0; i < 128; i++) { const v = sub[i] ?? 0; energy += v * v; }
  }
  assert.ok(energy > 1e-8, `Silent render for ${opType} wave ${wave} note ${note}`);
  return Buffer.from(out.buffer);
}

const bef = await boot(process.argv[2] || 'build/pluck-trunk');
const aft = await boot('build/engine');

let checked = 0;
// Same order and seeds for both engines.
for (let w = 0; w <= 34; w++) {
  const key = [3, 4, 5, 16, 17, 18].includes(w) ? 38 : (w === 7 || w === 27 || w === 28) ? 67 : 57;
  /** @type {readonly [number, number][]} */
  const strikes = [[key, 96], [key - 3, 50], [key + 7, 120]];
  for (const [note, velocity] of strikes) {
    const a = renderOne(bef, 'GUITAR', w, note, velocity);
    const b = renderOne(aft, 'GUITAR', w, note, velocity);
    assert.ok(a.equals(b), `GUITAR model ${w} changed at ${note}/${velocity}`);
    checked++;
  }
}

console.log(`ok bit-for-bit invariance across ${checked} strikes of 35 GUITAR models`);
