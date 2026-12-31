// Tests for S88MicroWasm (ui/os/core/micro-wasm.js) and tools/micro_to_cpp.mjs --check.
// Verifies sample-accurate agreement against S88Micro.machine across gain/pan, waveshaper,
// biquad LP/HP, SVF, stereo echo, chorus, SAMPLE feedback regions, and factory PORTED programs,
// in both scalar and v128 SIMD128 modes.
//   node tests/micro-wasm.test.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { programs as archived } from '../tools/micro-programs.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ui = f => join(root, 'ui', f);
let failures = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) ++failures; };

const ctx = {
  console, Math, Number, Object, Array, Map, Set, String, Error, JSON,
  Float32Array, Float64Array, Uint8Array, Int32Array, ArrayBuffer, DataView,
  WebAssembly,
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(ui('os/core/micro.js'), 'utf8'), ctx);
vm.runInContext(readFileSync(ui('os/core/micro-frame.js'), 'utf8'), ctx);
vm.runInContext(readFileSync(ui('os/core/micro-ported.js'), 'utf8'), ctx);
vm.runInContext(readFileSync(ui('os/core/micro-wasm.js'), 'utf8'), ctx);

const MC = ctx.S88Micro;
const MW = ctx.S88MicroWasm;
const SR = 48000;

function makeSignal(n, seed = 1337) {
  let s = seed >>> 0;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; ++i) {
    const t = i / SR;
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const nz = ((s >>> 8) / (1 << 23) - 1) * 0.15;
    L[i] = Math.fround(0.35 * Math.sin(2 * Math.PI * 220 * t) + 0.18 * Math.sin(2 * Math.PI * 523.25 * t) + nz);
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const nz2 = ((s >>> 8) / (1 << 23) - 1) * 0.15;
    R[i] = Math.fround(0.3 * Math.sin(2 * Math.PI * 330 * t) + 0.2 * Math.sin(2 * Math.PI * 440 * t) + nz2);
  }
  return { L, R };
}

function compareProg(name, prog, knobs, opts = {}) {
  const n = opts.n || 1025; // deliberately non-multiple of 64 to test chunk tails & SIMD tails
  const sig = makeSignal(n, opts.seed || 2026);
  const bpm = opts.bpm || 124;
  const pos16 = opts.pos16 || 3.25;
  const inc16 = bpm / 15 / SR;
  const tol = opts.tol != null ? opts.tol : 1e-6;
  const simd = !!opts.simd;

  if (!MW.canCompile(prog)) {
    check(false, `${name} (${simd ? 'simd' : 'scalar'}): canCompile returned false`);
    return;
  }
  const ref = MC.machine(prog, SR).run(sig.L, sig.R, knobs, bpm, pos16, inc16);
  const mod = MW.compile(prog, SR, { simd });
  check(mod.wasmBytes instanceof Uint8Array && WebAssembly.validate(mod.wasmBytes),
    `${name} (${simd ? 'simd' : 'scalar'}): emits valid .wasm (${mod.wasmBytes.length} bytes${simd ? `, simdUsed=${mod.simdUsed}` : ''})`);
  if (simd) check(mod.simdUsed === true, `${name} (simd): SIMD128 module validated and enabled`);

  const outL = new Float32Array(n), outR = new Float32Array(n);
  mod.run(sig.L, sig.R, outL, outR, n, knobs, bpm, pos16, inc16);

  let maxErr = 0, worstAt = -1;
  for (let i = 0; i < n; ++i) {
    const eL = Math.abs(outL[i] - ref.L[i]);
    const eR = Math.abs(outR[i] - ref.R[i]);
    const e = Math.max(eL, eR);
    if (!Number.isFinite(outL[i]) || !Number.isFinite(outR[i]) || !Number.isFinite(e)) {
      maxErr = Infinity; worstAt = i; break;
    }
    if (e > maxErr) { maxErr = e; worstAt = i; }
  }
  check(maxErr <= tol,
    `${name} (${simd ? 'simd' : 'scalar'}): maxErr=${maxErr.toExponential(3)} (tol ${tol.toExponential(1)})` +
    (worstAt >= 0 && maxErr > tol ? ` at ${worstAt}: got [${outL[worstAt]}, ${outR[worstAt]}] ref [${ref.L[worstAt]}, ${ref.R[worstAt]}]` : ''));

  // Test reset() restores identical output
  mod.reset();
  const outL2 = new Float32Array(n), outR2 = new Float32Array(n);
  mod.run(sig.L, sig.R, outL2, outR2, n, knobs, bpm, pos16, inc16);
  let exactReset = true;
  for (let i = 0; i < n; ++i) if (outL2[i] !== outL[i] || outR2[i] !== outR[i]) { exactReset = false; break; }
  check(exactReset, `${name} (${simd ? 'simd' : 'scalar'}): reset() replays bit-identically`);

  // Test in-place (inL === outL, inR === outR)
  if (opts.testInPlace) {
    mod.reset();
    const ipL = sig.L.slice(), ipR = sig.R.slice();
    mod.run(ipL, ipR, ipL, ipR, n, knobs, bpm, pos16, inc16);
    let ipOk = true;
    for (let i = 0; i < n; ++i) if (ipL[i] !== outL[i] || ipR[i] !== outR[i]) { ipOk = false; break; }
    check(ipOk, `${name} (${simd ? 'simd' : 'scalar'}): in-place run matches out-of-place bit-identically`);
  }
}

