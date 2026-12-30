// Generates ui/notebook/midi/Hanon-01.mid through Hanon-20.mid from the
// canonical public-domain 1873 Le Pianiste virtuose (Part I, Exercises 1–20).
// Matches the exact SMF format, PPQ (480), velocity (90), octave doubling,
// and 3-track layout of ui/notebook/midi/Hanon-21.mid.
//   node tools/make_hanon_part1.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../ui/notebook/midi');
const PPQ = 480;
const STEP = PPQ / 4; // 120 ticks = 1 sixteenth note
const FINAL_LEN = PPQ * 2; // 960 ticks = 1 full bar of 2/4 (matches Hanon-21 final note)
const SCALE = [0, 2, 4, 5, 7, 9, 11];
/** @param {number} deg @returns {number} */
const diatonic = deg => 48 + Math.floor(deg / 7) * 12 + (SCALE[((deg % 7) + 7) % 7] ?? 0);

/** @typedef {{ n: number; top: number; asc: number[]; desc: number[] }} HanonExercise */
/** @type {HanonExercise[]} */

// Canonical Part I (2/4, C major, 8 sixteenth notes per bar).
// asc: diatonic offsets added to bar index k = 0..13 (14 ascending bars from C3/C2)
// desc: diatonic offsets added to bar index k = top..top-14 (15 descending bars)
const EXERCISES = [
  { n: 1,  top: 18, asc: [0, 2, 3, 4, 5, 4, 3, 2], desc: [0, -2, -3, -4, -5, -4, -3, -2] },
  { n: 2,  top: 18, asc: [0, 2, 5, 4, 3, 4, 3, 2], desc: [0, -2, -5, -4, -3, -4, -3, -2] },
  { n: 3,  top: 18, asc: [0, 2, 5, 4, 3, 2, 3, 4], desc: [0, -2, -5, -4, -3, -2, -3, -4] },
  { n: 4,  top: 18, asc: [0, 1, 0, 2, 5, 4, 3, 2], desc: [0, -1, 0, -2, -5, -4, -3, -2] },
  { n: 5,  top: 18, asc: [0, 5, 4, 5, 3, 4, 2, 3], desc: [0, -5, -4, -5, -3, -4, -2, -3] },
  { n: 6,  top: 18, asc: [0, 5, 4, 5, 3, 5, 2, 5], desc: [0, -5, -4, -5, -3, -5, -2, -5] },
  { n: 7,  top: 18, asc: [0, 2, 1, 3, 2, 4, 3, 2], desc: [0, -2, -1, -3, -2, -4, -3, -2] },
  { n: 8,  top: 18, asc: [0, 2, 4, 5, 3, 4, 2, 3], desc: [0, -2, -4, -5, -3, -4, -2, -3] },
  { n: 9,  top: 18, asc: [0, 2, 3, 2, 4, 3, 5, 4], desc: [0, -2, -3, -2, -4, -3, -5, -4] },
  { n: 10, top: 18, asc: [0, 5, 4, 3, 2, 3, 2, 3], desc: [0, -5, -4, -3, -2, -3, -2, -3] },
  { n: 11, top: 18, asc: [0, 2, 5, 4, 5, 3, 4, 2], desc: [0, -2, -5, -4, -5, -3, -4, -2] },
  { n: 12, top: 14, asc: [4, 2, 0, 1, 2, 1, 0, -1], desc: [0, 2, 4, 3, 2, 3, 4, 5] },
  { n: 13, top: 18, asc: [2, 0, 3, 1, 4, 2, 3, 2], desc: [-2, 0, -3, -1, -4, -2, -3, -2] },
  { n: 14, top: 18, asc: [0, 2, 1, 3, 2, 3, 4, 3], desc: [0, -2, -1, -3, -2, -3, -4, -3] },
  { n: 15, top: 18, asc: [0, 2, 1, 3, 2, 4, 3, 5], desc: [0, -2, -1, -3, -2, -4, -3, -5] },
  { n: 16, top: 18, asc: [0, 2, 1, 3, 5, 4, 3, 2], desc: [0, -2, -1, -3, -5, -4, -3, -2] },
  { n: 17, top: 19, asc: [0, 2, 5, 4, 6, 5, 4, 3], desc: [0, -2, -5, -4, -6, -5, -4, -3] },
  { n: 18, top: 17, asc: [0, 1, 2, 4, 3, 2, 1, 2], desc: [0, -1, -2, -4, -3, -2, -1, -2] },
  { n: 19, top: 18, asc: [0, 5, 3, 4, 5, 3, 2, 4], desc: [0, -5, -3, -4, -5, -3, -2, -4] },
  { n: 20, top: 21, asc: [2, 4, 7, 9, 8, 7, 6, 5], desc: [0, -2, -5, -7, -6, -5, -4, -3] },
];

