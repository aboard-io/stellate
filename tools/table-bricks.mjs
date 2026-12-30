// "Air, with bricks": Bach's Air (BWV 1068) for a cello and a piano in a room, note for note, while bricks are thrown at them until
// nothing is whole, and the two microphones are carried about. Writes ui/table/bands/bricks.json, which tools/table-things.mjs puts
// under "Start from". The score is Mutopia's (ui/CREDITS.txt), and is not kept here:
//   node tools/table-bricks.mjs FOLDER      where bach-air-score.ly and bach-air-notes.ly are
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLily } from './import_midi.mjs';
import { whole } from './lily_dynamics.mjs';

// ---------------------------------------------------------------- the notes: once through, so the first ending goes. Times in quarters
const read = f => readFileSync(join(process.argv[2], f), 'utf8'), BPM = 33, CUT = [20, 24];
const score = readLily(whole(read('bach-air-score.ly'), n => { try { return read(n); } catch { return null; } }), { id: 'air', year: 1731, norepeat: true, bpm: BPM });
const parts = score.parts.map(p => p.notes.filter(x => x.t < CUT[0] - 1e-6 || x.t >= CUT[1] - 1e-6).map(x => ({ ...x, t: x.t >= CUT[1] - 1e-6 ? x.t - 4 : x.t })));
// how hard: three long breaths, and the line above the rest
const swell = t => { const b = t / 4, one = (from, long, low, more) => low + more * Math.sin((b - from) / long * Math.PI); return b < 6 ? one(0, 6, 0.8, 0.12) : b < 12 ? one(6, 6, 0.86, 0.14) : one(12, 6, 0.9, 0.1); };
const r2 = v => Math.round(v * 100) / 100, row = (x, n, v) => [r2(x.t * 4 + 1e-4), n, r2(Math.max(0.12, x.d * 4)), Math.round(Math.min(120, v * swell(x.t)))], order = (a, b) => a[0] - b[0] || a[1] - b[1];
const cello = parts[0].map(x => row(x, x.n - 12, 92 + (x.n - 74) * 0.8)).sort(order); // (the first violin's line, an octave down)
const piano = [...parts[1].map(x => row(x, x.n, 84)), ...parts[2].map(x => row(x, x.n, 78)), ...parts[3].map(x => row(x, x.n, x.t % 1 ? 80 : 92))].sort(order);

// ---------------------------------------------------------------- the room: the piano's open side to the front, the cello before its bend
const P = { x: 60, y: -50, turn: 0 }, C = { x: -20, y: 118, turn: 0 }, SIXTEENTH = 60 / BPM / 4;
const on = (o, p, q) => { const a = o.turn * Math.PI / 180; return [o.x + p * Math.cos(a) - q * Math.sin(a), o.y + p * Math.sin(a) + q * Math.cos(a)]; };
/** a brick that is there on that beat (quarters): where it hits, from where, how long it flies */
const hit = (beat, at, from, secs = 0.45, spin = [3, 1, 0]) => [beat * 4 - secs / SIXTEENTH, 0, ...from, (at[0] - from[0]) / secs, (at[1] - from[1]) / secs, (at[2] - from[2]) / secs + 490 * secs, ...spin].map(r2);

// ---------------------------------------------------------------- the bricks, and the way of the microphones
const pi = (p, q, z) => [...on(P, p, q), z], ce = (p, q, z) => [...on(C, p, q), z], bar = (b, beat = 1) => (b - 1) * 4 + beat - 1;
const above = (a, dx = 0, dy = 60, h = 150) => [a[0] + dx, a[1] + dy, a[2] + h];
const far = (a, dx, dy, z) => [a[0] + dx, a[1] + dy, z];
const B = (t, at, from, secs, spin) => hit(t, at, from, secs, spin);
const T = { strings: (p, q) => pi(p, q, 92), keys: q => pi(-127, q, 78), leg: i => pi(...[[-114, -67.4], [-114, 67.4], [99, -26]][i], 38) };
const flings = [
  B(bar(4, 3), [-150, 170, 3], [-260, 330, 120], 0.7),               // one lands on the floor, and lies there
  B(bar(6, 4), [40, 190, 3], [150, 340, 120], 0.7),                  // and another
  B(bar(7, 3), T.strings(-40, 10), above(T.strings(-40, 10), 0, 80, 60), 0.4),    // into the open piano
  B(bar(8, 3), T.keys(20), above(T.keys(20), -40, 30, 45), 0.35),
  B(bar(9, 3), ce(0, 8, 24), far(ce(0, 8, 24), 30, 200, 90), 0.5),
  B(bar(10, 1), T.strings(0, -20), above(T.strings(0, -20), 20, 90, 60), 0.3),
  B(bar(10, 4), T.keys(-30), above(T.keys(-30), -60, 10, 60), 0.3),
  B(bar(11, 3), ce(12, 8, 66), far(ce(12, 8, 66), 60, 180, 130), 0.3),
  B(bar(12, 1), T.strings(-48, -4), above(T.strings(-48, -4), 0, 72, 42), 0.13),
  B(bar(12, 3), T.strings(-48, 25), above(T.strings(-48, 25), 0, 72, 46), 0.12),
  B(bar(13, 1), T.keys(45), above(T.keys(45), -8, 0, 60), 0.12),
  B(bar(13, 3), ce(-8, 8, 30), far(ce(-8, 8, 30), -40, 190, 80), 0.2),
  B(bar(14, 1), T.strings(-48, -40), above(T.strings(-48, -40), 0, 90, 52), 0.1),
  B(bar(14, 2), T.keys(-45), above(T.keys(-45), -8, 0, 60), 0.1),
  B(bar(14, 4), T.strings(-20, 10), above(T.strings(-20, 10), 0, 90, 60), 0.1),
  B(bar(15, 1), T.leg(2), far(T.leg(2), 80, 150, 50), 0.1),            // the tail comes down
  B(bar(15, 3), ce(0, 8, 45), far(ce(0, 8, 45), 40, 190, 90), 0.16),
  B(bar(15, 4), T.keys(0), above(T.keys(0), -8, 0, 60), 0.1),
];
// both front legs, high up where they are screwed on: it lies on its belly, and still it plays
for (const [i, t] of [[0, bar(16, 1)], [1, bar(16, 2.5)]]) { const leg = T.leg(i); leg[2] = 42; flings.push(B(t, leg, far(leg, -45, 0, 44), 0.03, [0, 0, 0])); }
for (let k = 0; k < 20; ++k) { const t = bar(16, 3) + k * 0.44 + [0, 0.03, -0.04, 0.06, -0.02][k % 5], w = k % 3, u = (k * 0.618) % 1;
  if (w === 0) flings.push(B(t, T.strings(-52 + 20 * u, -55 + 100 * u), above(T.strings(-52 + 20 * u, -55 + 100 * u), 0, 80, 60), 0.09));
  else if (w === 1) flings.push(B(t, T.keys(-60 + 120 * u), above(T.keys(-60 + 120 * u), -8, 0, 60), 0.09));
  else flings.push(B(t, ce(-10 + 20 * u, 8, 18 + 60 * u), far(ce(-10 + 20 * u, 8, 18 + 60 * u), 60 - 120 * u, 180, 90), 0.14)); }
