// PAINT's photos (docs/STELLATE88.md 43.18): a photo held is shown over the canvas as the picture will have it, made
// again at each change of the PHOTO panel's settings; a drag moves the part shown; KEEP stores it as the frame and its
// palette as the picture's, one undo step, counted in the clip memory as any picture; IMPORT A PHOTO picks a file
// through the machine's own layer; THIS FRAME takes up what is painted; a picture of more frames keeps the others'
// look when its palette changes; a photo kept plays on a channel of the VSE-88; the lints hold; HELP has every command.
// The photos are made here (ramps, a disc, a hashed grain).
'use strict';
module.exports = (H, assert) => {
  const { M, K, V } = H, C = window.S88C, A = window.S88App, PT = A.paint, PP = PT.photo, PH = PP.maths, vid = A.vid, Doc = window.S88Doc;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const free = () => { let f = 7; while (f >= 0 && vid.clips(M.song)[f]) f--; if (f < 0) { C.exec('vid.clipDel', { slot: 7 }, { confirmed: true }); f = 7; } return f; };
  // (whatever a test before left held or set is put away first)
  // (room under the history's cap first: these tests count their undo steps)
  const open = slot => { PP.hold('', null); for (const [key, value] of Object.entries(PH.DEF)) C.exec('paint.photo.set', { key, value }); H.page('vid'); C.exec('vid.view', { value: 8 }); C.exec('paint.slot', { value: slot }); C.exec('paint.frame', { value: 0 }); C.exec('paint.panel', { key: 'PHOTO' }); H.frames(2); };
  const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
  const noise = (x, y) => { let h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; h = Math.imul(h, 1274126177); return (h ^ (h >>> 16)) & 255; };
  const photo = (w, h) => { const data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) { const g = noise(x, y) % 20, sun = (x - w * 0.7) ** 2 + (y - h * 0.3) ** 2 < (h * 0.15) ** 2;
    data.set(sun ? [250, 220 - g, 90, 255] : y > h * 0.7 ? [30 + g, 110 + g, 40, 255] : [40 + Math.floor(y * 100 / h), 80 + g + Math.floor(y * 100 / h), 200 - Math.floor(y * 60 / h), 255], (y * w + x) * 4); } return { w, h, data }; };
  const set = o => { for (const [key, value] of Object.entries(o)) assert.notStrictEqual(C.exec('paint.photo.set', { key, value }), false, 'paint.photo.set ' + key + ' ' + value); };
  const DEF = Object.assign({}, PH.DEF);
  const away = () => { PP.hold('', null); set(DEF); };

  T['paint-photo: a photo kept plays on a channel of the VSE-88 as any picture does, pixel for pixel in its palette\'s colours'] = async () => {
    const slot = free(); const h0 = Doc.history.length;
    open(slot);
    PP.hold('hills.png', photo(800, 500)); set({ dither: 3, colours: 64 }); const m = PP.made(M.song);
    assert.strictEqual(C.exec('paint.photo.keep'), true);
    for (const k of [0, 2, 3]) C.exec('vid.fader', { ch: k, value: 0 });
    C.exec('vid.aa', { value: 0 }); // (ANTIALIAS OFF: the picture pixel for pixel, its edges not smoothed)
    C.exec('vid.gen', { ch: 1, value: vid.GENS.indexOf('CLIP') }); C.exec('vid.clip', { ch: 1, value: slot }); C.exec('vid.blend', { ch: 1, value: 0 }); C.exec('vid.fader', { ch: 1, value: 255 });
    vid.step(1); vid.step(1); const out = vid.rgba();
    assert.strictEqual(out.length, PT.W * PT.H * 4, 'the chip\'s picture, 320 x 200');
    // (the chip's picture has five bits a gun: a palette's gun g shows within 4 of 17 g; and one colour in is one colour out)
    let off = 0; const shown = new Map();
    for (let i = 0; i < PT.W * PT.H; ++i) { const q = m.pal[m.px[i]], o = (out[i * 4] << 16) | (out[i * 4 + 1] << 8) | out[i * 4 + 2]; if (!shown.has(q)) shown.set(q, o);
      if (shown.get(q) !== o || Math.abs(out[i * 4] - ((q >> 8) & 15) * 17) > 4 || Math.abs(out[i * 4 + 1] - ((q >> 4) & 15) * 17) > 4 || Math.abs(out[i * 4 + 2] - (q & 15) * 17) > 4) off++; }
    assert.strictEqual(off, 0, 'the chip shows the photo: ' + off + ' pixels differ');
    assert(shown.size > 20 && new Set(shown.values()).size === shown.size, 'its ' + shown.size + ' colours, each its own on the screen');
    assert.strictEqual(vid.clipBytes(M.song), PT.FRAME_BYTES * vid.clips(M.song).filter(Boolean).reduce((n, c) => n + c.n, 0), 'the memory the chip is charged: 64,000 bytes a frame');
    away(); while (Doc.history.length > h0) V.undo();
  };

  return T;
};
