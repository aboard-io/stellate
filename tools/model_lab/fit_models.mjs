#!/usr/bin/env node
// Automated Physical Model Fitter & Registry Tracker for Stellate 88
// Fits all 24 C++ acoustic physical models (physId 31..54) against real ROM recordings in ui/samples.wav
// using live WASM DSP evaluation via the engine's `setModelFit` command!
//
// Usage:
//   node tools/model_lab/fit_models.mjs             # dry-run report
//   node tools/model_lab/fit_models.mjs --apply     # writes AcousticFitTables.h, kits/model-kit/registry.json, MODELING_REPORT.md
import {seeds} from './membrane.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { MODELS } from './catalog.mjs';

const drumsOnly = process.argv.includes('--drums');
const metal = process.argv.find(a=>a.startsWith('--metal='))?.slice(8);
const APPLY = process.argv.includes('--apply');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SAMPLE_RATE = 48000;
const BLOCK = 128;

// ---------------------------------------------------------------- WAV / ROM sample loader
function loadRomSamples() {
  const metaRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'ui/samples.json'), 'utf8'));
  const meta = Array.isArray(metaRaw) ? metaRaw : (metaRaw.samples || []);
  const wav = fs.readFileSync(path.join(ROOT, 'ui/samples.wav'));
  // Find 'data' chunk
  let off = 12;
  let dataStart = 44;
  while (off + 8 <= wav.length) {
    const id = wav.toString('ascii', off, off + 4);
    const sz = wav.readUInt32LE(off + 4);
    if (id === 'data') { dataStart = off + 8; break; }
    off += 8 + sz;
  }
  const byGroup = new Map();
  for (const m of meta) {
    const key = String(m.group || m.name || '').toUpperCase();
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(m);
  }
  function extract(groupName, targetMidi, durSec) {
    const list = byGroup.get(String(groupName).toUpperCase());
    if (!list || !list.length) return null;
    // Choose closest pitch / highest velocity layer
    let best = list[0];
    let bestDist = Infinity;
    for (const s of list) {
      const d = Math.abs((s.root || 60) - targetMidi) - (s.vel || 1) * 0.5;
      if (d < bestDist) { bestDist = d; best = s; }
    }
    const srcRate = best.rate || 32000;
    const pitchRatio = targetMidi == null ? 1 : Math.pow(2, (targetMidi - (best.root || targetMidi)) / 12);
    const step = (srcRate / SAMPLE_RATE) * Math.max(0.5, Math.min(2.0, pitchRatio));
    const nOut = Math.floor(durSec * SAMPLE_RATE);
    const out = new Float32Array(nOut);
    const baseByte = dataStart + (best.offset || 0) * 2;
    const srcLen = best.len || 0;
    const loop = Array.isArray(best.loop) && best.loop.length === 2 ? best.loop : null;
    let pos = 0;
    for (let i = 0; i < nOut; i++) {
      if (pos >= srcLen - 1) {
        if (loop && loop[1] > loop[0] + 1) pos = loop[0] + ((pos - loop[0]) % (loop[1] - loop[0]));
        else break;
      }
      const i0 = Math.max(0, Math.min(srcLen - 2, Math.floor(pos)));
      const fr = pos - i0;
      const b0 = baseByte + i0 * 2;
      if (b0 + 4 > wav.length) break;
      const s0 = wav.readInt16LE(b0) / 32768;
      const s1 = wav.readInt16LE(b0 + 2) / 32768;
      out[i] = s0 + (s1 - s0) * fr;
      pos += step;
    }
    return out;
  }
  return { extract };
}

// ---------------------------------------------------------------- Perceptual Feature Extraction (Bark-like Goertzel + Envelope)
const BAND_HZ = [55, 85, 125, 180, 260, 370, 520, 740, 1040, 1450, 2000, 2750, 3800, 5200, 7200, 10000];
const WINDOWS = [[0, 0.045], [0.045, 0.25], [0.25, 0.70]];

