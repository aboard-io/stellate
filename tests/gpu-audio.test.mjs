// Tests for S88GpuAudio (ui/os/host/gpu-audio.js):
// WGSL compute shader generation and CPU-fallback accuracy for modal resonator banks and convolution.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S88GpuAudio = require('../ui/os/host/gpu-audio.js');

// Registration on globalThis
assert.equal(globalThis.S88GpuAudio, S88GpuAudio, 'registers S88GpuAudio on globalThis');
assert.equal(typeof S88GpuAudio.isAvailable, 'function');
assert.equal(typeof S88GpuAudio.info, 'function');
assert.equal(typeof S88GpuAudio.wgslModalShader, 'function');
assert.equal(typeof S88GpuAudio.wgslConvolveShader, 'function');
assert.equal(typeof S88GpuAudio.renderModalBank, 'function');
assert.equal(typeof S88GpuAudio.convolve, 'function');

// 1. WGSL shader generation validation
const modalWgsl = S88GpuAudio.wgslModalShader();
assert.match(modalWgsl, /@compute @workgroup_size\(64\)/);
assert.match(modalWgsl, /@group\(0\) @binding\(0\)/);
assert.match(modalWgsl, /@group\(0\) @binding\(1\)/);
assert.match(modalWgsl, /@group\(0\) @binding\(2\)/);
assert.match(modalWgsl, /@group\(0\) @binding\(3\)/);
assert.match(modalWgsl, /fn main\(@builtin\(global_invocation_id\)/);
assert.match(modalWgsl, /struct ModalParams/);
assert.match(modalWgsl, /struct ModalMode/);
assert.match(modalWgsl, /exp\(-mode\.decayRate \* t\)/);
assert.doesNotMatch(modalWgsl, /\bNaN\b|\bundefined\b/);

const modalWgsl128 = S88GpuAudio.wgslModalShader(128);
assert.match(modalWgsl128, /@compute @workgroup_size\(128\)/);

const convWgsl = S88GpuAudio.wgslConvolveShader(32);
assert.match(convWgsl, /@compute @workgroup_size\(32\)/);
assert.match(convWgsl, /struct ConvParams/);
assert.match(convWgsl, /@group\(0\) @binding\(3\) var<storage, read_write> output/);
assert.match(convWgsl, /signal\[n - k\] \* ir\[k\]/);
assert.doesNotMatch(convWgsl, /\bNaN\b|\bundefined\b/);

const info = S88GpuAudio.info();
assert.equal(info.available, false, 'Node has no navigator.gpu');
assert.equal(info.backend, 'cpu');

// 2. Modal bank accuracy — single mode analytic check
const sr = 48000;
const frames = 2400;
const freq = 440;
const amp = 0.75;
const decay = 0.05; // seconds
const phase = 0.35;

const single = await S88GpuAudio.renderModalBank({
  modes: [{ freq, amp, decay, phase }],
  frames,
  sampleRate: sr,
  channels: 1,
  preferGpu: false,
});
assert.equal(single.backend, 'cpu');
assert.equal(single.channels, 1);
assert.equal(single.samples.length, frames);
assert.equal(single.left, single.samples);
assert.equal(single.right, single.samples);

let maxSingleErr = 0;
for (let i = 0; i < frames; ++i) {
  const t = i / sr;
  const expected = amp * Math.exp(-t / decay) * Math.sin(2 * Math.PI * freq * t + phase);
  maxSingleErr = Math.max(maxSingleErr, Math.abs(single.samples[i] - expected));
}
assert.ok(maxSingleErr < 1e-5, `single mode matches analytic damped sine (maxErr=${maxSingleErr})`);

// 3. Known resonant decay envelope check (t = decay => amplitude factor exp(-1))
const rmsWindow = (buf, start, len) => {
  let e = 0;
  for (let i = start; i < start + len; ++i) e += buf[i] * buf[i];
  return Math.sqrt(e / len);
};
const tauSamples = Math.round(decay * sr);
const win = 512;
const decayRes = await S88GpuAudio.renderModalBank({
  modes: [{ freq: 500, amp: 1.0, decay, phase: 0 }],
  frames: tauSamples + win,
  sampleRate: sr,
  channels: 1,
});
const rms0 = rmsWindow(decayRes.samples, 0, win);
const rmsTau = rmsWindow(decayRes.samples, tauSamples, win);
const ratio = rmsTau / rms0;
assert.ok(Math.abs(ratio - Math.exp(-1)) < 1e-2, `decay ratio at t=tau ≈ exp(-1) (got ${ratio})`);

// 4. Massively parallel modal bank (1,024 damped modes with deterministic pseudo-random phases)
const modeCount = 1024;
let seed = 0x12345678;
const nextRand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
const bankModes = Array.from({ length: modeCount }, (_, k) => ({
  freq: 110 + k * 9.5,
  amp: 1 / Math.sqrt(modeCount),
  decay: 0.02 + (k % 17) * 0.015,
  phase: nextRand() * 2 * Math.PI,
  pan: (k / (modeCount - 1)) * 2 - 1,
}));
const bankStereo = await S88GpuAudio.renderModalBank({
  modes: bankModes,
  frames: 256,
  sampleRate: sr,
  stereo: true,
});
assert.equal(bankStereo.channels, 2);
assert.equal(bankStereo.modeCount, modeCount);
assert.equal(bankStereo.left.length, 256);
assert.equal(bankStereo.right.length, 256);
let bankFinite = true;
let bankEnergy = 0;
for (let i = 0; i < 256; ++i) {
  const l = bankStereo.left[i];
  const r = bankStereo.right[i];
  if (!Number.isFinite(l) || !Number.isFinite(r)) bankFinite = false;
  bankEnergy += l * l + r * r;
}
assert.ok(bankFinite, '1024-mode stereo bank output is finite');
assert.ok(bankEnergy > 20, `1024-mode stereo bank has expected energy (got ${bankEnergy})`);
let refL = 0;
for (const m of bankModes) {
  const theta = ((m.pan + 1) * 0.25) * Math.PI;
  const t = 127 / sr;
  refL += m.amp * Math.exp(-t / m.decay) * Math.sin(2 * Math.PI * m.freq * t + m.phase) * Math.cos(theta);
}
assert.ok(Math.abs(bankStereo.left[127] - refL) < 1e-4, '1024-mode stereo frame 127 matches direct reference');

// 5. Equal-power stereo pan verification
const leftOnly = await S88GpuAudio.renderModalBank({
  modes: [{ freq: 300, amp: 1, decay: 0, phase: 0, pan: -1 }],
  frames: 64,
  sampleRate: sr,
  channels: 2,
});
assert.ok(Math.abs(leftOnly.right[10]) < 1e-6 && Math.abs(leftOnly.left[10]) > 0.1, 'pan=-1 routes to left only');

const center = await S88GpuAudio.renderModalBank({
  modes: [{ freq: 300, amp: 1, decay: 0, phase: 0, pan: 0 }],
  frames: 64,
  sampleRate: sr,
  channels: 2,
});
assert.ok(Math.abs(center.left[10] - center.right[10]) < 1e-6, 'pan=0 is equal L/R');
assert.ok(Math.abs(center.left[10] / Math.SQRT1_2 - Math.sin(2 * Math.PI * 300 * 10 / sr)) < 1e-5, 'pan=0 uses equal-power gain');

const emptyBank = await S88GpuAudio.renderModalBank({ modes: [], frames: 32, sampleRate: sr });
assert.equal(emptyBank.samples.length, 32);
assert.equal(emptyBank.samples[0], 0);

// 6. Convolution: impulse identity, delayed impulse, polynomial identity, stereo/mono combinations
const sig = Float32Array.from([0.25, -0.5, 0.75, 1.0, -0.25, 0.1]);
const idOut = await S88GpuAudio.convolve(sig, Float32Array.from([1.0]));
assert.equal(idOut.length, sig.length);
for (let i = 0; i < sig.length; ++i) assert.ok(Math.abs(idOut[i] - sig[i]) < 1e-6, `unit impulse identity [${i}]`);

const delayOut = await S88GpuAudio.convolve(sig, Float32Array.from([0, 0, 1]));
assert.equal(delayOut.length, sig.length + 2);
assert.equal(delayOut[0], 0);
assert.equal(delayOut[1], 0);
for (let i = 0; i < sig.length; ++i) assert.ok(Math.abs(delayOut[i + 2] - sig[i]) < 1e-6, `delayed impulse [${i}]`);

const polyOut = await S88GpuAudio.convolve([1, 2, 3], [4, 5]);
assert.deepEqual(Array.from(polyOut), [4, 13, 22, 15], 'exact linear convolution');

const truncOut = await S88GpuAudio.convolve([1, 2, 3], [4, 5], { outputLength: 2 });
assert.deepEqual(Array.from(truncOut), [4, 13], 'respects outputLength truncation');

// Stereo signal + mono IR
const stSig = { left: Float32Array.from([1, 0, -1]), right: Float32Array.from([0, 2, 0]) };
const stMonoIr = await S88GpuAudio.convolve(stSig, Float32Array.from([1, 0.5]));
assert.deepEqual(Array.from(stMonoIr.left), [1, 0.5, -1, -0.5]);
assert.deepEqual(Array.from(stMonoIr.right), [0, 2, 1, 0]);

// Mono signal + stereo IR
const monoStIr = await S88GpuAudio.convolve(Float32Array.from([1, 0, 0]), {
  left: Float32Array.from([0.5, -0.5]),
  right: Float32Array.from([0, 1]),
});
assert.deepEqual(Array.from(monoStIr.left), [0.5, -0.5, 0, 0]);
assert.deepEqual(Array.from(monoStIr.right), [0, 1, 0, 0]);

// Stereo signal + stereo IR (array pair format)
const stSt = await S88GpuAudio.convolve([Float32Array.from([1, 2]), Float32Array.from([3, 4])], [Float32Array.from([1, 0]), Float32Array.from([0, 1])]);
assert.deepEqual(Array.from(stSt.left), [1, 2, 0]);
assert.deepEqual(Array.from(stSt.right), [0, 3, 4]);

// Empty convolution
const emptyConv = await S88GpuAudio.convolve([], [1, 2]);
assert.equal(emptyConv.length, 0);

console.log('gpu-audio: ok (WGSL shaders, 1024-mode bank, decay, stereo pan, mono/stereo convolution)');
