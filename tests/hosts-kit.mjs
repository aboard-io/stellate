// What the instrument host's tests share: the app in node, with no screen (tests/headless.js) with the studios' sounds, and
// the browser's engine to hear a song by.
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { banks } from './banks.mjs';
const require = createRequire(import.meta.url);
export const root = new URL('../', import.meta.url), H = require('./headless.js').boot(), SR = 48000;
await H.ready;
export const { S88App: A, S88C: C, S88Micro: MC, S88Racks: R, S88Doc: Doc, S88Hosts: Hosts, S88Ops: O, S88RackPasses: Passes } = window, M = H.M, V = H.V;
export const clone = x => JSON.parse(JSON.stringify(x));
const engineDir = process.env.S88_ENGINE_DIR || new URL('ui/', root).pathname;
const base = require('node:path').resolve(engineDir, 's88engine');
const S88Engine = require(base + '.js'), wasm = readFileSync(base + '.wasm');
export const lib = name => { for (const d of ['modular/', '']) { const p = new URL('ui/spl/libraries/' + d + name + '.spl', root); if (existsSync(p)) return readFileSync(p, 'utf8'); } return null; };
export const file = id => readFileSync(new URL('ui/spl/racks/' + id + '.spl', root), 'utf8');
/** an engine playing SONG: play(seconds) its left side, stereo(seconds), a call to it */
export const engine = async (song, prime = true, block = 128, live = false, rate = SR, rewind = false) => {
  const m = await S88Engine({ wasmBinary: wasm, print() {}, printErr() {} }); m._s88_init(rate, block); if (live) m._s88_live(1);
  const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
  banks(m, S88Engine);
  // Optional clean performance for null tests. Keep the exact same bank,
  // random state, and initial buffers for each side of a comparison.
  const clean = rewind ? m.HEAPU8.slice() : null;
  /** @param {object} next */
  const restart = next => {
    if (!clean) throw Error('Start this comparison with rewind enabled');
    m.HEAPU8.set(clean);
    if (call('setSong', JSON.stringify(next)) !== true) throw Error('Song refused');
  };
  const call = (cmd, ...args) => { const a = str(cmd), b = str(JSON.stringify(args)), r = m.UTF8ToString(m._s88_call(a, b)); m._free(a); m._free(b); try { return JSON.parse(r); } catch { return r; } };
  const stereo = (secs, size = block) => { const n = Math.round(secs * rate / block) * block / size, l = new Float32Array(n * size), r = new Float32Array(n * size);
    for (let b = 0; b < n; ++b) { m._s88_process(size); const p = m._s88_out_left() >> 2, q = m._s88_out_right() >> 2; l.set(m.HEAPF32.subarray(p, p + size), b * size); r.set(m.HEAPF32.subarray(q, q + size), b * size); } return { l, r }; };
  const play = secs => stereo(secs).l, status = () => JSON.parse(m.UTF8ToString(m._s88_status(0)));
  if (call('setSong', JSON.stringify(song)) !== true) throw new Error('the engine refused the song'); if (prime) play(0.02);
  return { restart, call, play, stereo, status, midi: (a, b, c) => m._s88_midi(0, a, b, c) };
};
export const rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length), peak = x => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
/** an empty song of N tracks */
export const init = async (n = 3) => { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); const s = clone(M.song); s.tracks = s.tracks.slice(0, n); s.scenes.forEach(q => { q.pats = q.pats.slice(0, n); }); Doc.load(s); };
export const mountRack = async (id, t) => { const b = await R.run(file(id), { lib }); if (!b.ok) throw new Error(id + ' line ' + b.line + ': ' + b.error); Doc.dispatch(R.mountOps(M.song, t, b.built[0]), { label: 'RACK' }); return b.built[0]; };
/** the pitch of a sound in Hz between LO and HI, by its autocorrelation, and how sure that is (0 to 1) */
export const pitchOf = (x, lo = 40, hi = 2000) => {
  const n = Math.min(x.length, 16384), a = x.subarray(x.length - n), from = Math.floor(SR / hi), to = Math.min(n >> 1, Math.ceil(SR / lo)), w = n - to, r = new Float64Array(to + 2); let e0 = 0; for (let i = 0; i < w; ++i) e0 += a[i] * a[i];
  let best = -1, at = 0; for (let k = from; k <= to + 1 && k < n - w + 1; ++k) { let s = 0, e = 0; for (let i = 0; i < w; ++i) { s += a[i] * a[i + k]; e += a[i + k] * a[i + k]; } r[k] = s / Math.sqrt(e0 * e || 1); if (r[k] > best) { best = r[k]; at = k; } }
  for (let k = from + 1; k < at; ++k) if (r[k] > best * 0.97 && r[k] >= r[k - 1] && r[k] >= r[k + 1]) { at = k; break; } // (the shortest period that is as good)
  const d = r[at - 1] - 2 * r[at] + r[at + 1], f = d ? (r[at - 1] - r[at + 1]) / (2 * d) : 0; return { hz: SR / (at + f), sure: r[at] };
};
