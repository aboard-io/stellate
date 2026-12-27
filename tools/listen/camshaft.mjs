// CAMSHAFT, to be listened to: synths and drum machines of the app's own (no recordings), dry and through it, equally loud, in 48 kHz
// stereo WAV. As it starts, and each preset on the sound it is for.
//   S88_ENGINE_DIR=build/mine node tools/listen/camshaft.mjs [three dub ...]      into build/listen/camshaft
import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
const ME = fileURLToPath(import.meta.url), OUT = fileURLToPath(new URL('../../build/listen/camshaft/', import.meta.url)), RATE = 48000, BLOCK = 128, SECS = 17;
if (!process.send) {
  mkdirSync(OUT, { recursive: true }); const n = Math.max(1, cpus().length - 1);
  const codes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise(done => fork(ME, [String(k), String(n), ...process.argv.slice(2)]).on('exit', done)))); process.exit(Math.max(...codes));
}
const [k0, n0, ...asked] = process.argv.slice(2), { A, C, M, init, engine, Hosts, clone } = await import('../../tests/hosts-kit.mjs'); await window.S88RackPresets.ready();
(await import('node:module')).createRequire(import.meta.url)('../../ui/kit/drum-beats.js');
// [what is put in, beats a minute, [[beat, key, beats long, velocity] ...]]
const chords = l => l.flatMap(([at, keys]) => keys.map(k => [at, k, 7.8, 84])), D = [[0, [50, 57, 62, 65, 69]], [8, [46, 58, 62, 65, 69]], [16, [53, 57, 60, 65, 72]], [24, [48, 55, 60, 64, 67]]];
const SOURCES = { pad: ['rack:vespers', 104, chords(D)], bass: ['rack:basement', 104, [0, 8, 16, 24].flatMap((at, i) => [[at, [38, 34, 41, 36][i], 7.8, 100]])], drums: ['mayfly', 104, []] };
const DRUMS = ['Ghosts in the grit', 'Shut the back door', 'Snare down the hall', 'Loose ends'], BASS = ['Off the kick', 'Octaves on their toes', 'Rubber line']; // (the rest is for a pad)
const sheet = window.S88D.effectSheet({ type: 'CAMSHAFT' }, M.song), starts = sheet.params.map(q => q.def);
const TAKES = [...['pad', 'drums', 'bass'].map(s => ['as it starts', s, starts, sheet.rows.map(r => r.text)]), ...sheet.presets.map(p => [p.name, DRUMS.includes(p.name) ? 'drums' : BASS.includes(p.name) ? 'bass' : 'pad', starts.map((v, i) => p.values[i] ?? v), p.rows])]
  .filter(t => !asked.length || asked.some(a => t[0].toLowerCase().includes(a.toLowerCase()))).filter((_, i) => i % +n0 === +k0);
const wav = (l, r, gain) => { const n = l.length, o = Buffer.alloc(44 + n * 4); o.write('RIFF', 0); o.writeUInt32LE(36 + n * 4, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(RATE, 24); o.writeUInt32LE(RATE * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; ++i) { o.writeInt16LE(Math.round(32767 * l[i] * gain), 44 + i * 4); o.writeInt16LE(Math.round(32767 * r[i] * gain), 46 + i * 4); } return o; };
/** what a track sounds like with these effects on it */
async function play(source, inserts) {
  const [id, bpm, notes] = SOURCES[source], drums = !notes.length; await init(1);
  if (await C.exec('instrument.add', { id: drums ? window.S88RackPresets.list(id)[0].id : id }) === false) throw new Error(id + ': ' + A.rackError); const t = M.song.tracks.length - 1;
  if (drums) { const B = window.S88DrumBeats; if (C.exec('drum.beat', B.read(window.S88DrumMachines.defs[id], B.of(id)[0]), { at: { track: t, pattern: 0 } }) === false) throw new Error('no beat'); }
  const song = clone(Hosts.expand(M.song)); Object.assign(song, { bpm, key: 2, scale: 'MINOR' }); song.tracks[t].inserts = [...(song.tracks[t].inserts ?? []), ...inserts];
  if (/"SAMPLE"|"SAMPLER"/.test(JSON.stringify(song.tracks[t]))) throw new Error(id + ' has a recording in it');
  const e = await engine(song), n = Math.ceil(SECS * RATE / BLOCK), l = new Float32Array(n * BLOCK), r = new Float32Array(n * BLOCK), beat = 60 / bpm;
  const todo = notes.flatMap(([at, key, long, v]) => [[at * beat, 'noteOn', key, v], [(at + long) * beat, 'noteOff', key, 64]]).sort((a, b) => a[0] - b[0] || (a[1] === 'noteOff' ? -1 : 1)); e.call('transport', { mode: 'PATTERN' }); e.call('play');
  for (let b = 0; b < n; ++b) { while (todo.length && todo[0][0] <= b * BLOCK / RATE) { const [, what, key, v] = todo.shift(); e.call(what, t, key, v); } const x = e.stereo(BLOCK / RATE); l.set(x.l, b * BLOCK); r.set(x.r, b * BLOCK); }
  let sum = 0, peak = 0; for (let i = 0; i < l.length; ++i) { sum += l[i] ** 2 + r[i] ** 2; peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); }
  if (!(peak > 0.01)) throw new Error(source + ' made no sound'); return { l, r, rms: Math.sqrt(sum / l.length / 2), peak };
}
const db = x => (20 * Math.log10(x)).toFixed(1).padStart(6), dry = {};
for (const [name, source, p, rows] of TAKES) {
  const a = dry[source] ??= await play(source, []), b = await play(source, [{ type: 'CAMSHAFT', p, rows, mix: 100, on: 1 }]), loud = Math.min(0.1, 0.95 * a.rms / a.peak, 0.95 * b.rms / b.peak), file = `${source}-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  for (const [what, x] of [['dry', a], ['wet', b]]) { writeFileSync(`${OUT}${file}-${what}.wav`, wav(x.l, x.r, loud / x.rms)); writeFileSync(`${OUT}${file}-${what}.wav.synthetic`, ''); }
  console.log(file.padEnd(40), 'the effect alone', db(b.rms / a.rms), 'dB; both files at', db(loud), 'dB');
}
process.exit(0);
