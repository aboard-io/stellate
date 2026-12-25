#!/usr/bin/env node
// Render a fair A/B listening set for every switched GM program into build/gm-listen/ (git-ignored):
// same short phrase in each instrument's natural register, network then model/synth, matched to equal RMS loudness (-20 dBFS),
// with an index.html that plays them in pairs, worst doubts first.
//   node tools/fit/gm_listen.mjs [--out build/gm-listen]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const GM = require(join(ROOT, 'ui/os/doc/gm-table.js'));
const S88Engine = require(join(ROOT, 'ui/s88engine.js'));
const patches = JSON.parse(readFileSync(join(ROOT, 'ui/presets/patches.json'), 'utf8'));
const auditPath = '/tmp/s88-gm-audit-cache/audit-results.json';
const audit = existsSync(auditPath) ? JSON.parse(readFileSync(auditPath, 'utf8')) : { rows: [] };
const auditByProg = new Map(audit.rows.map(r => [r.prog, r]));

const outArgIdx = process.argv.indexOf('--out');
const OUT_DIR = resolve(ROOT, outArgIdx >= 0 ? process.argv[outArgIdx + 1] : 'build/gm-listen');
mkdirSync(OUT_DIR, { recursive: true });

const SR = 48000, BLK = 128;

// Short natural-register musical phrases: [startSec, durSec, midiNote, vel]
function phraseFor(prog) {
  // Basses (32..39)
  if (prog >= 32 && prog <= 39) {
    return [
      [0.05, 0.36, 40, 88], [0.45, 0.36, 43, 82], [0.85, 0.36, 45, 92],
      [1.25, 0.36, 47, 86], [1.65, 0.55, 40, 96],
    ];
  }
  // Low winds / baritone sax / bassoon / timpani
  if ([47, 67, 70].includes(prog)) {
    return [
      [0.05, 0.38, 48, 86], [0.48, 0.38, 52, 92], [0.92, 0.38, 55, 88],
      [1.36, 0.72, 48, 96],
    ];
  }
  // High pitched mallets / flute / ocarina / tinkle bell
  if ([8, 9, 13, 73, 79, 112].includes(prog)) {
    return [
      [0.05, 0.32, 72, 82], [0.40, 0.32, 76, 88], [0.75, 0.32, 79, 94],
      [1.10, 0.32, 76, 84], [1.45, 0.65, 84, 92],
    ];
  }
  // Pads / synth strings / choir / atmosphere (88..103, 50, 51, 54) -> warm triad + gentle melodic top
  if ([50, 51, 54].includes(prog) || (prog >= 88 && prog <= 103)) {
    return [
      [0.05, 1.05, 57, 74], [0.07, 1.05, 60, 78], [0.09, 1.05, 64, 82],
      [1.18, 1.05, 53, 74], [1.20, 1.05, 60, 80], [1.22, 1.05, 65, 86],
    ];
  }
  // Synth drum (118) -> pitched tom fill
  if (prog === 118) {
    return [
      [0.05, 0.25, 57, 94], [0.35, 0.25, 55, 88], [0.65, 0.25, 52, 92],
      [0.95, 0.25, 48, 98], [1.30, 0.35, 45, 102],
    ];
  }
  // Keys / guitars / harp / brass / saxes / leads -> expressive 5-note phrase in middle register
  return [
    [0.05, 0.34, 60, 78], [0.42, 0.34, 64, 88], [0.79, 0.34, 67, 94],
    [1.16, 0.34, 69, 86], [1.53, 0.65, 67, 92],
  ];
}

function writeWav16(path, L, R) {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i]));
    const r = Math.max(-1, Math.min(1, R[i]));
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(r * 32767), 44 + i * 4 + 2);
  }
  writeFileSync(path, buf);
}

