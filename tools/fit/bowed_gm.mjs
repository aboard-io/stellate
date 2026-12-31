#!/usr/bin/env node
// The bowed General MIDI programs: each program's model against the table trim on the notes
// held out by tools/fit/audit.mjs, by the same objective, with what each part of the score says.
//   node tools/fit/bowed_gm.mjs score [PROG=Preset name ...]   needs build/s88fit and the audit's held-out lists (--cache)
//   node tools/fit/bowed_gm.mjs render OUT.wav PROG|Preset name KEY VEL SECONDS
//   node tools/fit/bowed_gm.mjs cpu [PROG=Preset name ...]     a voice of a chord of eight, % of real time
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { banks } from '../../tests/banks.mjs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeWav } from '../wind_measure.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const engine = resolve(process.env.S88_ENGINE_DIR || join(ROOT, 'ui'));
const require = createRequire(import.meta.url);
export const SR = 48000, BLOCK = 128;
export const GM = require(join(ROOT, 'ui/os/doc/gm-table.js'));
export const patches = JSON.parse(readFileSync(join(ROOT, 'ui/presets/patches.json'), 'utf8'));
const CACHE = '/tmp/s88-gm-audit-cache', OWN = '/tmp/s88-bowed-gm';
const BOWED = [40, 41, 42, 43, 44, 45, 48, 49, 110];

/** The engine in node, with samples and wavetables. */
export async function boot() {
  const S88Engine = require(join(engine, 's88engine.js'));
  const m = await S88Engine({ wasmBinary: readFileSync(join(engine, 's88engine.wasm')), print() {}, printErr() {} });
  const str = (/** @type {string} */ s) => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n); m.stringToUTF8(s, p, n); return p; };
  m._s88_init(SR, BLOCK);
  banks(m, S88Engine);
  const call = (/** @type {string} */ cmd, /** @type {any[]} */ ...args) => { const a = str(cmd), b = str(JSON.stringify(args)); const r = JSON.parse(m.UTF8ToString(m._s88_call(a, b))); m._free(a); m._free(b); return r; };
  /** notes: [start, seconds, key, velocity]. Two ears back, and the price in % of real time. */
  const play = (/** @type {any} */ patch, /** @type {number[][]} */ notes, /** @type {number} */ secs) => {
    call('setSong', JSON.stringify({ v: 5, tracks: [{ patch, midiCh: 1, sends: [0, 0, 0] }] }), 1);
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
/** A program as the table plays it (what: undefined), the table trim, or a preset by name. */
export function patchOf(/** @type {number} */ prog, /** @type {string|undefined} */ what) {
  if (what === undefined || what === 'table') return GM.patch(prog, { patches });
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
    for (const h of held) for (const what of ['table', name]) {
      const { L } = play(patchOf(prog, what), [[0, 1.4, h.key, 100]], 1.6);
      const wav = join(OWN, `p${prog}-${what === 'table' ? 'table' : 'mod'}-${h.key}-${items.length}.wav`);
      writeFileSync(wav, writeWav(SR, L)); items.push({ prog, what, h, wav });
    }
  }
  const job = {
    kind: 'brass', sr: SR, threads: 3, cache: join(CACHE, 'fit-feats'), weights: { H: 1, T: .3, A: .3, N: .3, B: .5, C: 1, L: .2 }, dims: [], set: {},
    notes: items.map((it, i) => ({ id: 'n' + i, model: it.prog * 2 + (it.what === 'table' ? 0 : 1), key: it.h.key, f0: it.h.f0, group: 'held', dur: Math.round(100 * Math.min(1.4, it.h.end - it.h.start)) / 100, ref: { file: it.h.wav, start: it.h.start, end: Math.min(it.h.end, it.h.start + 1.4) }, modelFile: it.wav })),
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
async function cpu(/** @type {string[]} */ args) {
  const { play } = await boot();
  // (the first seconds of any sound are the browser's compiler at work: play each once before it is timed)
  const cost = (/** @type {any} */ p, /** @type {number[][]} */ n) => { play(p, n, 2); return Math.min(...[0, 1, 2, 3].map(() => play(p, n, 1).cpu)); };
  const idle = cost({ name: 'idle', ops: [{ type: 'OFF' }] }, []);
  for (const { prog, name } of chosen(args)) for (const what of ['table', name]) {
    const key = prog === 43 ? 28 : prog === 42 ? 36 : 48, chord = [0, 4, 7, 12, 16, 19, 24, 28].map(k => [0, 1, key + k, 100]);
    console.log(`${prog} ${what}: ${((cost(patchOf(prog, what), chord) - idle) / 8).toFixed(2)}% a voice, of eight`);
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
async function main() {
  const [cmd, ...args] = process.argv.slice(2).filter(a => a !== '--notes');
  if (cmd === 'score') await score(args);
  else if (cmd === 'cpu') await cpu(args);
  else if (cmd === 'render') {
    const { play } = await boot(), [out, what, key, vel, secs] = args;
    const { L, R } = play(/^\d+$/.test(what) ? patchOf(parseInt(what), undefined) : patchOf(0, what), [[.05, +secs, +key, +vel]], +secs + .6);
    writeFileSync(out, writeWav(SR, L.map((x, i) => .5 * (x + R[i]))));
  }
}
