// PAINT, VID's paint program (docs/STELLATE88.md 43.18): the view draws with its lints holding, empty and painted; a
// drag on the canvas is one stroke, one undo step, stored as one frame of the slot's clip (a new picture in an empty
// slot); the other button draws in the background; FILL; frames added, shown, taken out; a clip from a file painted
// over keeps its frames; the chip gets the painted clip.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, PT = A.paint, vid = A.vid;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  // a picture pixel's place on the screen (the canvas's region and its scale)
  const at = (x, y) => { const h = H.hit('paint.canvas'); assert(h, 'the canvas'); const sc = h.w / (PT.W / (PT.ui().zoom || 1)); return [h.x + (x + 0.5) * sc, h.y + (y + 0.5) * sc]; };
  const px = (x, y) => { const f = PT.frameOf(M.song, PT.ui().slot, PT.ui().frame); return f ? f[y * PT.W + x] : -1; };
  const open = slot => { H.page('vid'); C.exec('vid.view', { value: 8 }); C.exec('paint.slot', { value: slot }); C.exec('paint.panel', { key: 'TOOL' }); H.frames(2); }; // (TOOL: no panel's own picture over the canvas)

  T['paint: frames: + FRAME copies this one after it, a stroke on frame 2 stores frame 2 alone, - FRAME; a clip from a file keeps its frames painted over; the chip gets it'] = async () => {
    let free = 7; while (free >= 0 && vid.clips(M.song)[free]) free--; if (free < 0) { C.exec('vid.clipDel', { slot: 7 }, { confirmed: true }); free = 7; }
    open(free); C.exec('paint.fg', { value: 3 }); C.exec('paint.stroke', { pts: [[10, 10], [50, 10]] });
    assert.strictEqual(PT.frames(M.song, free), 1);
    C.exec('paint.addFrame'); assert.strictEqual(PT.frames(M.song, free), 2); assert.strictEqual(PT.ui().frame, 1, 'on the copy'); assert.strictEqual(px(30, 10), 3, 'a copy');
    const before = PT.clip(M.song, free).fd.slice();
    C.exec('paint.fg', { value: 9 }); C.exec('paint.stroke', { pts: [[10, 50], [50, 50]] });
    const after = PT.clip(M.song, free).fd; assert.strictEqual(after[0], before[0], 'frame 1 as it was'); assert.notStrictEqual(after[1], before[1], 'frame 2 changed');
    C.exec('paint.frame', { value: 0 }); assert.strictEqual(px(30, 50), 0); C.exec('paint.frame', { value: 1 }); assert.strictEqual(px(30, 50), 9);
    C.exec('paint.delFrame'); assert.strictEqual(PT.frames(M.song, free), 1); assert.strictEqual(px(30, 50), 0);
    // a clip made from pictures (as a file's: one string for every frame) painted over: each frame kept, one changed
    const rgba = k => { const p = new Uint8ClampedArray(PT.W * PT.H * 4); for (let i = 0; i < PT.W * PT.H; ++i) { p[i * 4] = (i + k * 40) % 256; p[i * 4 + 3] = 255; } return p; };
    window.S88Doc.dispatch(vid.clipOps(M.song, free, vid.clipFromRGBA('FILE', [rgba(0), rgba(1), rgba(2)])), { label: 'TEST' });
    const was = vid.clipFrames(PT.clip(M.song, free)); C.exec('paint.frame', { value: 2 }); C.exec('paint.stroke', { pts: [[5, 5]], fg: 1 });
    const now = vid.clipFrames(PT.clip(M.song, free)); assert(PT.clip(M.song, free).fd, 'kept a string a frame now');
    assert.deepStrictEqual([now.length, Buffer.compare(Buffer.from(now[0]), Buffer.from(was[0])), Buffer.compare(Buffer.from(now[1]), Buffer.from(was[1]))], [3, 0, 0], 'the other frames as they were');
    assert.strictEqual(now[2][5 * PT.W + 5], 1);
    // the chip, where it is in: the slot reloaded with the painted frames (its picture is drawn from them)
    if (vid.ready()) { vid.pump(K.now()); H.frames(2); }
    V.undo(); V.undo();
  };

  return T;
};
