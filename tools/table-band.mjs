// The tune of "The band that nobody plays" and where everything in it stands. Writes ui/table/bands/{nobody,apart}.json, which
// tools/table-things.mjs puts under "Start from".
//   node tools/table-band.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------- 32 bars in G minor, A A B A. A swung eighth comes at 2.6 of 4
const BAR = 16, SWING = 2.6, line = (first, notes) => notes.map(([bar, at, key, len, how]) => [(first + bar) * BAR + at, key, len, how]);
const A = [ // (a trombone: it breathes, and it never has to go from its first place to its seventh in no time)
  [0, 0, 62, 5.8, 74], [0, 6.6, 58, 1.2, 55], [0, 8, 55, 6.4, 66], [1, 4, 57, 2.4, 56], [1, 6.6, 58, 1.2, 60], [1, 8, 60, 3.5, 70], [1, 12, 57, 3.4, 60],
  [2, 0, 58, 5.8, 72], [2, 6.6, 55, 1.2, 54], [2, 8, 51, 6.6, 66], [3, 0, 54, 3.5, 64], [3, 4, 57, 3.5, 66], [3, 8, 50, 5.6, 70],
  [4, 0, 62, 5.8, 78], [4, 6.6, 63, 1.2, 62], [4, 8, 62, 3.5, 70], [4, 12, 58, 3.4, 60], [5, 0, 60, 5.8, 74], [5, 6.6, 58, 1.2, 56], [5, 8, 57, 6.4, 66],
  [6, 0, 55, 3.4, 64], [6, 4, 57, 2.4, 60], [6, 6.6, 58, 1.2, 62], [6, 8, 57, 3.4, 68], [6, 12, 54, 3.4, 62], [7, 0, 55, 10, 72]];
const B = [[0, 0, 63, 5.8, 80], [0, 6.6, 62, 1.2, 60], [0, 8, 60, 6.6, 70], [1, 0, 57, 3.5, 62], [1, 4, 60, 2.4, 64], [1, 6.6, 63, 1.2, 66], [1, 8, 60, 6.4, 70],
  [2, 0, 62, 5.8, 80], [2, 6.6, 58, 1.2, 60], [2, 8, 53, 6.4, 68], [3, 4, 55, 3.5, 60], [3, 8, 58, 3.5, 66], [3, 12, 63, 3.4, 74],
  [4, 0, 63, 5.8, 80], [4, 6.6, 62, 1.2, 62], [4, 8, 60, 6.6, 72], [5, 0, 63, 3.5, 74], [5, 4, 60, 3.5, 66], [5, 8, 57, 6.4, 70], [6, 0, 62, 11, 84], [7, 8, 57, 3.4, 60], [7, 12, 54, 3.4, 66]];
const LAST = [...A.filter(q => q[0] < 6), [6, 0, 55, 3.4, 66], [6, 4, 57, 2.4, 62], [6, 6.6, 58, 1.2, 66], [6, 8, 62, 3.4, 78], [6, 12, 54, 3.4, 68], [7, 0, 55, 12, 80]];
const trombone = [...line(0, A), ...line(8, A), ...line(16, B), ...line(24, LAST)];
// the chords, one to a bar or two: root of the bass, its fifth or what leads on, and what the hands have
const CH = { Gm: [43, 50, [58, 62, 67]], GmF: [41, 48, [58, 62, 67]], Eb: [39, 46, [55, 58, 63, 67]], D7: [38, 45, [54, 60, 63]], C7: [36, 43, [58, 64, 67]], Cm: [36, 43, [58, 63, 67]], F7: [41, 48, [57, 63, 67]], Bb: [46, 41, [57, 62, 65]], Am: [45, 39, [55, 60, 63]] };
const a = ['Gm', 'GmF', 'Eb', 'D7', 'Gm', 'C7', ['Cm', 'D7'], 'Gm'], b = ['Cm', 'F7', 'Bb', 'Eb', 'Cm', 'Am', 'D7', 'D7'], bars = [...a, ...a, ...b, ...a];
const cello = [], piano = [], kick = [], snare = [];
bars.forEach((c, n) => {
  const at = n * BAR, both = Array.isArray(c), [one, two] = both ? c.map(k => CH[k]) : [CH[c], CH[c]], next = [bars[(n + 1) % 32]].flat()[0], to = CH[next][0], eighth = Math.floor(n / 8), odd = n % 2, end = n % 8 === 7;
  // the bow: on one and three, and a step that leads into the next bar. In the middle it has long ones, over the kick
  if (eighth === 2 && !odd) cello.push([at, one[0], 14.6, 58]);
  else { cello.push([at, one[0], 7.5, 62], [at + 8, both ? two[0] : one[1], odd ? 3.6 : 7.4, 54]); if (odd) cello.push([at + 12, to + (to > 36 ? -1 : 2), 3.5, 50]); }
  // the hands: on two and four, and off the beat now and then
  const hands = (s, q, len, how) => q[2].forEach((k, i) => piano.push([at + s + i * 0.015, k, len, how - 4 * i]));
  hands(4, one, 2.2, 46); hands(12, two, 2, 42); if (odd && !end) hands(6.6, one, 1.1, 34);
  if (eighth !== 2) piano.push([at, one[0], 3, 44], [at + 8, two[0] + (both ? 0 : 7) - (one[0] > 43 && !both ? 12 : 0), 3, 38]);
  kick.push([at, 36, 2, 74], [at + 8, 36, 2, 62]); if (odd) kick.push([at + 14.6, 36, 1, 40]); if (n % 4 === 2) kick.push([at + 6.6, 36, 1, 44]);
  if (end) snare.push([at + 4, 38, 1, 58], [at + 6.6, 38, 1, 24], [at + 8, 38, 7.4, 34]);
  else snare.push([at + 4, 38, 1, 56], [at + 6.6, 38, 1, 20], [at + 12, 38, 1, 60], ...(odd ? [[at + 10.6, 38, 1, 16], [at + 14.6, 38, 1, 24]] : []));
});
snare.push([16 * BAR + 0.5, 30, 7.4 * BAR, 100]); // (in the middle eight the wires are off)
// what the right hand answers when the trombone breathes
const says = [[1, 0, 70, 1.6, 46], [1, 1.6 + 1, 74, 1.2, 50], [3, 14.6, 72, 1.2, 40], [7, 4, 74, 2.4, 50], [7, 6.6, 72, 1.2, 44], [7, 8, 70, 2.4, 50], [7, 10.6, 67, 1.2, 42], [7, 12, 69, 3, 46]], more = [[1, 0, 74, 1.4, 48], [1, 1.4, 75, 1, 40], [1, 2.6, 74, 1.4, 50], [3, 14.6, 70, 1.2, 42], [7, 4, 79, 2.4, 52], [7, 6.6, 77, 1.2, 44], [7, 8, 74, 2.4, 50], [7, 10.6, 72, 1.2, 42], [7, 12, 70, 1.6, 46], [7, 14.6, 72, 1.2, 40]];
const three = [[2, 0, 74, 5.8, 44], [2, 8, 70, 6, 42], [3, 0, 67, 3.4, 44], [6, 12, 74, 1.4, 46], [6, 14.6, 72, 1.2, 42], [7, 0, 69, 2.4, 48], [7, 2.6, 66, 1.2, 42], [7, 4, 63, 3, 46]], last = [says[0], says[1], says[2], [7, 4, 70, 9, 40], [7, 4.6, 74, 8.4, 40], [7, 5.2, 79, 7.8, 42]];
piano.push(...line(0, says), ...line(8, more), ...line(16, three), ...line(24, last));

