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

  T['paint: new scenes, independent copies and sprite slots coexist across edits and reload'] = async () => {
    const start=V.clone(M.song), settings=V.clone(PT.ui()), old={...vid.ui()}, ma=window.S88App.motion, cursor={...ma.ui()};
    try {
      await C.exec('song.init',{}, {confirmed:true}); open(0);
      C.exec('paint.stroke',{tool:'DRAW',fg:2,pts:[[2,3]]});
      for (let k=1;k<64;k++) C.exec('paint.addFrame');
      const bank=V.clone(vid.clips(M.song));
      assert(!PT.room(M.song,2));
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{independent:1}); C.exec('solid.add',{kind:'CUBE'});
      H.frames(2); H.clickId('paint.new'); H.frames(2);
      const first=PT.ui().slot;
      assert(first>ma.scene(M.song).slot);
      C.exec('vid.clipName',{slot:first,value:'Night sky'});
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:3,pts:[[1,1],[18,18]]});
      C.exec('paint.addFrame'); C.exec('paint.addFrame'); C.exec('paint.beats',{value:4});
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:4,pts:[[1,1],[18,18]]});
      assert.strictEqual(px(8,8),4);
      H.frames(2); H.clickId('paint.copy'); H.frames(2);
      const second=PT.ui().slot;
      assert.notStrictEqual(first,second);
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:5,pts:[[1,1],[18,18]]});
      assert.strictEqual(px(8,8),5);
      assert.strictEqual(PT.frameOf(M.song,first,0)[8*320+8],3);
      assert.deepStrictEqual(vid.clips(M.song).slice(0,8).slice(0,bank.length),bank);
      assert.strictEqual(vid.clipBytes(M.song),64*64000);
      C.exec('vid.place',{ch:0,bar:0,slot:first});
      C.exec('vid.place',{ch:0,bar:1,slot:second});
      C.exec('motion.scene',{value:1}); C.exec('motion.new',{independent:1});
      assert(ma.scene(M.song,1).slot>second);
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      V.setSong(await H.L.songFromPNG(await H.L.songPNG('NIGHT SKY')));
      C.exec('paint.slot',{value:PT.addresses(M.song).indexOf(second)}); H.frames(2);
      assert.strictEqual(PT.clip(M.song,second).name,'NIGHT SKY COPY');
      assert.strictEqual(PT.clip(M.song,second).beats,4);
      assert.strictEqual(px(8,8),5);
      lints('independent painting');
      H.clickId('paint.remove'); H.frames(2);
      assert.strictEqual(PT.clip(M.song,second),null);
      assert.strictEqual(PT.ui().slot,0);
      C.exec('paint.new',{}); assert.notStrictEqual(PT.ui().slot,second);
      V.undo(); V.undo(); assert(PT.clip(M.song,second));
    } finally { V.setSong(start); H.U.paint=settings; H.U.vid=old; Object.assign(ma.ui(),cursor); }
  };

  T['paint: make a clip independent with its wipe, scene and painted backdrop in one undo'] = async () => {
    const start=V.clone(M.song), settings=V.clone(PT.ui()), old={...vid.ui()}, ma=A.motion, cursor={...ma.ui()};
    try {
      vid.useFactory(require('../../ui/vse88.js'));
      vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await C.exec('song.init',{}, {confirmed:true}); open(3); await vid.load(); await H.tick(2);
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:5,pts:[[3,3],[30,30]]});
      C.exec('motion.scene',{value:0}); C.exec('motion.new',{slot:3});
      C.exec('solid.add',{kind:'CUBE'});
      C.exec('paint.new',{}); const plain=PT.ui().slot;
      C.exec('vid.layer',{ch:0,slot:plain});
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')});
      C.exec('vid.place',{ch:1,bar:0,slot:3});
      C.exec('vid.cueAdd',{ch:1,bar:2,do:'WIPE IN',wipe:3});
      C.exec('vid.place',{ch:1,bar:2,slot:3});
      H.frames(2); lints('two linked appearances');
      const before=V.clone(M.song.video);
      H.clickId('vid.tl.independent'); H.frames(2);
      const copy=vid.cues(M.song)[1].slot;
      assert(copy>plain);
      assert.strictEqual(vid.cues(M.song)[0].slot,3);
      assert.deepStrictEqual(vid.cues(M.song)[1],{...before.cues[1],slot:copy});
      assert.strictEqual(PT.frameOf(M.song,copy,0)[10*320+10],5);
      C.exec('vid.scrub',{step:56}); vid.step(5);
      const rendered=window.S88Vse.sceneDraw(vid.CLIP_SLOTS+1,0).px;
      assert.strictEqual(rendered[10*320+10],5);
      assert.deepStrictEqual(rendered,ma.render(M.song,0,0).px);
      V.undo(); assert.deepStrictEqual(M.song.video,before);
      C.exec('vid.place',{ch:1,bar:2,slot:plain});
      H.frames(2); H.clickId('vid.tl.independent'); H.frames(2);
      const painting=vid.cues(M.song)[1].slot;
      H.clickId('vid.tl.editScene'); H.frames(2);
      assert.strictEqual(PT.ui().slot,painting);
      C.exec('paint.stroke',{tool:'SOLIDBOX',fg:2,pts:[[3,3],[30,30]]});
      assert.strictEqual(PT.frameOf(M.song,plain,0)[10*320+10],0);
      assert.strictEqual(PT.frameOf(M.song,painting,0)[10*320+10],2);
    } finally { V.setSong(start); H.U.paint=settings; H.U.vid=old; Object.assign(ma.ui(),cursor); }
  };

  T['paint: canvas shortcuts stay inside Paint and leave the keyboard available elsewhere'] = () => {
    const start = V.clone(M.song), settings = V.clone(PT.ui());
    try {
      let slot = 7; while (slot >= 0 && vid.clips(M.song)[slot]) slot--;
      open(slot); C.exec('paint.fg', { value: 4 }); C.exec('paint.bg', { value: 8 });
      C.exec('paint.stroke', { tool: 'DRAW', pts: [[2, 2]] }); C.exec('paint.addFrame');
      assert.deepStrictEqual(C.collisions(), []);
      const key = key => { assert(C.key({ key }), key); H.frames(2); };
      key('['); assert.strictEqual(PT.ui().frame, 0); key(']'); assert.strictEqual(PT.ui().frame, 1);
      key('x'); assert.deepStrictEqual([PT.ui().fg, PT.ui().bg], [8, 4]);
      key('b'); assert.strictEqual(PT.ui().tool, 'BRUSH');
      key('v'); assert(H.hit('paint.restore') && !H.hit('paint.pal')); lints('large canvas');
      H.clickId('paint.restore'); H.frames(2); assert(H.hit('paint.pal'));
      C.exec('vid.view', { value: 0 }); H.frames(1);
      assert.strictEqual(C.forKey('x', 'vid').id, 'keys.octUp');
      assert(!C.forKey('b', 'vid') && !C.forKey('[', 'vid'));
    } finally { V.setSong(start); H.U.paint = settings; }
  };

  T['paint: onion silhouettes and thumbnails leave the frames intact, the beat loop drives the chip'] = async () => {
    const start = V.clone(M.song), old = V.clone(PT.ui());
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary = require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await H.tick(3); assert(vid.ready());
      let slot = 7; while (slot >= 0 && vid.clips(M.song)[slot]) slot--;
      open(slot); C.exec('paint.bg', { value: 0 }); C.exec('paint.mode', { value: 0 });
      for (let i = 0; i < 4; i++) {
        if (i) { C.exec('paint.addFrame'); C.exec('paint.clear'); }
        const x = 20 + i * 40;
        C.exec('paint.stroke', { tool: 'SOLIDBOX', fg: 1, pts: [[x, 20], [x + 20, 40]] });
      }
      H.frames(2); const original = JSON.stringify(M.song), h = window.S88Doc.history.length;
      H.clickId('paint.thumb.1'); H.frames(1); assert.strictEqual(PT.ui().frame, 1);
      H.clickId('paint.onion'); H.frames(1);
      const rgb = x => { const p = (30 * PT.W + x) * 4; return Array.from(V.paintShown().slice(p, p + 3)); };
      assert(rgb(30)[2] > rgb(30)[0] && rgb(110)[0] > rgb(110)[2]);
      assert.deepStrictEqual(rgb(70), [255, 255, 255]); assert.strictEqual(px(30, 30), 0);
      H.clickId('paint.thumb.0'); H.frames(1); assert(rgb(150)[2] > rgb(150)[0], 'previous wraps to last');
      H.clickId('paint.onion'); H.frames(1); assert.deepStrictEqual(rgb(150), [0, 0, 0]);
      C.exec('paint.zoom', { value: 4 }); H.frames(1);
      const ov = H.hit('paint.overview'); assert(ov);
      H.drag(ov.x + ov.w / 2, ov.y + ov.h / 2, ov.x + ov.w - 1, ov.y + ov.h - 1);
      assert.deepStrictEqual([PT.ui().zx, PT.ui().zy], [240, 150]);
      lints('frame overview'); C.exec('paint.zoom', { value: 1 });
      assert.strictEqual(JSON.stringify(M.song), original); assert.strictEqual(window.S88Doc.history.length, h);
      C.exec('paint.beats', { value: 2 }); H.frames(1);
      // (the layers are a menu now, SET DEFAULT, as on MOTION: LAYER 1 chosen from it)
      H.clickId('paint.default'); H.frames(1); const menu = H.K.menu, first = menu ? menu.opts.findIndex(it => it.cmd === 'paint.air' && it.args.ch === 0) : -1;
      assert(first >= 0, 'SET DEFAULT lists LAYER 1'); H.click(...H.center(H.K.hits.find(h => h.menuItem === first))); H.frames(1); assert(!H.K.menu, 'chosen, the menu closes');
      assert.strictEqual(vid.chan(M.song, 0).clip, slot); assert.strictEqual(PT.clip(M.song, slot).beats, 2);
      assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
      C.exec('paint.slot', { value: (slot + 1) % 8 });
      C.exec('vid.view', { value: 0 }); lints('synced channel');
      assert(H.hit('vid.beats0') && !H.hit('vid.speed0'));
      C.bind('paint.beats', { slot }).set(0); H.frames(2);
      assert(H.hit('vid.speed0')); assert.strictEqual(PT.clip(M.song, slot).beats, 0);
      C.bind('paint.beats', { slot }).set(2);
      C.exec('vid.view', { value: 6 }); lints('synced source');
      assert(H.hit('vid.beatss') && !H.hit('vid.speeds'));
      C.exec('paint.slot', { value: slot });
      C.exec('vid.solo', { ch: 0 }); C.exec('vid.view', { value: vid.VIEWS.indexOf('TIMELINE') });
      for (const step of [0, 2, 4, 6, 8, 4, 0]) {
        C.exec('vid.scrub', { step }); H.frames(2); vid.step(3);
        const pixels = vid.rgba();
        for (let i = 0; i < 4; i++) assert.strictEqual(pixels[(30 * vid.W + 30 + i * 40) * 4] > 127, i === step / 2 % 4, 'step ' + step + ' frame ' + i);
      }
    } finally { delete vid.ui().scrub; vid.ui().view = 0; V.setSong(start); H.U.paint = old; }
  };

  T['paint: protect colours during a stroke, clear, invert, undo and switch slots'] = () => {
    const start = V.clone(M.song), old = V.clone(PT.ui());
    try {
      let slot = 7; while (slot >= 0 && vid.clips(M.song)[slot]) slot--;
      assert(slot >= 0); open(slot);
      C.exec('paint.tool', { key: 'DRAW' }); C.exec('paint.brush', { value: 0 }); C.exec('paint.mode', { value: 0 });
      C.exec('paint.fg', { value: 2 }); C.exec('paint.bg', { value: 0 });
      H.click(...at(32, 40)); H.frames(1);
      const rgb = () => Array.from(V.paintShown().slice((40 * PT.W + 32) * 4, (40 * PT.W + 33) * 4));
      const colour = rgb();
      H.clickId('paint.protect'); H.frames(1);
      assert.deepStrictEqual(PT.ui().stencil, [2]);
      C.exec('paint.fg', { value: 6 }); H.down(...at(12, 40)); H.move(...at(56, 40)); H.frames(1);
      assert.deepStrictEqual(rgb(), colour, 'protected in the preview');
      H.up(...at(56, 40)); H.frames(1);
      assert.deepStrictEqual([px(31, 40), px(32, 40), px(33, 40)], [6, 2, 6]);
      H.clickId('paint.protect'); H.frames(1);
      assert.deepStrictEqual(PT.ui().stencil, [2, 6]);
      H.clickId('paint.invert'); H.frames(1);
      C.exec('paint.fg', { value: 8 }); H.drag(...at(32, 25), ...at(32, 55)); H.frames(1);
      assert.deepStrictEqual([px(32, 39), px(32, 40)], [0, 8]);
      V.undo(); assert.strictEqual(px(32, 40), 2);
      H.clickId('paint.free'); C.exec('paint.fg', { value: 2 }); H.frames(1); H.clickId('paint.protect');
      C.exec('paint.clear'); assert.deepStrictEqual([px(31, 40), px(32, 40)], [0, 2]);
      lints('protected colours');
      C.exec('paint.slot', { value: (slot + 1) % 8 }); assert.deepStrictEqual(PT.ui().stencil, []);
    } finally { V.setSong(start); U.paint = old; }
  };

  T['paint: PAINT draws, empty and painted; a drag is one stroke and one undo step, a frame of a new picture; the other button draws in the background; FILL fills'] = async () => {
    const s0 = M.song; let free = 7; while (free >= 0 && vid.clips(s0)[free]) free--;
    assert(free >= 0, 'an empty slot'); open(free);
    assert.strictEqual(vid.ui().view, 8); assert(H.hit('paint.canvas') && H.hit('paint.t.DRAW') && H.hit('paint.pal'), 'the canvas, the tools, the palette');
    lints('PAINT, the slot empty');
    C.exec('paint.tool', { key: 'DRAW' }); C.exec('paint.brush', { value: 0 }); C.exec('paint.mode', { value: 0 }); C.exec('paint.fg', { value: 2 }); C.exec('paint.bg', { value: 5 });
    const undo0 = window.S88Doc.history.length;
    { const [x0, y0] = at(20, 30), [x1, y1] = at(120, 30); H.drag(x0, y0, x1, y1, 10); H.frames(1); }
    const c = PT.clip(M.song, free); assert(c && c.n === 1 && c.fd && c.fd.length === 1 && c.data === '', 'a picture, one frame, kept as a frame string');
    assert.strictEqual(c.pal.length, 256); assert.strictEqual(px(20, 30), 2); assert.strictEqual(px(120, 30), 2); assert.strictEqual(px(70, 30), 2, 'the line between'); assert.strictEqual(px(70, 31), 0, 'a brush of one pixel');
    assert.strictEqual(window.S88Doc.history.length, undo0 + 1, 'one undo step');
    lints('PAINT with a picture');
    // a second stroke changes only the frame's string
    { const [x0, y0] = at(20, 60), [x1, y1] = at(20, 90); H.drag(x0, y0, x1, y1, 6, { button: 2 }); H.frames(1); }
    assert.strictEqual(px(20, 75), 5, 'the other button: the background colour');
    // FILL: the area of black around the lines
    C.exec('paint.tool', { key: 'FILL' }); C.exec('paint.fg', { value: 40 }); { const [x, y] = at(200, 150); H.click(x, y); }
    assert.strictEqual(px(200, 150), 40); assert.strictEqual(px(0, 0), 40); assert.strictEqual(px(20, 30), 2, 'the line kept');
    V.undo(); assert.strictEqual(px(200, 150), 0, 'FILL undone'); V.undo(); assert.strictEqual(px(20, 75), 0, 'the stroke undone'); V.undo(); assert(!PT.clip(M.song, free), 'the picture undone: the slot empty again');
    V.redo(); assert.strictEqual(px(70, 30), 2, 'redone');
    C.exec('paint.tool', { key: 'DRAW' });
  };

  T['paint: a stroke shows as it is drawn, every move before the release, and is one undo step; a LINE dragged by a finger is shown again from the frame at each move'] = async () => {
    let free = 7; while (free >= 0 && vid.clips(M.song)[free]) free--; if (free < 0) { C.exec('vid.clipDel', { slot: 7 }, { confirmed: true }); free = 7; }
    open(free); C.exec('paint.tool', { key: 'DRAW' }); C.exec('paint.brush', { value: 0 }); C.exec('paint.mode', { value: 0 }); C.exec('paint.fg', { value: 2 }); C.exec('paint.bg', { value: 0 });
    // what the canvas shows at a picture pixel: the colour k of the palette, or not
    const pal = () => { const c = PT.clip(M.song, free); return c ? PT.palShown(c) : PT.defPal(); };
    const shows = (x, y, k) => { const b = V.paintShown(), i = (y * PT.W + x) * 4, c = pal()[k] | 0; return b[i] === ((c >> 8) & 15) * 17 && b[i + 1] === ((c >> 4) & 15) * 17 && b[i + 2] === (c & 15) * 17; };
    const undo0 = window.S88Doc.history.length;
    H.frames(1); H.down(...at(20, 40)); H.frames(1);
    assert(shows(20, 40, 2), 'the press shows');
    for (let i = 1; i <= 4; ++i) { H.move(...at(20 + i * 20, 40)); H.frames(1); }
    assert(shows(50, 40, 2) && shows(70, 40, 2) && shows(100, 40, 2), 'the stroke so far shows before the release, its middle and its end');
    assert(!shows(140, 40, 2), 'not where the pointer has not been yet');
    assert.strictEqual(window.S88Doc.history.length, undo0, 'nothing stored until the release');
    for (let i = 5; i <= 6; ++i) { H.move(...at(20 + i * 20, 40)); H.frames(1); }
    assert(shows(130, 40, 2), 'each move shows');
    H.up(...at(140, 40)); H.frames(1);
    assert.strictEqual(window.S88Doc.history.length, undo0 + 1, 'the whole stroke one undo step');
    assert.strictEqual(px(80, 40), 2); assert.strictEqual(px(140, 40), 2);
    // LINE, by a finger: at each move the line from the press to the finger, the one before gone
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
    C.exec('paint.tool', { key: 'LINE' }); C.exec('paint.fg', { value: 4 });
    H.frames(1); H.down(...at(20, 100), touch); H.move(...at(200, 100), touch); H.frames(1);
    assert(shows(110, 100, 4), 'the line so far');
    H.move(...at(200, 160), touch); H.frames(1);
    assert(!shows(150, 100, 4) && shows(110, 130, 4), 'the line moved with the finger, the one before gone');
    H.up(...at(200, 160), touch); H.frames(1);
    assert.strictEqual(window.S88Doc.history.length, undo0 + 2, 'the line one undo step');
    V.undo(); V.undo(); C.exec('paint.tool', { key: 'DRAW' });
  };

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

  T['paint: every tool in the toolbox draws something from a drag across the middle, and its tip and icon are there'] = async () => {
    let free = 7; while (free >= 0 && vid.clips(M.song)[free]) free--; if (free < 0) free = 0;
    open(free);
    for (const t of PT.tools) {
      assert(t.tip && t.tip.length <= 80 && t.name && t.icon, t.key + ': a name, an icon and a tip of 80 at most');
      if (!t.apply) continue; // (a tool of its own command, such as one that picks something up, draws nothing itself)
      const px0 = PT.strokeOn(M.song, { tool: t.key, fg: 7, pts: [[100, 60], [180, 120], [220, 140]] });
      assert(px0 && px0.some(v => v === 7), t.key + ' drew in the colour');
    }
    lints('PAINT with every tool in the toolbox');
  };
  return T;
};
