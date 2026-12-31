'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, PT = A.paint, vid = A.drawings;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  // a picture pixel's place on the screen (the canvas's region and its scale)
  const px = (x, y) => { const f = PT.frameOf(M.song, PT.ui().slot, PT.ui().frame); return f ? f[y * PT.W + x] : -1; };
  const open = slot => { C.exec('paint.slot', { value: slot }); H.frames(2); };

  T['paint: frames: + FRAME copies this one after it, a stroke on frame 2 stores frame 2 alone, - FRAME; a clip from a file keeps its frames painted over; the chip gets it'] = async () => {
    let free = 7; while (free >= 0 && vid.clips(M.song)[free]) free--; if (free < 0) { window.S88Doc.dispatch(vid.clipOps(M.song,7,null)); free = 7; }
    open(free); C.exec('paint.fg', { value: 3 }); C.exec('paint.stroke', { pts: [[10, 10], [50, 10]] });
    assert.strictEqual(PT.frames(M.song, free), 1);
    C.exec('paint.addFrame'); assert.strictEqual(PT.frames(M.song, free), 2); assert.strictEqual(PT.ui().frame, 1, 'on the copy'); assert.strictEqual(px(30, 10), 3, 'a copy');
    const before = PT.clip(M.song, free).fd.slice();
    C.exec('paint.fg', { value: 9 }); C.exec('paint.stroke', { pts: [[10, 50], [50, 50]] });
    const after = PT.clip(M.song, free).fd; assert.strictEqual(after[0], before[0], 'frame 1 as it was'); assert.notStrictEqual(after[1], before[1], 'frame 2 changed');
    C.exec('paint.frame', { value: 0 }); assert.strictEqual(px(30, 50), 0); C.exec('paint.frame', { value: 1 }); assert.strictEqual(px(30, 50), 9);
    C.exec('paint.removeFrame'); assert.strictEqual(PT.frames(M.song, free), 1); assert.strictEqual(px(30, 50), 0);
    V.undo(); V.undo();
  };

  return T;
};
