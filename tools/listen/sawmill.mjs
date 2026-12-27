// SAWMILL's presets for the ear, dry and wet at the same loudness. The kits and the synths are the engine's own (no
// recordings); SAWMILL itself is played by its native build. Nothing here goes into git.
//   cmake --build build --target sawmill_lab && node tools/listen/sawmill.mjs [part of a name]
// Writes build/listen/sawmill/NAME.dry.wav and NAME.wet.wav, and takes.json: what each is, and what was measured.
import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { render, root } from './render.mjs';

const OUT = join(root, 'build/listen/sawmill'), SR = 48000, only = (process.argv[2] || '').toLowerCase(), at = f => join(root, 'ui', f);
globalThis.window = globalThis;
for (const f of ['model.js', 'os/core/micro.js', 'os/core/micro-frame.js', 'os/core/spl.js', 'os/core/spl-bands.js', 'os/core/spl-effect.js', 'os/core/micro-ported.js', 'os/app/reference-math.js']) { globalThis.S88App ||= {}; (0, eval)(readFileSync(at(f), 'utf8')); }
const sheet = globalThis.S88Effect.sheet(globalThis.S88Micro.NATIVE_FACES.SAWMILL), math = globalThis.S88App.referenceMath || globalThis.referenceMath;
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
mkdirSync(OUT, { recursive: true });

// ---- the music: parts as [instrument, gain, side to side, key, steps in a bar: [sixteenth, velocity, how long, key above]]
const seq = (s, loud = {}) => [...s].flatMap((c, i) => (c === '.' ? [] : [[i, loud[c] || { x: 100, X: 122, o: 60, g: 34 }[c], 1, 0]]));
const chord = (at, keys, long = 2, v = 84) => keys.map(k => [at, v, long, k]);
const MUSIC = {
  room: { bpm: 96, late: 6, parts: [['pad:Room kit, model/ROOM KICK', 1, 0, 36, seq('X..x..x...X..o..')], ['pad:Room kit, model/ROOM SNARE', .8, .05, 38, seq('....X..g.g..X..g')], ['pad:Room kit, model/CLOSED HAT', .45, .3, 42, seq('x.o.x.o.x.o.x.ox')]] },
  break: { bpm: 168, late: 5, parts: [['pad:Jazz kit, model/JAZZ KICK', 1, 0, 36, seq('X.X.......XX....')], ['pad:Jazz kit, model/JAZZ SNARE', .9, .05, 38, seq('....X..g.g..X..g')], ['pad:Jazz kit, model/JAZZ HAT', .5, .3, 42, seq('x.x.x.x.x.x.x.x.')]] },
  club: { bpm: 124, late: 0, parts: [['pad:Club machine kit/KICK', 1, 0, 36, seq('X...X...X...X...')], ['pad:Club machine kit/CLAP', .7, 0, 39, seq('....X.......X...')], ['pad:Club machine kit/CLOSED HAT', .4, .2, 42, seq('..x...x...x...x.')], ['Ladder bass', .5, 0, 33, seq('..x..x..x..x..x.')], ['Fat saw bass', .18, -.2, 57, [...chord(0, [0, 3, 7], 3), ...chord(6, [0, 3, 7], 2), ...chord(12, [-2, 3, 5], 3)]]] },
  slow: { bpm: 84, late: 8, parts: [['pad:Boom machine kit/KICK', 1, 0, 36, seq('X......x..X.....')], ['pad:Boom machine kit/SNARE', .8, 0, 38, seq('....X.......X...')], ['pad:Boom machine kit/CLOSED HAT', .4, .25, 42, seq('x.x.x.xxx.x.x.x.')], ['Boom sub bass', .5, 0, 28, seq('X.........x.....')], ['Tine piano, FM', .5, -.15, 60, [...chord(0, [0, 3, 7, 10], 6), ...chord(10, [-2, 2, 5, 10], 5)]]] },
  keys: { bpm: 108, late: 0, parts: [['Tine piano, FM', .7, 0, 60, [...chord(0, [0, 4, 7, 11], 3), ...chord(6, [0, 4, 9], 3), ...chord(10, [-1, 2, 7], 5)]], ['Finger bass, model', .6, 0, 36, [[0, 100, 3, 0], [6, 90, 2, 0], [10, 95, 4, 7]]]] },
  lead: { bpm: 100, late: 0, parts: [['Flute, model', .8, 0, 72, [[0, 90, 4, 0], [4, 86, 2, 3], [6, 92, 5, 7], [12, 84, 4, 5]]]] },
};
const FOR = { 'Rise for two bars': 'club', 'Build over a bar': 'club', 'Stutter a voice': 'lead', Hum: 'club', 'Side to side': 'club', 'Half time': 'break', 'Turned break': 'break', 'Pulled into each snare': 'break', 'Loose bar': 'break', 'Slows and sinks': 'keys', 'Tape stops every four': 'slow', 'One ghost more': 'slow', 'A hit behind the hit': 'slow', 'Hold a bar': 'club', 'Backwards into the bar': 'keys', 'Here and there': 'keys' };
// (the hand: held over these sixteenths)
const HELD = { 'Hold an eighth': [[28, 32], [60, 64], [92, 96]], 'Hold and run up': [[48, 64], [112, 128]], 'Hold a bar': [[60, 96]] };
const EVERY = [0, 1, 2, 3, 4, 6, 8, 16, 32, 64].map(v => v * 4), k = id => sheet.params.findIndex(q => q.id === id), BARS = 9;