// 1. Gain / Pan
const gainPanProg = {
  mc: 4, name: 'GAINPAN', lines: [],
  init: new Array(16).fill(0),
  code: [
    ['KSET', 8, 0, 0, 1.0],
    ['KSUB', 9, 8, 1],        // 1 - pan
    ['KMUL', 10, 0, 9],       // gL = gain * (1 - pan)
    ['KMUL', 11, 0, 1],       // gR = gain * pan
    ['BMULK', 2, 0, 10],
    ['BMULK', 3, 1, 11],
    ['BCLIP', 0, 2, 0, 0.95],
    ['BCLIP', 1, 3, 0, 0.95],
  ],
};

// 2. Waveshaper (BTANH, BSAT, BCLIP, BABS, BADD, BSUB, BMUL)
const shaperProg = {
  mc: 4, name: 'SHAPER', lines: [],
  init: new Array(16).fill(0),
  code: [
    ['BMULI', 2, 0, 0, 3.5],
    ['BTANH', 3, 2],
    ['BMULI', 4, 1, 0, 2.5],
    ['BSAT', 5, 4],
    ['BABS', 6, 3],
    ['BMAX', 7, 3, 5],
    ['BMIN', 8, 6, 7],
    ['BADD', 0, 3, 8],
    ['BSUB', 1, 5, 8],
    ['BMULK', 0, 0, 0],
    ['BADDK', 1, 1, 1],
    ['BCLIP', 0, 0, 0, 1.0],
    ['BCLIP', 1, 1, 0, 1.0],
  ],
};

// 3. Biquad LP + HP
const biquadProg = {
  mc: 4, name: 'BIQUAD', lines: [],
  init: new Array(16).fill(0),
  code: [
    ['KMULI', 8, 0, 0, 3000], ['KADDI', 8, 8, 0, 200],
    ['KMULI', 9, 1, 0, 1500], ['KADDI', 9, 9, 0, 100],
    ['QLP', 0, 8, 0, 0.9],
    ['QHP', 1, 9, 0, 0.707],
    ['BQ', 2, 0, 0, 0],
    ['BQ', 3, 1, 0, 1],
    ['BQ', 0, 2, 1, 0],
    ['BQ', 1, 3, 1, 1],
  ],
};

// 4. SVF (low/band/high/notch/morph)
const svfProg = {
  mc: 4, name: 'SVF_TEST', lines: [],
  init: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.35, 0, 0, 0.75],
  code: [
    ['KMULI', 8, 0, 0, 2500], ['KADDI', 8, 8, 0, 150],
    ['BK', 4, 8], ['BK', 5, 1],
    ['BSVF', 0, 0, 16, 4 + 16 * 5 + 256 * 0],           // low, nonlinear
    ['BSVF', 1, 1, 19, 4 + 16 * 5 + 256 * 4 + 2048],    // morph, clean
  ],
};

// 5. Stereo Echo (DTAP, DWRITE, BLAG, BCLIP)
const stereoEchoProg = {
  mc: 4, name: 'STEREO_ECHO', lines: [0.5, 0.5],
  init: new Array(24).fill(0),
  code: [
    ['KMULI', 8, 0, 0, 0.04], ['KADDI', 8, 8, 0, 0.005], ['KMUL', 8, 8, 4],
    ['KMULI', 9, 0, 0, 0.06], ['KADDI', 9, 9, 0, 0.008], ['KMUL', 9, 9, 4],
    ['BK', 4, 8], ['BK', 5, 9],
    ['DTAP', 6, 4, 0], ['DTAP', 7, 5, 1],
    ['BLAG', 6, 6, 16, 0.25], ['BLAG', 7, 7, 17, 0.25],
    ['BMULK', 8, 6, 1], ['BMULK', 9, 7, 1],
    ['BADD', 8, 0, 8], ['BADD', 9, 1, 9],
    ['BCLIP', 8, 8, 0, 2.0], ['BCLIP', 9, 9, 0, 2.0],
    ['DWRITE', 0, 8], ['DWRITE', 1, 9],
    ['BMULK', 10, 6, 2], ['BMULK', 11, 7, 2],
    ['BADD', 0, 0, 10], ['BADD', 1, 1, 11],
  ],
};

