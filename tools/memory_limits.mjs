// The tables of docs/ENGINE-MEMORY.md, measured: what one more of each thing takes of the engine's memory, and how many there are
// before a song goes without something, at 64, 96 and 128 MB.  node tools/memory_limits.mjs [sounds|voices|effects|takes|songs|bands] [a word of a name]
// S88_ENGINE=a folder: the engine built there, else the page's own. Each measure is a new engine with a song made for it, played for a second.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '..'), ui = path.join(root, 'ui'), dir = path.resolve(process.env.S88_ENGINE || ui), MB = 1048576;
const E = createRequire(import.meta.url)(path.join(dir, 's88engine.js')), program = await WebAssembly.compile(fs.readFileSync(path.join(dir, 's88engine.wasm')));
const json = f => JSON.parse(fs.readFileSync(path.join(ui, f), 'utf8')), river = json('songs/river.json'), patches = json('presets/patches.json');
const banks = Object.fromEntries(['samples', 'tables'].map(n => { const w = fs.readFileSync(path.join(ui, n + '.wav')), d = E.wavData(w); return [n, { data: w.subarray(d.at, d.at + d.bytes), list: fs.readFileSync(path.join(ui, n + '.json'), 'utf8') }]; }));
const cards = ['player-brass', 'player-wind', 'player-bow', 'ddsp-gm', ...Array.from({ length: 16 }, (_, i) => 'ddsp-fam-' + i)].map(n => [n, fs.readFileSync(path.join(ui, 'cards', n + '.bin'))]);

