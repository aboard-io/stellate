// A plan's `note` counts its notes from 0 (docs/SINGER.md); the pitch is in `notes`.
//   node tools/sing/tests/notes.test.mjs
import assert from 'node:assert/strict';
import { runAll } from './run.mjs';

const sr = 48000, pitches = [60, 64, 67], long = 0.6;
const phones = [], x = new Float32Array(Math.round(sr * (0.2 + pitches.length * long)));
let turn = 0;
pitches.forEach((midi, note) => {
  const t0 = 0.1 + note * long;
  phones.push({ ph: 'AA', t0, t1: t0 + long, note, word: 'ah', part: 'nucleus' });
  for (let i = Math.round(t0 * sr); i < (t0 + long) * sr; i++) {
    turn += 440 * 2 ** ((midi - 69) / 12) / sr;
    for (let k = 1; k <= 12; k++) x[i] += 0.2 / k * Math.sin(2 * Math.PI * k * turn);
  }
});
const arrival = plan => runAll({ x, sr }, { plan }).tests.find(t => t.name === 'arrival');

// sung on the pitches of `notes`: right
assert.equal(arrival({ phones, notes: pitches }).pass, true, 'indices are not pitches');
// a semitone away from them: wrong
assert.equal(arrival({ phones, notes: pitches.map(p => p + 1) }).pass, false, 'a wrong pitch passes');
console.log('ok  a plan\'s notes are found by their number');
