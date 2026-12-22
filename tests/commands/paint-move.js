// PAINT's MOVE (docs/STELLATE88.md 43.18): the settings set by their commands; DRAW THE MOVE into an empty slot is a new
// picture of a frame a step, each frame exactly what the DVE's DV.move makes on blank frames with the same brush and
// settings, and one undo step takes all of it; TO HERE is the move backwards (SPIN IN lands as a plain stamp); STILL
// draws every step into the one frame; frames past the picture's end are added as copies of its last; a move past 64
// frames or past the clip memory's room says why; the MOVE tool puts HERE with a press; the ready-made moves; the
// preview draws an outline a step; PLAY flips through the frames; the lints hold with the panel shown.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V } = H, C = window.S88C, A = window.S88App, PT = A.paint, vid = A.vid, DV = window.S88Dve, R = window.S88Raster, MV = PT.move;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const free = () => { let f = 7; while (f >= 0 && vid.clips(M.song)[f]) f--; if (f < 0) { C.exec('vid.clipDel', { slot: 7 }, { confirmed: true }); f = 7; } return f; };
  const open = slot => { H.page('vid'); C.exec('vid.view', { value: 8 }); C.exec('paint.slot', { value: slot }); C.exec('paint.panel', { key: 'MOVE' }); H.frames(2); };
  const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
  const frame = (slot, k) => PT.frameOf(M.song, slot, k);
  const blank = () => R.make(PT.W, PT.H);
  // a brush worth turning: 24 x 16, a pattern of colours, its handle in its middle, key 0 round its edge
  const brush = () => { const b = R.make(24, 16); Object.assign(b, { ox: 12, oy: 8, key: 0 }); for (let j = 1; j < 15; ++j) for (let i = 1; i < 23; ++i) b.px[j * 24 + i] = 2 + ((i >> 2) + (j >> 2)) % 12; return b; };
  // the settings, all through their commands
  const set = o => { for (const [id, v] of Object.entries(o)) assert.notStrictEqual(C.exec('paint.move.' + id, { value: v }), false, 'paint.move.' + id + ' ' + v); };

  T['paint: stencil keeps the foreground in front of a moving brush on new frames'] = () => {
    const before = V.clone(M.song), settings = V.clone(PT.ui());
    try {
      const slot = free(); open(slot);
      C.exec('paint.mode', { value: 0 }); C.exec('paint.brush', { value: 9 });
      C.exec('paint.fg', { value: 2 });
      C.exec('paint.stroke', { tool: 'SOLIDBOX', pts: [[60, 0], [60, 199]] });
      C.exec('paint.protect'); C.exec('paint.fg', { value: 7 });
      set({ x: 58, y: 80, dx: 4, dy: 0, dz: 0, turnX: 0, turnY: 0, turnZ: 0, steps: 3, still: 0, trails: 0, ramp: 0 });
      C.exec('paint.move.draw'); assert.strictEqual(PT.frames(M.song, slot), 3);
      for (let k = 0; k < 3; k++) {
        const px = frame(slot, k);
        assert.strictEqual(px[80 * PT.W + 60], 2);
        assert.strictEqual(px[80 * PT.W + 59], 7);
      }
      V.undo(); assert.strictEqual(PT.frames(M.song, slot), 1);
      assert.strictEqual(frame(slot, 0)[80 * PT.W + 59], 0);
    } finally { V.setSong(before); Object.assign(PT.ui(), settings); C.exec('paint.freeMask'); }
  };

  T['paint: MOVE: TO HERE is the move backwards and SPIN IN lands as a plain stamp; STILL draws every step into one frame; frames past the end are copies of the last'] = async () => {
    const slot = free(); open(slot);
    PT.setCustom(brush()); C.exec('paint.mode', { value: 1 });
    // SPIN IN: from far away to HERE; its last frame is the brush put down at HERE, facing the eye
    C.exec('paint.move.place', { pts: [[150, 90]] }); C.exec('paint.move.preset', { value: 0 });
    assert.strictEqual(MV.pre(), 0); const st = MV.get(); assert.deepStrictEqual([st.x, st.y, st.to, st.n], [150, 90, 1, 24], 'HERE kept, TO HERE');
    C.exec('paint.move.draw'); assert.strictEqual(PT.frames(M.song, slot), 24);
    const flat = blank(); R.stamp(flat, PT.custom, 150, 90, 'MATTE'); assert(same(frame(slot, 23), flat.px), 'it lands where a stamp puts it');
    const back = Object.assign(MV.moveOf(st), { ease: 1 }); // (EASE OUT, turned round with the move)
    for (const k of [0, 5, 17]) { const f = blank(); DV.stamp(f, PT.custom, DV.poseAt(back, 23 - k), { mode: 'MATTE', eye: st.eye }); assert(same(frame(slot, k), f.px), 'frame ' + (k + 1) + ' at the pose of step ' + (24 - k)); }
    assert(DV.poseAt(back, 23).z === 2048 && frame(slot, 0).some(p => p) && frame(slot, 0).filter(p => p).length < flat.px.filter(p => p).length / 20, 'far away and small at the start');
    V.undo(); assert(!PT.clip(M.song, slot));
    // a picture of two frames, the move of 4 steps from the second: three added, copies of the second as it was
    C.exec('paint.fg', { value: 5 }); C.exec('paint.tool', { key: 'DRAW' }); C.exec('paint.stroke', { pts: [[0, 0], [319, 199]] }); C.exec('paint.addFrame');
    C.exec('paint.stroke', { pts: [[0, 199], [319, 0]] });
    const f0 = frame(slot, 0).slice(), f1 = frame(slot, 1).slice();
    set({ way: 0, steps: 4, still: 0, trails: 0, dx: 100, turnZ: 90, dz: 0 });
    C.exec('paint.move.draw'); assert.strictEqual(PT.frames(M.song, slot), 5);
    const want = [1, 2, 3, 4].map(() => ({ w: PT.W, h: PT.H, px: f1.slice() })); DV.move(want, PT.custom, MV.moveOf(), { mode: 'MATTE', eye: MV.get().eye });
    assert(same(frame(slot, 0), f0), 'the frame before it as it was'); want.forEach((f, k) => assert(same(frame(slot, 1 + k), f.px), 'frame ' + (k + 2)));
    V.undo(); assert.strictEqual(PT.frames(M.song, slot), 2, 'one undo: the frames it added gone');
    // STILL: every step into this frame, none added
    C.exec('paint.frame', { value: 0 }); set({ still: 1, steps: 16 });
    assert.strictEqual(C.when('paint.move.trails', { value: 3 }), false, 'TRAILS is STILL\'s already'); assert(/STILL/.test(C.whyNot('paint.move.trails', { value: 3 })));
    C.exec('paint.move.draw'); assert.strictEqual(PT.frames(M.song, slot), 2);
    const one = [{ w: PT.W, h: PT.H, px: f0.slice() }]; DV.move(one, PT.custom, MV.moveOf(), { mode: 'MATTE', eye: MV.get().eye });
    assert(same(frame(slot, 0), one[0].px) && !same(f0, one[0].px), 'every step in frame 1'); assert(same(frame(slot, 1), f1), 'frame 2 as it was');
    V.undo(); V.undo(); V.undo(); V.undo(); assert(!PT.clip(M.song, slot), 'the picture undone');
    PT.setCustom(null); C.exec('paint.mode', { value: 0 }); C.exec('paint.move.still', { value: 0 });
  };

  return T;
};
