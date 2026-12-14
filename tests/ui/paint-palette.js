// PAINT's palette, colour cycling and the TV's graphics (docs/STELLATE88.md 43.18): each change to the palette is one
// undo step and exact (an empty slot made a picture first); SWAP keeps the picture's look in every frame; cycles added,
// set and taken out, the preview turning the canvas's palette and stopping; the safe areas and twitter drawn over the
// canvas; MAKE SAFE leaves no illegal colour and changes only those; each panel drawn with the lints holding.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V } = H, C = window.S88C, A = window.S88App, PT = A.paint, vid = A.vid, Doc = window.S88Doc;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const open = slot => { H.page('vid'); C.exec('vid.view', { value: 8 }); C.exec('paint.slot', { value: slot }); C.exec('paint.panel', { key: 'TOOL' }); H.frames(2); };
  const free = () => { let f = 7; while (f >= 0 && vid.clips(M.song)[f]) f--; if (f < 0) { C.exec('vid.clipDel', { slot: 7 }, { confirmed: true }); f = 7; } return f; };
  const clip = () => PT.clip(M.song, PT.ui().slot);
  const pal = () => clip().pal.slice();
  const press = id => { const h = H.hit(id); assert(h, id + ' is there'); assert(!h.disabled, id + ' can be pressed: ' + h.tip); H.click(...H.center(h)); };
  // f makes exactly one undo step (the history's top is new, and the one under it the old top), which UNDO takes back
  // to the song as it was and REDO puts again
  const oneStep = (f, what) => {
    const top0 = Doc.history[Doc.history.length - 1], was = JSON.stringify(PT.clip(M.song, PT.ui().slot)); f();
    const top = Doc.history[Doc.history.length - 1]; assert(top !== top0 && Doc.history[Doc.history.length - 2] === top0, what + ': one undo step');
    const now = JSON.stringify(PT.clip(M.song, PT.ui().slot)); assert.notStrictEqual(now, was, what + ': changed the picture');
    V.undo(); assert.strictEqual(JSON.stringify(PT.clip(M.song, PT.ui().slot)), was, what + ': undone'); V.redo(); assert.strictEqual(JSON.stringify(PT.clip(M.song, PT.ui().slot)), now, what + ': redone');
  };
  // a frame's look: each pixel's colour (FNV over the 12-bit values)
  const look = (s, slot, k) => { const c = PT.clip(s, slot), f = PT.frameOf(s, slot, k); let x = 2166136261 >>> 0; for (let i = 0; i < f.length; ++i) { x ^= c.pal[f[i]]; x = Math.imul(x, 16777619) >>> 0; } return x; };

  T['paint-palette: audition a ramp and beat cycle, then keep both together'] = async () => {
    open(free());
    C.exec('paint.stroke', { tool: 'DRAW', fg: 42, pts: [[50, 50]] });
    C.exec('paint.panel', { key: 'PALETTE' });
    C.exec('paint.fg', { value: 47 }); C.exec('paint.bg', { value: 40 });
    C.exec('paint.colour', { k: 47, value: 4095 }); C.exec('paint.colour', { k: 40, value: 0 });
    const before = pal(), ramp = PT.spread(before, 40, 47), top = Doc.history.at(-1);
    lints('ramp'); press('paint.pl.try.1'); H.frames(2);
    assert.deepStrictEqual(PT.palShown(clip()), ramp);
    press('paint.pl.try.0'); H.frames(2); assert.deepStrictEqual(PT.palShown(clip()), before);
    press('paint.pl.try.2'); H.frames(2);
    const originalNow = K.now, start = K.now();
    try {
      K.now = () => start + 180;
      assert.notDeepStrictEqual(PT.palShown(clip()), ramp);
    } finally { K.now = originalNow; }
    assert.deepStrictEqual(pal(), before); assert.strictEqual(Doc.history.at(-1), top);
    oneStep(() => press('paint.pl.do.0'), 'keep ramp and cycle');
    assert.deepStrictEqual(pal(), ramp);
    assert.deepStrictEqual(clip().cycle, [{ lo: 40, hi: 47, rate: 8, beat: 1, rev: 0, on: 1 }]);
    assert.strictEqual(PT.cycleUi().ramp, 0);
  };

  T['paint-palette: PALETTE: red, green and blue, a colour, SPREAD, COPY and the ready-made palettes, each one undo step and exact; an empty slot is made a picture first'] = async () => {
    const slot = free(); open(slot); C.exec('paint.panel', { key: 'PALETTE' }); H.frames(1);
    assert(!PT.clip(M.song, slot), 'the slot is empty'); lints('PALETTE, the slot empty');
    C.exec('paint.fg', { value: 40 }); C.exec('paint.bg', { value: 47 }); H.frames(1);
    const def = PT.defPal(), top0 = Doc.history[Doc.history.length - 1];
    C.exec('paint.gun', { gun: 0, value: 3 });
    assert(Doc.history[Doc.history.length - 2] === top0, 'RED on an empty slot: one undo step');
    assert.strictEqual(clip().n, 1); assert(PT.frameOf(M.song, slot, 0).every(v => v === 0), 'a picture of one frame, all colour 0');
    assert.deepStrictEqual(pal(), def.map((v, k) => k === 40 ? (3 << 8) | (v & 0xFF) : v), 'the default palette, colour 40 with red 3');
    V.undo(); assert(!PT.clip(M.song, slot), 'undone: the slot empty again'); V.redo(); assert.strictEqual(pal()[40] >> 8, 3);
    // a drag along GREEN is one undo step, the colour's green at the end
    window.S88State.U.more['paint.pl'] = 1; H.frames(1); { const h = H.hit('paint.pl.g1'); assert(h, 'the green bar, under MORE'); const top1 = Doc.history[Doc.history.length - 1];
      H.drag(h.x + 2, h.y + 9, h.x + h.w - 1, h.y + 9, 8); H.frames(1);
      assert.strictEqual((pal()[40] >> 4) & 15, 15, 'green at full'); assert(Doc.history[Doc.history.length - 2] === top1, 'a drag: one undo step'); }
    delete window.S88State.U.more['paint.pl']; H.frames(1);
    oneStep(() => C.exec('paint.gun', { gun: 2, value: 9 }), 'BLUE'); assert.strictEqual(pal()[40] & 15, 9);
    // a colour set whole, then SPREAD from 40 to 47: (0, 0, 15) to (15, 8, 15) over seven steps, each gun rounded
    oneStep(() => C.exec('paint.colour', { k: 40, value: 0x00F }), 'SET A COLOUR'); oneStep(() => C.exec('paint.colour', { k: 47, value: 0xF8F }), 'SET A COLOUR');
    H.frames(1); const before = pal(); oneStep(() => press('paint.pl.do.0'), 'SPREAD');
    assert.deepStrictEqual(pal().slice(40, 48), [0x00F, 0x21F, 0x42F, 0x63F, 0x95F, 0xB6F, 0xD7F, 0xF8F], 'the ramp, by hand');
    assert.deepStrictEqual(pal().filter((v, k) => k < 40 || k > 47), before.filter((v, k) => k < 40 || k > 47), 'nothing else');
    // either way round: 47 to 40 is the same ramp
    V.undo(); oneStep(() => C.exec('paint.spread', { from: 47, to: 40 }), 'SPREAD 47 to 40'); assert.deepStrictEqual(pal().slice(40, 48), [0x00F, 0x21F, 0x42F, 0x63F, 0x95F, 0xB6F, 0xD7F, 0xF8F]);
    // COPY: the drawing colour into the background's place
    H.frames(1); oneStep(() => press('paint.pl.do.1'), 'COPY'); assert.strictEqual(pal()[47], 0x00F);
    // neighbours cannot be spread, the same colour not copied
    C.exec('paint.bg', { value: 41 }); assert(!C.when('paint.spread', { from: 40, to: 41 }), 'two neighbours: nothing between'); C.exec('paint.bg', { value: 40 });
    assert(!C.when('paint.copyColour', { from: 40, to: 40 })); assert(/same/.test(C.whyNot('paint.copyColour', { from: 40, to: 40 })), 'and says why');
    // the ready-made palettes: GREYS, TV SAFE (no illegal colour), DEFAULT; each lit while it is the picture's
    H.frames(1); oneStep(() => press('paint.pl.ready.1'), 'GREYS'); assert.deepStrictEqual(pal(), Array.from({ length: 256 }, (_, k) => (k >> 4) * 0x111));
    assert(C.get('paint.palette').on(C.ctx(), { value: 1 }), 'GREYS lit');
    oneStep(() => C.exec('paint.palette', { value: 2 }), 'TV SAFE'); assert.deepStrictEqual(PT.illegal(pal()), [], 'TV SAFE: every colour legal');
    oneStep(() => C.exec('paint.palette', { value: 0 }), 'DEFAULT'); assert.deepStrictEqual(pal(), def);
    lints('PALETTE with a picture');
  };

  T['paint-palette: the colour cube: the drawing colour a point (RED, GREEN, BLUE), a drag of it one undo step; the run to the background its path; the bars under MORE; the lints holding'] = async () => {
    const slot = free(); open(slot); C.exec('paint.panel', { key: 'PALETTE' });
    C.exec('paint.stroke', { tool: 'DRAW', fg: 42, pts: [[50, 50]] }); C.exec('paint.fg', { value: 40 }); C.exec('paint.bg', { value: 47 });
    C.exec('paint.colour', { k: 40, value: 0x000 }); C.exec('paint.colour', { k: 47, value: 0xFFF }); H.frames(2);
    assert(H.hit('paint.pl.cube.wire') || H.hit('paint.pl.cube.xy'), 'the colour cube is the face'); assert(!H.hit('paint.pl.g0'), 'the bars are folded');
    lints('PALETTE, the cube');
    // the point dragged: red and green change, the whole drag one undo step
    const pt = H.hit('paint.pl.cube.wire.pt'); assert(pt, 'the point, on WIRE');
    const top0 = Doc.history[Doc.history.length - 1], was = pal()[40];
    H.drag(pt.x + 6, pt.y + 6, pt.x + 40, pt.y - 30, 8); H.frames(1);
    assert.notStrictEqual(pal()[40], was, 'the drag moved the drawing colour: ' + pal()[40].toString(16));
    assert(Doc.history[Doc.history.length - 2] === top0, 'the drag: one undo step');
    V.undo(); assert.strictEqual(pal()[40], was, 'undone'); V.redo();
    // the run is a gradient edited as a path: a place dragged is its colour of the palette, one undo step a drag; a
    // double-click on a place takes its bend out (the colour between its neighbours')
    H.frames(1); const p3 = H.hit('paint.pl.cube.wire.p3'); assert(p3, 'the run\'s fourth colour, a place to drag');
    const top1 = Doc.history[Doc.history.length - 1], was3 = pal()[43], rest = pal().filter((v, k) => k !== 43);
    H.drag(p3.x + p3.w / 2, p3.y + p3.h / 2, p3.x + p3.w / 2 + 30, p3.y + p3.h / 2 - 24, 8); H.frames(1);
    assert.notStrictEqual(pal()[43], was3, 'the drag moved colour 43: ' + pal()[43].toString(16)); assert.deepStrictEqual(pal().filter((v, k) => k !== 43), rest, 'and no other');
    assert(Doc.history[Doc.history.length - 2] === top1, 'the drag: one undo step');
    const mid = (a, b) => [8, 4, 0].reduce((o, sh) => o + (Math.round((((pal()[a] >> sh) & 15) + ((pal()[b] >> sh) & 15)) / 2) << sh), 0);
    const q3 = H.hit('paint.pl.cube.wire.p3'); H.click(...H.center(q3)); H.click(...H.center(q3)); H.frames(14);
    assert.strictEqual(pal()[43], mid(42, 44), 'a double-click: the colour between its neighbours\'');
    lints('PALETTE, the run edited');
    // the run from the drawing colour to the background is the path: a ramp is a straight line from black to white
    C.exec('paint.rampPreview', { value: 1 }); H.frames(2); lints('PALETTE, TRY RAMP');
    C.exec('paint.rampPreview', { value: 0 });
    window.S88State.U.more['paint.pl'] = 1; H.frames(1);
    assert(H.hit('paint.pl.g0') && H.hit('paint.pl.g2') && !H.hit('paint.pl.cube.wire'), 'MORE: the three bars in place of the cube'); lints('PALETTE, the bars');
    delete window.S88State.U.more['paint.pl']; H.frames(1);
  };

  T['paint-palette: SWAP exchanges two colours and their pixels in every frame, so the picture looks the same: one undo step; a clip from a file too'] = async () => {
    const slot = free(); open(slot);
    C.exec('paint.tool', { key: 'DRAW' }); C.exec('paint.brush', { value: 3 }); C.exec('paint.mode', { value: 0 });
    C.exec('paint.fg', { value: 5 }); C.exec('paint.stroke', { pts: [[20, 20], [200, 80]] }); C.exec('paint.fg', { value: 9 }); C.exec('paint.stroke', { pts: [[30, 150], [300, 150]] });
    C.exec('paint.addFrame'); C.exec('paint.fg', { value: 5 }); C.exec('paint.stroke', { pts: [[100, 20], [100, 190]] });
    assert.strictEqual(PT.frames(M.song, slot), 2);
    const looks = () => [0, 1].map(k => look(M.song, slot, k)), was = looks(), p0 = pal(), f0 = PT.frameOf(M.song, slot, 0).slice(), f1 = PT.frameOf(M.song, slot, 1).slice();
    C.exec('paint.fg', { value: 5 }); C.exec('paint.bg', { value: 9 }); C.exec('paint.panel', { key: 'PALETTE' }); H.frames(1);
    const top0 = Doc.history[Doc.history.length - 1];
    oneStep(() => press('paint.pl.do.2'), 'SWAP');
    assert.deepStrictEqual([pal()[5], pal()[9]], [p0[9], p0[5]], 'the two colours exchanged');
    assert.deepStrictEqual(looks(), was, 'every frame looks the same');
    const g0 = PT.frameOf(M.song, slot, 0), g1 = PT.frameOf(M.song, slot, 1), map = v => v === 5 ? 9 : v === 9 ? 5 : v;
    assert(f0.every((v, i) => g0[i] === map(v)) && f1.every((v, i) => g1[i] === map(v)), 'and their pixels');
    assert(Doc.history[Doc.history.length - 2] === top0);
    assert(!C.when('paint.swap', { a: 7, b: 7 }), 'a colour with itself: nothing');
    // the cycles stay where they are, as the 1988 paint programs had them: a range is palette places, not colours
    Doc.dispatch(PT.cycleOps(M.song, [{ lo: 4, hi: 8, rate: 8, beat: 0, rev: 0, on: 1 }]), { label: 'TEST' });
    const cyc0 = JSON.stringify(PT.cyclesOf(M.song)); C.exec('paint.swap', { a: 5, b: 9 });
    assert.strictEqual(JSON.stringify(PT.cyclesOf(M.song)), cyc0, 'SWAP across a cycle\'s edge leaves its range as it was');
    V.undo(); Doc.dispatch(PT.cycleOps(M.song, []), { label: 'TEST' });
    // a clip from a file (its frames one string): the same look, kept as a string a frame now
    const rgba = k => { const p = new Uint8ClampedArray(PT.W * PT.H * 4); for (let i = 0; i < PT.W * PT.H; ++i) { p[i * 4] = (i + k * 40) % 256; p[i * 4 + 1] = (i >> 6) & 255; p[i * 4 + 3] = 255; } return p; };
    Doc.dispatch(vid.clipOps(M.song, slot, vid.clipFromRGBA('FILE', [rgba(0), rgba(1)])), { label: 'TEST' });
    assert(!clip().fd && clip().data, 'a clip from a file'); const was2 = looks(), q0 = pal();
    oneStep(() => C.exec('paint.swap', { a: 1, b: 2 }), 'SWAP on a clip from a file');
    assert.deepStrictEqual(looks(), was2, 'it looks the same'); assert.deepStrictEqual([pal()[1], pal()[2]], [q0[2], q0[1]]); assert(clip().fd && clip().fd.length === 2 && clip().data === '');
    // an empty slot has nothing to swap, and says so
    C.exec('vid.clipDel', { slot }, { confirmed: true }); assert(!C.when('paint.swap', { a: 1, b: 2 })); assert(/empty/i.test(C.whyNot('paint.swap', { a: 1, b: 2 })));
  };

  T['paint-palette: CYCLE: cycles added, set and taken out, each one undo step; PT.cyclePal by hand; the preview turns the palette the canvas shows and stops'] = async () => {
    // the rule, worked by hand (tests/paint-palette.test.mjs has the rest)
    const p = Array.from({ length: 10 }, (_, k) => k);
    assert.deepStrictEqual(PT.cyclePal(p, [{ lo: 2, hi: 5, rate: 1, beat: 0, rev: 0, on: 1 }], 1, 0), [0, 1, 5, 2, 3, 4, 6, 7, 8, 9], 'forward: the colours move up');
    assert.deepStrictEqual(PT.cyclePal(p, [{ lo: 5, hi: 2, rate: 1, beat: 0, rev: 1, on: 1 }], 1, 0), [0, 1, 3, 4, 5, 2, 6, 7, 8, 9], 'reverse, lo above hi');
    assert.deepStrictEqual(PT.cyclePal(p, [{ lo: 2, hi: 5, rate: 2, beat: 1, rev: 0, on: 1 }], 99, 1.5), [0, 1, 3, 4, 5, 2, 6, 7, 8, 9], 'beats: 3 steps');
    const slot = free(); open(slot); C.exec('paint.panel', { key: 'CYCLE' }); H.frames(1);
    lints('CYCLE, no picture');
    assert(!C.when('paint.cycleDel', {}) && !C.when('paint.cycleRange', { value: 0 }), 'no cycles: nothing to take out or show');
    C.exec('paint.fg', { value: 47 }); C.exec('paint.bg', { value: 32 }); H.frames(1);
    press('paint.cy.add'); assert(clip(), 'an empty slot made a picture'); assert.deepStrictEqual(clip().cycle, [{ lo: 32, hi: 47, rate: 8, beat: 0, rev: 0, on: 1 }], 'BG to FG, 8 steps a second');
    H.frames(1); lints('CYCLE with a cycle');
    oneStep(() => C.exec('paint.cycleSet', { k: 0, key: 'rate', value: 25 }), 'RATE');
    H.frames(1); oneStep(() => press('paint.cy.rev.1'), 'DIRECTION'); assert.strictEqual(clip().cycle[0].rev, 1);
    H.frames(1); oneStep(() => press('paint.cy.beat.1'), 'COUNTED'); assert.strictEqual(clip().cycle[0].beat, 1);
    H.frames(1); oneStep(() => press('paint.cy.beat.0'), 'COUNTED'); oneStep(() => press('paint.cy.rev.0'), 'DIRECTION');
    oneStep(() => C.exec('paint.cycleSet', { k: 0, key: 'lo', value: 40 }), 'FROM'); C.exec('paint.fg', { value: 47 }); C.exec('paint.bg', { value: 33 }); H.frames(1);
    oneStep(() => press('paint.cy.from'), 'BG TO FG'); assert.deepStrictEqual([clip().cycle[0].lo, clip().cycle[0].hi], [33, 47]);
    // a drag along RATE: one undo step
    { const h = H.hit('paint.cy.rate'), top1 = Doc.history[Doc.history.length - 1]; H.drag(h.x + 2, h.y + 9, h.x + h.w / 2, h.y + 9, 6); H.frames(1); assert(Doc.history[Doc.history.length - 2] === top1, 'a drag: one undo step'); }
    C.exec('paint.cycleSet', { k: 0, key: 'rate', value: 25 });
    // four at most
    for (let k = 1; k < 4; ++k) C.exec('paint.cycleAdd'); assert.strictEqual(clip().cycle.length, 4); assert(!C.when('paint.cycleAdd'), 'four at most');
    assert.strictEqual(PT.cycleUi().sel, 3, 'the new one shown'); H.frames(1); lints('CYCLE with four cycles');
    oneStep(() => press('paint.cy.del'), '- CYCLE'); assert.strictEqual(clip().cycle.length, 3); C.exec('paint.cycleDel', { k: 2 }); C.exec('paint.cycleDel', { k: 1 });
    press('paint.cy.n.0'); assert.strictEqual(PT.cycleUi().sel, 0);
    // PREVIEW: the canvas's palette turns (one of the run's turns, a new one as time goes), then stops
    const c0 = clip(); assert.strictEqual(PT.palShown(c0), c0.pal, 'not previewing: the picture\'s own');
    press('paint.cy.pre'); assert.strictEqual(PT.cycleUi().preview, 1);
    const seen = new Set(), turns = [];
    for (let f = 0; f < 30; ++f) { H.frames(1); const c = clip(), q = PT.palShown(c); turns.push(q); seen.add(q.slice(33, 48).join());
      assert.deepStrictEqual(q.filter((v, k) => k < 33 || k > 47), c.pal.filter((v, k) => k < 33 || k > 47), 'outside the run: as it is');
      const run = c.pal.slice(33, 48), r = q.slice(33, 48), s = run.findIndex((v, i) => r.every((x, j) => x === run[(j - i + 15) % 15]));
      assert(s >= 0, 'a turn of the run'); }
    assert(seen.size >= 10, 'it turns: ' + seen.size + ' palettes in 1.2 seconds at 25 steps a second');
    lints('CYCLE, previewing');
    press('paint.cy.pre'); H.frames(1); assert.strictEqual(PT.palShown(clip()), clip().pal, 'stopped: the picture\'s own again');
  };

  T['paint-palette: the TV: the safe areas and TWITTER drawn over the canvas; MAKE SAFE leaves no illegal colour and changes only those; the key'] = async () => {
    const slot = free(); open(slot); C.exec('paint.panel', { key: 'TV' }); H.frames(1);
    lints('TV, the slot empty');
    // the safe areas
    const names = () => H.texts.map(t => t.s).filter(s => /^(ACTION|TITLE) SAFE$/.test(s));
    press('paint.tv.safe.3'); assert.strictEqual(PT.ui().guides, 3); H.frames(1); assert.deepStrictEqual([...new Set(names())].sort(), ['ACTION SAFE', 'TITLE SAFE'], 'both drawn');
    C.exec('paint.guides', { value: 1 }); H.frames(1); assert.deepStrictEqual([...new Set(names())], ['ACTION SAFE']);
    C.exec('paint.guides', { value: 0 }); H.frames(1); assert.deepStrictEqual(names(), []);
    // twitter: a white line one pixel high on black twitters; one two high, or three pixels long, does not
    C.exec('paint.tool', { key: 'DRAW' }); C.exec('paint.brush', { value: 0 }); C.exec('paint.mode', { value: 0 }); C.exec('paint.fg', { value: 1 });
    C.exec('paint.stroke', { pts: [[10, 100], [200, 100]] }); C.exec('paint.stroke', { pts: [[10, 140], [200, 140]] }); C.exec('paint.stroke', { pts: [[10, 141], [200, 141]] }); C.exec('paint.stroke', { pts: [[10, 170], [12, 170]] });
    press('paint.tv.on.1'); assert.strictEqual(PT.tvUi().twitter, 1); H.frames(1);
    assert.deepStrictEqual(V.paintTwitter(), [[100, 10, 200]], 'the one-pixel line');
    assert(H.texts.some(t => t.s === 'TWITTER ON 1 ROW'), 'the panel says so');
    { const o = V.paintOverlays.find(q => q.key === 'TWITTER'), h = H.hit('paint.canvas'), v = { x: h.x, y: h.y, w: h.w, h: h.h, scale: h.w / PT.W, zx: 0, zy: 0, zoom: 1, vw: PT.W, vh: PT.H };
      let n = 0; H.spy(k => { if (k === 'fillRect') n++; }); try { o.draw(v); } finally { H.spy(null); } assert(o.on() && n >= 5, 'the overlay marks the run and its row: ' + n); }
    lints('TV, twitter on');
    C.exec('paint.twitter'); assert.strictEqual(PT.tvUi().twitter, 0);
    // the key as a checker
    press('paint.tv.on.0'); assert.strictEqual(PT.ui().key, 1); C.exec('paint.key'); assert.strictEqual(PT.ui().key, 0);
    // legal colours: the default palette has some a TV cannot carry (full red, yellow, cyan ...)
    const p0 = pal(), bad = PT.illegal(p0); assert(bad.includes(2) && bad.includes(5) && bad.includes(6) && !bad.includes(1) && !bad.includes(0), 'red, yellow and cyan out; white and black in: ' + bad.slice(0, 8));
    assert(H.texts.some(t => t.s === bad.length + ' COLOURS TOO STRONG FOR TV, MARKED'), 'the count on the panel');
    oneStep(() => press('paint.tv.make'), 'MAKE SAFE');
    const p1 = pal(); assert.deepStrictEqual(PT.illegal(p1), [], 'no illegal colour left');
    p0.forEach((v, k) => assert.strictEqual(p1[k] !== v, bad.includes(k), 'colour ' + k + (bad.includes(k) ? ' pulled in' : ' kept')));
    H.frames(1); assert(!H.hit('paint.tv.make'), 'nothing more to make safe: no button'); assert(H.texts.some(t => t.s === 'EVERY COLOUR IS LEGAL FOR TV'));
    // a press on the TV's colours picks one, the other button the background
    { const h = H.hit('paint.tv.pal'), sw = h.w / 32, sh = h.h / 8; H.click(h.x + 3 * sw + 2, h.y + 1 * sh + 2); assert.strictEqual(PT.ui().fg, 35); H.click(h.x + 4 * sw + 2, h.y + 2, { button: 2 }); assert.strictEqual(PT.ui().bg, 4); }
  };

  T['paint-palette: each panel, PALETTE, CYCLE and TV, empty and painted, with the guides and twitter on, the lints holding'] = async () => {
    const slot = free(); open(slot); C.exec('paint.guides', { value: 3 }); C.exec('paint.twitter');
    for (const key of ['PALETTE', 'CYCLE', 'TV']) { C.exec('paint.panel', { key }); assert.strictEqual(PT.ui().panel, key); H.frames(1); lints(key + ', the slot empty, the guides on'); }
    C.exec('paint.fg', { value: 200 }); C.exec('paint.bg', { value: 3 }); C.exec('paint.stroke', { pts: [[5, 5], [300, 190]] }); C.exec('paint.cycleAdd'); C.exec('paint.cyclePreview');
    for (const z of [1, 4]) { PT.ui().zoom = z; for (const key of ['PALETTE', 'CYCLE', 'TV']) { C.exec('paint.panel', { key }); H.frames(1); lints(key + ', painted, the guides on, zoom ' + z); } }
    PT.ui().zoom = 1; C.exec('paint.cyclePreview'); C.exec('paint.twitter'); C.exec('paint.guides', { value: 0 }); C.exec('paint.panel', { key: 'TOOL' });
  };
  return T;
};
