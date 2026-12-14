// The song's pages under HIG rule 13 (cubes and paths): ARRANGE's FORM (the song a path through its scenes, each a
// place read from what it plays), the DJ's BLEND (the mixer as a cube: crossfade, bass and highs from A to B) and
// CHORDS's sequence as a path of the song's PATHS library (WANDER, KEEP, a library path laid on the harmony cube).
// Each cube draws with the lints holding, and its point or path moves in one undo step.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, Doc = window.S88Doc, A = window.S88App;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const steps = () => Doc.history.length;

  T['arrange: FORM, the song a path through its scenes: it draws, lints clean; a section\'s place dragged onto another scene\'s plays it, one undo; a click adds a section, a double-click takes one out'] = async () => {
    const start = V.clone(M.song);
    try {
      U.cubeView = {}; U.cubeSel = {}; C.exec('section.select', { k: 0 }); H.page('arrange'); C.exec('arrange.view', { v: 2 }); H.frames(2);
      assert(H.hit('song.form.wire.wire') && H.hit('song.form.slices.xy'), 'FORM: the cube, WIRE and SLICES');
      assert(!H.hit('song.grid') && !H.hit('song.tx'), 'no track grid or transitions lane under FORM');
      lints('ARRANGE, FORM');
      const f = A.formOf(M.song);
      assert.strictEqual(f.places.length, M.song.sections.length, 'a place a section');
      assert(f.at.every(q => q.every(v => v >= 0 && v <= 127)), 'every scene a place in the cube');
      // the scene the busiest place is, and a section that plays another: drag its place onto that scene's
      const busy = f.at.reduce((b, q, i) => q[0] + q[1] > f.at[b][0] + f.at[b][1] ? i : b, 0), k = M.song.sections.findIndex(x => x.scene !== M.song.scenes[busy].id);
      assert(k >= 0, 'a section of another scene');
      C.exec('section.select', { k }); H.frames(2);
      const pad = H.hit('song.form.slices.xy'), pt = H.hit('song.form.slices.xy.p' + k);
      assert(pt, 'section ' + (k + 1) + ' a place on the X-Y face');
      const pr = (v, lo, span) => lo + 3 + v / 127 * (span - 7), tx = pr(f.at[busy][0], pad.x, pad.w), ty = pad.y + pad.h - 3 - 1 - f.at[busy][1] / 127 * (pad.h - 7);
      let n = steps(); H.drag(...H.center(pt), tx, ty); H.up(tx, ty);
      assert.notStrictEqual(M.song.sections[k].scene, start.sections[k].scene, 'the section plays another scene now');
      assert.strictEqual(steps(), n + 1, 'the drag: one undo step');
      V.undo(); assert.strictEqual(M.song.sections[k].scene, start.sections[k].scene, 'undone');
      // a click in the cube: a section after the chosen one, of the scene nearest; a double-click on a place: out
      H.frames(2); const len = M.song.sections.length; n = steps();
      H.click(pad.x + pad.w * 0.9, pad.y + pad.h * 0.1); assert.strictEqual(M.song.sections.length, len + 1, 'a click: a section more'); assert.strictEqual(steps(), n + 1, 'one undo step');
      H.frames(2); const p2 = H.hit('song.form.slices.xy.p' + (k + 1)); n = steps(); H.dbl(...H.center(p2));
      assert.strictEqual(M.song.sections.length, len, 'a double-click: the section out'); assert.strictEqual(steps(), n + 1, 'one undo step');
      // the strip speaks for both views; the other views of the page are as they were
      assert(!H.hit('song.form.wire.view') && !H.hit('song.form.slices.view'), 'one strip a page: no strip of the views\' own');
      C.exec('arrange.view', { v: 0 }); H.frames(1); assert(H.hit('song.grid') && !H.hit('song.form.wire.wire'), 'ARRANGE again: the grid');
    } finally { V.setSong(start); U.arrange.view = 0; H.frames(1); }
  };

  T['dj: THE BLEND, the mixer as a cube: it draws, lints clean; the point moves the crossfade, and hands the bass and the highs from A to B; MORE shows the bars'] = async () => {
    const dj = A.dj, keep = [0, 1].map(k => Object.assign({}, dj.deck(k).eq)), xf0 = dj.xf();
    try {
      U.cubeView = { 'dj.blend': { v: 'slices' } }; delete U.more['dj.mixer']; H.page('dj'); H.frames(2);
      assert(H.hit('dj.blend.xy') && !H.hit('dj.eq0low') && !H.hit('dj.xf'), 'the cube is the face; the bars are folded');
      lints('DJ, THE BLEND');
      C.exec('dj.xfade', { value: 0 }); [0, 1].forEach(k => ['low', 'hi'].forEach(b => C.exec('dj.eq', { deck: k, band: b, value: 0 }))); H.frames(2);
      const pad = H.hit('dj.blend.xy'), n = steps();
      // across to B, and up: B's bass alone
      H.drag(...H.center(pad), pad.x + pad.w - 4, pad.y + 4); H.up(pad.x + pad.w - 4, pad.y + 4);
      assert(dj.xf() > 90, 'the crossfade over to B: ' + dj.xf());
      assert(dj.deck(0).eq.low <= dj.EQ_MIN + 1 && dj.deck(1).eq.low === 0, 'B\'s bass alone: A ' + dj.deck(0).eq.low + ', B ' + dj.deck(1).eq.low);
      assert.strictEqual(steps(), n, 'the decks are not the song: no undo step');
      // the third axis: the highs, on the X-Z face, to A's
      const xz = H.hit('dj.blend.xz'); H.drag(...H.center(xz), xz.x + 4, xz.y + xz.h - 4); H.up(xz.x + 4, xz.y + xz.h - 4);
      assert(dj.deck(1).eq.hi <= dj.EQ_MIN + 1 && dj.deck(0).eq.hi === 0, 'A\'s highs alone: A ' + dj.deck(0).eq.hi + ', B ' + dj.deck(1).eq.hi);
      // MORE: each deck's EQ and fader and the crossfader, as bars
      H.clickId('more.dj.mixer'); H.frames(1);
      assert(H.hit('dj.eq0low') && H.hit('dj.eq1hi') && H.hit('dj.fader1') && H.hit('dj.xf') && H.hit('dj.blend.xy'), 'MORE: the bars under the cube');
      lints('DJ, THE BLEND with its bars');
    } finally { delete U.more['dj.mixer']; [0, 1].forEach(k => Object.keys(keep[k]).forEach(b => C.exec('dj.eq', { deck: k, band: b, value: keep[k][b] }))); C.exec('dj.xfade', { value: xf0 }); H.frames(1); }
  };

  T['chords: the sequence as a path: WANDER walks four chords from home, KEEP puts it in the library, a path of the library dropped on the harmony cube is the sequence; one undo each'] = async () => {
    const start = V.clone(M.song);
    try {
      delete M.song.paths; Doc.sync(); Doc.seal(); U.chords.p = 0; U.chords.sel = -1; C.exec('chords.view', { v: 0 }); H.page('chords'); H.frames(2);
      assert(H.hit('ch.cube.wander') && H.hit('ch.cube.keep') && H.hit('ch.paths.new'), 'the cube\'s strip: WANDER and KEEP; the PATHS panel');
      lints('CHORDS, the cube and the PATHS panel');
      const H3 = window.S88Chords, moves = ch => H3.pathOf(ch, M.song).map(e => e.at.join());
      let n = steps(); H.clickId('ch.cube.wander');
      const pr = () => M.song.progs[0], w1 = moves(pr().chords);
      assert.strictEqual(pr().chords.length, 4, 'WANDER: four chords'); assert.strictEqual(steps(), n + 1, 'one undo step');
      const path = H3.pathOf(pr().chords, M.song);
      for (let i = 1; i < path.length; ++i) assert(H3.MOVES.some(mv => H3.move(path[i - 1], mv).at.join() === path[i].at.join()), 'chord ' + (i + 1) + ' one move from the last');
      H.clickId('ch.cube.wander'); assert.notDeepStrictEqual(moves(pr().chords), w1, 'again: another walk');
      // KEEP: in the library, a chord a place
      n = steps(); H.clickId('ch.cube.keep'); H.frames(1);
      assert.strictEqual((M.song.paths || []).length, 1, 'KEEP: a path in the library'); assert.strictEqual(M.song.paths[0].places.length, 4, 'a place a chord'); assert.strictEqual(steps(), n + 1, 'one undo step');
      // another sequence, then the path dropped on the cube: the kept chords again
      const kept = moves(pr().chords); C.exec('prog.wander', { p: 0, seed: 77 }); H.frames(2);
      const chip = H.hit('ch.paths.p0'), cell = H.hit('ch.cube.c0'); assert(chip && cell, 'the chip and the cube');
      n = steps(); H.drag(...H.center(chip), ...H.center(cell));
      assert.deepStrictEqual(moves(pr().chords), kept, 'the path laid on the harmony cube: the kept sequence'); assert.strictEqual(steps(), n + 1, 'one undo step');
      lints('CHORDS, a path laid');
    } finally { V.setSong(start); U.chords.sel = -1; H.frames(1); }
  };

  return T;
};
