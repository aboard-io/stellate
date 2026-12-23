// The note tools' commands (ui/os/app/notes.js): what the DAW page's editor does with a hand, done by name. The hand is tests/browser/daw.mjs.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, T = {};
  const on = (t, notes, len = 16) => { A.U.track = t; A.U.roll.editCell = { k: 0, t, p: 0, existing: true }; A.U.page = 'notes'; C.exec('pattern.len', { value: len }); C.exec('sel.all'); C.exec('sel.delete'); C.exec('note.add', { notes: notes.map(n => Object.assign({ s: 0, n: 60, l: 1 }, n)) }); };
  const list = () => C.ctx().pat.notes, show = (...f) => list().map(n => f.map(k => n[k])), pitched = () => M.song.tracks.findIndex(t => t.mode === 0), drums = () => M.song.tracks.findIndex(t => t.mode === 3);
  T['note tools: each tool and the grid are commands'] = async () => {
    for (const [id, v] of [['roll.select', 1], ['roll.brush', 3], ['roll.eraser', 4], ['roll.scissors', 5], ['roll.glue', 6], ['roll.loudness', 7], ['roll.draw', 0]]) { C.exec(id); assert.strictEqual(A.U.roll.tool, v); }
    C.exec('roll.snap', { value: 4 }); assert.strictEqual(A.U.roll.snap, 4); C.exec('roll.snap', { value: 1 });
  };
  T['note tools: cut, join, erase, loudness, copy, slide and stretch'] = async () => {
    on(pitched(), [{ s: 0, l: 8 }, { s: 12, n: 64, l: 2 }]);
    assert(!C.can('note.split', { i: 0, at: 0 }) && !C.can('note.join', { i: 0 })); C.exec('note.split', { i: 0, at: 3 }); assert.deepStrictEqual(show('s', 'l', 'n'), [[0, 3, 60], [12, 2, 64], [3, 5, 60]]);
    C.exec('note.join', { i: 0 }); assert.deepStrictEqual(show('s', 'l', 'n'), [[0, 8, 60], [12, 2, 64]]);
    C.exec('notes.velocity', { to: [[0, 40], [1, 300]] }); assert.deepStrictEqual(show('v'), [[40], [127]]);
    C.exec('sel.set', { idxs: [1] }); C.exec('sel.copyTo', { ds: -4, dn: 0 }); assert.deepStrictEqual(show('s'), [[0], [12], [8]]); assert.deepStrictEqual(A.U.roll.sel, [2]);
    C.exec('sel.slide', { by: 0.25 }); assert.deepStrictEqual(show('s', 'o')[2], [8, 25]); C.exec('sel.slide', { by: 0.5 }); assert.deepStrictEqual(show('s', 'o')[2], [9, -25]);
    C.exec('sel.stretch', { dl: 0.5 }); assert.strictEqual(list()[2].l, 2.5); C.exec('notes.erase', { idxs: [0] }); assert.deepStrictEqual(show('s'), [[12], [9]]); assert.deepStrictEqual(A.U.roll.sel, [1]);
  };
  T['note tools: a drum row is filled, shifted and cleared, and a pattern doubled'] = async () => {
    const t = drums(); on(t, [{ s: 3, n: 1 }, { s: 5, n: 2 }]);
    C.exec('drum.fill', { pad: 1, every: 4 }); assert.deepStrictEqual(show('s', 'n').filter(x => x[1] === 1).map(x => x[0]), [0, 4, 8, 12]); assert(show('s', 'n').some(x => x[1] === 2));
    C.exec('drum.shift', { pad: 1, by: -1 }); assert.deepStrictEqual(show('s', 'n').filter(x => x[1] === 1).map(x => x[0]).sort((a, b) => a - b), [3, 7, 11, 15]);
    C.exec('pattern.double'); assert.strictEqual(C.ctx().pat.len, 32); assert.strictEqual(list().length, 10);
    C.exec('drum.clear', { pad: 1 }); assert.deepStrictEqual(show('s', 'n'), [[5, 2], [21, 2]]); assert(!C.can('drum.clear', { pad: 1 }));
  };
  T['note tools: the editor changes the song by commands alone'] = async () => {
    const src = fs.readFileSync(path.join(__dirname, '../../ui/daw-notes.js'), 'utf8'); assert(!/dispatch|\bedit\(|S88Ops/.test(src));
    for (const [, id] of src.matchAll(/(?:\brun0?|\bcan|\bit|\bb)\((?:'[^']*', )?'([a-z]+\.[A-Za-z]+)'/g)) assert(C.all().some(c => c.id === id), id);
  };
  return T;
};
