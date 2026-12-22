// MODEL GRAND's two ends against the recorded grand (docs/PIANO.md 9.10): the low band (the rumble), the bass's top at
// ff, the top octaves' brightness and level, and what a long tail holds besides its stretched series. Every figure is
// a share of the take's own energy (dB), so neither the recording's gain nor the model's enters it, and every level
// in the recording is floored at its own noise (its last second). A measure, not a test.
//
//   node tools/piano_ends.mjs --ref DIR [--only low,chord,hi,top,tail] [--keys 24,36] [--json OUT]
//
// DIR is the recorded grand's folder (outside the repository: read, never copied). The model is played through the
// shipped wasm (ui/s88engine.*) at the velocities the fit used: pp 33, mf 80, ff 112.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fft, readAiff, noteStart, refTakes, refKey, onsetAndAttack, brightness, findPartials, analyse } from './piano_measure.mjs';
import presetLibrary from '../ui/library.js';
const { named } = presetLibrary; // (a preset by the name it has or one it had)

const args = process.argv.slice(2), opt = {};
for (let i = 0; i < args.length; ++i) if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
const ONLY = opt.only ? new Set(String(opt.only).split(',')) : null, want = g => !ONLY || ONLY.has(g);
const KEYS = opt.keys ? new Set(String(opt.keys).split(',').map(Number)) : null;
const VEL = { pp: 33, mf: 80, ff: 112 }, PRESET = opt.preset ?? 'Grand piano, model', RATE = 48000;
const db = p => 10 * Math.log10(Math.max(p, 1e-30));
const pitch = k => 440 * 2 ** ((k - 69) / 12);

// ---- the engine: notes and chords, the pedal if asked ------------------------------------------------------------
const UI = new URL('../ui/', import.meta.url);
let E = null;
async function engine() {
  if (E) return E;
  const read = f => readFileSync(new URL(f, UI));
  const m = await createRequire(import.meta.url)('../ui/s88engine.js')({ wasmBinary: read('s88engine.wasm') });
  m._s88_init(RATE, 128);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  const call = (cmd, ...a) => { const x = str(cmd), y = str(JSON.stringify(a)); m._s88_call(x, y); m._free(x); m._free(y); };
  const samples = read('samples.wav'), data = m._malloc(samples.length), info = str(read('samples.json').toString());
  m.HEAPU8.set(samples, data); m._s88_load_library(info, data, samples.length); m._free(data); m._free(info);
  E = { m, call, patches: JSON.parse(read('presets/patches.json')) };
  return E;
}
// notes: [{ key, vel, at (s) }], the pedal down from the start if pedal; mono
export async function play(notes, seconds, pedal = false) {
  const { m, call, patches } = await engine(), block = 128;
  call('setSong', JSON.stringify({ tracks: [{ patch: named(patches, PRESET).patch, sends: [0, 0, 0] }] }));
  for (let i = 0; i < 50; ++i) m._s88_process(block);
  if (pedal) m._s88_midi(0, 176, 64, 127);
  const n = Math.ceil(seconds * RATE / block) * block, out = new Float64Array(n);
  const due = notes.map(q => ({ ...q, s: Math.round(q.at * RATE / block) * block }));
  for (let i = 0; i < n; i += block) {
    for (const q of due) if (q.s === i) call('noteOn', 0, q.key, q.vel);
    m._s88_process(block);
    const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
    for (let j = 0; j < block; ++j) out[i + j] = 0.5 * (m.HEAPF32[l + j] + m.HEAPF32[r + j]);
  }
  for (const q of notes) call('noteOff', 0, q.key);
  if (pedal) m._s88_midi(0, 176, 64, 0);
  for (let i = 0; i < 3000; ++i) m._s88_process(block);
  return out;
}

// ---- spectra ---------------------------------------------------------------------------------------------------------
// the power spectrum of x[a, b) (Hann), as power a bin, normalised so a window's sum is its mean square; df
function power(x, a, b, pad = 1) {
  a = Math.max(0, Math.round(a)); b = Math.min(x.length, Math.round(b));
  const n = b - a, m = 2 ** Math.ceil(Math.log2(Math.max(2, n * pad))), re = new Float64Array(m), im = new Float64Array(m);
  let w2 = 0;
  for (let i = 0; i < n; ++i) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / n); re[i] = x[a + i] * w; w2 += w * w; }
  fft(re, im);
  const P = new Float64Array(m >> 1);
  for (let k = 0; k < P.length; ++k) P[k] = (k ? 2 : 1) * (re[k] * re[k] + im[k] * im[k]) / (w2 * m);
  return { P, m, n };
}
const bins = (s, rate) => ({ ...s, df: rate / s.m });
const band = (s, lo, hi) => { let e = 0; for (let k = Math.max(1, Math.ceil(lo / s.df)); k * s.df < hi && k < s.P.length; ++k) e += s.P[k]; return e; };

