// Looking at a page writes nothing, and the staff's notes are the pattern's: found by the command graph's walk.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, Doc = window.S88Doc, T = {};
  T['automation: opening the lanes adds none; the button does, and undo takes it back'] = async () => {
    H.reset && await H.reset(); H.frames(1);
    const n = () => (M.song.automation || []).length, was = n();
    C.exec('auto.show', { on: true }); C.exec('go.arrange'); H.frames(3);
    assert.strictEqual(n(), was, 'shown: nothing written');
    C.exec('auto.add', { track: 1, param: 'cutoff' }); H.frames(1); assert.strictEqual(n(), was + 1);
    C.exec('auto.add', { track: 1, param: 'cutoff' }); assert.strictEqual(n(), was + 1, 'the same knob again: the lane it has');
    Doc.undo(); assert.strictEqual(n(), was, 'one undo');
    C.exec('auto.show', { on: false });
  };
  T['storyboard: a progression of one chord is filled out to four whole ones'] = async () => {
    await H.reset(); const O = window.S88Ops; const one = O.clone(M.song.progs[0]); one.chords.length = 1;
    Doc.dispatch([O.set(['progs'], [one])], { label: 'x' }); assert.deepStrictEqual(Doc.errors, []);
    await C.exec('play.storyKeep', {}); H.frames(1); const q = one.chords[0].q + one.chords[0].beats;
    assert.deepStrictEqual([Doc.errors, M.song.progs[0].chords.map(c => c.q + c.beats)], [[], [q, q, q, q]]);
  };
  return T;
};
