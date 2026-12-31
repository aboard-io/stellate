// Four short passages of the electric clavichord, for a listener: a riff with each setting of the pickups, the same with the mute half in and all
// the way in, the chain with the wah, and a bass line. 24 kHz, one channel, under 19 seconds each. Nothing here is committed.
//   node tools/listen/clavkeys.mjs [FOLDER]                     (S88_ENGINE_DIR=FOLDER before it: with the engine built there.
// Without it it is ui/s88engine.wasm, which is this sound only after a build of this tree: sh wasm/build.sh)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { engine, SR } from '../../tests/table/harness.mjs';

import {M} from '../../tests/table/keys-harness.mjs';
/** @typedef {{name:string, insert:object,patch:object,notes:number[][],bpm:number,inserts:string[],sound:{patch:string}}} Preset */
/** @typedef {{patch:object,inserts?:object[],notes:number[][],bpm:number,len?:number}} Passage */
/** @param {string} file @param {string} name @returns {Preset} */
function preset(file, name) {
  /** @type {Preset[]} */
  const items = JSON.parse(readFileSync(new URL('../../ui/presets/' + file + '.json', import.meta.url), 'utf8'));
  const item = items.find(p => p.name === name);
  if (!item) throw Error('Missing preset ' + name);
  return item;
}
const to = resolve(process.argv[2] || 'build/listen/clavkeys'); mkdirSync(to, { recursive: true });
const insert = (/** @type {string} */ name) => M.insert(preset('inserts', name).insert);
const PLAIN = { type: 'STRUCK', wave: 3, level: 80, vel: 0, pos: 64, posY: 64, posZ: 64, damp: 50, snap: 50 };
const plain = (/** @type {object} */ set) => M.patch({ name: 'clav', filter: 0, slop: 0, ops: [M.op({ ...PLAIN, ...set })] });
/** a song of one track: notes [step, key, steps, velocity] */
const song = (/** @type {Passage} */ { patch, inserts = [], notes, bpm, len = 32 }) => {
  const s = M.initSong(1), p = M.newPattern('A', len); p.notes = notes.map(([at, n, l, v]) => M.note({ s: at, n, l, v }));
  const t = M.newTrack(0, { name: 'clav', mode: 0, patch, patterns: [p], out: 0, inserts });
  return Object.assign(s, { bpm, tracks: [Object.assign(t, { level: 80, pan: 0, sends: [] })], buses: [], mix: Object.assign(M.MIX_DEFAULTS(), { comp: 0, glue: 0, tape: 0, limiter: 0 }) });
};
const play = async (/** @type {Passage} */ what, /** @type {number} */ secs) => { const e = await engine(); if (e.call('setSong', JSON.stringify(song(what)), 1) !== true) throw Error('the engine refused the song'); e.call('transport', { mode: 'SONG' }); e.call('play'); const a = e.render(secs); return a.L.map((v, i) => (v + Number(a.R[i])) / 2); };
const joined = (/** @type {Float32Array[]} */ ...l) => { const r = new Float32Array(l.reduce((n, x) => n + x.length, 0)); let at = 0; for (const x of l) { r.set(x, at); at += x.length; } return r; };
/** half the rate: a windowed sinc under 11 kHz, every second sample */
const half = (/** @type {Float32Array} */ x) => { const N = 48, h = Array.from({ length: 2 * N + 1 }, (_, i) => { const n = i - N, w = 0.42 + 0.5 * Math.cos(Math.PI * n / N) + 0.08 * Math.cos(2 * Math.PI * n / N), f = 11000 / SR; return w * (n ? Math.sin(2 * Math.PI * f * n) / (Math.PI * n) : 2 * f); }), y = new Float32Array(x.length >> 1); for (let i = 0; i < y.length; ++i) { let s = 0; for (let k = 0; k <= 2 * N; ++k) s += Number(h[k]) * (x[2 * i + k - N] || 0); y[i] = s; } return y; };
const save = (/** @type {string} */ name, /** @type {Float32Array} */ x) => {
  const y = half(x); let most = 0; for (const v of y) most = Math.max(most, Math.abs(v)); const g = 0.7 / (most || 1), b = Buffer.alloc(44 + y.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + y.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR / 2, 24); b.writeUInt32LE(SR, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(y.length * 2, 40);
  y.forEach((v, i) => b.writeInt16LE(Math.round(v * g * 32767), 44 + i * 2)); const f = join(to, name + '.wav'); writeFileSync(f, b); console.log(`${f}  ${(y.length / SR * 2).toFixed(1)} s, made ${(20 * Math.log10(g)).toFixed(1)} dB louder`);
};
const wah = preset('chains', 'Clav through a wah chain'), RIFF = wah.notes, bar = 32 * 60 / 105 / 4;
const riff = (/** @type {object} */ set, bpm = 105) => play({ patch: plain(set), notes: RIFF, bpm }, bar);
if (bar * 4 >= 19) throw Error('too long');
save('1-pickups-under-over-both-against', joined(...await Promise.all([0, 30, 60, 90].map(cons => riff({ cons })))));
save('2-muted-none-half-full', joined(...await Promise.all([0, 35, 100].map(breath => riff({ breath })))));
save('3-wah', await play({ patch: M.patch(preset('patches', wah.sound.patch).patch), inserts: wah.inserts.map(insert), notes: RIFF, bpm: wah.bpm }, 9.6));
save('4-bass', await play({ patch: plain({ cons: 0, damp: 50 }), bpm: 96, notes: [[0, 29, 3, 116], [3, 29, 1, 52], [4, 41, 1, 110], [6, 36, 2, 96], [8, 39, 2, 104], [10, 41, 1, 60], [11, 41, 1, 112], [13, 36, 1, 84], [14, 34, 2, 100], [16, 29, 3, 122], [19, 29, 1, 48], [20, 41, 1, 114], [22, 44, 2, 100], [24, 46, 2, 118], [27, 44, 1, 88], [28, 41, 1, 108], [30, 36, 1, 80], [31, 34, 1, 92]] }, 10));