// a take of the recording: the samples from the note's start, the rate, and its noise spectrum (the last second) as
// power a bin per second of window (scaled to any window by its length)
const takeCache = new Map();
function take(t) {
  if (takeCache.has(t.file)) return takeCache.get(t.file);
  const { x, rate } = readAiff(readFileSync(t.file)), ns = noteStart(x, rate);
  const y = x.subarray(ns.start);
  // (the noise: the last second, or the room before the note if that is louder: some takes were faded out at the end)
  const pre = x.subarray(0, Math.max(0, ns.start - Math.round(0.005 * rate))), last = x.subarray(x.length - rate);
  const ms = a => { let s = 0; for (const v of a) s += v * v; return a.length ? s / a.length : 0; };
  const r = { x: y, rate, len: y.length / rate, noise: pre.length > 0.1 * rate && ms(pre) > ms(last) ? pre : last };
  takeCache.set(t.file, r);
  return r;
}
// the noise's power in [lo, hi), for a window of the same length and padding as s (a stationary noise's power a bin
// does not depend on the window's length once it is normalised to a mean square)
function noiseSpec(tk, s) {
  const N = tk.noise, n = Math.min(N.length, s.n);
  const z = bins(power(N, N.length - n, N.length, s.m / n), tk.rate);
  return z;
}

// shares of [a, b) seconds after the onset: each band's power over the whole 20 Hz to 16 kHz, dB, floored at the noise
function shares(x, rate, a, b, bands, f1, tk) {
  const on = onsetAndAttack(x, rate).onset;
  const s = bins(power(x, on + a * rate, on + b * rate), rate);
  const z = tk ? noiseSpec(tk, s) : null;
  const e = (lo, hi) => Math.max(band(s, lo, hi) - (z ? 2 * band(z, lo, hi) : 0), 0);
  const tot = e(20, 16000);
  const out = {};
  for (const [name, lo, hi] of bands) out[name] = db(e(lo, hi) / tot);
  if (f1) out.sub = db(e(5, 0.8 * f1) / tot), out.subsonic = db(e(1, 20) / tot);
  return out;
}

// ---- the recording's takes -------------------------------------------------------------------------------------------
const DIR = opt.ref;
if (!DIR) throw new Error('--ref DIR: the recorded grand');
const takes = refTakes(DIR).map(t => ({ ...t, named: t.key }));
for (const t of takes) { const tk = take(t); t.key = refKey({ ...t, x: tk.x, rate: tk.rate }); }
const refOf = (key, dyn) => takes.filter(t => t.key === key && t.dyn === dyn).sort((a, b) => (b.named === key) - (a.named === key))[0];
const keysAll = [...new Set(takes.map(t => t.key))].sort((a, b) => a - b).filter(k => !KEYS || KEYS.has(k));
const modelCache = new Map();
// --native: the note from build/piano_fit (Piano.cpp as it stands, 44.1 kHz), not the wasm: for fitting between builds
const MRATE = opt.native ? 44100 : RATE;
async function model(key, dyn, seconds) {
  const k = `${key}:${dyn}:${seconds}`;
  if (!modelCache.has(k)) {
    if (opt.native) {
      const dir = new URL('../build/piano-fit/', import.meta.url).pathname, file = dir + 'ends.f32';
      mkdirSync(dir, { recursive: true });
      execFileSync(new URL('../build/piano_fit', import.meta.url).pathname, ['note', String(key), String(VEL[dyn]), String(seconds), file, ...(opt.set ? String(opt.set).split(',') : [])]);
      const b = readFileSync(file);
      modelCache.set(k, Float64Array.from(new Float32Array(b.buffer, b.byteOffset, b.length / 4)));
    } else modelCache.set(k, await play([{ key, vel: VEL[dyn], at: 0 }], seconds));
  }
  return modelCache.get(k);
}
const out = { low: [], chord: [], hi: [], top: [], tail: [], knock: [], phantom: [] };
const f = v => (v >= 0 ? '+' : '') + v.toFixed(1);