function normalizeRms(sig) {
  let sum2 = 0;
  for (let i = 0; i < sig.length; i++) sum2 += sig[i] * sig[i];
  const rms = Math.sqrt(sum2 / Math.max(1, sig.length));
  if (rms < 1e-6) return { sig, rms: 0 };
  const out = new Float32Array(sig.length);
  const g = 0.1 / rms;
  for (let i = 0; i < sig.length; i++) out[i] = sig[i] * g;
  return { sig: out, rms };
}

function bandEnergyDb(sig, i0, i1, hz) {
  const n = Math.max(32, Math.min(i1 - i0, 2048));
  if (i0 + n > sig.length) return -60;
  const w = 2 * Math.PI * hz / SAMPLE_RATE;
  const coeff = 2 * Math.cos(w);
  let s1 = 0, s2 = 0;
  for (let i = 0; i < n; i++) {
    const win = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1));
    const s0 = sig[i0 + i] * win + coeff * s1 - s2;
    s2 = s1; s1 = s0;
  }
  const p = Math.max(1e-12, (s1 * s1 + s2 * s2 - coeff * s1 * s2) / (n * n));
  return 10 * Math.log10(p);
}

function extractFeatures(raw) {
  const { sig, rms } = normalizeRms(raw);
  const spec = [];
  for (const [t0, t1] of WINDOWS) {
    const i0 = Math.floor(t0 * SAMPLE_RATE);
    const i1 = Math.min(sig.length, Math.floor(t1 * SAMPLE_RATE));
    const row = [];
    for (const hz of BAND_HZ) row.push(bandEnergyDb(sig, i0, i1, hz));
    // Mean-center each window slightly so timbre shape dominates over raw window gain
    const m = row.reduce((a, b) => a + b, 0) / row.length;
    for (let k = 0; k < row.length; k++) row[k] -= m;
    spec.push(row);
  }
  // 12-frame log-RMS envelope (normalized to peak frame)
  const nFrames = 12;
  const fLen = Math.floor(sig.length / nFrames);
  const env = [];
  let maxDb = -90;
  for (let f = 0; f < nFrames; f++) {
    let e = 0;
    const a = f * fLen, b = a + fLen;
    for (let i = a; i < b; i++) e += sig[i] * sig[i];
    const db = 10 * Math.log10(Math.max(1e-10, e / Math.max(1, fLen)));
    env.push(db);
    if (db > maxDb) maxDb = db;
  }
  for (let f = 0; f < nFrames; f++) env[f] -= maxDb;
  return { spec, env, rms };
}

function fitLoss(refF, candF) {
  if (candF.rms < 1e-5) return 9999;
  let specErr = 0;
  for (let w = 0; w < WINDOWS.length; w++) {
    const weight = w === 0 ? 1.25 : (w === 1 ? 1.1 : 0.75);
    for (let b = 0; b < BAND_HZ.length; b++) {
      const d = refF.spec[w][b] - candF.spec[w][b];
      specErr += weight * d * d;
    }
  }
  specErr /= (WINDOWS.length * BAND_HZ.length);
  let envErr = 0;
  for (let f = 0; f < refF.env.length; f++) {
    const d = Math.max(-40, refF.env[f]) - Math.max(-40, candF.env[f]);
    envErr += d * d;
  }
  envErr /= refF.env.length;
  return specErr + 0.55 * envErr;
}

function scoreFromLoss(loss) {
  // Perceptual 0..100 score (lower loss = higher Fit Score)
  return Math.max(0, Math.min(100, Math.round((100 * Math.exp(-Math.sqrt(Math.max(0, loss)) / 24)) * 10) / 10));
}

// ---------------------------------------------------------------- WASM Engine Harness
async function bootWasm() {
  const code = fs.readFileSync(path.join(ROOT, 'ui/s88engine.js'), 'utf8');
  const sb = { console, Math, Date, TextDecoder, TextEncoder, ArrayBuffer, SharedArrayBuffer, Uint8Array, Int32Array, Float32Array, Float64Array, DataView, WebAssembly, URL, performance, crypto, setTimeout, clearTimeout };
  sb.globalThis = sb; sb.self = sb;
  vm.runInNewContext(code, sb);
  const m = await sb.S88Engine({ wasmBinary: fs.readFileSync(path.join(ROOT, 'ui/s88engine.wasm')) });
  const alloc = s => { const b = Buffer.from(s + '\0', 'utf8'); const p = m._malloc(b.length); m.HEAPU8.set(b, p); return p; };
  const call = (c, a = []) => {
    const pa = alloc(c), pb = alloc(JSON.stringify(a));
    const r = m.UTF8ToString(m._s88_call(pa, pb));
    m._free(pa); m._free(pb);
    return JSON.parse(r);
  };
  m._s88_init(SAMPLE_RATE, BLOCK);
  return { m, call };
}