/** @param {number} v @returns {number[]} */
const vlq = v => {
  const bytes = [v & 0x7f];
  let n = v >> 7;
  while (n > 0) { bytes.unshift((n & 0x7f) | 0x80); n >>= 7; }
  return bytes;
};
/** @param {number} type @param {number[]} data @returns {number[]} */
const meta = (type, data) => [0, 0xff, type, ...vlq(data.length), ...data];
/** @param {string} s @returns {number[]} */
const ascii = s => [...Buffer.from(s, 'ascii')];
/** @param {number} v @returns {number[]} */
const u16 = v => [(v >> 8) & 0xff, v & 0xff];
/** @param {number} v @returns {number[]} */
const u32 = v => [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];
/** @param {string} id @param {number[]} body @returns {Buffer} */
const chunk = (id, body) => Buffer.from([...ascii(id), ...u32(body.length), ...body]);

/** @param {string} name @param {number} channel @param {number[]} pitches @returns {Buffer} */
function handTrack(name, channel, pitches) {
  const bytes = [...meta(0x03, ascii(name))];
  pitches.forEach((pitch, i) => {
    const dur = i === pitches.length - 1 ? FINAL_LEN : STEP;
    bytes.push(...vlq(0), 0x90 | channel, pitch, 90);
    bytes.push(...vlq(dur), 0x80 | channel, pitch, 0);
  });
  bytes.push(...meta(0x2f, []));
  return chunk('MTrk', bytes);
}

/** @param {HanonExercise} ex @returns {{ bytes: Buffer; rh: number[]; lh: number[] }} */
export function buildExercise(ex) {
  const rh = [];
  for (let k = 0; k < 14; k++) for (const off of ex.asc) rh.push(diatonic(k + off));
  for (let k = 0; k < 15; k++) for (const off of ex.desc) rh.push(diatonic(ex.top - k + off));
  rh.push(48); // final C3 (half note filling bar 30 of 2/4)
  const lh = rh.map(p => p - 12);

  const label = 'Hanon ' + String(ex.n).padStart(2, '0');
  const note = `Charles-Louis Hanon, Le Pianiste virtuose (1873), Part I, Exercise ${ex.n} - public domain, encoded to MIDI by Stellate`;
  const track0 = chunk('MTrk', [
    ...meta(0x03, ascii(label)),
    ...meta(0x01, ascii(note)),
    ...meta(0x58, [2, 2, 24, 8]), // 2/4 time
    ...meta(0x59, [0, 0]),        // C major
    ...meta(0x2f, []),
  ]);
  const header = chunk('MThd', [...u16(1), ...u16(3), ...u16(PPQ)]);
  return { bytes: Buffer.concat([header, track0, handTrack('Right hand', 0, rh), handTrack('Left hand', 1, lh)]), rh, lh };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const ex of EXERCISES) {
    const file = join(OUT, `Hanon-${String(ex.n).padStart(2, '0')}.mid`);
    const { bytes, rh } = buildExercise(ex);
    writeFileSync(file, bytes);
    const min = Math.min(...rh) - 12, max = Math.max(...rh);
    console.log(`Hanon-${String(ex.n).padStart(2, '0')}.mid  ${bytes.length}B  ${rh.length} notes/hand  MIDI ${min}..${max}`);
  }
}

export { EXERCISES };
