// What the Synthbook's tests play its pages with: the program with no screen, and the shipping engine (ui/s88engine.wasm).
//   page(id)               the page opened and put on a track, as its commands do; from then on set(state) and song()
//   hear(song, o)          the engine playing it: { l, r }. o.keys: [[note, on, off, vel]] in seconds; o.play: its pattern goes round
//                          instead; o.at(seconds): [path, value] edits to make as it sounds, or null
//   seen(sounds, at, secs) what an ear would go by: the levels in dB of 24 bands on each side, and of how the sides differ, every tenth of a second, as they are
//                          on average over SOUNDS, which are the same thing begun at different moments: [[a sound, its start], …]
//   apart(a, b)            how far two of those are: the two moments they differ most, there the six bands that do, in dB
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), root = new URL('../', import.meta.url);
export const H = require('./headless.js').boot(); await H.ready;
export const SR = 48000, { S88: M, S88Racks: R, S88Ops: O, S88SynthbookLab: Lab, S88LabStore: Store } = window;
// (an engine built elsewhere: S88_ENGINE_DIR=build/mine)
const base = resolve(process.env.S88_ENGINE_DIR || fileURLToPath(new URL('ui/', root)), 's88engine'), factory = require(base + '.js'), wasmBinary = readFileSync(base + '.wasm');
export const lib = n => { for (const d of ['', 'modular/']) { try { return readFileSync(new URL('ui/spl/libraries/' + d + n + '.spl', root), 'utf8'); } catch { /* (the other folder) */ } } return null; };
export async function engine() {
  const m = await factory({ wasmBinary, print() {}, printErr() {} }); m._s88_init(SR, 128);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  return { call: (cmd, ...a) => { const p = str(cmd), q = str(JSON.stringify(a)); const r = m.UTF8ToString(m._s88_call(p, q)); m._free(p); m._free(q); return r; },
    process: () => { m._s88_process(128); const l = m._s88_out_left() >> 2, r = m._s88_out_right() >> 2; return [m.HEAPF32.subarray(l, l + 128), m.HEAPF32.subarray(r, r + 128)]; } };
}
export const blank = () => { const s = window.S88Schema.readSong(M.initSong(1)); s.master = 80; for (const p of s.tracks[0].patterns) p.notes = []; return s; };
export async function hear(song, o = {}) {
  const e = await engine(), late = Math.round((o.late || 0) * SR / 128), n = Math.ceil((o.secs || 1.5) * SR / 128), l = new Float32Array(n * 128), r = new Float32Array(n * 128); e.call('setSong', M.songForEngine(song)); for (let b = 0; b < 8; ++b) e.process();
  const todo = (o.keys || []).flatMap(([k, a, z, v = 100]) => [[a, 'noteOn', k, v], [z, 'noteOff', k, 64]]).sort((x, y) => x[0] - y[0]); if (o.play && !late) { e.call('transport', { mode: 'PATTERN' }); e.call('play'); }
  for (let b = 0; b < n; ++b) {
    const t = b * 128 / SR; if (o.play && late && b === late) { e.call('transport', { mode: 'PATTERN' }); e.call('play'); } while (todo.length && todo[0][0] <= t) { const [, cmd, k, v] = todo.shift(); e.call(cmd, o.t || 0, k, v); }
    const edit = o.at && o.at(t); if (edit && edit.length) e.call('setValues', edit); const [x, y] = e.process(); l.set(x, b * 128); r.set(y, b * 128);
  }
  if (!l.every(Number.isFinite)) throw new Error('not finite'); return { l, r };
}

const N = 2048, win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), cosT = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sinT = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N));
const fft = re => { const im = new Float64Array(N); for (let i = 1, j = 0; i < N; ++i) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let len = 2; len <= N; len <<= 1) for (let i = 0; i < N; i += len) for (let k = 0, h = len >> 1, st = N / len; k < h; ++k) { const c = cosT[k * st], s = -sinT[k * st], a = i + k, b = a + h, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } return im; };
const BANDS = 24, edges = Array.from({ length: BANDS + 1 }, (_, i) => 45 * Math.pow(16000 / 45, i / BANDS) * N / SR);
const HOP = SR / 40;
export const seen = (sounds, secs) => {
  const n = Math.floor(secs * 10), sum = Array.from({ length: n }, () => new Float64Array(BANDS * 3));
  for (const [{ l, r }, at] of sounds) for (let i = 0; i < n * 4; ++i) {
    const from = Math.round(at * SR) + i * HOP - N / 2, [a, b] = [l, r].map(x => { const re = new Float64Array(N); for (let k = 0; k < N; ++k) re[k] = (x[from + k] || 0) * win[k]; return [re, fft(re)]; }), f = sum[i >> 2];
    for (let q = 0; q < BANDS; ++q) { let L = 0, R = 0, D = 0; const lo = Math.max(1, Math.floor(edges[q])), hi = Math.max(lo + 1, Math.floor(edges[q + 1])); for (let k = lo; k < hi; ++k) { L += a[0][k] ** 2 + a[1][k] ** 2; R += b[0][k] ** 2 + b[1][k] ** 2; D += ((a[0][k] - b[0][k]) ** 2 + (a[1][k] - b[1][k]) ** 2) / 2; }
      for (const [k, e] of [L, R, D].entries()) f[k * BANDS + q] += e / (N * N / 16) / 4 / sounds.length; }
  }
  return sum.map(f => Array.from(f, e => Math.max(-58, 10 * Math.log10(e + 1e-12))));
};
export const apart = (a, b) => { const top = (l, n) => l.sort((x, y) => y - x).slice(0, n).reduce((s, v) => s + v, 0) / n; return top(a.slice(0, b.length).map((f, i) => top(f.map((v, k) => Math.abs(v - b[i][k])), 6)), 2); };
/** the page on a track, by its commands */
export async function page(id) {
  const C = window.S88C; await C.exec('song.init', {}, { confirmed: true }); await C.exec('synthbook.open', { value: id }); await C.exec('synthbook.keep', { riff: true });
  const p = Lab.PAGES.find(x => x.id === id), t = Lab.track(); if (t < 0) throw new Error(id + ' is on no track');
  return { p, t, state: () => Store.state('synthbook').sheets[id], set: o => { for (const [control, value] of Object.entries(o)) if (C.exec('synthbook.set', { control, value }) === false) throw new Error(control + ': ' + C.whyNot('synthbook.set', { control, value })); }, song: () => Lab.solo() };
}