// ---- the low band: 20-60, 60-205 Hz and under the fundamental, bass and middle, pp mf ff ---------------------------------
if (want('low')) {
  const LOW = [['20-60', 20, 60], ['60-205', 60, 205]];
  console.log('LOW BAND: share of the take, dB, model - recording (recording in brackets); 0-0.5 s, then 0.5-3 s');
  for (const key of keysAll.filter(k => k <= 84)) for (const dyn of ['pp', 'mf', 'ff']) {
    const t = refOf(key, dyn);
    if (!t) continue;
    const tk = take(t), x = await model(key, dyn, 3.2), f1 = pitch(key);
    const row = { key, dyn };
    let line = `${String(key).padStart(3)} ${dyn}`;
    for (const [a, b] of [[0, 0.5], [0.5, 3]]) {
      const R = shares(tk.x, tk.rate, a, b, LOW, f1, tk), M = shares(x, MRATE, a, b, LOW, f1, null);
      for (const n of ['20-60', '60-205', 'sub', 'subsonic']) { row[`${n}@${a}`] = { rec: R[n], model: M[n] }; line += `  ${n} ${f(M[n] - R[n])} (${R[n].toFixed(0)})`; }
      line += '  |';
    }
    out.low.push(row);
    console.log(line);
  }
}

// ---- a pedalled passage: six recorded keys at mf, a quarter second apart, held 4 s ------------------------------------------
if (want('chord')) {
  const CH = [24, 36, 45, 48, 54, 60].filter(k => keysAll.includes(k));
  const at = i => 0.25 * i, secs = 4.5;
  let rec = null, rate = 0;
  for (const [i, k] of CH.entries()) {
    const tk = take(refOf(k, 'mf') ?? refOf(k, 'ff')), on = onsetAndAttack(tk.x, tk.rate).onset;
    rate = tk.rate;
    rec ??= new Float64Array(Math.round(secs * rate));
    const off = Math.round(at(i) * rate);
    for (let j = 0; j + off < rec.length && on + j < tk.x.length; ++j) rec[off + j] += tk.x[on + j];
  }
  const mod = await play(CH.map((k, i) => ({ key: k, vel: VEL.mf, at: at(i) })), secs, true);
  const dry = await play(CH.map((k, i) => ({ key: k, vel: VEL.mf, at: at(i) })), secs, false);
  const B = [['20-60', 20, 60], ['60-205', 60, 205], ['205-1000', 205, 1000]];
  console.log(`\nPEDALLED PASSAGE: keys ${CH.join(' ')} at mf, 0.25 s apart; share dB, 1.5-4 s (all down)`);
  const sh = (x, r) => { const s = bins(power(x, 1.5 * r, 4 * r), r), e = (lo, hi) => band(s, lo, hi), tot = e(20, 16000); return Object.fromEntries([...B.map(([n, lo, hi]) => [n, db(e(lo, hi) / tot)]), ['subsonic', db(e(1, 20) / tot)], ['under 30', db(e(5, 30) / tot)]]); };
  const R = sh(rec, rate), M = sh(mod, RATE), D = sh(dry, RATE);
  for (const n of Object.keys(R)) console.log(`  ${n.padEnd(9)} recording (the takes summed) ${R[n].toFixed(1)}, model pedal ${M[n].toFixed(1)} (${f(M[n] - R[n])}), model no pedal ${D[n].toFixed(1)}`);
  out.chord.push({ keys: CH, rec: R, pedal: M, dry: D });
}

// ---- the bass's top and the treble's brightness at ff: 8-13 kHz share (0-0.5 s), centroid (0-0.3 s) --------------------------
if (want('hi')) {
  console.log('\nFF: 8-13 kHz share dB (0-0.5 s) and centroid Hz (0-0.3 s), model against recording');
  for (const key of keysAll) {
    const t = refOf(key, 'ff');
    if (!t) continue;
    const tk = take(t), x = await model(key, 'ff', 3.2);
    const R = shares(tk.x, tk.rate, 0, 0.5, [['hi', 8000, 13000]], null, tk), M = shares(x, MRATE, 0, 0.5, [['hi', 8000, 13000]], null, null);
    const R5 = shares(tk.x, tk.rate, 0, 0.05, [['hi', 8000, 13000]], null, tk), M5 = shares(x, MRATE, 0, 0.05, [['hi', 8000, 13000]], null, null); // (the blow's own: the first 50 ms)
    const cr = brightness(tk.x, tk.rate, onsetAndAttack(tk.x, tk.rate).onset).centroidHz, cm = brightness(x, MRATE, onsetAndAttack(x, MRATE).onset).centroidHz;
    out.hi.push({ key, hi: { rec: R.hi, model: M.hi }, hi50: { rec: R5.hi, model: M5.hi }, centroid: { rec: cr, model: cm } });
    console.log(`${String(key).padStart(3)}  8-13 kHz 0-0.5 s ${M.hi.toFixed(1)} vs ${R.hi.toFixed(1)} (${f(M.hi - R.hi)})  0-50 ms ${M5.hi.toFixed(1)} vs ${R5.hi.toFixed(1)} (${f(M5.hi - R5.hi)})   centroid ${cm} vs ${cr} (${f(100 * (cm / cr - 1))}%)`);
  }
}