// ---------------------------------------------------------------- the room: a horseshoe, the spring in the middle of it, and a belt from each to the next
const roll = (name, notes) => ({ name, length: 32 * BAR, from: 0, again: 1, notes: notes.sort((p, q) => p[0] - q[0] || p[1] - q[1]).flatMap(([at, key, len, how]) => [Math.round(at * 1000) / 1000, key, Math.round(len * 100) / 100, Math.round(how)]) });
const THINGS = (wear = {}) => [
  ['mainspring', 24, 128, 0, { BEAT: 0, TICK: 0, CLOCK: 0 }],
  ['piano', -10, -70, 270, {}], ['fingers', -10, 102, 270, { NOISE: 22, HARD: 74, ...wear.piano }, roll('Nobody at the piano', piano)],
  ['cello', -176, 24, 0, {}], ['bow', -214, 60, 0, { NOISE: 22, ...wear.bow }, roll('Nobody at the bow', cello)], ['fingers', -142, 54, 222, { NOISE: 16, ...wear.neck }, roll('Nobody at the neck', cello.map(q => [...q]))],
  ['kick', 130, -30, 0, { PILLOW: 45 }], ['foot', 120, 27, 270, { NOISE: 22, FORCE: 66, ...wear.foot }, roll('Nobody at the pedal', kick)],
  ['snare', 206, 60, 0, {}], ['sticks', 164, 54, 0, { NOISE: 22, PRESS: 26, HEIGHT: 66, ...wear.sticks }, roll('Nobody at the drum', snare)],
  ['trombone', 262, -40, 0, {}], ['slide', 220, -32, 0, { NOISE: 22, QUICK: 78, LOOSE: 8, ...wear.slide }, roll('Nobody at the slide', trombone)],
  ['out', 60, 190, 0, {}]];
const song = (id, name, bpm, wear, loud = 1) => { // (what falls apart plays harder and harder: a little less of it from the first)
  const list = THINGS(wear), out = list.length - 1, at = kind => list.findIndex(q => q[0] === kind);
  return { id, name, from: 'KEYS', brings: { bpm }, things: list.map(([kind, x, y, turn, set, paper], slot) => ({ slot, kind, x, y, turn, set, ...(paper ? { roll: paper } : {}) })),
    strings: [['piano', 86], ['cello', 40], ['kick', 86], ['snare', 75], ['trombone', 60]].map(([k, level]) => [at(k), 0, out, 0, Math.round(level * loud), 0]).concat([[0, 0, 2, 0, 100, 1], [2, 0, 5, 0, 100, 1], [5, 0, 4, 0, 100, 1], [0, 0, 7, 0, 100, 1], [7, 0, 9, 0, 100, 1], [9, 0, 11, 0, 100, 1]]),
    mics: [[-90, 170, 130], [120, 170, 130]], bars: 32 };
};
const to = join(dirname(fileURLToPath(import.meta.url)), '../ui/table/bands'); mkdirSync(to, { recursive: true });
for (const q of [song('nobody', 'The band that nobody plays', 100, {}), song('apart', 'The band that falls apart', 112, { piano: { WEAR: 60 }, neck: { WEAR: 95 }, bow: { WEAR: 95 }, foot: { WEAR: 82 }, sticks: { WEAR: 78 }, slide: { WEAR: 80 } }, 0.7)]) writeFileSync(join(to, q.id + '.json'), JSON.stringify(q) + '\n');
