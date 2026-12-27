// One pitch is played once at a time: a rule of the document (E.oneAtATime, ui/os/doc/edits.js), whichever command writes the notes.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, Doc = window.S88Doc, O = window.S88Ops, E = window.S88Edits, T = {};
  const pitched = () => M.song.tracks.findIndex(t => t.mode === 0), drums = () => M.song.tracks.findIndex(t => t.mode === 3);
  const at = (t, notes, len = 16) => {
    A.U.track = t; A.U.roll.editCell = { k: 0, t, p: 0, existing: true }; A.U.page = 'notes';
    C.exec('pattern.length', { value: len }); C.exec('notes.put', { notes }); A.U.roll.sel = [];
  };
  const show = () => C.ctx().pat.notes.map(n => [n.s, n.l, n.n]).sort((a, b) => a[2] - b[2] || a[0] - b[0]);
  const clear = () => {
    const by = {};
    for (const n of C.ctx().pat.notes) (by[n.n] ||= []).push(n);
    for (const row of Object.values(by)) { row.sort((a, b) => E.noteStart(a) - E.noteStart(b)); row.slice(1).forEach((n, i) => assert(E.noteStart(row[i]) + row[i].l <= E.noteStart(n) + 0.011, JSON.stringify(row))); }
  };
  const pick = (...idxs) => C.exec('sel.set', { idxs });

  T['note overlap: written, moved, made longer, pasted and copied, the later note cuts the earlier, or takes its place'] = async () => {
    const t = pitched();
    at(t, [{ s: 0, n: 60, l: 8 }]); C.exec('note.add', { notes: [{ s: 4, n: 60, l: 2 }] }); assert.deepStrictEqual(show(), [[0, 4, 60], [4, 2, 60]]);
    Doc.undo(); assert.deepStrictEqual(show(), [[0, 8, 60]], 'one step of undo'); Doc.redo(); assert.deepStrictEqual(show(), [[0, 4, 60], [4, 2, 60]]);
    at(t, [{ s: 0, n: 60, l: 4 }]); C.exec('note.add', { notes: [{ s: 0, n: 60, l: 2, v: 50 }] }); assert.deepStrictEqual(show(), [[0, 2, 60]]);
    at(t, [{ s: 0, n: 60, l: 4 }, { s: 8, n: 60, l: 4 }]); pick(1); C.exec('sel.move', { ds: -6, dn: 0 }); assert.deepStrictEqual(show(), [[0, 2, 60], [2, 4, 60]]);
    at(t, [{ s: 0, n: 60, l: 4 }, { s: 8, n: 60, l: 4 }]); pick(0); C.exec('sel.length', { dl: 9 }); assert.deepStrictEqual(show(), [[0, 8, 60], [8, 4, 60]]);
    at(t, [{ s: 0, n: 60, l: 4 }, { s: 8, n: 60, l: 4 }]); pick(0); C.exec('sel.stretch', { dl: 6.5 }); assert.deepStrictEqual(show(), [[0, 8, 60], [8, 4, 60]]);
    at(t, [{ s: 0, n: 60, l: 8 }, { s: 8, n: 64, l: 4 }]); pick(1); C.exec('sel.copyTo', { ds: -4, dn: -4, exact: true }); assert.deepStrictEqual(show(), [[0, 4, 60], [4, 4, 60], [8, 4, 64]]);
    at(t, [{ s: 0, n: 60, l: 12 }]); pick(0); C.exec('sel.copy'); C.exec('note.add', { notes: [{ s: 14, n: 60 }] }); pick(0); C.exec('sel.paste'); clear();
    at(t, [{ s: 0, n: 60, l: 4 }, { s: 0, n: 67, l: 4 }]); C.exec('notes.set', { to: [[1, { n: 60 }]] }); assert.strictEqual(show().length, 1);
    at(t, []); C.exec('note.chord', { s: 0, n: 60 + (M.song.key || 0), l: 8 }); C.exec('note.chord', { s: 4, n: 60 + (M.song.key || 0), l: 8 }); assert.strictEqual(show().length, 6); clear();
    at(t, [{ s: 0, n: 60, l: 2 }, { s: 2, n: 60, l: 2 }]); C.exec('sel.all'); C.exec('sel.time', { by: 0.5, from: 0 }); clear();
    at(t, [{ s: 0, n: 60, l: 2 }]); C.exec('notes.put', { notes: [{ s: 0, n: 60, l: 9 }, { s: 3, n: 60, l: 9 }, { s: 3, n: 60, l: 2 }] }); assert.deepStrictEqual(show(), [[0, 3, 60], [3, 9, 60]]);
    at(t, [{ s: 0, n: 60, l: 2 }]); C.exec('pattern.put', { pattern: { ...O.clone(C.ctx().pat), notes: [{ s: 0, n: 60, l: 9 }, { s: 3, n: 60, l: 9 }] } }); clear();
  };
  T['note overlap: what is chosen stays chosen, by its new number'] = async () => {
    at(pitched(), [{ s: 4, n: 60, l: 2 }, { s: 0, n: 64, l: 2 }, { s: 8, n: 60, l: 2 }]);
    pick(2); C.exec('sel.move', { ds: -4, dn: 0 });
    assert.deepStrictEqual(show(), [[4, 2, 60], [0, 2, 64]]); assert.deepStrictEqual(A.U.roll.sel, [1]);
    at(pitched(), [{ s: 4, n: 60, l: 2 }, { s: 0, n: 64, l: 2 }]); C.exec('note.add', { notes: [{ s: 4, n: 60, l: 1 }] });
    pick(1); assert.strictEqual(C.ctx().pat.notes[1].l, 1);
    at(pitched(), [{ s: 4, n: 60, l: 2 }, { s: 0, n: 64, l: 2 }]); pick(1); C.exec('sel.copyTo', { ds: 4, dn: -4, exact: true });
    assert.deepStrictEqual(A.U.roll.sel.map(i => C.ctx().pat.notes[i].n), [60], 'the copy is chosen, after the one it replaced went');
    Doc.undo(); assert.deepStrictEqual(A.U.roll.sel, [1]);
  };
  T['note overlap: an old song keeps its notes until they are changed, and loudness changes no length'] = async () => {
    const t = pitched(); at(t, [{ s: 0, n: 60, l: 2 }]);
    const song = O.clone(M.song), over = [{ s: 0, n: 60, l: 8 }, { s: 4, n: 60, l: 8 }, { s: 0, n: 67, l: 2 }].map(n => M.note(n));
    song.tracks[t].patterns[0].notes = over; Doc.load(song); A.U.roll.editCell = { k: 0, t, p: 0, existing: true }; A.U.track = t;
    assert.deepStrictEqual(show(), [[0, 8, 60], [4, 8, 60], [0, 2, 67]]);
    C.exec('notes.set', { to: [[0, { v: 30 }]] }); C.exec('note.add', { notes: [{ s: 9, n: 67 }] }); assert.deepStrictEqual(show().slice(0, 2), [[0, 8, 60], [4, 8, 60]]);
    C.exec('pattern.duplicate'); assert.strictEqual(M.song.tracks[t].patterns.filter(p => p.notes.filter(n => n.n === 60 && n.l === 8).length === 2).length, 2, 'a copy sounds as it did');
    const c = C.ctx(); C.exec('notes.set', { to: [[1, { s: 5 }]] }); assert.deepStrictEqual(M.song.tracks[c.t].patterns[c.p].notes.slice(0, 2).map(n => [n.s, n.l]), [[0, 5], [5, 8]]);
  };
  T['note overlap: two hits of a drum are one, unless each has its own chance or pass'] = async () => {
    const t = drums(), hits = () => C.ctx().pat.notes.map(n => [n.s, n.n, n.p, n.c]);
    at(t, [{ s: 4, n: 0 }]); C.exec('note.add', { notes: [{ s: 4, n: 0, v: 60 }] }); assert.deepStrictEqual(hits(), [[4, 0, 100, 0]]);
    C.exec('note.add', { notes: [{ s: 4, n: 0, c: 2 }] }); C.exec('note.add', { notes: [{ s: 4, n: 0, p: 30 }] }); assert.strictEqual(hits().length, 3, 'all three are meant');
    at(t, [{ s: 4, n: 0, l: 8 }]); C.exec('note.add', { notes: [{ s: 6, n: 0 }] }); assert.deepStrictEqual(C.ctx().pat.notes.map(n => n.l), [8, 1], 'a hit has no length to cut');
    at(t, [{ s: 4, n: 0 }, { s: 6, n: 1 }]); pick(1); C.exec('sel.move', { ds: -2, dn: -1 }); assert.strictEqual(hits().length, 1);
  };
  T['note overlap: a tie in a line of one voice holds on, and what the engine records follows the rule in the same step'] = async () => {
    const m = M.song.tracks.findIndex(t => t.mode === 1 || t.mode === 2);
    if (m >= 0) { at(m, [{ s: 0, n: 40 }, { s: 1, n: 40 }]); C.exec('step.tie', { s: 0 }); assert.strictEqual(C.ctx().pat.notes[0].l, 2); }
    const t = pitched(); at(t, [{ s: 0, n: 60, l: 8 }]);
    const notes = ['tracks', t, 'patterns', 0, 'notes'], was = Doc.history.length;
    Doc.fromEngine([O.splice(notes, 1, 0, [M.note({ s: 4, n: 60, l: 2 })])], 'RECORDED');
    assert.deepStrictEqual(show(), [[0, 4, 60], [4, 2, 60]]); assert.strictEqual(Doc.history.length, was + 1);
    Doc.undo(); assert.deepStrictEqual(show(), [[0, 8, 60]]); Doc.redo(); assert.deepStrictEqual(show(), [[0, 4, 60], [4, 2, 60]]);
  };
  return T;
};