// ---- the tail: what lies off the stretched series at 5-10 and 10-20 s ------------------------------------------------------
// Each partial n found as the strongest bin within 1.5% of n f1 sqrt((1 + B n^2) / (1 + B)) (B from a fit to the take
// itself, the peaks of partials 1 to 12), then +-max(6 bins, 3 cents) of it is the series. Off: every other bin from
// 0.9 f1 to 10 kHz, less twice the recording's noise there (as a share of the series), dB re the series' power; and
// the same for the peaks only (bins 10 dB over their 30-bin median), the "partials off the series"
function seriesOf(s, f1, maxHz) {
  const peakNear = (fc, tol) => { let k = Math.round(fc / s.df); const a = Math.max(1, Math.floor(fc * (1 - tol) / s.df)), b = Math.min(s.P.length - 1, Math.ceil(fc * (1 + tol) / s.df)); for (let i = a; i <= b; ++i) if (s.P[i] > s.P[k]) k = i; return k * s.df; };
  // B from partials 2..12 against 1
  const g = peakNear(f1, 0.03);
  let B = 0;
  { let num = 0, den = 0; for (let n = 2; n <= 12 && n * g < maxHz; ++n) { const fn = peakNear(n * g * Math.sqrt(1 + 2e-4 * n * n), 0.02); const r = (fn / (n * g)) ** 2 - 1; num += r * (n * n - 1); den += (n * n - 1) ** 2; } B = Math.max(0, num / den); }
  const f = []; for (let n = 1; ; ++n) { const fc = n * g * Math.sqrt((1 + B * n * n) / (1 + B)); if (fc > maxHz) break; f.push(peakNear(fc, 0.004 + 0.0015)); }
  return { f, B };
}
// noise: the recording's noise as a share of its series' power, a function of Hz giving power a Hz (null: none). The
// model is held to the recording's floor the same way: its own series' power times that share
function offSeries(x, rate, a, b, f1, tk, noise = null) {
  const on = onsetAndAttack(x, rate).onset;
  if (on + b * rate > x.length) return null;
  const s = bins(power(x, on + a * rate, on + b * rate), rate), z = tk ? noiseSpec(tk, s) : null;
  const top = Math.min(10000, 0.45 * rate), { f: series } = seriesOf(s, f1, top);
  const inS = new Uint8Array(s.P.length);
  for (const fc of series) { const w = Math.max(6 * s.df, fc * (2 ** (3 / 1200) - 1)); for (let k = Math.max(0, Math.floor((fc - w) / s.df)); k <= Math.ceil((fc + w) / s.df) && k < s.P.length; ++k) inS[k] = 1; }
  const lo = Math.floor(0.9 * f1 / s.df), hi = Math.min(s.P.length - 1, Math.floor(top / s.df));
  let ser = 0;
  for (let k = lo; k <= hi; ++k) if (inS[k]) ser += s.P[k];
  const nz = k => z ? z.P[k] : noise ? noise(k * s.df) * ser * s.df : 0; // (the floor a bin)
  let off = 0, offPk = 0, offLo = 0, offHi = 0, fw = 0;
  for (let k = lo; k <= hi; ++k) {
    if (inS[k]) continue;
    const p = Math.max(0, s.P[k] - 2 * nz(k));
    off += p;
    if (k * s.df < 1000) offLo += p; else offHi += p;
  }
  // peaks off the series: 10 dB over their 31-bin median and 6 dB over the floor
  const med = (k) => { const w = []; for (let i = Math.max(lo, k - 15); i <= Math.min(hi, k + 15); ++i) w.push(s.P[i]); w.sort((u, v) => u - v); return w[w.length >> 1]; };
  for (let k = lo + 1; k < hi; ++k) if (!inS[k] && s.P[k] > s.P[k - 1] && s.P[k] >= s.P[k + 1] && s.P[k] > 10 * med(k) && s.P[k] > 4 * nz(k)) { offPk += s.P[k]; fw += s.P[k] * k * s.df / f1; }
  const noiseOut = z ? (f => { const k = Math.round(f / s.df); return k < z.P.length ? z.P[k] / s.df / ser : 0; }) : null;
  return { off: db(off / ser), offLo: db(offLo / ser), offHi: db(offHi / ser), peaks: db(offPk / ser), at: offPk > 0 ? fw / offPk : null, noise: noiseOut };
}
if (want('tail')) {
  console.log('\nTAIL: power off the stretched series, dB re the series (all / under 1 kHz / over 1 kHz / off-series peaks), model vs recording');
  for (const key of keysAll.filter(k => k <= 96)) for (const dyn of ['mf', 'ff']) {
    const t = refOf(key, dyn);
    if (!t) continue;
    const tk = take(t), wins = [[5, 10], [10, 20]].filter(([, b]) => b < tk.len - 1.5);
    if (!wins.length) continue;
    const x = await model(key, dyn, wins.at(-1)[1] + 0.3), row = { key, dyn };
    let line = `${String(key).padStart(3)} ${dyn}`;
    for (const [a, b] of wins) {
      const R = offSeries(tk.x, tk.rate, a, b, pitch(key), tk), M = R && offSeries(x, MRATE, a, b, pitch(key), null, R.noise);
      if (!R || !M) continue;
      row[`${a}-${b}`] = { rec: R, model: M };
      line += `  ${a}-${b} s: ${M.off.toFixed(0)}/${M.offLo.toFixed(0)}/${M.offHi.toFixed(0)}/${M.peaks.toFixed(0)} vs ${R.off.toFixed(0)}/${R.offLo.toFixed(0)}/${R.offHi.toFixed(0)}/${R.peaks.toFixed(0)}`;
    }
    out.tail.push(row);
    console.log(line);
  }
}

