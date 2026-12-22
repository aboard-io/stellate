// A sound changed under sounding notes: a plucked string and the models share an operator's memory, so whichever takes
// it must not read what the other left there (the guitar read a string's samples as its own state, and crashed).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { H, clone } from './hosts-kit.mjs';
await H.ready;
const { S88: M, S88C: C, S88Doc: Doc } = globalThis.window;
const at = f => new URL('../ui/' + f, import.meta.url), P = JSON.parse(fs.readFileSync(at('presets/patches.json')));
const m = await createRequire(import.meta.url)('../ui/s88engine.js')({ wasmBinary: fs.readFileSync(at('s88engine.wasm')), print() {}, printErr() {} });
m._s88_init(48000, 128);
const str = x => { const n = m.lengthBytesUTF8(x) + 1, q = m._malloc(n); m.stringToUTF8(x, q, n); return q; };
const call = (c, ...a) => { const p = str(c), q = str(JSON.stringify(a)); m._s88_call(p, q); m._free(p); m._free(q); };
await C.exec('song.init', {}, { confirmed: true });
const base = clone(M.song), t = base.tracks.find(x => x.mode === 1) || base.tracks[0];
base.tracks = [t]; base.scenes = [{ ...base.scenes[0], pats: [0] }]; t.cur = 0;
t.patterns = [{ ...t.patterns[0], len: 16, lanes: [], mangles: [], notes: [0, 2, 4, 6, 8, 10, 12, 14].flatMap(s => [40, 47, 55, 62].map(n => M.note({ s, n: n + s % 5, l: 3 }))) }];
const songs = ['Lute, synth', 'Nylon guitar, model', 'Upright bass, model', 'Koto, model', 'Grand piano, model', 'Violin, model', 'Recorder, model'].map(name => {
  const s = clone(base), p = P.find(x => x.name === name); if (!p) throw new Error('no sound ' + name); s.tracks[0].patch = p.patch; Doc.load(s); return M.songForEngine(M.song); });
let seed = 7, bad = 0; const next = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
call('setSong', songs[0]); call('play');
for (let k = 0; k < 500; ++k) { call('setSong', songs[k % 2 ? 0 : 1 + next(songs.length - 1)]);
  for (let b = 20 + next(80); b > 0; --b) { m._s88_process(128); const o = m._s88_out_left() >> 2; for (let i = 0; i < 128; ++i) if (!(Math.abs(m.HEAPF32[o + i]) < 4)) ++bad; } }
if (bad) { console.log('FAIL ' + bad + ' samples out of range'); process.exit(1); }
console.log('500 changes of sound under sounding notes: no crash, every sample in range'); process.exit(0);
