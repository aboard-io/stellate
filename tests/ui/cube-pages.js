// THE CUBE on every page that has one (docs/CUBE.md; K.cube, ui/os/toolkit/cube.js): an oscillator's cube expanded
// over SOUND (every view, its set, its PATH, how it is read, where it stands); CUBE, the set every way at once with
// AUTOMORPH's legs a path, and its GALLERY of ready cubes (each script's run whole); CHORDS's harmony cube; NOTES's
// rhythm cube panel, a drag one undo step; MOD's paths as sources and the CUBE LFO's cube; CHIP's cube registers in a
// cube; the row's glyph on ARRANGE. The lints hold on each.
'use strict';
const fs = require('fs'), path = require('path');
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, Doc = window.S88Doc, A = window.S88App, D = window.S88D;
  const T = {};
  const ui = path.join(__dirname, '..', '..', 'ui', 'spl');
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const op0 = () => V.patch().ops[0];
  const setup = () => { const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); U.op = 0;
    Object.assign(op0(), { type: 'TABLE', table: 'BASICS', pos: 0, posY: 0, posZ: 0, drive: 0, rule: 0, wrapX: 0 }); delete V.patch().paths; Doc.sync(); Doc.seal(); U.cubeView = {}; U.cubeSel = {}; U.cubeFocus = null; return t; };
  const steps = () => Doc.history.length;

  T['cube pages: SOUND, a cube laid over the page (EXPAND): its views, its set, its PATH, MIX or STEP, WRAP, the PATHS (NEW, DEL: the one set of path tools); one undo each'] = async () => {
    const start = V.clone(M.song);
    try {
      setup(); H.page('sound'); H.frames(1); H.clickId('op0.cube.expand'); H.frames(2);
      for (const id of ['op0.cube.expand', 'op0.cube.view', 'op0.cube.fx.f0', 'op0.cube.fx.f1', 'op0.drive', 'op0.cube.fx.paths.new', 'op0.rule0', 'op0.rule1', 'op0.wrapX', 'op0.originX', 'op0.flevel']) assert(H.hit(id), 'the focused cube has ' + id);
      assert(!H.hit('op0.fpos') && !H.hit('op0.newpath') && !H.hit('op0.narrow'), 'where it stands is the point and its fields (no bars), one control to close, NEW the PATHS panel\'s alone (docs/HIG.md 7)');
      { const o1 = H.hit('op1.cube.wire'), at = o1 && K.find(o1.x + o1.w / 2, o1.y + o1.h / 2); assert(!o1 || (at && !/^op1\./.test(at.id)), 'over the page: the other cards out of reach: ' + (at && at.id)); }
      lints('SOUND, a cube expanded');
      // the keys go to it: an arrow a single step of the value, Shift with up the third axis
      { assert.strictEqual(K.focus, 'op0.cube', 'it takes the keys'); const p0 = op0().pos, z0 = op0().posZ, n = steps();
        H.key('ArrowRight'); assert.strictEqual(op0().pos, p0 + 1, 'right: one step of SHAPE'); H.key('ArrowUp', { shiftKey: true }); assert.strictEqual(op0().posZ, z0 + 1, 'Shift up: one step along Z');
        assert.strictEqual(steps(), n + 2, 'one undo step each'); V.undo(); V.undo(); H.frames(1); }
      delete M.song.paths; Doc.sync(); Doc.seal(); H.frames(1);
      let h = steps(); H.clickId('op0.cube.fx.paths.new'); assert.strictEqual((M.song.paths || []).length, 1, 'NEW: a path in the library'); assert.strictEqual(steps(), h + 1, 'one undo step');
      C.exec('paths.lay', { i: 0, k: 0 }); assert(V.patch().paths && V.patch().paths.length === 1 && op0().drive === 1, 'laid on the operator: it walks it');
      H.frames(1); assert(H.hit('op0.cube.wander') && !H.hit('op0.rmpath') && !H.hit('op0.wander'), 'with a path: no REMOVE of its own (DEL is the PATHS panel\'s); WANDER on the cube\'s strip alone');
      assert(H.hit('op0.cube.fx.paths.new') && H.hit('op0.cube.fx.paths.p0') && H.hit('op0.cube.fx.paths.del'), 'the song\'s PATHS down the right, the new one a chip, its tools'); lints('SOUND, a cube expanded with its PATHS');
      h = steps(); H.clickId('op0.rule1'); assert.strictEqual(op0().rule, 1, 'STEP'); H.clickId('op0.wrapX'); assert(op0().wrapX, 'WRAP X'); assert.strictEqual(steps(), h + 2, 'one undo each');
      H.frames(1); C.exec('cube.view', { id: 'op0.cube.fx', v: 'torus' }); H.frames(1); assert.strictEqual(K.cube.state('op0.cube').view, 'torus', 'wrapped: TORUS among the views'); lints('SOUND, the focused cube wrapped, as a TORUS');
      H.clickId('op0.cube.expand'); H.frames(1); assert(!U.cubeFocus && H.hit('op1.cube.wire'), 'back to the cards');
      assert.strictEqual(K.cube.state('op0.cube').view, 'wire', 'the card\'s view as it was');
    } finally { U.cubeFocus = null; V.setSong(start); H.frames(1); }
  };

  // (docs/HIG.md 13, "EXPAND") every page's cube: its corner's EXPAND lays it over the page with the lints holding (the
  // text lint too: nothing of the page under it counts); a value typed in an axis's field moves the point, one undo
  // step; a Shift-drag of the point in SLICES moves about a tenth as far as a plain one; Escape closes it, the song as it was
  const textLint = () => { const G = window.S88G; G.texts = []; G.clips = []; H.frames(1); const t = G.texts; G.texts = null; return K.textCheck(t, K.hits); };
  const PAGES = [
    ['SOUND', () => { setup(); H.page('sound'); }],
    ['the filter', () => { setup(); Object.assign(V.patch(), { filter: 1 }); H.page('sound'); }, 'v.cube'],
    ['MOD', () => { setup(); C.exec('lfo.shape', { k: 1, value: 13 }); H.page('mod'); }],
    ['CHIP', () => { setup(); if (!V.patch().chip) C.exec('chip.add'); C.exec('chip.mac', { mac: 5 }); C.exec('chip.tick', { mac: 5, d: 1 }); H.page('chip'); }],
    ['CHORDS', () => { C.exec('chords.view', { v: 0 }); U.chords.sel = 0; H.page('chords'); }, null, 'its point a finger on the lattice, not the song\'s'],
    ['NOTES', () => { V.selectTrack(M.song.tracks.findIndex(x => x.mode === 3)); U.pad = 0; H.page('notes'); U.roll.rhythm = false; C.exec('rhythm.show', {}); }],
    ['PLACE', () => { [1, 0].forEach(t => { V.selectTrack(t); C.exec('place.render', { value: 'PHONES' }); }); H.page('place'); }],
    ['MIX', () => { V.selectTrack(0); H.page('mix'); C.exec('mix.view', { v: 1 }); }],
    ['an effect', () => { V.selectTrack(1); while (V.inserts(M.song.tracks[1]).length) C.exec('insert.remove', { t: 1, slot: 0 }); C.exec('insert.add', { t: 1, type: 'MULTIMODE' }); U.mix.slot = 0; H.page('mix'); C.exec('mix.view', { v: 0 }); }, 'mx.fx'],
    // (an effect whose face is its picture: the same corner, on the picture, lays its cube over the page)
    ['an effect\'s picture', () => { V.selectTrack(1); while (V.inserts(M.song.tracks[1]).length) C.exec('insert.remove', { t: 1, slot: 0 }); C.exec('insert.add', { t: 1, type: 'DRIVE' }); U.mix.slot = 0; H.page('mix'); C.exec('mix.view', { v: 0 }); }, 'mx.fx', undefined, true],
    ['FORM', () => { C.exec('section.select', { k: 0 }); H.page('arrange'); C.exec('arrange.view', { v: 2 }); }],
    ['PERFORM', () => { C.exec('section.select', { k: 0 }); H.page('perform'); }],
    ['DJ', () => { H.page('dj'); }, null, 'the decks, not the song'],
    ['GENRE', () => { H.page('design'); C.exec('design.tool', { value: 0 }); C.exec('design.genre.open', { name: 'DISCO' }); U.design.gview = 0; }, null, 'a draft genre, not the song'],
    ['PALETTE', () => { H.page('vid'); C.exec('vid.view', { value: 8 }); C.exec('paint.slot', { value: 0 }); C.exec('paint.panel', { key: 'PALETTE' }); }],
  ];
  T['cube pages: every page\'s cube has EXPAND at its corner; it lays the cube over the page, the lints hold; a typed value one undo step, Shift drags a tenth, Escape closes'] = async () => {
    const start = V.clone(M.song), was = K.still; K.still = true;
    try {
      for (const [name, open, want, noUndo, pic] of PAGES) try {
        V.setSong(V.clone(start)); U.cubeView = {}; U.cubeSel = {}; U.cubeFocus = null; open(); H.frames(2);
        const ex = want ? H.hit(want + '.expand') : K.hits.find(h => /\.expand$/.test(h.id) && h.cmd === 'cube.focus'); assert(ex, name + ': an EXPAND');
        const id = ex.id.replace(/\.expand$/, ''), box = (pic ? K.picture.state(id) : K.cube.state(id)).box;
        assert(ex.w >= 13 && ex.x + ex.w <= box.x + box.w && ex.x + ex.w >= box.x + box.w - 4 && ex.y <= box.y + 20, name + ': at the top right corner');
        const song0 = JSON.stringify(M.song);
        H.clickId(ex.id); H.frames(1); assert.strictEqual(U.cubeFocus, id, name + ': laid over the page');
        lints(name + ', its cube laid over the page'); assert.deepStrictEqual(textLint(), [], name + ': the text lint over the page');
        // a field per axis: a value typed, the point there, one undo step
        const f = H.hit(id + '.fx.f0');
        if (f) { const v0 = f.get(), want0 = v0 === f.min ? f.max : f.min, n = steps();
          // (typed in the field's own units, as it says its value: SAW UP, 4 OF 32; a wrapped axis's value is any place that says it)
          const say = (/** @type {number} */ v) => f.fmt ? f.fmt(v) : String(v);
          H.clickId(id + '.fx.f0'); H.key('a', { metaKey: true }); H.type(say(want0)); H.key('Enter'); H.frames(1);
          assert.strictEqual(say(H.hit(id + '.fx.f0').get()), say(want0), name + ': typed, ' + say(v0) + ' to ' + say(want0));
          assert(f.fmt || H.hit(id + '.fx.f0').get() === want0, name + ': typed, the very value');
          assert.strictEqual(steps(), noUndo ? n : n + 1, name + ': ' + (noUndo || 'one undo step')); if (!noUndo) V.undo(); H.frames(1);
          if (!noUndo) assert.strictEqual(H.hit(id + '.fx.f0').get(), v0, name + ': undone'); }
        // Shift: a tenth of the speed (SLICES beside WIRE: its X-Y pad's point)
        const pt = H.hit(id + '.fx.sl.xy.pt'), pad = H.hit(id + '.fx.sl.xy'), b = f && H.hit(id + '.fx.f0');
        if (pt && pad && b && !b.disabled) { const [cx, cy] = H.center(pt), at0 = K.cube.state(id).at[0], n = steps(), d = Math.round(pad.w * 0.5);
          H.drag(cx, cy, cx + d, cy, 10, { shiftKey: true }); H.frames(2);
          const moved = K.cube.state(id).at[0] - at0, plain = d / (pad.w - 8) * 127, q = (b.step || 1) / ((b.max - b.min) || 1) * 127;
          assert(Math.abs(moved - plain / 10) <= Math.max(plain / 20, q), name + ': Shift moved ' + moved.toFixed(1) + ', a plain drag ' + plain.toFixed(1));
          if (steps() > n) V.undo(); H.frames(1); }
        H.key('Escape'); H.frames(1); assert.strictEqual(U.cubeFocus, null, name + ': Escape closes it');
        assert.strictEqual(JSON.stringify(M.song), song0, name + ': the song as it was'); assert(H.hit(ex.id), name + ': the page as it was');
      } catch (e) { if (e instanceof assert.AssertionError) throw e; throw new Error(name + ': ' + (e && e.stack || e)); }
    } finally { K.still = was; U.cubeFocus = null; V.setSong(start); H.frames(1); }
  };
  T['cube pages: on LO-RES a cube\'s EXPAND makes it fill the screen, its fields a finger\'s size; the lints hold; back as it was'] = async () => {
    const start = V.clone(M.song), LO = V.lo;
    try {
      C.exec('view.lores', { on: 1 }); H.frames(2);
      for (const [name, open] of [['SOUND', () => { setup(); C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); U.lo.scr['lo.op'] = { y: 0, v: 0 }; }],
        ['CHIP', () => { setup(); if (!V.patch().chip) C.exec('chip.add', {}); C.exec('chip.mac', { mac: 5 }); C.exec('chip.tick', { mac: 5, d: 1 }); C.exec('lo.card', { card: 'chip' }); C.exec('lo.view', { page: 'chip', v: 'macros' }); U.lo.scr['lo.chip.m'] = { y: 0, v: 0 }; }]]) {
        U.cubeFocus = null; open(); H.frames(2);
        const ex = K.hits.find(h => h.cmd === 'cube.focus'); assert(ex && ex.w >= LO.MIN && ex.h >= LO.MIN, name + ': EXPAND a finger\'s size, among the cube\'s tools');
        const id = String(ex.args.id); H.clickId(ex.id); H.frames(1); assert.strictEqual(U.cubeFocus, id, name + ': the cube fills the screen');
        { const fx = K.cube.state(id).box; assert(fx.w >= LO.R.w * 0.5 && fx.h >= LO.R.h * 0.8, name + ': the cube the screen\'s height: ' + JSON.stringify(fx)); }
        { const G = window.S88G; for (const [x, y] of [[3, G.H - 3], [G.W - 3, G.H - 3], [3, 3]]) assert(new RegExp('^' + id.replace(/\./g, '\\.') + '\\.fx\\.').test((K.find(x, y) || {}).id), name + ': the whole screen its, the tabs and the transport under it: ' + (K.find(x, y) || {}).id); }
        const f = H.hit(id + '.fx.f0'); assert(f && f.h >= LO.MIN, name + ': its fields a finger\'s size');
        K.lint.clear(); K.overlaps.clear(); H.frames(1); LO.targetLint(); assert.deepStrictEqual([...K.lint.keys(), ...K.overlapCheck()], [], name + ': LO-RES lints'); assert.deepStrictEqual(textLint(), [], name + ': the text lint');
        assert(!H.hit(id + '.expand'), name + ': no small square at its corner');
        const back = H.hit(id + '.fx.back'); assert(back && back.w >= LO.MIN && back.h >= LO.MIN, name + ': BACK, the way back, a finger\'s size'); H.clickId(id + '.fx.back'); H.frames(1); assert.strictEqual(U.cubeFocus, null, name + ': it closes');
      }
    } finally { U.cubeFocus = null; C.exec('view.lores', { on: 0 }); H.frames(2); V.setSong(start); H.frames(1); }
  };

  T['cube pages: CUBE shows the set every way at once, AUTOMORPH\'s legs a path; the GALLERY draws each cube and tries it; each gallery script runs'] = async () => {
    const start = V.clone(M.song);
    try {
      const t = setup(); C.exec('table.open', { t }); H.frames(1);
      assert.strictEqual(U.page, 'table'); assert.strictEqual(U.table.view, 2, 'a cube opens on CUBE');
      for (const v of ['wire', 'frames', 'slices', 'ribbon']) assert.strictEqual((K.cube.state('tb.k.' + v) || {}).view, v, 'CUBE: the ' + v.toUpperCase() + ' picture');
      assert(!K.hits.some(q => /^tb\.k\.\w+\.view$/.test(q.id)), 'each picture its own view: no button turns one into another');
      assert.deepStrictEqual(K.hits.filter(q => /^tb\.k.*\.(wander|retrace|rec)$/.test(q.id)).map(q => q.id).sort(), ['tb.k.rec', 'tb.k.retrace', 'tb.k.wander'], 'WANDER, RETRACE and REC once, on the page\'s one strip');
      lints('CUBE, every view');
      // AUTOMORPH's legs, a path in it: a leg aimed, then its end moved (morph.move), one undo step
      C.exec('morph.aimPoint', { x: 100, y: 127, z: 0 }); H.frames(1);
      const legs = () => op0().morph.stages || [];
      assert(legs().length === 1 && H.hit('tb.k.frames.fp1'), 'a leg: its end a place of the path in FRAMES: ' + JSON.stringify(op0().morph));
      let h = steps(); C.exec('morph.move', { k: 0, x: 10, y: 0, z: 0 }); assert.strictEqual(steps(), h + 1, 'one undo step');
      assert.deepStrictEqual([legs()[0].x, legs()[0].y], [10, 0], 'morph.move: the leg ends there'); V.undo();
      assert.deepStrictEqual([legs()[0].x, legs()[0].y], [100, 127], 'undo');
      // the gallery
      C.exec('table.view', { v: 4 }); U.cubeGallery = 0; H.frames(2);
      const tries = K.hits.filter(q => /^tb\.g\..*\.try$/.test(q.id)); assert(tries.length >= 6, 'tiles drawn: ' + tries.length);
      assert(K.hits.some(q => /^tb\.g\.[A-Z0-9]+$/.test(q.id) || /^tb\.g\.[A-Z0-9]+\.c\d+$/.test(q.id) || /^tb\.g\.[A-Z0-9]+\.wire$/.test(q.id)), 'each a cube');
      lints('the GALLERY');
      h = steps(); C.exec('cube.try', { name: 'LFO SHAPES', lfo: true }); assert(V.patch().lfo[0].shape === 13 && V.patch().lfo[0].table === 'LFO SHAPES', 'an LFO shape tried: LFO 1 reads it'); assert.strictEqual(steps(), h + 1, 'one undo step'); V.undo();
      C.exec('cube.try', { name: 'HARMONY' }); assert(U.page === 'chords' && U.chords.lattice, 'the harmony cube: CHORDS, its CUBE view');
      // the gallery's scripts, each run whole: the set it names is in the song after
      const sc = A.cubeScripts(); assert(sc.length >= 4, 'scripts in the gallery');
      for (const g of sc) { const r = await A.splRun(fs.readFileSync(path.join(ui, g.script + '.spl'), 'utf8')); assert(r.ok, g.script + ': ' + r.error);
        assert(D.tableSets(M.song).some(q => q.name === g.name), g.script + ' makes ' + g.name); assert(C.can('cube.try', { name: g.name }), 'and it can be tried'); }
    } finally { V.setSong(start); U.table.view = 0; H.frames(1); }
  };

  T['cube pages: CHORDS, NOTES, MOD, CHIP and ARRANGE draw their cubes with the lints holding; the rhythm cube dragged is one undo step'] = async () => {
    const start = V.clone(M.song);
    try {
      C.exec('chords.view', { v: 0 }); U.chords.sel = 0; H.page('chords'); H.frames(2); assert(H.hit('ch.cube.c0'), 'CHORDS: the harmony cube'); lints('CHORDS, the harmony cube');
      for (const v of [1, 2]) { C.exec('chords.view', { v }); H.frames(1); assert(!H.hit('ch.cube.c0'), 'the other views fold it away'); }
      C.exec('chords.view', { v: 0 }); U.chords.sel = -1;
      // NOTES: the rhythm cube's panel
      const dt = M.song.tracks.findIndex(x => x.mode === 3); V.selectTrack(dt); U.pad = 0; H.page('notes'); U.roll.rhythm = false; C.exec('rhythm.show', {}); H.frames(2);
      assert(U.roll.rhythm && H.hit('pat.rc.c0') && H.hit('pat.rf0'), 'NOTES: the rhythm cube, every place its bar, and the feel');
      lints('NOTES, the rhythm cube');
      const a = H.hit('pat.rc.c0'), b = H.hit('pat.rc.c4'), h = steps(), before = JSON.stringify(V.pattern().notes);
      H.drag(a.x + a.w / 2, a.y + a.h / 2, b.x + b.w / 2, b.y + b.h / 2, 6);
      assert.notStrictEqual(JSON.stringify(V.pattern().notes), before, 'the bar rewritten'); assert.strictEqual(steps(), h + 1, 'a drag: one undo step');
      V.undo(); assert.strictEqual(JSON.stringify(V.pattern().notes), before, 'undo');
      C.exec('rhythm.show', {}); H.frames(1); assert(!H.hit('pat.rc.c0'), 'RHYTHM again: put away');
      // MOD: the paths as sources, each with its cube; the CUBE LFO's cube
      setup(); C.exec('path.add', {}); C.exec('lfo.shape', { k: 1, value: 13 }); H.page('mod'); H.frames(2);
      assert(H.hit('md.paths.s0') && H.hit('md.paths.new'), 'MOD: PATHS, the sound\'s own a source, NEW a path in the library'); assert(K.hits.some(q => /^md\.l1\.cube\./.test(q.id)), 'the CUBE LFO\'s cube');
      lints('MOD, the paths and a CUBE LFO');
      // CHIP: CUBE, CUBE Y, CUBE Z one path through a cube, edited there (docs/HIG.md 13)
      C.exec('chip.add', {}); H.page('chip'); C.exec('chip.mac', { mac: 5 }); C.exec('chip.tick', { mac: 5, d: 1 }); C.exec('chip.tick', { mac: 5, d: 1 }); H.frames(2);
      assert(K.hits.some(q => /^chip\.cube\./.test(q.id)), 'CHIP: the cube registers in a cube'); lints('CHIP, the cube macro');
      const cr = () => ['cube', 'cubeY', 'cubeZ'].map(q => V.patch().chip[q].v.length);
      assert.deepStrictEqual(cr(), [2, 2, 2], '+ is a tick on all three registers: one path');
      assert(!H.hit('chip.m6') && !H.hit('chip.m7') && !H.hit('chip.bars'), 'one CUBE tab; the bars under MORE');
      const hc = steps(); C.exec('chip.place', { i: 1, x: 127, y: 64, z: 32 }, { merge: 'drag:t' }); C.exec('chip.place', { i: 1, x: 120, y: 60, z: 30 }, { merge: 'drag:t' });
      assert.deepStrictEqual(['cube', 'cubeY', 'cubeZ'].map(q => V.patch().chip[q].v[1]), [120, 60, 30], 'a place is the three registers at once'); assert.strictEqual(steps(), hc + 1, 'a drag of a place, one undo');
      C.exec('chip.place', { i: 1, x: 10, y: 20, z: 30, add: true }); assert.deepStrictEqual(cr(), [3, 3, 3], 'a place added on all three');
      C.exec('chip.point', { mac: 5, key: 'loop', value: 1 }); assert.deepStrictEqual(['cube', 'cubeY', 'cubeZ'].map(q => V.patch().chip[q].loop), [1, 1, 1], 'one loop for the three');
      C.exec('chip.unplace', { i: 0 }); assert.deepStrictEqual(cr(), [2, 2, 2], 'a place dropped from all three'); assert.strictEqual(V.patch().chip.cube.loop, 0, 'the loop stays on its place');
      U.more['chip.cube'] = 1; H.frames(1); assert(H.hit('chip.bars5.r') && H.hit('chip.bars7.r'), 'MORE: the three registers as bars'); lints('CHIP, the cube with its bars'); delete U.more['chip.cube'];
      // ARRANGE: the row's glyph, the cube at its smallest
      const tt = M.song.tracks.findIndex((x, i) => V.tableOpOf(i) >= 0); H.page('arrange'); H.frames(1); const g = H.hit('song.cube' + tt);
      assert(g && g.w === 16 && g.h === 16, 'ARRANGE: the glyph, 16 x 16');
    } finally { V.setSong(start); U.roll.rhythm = false; H.frames(1); }
  };
  return T;
};
