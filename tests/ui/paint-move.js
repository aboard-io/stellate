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

  T['paint: MOVE: the settings by their commands; DRAW THE MOVE of 8 steps with trails into an empty slot is 8 frames, each what DV.move makes; one undo takes it all'] = async () => {
    const slot = free(); open(slot);
    C.exec('paint.brush', { value: 9 }); C.exec('paint.mode', { value: 0 }); C.exec('paint.fg', { value: 32 });
    set({ x: 60, y: 100, dx: 200, dy: -20, dz: 400, turnX: 60, turnY: 360, turnZ: -180, steps: 8, ease: 3, cyclic: 0, trails: 2, still: 0, ramp: 16, eye: 256, way: 0 });
    const st = MV.get();
    assert.deepStrictEqual([st.x, st.y, st.dx, st.dy, st.dz, st.ax, st.ay, st.az, st.n, st.ease, st.cyc, st.trails, st.still, st.ramp, st.eye, st.to], [60, 100, 200, -20, 400, 60, 360, -180, 8, 3, 0, 2, 0, 16, 256, 0]);
    assert.strictEqual(MV.pre(), -1, 'no ready-made move lit once a setting is changed');
    assert.deepStrictEqual([C.describe('paint.move.steps').value, C.describe('paint.move.ease').text], [8, 'BOTH'], 'a surface reads them');
    // out of range: kept in it
    C.exec('paint.move.steps', { value: 900 }); assert.strictEqual(MV.get().n, 64); C.exec('paint.move.steps', { value: 8 });
    const undo0 = window.S88Doc.history.length;
    assert.strictEqual(C.exec('paint.move.draw'), true);
    const c = PT.clip(M.song, slot); assert(c && c.n === 8 && c.fd.length === 8, 'a new picture of 8 frames');
    assert.strictEqual(window.S88Doc.history.length, undo0 + 1, 'one undo step');
    const want = [0, 1, 2, 3, 4, 5, 6, 7].map(blank);
    assert.deepStrictEqual(DV.move(want, PT.builtin(9), { x: 60, y: 100, dx: 200, dy: -20, dz: 400, ax: 60, ay: 360, az: -180, n: 8, ease: 3, cyc: 0, trails: 2 }, { mode: 'COLOUR', fg: 32, eye: 256, ramp: [32, 47] }), [0, 1, 2, 3, 4, 5, 6, 7]);
    want.forEach((f, k) => assert(same(frame(slot, k), f.px), 'frame ' + (k + 1) + ' is what DV.move makes'));
    assert.deepStrictEqual([37, 38, 39, 36].map(k => want[7].px.includes(k)), [true, true, true, false], 'the last frame: steps 6 to 8, each a colour further down the run');
    lints('MOVE with its picture drawn');
    V.undo(); assert(!PT.clip(M.song, slot), 'one undo: the slot empty again');
    V.redo(); assert.strictEqual(PT.frames(M.song, slot), 8); V.undo();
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

  T['paint: MOVE: HOLD adds frames after the last step with the brush at rest at its last pose, alone; one undo takes them; STILL makes it a ghost'] = async () => {
    const slot = free(); open(slot);
    C.exec('paint.brush', { value: 5 }); C.exec('paint.mode', { value: 0 }); C.exec('paint.fg', { value: 32 });
    set({ x: 40, y: 100, dx: 200, dy: 0, dz: 0, turnX: 0, turnY: 0, turnZ: 90, steps: 4, ease: 0, cyclic: 0, trails: 64, still: 0, ramp: 4, eye: 256, way: 0, hold: 3 });
    assert.strictEqual(MV.get().hold, 3); assert.deepStrictEqual(MV.plan(M.song).need, 7, 'four steps and three held');
    const n0 = window.S88Doc.history.length; assert.strictEqual(C.exec('paint.move.draw'), true);
    assert.strictEqual(PT.frames(M.song, slot), 7); assert.strictEqual(window.S88Doc.history.length, n0 + 1, 'one undo step');
    const want = [0, 1, 2, 3].map(blank); DV.move(want, PT.builtin(5), MV.moveOf(), MV.optsOf());
    want.forEach((f, k) => assert(same(frame(slot, k), f.px), 'step ' + (k + 1) + ' as DV.move makes it, its trail with it'));
    const rest = blank(); DV.stamp(rest, PT.builtin(5), DV.poseAt(MV.moveOf(), 3), { mode: 'COLOUR', fg: 35, eye: 256 });
    for (const k of [4, 5, 6]) assert(same(frame(slot, k), rest.px), 'frame ' + (k + 1) + ': the last step alone, in its colour');
    assert(!same(frame(slot, 3), rest.px), 'the last step still has its trail');
    V.undo(); assert(!PT.clip(M.song, slot), 'one undo takes it all');
    // TO HERE: the held frames are the brush at HERE, a plain stamp
    set({ way: 1, ramp: 0 }); C.exec('paint.move.draw'); assert.strictEqual(PT.frames(M.song, slot), 7);
    const flat = blank(); R.stamp(flat, PT.builtin(5), 40, 100, 'COLOUR', 32); for (const k of [4, 5, 6]) assert(same(frame(slot, k), flat.px), 'TO HERE: frame ' + (k + 1) + ' at rest at HERE');
    V.undo();
    // past 64 frames with the hold: said why
    set({ steps: 62 }); assert(/64 frames at most.*frame 65/.test(C.whyNot('paint.move.draw', {})), C.whyNot('paint.move.draw', {}));
    // STILL: HOLD a ghost, saying why
    set({ steps: 4, still: 1 }); assert.strictEqual(C.when('paint.move.hold', { value: 2 }), false); assert(/STILL/.test(C.whyNot('paint.move.hold', { value: 2 })));
    H.frames(1); assert(H.hit('pm.hold') && H.hit('pm.hold').disabled, 'the bar a ghost');
    lints('MOVE with HOLD');
    set({ still: 0, hold: 0 }); C.exec('paint.move.preset', { value: 0 });
  };

  T['paint: MOVE: a move past 64 frames or past the clip memory\'s room says why; the MOVE tool puts HERE with a press; PLAY flips through the frames'] = async () => {
    const slot = free(); open(slot);
    C.exec('paint.brush', { value: 3 }); C.exec('paint.move.preset', { value: 1 }); set({ steps: 2 });
    C.exec('paint.move.draw'); assert.strictEqual(PT.frames(M.song, slot), 2); C.exec('paint.frame', { value: 1 });
    set({ steps: 64 }); assert.strictEqual(C.when('paint.move.draw', {}), false);
    assert(/64 frames at most.*frame 65/.test(C.whyNot('paint.move.draw', {})), C.whyNot('paint.move.draw', {}));
    assert.strictEqual(C.exec('paint.move.draw'), false); assert(/64 frames at most/.test(K.toast.text), 'said: ' + K.toast.text);
    H.frames(1); const h = H.hit('pm.draw'); assert(h && h.disabled, 'DRAW THE MOVE a ghost'); assert(/64 frames at most/.test(h.tip), 'its tip says why: ' + h.tip);
    // the clip memory: another slot fills it but for 5 frames
    const other = [0, 1, 2, 3, 4, 5, 6, 7].find(k => k !== slot && !vid.clips(M.song)[k]), room = Math.floor((vid.CLIP_RAM - vid.clipBytes(M.song)) / PT.FRAME_BYTES);
    assert(other != null && room > 12, 'room to fill: ' + room + ' frames');
    window.S88Doc.dispatch(vid.clipOps(M.song, other, { name: 'BIG', n: room - 5, pal: PT.defPal(), data: '', fd: Array(room - 5).fill(vid.frameTo(new Uint8Array(PT.FRAME_BYTES))) }), { label: 'TEST' });
    C.exec('paint.frame', { value: 0 }); set({ steps: 8 });
    assert.strictEqual(C.whyNot('paint.move.draw', {}), 'The clip memory has room for 5 more frames, and this move needs 6');
    set({ steps: 6 }); assert.strictEqual(C.when('paint.move.draw', {}), true, 'six frames from frame 1: four more, in the room there is');
    V.undo();
    // the MOVE tool: choosing it shows the panel; a press puts HERE, and stores nothing
    C.exec('paint.panel', { key: 'TOOL' }); C.exec('paint.tool', { key: 'MOVE' }); assert.strictEqual(PT.ui().panel, 'MOVE', 'the tool shows its panel');
    H.frames(1); const hc = H.hit('paint.canvas'), sc = hc.w / PT.W, n0 = window.S88Doc.history.length, before = frame(slot, 0).slice();
    H.click(hc.x + 100.5 * sc, hc.y + 50.5 * sc); assert.deepStrictEqual([MV.get().x, MV.get().y], [100, 50], 'HERE where it was pressed');
    assert.strictEqual(window.S88Doc.history.length, n0, 'no undo step'); assert(same(frame(slot, 0), before), 'the picture as it was');
    H.clickId('pm.place'); assert.strictEqual(PT.ui().tool, 'MOVE');
    // PLAY: the frames at the video's rate, round and round; it stops when the panel is closed
    C.exec('paint.frame', { value: 0 }); assert.strictEqual(C.exec('paint.move.play'), true); assert(MV.playing);
    const seen = new Set(); for (let i = 0; i < 12; ++i) { H.frames(1); seen.add(PT.ui().frame); }
    assert.deepStrictEqual([...seen].sort(), [0, 1], 'both frames shown');
    lints('MOVE playing');
    C.exec('paint.panel', { key: 'TOOL' }); H.frames(2); assert(!MV.playing, 'stopped with the panel closed');
    C.exec('paint.tool', { key: 'DRAW' }); V.undo(); assert(!PT.clip(M.song, slot));
  };

  T['paint: MOVE: each ready-made move sets the move and lights; the preview draws an outline a step while the panel is open; the lints hold'] = async () => {
    const slot = free(); open(slot); C.exec('paint.move.place', { pts: [[160, 100]] });
    const pv = V.paintOverlays.find(o => o.key === 'MOVE'); assert(pv, 'the preview is an overlay');
    lints('MOVE on an empty slot');
    PT.setCustom(brush()); C.exec('paint.mode', { value: 1 });
    MV.PRESETS.forEach((p, i) => {
      H.clickId('pm.pre.' + p.key); assert.strictEqual(MV.pre(), i, p.name + ' lit');
      assert(H.hit('pm.pre.' + p.key) && p.tip.length <= 80, p.name);
      assert(pv.on(), 'shown'); assert(pv.drawn > 0 && pv.drawn <= MV.get().n, p.name + ': ' + pv.drawn + ' outlines');
    });
    // an outline a step, all on the picture: a fly across the middle, flat
    C.exec('paint.move.preset', { value: 1 }); set({ x: 40, dx: 240, steps: 9, ease: 0 }); H.frames(1); assert.strictEqual(pv.drawn, 9);
    // MATTE: RAMP a ghost, saying why; STILL: TRAILS a ghost
    assert(H.hit('pm.ramp').disabled && /COLOUR/.test(H.hit('pm.ramp').tip), 'RAMP wants COLOUR');
    C.exec('paint.move.still', { value: 1 }); H.frames(1); assert(H.hit('pm.trails').disabled);
    lints('MOVE with a ready-made move, MATTE, STILL');
    C.exec('paint.move.still', { value: 0 }); PT.setCustom(null); C.exec('paint.mode', { value: 0 }); H.frames(1);
    assert(!H.hit('pm.ramp').disabled, 'RAMP in COLOUR');
    C.exec('paint.panel', { key: 'TOOL' }); H.frames(1); assert(!pv.on(), 'hidden with another panel');
    C.exec('paint.panel', { key: 'MOVE' }); C.exec('paint.move.preset', { value: 0 }); H.frames(1);
    // the commands: each well formed, in HELP's MOVE, its tip short
    const mine = C.all().filter(c => /^paint\.move\./.test(c.id));
    assert(mine.length >= 20, mine.length + ' commands');
    assert.deepStrictEqual(C.lint().filter(s => /^paint\.move\./.test(s)), [], 'the command lint');
    await A.help.load(); const area = A.help.ch.paint.areas.find(a => a.name === 'FLY');
    assert.deepStrictEqual(mine.map(c => c.id).filter(id => !area.cmds.includes(id)), [], 'every one in HELP\'s FLY');
  };
  return T;
};
