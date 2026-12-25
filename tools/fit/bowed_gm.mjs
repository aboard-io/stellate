#!/usr/bin/env node
// The bowed General MIDI programs (docs/GM-MODELS.md, "The bowed strings"): each program's model against its network on the notes
// held out by tools/fit/audit.mjs, by the same objective, with what each part of the score says.
//   node tools/fit/bowed_gm.mjs score [PROG=Preset name ...]   needs build/s88fit and the audit's held-out lists (--cache)
//   node tools/fit/bowed_gm.mjs render OUT.wav PROG|Preset name KEY VEL SECONDS
//   node tools/fit/bowed_gm.mjs listen                            build/gm-listen-bowed/index.html: before and now, to hear
//   node tools/fit/bowed_gm.mjs cpu [PROG=Preset name ...]     a voice of a chord of eight, % of real time
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeWav } from '../wind_measure.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
export const SR = 48000, BLOCK = 128;
export const GM = require(join(ROOT, 'ui/os/doc/gm-table.js'));
export const patches = JSON.parse(readFileSync(join(ROOT, 'ui/presets/patches.json'), 'utf8'));
const CACHE = '/tmp/s88-gm-audit-cache', OWN = '/tmp/s88-bowed-gm';
const BOWED = [40, 41, 42, 43, 44, 45, 48, 49, 110];

