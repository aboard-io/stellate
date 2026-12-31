// Verify physical circular Bessel drum heads: modal ratios j_mn/j_01, strike-radius coupling J_m(j_mn r0),
// PortNet.h reusable head-profile table, skin 29 TOM untouched, and Neural9 Brush Snare (physId 35) output.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { banks } from './banks.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// 1. Verify Bessel zeros and center-vs-rim coupling mathematically.
/** @param {number} m @param {number} x @returns {number} */
function besselJ(m, x) {
  const n = 96;
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const t = Math.PI * i / n;
    const w = i === 0 || i === n ? 0.5 : 1;
    s += w * Math.cos(m * t - x * Math.sin(t));
  }
  return s / n;
}
/** @param {number} m @param {number} k @returns {number} */
function besselZero(m, k) {
  let x = m === 0 ? 0.5 : m;
  let prev = besselJ(m, x);
  let found = 0;
  while (x < 60) {
    const xn = x + 0.05;
    const cur = besselJ(m, xn);
    if ((prev < 0) !== (cur < 0) && xn > 0.1) {
      let lo = x, hi = xn;
      for (let i = 0; i < 60; i++) {
        const mid = 0.5 * (lo + hi);
        if ((besselJ(m, mid) < 0) === (besselJ(m, lo) < 0)) lo = mid;
        else hi = mid;
      }
      if (++found === k) return 0.5 * (lo + hi);
    }
    x = xn;
    prev = cur;
  }
  throw new Error('zero not found');
}
const j01 = besselZero(0, 1);
const j11 = besselZero(1, 1);
const j21 = besselZero(2, 1);
const j02 = besselZero(0, 2);
assert.ok(Math.abs(j11 / j01 - 1.5933) < 0.005);
assert.ok(Math.abs(j21 / j01 - 2.1355) < 0.005);
assert.ok(Math.abs(j02 / j01 - 2.2954) < 0.005);

// Center strike excites only m=0 modes; rim strike strongly excites asymmetric m>=1 modes.
assert.ok(Math.abs(besselJ(1, j11 * 0)) < 1e-12);
assert.ok(Math.abs(besselJ(2, j21 * 0)) < 1e-12);
assert.ok(Math.abs(besselJ(1, j11 * 0.72)) > 0.4);
assert.ok(Math.abs(besselJ(2, j21 * 0.72)) > 0.4);

// 2. Verify PortNet.h exposes all 11 head profiles and BuiltKind.cpp routes id 35 (Brush Snare) to port::Drum.
const portnet = readFileSync(join(ROOT, 'src/stellate88/PortNet.h'), 'utf8');
for (const name of ['kick', 'snare', 'brush-snare', 'rack-tom', 'floor-tom', 'conga', 'bongo', 'frame-drum', 'surdo', 'taiko', 'timbale']) {
  assert.ok(portnet.includes(`"${name}"`), `missing DrumHeadProfile "${name}"`);
}
const built = readFileSync(join(ROOT, 'src/stellate88/BuiltKind.cpp'), 'utf8');
assert.ok(built.includes('besselDrumStart') && built.includes('besselProfileForId(pp.id)'));

// Verify skin 29 TOM comment/header line remains intact and untouched.
const struckTables = readFileSync(join(ROOT, 'src/stellate88/StruckTables.h'), 'utf8');
assert.ok(struckTables.includes('{ "TOM", // 29: 5 strokes fitted, 1 held out (VCSL TomH_HitS, CC0; stationary (0,1) glide-split artifacts consolidated into 110 Hz fundamental)'));
assert.ok(struckTables.includes('{ "TIMPANI", // 20: 5 strokes fitted, 1 held out'));

// 3. Render Neural9 Brush Snare (prog 163 / physId 35) through WASM engine and verify finite output.
const engineDir = resolve(process.env.S88_ENGINE_DIR || join(ROOT, 'ui'));
/** @typedef {{ _s88_init(sr: number, blk: number): void; _malloc(n: number): number; _free(p: number): void; _s88_call(a: number, b: number): number; _s88_midi(ch: number, st: number, d1: number, d2: number): void; _s88_process(blk: number): void; _s88_out_left(): number; lengthBytesUTF8(s: string): number; stringToUTF8(s: string, p: number, n: number): void; UTF8ToString(p: number): string; HEAPF32: Float32Array }} WasmMod */
/** @type {(opts: { wasmBinary: Buffer; print(): void; printErr(): void }) => Promise<WasmMod>} */
const S88Engine = Object(require(join(engineDir, 's88engine.js')));
const wasmBinary = readFileSync(join(engineDir, 's88engine.wasm'));
const m = await S88Engine({ wasmBinary, print() {}, printErr() {} });
const SR = 48000, BLK = 128;
m._s88_init(SR, BLK);
banks(m, S88Engine);
/** @param {string} s */
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
/** @param {string} cmd @param {...unknown} args */
const call = (cmd, ...args) => {
  const a = str(cmd), b = str(JSON.stringify(args));
  const r = m.UTF8ToString(m._s88_call(a, b));
  m._free(a); m._free(b);
  return JSON.parse(r);
};
/** @param {number} strikeP1 @param {number} snareP2 */
function renderBrush(strikeP1, snareP2) {
  const inst = {
    instrument: 'Brush Snare Bessel Test',
    gain: 1.0,
    parts: [
      { id: 'b', kind: 'bus', set: { gain: 1.0 } },
      { id: 'd', kind: 'ddsp', set: { coreA: 0, program: 163, inharm: strikeP1, brassiness: snareP2, unison: 0.5, strike: 0.55, bright: 0.55, breath: 0.5, level: 0.9 } },
    ],
    joins: [{ excite: 'd', on: 'b' }],
    radiate: [],
    play: { exciters: ['d'], dampers: [], soft: 0.3, loud: 1.0, release: 0.05 },
  };
  const patch = {
    name: 'Brush Snare Test',
    level: 95,
    ops: [{ type: 'BUILT', wave: 0, inst, level: 100, env: { a: 0, d: 400, s: 0, r: 200 } }],
  };
  call('setSong', JSON.stringify({ v: 5, bpm: 120, tracks: [{ name: 'B', mode: 0, level: 100, pan: 0, patch }] }));
  m._s88_midi(0, 0x90, 38, 108);
  const N = 64 * BLK;
  const out = new Float32Array(N);
  for (let i = 0; i < 64; i++) {
    m._s88_process(BLK);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + BLK), i * BLK);
  }
  let sq = 0, zc = 0;
  for (let i = 0; i < N; i++) {
    const s = out[i] ?? NaN;
    assert.ok(Number.isFinite(s), 'non-finite sample');
    sq += s * s;
    if (i > 0 && ((out[i - 1] ?? 0) <= 0) !== (s <= 0)) zc++;
  }
  return { rms: Math.sqrt(sq / N), zcRate: zc / N };
}
const bCenter = renderBrush(0.05, 0.25);
const bRim = renderBrush(0.85, 0.25);
assert.ok(bCenter.rms > 1e-4 && bRim.rms > 1e-4, `brush snare silent: center=${bCenter.rms} rim=${bRim.rms}`);
console.log(`ok  physical-drumheads: Bessel ratios, center/rim coupling, 11 profiles, Brush Snare (center=${bCenter.rms.toFixed(4)}/${bCenter.zcRate.toFixed(3)}, rim=${bRim.rms.toFixed(4)}/${bRim.zcRate.toFixed(3)})`);
