// A recording of a known instrument, for the tests of Model a recording: one of the library's models with some of its settings
// changed, playing single notes with quiet between them. Nothing recorded is in the repository.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url), ui = new URL('../ui/', import.meta.url).pathname;
const J = require('../ui/fit-job.js'), N = require('../ui/fit-notes.js');
const fitter = resolve(process.env.S88_FIT_DIR || ui, 's88fit');
const engine = resolve(process.env.S88_ENGINE_DIR || ui, 's88engine');
const Fit = require(fitter + '.js'), answers = require('../ui/fit-worker.js'), wasm = readFileSync(fitter + '.wasm');
const S88Engine = require(engine + '.js'), engineWasm = readFileSync(engine + '.wasm');
let FitDrums = null, drumsWasm = null;
const loadDrums = () => {
  FitDrums ||= require(fitter + '-drums.js');
  drumsWasm ||= readFileSync(fitter + '-drums.wasm');
  return FitDrums({ wasmBinary: drumsWasm });
};
/** a worker without a thread (lazy-loads s88fit-drums.wasm only when a drum job is opened) */
/** @param {{onFit?: () => void, onDrums?: () => void}} options */
export const port = ({ onDrums, onFit } = {}) => {
  const worker = answers(() => { onFit?.(); return Fit({ wasmBinary: wasm }); }, () => { onDrums?.(); return loadDrums(); });
  return { ask: async (what, m = {}) => worker[what](m), close() {} };
};
export const catalog = J.catalog(JSON.parse(readFileSync(ui + 'presets/patches.json', 'utf8')));
/** @param {string} name */
export function named(name) {
  const entry = catalog.find(m => m.name === name);
  if (!entry) throw new Error('Missing recording model: ' + name);
  return entry;
}

/** { x, at }: the samples at 48 kHz from the fitter (used for native-vs-browser determinism checks) */
/** @param {number[]} keys @param {object} set */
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
/** @param {object} patch @param {number} key */
export async function renderEngineNote(patch, key, { vel = 96, dur = 1.2, tail = 0.32, preRoll = 0.2, sr = J.RATE } = {}) {
  const m = await S88Engine({ wasmBinary: engineWasm, print() {}, printErr() {} });
  const block = 128;
  const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  /** @param {string} cmd @param {...string} args */
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return r; };
  call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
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
/** @param {object} patch @param {number[]} keys
 * @param {{vels?: number[] | null, dur?: number, gap?: number, sr?: number}} options */
export async function recordEngine(patch, keys, { vels = null, dur = 1.2, gap = 1.7, sr = J.RATE } = {}) {
  const m = await S88Engine({ wasmBinary: engineWasm, print() {}, printErr() {} });
  const block = 128;
  const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(sr, block);
  /** @param {string} cmd @param {...string} args */
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); return r; };
  call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  const lead = 0.25, total = Math.ceil((lead + keys.length * gap + 0.5) * sr / block) * block, out = new Float32Array(total);
  /** @type {number[]} */
  const at = [];
  /** @type {{at: number, st: number, key: number, vel: number}[]} */
  const ev = [];
  keys.forEach((key, i) => {
    const t0 = lead + i * gap, vel = vels?.[i] ?? 96;
    at.push(t0);
    ev.push({ at: Math.round(t0 * sr), st: 0x90, key, vel });
    ev.push({ at: Math.round((t0 + dur) * sr), st: 0x80, key, vel: 0 });
  });
  ev.sort((a, b) => a.at - b.at);
  let ei = 0;
  for (let n = 0; n < total; n += block) {
    for (let e = ev[ei]; e && e.at < n + block; e = ev[++ei]) m._s88_midi(0, e.st, e.key, e.vel);
    m._s88_process(block);
    const p = m._s88_out_left() >> 2;
    out.set(m.HEAPF32.subarray(p, p + block), n);
  }
  return { x: out, at };
}

/** 24 third-octave bands (50 Hz..10.16 kHz, 4096 Hann, hop 1024, floor -70 dB) and log-parabolic peak pitch (cents). */
/** @param {Float32Array} x @param {number} key */
export function measureBands(x, key, drum = false, sr = J.RATE) {
  const f0nom = 440 * 2 ** ((key - 69) / 12);
  let peak = 0;
  for (let i = 0; i < x.length; ++i) peak = Math.max(peak, Math.abs(x[i] ?? 0));
  const on = Math.max(0, x.findIndex(v => Math.abs(v) > peak * 0.05));
  const L = 4096, hop = 1024, re = new Float64Array(L), im = new Float64Array(L), bp = new Float64Array(24);
  for (let pos = 0; pos + L <= x.length; pos += hop) {
    re.fill(0); im.fill(0);
    for (let i = 0; i < L; ++i) re[i] = (x[pos + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / L));
    N.fft(re, im);
    for (let k = 1; k < L / 2; ++k) {
      const b = Math.round(Math.log2(k * sr / L / 50) * 3);
      if (b >= 0 && b < 24) bp[b] = (bp[b] ?? 0) + (re[k] ?? 0) ** 2 + (im[k] ?? 0) ** 2;
    }
  }
  const tot = bp.reduce((a, b) => a + b, 0) + 1e-30;
  const band = Array.from(bp, v => Math.max(-70, 10 * Math.log10(v / tot + 1e-30)));
  const wStart = on + Math.round((drum ? 0.14 : 0.20) * sr), wEnd = Math.min(x.length, on + Math.round((drum ? 0.36 : 0.60) * sr));
  const wLen = Math.max(512, wEnd - wStart), pn = 65536, pre = new Float64Array(pn), pim = new Float64Array(pn);
  for (let i = 0; i < wLen && wStart + i < x.length; ++i) pre[i] = (x[wStart + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (wLen - 1)));
  N.fft(pre, pim);
  const power = (/** @type {number} */ k) => (pre[k] ?? 0) ** 2 + (pim[k] ?? 0) ** 2;
  let bestK = Math.max(2, Math.floor(f0nom * 0.84 * pn / sr)), bestP = -1;
  for (let k = bestK, hi = Math.min(pn / 2 - 2, Math.ceil(f0nom * 1.16 * pn / sr)); k <= hi; ++k) {
    const p = power(k);
    if (p > bestP) { bestP = p; bestK = k; }
  }
  const pL = Math.log(power(bestK - 1) + 1e-30);
  const p0 = Math.log(power(bestK) + 1e-30);
  const pR = Math.log(power(bestK + 1) + 1e-30);
  const den = pL - 2 * p0 + pR, off = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (pL - pR) / den)) : 0;
  return { band, cents: 1200 * Math.log2((bestK + off) * sr / pn / f0nom) };
}
/** @param {number[]} a @param {number[]} b */
export function maxBandDiff(a, b, recovery = true) {
  const floorA = Math.max(...a) - 45, floorB = Math.max(...b) - 45;
  let maxDb = 0, band = -1;
  for (const [i, left] of a.entries()) {
    const right = b[i];
    if (right === undefined) throw Error('Missing comparison band');
    // A missing or extra audible band still counts. Keep the stricter
    // absolute floor for implementation parity (docs/FIT.md).
    if (recovery ? left < floorA && right < floorB : Math.max(left, right) <= -60) continue;
    const d = Math.abs(left - right);
    if (d > maxDb) { maxDb = d; band = i; }
  }
  return { maxDb, band };
}