/** The engine in node, with the samples, the wavetables and the networks' cards. */
export async function boot() {
  const m = await require(join(ROOT, 'ui/s88engine.js'))({ wasmBinary: readFileSync(join(ROOT, 'ui/s88engine.wasm')), print() {}, printErr() {} });
  const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(SR, BLOCK);
  const give = (/** @type {Function} */ to, /** @type {string} */ json, /** @type {Buffer} */ bytes) => {
    const a = str(json), b = m._malloc(bytes.length);
    m.HEAPU8.set(bytes, b); to(a, b, bytes.length); m._free(a); m._free(b);
  };
  const read = (/** @type {string} */ f) => readFileSync(join(ROOT, 'ui', f));
  give(m._s88_load_library, read('samples.json').toString(), read('samples.wav'));
  give(m._s88_load_tables, read('tables.json').toString(), read('tables.wav'));
  for (const name of ['ddsp-gm', ...Array.from({ length: 16 }, (_, i) => 'ddsp-fam-' + i)])
    give((/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ n) => { const p = str(name); m._s88_load_card(p, a, b, n); m._free(p); }, '{}', read(`cards/${name}.bin`));
  const call = (/** @type {string} */ cmd, /** @type {any[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = JSON.parse(m.UTF8ToString(m._s88_call(a, b))); m._free(a); m._free(b); return r; };
  /** notes: [start, seconds, key, velocity]. Two ears back, and the price in % of real time. */
  const play = (/** @type {any} */ patch, /** @type {number[][]} */ notes, /** @type {number} */ secs) => {
    call('setSong', JSON.stringify({ tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }));
    for (let i = 0; i < 4; i++) m._s88_process(BLOCK);
    const blocks = Math.ceil(secs * SR / BLOCK), L = new Float32Array(blocks * BLOCK), R = new Float32Array(blocks * BLOCK);
    const ev = notes.flatMap(([at, d, k, v]) => [[at, 0x90, k, v], [at + d, 0x80, k, 0]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const t0 = process.cpuUsage(); // (the machine is shared: time on the clock says nothing)
    for (let i = 0, e = 0; i < blocks; i++) {
      while (e < ev.length && ev[e][0] * SR < (i + 1) * BLOCK) { m._s88_midi(0, ev[e][1], ev[e][2], ev[e][3]); e++; }
      m._s88_process(BLOCK);
      const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2;
      L.set(m.HEAPF32.subarray(l, l + BLOCK), i * BLOCK); R.set(m.HEAPF32.subarray(r, r + BLOCK), i * BLOCK);
    }
    return { L, R, cpu: (used => (used.user + used.system) / 10)(process.cpuUsage(t0)) / (blocks * BLOCK / SR * 1000) };
  };
  return { m, call, play };
}
/** A program as the table plays it (what: undefined), its network, or a preset by name. */
export function patchOf(/** @type {number} */ prog, /** @type {string|undefined} */ what) {
  if (what === 'network') return GM.patch(prog, { patches, forceNetwork: true });
  if (what === undefined) return GM.patch(prog, { patches });
  const p = patches.find((/** @type {any} */ x) => x.name === what);
  if (!p) throw new Error('no preset ' + what);
  return JSON.parse(JSON.stringify(p.patch));
}
function chosen(/** @type {string[]} */ args) {
  const pairs = args.map(a => { const [p, ...n] = a.split('='); return { prog: +p, name: n.join('=') }; });
  return pairs.length ? pairs : BOWED.map(prog => ({ prog, name: GM.entry(prog).preset || GM.entry(prog).modelPreset })).filter(x => x.name);
}

async function score(/** @type {string[]} */ args) {
  mkdirSync(OWN, { recursive: true });
  const { play } = await boot(), items = [];
  for (const { prog, name } of chosen(args)) {
    let held;
    try { held = JSON.parse(readFileSync(join(CACHE, `heldout-p${prog}-v1.json`), 'utf8')); } catch { continue; }
    for (const h of held) for (const what of ['network', name]) {
      const { L } = play(patchOf(prog, what), [[0, 1.4, h.key, 100]], 1.6);
      const wav = join(OWN, `p${prog}-${what === 'network' ? 'net' : 'mod'}-${h.key}-${items.length}.wav`);
      writeFileSync(wav, writeWav(SR, L)); items.push({ prog, what, h, wav });
    }
  }
  const job = {
    kind: 'brass', sr: SR, threads: 3, cache: join(CACHE, 'fit-feats'), weights: { H: 1, T: .3, A: .3, N: .3, B: .5, C: 1, L: .2 }, dims: [], set: {},
    notes: items.map((it, i) => ({ id: 'n' + i, model: it.prog * 2 + (it.what === 'network' ? 0 : 1), key: it.h.key, f0: it.h.f0, group: 'held', dur: Math.round(100 * Math.min(1.4, it.h.end - it.h.start)) / 100, ref: { file: it.h.wav, start: it.h.start, end: Math.min(it.h.end, it.h.start + 1.4) }, modelFile: it.wav })),
  };
  writeFileSync(join(OWN, 'job.json'), JSON.stringify(job));
  const out = JSON.parse(execFileSync(join(ROOT, 'build/s88fit'), ['score-wav', join(OWN, 'job.json')], { encoding: 'utf8', maxBuffer: 1 << 28 })).notes;
  const median = (/** @type {number[]} */ a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length & 1 ? s[h] : (s[h - 1] + s[h]) / 2; };
  let last = '';
  items.forEach((it, i) => {
    const group = `${it.prog} ${it.what}`, o = out[i];
    if (group !== last && it.h === items.find(x => x.prog === it.prog)?.h) {
      const mine = items.map((x, j) => [x, out[j]]).filter(([x]) => x.prog === it.prog && x.what === it.what).map(([, q]) => q.total ?? q.loss);
      console.log(`${group}: median ${median(mine).toFixed(1)}, mean ${(mine.reduce((a, b) => a + b, 0) / mine.length).toFixed(1)}`);
    }
    last = group;
    if (process.argv.includes('--notes')) console.log('   ', it.prog, it.what.slice(0, 12), it.h.key, JSON.stringify(o));
  });
}
// ---- the listening page: what General MIDI played before (the network) beside what it plays now
/** left and right as 16-bit WAV, at one loudness: the loudest second at -20 dB, or less where a peak would clip */
function wav16(/** @type {Float32Array} */ L, /** @type {Float32Array} */ R) {
  let loud = 1e-9, peak = 1e-9;
  for (let at = 0; at + SR <= L.length; at += SR / 4) {
    let sum = 0;
    for (let i = at; i < at + SR; i++) sum += (L[i] * L[i] + R[i] * R[i]) / 2;
    loud = Math.max(loud, Math.sqrt(sum / SR));
  }
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const gain = Math.min(.1 / loud, .95 / peak), b = Buffer.alloc(44 + L.length * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + L.length * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(L.length * 4, 40);
  for (let i = 0; i < L.length; i++) {
    b.writeInt16LE(Math.round(L[i] * gain * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(R[i] * gain * 32767), 46 + i * 4);
  }
  return b;
}
/** a tune as [beats, semitones from the first key, velocity], a beat's seconds, and how much of a beat is held */
const tune = (/** @type {number[][]} */ t, /** @type {number} */ key, /** @type {number} */ beat, /** @type {number} */ held) => {
  let at = .05;
  return t.map(([n, k, v]) => { const x = [at, n * beat * held, key + k, v]; at += n * beat; return x; });
};
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19].map((k, i) => [1, k, 70 + 3 * i]);
const SONG = [[1.5, 7, 80], [.5, 5, 74], [1, 4, 84], [1, 0, 70], [1, 2, 78], [1, 4, 88], [2, 5, 96], [1, 9, 104], [1, 7, 94], [2, 4, 80], [1, 2, 72], [1, -1, 70], [3, 0, 82]];
const REEL = [0, 4, 7, 4, 9, 7, 4, 7, 12, 7, 9, 7, 4, 2, 4, 7, 0, 4, 7, 4, 9, 7, 4, 7, 14, 12, 9, 7, 4, 2, 0].map((k, i) => [1, k, i % 4 ? 78 : 104]);
const HYMN = [[0, 7, 16, 24], [5, 9, 17, 21], [7, 14, 17, 23], [0, 7, 16, 24]];
const pieces = (/** @type {number} */ prog) => {
  const key = { 40: 60, 41: 53, 42: 43, 43: 31, 110: 62 }[prog] ?? 48, short = prog === 45;
  const chord = [0, 7, 12, 16].map(k => [.05, 3, key + k, 85]);
  const phrase = prog === 110 ? tune(REEL, key + 5, .14, .9)
    : short ? tune(REEL, key + 7, .2, .7)
      : prog >= 44 ? HYMN.flatMap((c, i) => c.map(k => [.05 + i * 1.8, 1.75, key - 5 + k, 74 + 8 * i])) : tune(SONG, key + 7, .42, .98);
  return { scale: tune(SCALE, key, prog === 49 ? .8 : .4, .95), chord, phrase };
};
async function listen() {
  const { play } = await boot(), out = join(ROOT, 'build/gm-listen-bowed');
  mkdirSync(out, { recursive: true });
  let html = '';
  for (const { prog, name } of chosen([])) {
    html += `<h2>${prog} ${GM.entries[prog].label}</h2><table><tr><th></th><th>Before: the network</th><th>Now: ${name}</th></tr>`;
    for (const [piece, notes] of Object.entries(pieces(prog))) {
      html += `<tr><th>${piece}</th>`;
      const secs = Math.max(...notes.map(n => n[0] + n[1])) + 1.2;
      for (const what of ['network', name]) {
        const file = `${prog}-${piece}-${what === 'network' ? 'before' : 'now'}.wav`, x = play(patchOf(prog, what), notes, secs);
        writeFileSync(join(out, file), wav16(x.L, x.R));
        html += `<td><audio controls preload="none" src="${file}"></audio></td>`;
      }
      html += '</tr>';
    }
    html += '</table>';
  }
  writeFileSync(join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Bowed strings in General MIDI</title>
<style>body{font:16px system-ui;margin:2em;max-width:60em}th{text-align:left;padding-right:1em;font-weight:500}audio{width:20em;max-width:100%}</style>
<h1>Bowed strings in General MIDI</h1><p>Each program before and now, at one loudness.</p>${html}`);
  console.log(join(out, 'index.html'));
}
async function cpu(/** @type {string[]} */ args) {
  const { play } = await boot();
  // (the first seconds of any sound are the browser's compiler at work: play each once before it is timed)
  const cost = (/** @type {any} */ p, /** @type {number[][]} */ n) => { play(p, n, 2); return Math.min(...[0, 1, 2, 3].map(() => play(p, n, 1).cpu)); };
  const idle = cost({ name: 'idle', ops: [{ type: 'OFF' }] }, []);
  for (const { prog, name } of chosen(args)) for (const what of ['network', name]) {
    const key = prog === 43 ? 28 : prog === 42 ? 36 : 48, chord = [0, 4, 7, 12, 16, 19, 24, 28].map(k => [0, 1, key + k, 100]);
    console.log(`${prog} ${what}: ${((cost(patchOf(prog, what), chord) - idle) / 8).toFixed(2)}% a voice, of eight`);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
async function main() {
  const [cmd, ...args] = process.argv.slice(2).filter(a => a !== '--notes');
  if (cmd === 'score') await score(args);
  else if (cmd === 'cpu') await cpu(args);
  else if (cmd === 'listen') await listen();
  else if (cmd === 'render') {
    const { play } = await boot(), [out, what, key, vel, secs] = args;
    const { L, R } = play(/^\d+(:network)?$/.test(what) ? patchOf(parseInt(what), what.includes(':') ? 'network' : undefined) : patchOf(0, what), [[.05, +secs, +key, +vel]], +secs + .6);
    writeFileSync(out, writeWav(SR, L.map((x, i) => .5 * (x + R[i]))));
}
}