function makeInst(prog) {
  return {
    instrument: 'N9', gain: 0.90,
    parts: [
      { id: 'b', kind: 'bus', set: { gain: 1 }, fit: [] },
      { id: 'dd', kind: 'ddsp', set: {
        program: prog, morphTarget: prog, morph: 0, bright: 0.54, breath: 0.25, warmth: 0.54,
        vibrato: 0.05, inharm: 0.45, brassiness: 0.55, unison: 0.50, strike: 0.62,
        coreA: 0, coreB: 0, couple: 0, pcmA: -1, pcmB: -1, pcmStart: 0, pcmLoop: 1, pcmRev: 0,
        busIn: 0, busFx: 0, cubeIdx: 0, level: 0.94, velSens: 0.80, attack: 0.002, decay: 1.2, sustain: 0.90, release: 0.35
      }, fit: [] },
      { id: 'f', kind: 'filter.svf', set: { cutoff: 16000, res: 0.08, mode: 0, envAmt: 0.1, envDecay: 0.32, keyTrack: 0.2 }, fit: [] },
    ],
    joins: [{ excite: 'dd', on: 'b' }],
    radiate: [{ from: 'b', to: 'f' }],
    play: { exciters: ['dd'], dampers: [], soft: 0.28, loud: 1.0, release: 0.04 },
    controls: [], lanes: []
  };
}

function renderModel(wasm, mdl, vec) {
  if (!wasm.call('setModelFit', [mdl.id, vec]).ok) throw Error('Fit rejected '+mdl.id);
  const op = {
    type: 'BUILT', inst: makeInst(mdl.prog), level: 100, ratio: 3, keytrack: 1, vel: 60, pw: 50, fb: 50,
    env: { a: 1, d: mdl.isDrum ? 600 : 1200, s: mdl.isDrum ? 0 : 90, r: 220 },
    pos: 0, posY: 56, posZ: 64, damp: 55, snap: 65, cons: 60, breath: 35
  };
  const patch = { name: mdl.name, note: 60, algo: 11, filter: 0, gain: 0, ops: [op] };
  const pat = { len: 16, notes: [{ s: 0, n: mdl.isDrum ? 0 : mdl.midi, l: mdl.isDrum ? 2 : 12, v: mdl.vel }] };
  const tr = { name: mdl.name, mode: mdl.isDrum ? 3 : 1, level: 85, pan: 0, div: 2, patch, patterns: [pat] };
  if (mdl.isDrum) tr.kit = [patch];
  const song = {
    v: 5, bpm: 120, master: 85,
    mix: { gain: 0, limiter: 0, comp: 0, glue: 0, tape: 0, monoBass: 0, dither: 0 },
    scenes: [{ id: 's1', name: 'A', pats: [0] }],
    sections: [{ scene: 's1', bars: 2, repeat: 1 }],
    tracks: [tr]
  };
  wasm.call('allOff');
  if(!wasm.call('setSong', [JSON.stringify(song), 1]))throw Error('Song rejected');
  for(let i=0;i<16;i++)wasm.m._s88_process(BLOCK);
  wasm.call('noteOn', [0, mdl.isDrum ? 0 : mdl.midi, mdl.vel]);
  const nTotal = Math.floor(mdl.dur * SAMPLE_RATE);
  const out = new Float32Array(nTotal);
  let pos = 0, nans = 0;
  while (pos < nTotal) {
    wasm.m._s88_process(BLOCK);
    const pl = wasm.m._s88_out_left() >> 2;
    const pr = wasm.m._s88_out_right() >> 2;
    for (let i = 0; i < BLOCK && pos < nTotal; i++, pos++) {
      const s = 0.5 * (wasm.m.HEAPF32[pl + i] + wasm.m.HEAPF32[pr + i]);
      if (!Number.isFinite(s)) { nans++; out[pos] = 0; }
      else out[pos] = s;
    }
  }
  return { out, nans };
}

