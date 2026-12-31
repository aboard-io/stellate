#!/usr/bin/env node
// Listen to the table presets at equal level.
//   node tools/fit/gm_listen.mjs [--out build/gm-listen]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { banks } from '../../tests/banks.mjs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const engine = resolve(process.env.S88_ENGINE_DIR || join(ROOT, 'ui'));
const require = createRequire(import.meta.url);
const GM = require(join(ROOT, 'ui/os/doc/gm-table.js'));
const S88Engine = require(join(engine, 's88engine.js'));
const patches = JSON.parse(readFileSync(join(ROOT, 'ui/presets/patches.json'), 'utf8'));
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

// Boot WASM with samples, tables
const m = await S88Engine({ wasmBinary: readFileSync(join(engine, 's88engine.wasm')), print() {}, printErr() {} });
const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
m._s88_init(SR, BLK);
banks(m, S88Engine);
const call = (cmd, ...args) => {
  const a = str(cmd), b = str(JSON.stringify(args));
  const r = m.UTF8ToString(m._s88_call(a, b));
  m._free(a); m._free(b);
  return JSON.parse(r);
};

function renderPhrase(patch, notes) {
  call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }), 1);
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

const rows = ['<!doctype html><meta charset="utf-8"><title>General MIDI</title><h1>General MIDI</h1>'];
for (const e of GM.entries) {
  const wav = `p${String(e.prog).padStart(3, '0')}.wav`;
  const { L, R } = renderPhrase(GM.patch(e.prog, { patches }), phraseFor(e.prog));
  writeWav16(join(OUT_DIR, wav), L, R);
  rows.push(`<p>${e.prog + 1}. ${e.name} · ${e.preset}</p><audio controls preload="none" src="${wav}"></audio>`);
}
writeFileSync(join(OUT_DIR, 'index.html'), rows.join('\n'));