function normalizeRms(L, R, targetDb = -20) {
  let s = 0, pk = 0;
  for (let i = 0; i < L.length; i++) {
    s += 0.5 * (L[i] * L[i] + R[i] * R[i]);
    pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  }
  const rms = Math.sqrt(s / Math.max(1, L.length));
  if (rms < 1e-7) return;
  const want = Math.pow(10, targetDb / 20);
  let gain = want / rms;
  if (pk * gain > 0.89) gain = 0.89 / pk; // ceiling -1 dBFS
  for (let i = 0; i < L.length; i++) { L[i] *= gain; R[i] *= gain; }
}

// Boot WASM with samples, tables, and DDSP GM family cards
const m = await S88Engine({ wasmBinary: readFileSync(join(ROOT, 'ui/s88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(SR, BLK);
const loadBin = (fn, json, bytes) => {
  const pj = str(json), pb = m._malloc(bytes.length);
  m.HEAPU8.set(bytes, pb); fn(pj, pb, bytes.length); m._free(pj); m._free(pb);
};
loadBin((pj, pb, len) => m._s88_load_library(pj, pb, len), readFileSync(join(ROOT, 'ui/samples.json'), 'utf8'), readFileSync(join(ROOT, 'ui/samples.wav')));
loadBin((pj, pb, len) => m._s88_load_tables(pj, pb, len), readFileSync(join(ROOT, 'ui/tables.json'), 'utf8'), readFileSync(join(ROOT, 'ui/tables.wav')));
for (const name of ['ddsp-gm', ...Array.from({ length: 16 }, (_, i) => `ddsp-fam-${i}`)]) {
  const p = join(ROOT, 'ui/cards', name + '.bin');
  if (!existsSync(p)) continue;
  const bytes = readFileSync(p), pn = str(name), pj = str('{}'), pb = m._malloc(bytes.length);
  m.HEAPU8.set(bytes, pb); m._s88_load_card(pn, pj, pb, bytes.length);
  m._free(pn); m._free(pj); m._free(pb);
}
const call = (cmd, ...args) => {
  const a = str(cmd), b = str(JSON.stringify(args));
  const r = m.UTF8ToString(m._s88_call(a, b));
  m._free(a); m._free(b);
  return JSON.parse(r);
};

function renderPhrase(patch, notes) {
  call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
  m._s88_midi(0, 0xB0, 64, 0); m._s88_midi(0, 0xB0, 1, 0); m._s88_midi(0, 0xE0, 0, 64);
  m._s88_midi(0, 0xB0, 120, 0);
  for (let w = 0; w < 4; w++) m._s88_process(BLK);

  const endSec = Math.max(...notes.map(n => n[0] + n[1])) + 0.65;
  const totalBlocks = Math.ceil(endSec * SR / BLK);
  const L = new Float32Array(totalBlocks * BLK);
  const R = new Float32Array(totalBlocks * BLK);

  const events = [];
  for (const [t, d, key, vel] of notes) {
    events.push({ blk: Math.floor(t * SR / BLK), st: 0x90, k: key, v: vel });
    events.push({ blk: Math.floor((t + d) * SR / BLK), st: 0x80, k: key, v: 0 });
  }
  events.sort((a, b) => a.blk - b.blk);

  let ei = 0;
  for (let b = 0; b < totalBlocks; b++) {
    while (ei < events.length && events[ei].blk <= b) {
      const ev = events[ei++];
      m._s88_midi(0, ev.st, ev.k, ev.v);
    }
    m._s88_process(BLK);
    const pl = m._s88_out_left() >> 2, pr = m._s88_out_right() >> 2;
    L.set(m.HEAPF32.subarray(pl, pl + BLK), b * BLK);
    R.set(m.HEAPF32.subarray(pr, pr + BLK), b * BLK);
  }
  normalizeRms(L, R, -20);
  return { L, R };
}

const switched = GM.entries.filter(e => e.source === 'model' || e.source === 'synth');
const items = [];

for (const e of switched) {
  const notes = phraseFor(e.prog);
  const pStr = String(e.prog).padStart(3, '0');
  const netWav = `p${pStr}-net.wav`;
  const newWav = `p${pStr}-new.wav`;

  const netAudio = renderPhrase(GM.patch(e.prog, { patches, forceNetwork: true }), notes);
  writeWav16(join(OUT_DIR, netWav), netAudio.L, netAudio.R);

  const newAudio = renderPhrase(GM.patch(e.prog, { patches }), notes);
  writeWav16(join(OUT_DIR, newWav), newAudio.L, newAudio.R);

  const a = auditByProg.get(e.prog) || {};
  // Doubt score (higher = listen first):
  //   1. Unheard synth patches (1000+)
  //   2. Models where margin over network is smallest (100 - (netLoss - modLoss))
  const margin = (a.netFitLoss != null && a.modFitLoss != null) ? (a.netFitLoss - a.modFitLoss) : 0;
  const doubt = e.source === 'synth' ? (1000 + e.prog) : (100 - margin);
  items.push({
    prog: e.prog, name: e.name, family: e.family, source: e.source, preset: e.preset,
    trim: e.trim, reason: e.reason, netWav, newWav,
    netLoss: a.netFitLoss ?? null, modLoss: a.modFitLoss ?? null,
    netCpu: a.netCpu ?? null, modCpu: a.modelCpu ?? null,
    margin: +margin.toFixed(1), doubt,
  });
}

items.sort((a, b) => b.doubt - a.doubt);

const unmeasured = GM.entries.filter(e => e.hearingKind === 'unmeasured-model');
const refitList = GM.entries.filter(e => e.refit);
const playFixList = GM.entries.filter(e => e.playabilityFix);

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>GM Switched Programs — Listening Set (Worst Doubts First)</title>
<style>
  body { font: 14px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 1120px; margin: 24px auto; padding: 0 16px; background: #141416; color: #e8e8ec; }
  h1, h2 { margin-top: 28px; color: #fff; }
  .meta { color: #a0a4b0; margin-bottom: 18px; }
  .card { border: 1px solid #2b2d36; border-radius: 8px; padding: 12px 14px; margin: 10px 0; background: #1b1c22; }
  .card.playing { border-color: #f0a830; background: #23211b; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; justify-content: space-between; }
  .title { font-weight: 600; font-size: 15px; }
  .badge { font-size: 11px; padding: 2px 7px; border-radius: 99px; font-weight: 600; text-transform: uppercase; }
  .badge.synth { background: #4a2a60; color: #e5b8ff; }
  .badge.model { background: #1f4b38; color: #9ff0c8; }
  .reason { color: #b6bac6; font-size: 13px; margin: 6px 0 8px; }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  button { background: #2c3140; color: #fff; border: 1px solid #444b60; border-radius: 6px; padding: 6px 12px; cursor: pointer; font-weight: 600; }
  button:hover { background: #3a4154; }
  button.pair { background: #d98218; border-color: #f0a830; color: #111; }
  button.pair:hover { background: #f0992c; }
  audio { height: 30px; max-width: 240px; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px; }
  th, td { border-bottom: 1px solid #2b2d36; padding: 6px 8px; text-align: left; }
  th { color: #a0a4b0; }
  #now { position: sticky; top: 0; background: #141416; padding: 8px 0; border-bottom: 1px solid #2b2d36; font-weight: 600; color: #f0a830; z-index: 5; }
</style>
</head>
<body>
<h1>General MIDI Switched Programs — Listening Set</h1>
<div class="meta">
  <strong>${items.length} switched programs</strong> (${items.filter(x => x.source === 'model').length} physical models + ${items.filter(x => x.source === 'synth').length} ordinary SPL synth patches),
  each rendered with the same short phrase in its natural register at equal RMS loudness (-20 dBFS),
  <strong>network first, then model/synth</strong>. Ordered <strong>worst doubts first</strong>: unheard synth patches first, then closest-margin models, then clear model winners.
</div>
<div id="now">Click "Play Pair (Net → New)" on any row to audition Network then Model/Synth back-to-back.</div>
<div id="list">
${items.map((it, idx) => `<div class="card" id="c-${it.prog}">
  <div class="row">
    <div class="title">#${idx + 1} · GM ${String(it.prog + 1).padStart(3, '0')} (${it.prog}) ${esc(it.name)} → <code>${esc(it.preset)}</code></div>
    <span class="badge ${it.source}">${it.source === 'synth' ? 'synth (unheard)' : `model (${it.margin >= 0 ? 'Δ ' + (-it.margin).toFixed(1) : '+' + (-it.margin).toFixed(1)} loss)`}</span>
  </div>
  <div class="reason">${esc(it.reason)} · trim ${it.trim >= 0 ? '+' : ''}${it.trim} dB</div>
  <div class="controls">
    <button class="pair" onclick="playPair(${it.prog}, '${it.netWav}', '${it.newWav}', '${esc(it.name)}', '${it.source}')">▶ Play Pair (Net → ${it.source === 'synth' ? 'Synth' : 'Model'})</button>
    <label>Net: <audio id="a-net-${it.prog}" controls preload="none" src="${it.netWav}"></audio></label>
    <label>${it.source === 'synth' ? 'Synth' : 'Model'}: <audio id="a-new-${it.prog}" controls preload="none" src="${it.newWav}"></audio></label>
  </div>
</div>`).join('\n')}
</div>

<h2>Kept on Network: 16 Unmeasured Acoustic Models (For a Person to Hear)</h2>
<p class="meta">No recordings in <code>../stellate-ref</code>; not switched by cost alone.</p>
<table>
  <tr><th>GM #</th><th>Program</th><th>Model preset</th><th>Reason</th></tr>
  ${unmeasured.map(e => `<tr><td>${e.prog}</td><td>${esc(e.name)}</td><td><code>${esc(e.modelPreset || '')}</code></td><td>${esc(e.reason)}</td></tr>`).join('\n')}
</table>

<h2>Kept on Network: 13 Models on the Refit List + 6 Playability Holdbacks</h2>
<table>
  <tr><th>GM #</th><th>Program</th><th>Category</th><th>Model preset</th><th>Reason</th></tr>
  ${refitList.map(e => `<tr><td>${e.prog}</td><td>${esc(e.name)}</td><td>Refit (worse held-out)</td><td><code>${esc(e.modelPreset || '')}</code></td><td>${esc(e.reason)}</td></tr>`).join('\n')}
  ${playFixList.map(e => `<tr><td>${e.prog}</td><td>${esc(e.name)}</td><td>Playability rail holdback</td><td><code>${esc(e.modelPreset || '')}</code></td><td>${esc(e.reason)}</td></tr>`).join('\n')}
</table>

<script>
let active = null;
function stopAll() {
  document.querySelectorAll('audio').forEach(a => { a.pause(); a.currentTime = 0; a.onended = null; });
  document.querySelectorAll('.card.playing').forEach(c => c.classList.remove('playing'));
}
function playPair(prog, netUrl, newUrl, name, src) {
  stopAll();
  const card = document.getElementById('c-' + prog);
  const aNet = document.getElementById('a-net-' + prog);
  const aNew = document.getElementById('a-new-' + prog);
  const now = document.getElementById('now');
  card.classList.add('playing');
  now.textContent = 'Playing GM ' + (prog + 1) + ' ' + name + ' — 1/2: NETWORK';
  aNet.currentTime = 0;
  aNet.onended = () => {
    setTimeout(() => {
      now.textContent = 'Playing GM ' + (prog + 1) + ' ' + name + ' — 2/2: ' + src.toUpperCase();
      aNew.currentTime = 0;
      aNew.onended = () => { card.classList.remove('playing'); now.textContent = 'Finished pair: ' + name; };
      aNew.play();
    }, 350);
  };
  aNet.play();
}
</script>
</body>
</html>`;

writeFileSync(join(OUT_DIR, 'index.html'), html);
console.log(`Rendered ${items.length} pairs (${items.length * 2} WAVs) and index.html into ${OUT_DIR}`);