// ---------------------------------------------------------------- Code Generation (AcousticFitTables.h)
function generateHeader(results) {
  const rows = [];
  for (const r of results) {
    const nums = r.bestVec.map(v => {
      const rounded = Math.abs(v) >= 100 ? v.toFixed(1) : (Math.abs(v) >= 10 ? v.toFixed(2) : v.toFixed(3));
      return rounded + 'f';
    });
    rows.push(`    {{ ${nums.map(s => s.padStart(8)).join(', ')} }}, // ${r.id} (${r.prog}): ${r.name} [score ${r.baseScore} -> ${r.bestScore}]`);
  }
  return `// AcousticFitTables.h: Fitted physical parameter tables for Stellate 88 acoustic models (physId 31..54).
// Generated automatically by: node tools/model_lab/fit_models.mjs --apply
// Do not edit by hand — update tools/model_lab/catalog.mjs and re-run the fitter.
#pragma once

namespace s88 {
namespace acoustic {

constexpr int FIT_DIM = 8;

struct ModelFitRow {
    float p[FIT_DIM];
};

inline constexpr ModelFitRow DEFAULT_ACOUSTIC_FITS[24] = {
${rows.join('\n')}
};

} // namespace acoustic
} // namespace s88
`;
}

// ---------------------------------------------------------------- Main Optimization Loop
const rom = loadRomSamples();
const wasm = await bootWasm();
const results = [];
const prior = JSON.parse(fs.readFileSync(path.join(ROOT,'tools/model_lab/fitted_models.json'))).models;
const reference = m => {
  // Drum root is a key mapping. A drum hit must retain its recorded pitch.
  const data = rom.extract(m.sample,m.isDrum ? null : m.midi,m.dur);
  if (!data || !data.some(x=>Math.abs(x)>1e-5)) throw Error('Missing reference '+m.sample);
  return data;
};
const proposals = metal ? seeds(metal,MODELS.filter(m=>m.family==='DRUMS'),reference) : new Map();
for (const mdl of MODELS) {
  const current=prior.find(m=>m.id===mdl.id);
  if(drumsOnly&&!mdl.isDrum){results.push(current);continue;}
  const refWav=reference(mdl);
  const refF = extractFeatures(refWav);
  let bestVec = (current?.bestVec || mdl.defaults).slice();
  const baseRender = renderModel(wasm, mdl, bestVec);
  const baseLoss = fitLoss(refF, extractFeatures(baseRender.out));
  let bestLoss = baseLoss;
  let totalNans = baseRender.nans;

  for(const candidate of [mdl.defaults,...(proposals.get(mdl.id)||[])]){
    const r=renderModel(wasm,mdl,candidate);
    totalNans+=r.nans;
    const loss=fitLoss(refF,extractFeatures(r.out));
    if(!r.nans&&loss<bestLoss){bestLoss=loss;bestVec=candidate.slice();}
  }
  // Fast multi-pass coordinate descent with adaptive step shrinking (perceptual Bark + envelope loss)
  for (const frac of [0.22, 0.10, 0.04]) {
    for (let d = 0; d < bestVec.length; d++) {
      const [lo, hi] = mdl.bounds[d];
      const step = (hi - lo) * frac;
      for (const dir of [-1, 1]) {
        const cand = bestVec.slice();
        cand[d] = Math.max(lo, Math.min(hi, cand[d] + dir * step));
        if (Math.abs(cand[d] - bestVec[d]) < 1e-6) continue;
        const r = renderModel(wasm, mdl, cand);
        totalNans += r.nans;
        const l = fitLoss(refF, extractFeatures(r.out));
        if (l < bestLoss) {
          bestLoss = l;
          bestVec = cand;
        }
      }
    }
  }
  // Measure final RMS dB
  const fin = renderModel(wasm, mdl, bestVec);
  let sum2 = 0;
  for (let i = 0; i < fin.out.length; i++) sum2 += fin.out[i] * fin.out[i];
  const rmsDb = 20 * Math.log10(Math.max(1e-9, Math.sqrt(sum2 / Math.max(1, fin.out.length))));
  if (totalNans || !Number.isFinite(bestLoss) || rmsDb < -90) throw Error('Invalid render '+mdl.name);
  const baseScore = scoreFromLoss(baseLoss);
  const bestScore = scoreFromLoss(bestLoss);
  console.log(`  [${mdl.id}] ${mdl.name.padEnd(20)} ref=${mdl.sample.padEnd(14)} score: ${String(baseScore).padStart(5)} -> ${String(bestScore).padStart(5)}  RMS=${rmsDb.toFixed(1)}dB  NaN=${totalNans}`);
  results.push({
    id: mdl.id, prog: mdl.prog, name: mdl.name, family: mdl.family, sample: mdl.sample,
    params: mdl.params, baseVec: current?.bestVec || mdl.defaults, bestVec: bestVec.map(v => Number(v.toFixed(4))),
    baseScore, bestScore, delta: Number((bestScore - baseScore).toFixed(1)),
    rmsDb: Number(rmsDb.toFixed(1)), nans: totalNans
  });
}

