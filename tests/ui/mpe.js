// MPE (ui/os/app/mpe.js; the engine's half: tests/s88mpe.cpp): the zone commands, a note's curves in the schema, and
// Neural 9's matrix and the note's own sources by name.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, S = window.S88Schema, A = window.S88App;
  const T = {};
  T['mpe: the zones and the bend range are set, and are this machine\'s, not the song\'s'] = async () => {
    const song = JSON.stringify(M.song);
    C.exec('midi.mpe', { value: 1 }); assert(A.mpe.lower === 15 && A.mpe.upper === 0);
    C.exec('midi.mpe', { value: 3 }); assert(A.mpe.lower === 7 && A.mpe.upper === 7);
    C.exec('midi.mpeBend', { value: 2 }); assert.strictEqual(A.mpe.bend, 24);
    C.exec('midi.mpe', { value: 0 }); C.exec('midi.mpeBend', { value: 3 }); assert(!A.mpe.lower && !A.mpe.upper && A.mpe.bend === 48);
    assert.strictEqual(JSON.stringify(M.song), song);
  };
  T['mpe: a note carries its bend, pressure and slide; the sources and the matrix destinations are the engine\'s'] = async () => {
    const s = JSON.parse(JSON.stringify(M.song)), p = s.tracks[0].patterns[0];
    p.notes = [{ s: 0, n: 60, l: 4, v: 100, p: 100, c: 0, r: 1, o: 0, x: { b: [0, 0, 2, 1.5], p: [0, 10], y: [0, 64, 1, 90] } }];
    assert.deepStrictEqual(S.validate(s), []);
    p.notes[0].x.b[1] = 2000; assert(S.validate(s).length > 0, 'a value past any');
    const src = fs.readFileSync(path.join(__dirname, '../../src/stellate88/Model.h'), 'utf8');
    const n = +(/numModSrcs = (\d+)/.exec(src) || [])[1], sl = +(/MS_SLIDE = (\d+)/.exec(src) || [])[1], b = +(/MS_BEND = (\d+)/.exec(src) || [])[1];
    assert(M.MOD_SRCS.length === n && M.MOD_SRCS[sl] === 'SLIDE' && M.MOD_SRCS[b] === 'BEND');
    const from = M.DESTS.filter(d => d.need === 'MATRIX').map(d => d.id);
    assert(from.length === 12 && from[0] === 'OP A FROM B' && from[11] === 'OP D FROM C' && M.DESTS[M.DESTS.length - 1].id === 'OP D FROM C');
  };
  return T;
};