// 6. Chorus (BPHASE, BSIN, DTAP, DWRITE)
const chorusProg = {
  mc: 4, name: 'CHORUS', lines: [0.05, 0.05],
  init: new Array(24).fill(0),
  code: [
    ['KSET', 8, 0, 0, 1.8 / SR],
    ['BPHASE', 4, 16, 8],
    ['BSIN', 5, 4],
    ['BADDI', 6, 4, 0, 0.25],
    ['BSIN', 6, 6],
    ['BMULI', 5, 5, 0, 60], ['BADDI', 5, 5, 0, 480],
    ['BMULI', 6, 6, 0, 60], ['BADDI', 6, 6, 0, 520],
    ['DTAP', 7, 5, 0], ['DTAP', 8, 6, 1],
    ['DWRITE', 0, 0], ['DWRITE', 1, 1],
    ['BMULK', 7, 7, 0], ['BMULK', 8, 8, 0],
    ['BADD', 0, 0, 7], ['BADD', 1, 1, 8],
  ],
};

// 7. SAMPLE feedback loop
const sampleFbProg = {
  mc: 4, name: 'SAMPLE_FB', lines: [],
  init: new Array(16).fill(0),
  code: [
    ['SAMPLE', 0],
    ['BMULI', 2, 2, 0, 0.85],
    ['BADD', 2, 2, 0],
    ['BMULI', 3, 3, 0, 0.75],
    ['BADD', 3, 3, 1],
    ['BTANH', 0, 2],
    ['BTANH', 1, 3],
    ['END', 0],
  ],
};

// Test both scalar and SIMD128 modes across all 7 custom programs
for (const simd of [false, true]) {
  compareProg('gain/pan', gainPanProg, [80, 35, 50, 50], { simd, testInPlace: true, tol: 0 });
  compareProg('waveshaper', shaperProg, [65, 20, 50, 50], { simd, testInPlace: true, tol: 1e-6 });
  compareProg('biquad LP/HP', biquadProg, [45, 30, 50, 50], { simd, tol: 1e-6 });
  compareProg('SVF low/morph', svfProg, [55, 65, 50, 50], { simd, tol: 1e-6 });
  compareProg('stereo echo', stereoEchoProg, [50, 60, 70, 50], { simd, tol: 1e-6, n: 2050 });
  compareProg('chorus', chorusProg, [55, 50, 50, 50], { simd, tol: 1e-6, n: 1500 });
  compareProg('SAMPLE feedback', sampleFbProg, [50, 50, 50, 50], { simd, tol: 1e-6 });
}

// 8. Factory S88Micro.PORTED programs sweep (every program where canCompile(p) is true!)
const programs = { ...archived(true), ...MC.PORTED };
const portedNames = Object.keys(programs);
let portedCount = 0;
for (const nm of portedNames) {
  const p = programs[nm];
  if (!MW.canCompile(p)) continue;
  ++portedCount;
  compareProg(`PORTED:${nm}`, p, p.defaults, { simd: portedCount % 2 === 0, tol: 2e-5, n: 1024 });
}
check(portedCount >= 20, `S88MicroWasm compiles ${portedCount}/${portedNames.length} factory PORTED programs`);

// 9. Unsupported ops cleanly rejected by canCompile()
check(!MW.canCompile({ mc: 3, frames: [256], code: [['FFT', 0, 0]] }), 'canCompile rejects FFT');
check(!MW.canCompile({ mc: 2, code: [['KSET', 8, 0, 0, 100], ['KSET', 9, 0, 0, 1000], ['KSET', 10, 0, 0, 2], ['VBANK', 0, 0, 8, 4]] }), 'canCompile rejects VBANK');
check(!MW.canCompile({ mc: 1, natives: ['HALL'], code: [['NATIVE', 0, 0, 8, 0]] }), 'canCompile rejects NATIVE');

// 10. Large block > IO_CAP (5000 samples)
compareProg('large block (>4096)', stereoEchoProg, [40, 50, 60, 50], { simd: true, n: 5000, tol: 1e-6 });

// 11. tools/micro_to_cpp.mjs --check
const out = execFileSync(process.execPath, [join(root, 'tools/micro_to_cpp.mjs'), '--check'], { encoding: 'utf8' });
check(out.includes('micro_to_cpp:') && out.includes('echo') && out.includes('drive'), 'tools/micro_to_cpp.mjs --check passed: ' + out.trim());

if (failures) { console.log(failures + ' FAILED'); process.exit(1); }
console.log('all passed');