flings.push(B(bar(19, 3), ce(0, 8, 100), far(ce(0, 8, 100), 30, 200, 60), 0.2), B(bar(20, 3), ce(0, 8, 60), far(ce(0, 8, 60), 20, 190, 80), 0.16));
// the two microphones, carried: [bar, beat, where they are between them, how far apart, which way they are apart (degrees)]
const pair = [
  [1, 1, 20, 350, 190, 120, 0], [2, 3, 10, 300, 170, 100, 0],            // from the back of the room
  [4, 1, -30, 215, 90, 60, 0], [6, 3, -30, 190, 70, 50, 10],              // up to the cello
  [7, 3, 40, 70, 150, 70, 0], [8, 3, -10, 20, 165, 80, 20],               // over it into the open piano, as the first brick comes
  [9, 3, -50, 210, 110, 60, 60], [10, 3, 60, 60, 40, 60, 90],             // back past the cello, and down under the piano's rim
  [11, 3, 220, 90, 90, 90, 140], [12, 3, 250, -120, 130, 110, 200],       // round the tail
  [13, 3, 40, -210, 150, 130, 180], [14, 3, -170, -120, 140, 110, 270],   // behind it
  [15, 3, -190, 90, 120, 90, 330], [16, 3, -90, 200, 100, 80, 350],       // to the keys
  [17, 2, 30, 90, 175, 90, 360], [18, 1, 20, 150, 140, 90, 360],          // into the thick of it
  [19, 1, 10, 230, 120, 80, 360], [21, 1, 10, 360, 190, 120, 360],        // and away
];
const walk = [-1, 1].map(s => pair.map(([b, q, x, y, z, w, a]) => { const r = a * Math.PI / 180; return [Math.round(bar(b, q) * 4 * 10) / 10, x + s * w / 2 * Math.cos(r), y + s * w / 2 * Math.sin(r), z]; }));

const start = { id: 'bricks', name: 'Air, with bricks', from: 'KEYS', bars: 32,
  note: 'Air from the Orchestral Suite No. 3, BWV 1068 — Johann Sebastian Bach. Jeff Covey, Mutopia-2008/10/28-242. https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=242 (CC BY-SA 4.0 (Mutopia Project) https://creativecommons.org/licenses/by-sa/4.0/).',
  brings: { bpm: BPM, key: 2, scale: 'MAJOR', mix: { consoleDrive: 0, consoleOn: 1, gain: 2, monoBass: 1, monoHz: 120, width: 100, comp: 0, glue: 0, tape: 0, limiter: 1, ceiling: -1, bits: 16, dither: 1 } }, parts: [8, 8, 6], level: 200,
  things: [{ slot: 0, kind: 'piano', ...P, set: { LOUD: 100, WEAR: 100, LID: 100 } }, { slot: 1, kind: 'cello', ...C, set: { LOUD: 27, VIBRATO: 45, SPEED: 40, FORCE: 62 } }], strings: [], chosen: 0,
  mics: walk.map(l => l[0].slice(1).map(r2)), room: { w: 900, d: 760, h: 380, walls: 'WOOD', mix: 90 }, flings: flings.sort((a, b) => a[0] - b[0]), walk: walk.map(l => l.map(q => q.map(r2))),
  players: [{ slot: 0, level: 100, notes: piano }, { slot: 1, level: 80, notes: cello }] };
const text = JSON.stringify(start, null, 1).replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, l) => '[' + l.replace(/\s+/g, '') + ']');
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../ui/table/bands/bricks.json'), text + '\n');
console.log(piano.length + ' notes for the piano, ' + cello.length + ' for the cello, ' + flings.length + ' bricks');
