// Looking at a page writes nothing, and the staff's notes are the pattern's: found by the command graph's walk.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, Doc = window.S88Doc, T = {};
  T['automation: opening the lanes adds none; the button does, and undo takes it back'] = async () => {
    H.reset && await H.reset(); H.frames(1);
    const n = () => (M.song.automation || []).length, was = n();
    C.exec('auto.show', { on: 1 }); C.exec('go.arrange'); H.frames(3);
    assert.strictEqual(n(), was, 'shown: nothing written');
    C.exec('auto.add', { track: 1, param: 'cutoff' }); H.frames(1); assert.strictEqual(n(), was + 1);
    C.exec('auto.add', { track: 1, param: 'cutoff' }); assert.strictEqual(n(), was + 1, 'the same knob again: the lane it has');
    Doc.undo(); assert.strictEqual(n(), was, 'one undo');
    C.exec('auto.show', { on: 0 });
  };
  T['staff: a note picked and dragged up is higher, its length and place its own, in one undo'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 0 && x.patterns.some(p => p.notes.length)); assert(t >= 0);
    V.selectTrack(t); C.exec('go.notes'); const k = M.song.tracks[t].patterns.findIndex(p => p.notes.length);
    C.exec('pattern.launch', { i: k }); C.exec('notes.view', { v: 2 }); H.frames(3);
    const h = K.hits.find(q => /^staff\.n\./.test(q.id)); assert(h, 'a note on the staff');
    const i = +h.id.slice(8), pat = () => C.ctx().pat, one = { ...pat().notes[i] }, all = JSON.stringify(pat().notes);
    H.drag(h.x + h.w / 2, h.y + h.h / 2, h.x + h.w / 2, h.y + h.h / 2 - 24); H.frames(2);
    const now = pat().notes[U.roll.sel[0]]; assert(now && now.n > one.n && now.s === one.s && now.l === one.l, 'moved up: ' + JSON.stringify([one, now]));
    V.undo(); assert.strictEqual(JSON.stringify(pat().notes), all, 'one undo'); C.exec('notes.view', { v: 0 });
  };
  T['storyboard: a progression of one chord is filled out to four whole ones'] = async () => {
    await H.reset(); const O = window.S88Ops; const one = O.clone(M.song.progs[0]); one.chords.length = 1;
    Doc.dispatch([O.set(['progs'], [one])], { label: 'x' }); assert.deepStrictEqual(Doc.errors, []);
    await C.exec('play.storyKeep', {}); H.frames(1); const q = one.chords[0].q + one.chords[0].beats;
    assert.deepStrictEqual([Doc.errors, M.song.progs[0].chords.map(c => c.q + c.beats)], [[], [q, q, q, q]]);
  };
  return T;
};
