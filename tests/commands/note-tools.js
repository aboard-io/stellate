// The note tools' commands (ui/os/app/notes.js): what the DAW page's editor does with a hand, done by name. The hand is tests/browser/daw.mjs.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, T = {};
  const on = (t, notes, len = 16) => { A.U.track = t; A.U.roll.editCell = { k: 0, t, p: 0, existing: true }; A.U.page = 'notes'; C.exec('pattern.length', { value: len }); C.exec('sel.all'); C.exec('sel.remove'); C.exec('note.add', { notes: notes.map(n => Object.assign({ s: 0, n: 60, l: 1 }, n)) }); };
  const list = () => C.ctx().pat.notes, show = (...f) => list().map(n => f.map(k => n[k])), pitched = () => M.song.tracks.findIndex(t => t.mode === 0), drums = () => M.song.tracks.findIndex(t => t.mode === 3);
  T['note tools: each tool and the grid are commands'] = async () => {
    for (const [id, v] of [['roll.select', 1], ['roll.brush', 3], ['roll.line', 8], ['roll.eraser', 4], ['roll.scissors', 5], ['roll.glue', 6], ['roll.loudness', 7], ['roll.draw', 0]]) { C.exec(id); assert.strictEqual(A.U.roll.tool, v); }
    C.exec('roll.snap', { value: 4 }); assert.strictEqual(A.U.roll.snap, 4); C.exec('roll.snap', { value: 1 });
  };
  T['note tools: cut, join, erase, loudness, copy, slide and stretch'] = async () => {
    on(pitched(), [{ s: 0, l: 8 }, { s: 12, n: 64, l: 2 }]);
    assert(!C.can('note.split', { i: 0, at: 0 }) && !C.can('note.join', { i: 0 })); C.exec('note.split', { i: 0, at: 3 }); assert.deepStrictEqual(show('s', 'l', 'n'), [[0, 3, 60], [12, 2, 64], [3, 5, 60]]);
    C.exec('note.join', { i: 0 }); assert.deepStrictEqual(show('s', 'l', 'n'), [[0, 8, 60], [12, 2, 64]]);
    C.exec('notes.set', { to: [[0, { v: 40 }], [1, { v: 300 }]] }); assert.deepStrictEqual(show('v'), [[40], [127]]);
    C.exec('sel.set', { idxs: [1] }); C.exec('sel.copyTo', { ds: -4, dn: 0 }); assert.deepStrictEqual(show('s'), [[0], [12], [8]]); assert.deepStrictEqual(A.U.roll.sel, [2]);
    C.exec('sel.move', { ds: 0.25, dn: 0 }); assert.deepStrictEqual(show('s', 'o')[2], [8, 25]); C.exec('sel.move', { ds: 0.5, dn: 0 }); assert.deepStrictEqual(show('s', 'o')[2], [9, -25]);
    C.exec('sel.stretch', { dl: 0.5 }); assert.strictEqual(list()[2].l, 2.5); C.exec('notes.erase', { idxs: [0] }); assert.deepStrictEqual(show('s'), [[12], [9]]); assert.deepStrictEqual(A.U.roll.sel, [1]);
  };
  T['note tools: a drum row is filled, shifted and cleared, and a pattern doubled'] = async () => {
    const t = drums(); on(t, [{ s: 3, n: 1 }, { s: 5, n: 2 }]);
    C.exec('drum.fill', { pad: 1, every: 4 }); assert.deepStrictEqual(show('s', 'n').filter(x => x[1] === 1).map(x => x[0]), [0, 4, 8, 12]); assert(show('s', 'n').some(x => x[1] === 2));
    C.exec('drum.shift', { pad: 1, by: -1 }); assert.deepStrictEqual(show('s', 'n').filter(x => x[1] === 1).map(x => x[0]).sort((a, b) => a - b), [3, 7, 11, 15]);
    C.exec('pattern.double'); assert.strictEqual(C.ctx().pat.len, 32); assert.strictEqual(list().length, 10);
    C.exec('drum.clear', { pad: 1 }); assert.deepStrictEqual(show('s', 'n'), [[5, 2], [21, 2]]); assert(!C.can('drum.clear', { pad: 1 }));
  };
  T['note tools: a drum fills in, has another sound, and its pattern goes round again in four bars'] = async () => {
    const t = drums(); on(t, [{ s: 0, n: 0 }, { s: 14, n: 3 }]);
    C.exec('pattern.double', { to: 64 }); assert.strictEqual(C.ctx().pat.len, 64); assert.deepStrictEqual(show('s', 'n').filter(x => x[1] === 3).map(x => x[0]), [14, 30, 46, 62]); assert(!C.can('pattern.double', { to: 64 }));
    C.exec('drum.fillIn', { pad: 1, beats: 1 }); const end = list().filter(n => n.s >= 60).sort((a, b) => a.s - b.s);
    assert.deepStrictEqual(end.map(n => n.n), [1, 1, 1, 1]); assert(end.every((n, i) => !i || n.v > end[i - 1].v)); assert.strictEqual(list().filter(n => n.n === 3).length, 3);
    assert(!C.can('drum.fillIn', { pad: 1, beats: 17 }));
    C.exec('drum.fill', { pad: 3, every: 2 }); C.exec('drum.pulse', { pad: 3 }); assert(list().filter(n => n.n === 3).every(n => (n.s % 4 ? n.v === 66 : n.v === 110)), show('s', 'n', 'v').join(' ')); assert(!C.can('drum.accent', { pad: 6 }));
    const was = JSON.stringify(M.song.tracks[t].kit[1]), note = M.song.tracks[t].kit[1].note; C.exec('drum.other', { pad: 1 });
    assert.notStrictEqual(JSON.stringify(M.song.tracks[t].kit[1]), was); assert.strictEqual(M.song.tracks[t].kit[1].note, note);
    C.exec('edit.undo'); assert.strictEqual(JSON.stringify(M.song.tracks[t].kit[1]), was);
  };
  T['note tools: notes set, written, moved round the end, stamped, humanized, tied and spread in time'] = async () => {
    on(pitched(), [{ s: 0, n: 60, l: 2 }, { s: 6, n: 64 }, { s: 14, n: 67 }]);
    C.exec('notes.set', { to: [[0, { p: 50, o: -10 }], [2, { rv: 90, n: 200 }]] }); assert.deepStrictEqual(show('p', 'o', 'n'), [[50, -10, 60], [100, 0, 64], [100, 0, 127]]);
    C.exec('note.edit', { i: 0, s: 1, l: 0.75, o: 25 }); assert.deepStrictEqual(show('s', 'l', 'o')[0], [1, 0.75, 25]); C.exec('note.edit', { i: 2, n: 67 });
    C.exec('sel.all'); C.exec('sel.nudge', { ds: 3, wrap: true }); assert.deepStrictEqual(show('s'), [[4], [9], [1]]); C.exec('sel.nudge', { ds: -3, wrap: true });
    C.exec('sel.move', { ds: 0, dn: 1, exact: true }); assert.deepStrictEqual(show('n'), [[61], [65], [68]]); C.exec('notes.transpose', { d: -1 });
    C.exec('sel.legato'); assert.deepStrictEqual(show('l'), [[5], [8], [2]]);
    C.exec('sel.time', { by: 0.5, from: 0 }); assert.deepStrictEqual(show('s', 'l'), [[1, 3], [3, 4], [7, 1]]);
    C.exec('sel.humanize', { seed: 3 }); const a = show('o', 'v'); assert(a.some(x => x[0]) && a.some(x => x[1] !== 100)); C.exec('sel.humanize', { seed: 4 }); assert.notDeepStrictEqual(show('o', 'v'), a);
    C.exec('notes.put', { notes: [{ s: 2, n: 50, l: 4, a: 1 }] }); assert.deepStrictEqual(show('s', 'n', 'l', 'a', 'v'), [[2, 50, 4, 1, 100]]);
    C.exec('sel.all'); C.exec('sel.split'); assert.deepStrictEqual(show('s', 'l'), [[2, 2], [4, 2]]); assert.deepStrictEqual(A.U.roll.sel, [0, 1]);
    const root = 60 + (M.song.key || 0); C.exec('notes.put', { notes: [] }); C.exec('note.chord', { s: 4, n: root, shape: 'POWER', l: 2 }); assert.deepStrictEqual(show('s', 'n', 'l'), [[4, root, 2], [4, root + 7, 2]]); assert(!C.can('note.chord', { s: 4, n: root, shape: 'NONE' }));
  };
  T['note tools: hits spread evenly, and a hit asked for on or off'] = async () => {
    on(drums(), [{ s: 3, n: 2 }]); C.exec('drum.euclid', { pad: 1, hits: 5 }); assert.deepStrictEqual(show('s', 'n').filter(x => x[1] === 1).map(x => x[0]), [0, 4, 7, 10, 13]); assert.strictEqual(list().length, 6);
    C.exec('drum.hit', { pad: 2, s: 3, on: true, a: 1, f: 9 }); let h = list().find(n => n.n === 2); assert.deepStrictEqual([h.a, h.f], [1, 9]); C.exec('drum.hit', { pad: 2, s: 3, on: false }); assert(!list().some(n => n.n === 2)); C.exec('drum.hit', { pad: 2, s: 3, on: false }); assert.strictEqual(list().length, 5);
    C.exec('drum.accentStep', { s: 4, on: true }); C.exec('drum.accentStep', { s: 4, on: true }); assert.strictEqual(list().find(n => n.s === 4).a, 1);
  };
  T['note tools: a SUB made longer repeats or spreads its notes, and is mutated by its seed'] = async () => {
    const box = { s: 0, len: 4, lo: 60, hi: 72 }, at = () => show('s', 'n', 'l').sort((a, b) => a[0] - b[0]);
    const make = () => { on(pitched(), [{ s: 1, n: 60 }, { s: 3, n: 64 }, { s: 15, n: 40 }]); C.exec('sub.add', box); };
    make();
    assert.match(C.whyNot('sub.group', { k: 0, how: 'RANDOM' }), /notes or a group number/);
    C.exec('sub.resize', { k: 0, ...box, len: 8, how: 'tile' }); assert.deepStrictEqual(at(), [[1, 60, 1], [3, 64, 1], [5, 60, 1], [7, 64, 1], [15, 40, 1]]);
    C.exec('sub.dissolve', { k: 0 }); make(); C.exec('sub.resize', { k: 0, ...box, len: 8, how: 'stretch' }); assert.deepStrictEqual(at(), [[2, 60, 2], [6, 64, 2], [15, 40, 1]]);
    C.exec('sub.resize', { k: 0, ...box, how: 'stretch' }); assert.deepStrictEqual(at(), [[1, 60, 1], [3, 64, 1], [15, 40, 1]]);
    const was = at(); for (let seed = 1; seed < 9; seed++) C.exec('sub.mutate', { k: 0, seed }); assert.strictEqual(list().length, 3); assert(list().filter(n => n.s < 4).every(n => n.n >= 60 && n.n <= 72)); assert.notDeepStrictEqual(show('n', 'v'), was); assert(list().some(n => n.s === 15 && n.n === 40)); C.exec('sub.dissolve', { k: 0 });
  };
  T['note tools: the editor changes the song by commands alone'] = async () => {
    const src = fs.readFileSync(path.join(__dirname, '../../ui/daw-notes.js'), 'utf8'); assert(!/dispatch|\bedit\(|S88Ops/.test(src));
    for (const [, id] of src.matchAll(/(?:\brun0?|\bcan|\bit|\bb)\((?:'[^']*', )?'([a-z]+\.[A-Za-z]+)'/g)) assert(C.all().some(c => c.id === id), id);
  };
  return T;
};
