// CHORDS's VOICES view (ui/os/hires/pages/v-chords-voices.js): each chord a column on a piano roll. A note dragged to
// another tone of the chord is kept as its inversion or its voicing, one undo step a drag; the bass lane adds the root
// below and holds a pedal under the chords after, by gesture; RESET goes back to the voice leading; the lints hold.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, Doc = window.S88Doc, A = window.S88App, HC = window.S88Chords;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const steps = () => Doc.history.length;
  const chords = () => M.song.progs[0].chords;
  const open = () => {
    M.song.key = 0; M.song.scale = 'MAJOR';
    M.song.progs[0].chords = [{ deg: 'I', q: 'MAJ', inv: 0, beats: 4 }, { deg: 'IV', q: 'MAJ', inv: 0, beats: 4 }, { deg: 'V', q: 'MAJ', inv: 0, beats: 4 }, { deg: 'I', q: 'MAJ', inv: 0, beats: 4 }];
    Doc.sync(); Doc.seal(); U.chords.p = 0; U.chords.sel = -1; C.exec('chords.view', { v: 1 }); H.page('chords'); H.frames(2);
  };
  const L = () => V.chordVoices.last;
  const yOf = n => L().ry + L().rh - (n - L().lo + 0.5) * L().row;
  const xMid = i => (L().xs[i] + L().xs[i + 1]) / 2;
  const tones = i => HC.voiced(chords(), M.song)[i].tones;

  T['chords: VOICES draws a column a chord, lints clean; a note dragged to another tone is the inversion, Shift drags to any note and it is MINE, RESET is AUTO again; one undo each'] = async () => {
    const start = V.clone(M.song), old = { ...U.chords };
    try {
      open();
      assert(H.hit('ch.v.roll') && H.hit('ch.v.ped') && H.hit('ch.v.b0') && H.hit('ch.v.c3'), 'the roll, the bass lane and a column a chord');
      assert(H.texts.some(t => t.s === 'AUTO'), 'AUTO shown'); lints('CHORDS, VOICES');
      // an open voicing of C (C4 G4 E5); its root dragged up an octave, the notes are G C E: the second inversion
      C.exec('chord.voicing', { p: 0, i: 0, notes: [60, 67, 76] }); Doc.seal(); H.frames(2);
      assert.deepStrictEqual(tones(0), [60, 67, 76], 'the voicing as written'); assert(H.texts.some(t => t.s === 'MINE'), 'MINE shown');
      H.wait(450); let n = steps(); H.drag(xMid(0), yOf(60), xMid(0), yOf(72), 8); H.frames(1);
      assert.strictEqual(chords()[0].inv, 2, 'the root dragged to the top, G lowest: the second inversion: ' + JSON.stringify(chords()[0])); assert(!chords()[0].voicing, 'no voicing: it is an inversion');
      assert.strictEqual(steps(), n + 1, 'the drag is one undo step'); assert.strictEqual(U.chords.sel, 0, 'and its chord is chosen');
      // without Shift a note goes only to the chord's tones
      H.wait(450); const t2 = tones(0), hi = t2[t2.length - 1]; n = steps();
      H.drag(xMid(0), yOf(hi), xMid(0), yOf(hi + 1), 6); H.frames(1);
      assert.deepStrictEqual(tones(0), t2, 'a semitone up, no tone of the chord there: it stays'); assert.strictEqual(steps(), n, 'and nothing to undo');
      // Shift: any note, a voicing of its own
      H.wait(450); const t1 = tones(0), top = t1[t1.length - 1]; n = steps(); assert(!tones(0).includes(top + 2), 'room above');
      H.drag(xMid(0), yOf(top), xMid(0), yOf(top + 2), 6, { shiftKey: true }); H.frames(1);
      assert(Array.isArray(chords()[0].voicing), 'Shift: a voicing of its own: ' + JSON.stringify(chords()[0]));
      assert(tones(0).includes(top + 2), 'the note went where it was dragged: ' + tones(0));
      assert.strictEqual(steps(), n + 1, 'one undo step'); H.frames(1); assert(H.texts.some(t => t.s === 'MINE'), 'MINE shown');
      lints('CHORDS, VOICES with a voicing');
      n = steps(); H.clickId('ch.v.r0'); assert(!chords()[0].voicing, 'RESET: back to AUTO'); assert.strictEqual(steps(), n + 1, 'one undo step');
      V.undo(); assert(Array.isArray(chords()[0].voicing), 'undone, the voicing is back');
    } finally { Object.assign(U.chords, old); A.setSong(start); H.frames(1); }
  };
  T['chords: VOICES bass lane: a click adds the root below, a double-click holds a pedal, its end dragged holds it longer, a double-click takes it away; one undo each'] = async () => {
    const start = V.clone(M.song), old = { ...U.chords };
    try {
      open();
      let n = steps(); H.clickId('ch.v.b1'); assert.strictEqual(chords()[1].addBass, 1, 'a click: ADD BASS'); assert.strictEqual(steps(), n + 1, 'one undo step');
      H.frames(1); const v1 = HC.voiced(chords(), M.song)[1]; assert(v1.bass != null && v1.bass % 12 === 5 && v1.bass < v1.tones[0], 'F doubled below the chord');
      H.wait(450); H.clickId('ch.v.b1'); assert(!chords()[1].addBass, 'clicked again: off');
      const ped = H.hit('ch.v.ped'), py = ped.y + ped.h / 2;
      H.wait(450); n = steps(); H.dbl(xMid(0), py);
      assert.deepStrictEqual(chords()[0].pedal, { note: 'C', span: 1 }, 'a double-click: the bass held under the chord: ' + JSON.stringify(chords()[0].pedal)); assert.strictEqual(steps(), n + 1, 'one undo step');
      H.wait(450); n = steps(); H.drag(L().xs[1] - 2, py, xMid(2) + 4, py, 8);
      assert.strictEqual(chords()[0].pedal.span, 3, 'its end dragged over two chords: it holds under three: ' + JSON.stringify(chords()[0].pedal)); assert.strictEqual(steps(), n + 1, 'the drag is one undo step');
      const v = HC.voiced(chords(), M.song); assert(v[2].pedal != null && v[2].pedal % 12 === 0 && v[3].pedal == null, 'C under the V chord, not under the last');
      lints('CHORDS, VOICES with a pedal');
      H.wait(450); n = steps(); H.dbl(xMid(1), py); assert(!chords().some(ch => ch.pedal), 'a double-click on it: no pedal'); assert.strictEqual(steps(), n + 1, 'one undo step');
      V.undo(); assert.strictEqual(chords()[0].pedal.span, 3, 'undone');
    } finally { Object.assign(U.chords, old); A.setSong(start); H.frames(1); }
  };
  return T;
};