// ---- phantom partials: the peaks off the series at 0.2-1.2 s, bass and tenor, pp mf ff ------------------------------------
// dB re the series, and where they sit (their power-weighted mean frequency over f1). --fit-phantom moves PHANTOM
// (level, by the difference at mf and ff) and ES_T (where: the longitudinal mode at f0 sqrt(ES_T), by the ratio of the
// two means, squared) in Piano.cpp, smoothed across the keys
if (want('phantom')) {
  console.log('\nPHANTOM: off-series peaks at 0.2-1.2 s, dB re the series, and their mean frequency / f1: model vs recording');
  for (const key of keysAll.filter(k => k <= 72)) for (const dyn of ['pp', 'mf', 'ff']) {
    const t = refOf(key, dyn);
    if (!t) continue;
    const tk = take(t), x = await model(key, dyn, 3.2);
    const R = offSeries(tk.x, tk.rate, 0.2, 1.2, pitch(key), tk), M = offSeries(x, MRATE, 0.2, 1.2, pitch(key), null, R.noise);
    out.phantom.push({ key, dyn, rec: { peaks: R.peaks, at: R.at, off: R.off }, model: { peaks: M.peaks, at: M.at, off: M.off } });
    console.log(`${String(key).padStart(3)} ${dyn}  peaks ${M.peaks.toFixed(1)} vs ${R.peaks.toFixed(1)} (${f(M.peaks - R.peaks)})  at ${(M.at ?? 0).toFixed(1)} vs ${(R.at ?? 0).toFixed(1)}   all off ${M.off.toFixed(1)} vs ${R.off.toFixed(1)}`);
  }
}
if (opt['fit-phantom']) {
  const { spline, KNOTS } = await import('./piano_fit.mjs');
  const file = new URL('../src/stellate88/Piano.cpp', import.meta.url).pathname;
  let src = readFileSync(file, 'utf8');
  const tableOf = name => { const m = new RegExp(`const Knot ${name}\\[\\] = \\{([^;]*)\\};`).exec(src); return { m, knots: [...m[1].matchAll(/\{ ([\d.]+), ([\d.e+-]+) \}/g)].map(q => [+q[1], +q[2]]) }; };
  const expo = (kn, k) => { if (k <= kn[0][0]) return kn[0][1]; for (let i = 1; i < kn.length; ++i) if (k <= kn[i][0]) return kn[i - 1][1] * (kn[i][1] / kn[i - 1][1]) ** ((k - kn[i - 1][0]) / (kn[i][0] - kn[i - 1][0])); return kn.at(-1)[1]; };
  const ph = tableOf('PHANTOM'), es = tableOf('ES_T');
  const lv = [], at = [];
  for (const r of out.phantom) {
    if (r.dyn === 'pp' || !Number.isFinite(r.rec.peaks) || r.rec.peaks < -80) continue;
    lv.push([r.key, Math.max(-20, Math.min(20, r.rec.peaks - (Number.isFinite(r.model.peaks) ? r.model.peaks : -100)))]);
    if (r.rec.at && r.model.at && r.key <= 40) at.push([r.key, Math.log(r.rec.at / r.model.at)]); // (the formant only where the wound strings' phantoms are many)
  }
  const sl = spline(lv, 2), sa = at.length >= 3 ? spline(at, 2) : { at: () => 0 };
  const lo = Math.min(...lv.map(p => p[0])), hi = Math.max(...lv.map(p => p[0])), clampK = k => Math.max(lo, Math.min(hi, k));
  const PH = KNOTS.map(k => [k, +(expo(ph.knots, k) * 10 ** (sl.at(clampK(k)) / 20)).toPrecision(3)]);
  const ES = KNOTS.map(k => [k, k > 40 ? expo(es.knots, k) : +Math.max(60, Math.min(800, expo(es.knots, k) * Math.exp(2 * sa.at(Math.min(40, clampK(k)))))).toPrecision(3)]); // (plain strings: their own physics, the table's)
  src = src.replace(ph.m[0], `const Knot PHANTOM[] = { ${PH.map(([k, v]) => `{ ${k}, ${v} }`).join(', ')} };`).replace(es.m[0], `const Knot ES_T[] = { ${ES.map(([k, v]) => `{ ${k}, ${v} }`).join(', ')} };`);
  writeFileSync(file, src);
  console.log('PHANTOM', PH.map(p => p.join(':')).join(' '), '\nES_T', ES.map(p => p.join(':')).join(' '));
}

