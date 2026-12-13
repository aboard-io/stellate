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
    C.exec('motion.add', { kind: 'TEXT', text: 'Tonight', y: 60, col: 5 }); C.exec('motion.add', { kind: 'BOX', w: 40, h: 20, x: 40, y: 150 });
    let sc = MA.scene(M.song); assert.deepStrictEqual(sc.shapes.map(s => s.kind), ['TEXT', 'BOX']); assert.strictEqual(sc.shapes[0].text, 'Tonight', 'editable captions preserve typed case'); assert.strictEqual(MA.sel(M.song), 1, 'the new shape is picked');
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
  T['motion: picture draft leaves an occupied scene, the cursor and undo history untouched'] = async () => {
    const start = V.clone(M.song), saved = {...U.spl}, tool=U.design.tool, old={...MA.ui()};
    try {
      assert(!A.pictureScript('song.init\nmotion.new'));
      assert(!A.splOpenHint('songs/film','song.init\nmotion.new').includes('Preview'));
      fresh(1); C.exec('motion.add',{kind:'BOX'}); C.exec('motion.at',{value:3});
      const k=MA.scene(M.song).slot;
      const invalid=await MA.draft('motion.new palette=[[1,16,0,0]]',M.song,2);
      assert(!invalid.result.ok && invalid.result.error.includes('15'));
      const occupied=await MA.draft('motion.new slot='+k+' palette=[[1,0,0,0]]',M.song,2);
      assert(!occupied.result.ok && occupied.result.error.includes('UNUSED SLOT'));
      const before=JSON.stringify(M.song), cursor={...MA.ui()}, n=window.S88Doc.history.length;
      H.page('design'); await A.splOpen('pictures/title');
      lints('picture source'); assert(H.hit('sp.picture'));
      await C.exec('spl.picture',{});
      const d=A.pictureDraft(); assert(d && !d.error,d?.error);
      lints('picture preview'); assert(H.hit('sp.picture.time'));
      await C.exec('spl.picture',{at:12}); assert(!d.playing && d.at===12);
      H.frames(2); assert.strictEqual(d.at,12);
      C.exec('spl.text',{value:'motion.new\nsong.bpm value=70'});
      assert(!A.pictureDraft());
      await C.exec('spl.picture',{}); assert(A.pictureDraft()?.error);
      assert.strictEqual(JSON.stringify(M.song),before);
      assert.deepStrictEqual(MA.ui(),cursor); assert.strictEqual(window.S88Doc.history.length,n);
    } finally { A.setSong(start); Object.assign(MA.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['motion: type into a picture, cancel, fit the ribbon, reopen the disk and undo an update'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, old={...MA.ui()}, Doc=window.S88Doc;
    const type=(id,value,finish='Enter')=>{
      H.wait(500); H.frames(2); H.clickId(id); H.key('a',{metaKey:true}); H.type(value); H.key(finish);
    };
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); C.exec('motion.scene',{value:0});
      const {src}=await A.splOpen('pictures/tv-lower-third'), base=M.song,n=Doc.history.length;
      await C.exec('spl.picture',{}); await C.exec('spl.picture',{at:24}); lints('caption panel');
      const field='sp.picture.control.name', d=A.pictureDraft();
      type(field,'IGNORE','Escape'); assert.strictEqual(A.pictureDraft(),d);
      const name='WILLIAM MONTGOMERY';
      type(field,name); assert(await H.until(()=>A.panelControl('name')?.value===name));
      const draft=A.pictureDraft(); assert(!draft.playing && draft.at===24);
      const heading=MA.scene(draft.song,0).shapes.find(sh=>sh.text===name);
      assert(heading); const points=MO.local(heading).flat();
      assert(points.length && points.every(([x])=>Math.abs(x)<=heading.fit/2+1e-6));
      for (const value of ['x'.repeat(25),'a\nb']) {
        await C.exec('spl.field',{key:'name',value}); assert.strictEqual(A.pictureDraft(),draft);
      }
      const place='Studio "A"';
      type('sp.picture.control.place',place); assert.strictEqual(U.spl.src,src);
      assert.strictEqual(M.song,base); assert.strictEqual(Doc.history.length,n);
      const r=await A.splRun(src); assert(r.ok,r.error); assert.strictEqual(Doc.history.length,n+1);
      assert.strictEqual(MA.scene(M.song).shapes.find(sh=>sh.text===place).fit,124);
      assert(A.hasSavedVideo()); lints('Caption saved'); assert(H.hit('sp.video'));
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      const prior=M.song, slot=MA.scene(M.song).slot;
      await C.exec('spl.video',{}); H.frames(2);
      assert.strictEqual(U.page,'vid'); assert.strictEqual(vid.VIEWS[vid.ui().view],'TIMELINE');
      if (vid.appearances(M.song,slot).length) assert.strictEqual(vid.pictureAt(M.song,vid.ui().sel,0).clip,slot);
      else assert.strictEqual(vid.loopPreview().scene.slot,slot);
      assert.strictEqual(M.song,prior); assert.strictEqual(Doc.history.length,n+1);
      vid.stopPreview();
      const disk=await H.L.songPNG('CAPTION');
      A.setSong(await H.L.songFromPNG(disk)); C.exec('motion.scene',{value:0});
      const kept=V.clone(M.song); C.exec('spl.text',{value:'# Leave this alone'});
      H.page('vid'); C.exec('vid.view',{value:vid.VIEWS.indexOf('MOTION')}); C.exec('motion.tab',{key:'SCENE'});
      await C.exec('spl.picture',{scene:'open'}); lints('reopened caption');
      assert.strictEqual(A.panelControl('place',true).value,place);
      type('motion.control.place','East Room');
      assert(await H.until(()=>A.panelControl('place',true)?.value==='East Room'));
      assert.deepStrictEqual(M.song,kept); await C.exec('spl.picture',{scene:'apply'});
      assert(MA.scene(M.song).shapes.some(sh=>sh.text==='East Room')); assert.strictEqual(U.spl.src,'# Leave this alone');
      V.undo(); assert.deepStrictEqual(M.song,kept);
    } finally { K.cancelEdit(); A.closeSceneDraft(); V.setSong(start); Object.assign(U.spl,saved); Object.assign(MA.ui(),old); U.design.tool=tool; H.frames(1); }
  };
  T['motion: named choices change type in a paused preview, save the index and reopen locally'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, old={...MA.ui()}, Doc=window.S88Doc;
    const choose=(id,i)=>{
      H.frames(2); H.clickId(id); H.frames(2);
      assert.deepStrictEqual(K.menu.opts,['NEWS','TECHNO','ROUND','SPORT']);
      H.click(...H.center(K.hits.find(h=>h.menuItem===i))); H.frames(2);
    };
    const frame=s=>hash(MA.render(s,0,24).px);
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('motion.scene',{value:0});
      const {src}=await A.splOpen('pictures/tv-news'), base=M.song, n=Doc.history.length;
      await C.exec('spl.picture',{}); await C.exec('spl.picture',{at:24});
      lints('news controls'); const first=frame(A.pictureDraft().song);
      choose('sp.picture.control.face',3);
      assert(await H.until(()=>A.panelControl('face')?.value===3));
      const draft=A.pictureDraft(); assert(!draft.playing && draft.at===24);
      const sport=frame(draft.song); assert.notStrictEqual(first,sport);
      await C.exec('spl.control',{key:'face',value:4});
      assert.strictEqual(A.pictureDraft(),draft); assert.strictEqual(M.song,base);
      assert((await A.splRun(src)).ok); assert.strictEqual(frame(M.song),sport);
      assert.strictEqual(Doc.history.length,n+1);
      assert.deepStrictEqual(MA.scene(M.song).panel.controls.at(-1),{key:'face',value:3});
      C.exec('spl.text',{value:'# Keep my draft'}); H.page('vid');
      C.exec('vid.view',{value:vid.VIEWS.indexOf('MOTION')}); C.exec('motion.tab',{key:'SCENE'});
      await C.exec('spl.picture',{scene:'open'}); lints('news in Motion');
      assert.strictEqual(A.panelControl('face',true).value,3);
      choose('motion.control.face',0);
      assert(await H.until(()=>A.panelControl('face',true)?.value===0));
      assert.strictEqual(frame(M.song),sport); assert.strictEqual(frame(A.sceneDraft().song),first);
      await C.exec('spl.picture',{scene:'apply'});
      assert.strictEqual(frame(M.song),first); assert.strictEqual(U.spl.src,'# Keep my draft');
      V.undo(); assert.strictEqual(frame(M.song),sport); V.undo(); assert.deepStrictEqual(M.song,base);
    } finally { K.menu=null; A.closeSceneDraft(); V.setSong(start); Object.assign(U.spl,saved); Object.assign(MA.ui(),old); U.design.tool=tool; H.frames(1); }
  };
  T['motion: live SPL controls update a paused picture and apply its exact settings in one undo'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, old={...MA.ui()}, Doc=window.S88Doc;
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('motion.scene',{value:0});
      const {src}=await A.splOpen('pictures/pulse'), base=M.song, n=Doc.history.length;
      assert(!A.hasPanel());
      await C.exec('spl.picture',{});
      await C.exec('spl.picture',{at:4});
      const initial=A.pictureDraft();
      assert.deepStrictEqual(initial.widgets.map(w=>w.value),[1,24,8]);
      lints('picture controls'); assert(H.hit('sp.picture.control.dot'));
      const adjust=(key,value)=>C.exec('spl.control',{key,value});
      await Promise.all([adjust('dot',32),adjust('bars',2),adjust('dot',76),adjust('tint',15)]);
      await adjust('bars',99);
      const d=A.pictureDraft(), scene=MA.scene(d.song,0);
      assert(!d.playing && d.at===4 && scene.bars===2);
      assert.strictEqual(MA.palOf(d.song,scene)[4],0xff4);
      assert.strictEqual(scene.shapes.find(sh=>sh.kind==='OVAL').w,76);
      assert.notStrictEqual(hash(MA.render(initial.song,0,4).px),hash(MA.render(d.song,0,4).px));
      assert.strictEqual(M.song,base); assert.strictEqual(Doc.history.length,n);
      assert.strictEqual(U.spl.src,src);
      const result=await A.splRun(src); assert(result.ok,result.error);
      assert.deepStrictEqual(M.song.video,d.song.video);
      assert.strictEqual(Doc.history.length,n+1); assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      const again=await A.splRun(src); assert(!again.ok && /empty scene/.test(again.error));
      V.undo(); assert.deepStrictEqual(M.song,base);
      const bad=src.replace('[span, dot, tint]','[span, dot, dot]');
      C.exec('spl.text',{value:bad});
      const rejected=await A.splRun(bad);
      assert(!rejected.ok && /distinct key/.test(rejected.error));
      assert.deepStrictEqual(M.song,base);
      C.exec('spl.text',{value:src});
      const work=C.exec('spl.picture',{});
      C.exec('spl.text',{value:'motion.new'});
      await work; assert(!A.pictureDraft());
    } finally { A.setSong(start); Object.assign(MA.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['motion: the SPL beat switches control only the chosen lifts and survive Run and Undo'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, old={...MA.ui()}, Doc=window.S88Doc;
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design');
      C.exec('motion.scene',{value:0});
      const {src}=await A.splOpen('pictures/80-levels'), base=M.song, count=Doc.history.length;
      await C.exec('spl.picture',{});
      await C.exec('spl.picture',{at:8});
      const first=A.pictureDraft();
      assert(first && !first.error, first?.error);
      lints('beat switches'); assert(H.hit('sp.picture.control.beats.7'));
      const tap=value=>C.exec('spl.control',{key:'beats',value});
      await Promise.all([0,2,4,6,3,3,8,-1].map(tap));
      const d=A.pictureDraft();
      assert.deepStrictEqual(d.widgets[0].value,[0,1,0,1,0,1,0,1]);
      assert(!d.playing && d.at===8);
      const frame=(song,t)=>hash(MA.render(song,0,t).px);
      for (let t=0;t<32;t+=4) assert.strictEqual(frame(d.song,t)===frame(first.song,t),t%8===4,'pose '+t);
      assert.strictEqual(frame(d.song,0),frame(d.song,32));
      assert.strictEqual(M.song,base); assert.strictEqual(Doc.history.length,count);
      const run=await A.splRun(src); assert(run.ok,run.error);
      assert.deepStrictEqual(M.song.video,d.song.video);
      assert.strictEqual(Doc.history.length,count+1);
      V.undo(); assert.deepStrictEqual(M.song,base);
      const bad=await MA.draft(src.replace('[1,1,1,1,1,1,1,1]','[2,1,1,1,1,1,1,1]'),base,0);
      assert(!bad.result.ok && /Lift on beats.*zeroes or ones/.test(bad.result.error));
      assert.strictEqual(bad.result.line,src.split('\n').findIndex(line=>line.includes('steps("beats"'))+1);
    } finally { A.setSong(start); Object.assign(MA.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['motion: local picture controls leave Design alone, protect hand edits and commit once'] = async () => {
    const before=V.clone(M.song), old={...MA.ui()}, saved={...U.spl}, Doc=window.S88Doc;
    const local=scene=>C.exec('spl.picture',{scene});
    try {
      await C.exec('song.init',{}, {confirmed:true}); C.exec('motion.scene',{value:0});
      const {src}=await A.splOpen('pictures/80-levels');
      assert((await A.splRun(src)).ok);
      C.exec('spl.text',{value:'# My unfinished program'});
      const text=V.clone(U.spl), base=V.clone(M.song), n=Doc.history.length;
      H.page('vid'); C.exec('vid.view',{value:vid.VIEWS.indexOf('MOTION')}); C.exec('motion.tab',{key:'SCENE'});
      lints('a saved panel'); H.clickId('motion.controls');
      assert(await H.until(()=>A.sceneDraft()?.widgets.length)); lints('local controls');
      H.clickId('motion.play'); assert(await H.until(()=>!A.sceneDraft()?.playing));
      assert(H.hit('motion.seek'));
      await C.exec('spl.picture',{scene:'play',at:12}); assert.strictEqual(A.sceneDraft().at,12);
      H.clickId('motion.control.beats.0'); H.clickId('motion.control.beats.2');
      assert(await H.until(()=>A.sceneDraft()?.widgets[0].value[2]===0));
      assert.strictEqual(A.sceneDraft().at,12); assert(!A.sceneDraft().playing);
      assert.deepStrictEqual(A.sceneDraft().widgets[0].value,[0,1,0,1,1,1,1,1]);
      assert.deepStrictEqual(M.song,base); assert.strictEqual(Doc.history.length,n);
      H.clickId('motion.cancel'); assert(!A.sceneDraft()); assert.deepStrictEqual(M.song,base);
      await local('open');
      const change=C.exec('spl.control',{scene:true,key:'rise',value:36});
      await local('apply'); await change;
      assert(!A.sceneDraft()); assert.strictEqual(Doc.history.length,n+1);
      assert.strictEqual(MA.scene(M.song).panel.controls.find(o=>o.key==='rise').value,36);
      assert.deepStrictEqual(M.song.video.channels,base.video.channels);
      V.undo(); assert.deepStrictEqual(M.song,base);
      const opening=local('open'); C.exec('motion.scene',{value:1}); C.exec('motion.scene',{value:0});
      await opening; assert(!A.sceneDraft(),'late loads stay closed');
      C.exec('motion.del',{}); const drawn=V.clone(M.song);
      await local('open'); assert(!A.sceneDraft(),'a hand edit blocks rebuilding');
      assert.deepStrictEqual(M.song,drawn); assert.deepStrictEqual(U.spl,text);
    } finally { A.closeSceneDraft(); V.setSong(before); Object.assign(MA.ui(),old); Object.assign(U.spl,saved); H.frames(1); }
  };
  T['motion: reopen saved picture controls, keep Paint and routing, protect hand edits'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, old={...MA.ui()}, Doc=window.S88Doc;
    const adjust=(key,value)=>C.exec('spl.control',{key,value});
    const reopen=async()=>{
      await C.exec('spl.open',{name:'pictures/current',preview:true});
      const d=A.pictureDraft(); assert(d && d.revision && !d.error,d?.error || 'no revision'); return d;
    };
    try {
      await C.exec('song.init',{}, {confirmed:true}); H.page('design'); C.exec('motion.scene',{value:0});
      const {src}=await A.splOpen('pictures/pulse');
      await C.exec('spl.picture',{}); await adjust('dot',57); await adjust('tint',12);
      const run=await A.splRun(src); assert(run.ok,run.error);
      const sc=MA.scene(M.song), slot=sc.slot;
      assert.strictEqual(sc.panel.src,src);
      assert.deepStrictEqual(sc.panel.controls.map(o=>o.value),[1,57,12]);
      const ink=new Uint8Array(64000); ink[0]=7;
      Doc.dispatch(A.paint.putOps(M.song,slot,0,ink));
      const pal=MA.palOf(M.song,sc).slice(); pal[2]=0xabc;
      Doc.dispatch(A.paint.palOps(M.song,pal,slot));
      C.exec('motion.air',{ch:2});
      C.exec('spl.text',{value:''});
      const disk=await H.L.songPNG('FOUR CORNERS');
      const savedSong=await H.L.songFromPNG(disk);
      A.setSong(savedSong); C.exec('motion.scene',{value:0});
      assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
      assert.strictEqual(M.song.name,'FOUR CORNERS');
      assert(!A.pictureDraft() && !U.spl.src);
      H.page('vid'); C.exec('vid.view',{value:vid.VIEWS.indexOf('MOTION')}); H.frames(2);
      lints('reopen from Motion'); assert(H.hit('motion.script'));
      const base=V.clone(M.song), n=Doc.history.length;
      H.clickId('motion.script'); assert(await H.until(()=>A.pictureDraft()?.revision));
      const d=A.pictureDraft();
      assert(!d.revision.changed); assert.strictEqual(d.src,src);
      assert.deepStrictEqual(d.widgets.map(w=>w.value),[1,57,12]);
      lints('picture update'); assert(H.hit('sp.run'));
      await adjust('tint',5); await adjust('dot',36);
      assert.deepStrictEqual(M.song,base);
      const update=await A.splRun(src); assert(update.ok,update.error);
      assert.strictEqual(Doc.history.length,n+1);
      assert.strictEqual(MA.scene(M.song).slot,slot);
      assert.deepStrictEqual(M.song.video.channels,base.video.channels);
      pal[4]=0xf54;
      const clips=V.clone(base.video.clips); clips[slot].pal=pal;
      assert.deepStrictEqual(M.song.video.clips,clips);
      assert.deepStrictEqual(MA.scene(M.song).panel.controls.map(o=>o.value),[1,36,5]);
      await adjust('tint',12); assert((await A.splRun(src)).ok);
      assert.strictEqual(MA.palOf(M.song,sc)[4],0xfc4);
      V.undo(); V.undo(); assert.deepStrictEqual(M.song,base);
      C.exec('motion.add',{kind:'BOX'}); const hand=V.clone(M.song);
      assert((await reopen()).revision.changed);
      await adjust('dot',22);
      const refused=await A.splRun(src); assert(!refused.ok && /other edits/.test(refused.error));
      assert.deepStrictEqual(M.song,hand);
      H.frames(2); H.clickId('sp.run');
      assert(await H.until(()=>A.pictureDraft()?.k===1),'copy previews in the first empty scene');
      const copy=A.pictureDraft();
      assert(!copy.revision && copy.widgets[1].value===22);
      assert.deepStrictEqual(M.song,hand);
      assert((await A.splRun(src)).ok);
      assert.deepStrictEqual(MA.scene(M.song,0),MA.scene(hand,0));
      assert.strictEqual(MA.scene(M.song,1).panel.controls[1].value,22);
      V.undo(); assert.deepStrictEqual(M.song,hand);
    } finally { A.setSong(start); Object.assign(MA.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['motion: picture strip and timeline share SPL titles, routes and cached poses'] = async () => {
    const start=V.clone(M.song), saved={...U.spl}, old={...MA.ui()}, tool=U.design.tool;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      const names=['coast','city','radar','tunnel'];
      for (const [k,name] of names.entries()) {
        C.exec('motion.scene',{value:k});
        const {src}=await A.splOpen('pictures/80-'+name);
        const run=await A.splRun(src); assert(run.ok,run.error);
      }
      C.exec('motion.scene',{value:0}); C.exec('motion.air',{ch:0}); C.exec('motion.air',{ch:2});
      const base=V.clone(M.song), n=window.S88Doc.history.length;
      H.page('vid'); C.exec('vid.view',{value:vid.VIEWS.indexOf('MOTION')}); H.frames(2);
      const labels=['PACIFIC 88','LAST TRAIN','NIGHT WATCH','HYPERSPACE'];
      const options=C.bind('motion.scene',{}).opts;
      assert.deepStrictEqual(options.slice(0,4),labels.map((title,k)=>(k+1)+'  '+title));
      assert.strictEqual(options[4],'5  EMPTY');
      lints('picture strip');
      labels.forEach((name,k)=>assert(H.hit('motion.scene.'+k).tip.includes(name)));
      assert(H.hit('motion.scene.0').tip.includes('LAYERS 1 3'));
      assert(H.hit('motion.scene.2').tip.includes('NO LAYER'));
      const first=V.sceneStill(M.song,0,8);
      C.exec('motion.tab',{key:'CHANNEL'}); H.frames(2); H.clickId('motion.scene.2'); H.frames(2);
      assert.strictEqual(MA.ui().scene,2); assert.strictEqual(MA.tabNow(M.song),'SCENE');
      assert.strictEqual(V.sceneStill(M.song,0,8),first);
      assert.deepStrictEqual(M.song,base); assert.strictEqual(window.S88Doc.history.length,n);
      H.clickId('motion.default'); H.frames(1);
      const menu=H.K.menu, firstLayer=menu.opts.findIndex(it=>it.cmd==='motion.air' && it.args.ch===0);
      assert(firstLayer>=0); H.K.menu=null; menu.set(firstLayer); H.frames(2);
      assert.strictEqual(MA.sceneRoute(M.song,2),'LAYER 1');
      assert.strictEqual(MA.sceneRoute(M.song,0),'LAYER 3');
      C.exec('vid.view',{value:vid.VIEWS.indexOf('TIMELINE')}); H.frames(2);
      H.clickId('vid.tl.ch0'); H.frames(2);
      assert(H.hit('vid.tl.edit0').tip.includes('NIGHT WATCH'));
      assert(H.texts.some(t=>t.s.includes('NIGHT WATCH')));
      H.clickId('vid.tl.frame2'); H.frames(2);
      assert.strictEqual(MA.at(M.song),16);
      assert.strictEqual(MA.ui().scene,2);
      V.undo(); assert.deepStrictEqual(M.song,base);
      C.exec('motion.slot',{value:MA.scene(M.song,0).slot});
      assert.strictEqual(MA.sceneRoute(M.song,2),'SLOT BUSY');
      assert.deepStrictEqual(MA.onAir(M.song,MA.scene(M.song,2)),[]);
      lints('shared clip slot');
      assert(!C.can('motion.air',{ch:0}));
      assert(C.whyNot('motion.air',{ch:0}).includes('Plays Into'));
      V.undo(); H.frames(2); assert(C.can('motion.air',{ch:0}));
    } finally { A.setSong(start); Object.assign(MA.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  T['motion: cartridge text follows keys, palette and cartridge changes without consuming a sprite slot'] = async () => {
    vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
    await vid.load();
    const chip=await window.S88Vse.independent(), cart=vid.cartIn(), disk=vid.diskIn();
    chip.start(30,0);
    try {
      vid.setCart(true); vid.setDisk(true);
      const base={...M.song,video:vid.defVideo()};
      const src='motion.new bars=2 palette=[[1,0,0,2],[2,15,15,15]]\nmotion.bg value=1\n'+
        'motion.add kind="TEXT" font="SCRIPT" text="Late Show" h=24 col=2\n'+
        'motion.at value=16\nmotion.key x=90 y=73 r=35 s=56\nmotion.air ch=0';
      const draft=await MA.draft(src,base,0); assert(draft.result.ok,draft.result.error);
      const song=draft.song, sc=MA.scene(song,0);
      assert.strictEqual(sc.shapes[0].text,'Late Show');
      const narrow={...sc.shapes[0],text:'W'.repeat(24),fit:24};
      const mask=MA.typeOptions(song,sc).mask(narrow);
      assert.strictEqual(mask.w,24);
      assert(mask.bytes.slice(1024).some((v,i)=>v && i%24===23),'the end of a fitted line still has ink');
      const tight={...sc,shapes:[narrow]}, song2=V.clone(song);
      Object.assign(MA.scene(song2,0),tight);
      assert(chip.scene(sc.slot,vid.liveScene(song2,sc.slot).list));
      assert.deepStrictEqual(chip.sceneDraw(sc.slot,0).px,MA.render(song2,0,0).px);
      assert.strictEqual(vid.clips(song).filter(Boolean).length,1);
      const encoded=vid.liveScene(song,sc.slot).list;
      assert(chip.scene(sc.slot,encoded));
      for (const t of [0,3.25,8,16]) {
        const f=MA.render(song,0,t), live=chip.sceneDraw(sc.slot,t*256);
        assert.strictEqual(hash(live.px),hash(f.px)); assert.strictEqual(live.cost,f.cost);
        assert(f.px.includes(2) && new Set(f.px).size>2,'antialiased edges');
      }
      const full=hash(MA.render(song,0,0).px);
      vid.setCart(false);
      assert.deepStrictEqual(vid.cartMissing(song),['SCRIPT']);
      const fallback=await MA.draft(src.replace('SCRIPT','SANS'),base,0);
      assert.strictEqual(hash(MA.render(song,0,0).px),hash(MA.render(fallback.song,0,0).px));
      assert.notStrictEqual(hash(MA.render(song,0,0).px),full);
      vid.setCart(true);
      assert.strictEqual(hash(MA.render(song,0,0).px),full);
      const block=await MA.draft(src.replace('SCRIPT','BLOCK'),base,0);
      vid.setDisk(false); assert(vid.diskMissing(block.song).includes('BLOCK'));
      const bad=encoded.slice(); bad[bad.length-1]=255;
      assert(!MO.decode(bad) && !chip.scene(sc.slot,bad),'invalid coverage refused');
      assert(!(await MA.draft(src.replace('SCRIPT','NOTAFONT'),base,0)).result.ok);
    } finally { vid.setCart(cart); vid.setDisk(disk); }
  };
  T['motion: broadcast type keeps the counters open and reaches the chip as one polygon per letter'] = async () => {
    vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
    const chip=await window.S88Vse.independent();
    chip.start(30,0);
    for (const face of [1,2]) {
      const extra = '&"()=_;#%ÁÉÍÓÚÝĆŃŚŹÀÈÌÒÙÂÊÎÔÛÄËÏÖÜŸÃÑÕČĎĚŇŘŠŤŽÅŮÇŞ';
      const outline = text => MO.local(MO.defShape('TEXT',{text,face,h:24}));
      assert.deepStrictEqual(outline('“Été” — Zoë'),outline('"E\u0301TÉ" - ZOË'));
      assert.deepStrictEqual(outline('★'),outline('?'));
      for (const text of MO.GLYPHS + extra) {
        const sc=MO.defScene(), sh=MO.defShape('TEXT',{text,face,h:24});
        sc.shapes.push(sh);
        assert.strictEqual(MO.local(sh).length,1,text);
        if (extra.includes(text)) assert.notDeepStrictEqual(outline(text),outline('?'),text);
        assert(chip.scene(0,MO.encode(sc)));
        const f=chip.sceneDraw(0,0);
        assert(f && f.px.some(Boolean),text);
        assert.strictEqual(hash(f.px),hash(MO.render(sc,0).px),text);
        if (text==='8') {
          for (const y of [95,105]) assert.strictEqual(f.px[y*320+160],0);
          assert(f.px[100*320+160]);
        }
      }
    }
  };
  T['motion: cartridge captions and both title lines fold accents before the chip counts letters'] = async () => {
    vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
    const chip=await window.S88Vse.independent();
    chip.start(30,0);
    const mask = s => chip.type(0,18,s).mask;
    assert.deepStrictEqual(mask('ÉTÉ “Zoë” — São ★'),mask('ETE "Zoe" - Sao ?'));
    const title = (a,b,n) => {
      chip.start(30,0);
      chip.title(a,b,n,128,0);
      assert(chip.tick());
      return hash(chip.rgba(true));
    };
    const normal=title('ETE','Zoe',2);
    assert.strictEqual(title('E\u0301TÉ','Zoë',3),normal);
    assert.notStrictEqual(title('ETE','Zoe',3),normal);
    assert.notStrictEqual(title('ETE','',2),normal);
  };
  T['motion: broadcast lower third keys over a moving picture and leaves the background alone'] = async () => {
    const before=V.clone(M.song), saved={...U.spl}, tool=U.design.tool, old={...MA.ui()}, Doc=window.S88Doc;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      await vid.load(); await C.exec('song.init',{}, {confirmed:true});
      C.exec('motion.scene',{value:0});
      Doc.dispatch(vid.ops(M.song,0,'blend','ADD'));
      Doc.dispatch(vid.ops(M.song,0,'mute',1));
      const start=JSON.stringify(M.song);
      const frame=()=>{vid.restart();vid.step(1);return vid.rgba().slice();};
      const smooth=frame();
      Doc.dispatch(vid.masterOps(M.song,'aa','OFF'));
      const bg=frame(), {src}=await A.splOpen('pictures/tv-lower-third');
      const r=await A.splRun(src); assert(r.ok,r.error);
      C.exec('motion.at',{value:24});
      const title=frame(), mask=MA.render(M.song,0,24).px;
      let visible=0;
      for (let i=0;i<mask.length;i++) {
        if (mask[i]) {visible++;continue;}
        for(let j=0;j<3;j++) assert.strictEqual(title[i*4+j],bg[i*4+j],'transparent pixel '+i);
      }
      assert(visible>8500 && visible<14000);
      assert.notStrictEqual(hash(title),hash(bg));
      Doc.dispatch(vid.masterOps(M.song,'aa','LOW'));
      const filtered=frame();
      for (let i=0;i<mask.length;i++) {
        if (mask[i] || mask[i-320] || mask[i+320] || mask[i-1] || mask[i+1]) continue;
        for (let j=0;j<3;j++) assert.strictEqual(filtered[i*4+j],smooth[i*4+j],'outside the antialias filter at '+i);
      }
      Doc.undo(); Doc.undo(); Doc.undo(); assert.strictEqual(JSON.stringify(M.song),start);
    } finally { V.setSong(before); Object.assign(MA.ui(),old); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };

  T['motion: gallery pages follow the SPL collection and wrap in both directions'] = async () => {
    const before=M.song, old={...MA.ui()}, view=U.vid.view;
    try {
      await C.exec('song.init',{}, {confirmed:true});
      H.page('vid'); C.exec('vid.view',{value:vid.VIEWS.indexOf('MOTION')});
      C.exec('motion.tab',{key:'SCENE'}); H.frames(2);
      const shown=()=>K.hits.filter(h=>h.id?.startsWith('motion.loop.')).map(h=>h.args.name);
      const first=shown(), song=JSON.stringify(M.song);
      const seen=new Set(first);
      do {
        H.clickId('motion.gallery.1'); H.frames(2);
        lints('picture gallery');
        const names=shown(); assert(names.length && names.length<=12);
        assert.strictEqual(new Set(names.map(n=>A.splMetadata[n].gallery)).size,1);
        assert(names.includes(H.hit('motion.preview').args.name),'large preview follows the page');
        if (names[0]===first[0]) break;
        for (const n of names) { assert(!seen.has(n)); seen.add(n); }
      } while(true);
      assert.deepStrictEqual(seen,new Set(A.pictureLoops()));
      H.clickId('motion.gallery.-1'); H.frames(2); assert(!shown().includes(first[0]));
      H.clickId('motion.gallery.1'); H.frames(2); assert.deepStrictEqual(shown(),first);
      assert.strictEqual(JSON.stringify(M.song),song);
    } finally { V.setSong(before); Object.assign(MA.ui(),old); C.exec('vid.view',{value:view}); H.frames(1); }
  };
  T['motion: gallery loops fit the chip, match their SPL preview and leave the song alone'] = async () => {
    const before=V.clone(M.song), saved={...U.spl}, tool=U.design.tool;
    try {
      vid.useFactory(require('../../ui/vse88.js')); vid.wasmBinary=require('fs').readFileSync(require.resolve('../../ui/vse88.wasm'));
      const chip=await window.S88Vse.independent();
      chip.start(30,0);
      await C.exec('song.init',{}, {confirmed:true});
      const song=JSON.stringify(M.song), files=A.splFiles.pictures.filter(n=>A.splMetadata['pictures/'+n]?.gallery);
      assert(files.length>=16 && files.includes('pendulum'));
      const items=A.splOpenItems(()=>{},'pictures').filter(i=>i.args?.preview);
      assert.deepStrictEqual(items.map(i=>i.args.name),A.pictureLoops());
      const failures=[], images=new Set();
      for (const file of files) {
        const {src}=await A.splOpen('pictures/'+file);
        const draft=await MA.draft(src,M.song,0);
        const {result,song:s}=draft;
        if (!result.ok) { failures.push(file+' line '+result.line+' '+result.error);continue; }
        const sc=MA.scene(s,0), frames=Array.from({length:16},(_,i)=>MA.render(s,0,i*MO.len(sc)/16));
        assert(draft.widgets.length>=2 && sc.loop && sc.shapes.length<=MO.MAX_SHAPES,file);
        assert.deepStrictEqual(MA.onAir(s,sc),[0]);
        assert.deepStrictEqual(window.S88Schema.validate(s),[]);
        assert(frames.every(f=>f.cost<MA.budget(s)),file+' costs '+Math.max(...frames.map(f=>f.cost)));
        const broadcast=file.startsWith('tv-');
        const motion=broadcast ? Array.from({length:10},(_,i)=>MA.render(s,0,i)) : frames;
        assert(new Set(motion.map(f=>hash(f.px))).size>=4,file+' should move');
        if (broadcast) {
          assert(sc.shapes.some(sh=>sh.kind==='TEXT' && sh.face===2),file+' has a headline');
          assert.strictEqual(vid.chan(s,0).blend,'KEY');
          assert(sc.shapes.some(sh=>sh.kind==='TEXT' && sh.face>=7),file+' uses a cartridge face');
          if (file==='tv-news') {
            const top=frames.slice(4,13).map(f=>hash(f.px.subarray(0,70*320)));
            assert.strictEqual(new Set(top).size,9,'globe keeps rotating');
            const band=frames.slice(4,13).map(f=>hash(f.px.subarray(95*320,122*320)));
            assert.strictEqual(new Set(band).size,1,'news headline stays still');
            const stopped=await MA.draft(src,M.song,0,{spin:0});
            assert.strictEqual(hash(MA.render(stopped.song,0,16).px),hash(MA.render(stopped.song,0,48).px));
          } else assert.strictEqual(hash(frames[4].px),hash(frames[12].px),file+' holds for two bars');
          assert.deepStrictEqual(frames[0].px,MA.render(s,0,64).px);
        }
        for (const edge of ['low','high']) {
          const values=Object.fromEntries(draft.widgets.map(o=>[o.key,
            o.kind==='field' ? (edge==='low' ? '' : 'W'.repeat(o.limit)) : o.kind==='steps' ? o.value.map(()=>edge==='low'?0:1) : o[edge]]));
          const extreme=await MA.draft(src,M.song,0,values);
          assert(extreme.result.ok,file+' '+edge+' '+extreme.result.error);
          assert.deepStrictEqual(Object.fromEntries(extreme.widgets.map(o=>[o.key,o.value])),values,file+' '+edge);
          for (const t of [0,8,16,24]) assert(MA.render(extreme.song,0,t).cost<MA.budget(s),file+' '+edge+' exceeds its frame budget');
        }
        const live=vid.liveScene(s,sc.slot);
        assert(chip.scene(sc.slot,live.list));
        const step=MO.len(sc)/16;
        for (const j of [0,3,8,13,15]) {
          const f=chip.sceneDraw(sc.slot,j*step*256);
          assert(f && hash(f.px)===hash(frames[j].px) && f.cost===frames[j].cost,file+' frame '+j);
        }
        const draw=await A.loopStill('pictures/'+file,new Map());
        for (const j of [3,11,15]) {
          assert(draw && hash(draw(j*step).px)===hash(frames[j].px),file+' gallery step '+j);
          assert.strictEqual(hash(draw(j*step+MO.len(sc)).px),hash(frames[j].px),file+' next cycle');
        }
        if (file==='80-cassette') {
          assert.strictEqual(frames[0].px[0],1,'a blank palette frame leaves the background visible');
          const ink=new Uint8Array(64000); ink[0]=7;
          const painted=window.S88Ops.applyAll(s,A.paint.putOps(s,sc.slot,0,ink));
          assert.strictEqual(MA.render(painted,0,0).px[0],7,'a painted first frame is the backdrop');
          assert.strictEqual(vid.liveScene(painted,sc.slot).list[4],1);
        }
        images.add(hash(frames[broadcast?4:0].px));
      }
      assert.deepStrictEqual(failures,[]);
      assert.strictEqual(images.size,files.length);
      await C.exec('spl.open',items[0].args);
      assert(A.pictureDraft()?.playing,'a menu selection starts the loop');
      assert.strictEqual(JSON.stringify(M.song),song);
    } finally { V.setSong(before); Object.assign(U.spl,saved); U.design.tool=tool; H.frames(1); }
  };
  // the pictures written in SPL (ui/spl/pictures): each run from an empty machine through the app's host, as RUN runs it
  for (const [file, what, solid] of [['title', 'a moving title', false], ['solid', 'a spinning solid', true], ['chart', 'a business chart that builds up', true], ['pulse','a square path with a custom palette',false]])
    T['motion: ' + what + ' in SPL (ui/spl/pictures/' + file + '.spl), from an empty machine: it runs, a channel plays it, its frames change over time within the frame budget'] = async () => {
      const fs = require('fs'), path = require('path'), start = V.clone(M.song);
      try {
        await C.exec('song.init', {}, { confirmed: true }); H.frames(1);
        const src = fs.readFileSync(path.join(__dirname, '..', '..', 'ui', 'spl', 'pictures', file + '.spl'), 'utf8');
        const draft=await MA.draft(src,M.song,MA.ui().scene);
        assert(draft.result.ok,draft.result.error);
        const r = await window.S88Spl.run(src,A.splHost);
        assert(r.ok, file + '.spl, line ' + r.line + ': ' + r.error);
        const sc = MA.scenes(M.song).find(Boolean); assert(sc && sc.shapes.length >= 3, 'a scene with its shapes');
        assert.strictEqual(sc.shapes.some(sh => MO.isSolid(sh.kind)), solid); assert.deepStrictEqual(MA.onAir(M.song, sc), [0], 'on channel 1');
        const k = MA.scenes(M.song).indexOf(sc), fr = Array.from({length:8},(_,i)=>MA.render(M.song,k,i*MO.len(sc)/8));
        assert.deepStrictEqual(MA.scene(draft.song,k),sc);
        if (file==='pulse') {
          const colours = MA.palOf(draft.song,sc);
          assert.deepStrictEqual(colours.slice(1,5),[0x113,0x348,0x6ed,0xf84]);
          assert.deepStrictEqual(colours,MA.palOf(M.song,sc));
          assert.deepStrictEqual(window.S88Schema.validate(M.song),[]);
        }
        H.page('vid'); await vid.load(); await H.tick(3); assert(vid.ready());
        H.frames(3); vid.step(2);
        for (const t of [0,4,12,19,28]) {
          const chip=window.S88Vse.sceneDraw(sc.slot,t*256), preview=MA.render(draft.song,k,t);
          assert(chip && chip.cost===preview.cost && hash(chip.px)===hash(preview.px),file+' step '+t+' chip '+chip?.cost+' preview '+preview.cost);
        }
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
