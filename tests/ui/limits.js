// LIMITS (ui/os/doc/limits.js, ui/os/app/limits.js; src/stellate88/SongLimits.h, tested by tests/s88limits.cpp): the commands, each one undo step
// on a valid song; a song from before limits starts from the rules it had; a new song is free; the presets the engine's.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, V } = H, C = window.S88C, L = window.S88Limits, S = window.S88Schema, Doc = window.S88Doc;
  const T = {};
  T['limits: a new song is free; an older one shows its rules, and the first limit set on it keeps them; presets; undo'] = async () => {
    const start = M.song;
    assert.deepStrictEqual(M.initSong().limits, {}, 'a new song: nothing limited'); assert.deepStrictEqual(S.validate(M.initSong()), []);
    const old = JSON.parse(JSON.stringify(start)); delete old.limits; old.machine = {}; old.groups = [];
    Doc.load(old);
    assert(!M.song.limits, 'loading adds none');
    assert.deepStrictEqual(L.of(), { operators: 256, effects: 1536, memory: 2048 }); assert.strictEqual(L.presetOf(), '256 OPERATORS');
    const n = Doc.history.length;
    C.exec('limits.set', { key: 'voices', value: 8 });
    assert.deepStrictEqual(M.song.limits, { operators: 256, effects: 1536, memory: 2048, voices: 8 }); assert.strictEqual(Doc.history.length, n + 1, 'a step');
    C.exec('limits.set', { key: 'operators', value: 0 }); C.exec('limits.set', { key: 'bits', value: 99 }); C.exec('limits.converter', { value: 'LADDER' });
    assert.deepStrictEqual(M.song.limits, { effects: 1536, memory: 2048, voices: 8, bits: 24, converter: 'LADDER' }, '0 frees one; a number is held to its range');
    assert.deepStrictEqual(S.validate(M.song), []);
    assert.strictEqual(L.text('operators'), 'FREE'); assert.strictEqual(L.text('memory'), '2048 KB');
    C.exec('limits.preset', { name: '3 VOICES' }); assert.deepStrictEqual(M.song.limits, { tracks: 3, voices: 3 }); assert.strictEqual(L.presetOf(), '3 VOICES');
    assert(!C.can('limits.set', { key: 'nope', value: 1 }) && !C.can('limits.preset', { name: 'NOPE' }), 'no such limit, no such preset');
    C.exec('limits.preset', { name: 'FREE' }); assert.deepStrictEqual(M.song.limits, {});
    assert(M.dspLoad(M.song).cap > 60000 && M.dspLoad(old).cap === 1536, 'the effects\' share follows');
    while (Doc.history.length > n) C.exec('edit.undo');
    assert(!M.song.limits, 'undone, it has none again');
    Doc.load(start);
  };
  T['limits: a song that says PERIOD opens with LADDER; a new song has the clean oscillators, an old one keeps its own'] = async () => {
    const start = V.clone(M.song), old = V.clone(M.song);
    old.machine = { dac: 'PERIOD' }; old.tracks[0].dac = 'PERIOD';
    Doc.load(old); H.frames(1);
    assert.strictEqual(M.song.machine.dac, 'LADDER'); assert.strictEqual(M.song.tracks[0].dac, 'LADDER');
    assert.notStrictEqual(M.song.machine.dsp, 'D', 'an old song is left as it sounded');
    assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'valid');
    await C.exec('song.init', {}, { confirmed: true });
    assert.strictEqual(M.song.machine.dsp, 'D');
    Doc.load(start);
  };
  T['limits: the presets and the ranges are the engine\'s (src/stellate88/SongLimits.cpp)'] = async () => {
    const src = fs.readFileSync(path.join(__dirname, '../../src/stellate88/SongLimits.cpp'), 'utf8');
    const list = [...src.matchAll(/^ {4}\{ "([^"]+)", "([^"]+)", "((?:[^"\\]|\\.)*)" \},$/gm)].map(m => ({ name: m[1], about: m[2], limits: JSON.parse(JSON.parse('"' + m[3] + '"')) }));
    assert.deepStrictEqual(JSON.parse(JSON.stringify(L.PRESETS)), list);
    const keys = [...src.matchAll(/^ {4}\{ "(\w+)", &Limits::/gm)].map(m => m[1]);
    assert.deepStrictEqual([...L.FIELDS.map(f => f.key)], keys);
  };
  return T;
};