// ---- the stretch: partial 1 at ff against A4's, cents, model against the recording (the survey's reading, as
// piano_targets checks it). --fit-stretch moves TUNE_EXTRA in Piano.cpp by the difference, smoothed on the fit's knots
if (want('stretch')) {
  const SV = JSON.parse(readFileSync(new URL('../docs/piano-survey.json', import.meta.url), 'utf8')).sources['REF GRAND (recorded concert grand, pp mf ff)'];
  const sref = key => SV.filter(t => t.key === key && t.dyn === 'ff').sort((a, b) => (b.named === key) - (a.named === key))[0];
  const p1 = async key => analyse(await model(key, 'ff', 2.5), MRATE, { key }).p1CentsFromEqual;
  const a4 = sref(69).p1Cents, m4 = await p1(69);
  console.log('\nSTRETCH re A4, cents, model vs recording');
  out.stretch = [];
  for (const key of [...new Set(SV.map(t => t.key))].sort((a, b) => a - b)) {
    const t = sref(key);
    if (!t || t.p1Cents == null || key === 69) continue;
    const ma = await p1(key), m = ma - m4, r = t.p1Cents - a4;
    out.stretch.push({ key, model: m, rec: r, modelAbs: ma, recAbs: t.p1Cents });
    console.log(`${String(key).padStart(3)}  ${m.toFixed(1).padStart(6)} vs ${r.toFixed(1).padStart(6)}  (${f(m - r)})`);
  }
  if (opt['fit-stretch']) {
    const { spline, KNOTS } = await import('./piano_fit.mjs');
    const file = new URL('../src/stellate88/Piano.cpp', import.meta.url).pathname;
    let src = readFileSync(file, 'utf8');
    const mm = /const Knot TUNE_EXTRA\[\] = \{([^;]*)\};/.exec(src);
    const kn = [...mm[1].matchAll(/\{ ([\d.]+), ([\d.e+-]+) \}/g)].map(q => [+q[1], +q[2]]);
    const lin = k => { if (k <= kn[0][0]) return kn[0][1]; for (let i = 1; i < kn.length; ++i) if (k <= kn[i][0]) return kn[i - 1][1] + (kn[i][1] - kn[i - 1][1]) * (k - kn[i - 1][0]) / (kn[i][0] - kn[i - 1][0]); return kn.at(-1)[1]; };
    // (against the recording's own pitch less one constant, its tuning over A440: no single key is the reference, as
    // each key's own unison pulls its partial 1 a cent or two either way, in the model and the recording alike)
    const d = out.stretch.map(r => r.recAbs - r.modelAbs).sort((u, v) => u - v), c = d[d.length >> 1];
    const TK = [21, 28, 36, 45, 54, 63, 72, 81, 90, 96, 100, 104, 108]; // (closer at the top, where the stretch turns fast)
    const sp = spline(out.stretch.map(r => [r.key, r.recAbs - r.modelAbs - c]), +(opt['fit-stretch'] === true ? 0.3 : opt['fit-stretch']), TK);
    const a = lin(69) + sp.at(69); // (the table is held at 0 at A4)
    const T = TK.map(k => [k, +(lin(k) + sp.at(k) - a).toFixed(1)]);
    src = src.replace(mm[0], `const Knot TUNE_EXTRA[] = { ${T.map(([k, v]) => `{ ${k}, ${v} }`).join(', ')} };`);
    writeFileSync(file, src);
    console.log('TUNE_EXTRA', T.map(p => p.join(':')).join(' '));
  }
}