/** an engine as a page has it, of so many MB at most, with SONG in it, played for a while */
async function hear(song, { most = 256, secs = 1, before, takes } = {}) {
  const m = await E.of(program, { print() {}, printErr() {} }), P = E.pieces(m);
  const str = s => { const n = m.lengthBytesUTF8(s) + 1, p = m._malloc(n) || (m._s88_heap_ask(n) && m._malloc(n)); if (!p) throw new Error('no memory'); m.stringToUTF8(s, p, n); return p; };
  const raw = (c, ...x) => { const a = str(c), b = str(JSON.stringify(x)); try { return JSON.parse(m.UTF8ToString(m._s88_call(a, b))); } finally { m._free(a); m._free(b); } };
  const gm = { gm: 'cards/gm.bin', archive: 'cards/archive.bin' };
  const read = (f, at, n) => f.startsWith('take/') ? takes && new Uint8Array(takes.buffer) : banks[f] ? banks[f].data.subarray(at, at + n) : f.startsWith('cards/') ? fs.readFileSync(path.join(ui, f)) : gm[f.toLowerCase()] ? fs.readFileSync(path.join(ui, gm[f.toLowerCase()])).subarray(at, at + n) : null;
  const call = (c, ...x) => P.run(read, () => raw(c, ...x));
  m._s88_heap_top(most * MB); m._s88_init(48000, 128);
  P.list('library', banks.samples.list, banks.samples.data.length); P.list('tables', banks.tables.list, banks.tables.data.length);
  for (const [name, b] of cards) { const n = str(name), j = str('{}'), p = m._malloc(b.length); m.HEAPU8.set(b, p); m._s88_load_card(n, j, p, b.length); m._free(n); m._free(j); m._free(p); }
  if (before) before(m, call, str);
  let ok; try { ok = call('setSong', JSON.stringify(song)); } catch (e) { ok = { error: String(e) }; }
  const left = new Set(); let voices = 0, st = {}, held = 0; call('transport', { mode: 'SONG' }); call('play');
  for (let i = 0; i < secs * 375; i++) { m._s88_process(128); if (i % 12 === 0) { st = JSON.parse(m.UTF8ToString(m._s88_status(0))); voices = Math.max(voices, st.voices || 0); P.feed(read); held = Math.max(held, m._s88_heap(1)); } }
  for (const x of st.left || []) left.add(x.say || JSON.stringify(x));
  return { ok: ok === true, left: [...left], voices, most: held / MB, use: m._s88_heap(1) / MB, top: m._s88_heap(0) / MB, size: m._s88_heap(3) / MB };
}
const HELD = [48, 55, 60, 64, 67, 71, 74, 79, 43, 52, 59, 62, 65, 69, 72, 76, 36, 40, 45, 47, 50, 53, 57, 77, 81, 83, 84, 86, 88, 89, 91, 93];
/** a song of these tracks: [patch, notes held at once, effects] each */
function song(list, fx) {
  const s = structuredClone(river), one = s.tracks[2];
  s.tracks = list.map(([patch, notes = 4, inserts = []], i) => ({ ...structuredClone(one), name: 'T' + i, level: 60, sends: [30, 30, 30], inserts, patch: patch || one.patch, cur: 0,
    patterns: [{ name: 'HELD', len: 16, notes: HELD.slice(0, notes).map(n => ({ s: 0, n, l: 16, v: 90 })) }] }));
  for (const t of s.tracks) { delete t.follow; delete t.clips; delete t.auto; delete t.moves; }
  if (fx) s.fx = fx; else s.fx = s.fx.map(() => ({ type: 'OFF', p: [50, 50, 50, 50], ret: 0 }));
  s.scenes = [{ id: 's1', name: 'A', pats: s.tracks.map(() => 0) }]; s.sections = [{ scene: 's1', bars: 4 }]; delete s.moves; delete s.auto;
  return s;
}
/** the most of them, up to HIGH, that a song of N (make(N)) has without going without anything */
async function most(make, high, mem) {
  const fits = async n => { const r = await hear(make(n), { most: mem, secs: 0.5 }); return r.ok && !r.left.length; };
  if (await fits(high)) return high + '+';
  let lo = 0, hi = high; while (hi - lo > 1) { const k = (lo + hi) >> 1; if (await fits(k)) lo = k; else hi = k; }
  return lo;
}
const [, , what = 'sounds', word = ''] = process.argv, f1 = x => x.toFixed(x < 10 ? 2 : 1), match = n => n.toLowerCase().includes(word.toLowerCase()), TRACKS = 32;
const named = n => { const p = patches.find(x => x.name === n); if (!p) throw new Error('no sound ' + n); return p.patch; }, ofType = t => patches.filter(p => (p.patch.ops || []).some(o => o.type === t && o.level !== 0)).map(p => p.patch);
const SOUNDS = {
  'Wave cube, one': [named('Long bell waves')], 'Wave cubes, all different': ofType('TABLE'), 'Oscillators': ofType('OSC').slice(0, 40), 'FM': ofType('FM'), 'FM, six operators': ofType('FM6'),
  'Strings, modelled': ofType('PHYS').filter(p => /string/i.test(p.name)), 'Brass, modelled': ofType('BRASS'), 'Winds, modelled': ofType('WIND'), 'Guitars, modelled': ofType('GUITAR'), 'Grand piano, modelled': [named('Grand piano, model')], 'Struck, modelled': ofType('STRUCK'),
  'Grand piano, sampled': [named('Grand piano, sampled')], 'Sampled, all different': ofType('SAMPLE').filter(p => p.ops.every(o => o.type === 'SAMPLE' || o.type === 'OFF')), 'Singer': [named('Lead singer, sung')], 'Singers, all different': ofType('VOICE'),
  'A whole rack': ofType('NET'), 'Built instrument': ofType('BUILT'), 'Wild': ofType('WILD'),
};
if (what === 'sounds') {
  console.log('| Sound | the first | each more | tracks at 64 MB | 96 | 128 |\n| --- | ---: | ---: | ---: | ---: | ---: |');
  const none = (await hear(song([[named('Init'), 0]]))).use; console.error('an empty song', f1(none));
  for (const [name, list] of Object.entries(SOUNDS)) { if (!match(name)) continue;
    const make = n => song(Array.from({ length: n }, (_, i) => [list[i % list.length]])), one = await hear(make(1)), many = await hear(make(9)), l = [];
    for (const mem of [64, 96, 128]) { l.push(String(l.at(-1)).endsWith('+') ? l.at(-1) : await most(make, TRACKS, mem)); }
    console.log(`| ${name} | ${f1(one.use - none)} | ${f1((many.use - one.use) / 8)} | ${l.join(' | ')} |`); }
}
if (what === 'voices') {
  console.log('| Sound | a voice more | voices heard at 64 MB, in tracks of 32 | 128 |\n| --- | ---: | ---: | ---: |');
  for (const [name, list] of Object.entries(SOUNDS)) { if (!match(name)) continue;
    const make = (n, notes = 32) => song(Array.from({ length: n }, () => [list[0], notes])), a = await hear(make(1, 1)), b = await hear(make(1, 17)), l = [];
    for (const mem of [64, 128]) { const n = parseInt(await most(make, TRACKS, mem)); l.push(n ? (await hear(make(n), { most: mem })).voices + ` (${n})` : 0); }
    console.log(`| ${name} | ${f1((b.use - a.use) / 16 * 1024)} kB | ${l.join(' | ')} |`); }
}
if (what === 'effects') {
  const types = new Map(); for (const x of json('presets/inserts.json')) { const t = x.insert.type; if (t !== 'OFF') (types.get(t) || types.set(t, []).get(t)).push(x.insert); }
  const init = named('Init'), at = (n, ins) => song(Array.from({ length: 24 }, (_, t) => [init, 1, Array.from({ length: Math.ceil(Math.max(0, n - t) / 24) }, () => ({ ...ins, on: 1 }))])), none = await hear(at(0, {}));
  console.log('| Effect | each | in a song at 64 MB | 96 | 128 |\n| --- | ---: | ---: | ---: | ---: |'); const rows = [];
  for (const [t, list] of types) { if (!match(t)) continue; const big = list.reduce((a, b) => ((a.p?.[0] ?? 0) >= (b.p?.[0] ?? 0) ? a : b)), r = await hear(at(24, big)), each = (r.use - none.use) / 24; rows.push([each, t, big]); console.error(t, f1(each)); }
  for (const [each, t] of rows.sort((a, b) => b[0] - a[0])) console.log(`| ${t} | ${each < 0.1 ? Math.round(each * 1024) + ' kB' : f1(each) + ' MB'} | ${[64, 96, 128].map(mem => Math.floor((mem - 6 - none.use) / Math.max(each, 1e-3))).join(' | ')} |`);
}
if (what === 'takes') { // (recordings: held whole, and streamed from the page, one on each track, all at once)
  const PART = 65536, RATE = 48000, sound = new Float32Array(PART * 2).map((_, i) => 0.2 * Math.sin(i * 0.01));
  const clips = (n, id) => { const s = song(Array.from({ length: n }, () => [named('Init'), 0])); s.sections = [{ scene: 's1', bars: 64 }]; s.tracks = s.tracks.map((t, i) => ({ ...t, mode: 4, clips: [{ media: id(i), at: 0, lock: 0 }] })); return s; };
  const put = (m, str, id, meta, frames) => { const p = m._malloc(PART * 8), j = str(JSON.stringify({ name: 'T' + id, rate: RATE, ...meta })); m.HEAPF32.set(sound, p >> 2); const r = m._s88_take_put(id, j, p, frames); m._free(p); m._free(j); return r; };
  const none = await hear(clips(1, () => 99)), whole = await hear(clips(1, () => 1), { before: (m, call, str) => { for (let k = 0; k < 10; ++k) put(m, str, 1, { more: +!!k, open: +(k < 9) }, PART); } }), secs = 10 * PART / RATE;
  console.log('| Recordings | takes | at 64 MB | 96 | 128 |\n| --- | ---: | ---: | ---: | ---: |');
  const each = (whole.use - none.use) / secs, row = (what, takes, unit, x) => console.log(`| ${what} | ${takes} | ${[64, 96, 128].map(mem => Math.floor((mem - 6 - none.use) / x) + unit).join(' | ')} |`);
  row('Held whole (a loop, a hit), a second in stereo', f1(each) + ' MB', ' s', each);
  const away = n => hear(clips(n, i => i + 1), { secs: 8, takes: sound, before: (m, call, str) => { for (let i = 1; i <= n; ++i) put(m, str, i, { away: 1, frames: 300 * RATE }, 0); } }), one = await away(1), nine = await away(9);
  row('Streamed from the page, however long, each that sounds at once', f1((nine.most - one.most) / 8) + ' MB', '', (nine.most - one.most) / 8);
}
if (what === 'songs' || what === 'bands') { // (bands: the song that Compose begins with, for each genre)
  const rows = [], add = async (name, song) => { const r = await hear(song, { secs: 2 }); rows.push([r, name]); if (rows.length % 50 === 0) console.error(rows.length); };
  if (what === 'bands') { const B = (await import('./genre_songs.mjs')).band(); for (const { name } of B.genres()) if (match(name)) await add(name, B.build(null, { genre: name, seed: 7 })); }
  else for (const f of process.argv.slice(4).length ? process.argv.slice(4) : fs.readdirSync(path.join(ui, 'songs')).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => path.join(ui, 'songs', f))) await add(path.basename(f, '.json'), JSON.parse(fs.readFileSync(f, 'utf8')));
  rows.sort((a, b) => b[0].use - a[0].use);
  console.log('| Song | in use | the most, as it loads | memory |\n| --- | ---: | ---: | ---: |'); for (const [r, n] of rows) console.log(`| ${n} | ${f1(r.use)} | ${f1(r.top)} | ${r.size}${r.left.length ? ', without: ' + r.left.join(' ') : ''} |`);
}
