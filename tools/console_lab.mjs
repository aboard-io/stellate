// THE CONSOLE LAB (docs/CONSOLES.md): songs through each console, rendered by the real engine, measured and, asked for,
// written as clips at one loudness. Every song is played four ways: `plain` (levels from the notes, everything in the
// middle and dry: what a mix is compared with) and once through each console. The figures are held against the
// console's own `measures`, so a console that stops doing what it says shows as a miss.
//   cmake --build build --target s88genreeval
//   node tools/console_lab.mjs DIR [--genres "COASTROCK,TECHNO,SYMPHONY"] [--seeds 7] [--consoles "Dry layers"] [--seconds 40] [--clips DIR] [--jobs 4] [--say] [--parts] [--own: each song through its genre's console alone]
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module';
const need = createRequire(import.meta.url), here = path.dirname(new URL(import.meta.url).pathname), R = path.join(here, '..'), ui = path.join(R, 'ui');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; }, dir = args[0];
if (!dir || dir.startsWith('--')) { console.error('usage: node tools/console_lab.mjs DIR [--genres A,B] [--seeds 7,11] [--consoles A,B] [--seconds 40] [--clips DIR]'); process.exit(1); }
const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
globalThis.window = globalThis; need(path.join(ui, 'model.js')); const C = need(path.join(ui, 'consoles.js'));
const want = opt('--consoles'), all = read(path.join(ui, 'presets/consoles.json')), mics = read(path.join(ui, 'presets/mics.json')), own = args.includes('--own'), genres = read(path.join(ui, 'genres.json')).genres, Ks = want ? (want === 'none' ? [] : all).filter(k => want.split(',').includes(k.name)) : all;

// SMART MIX, for each part's role and loudness: the engine as WebAssembly, as the page asks it
const engine = await need(path.join(ui, 's88engine.js'))({ wasmBinary: fs.readFileSync(path.join(ui, 's88engine.wasm')), print() {}, printErr() {} }); engine._s88_init(48000, 128);
const call = (cmd, a) => { const str = x => { const n = engine.lengthBytesUTF8(x) + 1, q = engine._malloc(n); engine.stringToUTF8(x, q, n); return q; }, p = str(cmd), q = str(JSON.stringify(a)); try { return JSON.parse(engine.UTF8ToString(engine._s88_call(p, q))); } finally { engine._free(p); engine._free(q); } };
const report = song => { const r = call('smartMix', [{ song: JSON.stringify(song) }]); return (r && r.report) || (r && r.result && r.result.report); };
const put = (song, ops) => { const s = structuredClone(song); for (const o of ops) { let x = s; for (const k of o.path.slice(0, -1)) x = x[k]; const k = o.path.at(-1); if (o.value === undefined) delete x[k]; else x[k] = structuredClone(o.value); } return s; };
const PLAIN = { name: 'plain', parts: [{ for: ['ANY'], level: 0 }], pads: Object.fromEntries(['kick', 'snare', 'hat', 'cymbal', 'tom', 'other'].map(k => [k, {}])), master: { loudness: -16 } };

// how much louder each sound is than the rule says (ui/presets/heard.json); --learn FILE writes it, from what these songs measure
const learn = opt('--learn'), book = path.join(ui, 'presets/heard.json'), heard = learn || args.includes('--unheard') || !fs.existsSync(book) ? null : read(book), told = {};

// the songs, as the band makes them, and each through each console
execFileSync('node', [path.join(here, 'genre_eval_corpus.js'), dir, '--genres', opt('--genres', 'COASTROCK,TECHNO,SYMPHONY'), '--seeds', opt('--seeds', '7')], { stdio: 'inherit' });
const corpus = read(path.join(dir, 'corpus.json')), out = [], asked = {};
for (const c of corpus) {
  const song = read(path.join(dir, 'songs', c.file)), rep = report(song); if (!rep || !rep.tracks) throw new Error('no SMART MIX report on ' + c.file);
  const g = genres.find(x => slug(x.name) === c.file.replace(/-\d+\.json$/, '')), its = own ? [C.forGenre(all, g || {})].filter(Boolean) : Ks;
  for (const K of [PLAIN, ...its]) {
    const p = C.plan(song, song, K, 100, rep, heard, { mics }), file = c.file.replace('.json', '--' + slug(K.name) + '.json'), s = put(song, p.ops);
    fs.writeFileSync(path.join(dir, 'songs', file), JSON.stringify(s)); out.push({ ...c, file, mixed: 1 }); asked[file] = p.rows; told[file] = { rep, song: s };
    if (args.includes('--say') && K !== PLAIN) { console.log('\n' + c.file + ' through ' + K.name + ': ' + p.whole.join('; ')); for (const r of p.rows) console.log('  ' + r.name.padEnd(12) + r.part.padEnd(17) + r.said.join(', ')); }
  }
}
fs.writeFileSync(path.join(dir, 'corpus.json'), JSON.stringify(out));
const clips = opt('--clips'), a = [dir, ui, '--jobs', opt('--jobs', '4'), '--seconds', opt('--seconds', '40')]; if (clips) { fs.mkdirSync(clips, { recursive: true }); a.push('--wav', out.map(o => o.file.replace('.json', '')).join(','), '--wavdir', clips); }
execFileSync(path.join(R, 'build/s88genreeval'), a, { stdio: ['ignore', 'ignore', 'inherit'] });