// ---- the top: level against the middle (C4 = 0) at mf and ff, peak and the first second's RMS --------------------------------
if (want('top')) {
  console.log('\nLEVEL against C4 (dB, peak / RMS 0-1 s), model vs recording');
  const lev = (x, rate) => { const on = onsetAndAttack(x, rate).onset; let pk = 0, s = 0; const n = Math.min(x.length - on, rate); for (let i = 0; i < n; ++i) { const v = x[on + i]; pk = Math.max(pk, Math.abs(v)); s += v * v; } return [20 * Math.log10(pk), db(s / n)]; };
  for (const dyn of ['mf', 'ff']) {
    const r0 = lev(take(refOf(60, dyn)).x, 44100), m0 = lev(await model(60, dyn, 3.2), MRATE);
    for (const key of keysAll.filter(k => k >= 72)) {
      const t = refOf(key, dyn);
      if (!t) continue;
      const R = lev(take(t).x, take(t).rate), M = lev(await model(key, dyn, 3.2), MRATE);
      const r = [R[0] - r0[0], R[1] - r0[1]], m = [M[0] - m0[0], M[1] - m0[1]];
      out.top.push({ key, dyn, rec: r, model: m });
      console.log(`${String(key).padStart(3)} ${dyn}  peak ${f(m[0])} vs ${f(r[0])}   rms ${f(m[1])} vs ${f(r[1])}`);
    }
  }
}
// ---- the knock: what the first 50 ms hold besides the partials, by octave band ---------------------------------------
// As piano_measure's knock (the one piano_targets checks): the partials found in the first second (48 at most), each
// fitted over the first 52 ms with an amplitude that may change linearly and quadratically, and the residual is the
// knock. Here the residual's power in each octave band, dB re the fitted partials' power: the knock's spectrum and
// its level against the tone, the same way for the recording and the model
export const KNOCK_OCT = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export function knockBands(x, rate, key) {
  const onset = onsetAndAttack(x, rate).onset, fs = findPartials(x, rate, onset, pitch(key), { maxPartials: 48 }).parts.map(p => p.f).filter(f => f < 0.45 * rate);
  const from = Math.max(0, onset - Math.round(0.002 * rate)), n = Math.min(x.length - from, Math.round(0.052 * rate)), P = fs.length * 6;
  const A = new Float64Array(P * P), b = new Float64Array(P), basis = new Float64Array(P);
  const fill = i => { const t = i / rate, u = i / n; for (let j = 0; j < fs.length; ++j) { const c = Math.cos(2 * Math.PI * fs[j] * t), s = Math.sin(2 * Math.PI * fs[j] * t), o = j * 6; basis[o] = c; basis[o + 1] = s; basis[o + 2] = c * u; basis[o + 3] = s * u; basis[o + 4] = c * u * u; basis[o + 5] = s * u * u; } };
  for (let i = 0; i < n; ++i) { fill(i); const y = x[from + i]; for (let r = 0; r < P; ++r) { const br = basis[r]; b[r] += br * y; const row = r * P; for (let c = 0; c <= r; ++c) A[row + c] += br * basis[c]; } }
  for (let r = 0; r < P; ++r) for (let c = r + 1; c < P; ++c) A[r * P + c] = A[c * P + r];
  let tr = 0; for (let i = 0; i < P; ++i) tr += A[i * P + i];
  for (let i = 0; i < P; ++i) A[i * P + i] += 1e-9 * tr / Math.max(P, 1);
  // Cholesky
  for (let j = 0; j < P; ++j) { let s = A[j * P + j]; for (let k = 0; k < j; ++k) s -= A[j * P + k] ** 2; const d = Math.sqrt(Math.max(s, 1e-300)); A[j * P + j] = d; for (let i = j + 1; i < P; ++i) { let t = A[i * P + j]; for (let k = 0; k < j; ++k) t -= A[i * P + k] * A[j * P + k]; A[i * P + j] = t / d; } }
  const c = Float64Array.from(b);
  for (let i = 0; i < P; ++i) { for (let k = 0; k < i; ++k) c[i] -= A[i * P + k] * c[k]; c[i] /= A[i * P + i]; }
  for (let i = P - 1; i >= 0; --i) { for (let k = i + 1; k < P; ++k) c[i] -= A[k * P + i] * c[k]; c[i] /= A[i * P + i]; }
  const m = 2 ** Math.ceil(Math.log2(n * 4)), re = new Float64Array(m), im = new Float64Array(m);
  let tone = 0;
  for (let i = 0; i < n; ++i) { fill(i); let y = 0; for (let r = 0; r < P; ++r) y += c[r] * basis[r]; tone += y * y; re[i] = x[from + i] - y; }
  fft(re, im);
  const df = rate / m, e = KNOCK_OCT.map(() => 0);
  let all = 0;
  for (let k = 1; k < m / 2; ++k) { const p = 2 * (re[k] ** 2 + im[k] ** 2) / m, f = k * df; KNOCK_OCT.forEach((fc, i) => { if (f >= fc / Math.SQRT2 && f < fc * Math.SQRT2) e[i] += p; }); if (f >= 20) all += p; }
  return { bands: e.map(v => db(v / tone)), all: db(all / tone) };
}
if (want('knock')) {
  console.log('\nKNOCK: the first 50 ms less the partials, by octave band, dB re the partials: model - recording (recording)');
  console.log('key dyn  all       ' + KNOCK_OCT.map(f => String(f).padStart(11)).join(''));
  for (const key of keysAll) for (const dyn of ['pp', 'mf', 'ff']) {
    const t = refOf(key, dyn);
    if (!t) continue;
    const tk = take(t), R = knockBands(tk.x, tk.rate, key), M = knockBands(await model(key, dyn, 3.2), MRATE, key);
    out.knock.push({ key, dyn, rec: R, model: M });
    console.log(`${String(key).padStart(3)} ${dyn}  ${f(M.all - R.all).padStart(5)} (${R.all.toFixed(0)})` + KNOCK_OCT.map((fc, i) => `${f(M.bands[i] - R.bands[i]).padStart(6)}(${R.bands[i].toFixed(0).padStart(3)})`).join(''));
  }
}
// --fit-knock [lambda]: KNOCK_DB in Piano.cpp moved by what the knock section read, recording less model, band by band
// (mf and ff: pp's residual is mostly the room; not where the recording's residual is within 3 dB of its partials, the
// noise again, nor a band the partial fit took whole), smoothed across the keys on the fit's knots. The knock is
// linear in its gains, so two or three rounds settle it (each after a native build: --native)
if (opt['fit-knock']) {
  const { spline, KNOTS } = await import('./piano_fit.mjs');
  const file = new URL('../src/stellate88/Piano.cpp', import.meta.url).pathname;
  let src = readFileSync(file, 'utf8');
  const m = /const KnockKnot KNOCK_DB\[\] = \{\n([\s\S]*?)\n\};/.exec(src);
  const old = [...m[1].matchAll(/\{ (\d+), \{ ([^}]*) \} \}/g)].map(q => ({ k: +q[1], db: q[2].split(',').map(Number) }));
  const at = (k, b) => { if (k <= old[0].k) return old[0].db[b]; for (let i = 1; i < old.length; ++i) if (k <= old[i].k) return old[i - 1].db[b] + (old[i].db[b] - old[i - 1].db[b]) * (k - old[i - 1].k) / (old[i].k - old[i - 1].k); return old.at(-1).db[b]; };
  const lam = +(opt['fit-knock'] === true ? 1 : opt['fit-knock']);
  const rows = KNOTS.map(k => ({ k, db: [] }));
  for (let b = 0; b < KNOCK_OCT.length; ++b) {
    const pts = [];
    for (const r of out.knock) {
      if (r.dyn === 'pp' || r.rec.all > -3 || r.rec.bands[b] < -60 || r.model.bands[b] < -60) continue;
      pts.push([r.key, Math.max(-20, Math.min(20, r.rec.bands[b] - r.model.bands[b]))]);
    }
    const sp = pts.length >= 3 ? spline(pts, lam) : { at: () => 0 };
    const lo = Math.min(...pts.map(p => p[0])), hi = Math.max(...pts.map(p => p[0])); // (no data past the ends: held)
    rows.forEach(row => row.db.push(+Math.max(-45, Math.min(15, at(row.k, b) + 0.7 * sp.at(Math.max(lo, Math.min(hi, row.k))))).toFixed(1))); // (a damped step: the bands' skirts overlap)
  }
  const text = rows.map(r => `    { ${r.k}, { ${r.db.join(', ')} } },`).join('\n');
  src = src.replace(m[0], `const KnockKnot KNOCK_DB[] = {\n${text}\n};`);
  writeFileSync(file, src);
  console.log('KNOCK_DB written:\n' + text);
}
if (opt.json && opt.json !== true) writeFileSync(opt.json, JSON.stringify(out, null, 1));
