// The new instruments, to be listened to: one short phrase for each synth and each drum machine, as it comes from the shelf on a track of
// its own, in 48 kHz stereo WAV. For whoever has ears: the numbers are only there to show that something came out.
//   S88_ENGINE_DIR=build/mine node tools/listen/new-synths.mjs [snapper mayfly ...]      into build/listen/synths
// S88_ENGINE_DIR is where s88engine.js and s88engine.wasm are; without it, ui/.
import { fork } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
const ME = fileURLToPath(import.meta.url), OUT = fileURLToPath(new URL('../../build/listen/synths/', import.meta.url)), RATE = 48000, BLOCK = 128;
/** a line of eighths from beat AT: a key's name in half tones over ROOT, - goes on, . is a rest, ' is a hard one */
const line = (root, text, at = 0, each = 0.5) => { const out = []; text.trim().split(/\s+/).forEach((x, i) => { if (x === '-') out.at(-1)[2] += each; else if (x !== '.') out.push([at + i * each, root + parseInt(x, 10), each * 0.9, /'$/.test(x) ? 120 : 92]); }); return out; };
/** chords [at, long, keys] */
const chords = (l, v = 84) => l.flatMap(([at, long, keys]) => keys.map(k => [at, k, long, v]));
// [beats a minute, seconds, [[beat, key, beats long, velocity] ...]]
const PHRASES = {
  snapper: [112, 10, line(33, "0' 0 12 0 . 0 10' 12 0 . 3 0 7' - 5 3  0' 0 12 0 . 0 15' 12 0 . 10 7 5' 3 0 -")],
  basement: [104, 10, line(40, "0' - 0 . 12 0 . 10 0' - 0 . 7 10 12 -  0' - 0 . 12 0 . 15 3' - 3 . 5 - 0 -")],
  cricket: [96, 11, line(60, "0 - 7' - 5 3 0 - -2 - 3 - 2 -2 -5 -  0 - 7' - 10 7 5 - 3 2 0 - - - . .")],
  tandem: [108, 10, line(48, "0 7 12 7 15' 12 7 3  -4 3 8 12 15' 12 8 3  -2 5 10 14 17' 14 10 5  0 7 12 19 24' - - -")],
  taproot: [100, 11, [[0, 48, 3.8, 100], [4, 44, 3.8, 96], [8, 46, 3.8, 100], [12, 48, 4, 110]]],
  triphammer: [118, 10, [[0, 48, 7.8, 110], [8, 53, 3.8, 100], [12, 48, 4.5, 118]]],
  telltale: [100, 11, [[0, 45, 7.8, 104], [8, 41, 3.8, 96], [12, 43, 4.5, 108]]],
  fever: [104, 12, chords([[0, 1.4, [48, 55, 60, 63]], [1.5, 2.3, [48, 55, 60, 67]], [4, 3.6, [44, 56, 60, 63]], [8, 1.4, [46, 53, 58, 62]], [9.5, 2.3, [46, 53, 62, 65]], [12, 4, [43, 55, 58, 62]]])],
  chandelier: [92, 12, chords([[0, 3.6, [36, 48, 55, 60, 64]], [4, 3.6, [41, 48, 57, 60, 65]], [8, 3.6, [43, 50, 55, 62, 67]], [12, 4, [36, 52, 55, 60, 67]]], 96)],
  promenade: [84, 12, chords([[0, 3.9, [45, 57, 60, 64]], [4, 3.9, [41, 57, 60, 65]], [8, 3.9, [48, 55, 60, 64]], [12, 3, [43, 55, 59, 62]]])],
  turnstile: [100, 11, chords([[0, 1.4, [48, 55, 60, 64]], [1.5, 0.4, [48, 55, 60, 64]], [2.5, 1.2, [50, 57, 60, 65]], [4, 2.8, [52, 55, 60, 67]], [8, 1.4, [45, 52, 60, 64]], [9.5, 0.4, [45, 52, 60, 64]], [10.5, 1.2, [43, 50, 59, 62]], [12, 3.5, [48, 55, 60, 64]]], 98)],
  vespers: [76, 12, chords([[0, 3.8, [48, 55, 64, 72]], [4, 3.8, [45, 57, 64, 72]], [8, 1.9, [41, 57, 65, 69]], [10, 1.9, [43, 55, 62, 71]], [12, 2.5, [48, 55, 64, 67]]])],
  bellwether: [80, 12, [[0, 36, 3.5, 90], [0, 60, 3.5, 100], [2, 67, 1.6, 76], [4, 63, 3.5, 92], [6, 70, 1.6, 80], [8, 58, 3.5, 96], [9, 65, 2, 70], [10, 74, 2, 88], [12, 48, 3, 100], [12, 60, 3, 90]]],
  roundelay: [96, 12, [[0, 48, 3.5, 92], [4, 55, 3.5, 88], [8, 51, 3.5, 92], [12, 48, 4, 100]]],
  brigade: [88, 12, [[0, 40, 2, 104], [1, 52, 1, 84], [2, 59, 1, 90], [3, 64, 2, 96], [4, 43, 2, 100], [5, 55, 1, 84], [6, 62, 1, 90], [7, 67, 2, 96], [8, 45, 2, 104], [9, 57, 1, 84], [10, 64, 1, 90], [11, 69, 2, 100], [12, 40, 3, 110], [12, 64, 3, 90]]],
  spindrift: [80, 12, line(60, "0 - - 2 3 - 7 - 5 - - 3 2 - - -  3 - - 5 7 - 12' - 10 7 5 3 0 - - -")],
  sextant: [96, 11, [...chords([[0, 3.6, [48, 60, 64, 67, 71]], [4, 3.6, [45, 57, 60, 64, 67]], [8, 3.6, [41, 57, 60, 64, 69]], [12, 3.5, [43, 55, 59, 62, 69]]], 80), [2, 79, 1.2, 92], [6, 76, 1.2, 88], [10, 72, 1.2, 92], [11, 74, 0.8, 84]]],
};
const MACHINES = { mayfly: 118, sideboard: 108, jacquard: 112, glass: 116, cascade: 114, crate: 92 }, ALL = [...Object.keys(PHRASES), ...Object.keys(MACHINES)];
const asked = process.argv.slice(2), ids = asked.length ? asked : ALL, wrong = ids.filter(id => !ALL.includes(id));
if (wrong.length) { console.error('There is no ' + wrong.join(', ') + '. There are: ' + ALL.join(' ')); process.exit(1); }
if (!process.send) { // one machine a core, but one
  mkdirSync(OUT, { recursive: true }); const n = Math.max(1, Math.min(cpus().length - 1, ids.length)), codes = await Promise.all(Array.from({ length: n }, (_, k) => new Promise(done => fork(ME, ids.filter((_, i) => i % n === k)).on('exit', done)))); if (!codes.some(Boolean)) console.log('In ' + OUT); process.exit(codes.some(Boolean) ? 1 : 0);
}
const { A, C, M, init, engine, Hosts, clone } = await import('../../tests/hosts-kit.mjs'); await window.S88RackPresets.ready();
(await import('node:module')).createRequire(import.meta.url)('../../ui/kit/drum-beats.js'); // (the beats that each machine's page has)
const wav = (l, r) => {
  const out = Buffer.alloc(44 + l.length * 4); out.write('RIFF', 0); out.writeUInt32LE(36 + l.length * 4, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(RATE, 24); out.writeUInt32LE(RATE * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(l.length * 4, 40);
  for (let i = 0; i < l.length; ++i) [l, r].forEach((x, k) => out.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, x[i]))), 44 + i * 4 + k * 2)); return out;
};
const put = async id => { if (await C.exec('instrument.add', { id }) === false) throw new Error(id + ': ' + A.rackError); return M.song.tracks.length - 1; };
for (const id of ids) {
  await init(1); const drums = id in MACHINES, t = await put(drums ? window.S88RackPresets.list(id)[0].id : 'rack:' + id), [bpm, secs, notes] = drums ? [MACHINES[id], 10, []] : PHRASES[id];
  if (drums) { const beats = window.S88DrumBeats, beat = beats.read(window.S88DrumMachines.defs[id], beats.of(id)[0]); if (C.exec('drum.beat', beat, { at: { track: t, pattern: 0 } }) === false) throw new Error(id + ' would not take its beat'); }
  const song = clone(Hosts.expand(M.song)); song.bpm = bpm; const e = await engine(song), n = Math.ceil(secs * RATE / BLOCK), l = new Float32Array(n * BLOCK), r = new Float32Array(n * BLOCK), beat = 60 / bpm;
  const todo = notes.flatMap(([at, key, long, v]) => [[at * beat, 'noteOn', key, v], [(at + long) * beat, 'noteOff', key, 64]]).sort((a, b) => a[0] - b[0] || (a[1] === 'noteOff' ? -1 : 1)); e.call('transport', { mode: 'PATTERN' }); e.call('play');
  for (let b = 0; b < n; ++b) { while (todo.length && todo[0][0] <= b * BLOCK / RATE) { const [, what, key, v] = todo.shift(); e.call(what, t, key, v); } const x = e.stereo(BLOCK / RATE); l.set(x.l, b * BLOCK); r.set(x.r, b * BLOCK); }
  const fade = Math.round(RATE * 0.4); for (let i = 0; i < fade; ++i) { const g = i / fade; l[l.length - 1 - i] *= g; r[r.length - 1 - i] *= g; }
  let peak = 0, sum = 0; for (const x of [l, r]) for (const v of x) { peak = Math.max(peak, Math.abs(v)); sum += v * v; } const db = x => (20 * Math.log10(x + 1e-9)).toFixed(1).padStart(6);
  if (!(peak > 0.01)) throw new Error(id + ' made no sound'); writeFileSync(OUT + id + '.wav', wav(l, r)); if (!JSON.stringify(song.tracks[t]).includes('"SAMPLE"')) writeFileSync(OUT + id + '.wav.synthetic', ''); /* (no recording in it: it may be given to others to hear) */ console.log(id.padEnd(11), (l.length / RATE).toFixed(1) + ' s, peak', db(peak), 'dB, all through', db(Math.sqrt(sum / l.length / 2)), 'dB' + (peak > 1 ? ': over the top, and cut' : ''));
}
process.exit(0);