// the figures, each against its console's range
const lines = fs.readFileSync(path.join(dir, 'measures.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l)).sort((x, y) => (x.file < y.file ? -1 : 1)), KEYS = ['lufs', 'plr', 'lra', 'side', 'low100', 'centroid', 'drr', 't60', 'lowCorr'];
let missed = 0; console.log('\n' + 'song'.padEnd(40) + KEYS.map(k => k.padStart(10)).join('') + '   outside its range');
for (const r of lines) {
  const K = Ks.find(k => r.file.includes('--' + slug(k.name) + '.')), m = r.master, bad = Object.entries((K && K.measures) || {}).filter(([k, [lo, hi]]) => !(m[k] >= lo && m[k] <= hi)); missed += bad.length;
  console.log(r.file.replace('.json', '').padEnd(40) + KEYS.map(k => (m[k] == null ? '-' : (+m[k]).toFixed(k === 'centroid' ? 0 : 2)).padStart(10)).join('') + '   ' + bad.map(([k, [lo, hi]]) => k + ' (' + lo + ' to ' + hi + ')').join(', '));
}
// each part as it was heard at its strip, against where its console asked for it (over the middle of the errors: only the balance counts)
if (args.includes('--parts')) for (const r of lines) {
  const ask = asked[r.file], rows = r.tracks.map((t, i) => ({ n: ask[i].name, want: ask[i].want, got: t.lufs })).filter(x => x.got > -60 && x.want != null), off = rows.map(x => x.got - x.want).sort((a, b) => a - b)[rows.length >> 1];
  console.log(r.file.replace('.json', '').padEnd(40) + rows.map(x => x.n + ' ' + (x.got - x.want - off).toFixed(1)).join('  '));
}
console.log(missed ? missed + ' outside' : 'All inside.');
// THE LOUDNESS OF EACH SOUND, learnt: heard at the strip against the rule, on the same song. The middle of what each sound
// measures, and of each role for a sound not met; from the plain mixes alone, which have nothing on them but a fader
const gaps = []; for (const r of lines.filter(l => l.file.includes('--plain.'))) { const { song } = told[r.file], rep = report(song); r.tracks.forEach((t, i) => { const q = rep.tracks.find(x => x.t === i); if (q && q.loudness != null && t.lufs > -50) gaps.push({ file: r.file, key: C.keyOf(song.tracks[i]), role: q.role, by: t.lufs - q.loudness }); }); }
const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
if (learn) {
  const by = k => Object.fromEntries([...new Set(gaps.map(g => g[k]))].sort().map(v => [v, Math.round(mid(gaps.filter(g => g[k] === v).map(g => g.by)) * 10) / 10]));
  fs.writeFileSync(learn, JSON.stringify({ about: 'dB each sound is heard above what SMART MIX works out from its notes: node tools/console_lab.mjs DIR --learn FILE', roles: by('role'), sounds: by('key') }, null, 1) + '\n');
}
{ // the balance: how far apart the parts of a song come to stand from where the rule puts them, with and without the book
  const h = learn ? read(learn) : read(book), left = g => g.by - C.louder(h, g.key, g.role), spread = f => { const v = [...new Set(gaps.map(g => g.file))].map(s => gaps.filter(g => g.file === s)).filter(a => a.length > 2).flatMap(a => { const m = mid(a.map(f)); return a.map(x => f(x) - m); }); return { rms: Math.sqrt(v.reduce((a, x) => a + x * x, 0) / v.length), over: v.filter(x => Math.abs(x) > 4).length / v.length }; };
  const a = spread(g => g.by), b = spread(left); console.log(gaps.length + ' parts: against the rule ' + a.rms.toFixed(1) + ' dB rms, ' + Math.round(a.over * 100) + '% over 4 dB; with the sounds measured ' + b.rms.toFixed(1) + ' dB, ' + Math.round(b.over * 100) + '%');
}
// one loudness for every clip of a song: the quietest's, so nothing is turned up into its ceiling
if (clips) for (const c of corpus) {
  const mine = lines.filter(l => l.file.startsWith(c.file.replace('.json', '--'))), to = Math.min(...mine.map(l => l.master.lufs));
  for (const l of mine) { const f = path.join(clips, l.file.replace('.json', '.wav')); if (!fs.existsSync(f)) continue; scale(f, 10 ** ((to - l.master.lufs) / 20)); }
  console.log(c.file.replace('.json', '') + ': clips at ' + to.toFixed(1) + ' LUFS');
}
/** a wave file made quieter @param {string} f @param {number} g */
function scale(f, g) {
  const b = fs.readFileSync(f); let at = 12, bits = 16, kind = 1; while (at + 8 <= b.length) { const id = b.toString('latin1', at, at + 4), n = b.readUInt32LE(at + 4); if (id === 'fmt ') { kind = b.readUInt16LE(at + 8); bits = b.readUInt16LE(at + 22); }
    if (id === 'data') { const end = Math.min(b.length, at + 8 + n); for (let i = at + 8; i < end; i += bits / 8) { if (kind === 3) b.writeFloatLE(b.readFloatLE(i) * g, i); else if (bits === 16) b.writeInt16LE(Math.round(b.readInt16LE(i) * g), i); else if (bits === 24) b.writeIntLE(Math.round(b.readIntLE(i, 3) * g), i, 3); } break; } at += 8 + n + (n & 1); }
  fs.writeFileSync(f, b);
}
