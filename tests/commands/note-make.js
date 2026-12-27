// What can be made of notes that are there (ui/os/app/note-make.js): repeats, arpeggios, chords, strums, slides and loudness.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc, E = window.S88Edits, T = {};
  const pitched = () => M.song.tracks.findIndex(t => t.mode === 0), drums = () => M.song.tracks.findIndex(t => t.mode === 3);
  const at = (t, notes, len = 32) => {
    A.U.track = t; A.U.roll.editCell = { k: 0, t, p: 0, existing: true }; A.U.page = 'notes';
    C.exec('pattern.length', { value: len }); C.exec('notes.put', { notes }); C.exec('sel.all');
  };
  const show = (...f) => C.ctx().pat.notes.slice().sort((a, b) => E.noteStart(a) - E.noteStart(b) || a.n - b.n).map(n => f.length > 1 ? f.map(k => k === 'at' ? E.noteStart(n) : n[k]) : f[0] === 'at' ? E.noteStart(n) : n[f[0]]);
  const inC = () => { C.exec('song.key', { value: 0 }); C.exec('song.scale', { value: 'MAJOR' }); };

  T['note making: a note is repeated to its end, its bar and the part, in triplets, rising, and Undo is one step'] = async () => {
    at(pitched(), [{ s: 0, n: 60, l: 4, v: 100 }]); const was = Doc.history.length;
    C.exec('sel.repeat', { every: 1 }); assert.deepStrictEqual(show('at', 'l'), [[0, 1], [1, 1], [2, 1], [3, 1]]); assert.strictEqual(Doc.history.length, was + 1); assert.strictEqual(A.U.roll.sel.length, 4);
    Doc.undo(); assert.deepStrictEqual(show('at', 'l'), [[0, 4]]); assert.deepStrictEqual(A.U.roll.sel, [0]);
    C.exec('sel.repeat', { every: 4, to: 'BAR' }); assert.deepStrictEqual(show('at'), [0, 4, 8, 12]);
    at(pitched(), [{ s: 4, n: 60, l: 4 }]); C.exec('sel.repeat', { every: 8, to: 'PART' }); assert.deepStrictEqual(show('at'), [4, 12, 20, 28]); assert.strictEqual(show('l')[3], 4, 'the last ends with the part');
    at(pitched(), [{ s: 0, n: 60, l: 4 }]); C.exec('sel.repeat', { every: 4 / 3 }); assert.deepStrictEqual(show('at'), [0, 1.33, 2.67]);
    at(pitched(), [{ s: 0, n: 60, l: 4, v: 100 }]); C.exec('sel.repeat', { every: 1, shape: 'RISING' }); let v = show('v'); assert(v[0] < v[1] && v[1] < v[2] && v[3] === 100, v.join());
    at(pitched(), [{ s: 0, n: 60, l: 4, v: 100 }]); C.exec('sel.repeat', { every: 1, shape: 'FALLING' }); v = show('v'); assert(v[0] === 100 && v[3] < v[2], v.join());
    at(drums(), [{ s: 0, n: 0 }]); C.exec('sel.repeat', { every: 4 }); assert(show('at').join().startsWith('0,4,8,12'));
  };
  T['note making: a chosen chord becomes an arpeggio, and one note takes the chord there'] = async () => {
    inC(); const chord = [60, 64, 67].map(n => ({ s: 0, n, l: 8 }));
    for (const [way, octaves, notes] of [['UP', 1, [60, 64, 67, 60, 64, 67, 60, 64]], ['DOWN', 1, [67, 64, 60, 67, 64, 60, 67, 64]], ['UP DOWN', 1, [60, 64, 67, 64, 60, 64, 67, 64]], ['UP', 2, [60, 64, 67, 72, 76, 79, 60, 64]]]) {
      at(pitched(), chord); C.exec('sel.arp', { every: 1, way, octaves }); assert.deepStrictEqual(show('n'), notes, way + octaves);
    }
    at(pitched(), [67, 60, 64].map(n => ({ s: 0, n, l: 3 }))); C.exec('sel.arp', { every: 1, way: 'PLAYED' }); assert.deepStrictEqual(show('n'), [67, 60, 64]);
    at(pitched(), chord); C.exec('sel.arp', { every: 1, way: 'RANDOM', seed: 5 }); const one = show('n'); assert(one.every((n, i) => n !== one[i + 1])); Doc.undo(); C.exec('sel.arp', { every: 1, way: 'RANDOM', seed: 5 }); assert.deepStrictEqual(show('n'), one, 'the same seed, the same run');
    at(pitched(), chord.concat([62, 65, 69].map(n => ({ s: 8, n, l: 8 })))); C.exec('sel.arp', { every: 4, to: 'PART' }); assert.deepStrictEqual(show('at', 'n').slice(0, 3), [[0, 60], [4, 64], [8, 62]], 'each chord until the next');
    at(pitched(), [{ s: 0, n: 62, l: 4 }]); C.exec('sel.arp', { every: 1 }); const l = show('n'); assert.strictEqual(l[0], 62); assert(new Set(l).size >= 3, l.join());
    at(pitched(), []); C.exec('note.arp', { s: 4, n: 60, every: 2 }); assert.deepStrictEqual(show('at'), [4, 6, 8, 10, 12, 14]); assert.strictEqual(A.U.roll.sel.length, 6);
    assert(!C.can('note.arp', { s: 40, n: 60, every: 1 }));
  };
  T['note making: chords, strums, slides, louder, and a paste at a place'] = async () => {
    inC(); at(pitched(), [{ s: 0, n: 60, l: 4 }, { s: 4, n: 62, l: 4 }]); C.exec('sel.chord', { shape: 'TRIAD' }); assert.deepStrictEqual(show('n'), [60, 64, 67, 62, 65, 69]); assert.strictEqual(A.U.roll.sel.length, 6);
    C.exec('sel.strum', { by: 20 }); assert.deepStrictEqual(show('at'), [0, 0.2, 0.4, 4, 4.2, 4.4]); assert.deepStrictEqual(show('l').slice(0, 3), [4, 3.8, 3.6]);
    at(pitched(), [60, 64, 67].map(n => ({ s: 0, n, l: 4 }))); C.exec('sel.strum', { by: -20 }); assert.deepStrictEqual(show('at', 'n'), [[0, 67], [0.2, 64], [0.4, 60]]);
    C.exec('sel.louder', { by: 10 }); assert(show('v').every(v => v === 110)); C.exec('sel.louder', { by: 90 }); assert(show('v').every(v => v === 127));
    at(pitched(), [{ s: 0, n: 60, l: 1 }, { s: 4, n: 64, l: 2 }]); C.exec('sel.set', { idxs: [0] }); C.exec('sel.slide'); assert.deepStrictEqual(show('l', 'g'), [[4, 0], [2, 1]]); C.exec('sel.slide'); assert.deepStrictEqual(show('g'), [0, 0]);
    C.exec('sel.copy'); C.exec('sel.paste', { at: 9.7 }); assert.deepStrictEqual(show('at'), [0, 4, 9]);
  };
  return T;
};
