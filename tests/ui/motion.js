// MOTION and SOLID, VID's animation programs (docs/STELLATE88.md 43.33, 43.34): a scene made by commands alone (as a
// script makes it); its frames change over time; on the air a channel's CLIP source plays the slot the scene draws
// into, in time with the song; the views draw with their lints holding; a drag on the stage is a key;
// the pictures written in SPL run from an empty machine and move.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App, MA = A.motion, MO = window.S88Motion, vid = A.vid;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const hash = px => { let x = 2166136261 >>> 0; for (const v of px) { x ^= v; x = Math.imul(x, 16777619) >>> 0; } return x; };
  const fresh = k => { C.exec('motion.scene', { value: k }); if (MA.scene(M.song)) C.exec('motion.remove'); C.exec('motion.new', {}); return MA.scene(M.song); };

  T['motion: a scene from commands alone: shapes, keys at the cursor, tweens, a path; its frames change over time; undo takes a step back'] = async () => {
    const sc0 = fresh(0); assert(sc0 && sc0.shapes.length === 0 && sc0.bars === 2, 'an empty scene of two bars');
    assert.strictEqual(C.exec('motion.key', {}), false, 'no shape, no key');
    C.exec('motion.add', { kind: 'TEXT', text: 'tonight', y: 60, col: 5 }); C.exec('motion.add', { kind: 'BOX', w: 40, h: 20, x: 40, y: 150 });
    let sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes.map(s => s.kind), ['TEXT', 'BOX']); assert.strictEqual(sc.shapes[0].text, 'TONIGHT'); assert.strictEqual(MA.sel(M.song), 1, 'the new shape is picked');
    C.exec('motion.at', { value: 16 }); C.exec('motion.key', { x: 280 }); C.exec('motion.ease', { value: MO.EASES.indexOf('BOTH') });
    sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes[1].keys.map(k => [k.t, k.x, k.y]), [[0, 40, 150], [16, 280, 150]]); assert.strictEqual(sc.shapes[1].keys[1].ease, 'BOTH');
    C.exec('motion.at', { value: 8 }); assert.strictEqual(MA.poseNow(M.song).x, 160, 'half way at the cursor');
    C.exec('motion.pose', { key: 'r', value: 45 }); assert.strictEqual(MA.scene(M.song).shapes[1].keys.length, 3, 'a number set between two keys is a key');
    C.exec('motion.keyDel'); assert.strictEqual(MA.scene(M.song).shapes[1].keys.length, 2);
    C.exec('motion.keyGo', { d: 1 }); assert.strictEqual(MA.at(M.song), 16); C.exec('motion.keyGo', { d: -1 }); assert.strictEqual(MA.at(M.song), 0);
    const f = t => hash(MA.render(M.song, 0, t).px); assert.notStrictEqual(f(0), f(8)); assert.notStrictEqual(f(8), f(16));
    // a path: the first one drawn is a move along it
    C.exec('motion.pick', { value: 0 }); C.exec('motion.path', { pts: [[40, 40], [280, 40], [280, 160]] }); C.exec('motion.set', { key: 'follow', value: 1 });
    sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes[0].keys.map(k => [k.t, k.p]), [[0, 0], [32, 1000]]); assert.strictEqual(sc.shapes[0].follow, 1);
    C.exec('motion.set', { key: 'pitch', value: 3 }); assert.strictEqual(MA.scene(M.song).shapes[0].pitch, 'PATH'); C.exec('motion.wait'); assert.strictEqual(MA.scene(M.song).shapes[0].keys[0].wait, 1);
    C.exec('motion.track', { value: 1 }); assert.strictEqual(MA.scene(M.song).track, 0); C.exec('motion.bars', { value: 4 }); C.exec('motion.loop'); C.exec('motion.bg', { value: 17 });
    sc = MA.scene(M.song); assert.deepStrictEqual([sc.bars, sc.loop, sc.bg], [4, 0, 17]);
    C.exec('motion.raise', { d: 1 }); assert.deepStrictEqual(MA.scene(M.song).shapes.map(s => s.kind), ['BOX', 'TEXT']); C.exec('motion.del'); assert.deepStrictEqual(MA.scene(M.song).shapes.map(s => s.kind), ['BOX']);
    V.undo(); assert.strictEqual(MA.scene(M.song).shapes.length, 2, 'undone');
    assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song is as its schema says');
    assert.deepStrictEqual(C.argErrors.filter(e => /motion|solid/.test(e)), []);
    C.exec('motion.remove'); assert(!MA.scene(M.song));
  };

  T['motion: SOLID by commands: solids on the same stage and timeline, a spin, the camera and the lights; frames change; polygons are priced against the frame'] = async () => {
    fresh(1);
    C.exec('solid.add', { kind: 'TEAPOT', w: 150, col: 60 }); C.exec('solid.spin', { turns: 1, tip: 20 });
    let sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes[0].keys.map(k => [k.t, k.rx, k.ry]), [[0, 20, 0], [32, 20, 360]]);
    C.exec('motion.set', { key: 'shade', value: 1 }); C.exec('motion.set', { key: 'n', value: 10 }); C.exec('solid.cam', { key: 'pitch', value: 15 }); C.exec('solid.light', { n: 1, key: 'level', value: 40 }); C.exec('solid.amb', { value: 10 });
    sc = MA.scene(M.song); assert.deepStrictEqual([sc.shapes[0].shade, sc.shapes[0].n, sc.cam.pitch, sc.lights[1].level, sc.amb], ['SMOOTH', 10, 15, 40, 10]);
    const a = MA.render(M.song, 1, 0), b = MA.render(M.song, 1, 8); assert(a.tris > 50 && a.pixels > 2000, 'a teapot: ' + a.tris + ' triangles'); assert.notStrictEqual(hash(a.px), hash(b.px), 'it spins');
    C.exec('motion.at', { value: 4 }); const cost = MA.cost(M.song); assert(cost && cost.cost > a.tris * 160 && cost.rate === 30 && cost.bytes > 64000, 'priced: ' + JSON.stringify(cost));
    C.exec('motion.set', { key: 'w', value: 640 }); C.exec('motion.pose', { key: 'z', value: -200 }); C.exec('motion.set', { key: 'n', value: 24 });
    C.exec('solid.add', { kind: 'LETTER', text: 's88' }); C.exec('motion.pose', { key: 'ry', value: 30 }); assert.strictEqual(MA.scene(M.song).shapes[1].text, 'S88');
    assert.strictEqual(C.exec('motion.add', { kind: 'CUBE' }), false, 'MOTION adds flat shapes, SOLID solids'); assert.strictEqual(MA.scene(M.song).shapes.length, 2);
    // the camera keyed (43.34): a key at the start, one at a bar with the camera round and a light moved; between them it tweens; the last key taken away leaves the camera where it was
    assert.strictEqual(C.exec('solid.camEase', { value: 1 }), false, 'no camera keys yet');
    C.exec('motion.at', { value: 0 }); C.exec('solid.camKey'); C.exec('motion.at', { value: 16 }); C.exec('solid.cam', { key: 'yaw', value: 90 }); C.exec('solid.light', { n: 0, key: 'az', value: 60 });
    sc = MA.scene(M.song); assert.deepStrictEqual(sc.camKeys.map(k => [k.t, k.yaw, k.az0]), [[0, 0, -40], [16, 90, 60]]); assert.strictEqual(sc.cam.yaw, 0, 'the scene\'s own camera is as it was');
    C.exec('motion.at', { value: 8 }); assert.strictEqual(C.bind('solid.cam', { key: 'yaw' }).get(), 45, 'half way round at the cursor'); C.exec('solid.camEase', { value: MO.EASES.indexOf('STEP') }); assert.strictEqual(MA.camAt(M.song).yaw, 0, 'a STEP holds');
    assert.notStrictEqual(hash(MA.render(M.song, 1, 4).px), hash(MA.render(M.song, 1, 20).px), 'the camera moved');
    C.exec('motion.at', { value: 16 }); C.exec('solid.camKeyDel'); C.exec('motion.at', { value: 0 }); C.exec('solid.camKeyDel'); sc = MA.scene(M.song); assert(!sc.camKeys && sc.cam.yaw === 0, 'the camera\'s keys gone, the camera as it was at the cursor');
    assert.deepStrictEqual(window.S88Schema.validate(M.song), []); assert.deepStrictEqual(C.argErrors.filter(e => /motion|solid/.test(e)), []);
    C.exec('motion.remove');
  };

  T['motion: a CHART on SOLID: its button adds one; the numbers typed; four styles; GROW keys it a piece at a time; the chip\'s sixteen solids counted a piece each; the lints hold; undo'] = async () => {
    const Doc = window.S88Doc, SO = window.S88Solid; H.page('vid'); fresh(1); C.exec('vid.view', { value: vid.VIEWS.indexOf('SOLID') }); H.frames(2);
    { const u0 = Doc.history.length, h = H.hit('motion.chart'); assert(h, 'SOLID has a CHART button'); H.click(h.x + 5, h.y + 5); H.frames(1); assert.strictEqual(Doc.history.length, u0 + 1, 'one undo step'); }
    let sh = MA.shape(M.song); assert(sh && sh.kind === 'CHART' && sh.chart === 'PIE' && sh.keys[0].rx === 35, 'a pie, tipped toward you'); assert.strictEqual(MA.nameOf(sh), 'PIE CHART');
    C.exec('motion.tab', { key: 'SHAPE' }); lints('SOLID, a pie chart, THE SHAPE');
    for (const id of ['motion.data', 'motion.grow', 'motion.set.chart', 'motion.set.pull', 'motion.pose.g']) assert(H.hit(id), id + ' is there');
    C.exec('solid.data', { value: 'jan 3, feb 5, mar 8' }); sh = MA.shape(M.song); assert.strictEqual(sh.data, 'JAN 3, FEB 5, MAR 8'); assert.strictEqual(MO.chipShapes(MA.scene(M.song)), 3, 'a solid a slice');
    const px = new Set(); for (let k = 0; k < SO.CHARTS.length; ++k) { C.exec('motion.set', { key: 'chart', value: k }); H.frames(1); lints('SOLID, a ' + SO.CHARTS[k] + ' chart');
      const r = MA.render(M.song, 1, 0); assert(r.pixels > 1500 && r.tris > 10 && r.cost < MA.budget(M.song), SO.CHARTS[k] + ': ' + JSON.stringify({ px: r.pixels, tris: r.tris })); px.add(hash(r.px)); }
    assert.strictEqual(px.size, 4, 'four styles, four pictures'); assert.strictEqual(MA.shape(M.song).chart, 'AREA');
    C.exec('motion.set', { key: 'chart', value: 1 }); C.exec('solid.grow', { beats: 4 }); sh = MA.shape(M.song);
    assert.deepStrictEqual(sh.keys.map(k => [k.t, k.g]), [[0, 0], [5, 333], [11, 667], [16, 1000]], 'GROW: a key a bar, over a bar');
    assert(MA.render(M.song, 1, 0).pixels < MA.render(M.song, 1, 8).pixels && MA.render(M.song, 1, 8).pixels < MA.render(M.song, 1, 16).pixels, 'it builds up');
    C.exec('motion.at', { value: 8 }); { const g = MA.poseNow(M.song).g; assert(g > 333 && g < 667, 'GROW between its keys at the cursor: ' + g); } C.exec('motion.pose', { key: 'g', value: 900 }); assert.strictEqual(MA.shape(M.song).keys.find(k => k.t === 8).g, 900, 'a GROW set is a key');
    // sixteen solids: a chart of eight numbers is nine; another pie of four fits, a third does not
    C.exec('solid.data', { value: '1 2 3 4 5 6 7 8' }); assert.strictEqual(MO.chipShapes(MA.scene(M.song)), 9); assert(C.exec('solid.add', { kind: 'CHART' }) !== false); assert.strictEqual(MO.chipShapes(MA.scene(M.song)), 13);
    assert(!C.when('solid.add', { kind: 'CHART' }), 'no room for another'); assert(C.when('solid.add', { kind: 'CUBE' }), 'room for a cube'); assert(!C.when('solid.data', { value: '1 2 3 4 5 6 7 8' }), 'nor for eight slices'); assert(C.when('solid.data', { value: '1 2 3' }), 'fewer is fine');
    const n = Doc.history.length; V.undo(); V.undo(); assert.strictEqual(MA.scene(M.song).shapes.length, 1); assert.strictEqual(MA.scene(M.song).shapes[0].data, 'JAN 3, FEB 5, MAR 8', 'undone'); assert(Doc.history.length < n);
    assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'the song is as its schema says'); assert.deepStrictEqual(C.argErrors.filter(e => /motion|solid/.test(e)), []);
    C.exec('motion.remove'); C.exec('motion.scene', { value: 0 }); C.exec('vid.view', { value: 0 });
  };

  T['motion: on the air: a channel plays the slot the scene draws into; the chip is sent the scene and its time, draws it as the screen does, and the picture changes'] = async () => {
    fresh(0); C.exec('motion.add', { kind: 'BOX', w: 60, h: 60, x: 60, col: 2 }); C.exec('motion.at', { value: 32 }); C.exec('motion.key', { x: 260 }); C.exec('motion.at', { value: 0 });
    C.exec('motion.air', { ch: 0 }); const sc = MA.scene(M.song), c = vid.chan(M.song, 0);
    assert.deepStrictEqual([c.gen, c.clip, c.fader], ['CLIP', sc.slot, 255]); assert.deepStrictEqual(MA.onAir(M.song, sc), [0]);
    const l0 = vid.liveScene(M.song, sc.slot); assert(l0 && l0.list.length > 20 && l0.clip.pal.length === 256 && l0.t === 0, 'a scene list for the slot, and a clip under it for its palette');
    assert.strictEqual(vid.liveScene(M.song, sc.slot).list, l0.list, 'the same list while nothing changes'); assert.strictEqual(vid.liveScene(M.song, (sc.slot + 1) % 8), null);
    assert.strictEqual(MA.render(M.song, 0, 0).px[100 * 320 + 60], 2); C.exec('motion.at', { value: 32 }); const l1 = vid.liveScene(M.song, sc.slot); assert.strictEqual(l1.list, l0.list); assert.strictEqual(l1.t, 32 * 256, 'stopped: the cursor\'s time');
    if (vid.ready()) {
      const X = window.S88Vse; H.page('vid'); C.exec('vid.view', { value: 0 }); for (let i = 1; i < 4; ++i) C.exec('vid.mute', { ch: i }); H.frames(3); vid.step(2); const p0 = vid.checksum();
      const d = X.sceneDraw(sc.slot, l1.t), js = MA.render(M.song, 0, 32); assert(d && d.cost === js.cost && hash(d.px) === hash(js.px), 'the chip draws the scene as the screen does, pixel for pixel: ' + (d && d.cost) + ' / ' + js.cost);
      assert(X.stats().cost >= js.cost, 'the scene\'s cost is in the frame\'s');
      C.exec('motion.at', { value: 0 }); H.frames(2); vid.step(2); assert.notStrictEqual(vid.checksum(), p0, 'the chip\'s picture moved with the scene');
      for (let i = 1; i < 4; ++i) if (vid.chan(M.song, i).mute) C.exec('vid.mute', { ch: i });
    }
    C.exec('motion.remove'); assert.strictEqual(vid.liveScene(M.song, sc.slot), null);
  };
  T['motion: the MOTION and SOLID views draw with their lints holding: no scene, a scene, shapes of every kind, both tabs; a drag on the stage is one key, one undo step; a press on the timeline moves the cursor'] = async () => {
    H.page('vid'); C.exec('motion.scene', { value: 2 }); if (MA.scene(M.song)) C.exec('motion.remove');
    for (const [name, view] of [['MOTION', vid.VIEWS.indexOf('MOTION')], ['SOLID', vid.VIEWS.indexOf('SOLID')]]) {
      C.exec('vid.view', { value: view }); H.frames(2); assert(H.hit('motion.stage') && H.hit('motion.new'), name + ': the stage and NEW SCENE'); lints(name + ', no scene');
    }
    C.exec('vid.view', { value: vid.VIEWS.indexOf('MOTION') }); H.frames(1); { const h = H.hit('motion.new'); H.click(h.x + 5, h.y + 5); } H.frames(1); assert(MA.scene(M.song), 'NEW SCENE made one');
    lints('MOTION, an empty scene');
    for (const kind of MO.KINDS) { const h = H.hit('motion.add.' + kind); assert(h, '+ ' + kind); H.click(h.x + 5, h.y + 5); H.frames(1); C.exec('motion.tab', { key: 'SHAPE' }); lints('MOTION with a ' + kind + ', THE SHAPE'); C.exec('motion.tab', { key: 'SCENE' }); }
    lints('MOTION, THE SCENE'); assert.strictEqual(MA.scene(M.song).shapes.length, MO.KINDS.length);
    // a drag on the stage with MOVE: the picked shape's key at the cursor, one undo step
    C.exec('motion.pick', { value: 1 }); C.exec('motion.tool', { key: 'MOVE' }); C.exec('motion.at', { value: 8 }); H.frames(1);
    const st = H.hit('motion.stage'), at = (x, y) => [st.x + x * st.w / 320, st.y + y * st.h / 200], undo0 = window.S88Doc.history.length;
    { const [x0, y0] = at(100, 100), [x1, y1] = at(200, 50); H.drag(x0, y0, x1, y1, 8); H.frames(1); }
    const k = MA.scene(M.song).shapes[1].keys; assert.deepStrictEqual(k.map(q => q.t), [0, 8]); assert(Math.abs(k[1].x - 200) <= 1 && Math.abs(k[1].y - 50) <= 1, 'the key where the drag ended: ' + k[1].x + ',' + k[1].y);
    assert.strictEqual(window.S88Doc.history.length, undo0 + 1, 'one undo step');
    // PATH: a drag draws the path; DRAW: a polygon's corners
    C.exec('motion.tool', { key: 'PATH' }); H.frames(1); { const [x0, y0] = at(40, 40), [x1, y1] = at(280, 160); H.drag(x0, y0, x1, y1, 8); H.frames(1); }
    assert(MA.scene(M.song).shapes[1].path.length >= 2, 'a path drawn'); C.exec('motion.tab', { key: 'SHAPE' }); lints('MOTION, a shape with a path'); assert(H.hit('motion.pose.p'), 'ALONG PATH is there');
    C.exec('motion.pick', { value: 3 }); C.exec('motion.tool', { key: 'DRAW' }); H.frames(1); { const [x0, y0] = at(140, 80), [x1, y1] = at(200, 130); H.drag(x0, y0, x1, y1, 6); H.frames(1); }
    assert(MA.scene(M.song).shapes[3].pts.length >= 3, 'corners drawn'); C.exec('motion.tool', { key: 'MOVE' });
    // the timeline
    { const tl = H.hit('motion.timeline'); H.click(tl.x + tl.w / 2, tl.y + 3); H.frames(1); assert.strictEqual(MA.at(M.song), 16, 'the cursor at the middle of two bars'); }
    // SOLID: the same scene, the solids to add
    C.exec('vid.view', { value: vid.VIEWS.indexOf('SOLID') }); H.frames(1);
    // the LIBRARY: a folder, a search, a tile clicked is one shape and one undo step; every built-in kind by solid.add
    assert(H.hit('motion.lib') && H.hit('motion.import'), 'LIBRARY and IMPORT'); { const h = H.hit('motion.lib'); H.click(h.x + 5, h.y + 5); } H.frames(2);
    assert(MA.ui(M.song).lib, 'the library is open'); lints('SOLID, the LIBRARY'); assert(H.hit('solid.find') && H.hit('solid.lib.item.0'), 'a search field and tiles');
    for (let f = 0; f < MA.lib.FOLDERS.length; ++f) { C.exec('solid.folder', { value: f }); H.frames(2); assert(H.hit('solid.lib.item.0'), MA.lib.FOLDERS[f] + ': tiles'); }
    lints('SOLID, the LIBRARY, a folder'); C.exec('solid.find', { value: 'horse' }); H.frames(1); assert(MA.libItems().length >= 1 && MA.libItems().every(it => /HORSE/.test((it.name + ' ' + it.tags).toUpperCase())), 'a search');
    { const n0 = MA.scene(M.song).shapes.length, u0 = window.S88Doc.history.length, h = H.hit('solid.lib.item.0'); H.click(h.x + 5, h.y + 5); H.frames(1);
      assert.strictEqual(MA.scene(M.song).shapes.length, n0 + 1, 'a tile added a shape'); assert.strictEqual(window.S88Doc.history.length, u0 + 1, 'one undo step');
      const sh = MA.scene(M.song).shapes[n0]; assert(sh.kind === 'MODEL' && /HORSE/.test(sh.item), 'the item: ' + sh.kind + ' ' + sh.item); assert(!MA.ui(M.song).lib, 'the library closes'); }
    for (const kind of MO.SOLIDS.filter(k => k !== 'MODEL' && k !== 'CHART')) { C.exec('solid.add', { kind }); H.frames(1); C.exec('motion.tab', { key: 'SHAPE' }); lints('SOLID with a ' + kind + ', THE SHAPE'); } // (a CHART, a solid a slice, has its own test)
    MA.importMesh('tri.obj', new TextEncoder().encode('v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n')); H.frames(1);
    assert.strictEqual(MA.scene(M.song).shapes.at(-1).kind, 'MODEL', 'an OBJ imported'); lints('SOLID, an imported mesh');
    C.exec('motion.tab', { key: 'SCENE' }); lints('SOLID, THE SCENE, many shapes'); assert(H.hit('motion.cost'), 'the cost is shown');
    C.exec('motion.layer', { ch: 1 }); lints('MOTION, CHANNEL'); assert(H.hit('motion.layer.rotY') && H.hit('motion.home'), 'CHANNEL: its bars and RESET'); C.exec('motion.tab', { key: 'SCENE' });
    assert.strictEqual(MA.scene(M.song).shapes.length, MO.KINDS.length + MO.SOLIDS.length); C.exec('motion.remove'); // (every kind but CHART, the horse and the import) C.exec('motion.scene', { value: 0 }); C.exec('vid.view', { value: 0 });
  };
  // (Paul: "tons of call stacks messed up when I move sliders on the 3d tool": every bar of both views, both tabs, dragged
  // end to end and back; then every other VID view's, and PAINT's under each of its panels)
  T['motion: every slider of MOTION and SOLID dragged both ways, both tabs; every other VID view\'s and PAINT\'s panels\': no errors, each drag one undo step'] = async () => {
    H.page('vid'); C.exec('motion.scene', { value: 2 }); if (MA.scene(M.song)) C.exec('motion.remove'); C.exec('motion.new', {});
    C.exec('motion.add', { kind: 'TEXT', text: 'hi' }); C.exec('solid.add', { kind: 'TEAPOT' }); C.exec('solid.add', { kind: 'CUBE' });
    const Doc = window.S88Doc, PT = A.paint, err0 = H.errors.length; V.errors.length = 0; let dragged = 0;
    const sweep = (what, only) => { H.frames(2); const ids = K.hits.filter(h => h.kind === 'slider' && h.id && only.test(h.id)).map(h => h.id);
      for (const id of ids) { const h = H.hit(id); if (!h) continue; const y = h.y + h.h / 2, u0 = Doc.history.length;
        H.drag(h.x + 2, y, h.x + h.w - 2, y, 6); H.drag(h.x + h.w - 2, y, h.x + 2, y, 6); dragged++;
        assert(Doc.history.length - u0 <= 2, what + ' ' + id + ': a drag is one undo step, not ' + (Doc.history.length - u0));
        assert.deepStrictEqual(V.errors.concat(H.errors.slice(err0)).map(e => String(e).split('\n')[0]), [], what + ' ' + id); }
      return ids.length; };
    try {
      for (const view of ['MOTION', 'SOLID']) for (const tab of ['SCENE', 'SHAPE', 'CHANNEL']) for (const pk of [0, 1]) {
        C.exec('vid.view', { value: vid.VIEWS.indexOf(view) }); C.exec('motion.pick', { value: pk }); C.exec('motion.tab', { key: tab });
        assert(sweep(view + ' ' + tab, /^motion\./) > 3, view + ' ' + tab + ': sliders to drag');
      }
      for (const view of vid.VIEWS.filter(v => !['MOTION', 'SOLID', 'PAINT', 'BLOCKS'].includes(v))) { C.exec('vid.view', { value: vid.VIEWS.indexOf(view) }); sweep(view, /./); }
      C.exec('vid.view', { value: vid.VIEWS.indexOf('PAINT') });
      for (const p of PT.panels) { C.exec('paint.panel', { key: p.key }); sweep('PAINT ' + p.key, /./); }
      assert(dragged > 40, 'dragged ' + dragged);
    } finally { H.errors.length = err0; C.exec('motion.tab', { key: 'SCENE' }); C.exec('motion.remove'); C.exec('motion.scene', { value: 0 }); C.exec('vid.view', { value: 0 }); }
  };
  // (LO-RES: the two views as rows, with a scene of every kind of shape, scrolled through at every size)
  T['motion: LO-RES MOTION and SOLID, with every kind of shape, at every width and held upright: the lints hold; a tap adds a shape'] = async () => {
    const LO = V.lo, Doc = window.S88Doc, closeAll = () => { K.menu = null; K.dialog = null; K.edit = null; K.drag = null; U.lo.sheet = null; U.lo.tip = null; U.lo.explain = 0; U.lo.numpad = null; U.lo.card = ''; U.lo.view = {}; U.lo.scr = {}; };
    const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true }, h0 = Doc.history.length;
    closeAll(); C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      K.lint.clear(); V.errors.length = 0; const over = [];
      C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'vid' }); C.exec('motion.scene', { value: 3 }); if (MA.scene(M.song)) C.exec('motion.remove');
      for (const v of ['motion', 'solid']) { C.exec('lo.view', { page: 'vid', v }); H.frames(2); assert(H.hit('motion.stage'), v + ': the stage'); }
      C.exec('lo.view', { page: 'vid', v: 'motion' }); C.exec('motion.new', {}); H.frames(2);
      // a tap on a kind adds it
      { const h = K.hits.find(q => q.cmd === 'motion.add' && q.args && q.args.kind === 'BOX'); assert(h, 'BOX is there to tap'); const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); assert.strictEqual(MA.scene(M.song).shapes.length, 1, 'a tap added a box'); }
      C.exec('motion.path', { pts: [[20, 20], [300, 180]] }); C.exec('motion.add', { kind: 'TEXT' }); C.exec('motion.add', { kind: 'SPRITE' }); C.exec('solid.add', { kind: 'LETTER' }); C.exec('solid.add', { kind: 'LATHE' }); C.exec('solid.add', { kind: 'CHART', chart: 'BARS' });
      const grids = LO.WIDTHS.map(w => ({ w, h: 200 })).concat(LO.HEIGHTS.filter(h => h > 200).map(h => ({ w: 320, h })));
      for (const { w, h } of grids.concat([{ w: 0, h: 0 }])) { LO.grid = w ? { w, h, d: 2 } : null;
        for (const [v, id] of [['motion', 'lo.mo'], ['solid', 'lo.so']]) for (let pk = 0; pk < 6; ++pk) { C.exec('lo.view', { page: 'vid', v }); C.exec('motion.pick', { value: pk }); H.frames(1);
          for (let k = 0; k < 40; ++k) { K.overlaps.clear(); H.frames(1); K.overlapCheck().forEach(o => over.push(w + 'x' + h + ' ' + v + ': ' + o)); const st = U.lo.scr[id]; if (!st || st.y >= (st.max || 0)) break; LO.scrollBy(id, 60); }
          U.lo.scr[id] = { y: 0, v: 0, t: 0 }; }
        // the LIBRARY, open: its folder, search and tiles
        C.exec('lo.view', { page: 'vid', v: 'solid' }); C.exec('solid.lib', { on: 1 }); H.frames(1); let tiles = 0;
        for (let k = 0; k < 40; ++k) { K.overlaps.clear(); H.frames(1); tiles += K.hits.filter(q => /^lo\.so\.lib\.\d+$/.test(q.id)).length; K.overlapCheck().forEach(o => over.push(w + 'x' + h + ' LIBRARY: ' + o)); const st = U.lo.scr['lo.so']; if (!st || st.y >= (st.max || 0)) break; LO.scrollBy('lo.so', 400); }
        assert(tiles > 0, w + 'x' + h + ': library tiles'); U.lo.scr['lo.so'] = { y: 0, v: 0, t: 0 }; C.exec('solid.lib', { on: 0 });
        // CHANNEL: a channel moved whole, its bars (from a channel's MOVE)
        C.exec('motion.layer', { ch: 2 }); H.frames(1); K.overlaps.clear(); H.frames(1); K.overlapCheck().forEach(o => over.push(w + 'x' + h + ' CHANNEL: ' + o));
        assert(K.hits.some(q => q.cmd === 'vid.x' && q.args && q.args.ch === 2), 'CHANNEL: channel 3\'s X'); C.exec('motion.tab', { key: 'SCENE' }); }
      // a tap on a library tile adds it
      { C.exec('lo.view', { page: 'vid', v: 'solid' }); C.exec('solid.lib', { on: 1 }); H.frames(2); const n0 = MA.scene(M.song).shapes.length; let h = null;
        for (let k = 0; k < 20 && !(h = K.hits.find(q => q.id === 'lo.so.lib.0')); ++k) { LO.scrollBy('lo.so', 60); H.frames(1); } assert(h, 'a tile to tap');
        const [x, y] = H.center(h); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); assert.strictEqual(MA.scene(M.song).shapes.length, n0 + 1, 'a tap added a solid'); }
      assert.deepStrictEqual(V.errors, [], 'a page threw');
      assert.deepStrictEqual([...K.lint.values()].map(l => l.id + ' "' + l.text + '" ' + l.need + '/' + l.have), [], 'the lints (overflow, bounds, the 26 px target)');
      assert.deepStrictEqual([...new Set(over)], [], 'controls that overlap');
    } finally { LO.grid = null; while (Doc.history.length > h0) V.undo(); closeAll(); C.exec('view.lores', { on: 0 }); C.exec('motion.scene', { value: 0 }); H.frames(2); }
  };
  // the pictures written in SPL (ui/spl/pictures): each run from an empty machine through the app's host, as RUN runs it
  for (const [file, what, solid] of [['title', 'a moving title', false], ['solid', 'a spinning solid', true], ['chart', 'a business chart that builds up', true]])
    T['motion: ' + what + ' in SPL (ui/spl/pictures/' + file + '.spl), from an empty machine: it runs, a channel plays it, its frames change over time within the frame budget'] = async () => {
      const fs = require('fs'), path = require('path'), start = V.clone(M.song);
      try {
        await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
        const r = await window.S88Spl.run(fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'spl', 'pictures', file + '.spl'), 'utf8'), A.splHost);
        assert(r.ok, file + '.spl, line ' + r.line + ': ' + r.error);
        const sc = MA.scenes(M.song).find(Boolean); assert(sc && sc.shapes.length >= 3, 'a scene with its shapes');
        assert.strictEqual(sc.shapes.some(sh => MO.isSolid(sh.kind)), solid); assert.deepStrictEqual(MA.onAir(M.song, sc), [0], 'on channel 1');
        const k = MA.scenes(M.song).indexOf(sc), fr = [0, 4, 8, 12, 16, 20, 24, 28].map(t => MA.render(M.song, k, t));
        assert.strictEqual(new Set(fr.map(f => hash(f.px))).size, fr.length, 'eight frames over the two bars, each its own');
        for (const f of fr) assert(f.pixels > 0 && f.cost < MA.budget(M.song), 'a frame costs ' + f.cost + ' cycles of ' + MA.budget(M.song));
        if (solid) assert(Math.max(...fr.map(f => f.tris)) > 100, 'polygons drawn: ' + fr.map(f => f.tris));
        // and the source: the slot's frame at the cursor, another when the cursor moves
        C.exec('motion.scene', { value: k }); C.exec('motion.at', { value: 0 }); const l0 = vid.liveScene(M.song, sc.slot); C.exec('motion.at', { value: 12 }); const l1 = vid.liveScene(M.song, sc.slot);
        assert(l0 && l1 && l0.t === 0 && l1.t === 12 * 256, 'the chip is given the time the cursor is at');
      } finally { A.setSong(start); H.frames(1); }
    };
  return T;
};