if (APPLY) {
  fs.writeFileSync(path.join(ROOT, 'tools/model_lab/fitted_models.json'), JSON.stringify({ updatedAt: new Date().toISOString(), models: results }, null, 2));
  fs.writeFileSync(path.join(ROOT, 'src/stellate88/AcousticFitTables.h'), generateHeader(results));

  const regPath = path.join(ROOT, 'kits/model-kit/registry.json');
  const reg = fs.existsSync(regPath) ? JSON.parse(fs.readFileSync(regPath, 'utf8')) : { runs: [] };
  const avgScore = Number((results.reduce((a, r) => a + r.bestScore, 0) / Math.max(1, results.length)).toFixed(1));
  const runEntry = {
    timestamp: new Date().toISOString(),
    modelCount: results.length,
    refitCount: drumsOnly ? results.filter(r=>r.id<=42).length : results.length,
    scope: drumsOnly ? "percussion" : "all", backend: metal ? "Metal seeds + WASM" : "WASM",
    avgScore,
    totalNans: results.reduce((a, r) => a + r.nans, 0),
    byFamily: Object.fromEntries([...new Set(results.map(r => r.family))].map(fam => {
      const sub = results.filter(r => r.family === fam);
      return [fam, Number((sub.reduce((a, r) => a + r.bestScore, 0) / sub.length).toFixed(1))];
    })),
  };
  reg.latest = runEntry;
  reg.models = results;
  reg.runs.push(runEntry);
  fs.writeFileSync(regPath, JSON.stringify(reg, null, 2));

  const md = [
    '# Stellate 88 Physical Modeling Report',
    '',
    `Updated: **${runEntry.timestamp}** · Models in catalog: **${results.length}** · Last run: **${runEntry.scope}** · Catalog Avg Fit Score: **${avgScore}/100** · Total NaNs: **${runEntry.totalNans}**`,
    '',
    '## Family Summary',
    '| Family | Avg Fit Score |',
    '|---|---|',
    ...Object.entries(runEntry.byFamily).map(([k, v]) => `| ${k} | **${v}** / 100 |`),
    '',
    '## Individual Fitted Models (`physId 31..54`, Neural9 `prog 159..182`)',
    '| ID | Prog | Model | Family | Ref Sample | Before | After | Δ | RMS dB | NaNs |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...results.map(r => `| ${r.id} | ${r.prog} | **${r.name}** | ${r.family} | \`${r.sample}\` | ${r.baseScore} | **${r.bestScore}** | ${r.delta >= 0 ? '+' : ''}${r.delta} | ${r.rmsDb} dB | ${r.nans} |`),
    '',
    'Re-run fitting anytime with:',
    '```sh',
    'node tools/model_lab/fit_models.mjs --apply',
    'sh wasm/build.sh',
    '```',
  ].join('\n') + '\n';
  fs.writeFileSync(path.join(ROOT, 'docs/MODELING_REPORT.md'), md);
  console.log(`\nApplied fitted parameters -> src/stellate88/AcousticFitTables.h, kits/model-kit/registry.json, docs/MODELING_REPORT.md (avg score: ${avgScore}/100)`);
}
