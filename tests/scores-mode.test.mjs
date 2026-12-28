// A minor piece is filed as minor, though its signature is a major key's too.
import assert from 'node:assert/strict';
import test from 'node:test';
import zlib from 'node:zlib';
import { keyFromNotes } from '../tools/scores/mode.mjs';

const score = notes => zlib.gzipSync('# ---- TRACK 1\n{"len": 64, notes: ['
  + notes.map(([t, n, l]) => `[${t}, "${n}", ${l}]`).join(', ') + ']}');
const minor = score([[0, 'E5', 2], [2, 'D#5', 2], [4, 'E5', 2], [6, 'B4', 2], [8, 'D5', 2], [10, 'C5', 2],
  [12, 'A2', 4], [12, 'A4', 4], [16, 'E2', 4], [16, 'G#4', 4], [20, 'B4', 4], [24, 'A2', 8], [24, 'C5', 8], [32, 'A2', 8], [32, 'A4', 8]]);
const major = score([[0, 'C3', 4], [0, 'E4', 4], [4, 'G4', 4], [8, 'F3', 4], [8, 'A4', 4], [12, 'G2', 4], [12, 'B4', 4],
  [16, 'C3', 8], [16, 'C5', 8], [24, 'G2', 4], [24, 'D5', 4], [28, 'C3', 8], [28, 'C5', 8]]);

test('the notes tell a key from its relative', () => {
  assert.deepEqual(keyFromNotes(0, 'major', minor), { pc: 9, mode: 'minor' });
  assert.deepEqual(keyFromNotes(9, 'minor', minor), { pc: 9, mode: 'minor' }, 'a second cleaning changes nothing');
  assert.deepEqual(keyFromNotes(0, 'major', major), { pc: 0, mode: 'major' });
  assert.deepEqual(keyFromNotes(2, 'dorian', minor), { pc: 2, mode: 'dorian' }, 'a named mode stays');
  assert.deepEqual(keyFromNotes(0, 'major', null), { pc: 0, mode: 'major' });
});