const takes = sheet.presets.filter(p => p.name.toLowerCase().includes(only)).map(p => {
  const set = sheet.params.map(q => p.values[q.k] ?? q.def), every = set[k('PLAYS')] >= 50 ? 0 : EVERY[Math.round(set[k('EVERY')] / 100 * 9)], place = Math.max(0, every - 128);
  return { name: p.name, music: FOR[p.name] || 'room', set, place, turned: (HELD[p.name] || []).flatMap(([a, b]) => [[a, 1, 100], [b, 1, 0]]) };
});
// ---- each part by itself, once, and then together
const music = [...new Set(takes.map(t => t.music))], jobs = [], file = (m, i) => join(OUT, m + '.' + i + '.raw');
for (const m of music) { const { bpm, late, parts } = MUSIC[m], s16 = 15 / bpm;
  parts.forEach(([preset, , , key, steps], i) => jobs.push({ out: file(m, i), preset, secs: BARS * 16 * s16, notes: Array.from({ length: BARS }, (_, b) => steps.map(([s, v, long, up]) => { const t = .004 + (b * 16 + s) * s16 + (s % 4 ? late / 1000 * ((b * 7 + s * 5) % 3) / 2 : 0); return [t, key + up, v, t + long * s16 * .9]; })).flat() })); }
await render({ sr: SR, jobs }, +process.env.PROCS || 3);
const loud = l => { const m = math.meter(SR, false); m.push(l[0], l[1]); return m.finish().lufsI; }, raw = f => { const b = readFileSync(f); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const split = d => [0, 1].map(c => Float32Array.from({ length: d.length / 2 }, (_, i) => d[2 * i + c]));
function wav(f, two, gain) {
  const n = two[0].length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; ++i) for (const c of [0, 1]) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, two[c][i] * gain)) * 32767), 44 + 4 * i + 2 * c);
  writeFileSync(f, b);
}
const dry = {};
for (const m of music) { const parts = MUSIC[m].parts.map((_, i) => raw(file(m, i))), n = parts[0].length, d = new Float32Array(2 * n);
  // (each part first at the same peak, then as loud as the piece has it)
  MUSIC[m].parts.forEach(([, gain, pan], i) => { let top = 1e-9; for (const v of parts[i]) top = Math.max(top, Math.abs(v)); for (let j = 0; j < n; ++j) { const v = parts[i][j] / top * gain * .4; d[2 * j] += v * (1 - Math.max(0, pan)); d[2 * j + 1] += v * (1 + Math.min(0, pan)); } });
  writeFileSync(join(OUT, m + '.dry.raw'), d); dry[m] = split(d); }
const peak = t => Math.max(...t.map(c => c.reduce((a, v) => Math.max(a, Math.abs(v)), 0))), db = x => +(20 * Math.log10(x)).toFixed(1);
const list = await Promise.all(takes.map(t => new Promise((ok, no) => {
  const name = slug(t.name), o = join(OUT, name + '.raw'), p = execFile(join(root, 'build/sawmill_lab'), ['play', join(OUT, t.music + '.dry.raw'), o, SR, MUSIC[t.music].bpm, t.place], e => {
    if (e) return no(e);
    const wet = split(raw(o)), d = dry[t.music], a = loud(d), b = loud(wet), top = Math.max(peak(d) * 10 ** ((-18 - a) / 20), peak(wet) * 10 ** ((-18 - b) / 20)), down = Math.min(1, .97 / top); // (both turned down by as much, where one would clip)
    wav(join(OUT, name + '.dry.wav'), d, 10 ** ((-18 - a) / 20) * down); wav(join(OUT, name + '.wet.wav'), wet, 10 ** ((-18 - b) / 20) * down);
    ok({ preset: t.name, music: t.music, bpm: MUSIC[t.music].bpm, bar: t.place / 16 + 1, held: t.turned.filter(q => q[2]).map(q => q[0] / 16 + 1), louder: +(b - a).toFixed(1), peak: db(peak(wet) / peak(d)), files: [name + '.dry.wav', name + '.wet.wav'] });
  });
  p.stdin.end(t.set.join(' ') + '\n' + t.turned.map(q => q.join(' ')).join('\n') + '\n');
})));
writeFileSync(join(OUT, 'takes.json'), JSON.stringify(list, null, 1));
for (const q of list) console.log(q.preset.padEnd(28), q.music.padEnd(6), 'loudness', String(q.louder).padStart(5), 'dB, peak', String(q.peak).padStart(5), 'dB');
