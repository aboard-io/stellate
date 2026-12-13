// PAINT's brush you pick up, the colour picker and MAGNIFY (docs/STELLATE88.md 43.18; ui/os/app/paint-brush.js): a box
// dragged with BRUSH is picked up, pixel for pixel, and DRAW in MATTE puts the same pixels down elsewhere; no undo step
// unless CUT OUT, which fills the box with the background colour in one; each brush change, its size and its pixels;
// the handle's places, kept through a change; PICK takes the colour under the pointer; MAGNIFY by presses and by the
// panel, a stroke at 4X lands on the picture pixel under the pointer, the view moved and kept on the picture; the lints
// with the BRUSH panel shown and with each of these tools chosen.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V } = H, C = window.S88C, A = window.S88App, PT = A.paint, vid = A.vid, Doc = window.S88Doc;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  // a picture pixel's place on the screen: the middle of it, the canvas magnified and moved as it is now
  const at = (x, y) => { const h = H.hit('paint.canvas'); assert(h, 'the canvas'); const u = PT.ui(), sc = h.w / (PT.W / PT.zoomOf()); return [h.x + (x - u.zx + 0.5) * sc, h.y + (y - u.zy + 0.5) * sc]; };
  const px = (x, y) => { const f = PT.frameOf(M.song, PT.ui().slot, PT.ui().frame); return f ? f[y * PT.W + x] : -1; };
  const brushPx = (br, x, y) => br.px[y * br.w + x];
  // a slot of its own: an empty one (the last one emptied when none is), PAINT on it, magnified 1X
  const open = () => {
    let s = 7; while (s >= 0 && vid.clips(M.song)[s]) s--; if (s < 0) { C.exec('vid.clipDel', { slot: 7 }, { confirmed: true }); s = 7; }
    H.page('vid'); C.exec('vid.view', { value: 8 }); C.exec('paint.slot', { value: s }); C.exec('paint.panel', { key: 'TOOL' }); C.exec('paint.zoom', { value: 1 });
    C.exec('paint.fg', { value: 1 }); C.exec('paint.bg', { value: 0 }); C.exec('paint.mode', { value: 0 }); H.frames(2); return s;
  };
  // a picture to pick up from: in the box (20, 30) to (27, 35) colours 1 to 7 in a pattern with the key (0) among
  // them, so no flip or turn of it is itself; around (100, 100) a square of colour 9 to stamp on
  const PATTERN = (x, y) => (x * 3 + y * 5 + x * y) % 8;
  const picture = slot => {
    const f = new Uint8Array(PT.W * PT.H);
    for (let y = 30; y <= 35; ++y) for (let x = 20; x <= 27; ++x) f[y * PT.W + x] = PATTERN(x, y);
    for (let y = 80; y <= 120; ++y) for (let x = 80; x <= 120; ++x) f[y * PT.W + x] = 9;
    Doc.dispatch(PT.putOps(M.song, slot, 0, f), { label: 'TEST' }); H.frames(1);
  };
  // back as it was: the song (every step since h0 undone), the brush, the tool, the view
  const tidy = h0 => { while (Doc.history.length > h0) V.undo(); PT.setCustom(null); C.exec('paint.tool', { key: 'DRAW' }); C.exec('paint.mode', { value: 0 }); C.exec('paint.zoom', { value: 1 }); const o = PT.ui().opt; delete o.BRUSH; C.exec('paint.fg', { value: 1 }); C.exec('paint.bg', { value: 0 }); C.exec('paint.panel', { key: 'TOOL' }); H.frames(1); };

  T['paint-brush: animated cutout keeps its spacing across pointer samples, stencil and palette cycle'] = () => {
    const saved = V.clone(M.song), ui = V.clone(PT.ui()), original = PT.custom, sequence = PT.brushFrames;
    const opt = (key, value) => C.exec('paint.opt', { key, value });
    try {
      const slot = open();
      C.exec('paint.brush', { value: 0 }); C.exec('paint.tool', { key: 'DRAW' });
      for (const fg of [32, 33, 34]) {
        if (fg > 32) C.exec('paint.addFrame');
        C.exec('paint.stroke', { fg, pts: [[5, 5]] });
      }
      C.exec('paint.frame', { value: 0 }); C.exec('paint.tool', { key: 'BRUSH' });
      opt('frames', 3); opt('cut', 1);
      const h = Doc.history.length;
      C.exec('paint.grab', { pts: [[4, 4], [6, 6]] });
      assert.strictEqual(Doc.history.length, h + 1);
      const src = () => [0, 1, 2].map(k => PT.frameOf(M.song, slot, k)[5 * PT.W + 5]);
      assert.deepStrictEqual(src(), [0, 0, 0]); V.undo(); assert.deepStrictEqual(src(), [32, 33, 34]);
      assert.strictEqual(PT.brushFrames.length, 3);
      C.exec('paint.fg', { value: 1 }); C.exec('paint.brushOutline'); C.exec('paint.brushFlipX');
      assert(PT.brushFrames.every(br => br.w === 5 && br.px.includes(1)));
      opt('spacing', 10);
      const samples = pts => {
        const frame = PT.strokeOn(M.song, { tool: 'DRAW', pts });
        return [0, 1, 2, 3, 4].map(i => frame[PT.W * 40 + 20 + i * 10]);
      };
      const path = [[20, 40], [60, 40]];
      assert.deepStrictEqual(samples(path), [32, 33, 34, 32, 33]);
      opt('back', 1); assert.deepStrictEqual(samples(path), [34, 33, 32, 34, 33]);
      opt('back', 2); assert.deepStrictEqual(samples(path), [32, 33, 34, 33, 32]);
      assert.deepStrictEqual(samples([[20, 40], [23, 40], [39, 40], [40, 40], [60, 40]]), samples(path));
      C.exec('paint.stroke', { tool: 'SOLIDBOX', fg: 6, pts: [[40, 30], [40, 50]] });
      C.exec('paint.fg', { value: 6 }); C.exec('paint.protect');
      C.exec('paint.bg', { value: 32 }); C.exec('paint.fg', { value: 34 }); C.exec('paint.cycleAdd');
      const cycle = V.clone(PT.clip(M.song, slot).cycle);
      assert.strictEqual(cycle.length, 1);
      H.frames(2); H.down(...at(20, 40));
      for (const x of [23, 39, 40, 60]) { H.move(...at(x, 40)); H.frames(1); }
      const preview = V.paintShown().slice();
      H.up(...at(60, 40)); H.frames(1);
      assert.deepStrictEqual([20, 30, 40, 50, 60].map(x => px(x, 40)), [32, 33, 6, 33, 32]);
      assert(Buffer.from(preview).equals(Buffer.from(V.paintShown())), 'preview matches the committed pixels');
      assert.deepStrictEqual(PT.clip(M.song, slot).cycle, cycle);
      lints('animated brush');
    } finally { V.setSong(saved); PT.setCustom(original, sequence); H.U.paint = ui; }
  };

  T['paint-brush: BRUSH picks a dragged box up, pixel for pixel, with no undo step; DRAW in MATTE puts the same pixels down elsewhere, its key left out'] = async () => {
    const h0 = Doc.history.length, slot = open(); picture(slot);
    C.exec('paint.tool', { key: 'BRUSH' }); H.frames(1); lints('PAINT with BRUSH chosen');
    const h1 = Doc.history.length;
    { const [x0, y0] = at(20, 30), [x1, y1] = at(27, 35); H.drag(x0, y0, x1, y1, 5); }
    const br = PT.custom; assert(br, 'a brush picked up');
    assert.deepStrictEqual([br.w, br.h, br.key, br.ox, br.oy], [8, 6, 0, 4, 3], 'the box, its key the background colour, held by the middle');
    for (let y = 0; y < 6; ++y) for (let x = 0; x < 8; ++x) assert.strictEqual(brushPx(br, x, y), PATTERN(20 + x, 30 + y), 'the brush at ' + x + ',' + y);
    assert.strictEqual(Doc.history.length, h1, 'no undo step: the picture as it was');
    assert.deepStrictEqual([PT.ui().brush, PT.ui().tool, PT.modeName()], [-1, 'DRAW', 'MATTE'], 'drawn with at once: DRAW, in its own colours');
    // stamped by its middle at (100, 100): its colours, and the colour 9 under its key
    { const [x, y] = at(100, 100); H.click(x, y); }
    for (let y = 0; y < 6; ++y) for (let x = 0; x < 8; ++x) { const v = PATTERN(20 + x, 30 + y); assert.strictEqual(px(96 + x, 97 + y), v || 9, 'stamped at ' + (96 + x) + ',' + (97 + y)); }
    assert.strictEqual(px(95, 97), 9); assert.strictEqual(px(104, 97), 9); assert.strictEqual(Doc.history.length, h1 + 1, 'the stamp one undo step');
    // in COLOUR: its shape in the colour
    C.exec('paint.mode', { value: 0 }); C.exec('paint.fg', { value: 14 }); { const [x, y] = at(110, 110); H.click(x, y); }
    for (let y = 0; y < 6; ++y) for (let x = 0; x < 8; ++x) assert.strictEqual(px(106 + x, 107 + y), PATTERN(20 + x, 30 + y) ? 14 : 9, 'its shape in the colour at ' + x + ',' + y);
    // a box off the picture picks nothing up; one partly off is cut to the picture
    C.exec('paint.grab', { pts: [[400, 300], [500, 320]] }); assert.strictEqual(PT.custom, br, 'nothing off the picture');
    C.exec('paint.grab', { pts: [[-10, -10], [3, 2]] }); assert.deepStrictEqual([PT.custom.w, PT.custom.h], [4, 3], 'cut to the picture');
    // an empty slot has nothing to pick up
    tidy(h0); open(); assert(!C.when('paint.grab', { pts: [[0, 0], [5, 5]] }) && !C.when('paint.pick', { pts: [[0, 0]] }), 'an empty slot: nothing to pick up or pick');
  };

  T['paint-brush: CUT OUT fills the box with the background colour, one undo step; the brush stays picked up when it is undone'] = async () => {
    const h0 = Doc.history.length, slot = open(); picture(slot); C.exec('paint.bg', { value: 6 });
    C.exec('paint.tool', { key: 'BRUSH' }); C.exec('paint.opt', { key: 'cut', value: 1 }); H.frames(1); lints('PAINT with BRUSH and CUT OUT');
    const h1 = Doc.history.length;
    { const [x0, y0] = at(27, 35), [x1, y1] = at(20, 30); H.drag(x0, y0, x1, y1, 4); }
    const br = PT.custom; assert(br && br.w === 8 && br.h === 6 && br.key === 6, 'picked up, from either corner, its key the background colour');
    assert.strictEqual(brushPx(br, 1, 1), PATTERN(21, 31));
    for (let y = 30; y <= 35; ++y) for (let x = 20; x <= 27; ++x) assert.strictEqual(px(x, y), 6, 'the box cut out at ' + x + ',' + y);
    assert.strictEqual(px(19, 30), 0); assert.strictEqual(px(28, 35), 0); assert.strictEqual(Doc.history.length, h1 + 1, 'one undo step');
    V.undo(); assert.strictEqual(px(21, 31), PATTERN(21, 31), 'undone: the picture back'); assert.strictEqual(PT.custom, br, '... and the brush still picked up');
    tidy(h0);
  };

  T['paint-brush: the brush changes: flips, a quarter turn, double, halve, all in the colour, the outline, and the handle\'s places kept through them'] = async () => {
    const h0 = Doc.history.length, slot = open(); picture(slot);
    PT.setCustom(null); H.frames(1);
    const ids = ['paint.brushFlipX', 'paint.brushFlipY', 'paint.brushTurn', 'paint.brushDouble', 'paint.brushHalve', 'paint.brushColour', 'paint.brushOutline', 'paint.brushHandle'];
    for (const id of ids) assert(!C.when(id, {}), id + ': no brush picked up, so not yet');
    C.exec('paint.panel', { key: 'BRUSH' }); lints('the BRUSH panel with no brush');
    C.exec('paint.grab', { pts: [[20, 30], [27, 35]] }); const b0 = PT.custom, W0 = b0.w, H0 = b0.h, at0 = (x, y) => brushPx(b0, x, y);
    for (const id of ids) assert(C.when(id, {}), id + ': a brush picked up');
    const same = (br, w, h, f, what) => { assert.deepStrictEqual([br.w, br.h, br.key], [w, h, b0.key], what + ': its size'); for (let y = 0; y < h; ++y) for (let x = 0; x < w; ++x) assert.strictEqual(brushPx(br, x, y), f(x, y), what + ' at ' + x + ',' + y); };
    C.exec('paint.brushFlipX'); same(PT.custom, W0, H0, (x, y) => at0(W0 - 1 - x, y), 'flipped across'); assert.strictEqual(PT.ui().brush, -1, 'the brush drawn with');
    C.exec('paint.brushFlipX'); same(PT.custom, W0, H0, at0, 'flipped back');
    C.exec('paint.brushFlipY'); same(PT.custom, W0, H0, (x, y) => at0(x, H0 - 1 - y), 'flipped up and down'); C.exec('paint.brushFlipY');
    C.exec('paint.brushTurn'); same(PT.custom, H0, W0, (x, y) => at0(y, H0 - 1 - x), 'a quarter turn clockwise');
    assert.deepStrictEqual([PT.custom.ox, PT.custom.oy], [H0 >> 1, W0 >> 1], 'held by its middle');
    C.exec('paint.brushTurn'); same(PT.custom, W0, H0, (x, y) => at0(W0 - 1 - x, H0 - 1 - y), 'a half turn'); C.exec('paint.brushTurn'); C.exec('paint.brushTurn'); same(PT.custom, W0, H0, at0, 'a whole turn');
    C.exec('paint.brushDouble'); same(PT.custom, 2 * W0, 2 * H0, (x, y) => at0(x >> 1, y >> 1), 'doubled');
    C.exec('paint.brushHalve'); same(PT.custom, W0, H0, at0, 'halved again');
    C.exec('paint.brushHalve'); same(PT.custom, W0 / 2, H0 / 2, (x, y) => { for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = at0(2 * x + dx, 2 * y + dy); if (v !== b0.key) return v; } return b0.key; }, 'halved: each two by two its first pixel that is not the key');
    // all in the colour, then the outline, in the colour drawn in
    C.exec('paint.grab', { pts: [[20, 30], [27, 35]] }); C.exec('paint.fg', { value: 12 }); C.exec('paint.brushColour'); const bc = PT.custom; assert.strictEqual(bc.w, W0);
    for (let i = 0; i < bc.px.length; ++i) assert.strictEqual(bc.px[i], b0.px[i] === b0.key ? b0.key : 12, 'in the colour, the key kept');
    C.exec('paint.grab', { pts: [[20, 30], [27, 35]] }); C.exec('paint.fg', { value: 13 }); C.exec('paint.brushOutline');
    const bo = PT.custom, on = (x, y) => x >= 0 && y >= 0 && x < W0 && y < H0 && at0(x, y) !== b0.key;
    same(bo, W0 + 2, H0 + 2, (x, y) => on(x - 1, y - 1) ? at0(x - 1, y - 1) : on(x - 2, y - 1) || on(x, y - 1) || on(x - 1, y - 2) || on(x - 1, y) ? 13 : b0.key, 'outlined, a pixel bigger each side');
    assert.deepStrictEqual([bo.ox, bo.oy], [(W0 + 2) >> 1, (H0 + 2) >> 1], 'still held by its middle');
    // the handle: the middle, then each corner clockwise from the top left, and back; a change keeps the place
    C.exec('paint.grab', { pts: [[20, 30], [27, 35]] });
    const holds = []; for (let k = 0; k < 6; ++k) { holds.push([PT.custom.ox, PT.custom.oy, PT.hold()]); C.exec('paint.brushHandle'); }
    assert.deepStrictEqual(holds, [[4, 3, 0], [0, 0, 1], [7, 0, 2], [7, 5, 3], [0, 5, 4], [4, 3, 0]], 'the handle\'s places');
    C.exec('paint.brushTurn'); assert.deepStrictEqual([PT.custom.ox, PT.custom.oy, PT.hold()], [0, 0, 1], 'turned: still held by the top left');
    C.exec('paint.brushHandle'); C.exec('paint.brushDouble'); assert.deepStrictEqual([PT.custom.ox, PT.custom.oy], [11, 0], 'doubled: still held by the top right');
    // a stamp held by a corner: that corner under the pointer
    C.exec('paint.grab', { pts: [[20, 30], [27, 35]] }); C.exec('paint.brushHandle'); C.exec('paint.mode', { value: 2 });
    C.exec('paint.stroke', { pts: [[150, 150]], tool: 'DRAW' }); assert.strictEqual(px(150, 150), PATTERN(20, 30)); assert.strictEqual(px(157, 155), PATTERN(27, 35));
    // the limits: no bigger than the picture is wide, no smaller than a pixel; a colour that is the key would hide it
    C.exec('paint.grab', { pts: [[0, 0], [199, 199]] }); assert(!C.when('paint.brushDouble', {}) && C.when('paint.brushHalve', {}), 'a brush 200 wide doubled would be past 320');
    C.exec('paint.grab', { pts: [[5, 5], [5, 5]] }); assert(!C.when('paint.brushHalve', {}), 'a pixel cannot be halved');
    C.exec('paint.fg', { value: 0 }); assert(!C.when('paint.brushColour', {}) && !C.when('paint.brushOutline', {}), 'in the key colour the brush would vanish');
    C.exec('paint.fg', { value: 3 }); C.exec('paint.grab', { pts: [[20, 30], [27, 35]] }); H.frames(1); lints('the BRUSH panel with a brush');
    // a press on the panel's buttons
    H.clickId('paint.br.FlipX'); same(PT.custom, W0, H0, (x, y) => at0(W0 - 1 - x, y), 'FLIP X pressed');
    H.clickId('paint.br.Turn'); assert.deepStrictEqual([PT.custom.w, PT.custom.h], [H0, W0], 'TURN pressed');
    tidy(h0);
  };

  T['paint-brush: PICK takes the colour under the pointer; MAGNIFY by presses and the panel; at 4X a stroke lands on the picture pixel under it'] = async () => {
    const h0 = Doc.history.length, slot = open(); picture(slot);
    C.exec('paint.tool', { key: 'PICK' }); H.frames(1); lints('PAINT with PICK chosen');
    { const [x, y] = at(22, 31); H.click(x, y); } assert.strictEqual(PT.ui().fg, PATTERN(22, 31), 'the colour pressed on');
    { const [x, y] = at(100, 100); H.click(x, y); } assert.strictEqual(PT.ui().fg, 9);
    C.exec('paint.pick', { pts: [[500, 10]] }); assert.strictEqual(PT.ui().fg, 9, 'off the picture: nothing');
    // MAGNIFY: each press twice as much about the point pressed, at 4X back to the whole picture
    C.exec('paint.tool', { key: 'MAGNIFY' }); H.frames(1); lints('PAINT with MAGNIFY chosen');
    { const [x, y] = at(100, 60); H.click(x, y); } assert.deepStrictEqual([PT.ui().zoom, PT.ui().zx, PT.ui().zy], [2, 20, 10], '2X about (100, 60)');
    { const [x, y] = at(100, 60); H.click(x, y); } assert.deepStrictEqual([PT.ui().zoom, PT.ui().zx, PT.ui().zy], [4, 60, 35], '4X about it');
    lints('PAINT at 4X');
    // a stroke at 4X: one pixel, the one under the pointer
    C.exec('paint.tool', { key: 'DRAW' }); C.exec('paint.brush', { value: 0 }); C.exec('paint.mode', { value: 0 }); C.exec('paint.fg', { value: 12 });
    { const [x, y] = at(103, 41); H.click(x, y); }
    assert.deepStrictEqual([px(103, 41), px(102, 41), px(104, 41), px(103, 40), px(103, 42)], [12, 0, 0, 0, 0], 'the pixel under the pointer, and no other');
    { const [x0, y0] = at(70, 50), [x1, y1] = at(80, 50); H.drag(x0, y0, x1, y1, 5); } for (let x = 70; x <= 80; ++x) assert.strictEqual(px(x, 50), 12, 'a line at 4X, at ' + x);
    // the view moved, kept on the picture
    C.exec('paint.pan', { dx: 10, dy: -5 }); assert.deepStrictEqual([PT.ui().zx, PT.ui().zy], [70, 30]);
    C.exec('paint.pan', { dx: 1000, dy: 1000 }); assert.deepStrictEqual([PT.ui().zx, PT.ui().zy], [240, 150], 'kept on the picture');
    { const [x, y] = at(300, 180); H.click(x, y); } assert.strictEqual(px(300, 180), 12, 'a stroke where the view was moved to');
    C.exec('paint.pan', { dx: -1000, dy: 0 }); assert.strictEqual(PT.ui().zx, 0);
    // the panel: 1X, 2X, 4X about the middle of the view, the arrows a quarter of the view a press
    C.exec('paint.panel', { key: 'BRUSH' }); H.frames(1); lints('the BRUSH panel at 4X');
    H.clickId('paint.br.zoom.0'); assert.deepStrictEqual([PT.ui().zoom, PT.ui().zx, PT.ui().zy], [1, 0, 0], '1X: the whole picture');
    assert(!C.when('paint.pan', { dx: 10, dy: 0 }), 'nothing to move at 1X');
    H.clickId('paint.br.zoom.1'); assert.deepStrictEqual([PT.ui().zoom, PT.ui().zx, PT.ui().zy], [2, 80, 50], '2X about the middle');
    H.clickId('paint.br.pan.r'); H.clickId('paint.br.pan.d'); assert.deepStrictEqual([PT.ui().zx, PT.ui().zy], [120, 75], 'a quarter of the view right and down');
    H.clickId('paint.br.zoom.2'); assert.deepStrictEqual([PT.ui().zoom, PT.ui().zx, PT.ui().zy], [4, 160, 100], '4X about the middle of that');
    C.exec('paint.tool', { key: 'MAGNIFY' }); { const [x, y] = at(170, 110); H.click(x, y); } assert.deepStrictEqual([PT.ui().zoom, PT.ui().zx, PT.ui().zy], [1, 0, 0], 'a press at 4X: the whole picture');
    tidy(h0);
  };

  T['paint-brush: the brush under the pointer while DRAW is chosen; the lints with each tool, the panel, and the brush over the canvas'] = async () => {
    const h0 = Doc.history.length, slot = open(); picture(slot);
    C.exec('paint.panel', { key: 'BRUSH' }); C.exec('paint.grab', { pts: [[20, 30], [27, 35]] });
    for (const z of [1, 2, 4]) { C.exec('paint.zoom', { value: z }); const [x, y] = at(PT.ui().zx + 30, PT.ui().zy + 20); H.move(x, y); H.frames(1); lints('the brush over the canvas at ' + z + 'X'); }
    { const [x, y] = at(PT.ui().zx + 1, PT.ui().zy + 1); H.move(x, y); H.frames(1); lints('the brush at the canvas\'s corner'); }
    for (const t of ['BRUSH', 'PICK', 'MAGNIFY']) { C.exec('paint.tool', { key: t }); for (const p of ['TOOL', 'BRUSH']) { C.exec('paint.panel', { key: p }); H.frames(1); lints(t + ' with the ' + p + ' panel'); } }
    // every command here has a tip of 80 at most and is in HELP's chapter
    for (const id of ['paint.grab', 'paint.pick', 'paint.zoom', 'paint.magnify', 'paint.pan', 'paint.brushFlipX', 'paint.brushHandle']) assert(C.tipOf(id, { value: 2, dx: 1, dy: 0 }).length <= 80, id);
    H.move(-100, -100); tidy(h0);
  };
  return T;
};
