// A recording of a known instrument, for the tests of Model a recording: one of the library's models with some of its settings
// changed, playing single notes with quiet between them. Nothing recorded is in the repository.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url).pathname;
const J = require('../ui/fit-job.js'), N = require('../ui/fit-notes.js');
const Fit = require('../ui/s88fit.js'), answers = require('../ui/fit-worker.js'), wasm = readFileSync(ui + 's88fit.wasm');
const S88Engine = require('../ui/s88engine.js'), engineWasm = readFileSync(ui + 's88engine.wasm');
let FitDrums = null, drumsWasm = null;
const loadDrums = () => {
  FitDrums ||= require('../ui/s88fit-drums.js');
  drumsWasm ||= readFileSync(ui + 's88fit-drums.wasm');
  return FitDrums({ wasmBinary: drumsWasm });
};
/** a worker without a thread (lazy-loads s88fit-drums.wasm only when a drum job is opened) */
export const port = ({ onDrums, onFit } = {}) => {
  const worker = answers(() => { onFit?.(); return Fit({ wasmBinary: wasm }); }, () => { onDrums?.(); return loadDrums(); });
  return { ask: async (what, m = {}) => worker[what](m), close() {} };
};
export const catalog = J.catalog(JSON.parse(readFileSync(ui + 'presets/patches.json', 'utf8')));
export function named(name) {
  const entry = catalog.find(m => m.name === name);
  if (!entry) throw new Error('Missing recording model: ' + name);
  return entry;
}

/** { x, at }: the samples at 48 kHz from the fitter (used for native-vs-browser determinism checks) */
export async function record(model, keys, set, gap = 0.5) {
  const R = J.RATE, p = port(), as = { ...model, op: { ...model.op, ...set } }, notes = keys.map(key => ({ key, level: -20, sustained: false, start: 0, end: 2.2 }));
  await p.ask('open', { job: { ...J.job(as, notes, []), dims: [] }, recordings: keys.map(() => new Float32Array(R)) });
  const parts = [];
  for (let i = 0; i < keys.length; ++i) parts.push((await p.ask('hear', { values: [], note: i })).audio);
  const pad = Math.round(gap * R), at = [], x = new Float32Array(parts.reduce((n, a) => n + a.length + pad, pad));
  let n = pad;
  for (const a of parts) { at.push(n / R); x.set(a, n); n += a.length + pad; }
  return { x, at };
}

/** Render one isolated note through a fresh shipped ui/s88engine.wasm instance (settled 0.2 s pre-roll). */
export async function renderEngineNote(patch, key, { vel = 96, dur = 1.2, tail = 0.32, preRoll = 0.2, sr = J.RATE } = {}) {
  const m = await S88Engine({ wasmBinary: engineWasm, print() {}, printErr() {} });
  const block = 128;
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return r; };
  call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  for (let n = 0; n < Math.ceil(preRoll * sr / block) * block; n += block) m._s88_process(block);
  const total = Math.ceil((dur + tail) * sr / block) * block, out = new Float32Array(total);
  for (let n = 0; n < total; n += block) {
    if (n === 0) m._s88_midi(0, 0x90, key, vel);
    if (tail > 0 && n <= dur * sr && n + block > dur * sr) m._s88_midi(0, 0x80, key, 0);
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), n);
  }
  return out;
}

/** Record a sequence of isolated notes through a fresh shipped ui/s88engine.wasm instance. */
export async function recordEngine(patch, keys, { vels = null, dur = 1.2, gap = 1.7, sr = J.RATE } = {}) {
  const m = await S88Engine({ wasmBinary: engineWasm, print() {}, printErr() {} });
  const block = 128;
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return r; };
  call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  const lead = 0.25, total = Math.ceil((lead + keys.length * gap + 0.5) * sr / block) * block, out = new Float32Array(total), at = [];
  const ev = [];
  keys.forEach((key, i) => {
    const t0 = lead + i * gap, vel = vels ? vels[i] : 96;
    at.push(t0);
    ev.push({ at: Math.round(t0 * sr), st: 0x90, key, vel });
    ev.push({ at: Math.round((t0 + dur) * sr), st: 0x80, key, vel: 0 });
  });
  ev.sort((a, b) => a.at - b.at);
  let ei = 0;
  for (let n = 0; n < total; n += block) {
    while (ei < ev.length && ev[ei].at < n + block) { m._s88_midi(0, ev[ei].st, ev[ei].key, ev[ei].vel); ++ei; }
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), n);
  }
  return { x: out, at };
}

/** 24 third-octave bands (50 Hz..10.16 kHz, 4096 Hann, hop 1024, floor -70 dB) and log-parabolic peak pitch (cents). */
export function measureBands(x, key, drum = false, sr = J.RATE) {
  const f0nom = 440 * 2 ** ((key - 69) / 12);
  let peak = 0;
  for (let i = 0; i < x.length; ++i) peak = Math.max(peak, Math.abs(x[i]));
  const on = Math.max(0, x.findIndex(v => Math.abs(v) > peak * 0.05));
  const L = 4096, hop = 1024, re = new Float64Array(L), im = new Float64Array(L), bp = new Float64Array(24);
  for (let pos = 0; pos + L <= x.length; pos += hop) {
    re.fill(0); im.fill(0);
    for (let i = 0; i < L; ++i) re[i] = x[pos + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / L));
    N.fft(re, im);
    for (let k = 1; k < L / 2; ++k) {
      const b = Math.round(Math.log2(k * sr / L / 50) * 3);
      if (b >= 0 && b < 24) bp[b] += re[k] * re[k] + im[k] * im[k];
    }
  }
  const tot = bp.reduce((a, b) => a + b, 0) + 1e-30;
  const band = Array.from(bp, v => Math.max(-70, 10 * Math.log10(v / tot + 1e-30)));
  const wStart = on + Math.round((drum ? 0.14 : 0.20) * sr), wEnd = Math.min(x.length, on + Math.round((drum ? 0.36 : 0.60) * sr));
  const wLen = Math.max(512, wEnd - wStart), pn = 65536, pre = new Float64Array(pn), pim = new Float64Array(pn);
  for (let i = 0; i < wLen && wStart + i < x.length; ++i) pre[i] = x[wStart + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (wLen - 1)));
  N.fft(pre, pim);
  let bestK = Math.max(2, Math.floor(f0nom * 0.84 * pn / sr)), bestP = -1;
  for (let k = bestK, hi = Math.min(pn / 2 - 2, Math.ceil(f0nom * 1.16 * pn / sr)); k <= hi; ++k) {
    const p = pre[k] * pre[k] + pim[k] * pim[k];
    if (p > bestP) { bestP = p; bestK = k; }
  }
  const pL = Math.log(pre[bestK - 1] ** 2 + pim[bestK - 1] ** 2 + 1e-30);
  const p0 = Math.log(pre[bestK] ** 2 + pim[bestK] ** 2 + 1e-30);
  const pR = Math.log(pre[bestK + 1] ** 2 + pim[bestK + 1] ** 2 + 1e-30);
  const den = pL - 2 * p0 + pR, off = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (pL - pR) / den)) : 0;
  return { band, cents: 1200 * Math.log2((bestK + off) * sr / pn / f0nom) };
}
export function maxBandDiff(a, b) {
  let maxDb = 0, band = -1;
  for (let i = 0; i < a.length; ++i) if (Math.max(a[i], b[i]) > -60) {
    const d = Math.abs(a[i] - b[i]);
    if (d > maxDb) { maxDb = d; band = i; }
  }
  return { maxDb, band };
}
