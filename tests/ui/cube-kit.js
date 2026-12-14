// THE CUBE, one element of the kit (K.cube, ui/os/toolkit/cube.js; docs/HIG.md 1): each of its five views drawn at
// three sizes with the lints clean; a drag moves the point through its command in one undo step, and so does a key; a
// path's places added, moved, pulled out of a leg, taken off, its flags and times dragged, each one undo step; a wrapped
// axis drawn joined; still for a person who asks for less motion; WANDER and RETRACE; and the oscillator's card on SOUND.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, G } = H, C = window.S88C, Doc = window.S88Doc;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const op0 = () => V.patch().ops[0];
  // a poly track, operator A a cube oscillator on a set of 4 x 2 x 2 (BASICS is 4 x 2 x 1: Z given room by the description)
  const setup = () => { const t = M.song.tracks.findIndex(x => x.mode === 0); V.selectTrack(t); U.op = 0;
    Object.assign(op0(), { type: 'TABLE', table: 'BASICS', pos: 0, posY: 0, posZ: 0, drive: 0 }); delete V.patch().paths; Doc.sync(); Doc.seal(); U.cubeView = {}; U.cubeSel = {}; return t; };
  /** @param {any} [o] */
  const desc = (o = {}) => Object.assign({ dims: [4, 2, 2], axes: ['SHAPE', 'WIDTH', 'DEPTH'], point: ['pos', 'posY', 'posZ'].map(key => C.bind('op.value', { k: 0, key })),
    read: (x) => ({ wave: p => Math.sin(2 * Math.PI * p) * (1 - x / 254) }), marks: [{ name: 'SINE', at: [0, 0, 0] }], col: 'opOSC',
    wander: { cmd: 'cube.wander', args: { k: 0 } }, record: { cmd: 'paths.record', args: { k: 0 } }, audition: { cmd: 'sound.audition' }, lay: { k: 0 } }, o);
  // draw the cube alone on a page (the page's draw put back after)
  let box = { w: 420, h: 300 }, make = () => desc();
  const withCube = async fn => { const pg = V.page('sound'), d0 = pg.draw;
    pg.draw = r => { K.panel(r.x + 10, r.y + 10, box.w + 12, box.h + 30, 'A CUBE', { own: 'opOSC' }); K.cube('kt', r.x + 16, r.y + 32, box.w, box.h, make()); K.owner(null); };
    try { H.page('sound'); H.frames(2); return await fn(); } finally { pg.draw = d0; box = { w: 420, h: 300 }; make = () => desc(); H.frames(1); } };
  const pathed = () => desc({ paths: (V.patch().paths || []).map(p => ({ places: p.places, loop: p.loop, rel: p.rel })), edit: 0, pathEdit: V.cubePathEdit(0) });
  const steps = () => Doc.history.length;

  T['cube kit: each view draws at 60, 160 and 420 px, lints clean; small is SLICES, large WIRE; TORUS only with an axis wrapped'] = async () => {
    setup();
    assert(!K.cube.viewsOf(desc()).includes('torus') && K.cube.viewsOf(desc({ wrap: [true, false, false] })).includes('torus'), 'TORUS with a wrapped axis only');
    await withCube(async () => {
      for (const [w, h] of [[60, 60], [160, 130], [420, 300]]) {
        box = { w, h }; U.cubeView = {}; H.frames(1);
        assert.strictEqual(K.cube.state('kt').view, w < 110 ? 'slices' : 'wire', 'the view by size, at ' + w);
        for (const v of K.cube.VIEWS) {
          make = () => desc({ wrap: [v === 'torus', false, false] }); U.cubeView = { kt: { v } }; H.frames(1);
          assert.strictEqual(K.cube.state('kt').view, v, v + ' at ' + w); lints(v + ' at ' + w + ' x ' + h);
        }
        // with a path being edited, in each view
        C.exec('path.add', {}); C.exec('op.value', { k: 0, key: 'drive', value: 1 });
        for (const v of K.cube.VIEWS) { make = () => Object.assign(pathed(), { wrap: [v === 'torus', false, false] }); U.cubeView = { kt: { v } }; lints(v + ' with a path at ' + w); }
        C.exec('path.remove', { n: 0 }); make = () => desc();
      }
      // the view's button turns it, and it is remembered
      box = { w: 420, h: 300 }; U.cubeView = {}; H.frames(1); H.clickId('kt.view'); assert.strictEqual(U.cubeView.kt.v, 'slices', 'WIRE, then SLICES');
    });
  };

  T['cube kit: a drag moves the point through its command, one undo step; the keys move it, Shift along Z; WIRE turns by a drag'] = async () => {
    setup();
    await withCube(async () => {
      U.cubeView = { kt: { v: 'slices' } }; H.frames(1);
      const pad = H.hit('kt.xy'); assert(pad, 'the X-Y face');
      const n0 = steps(), [cx, cy] = H.center(pad);
      H.drag(cx - 20, cy + 10, pad.x + pad.w * 0.75, pad.y + pad.h * 0.25); H.up(pad.x + pad.w * 0.75, pad.y + pad.h * 0.25);
      assert(op0().pos > 60 && op0().posY > 60, 'dragged up and right: ' + op0().pos + ', ' + op0().posY);
      assert.strictEqual(steps(), n0 + 1, 'one undo step for the drag');
      V.undo(); assert(op0().pos === 0 && op0().posY === 0, 'undone, both');
      // the keys: focus goes to the cube when it is pressed
      H.clickId('kt.zy'); const at = [op0().pos, op0().posY, op0().posZ], n1 = steps();
      H.key('ArrowRight'); assert(op0().pos > at[0] && op0().posY === at[1], 'right: X a lattice step');
      H.key('ArrowUp', { shiftKey: true }); assert(op0().posZ !== at[2] || at[2] === 127, 'Shift and up: Z');
      assert.strictEqual(steps(), n1 + 2, 'a key, an undo step');
      // WIRE: a drag over empty space turns it and changes nothing in the song
      U.cubeView = { kt: { v: 'wire' } }; H.frames(1);
      const wr = H.hit('kt.wire'), song = JSON.stringify(M.song);
      H.drag(wr.x + 10, wr.y + 10, wr.x + 80, wr.y + 40); H.up(wr.x + 80, wr.y + 40);
      assert(U.cubeView.kt.yaw !== undefined && Math.abs(U.cubeView.kt.yaw + 0.6) > 0.3, 'turned'); assert.strictEqual(JSON.stringify(M.song), song, 'the song as it was');
      assert(H.hit('kt.wire.pt'), 'the point has a handle in WIRE');
    });
  };

  T['cube kit: a path: a click adds a place after the selected one, a place drags, a leg pulls one out, a double-click takes one off, the flags and the times drag; each one undo step'] = async () => {
    setup();
    C.exec('path.add', {}); C.exec('path.set', { n: 0, places: [{ x: 10, y: 10, z: 0 }, { x: 110, y: 110, z: 0, time: 500 }], loop: -1, rel: -1 }); C.exec('op.value', { k: 0, key: 'drive', value: 1 });
    const pl = () => V.patch().paths[0].places;
    make = pathed;
    await withCube(async () => {
      U.cubeView = { kt: { v: 'slices' } }; H.frames(1);
      const pad = H.hit('kt.xy');
      let n = steps(); H.click(pad.x + pad.w * 0.8, pad.y + pad.h * 0.7); assert.strictEqual(pl().length, 3, 'a click: a place more'); assert.strictEqual(steps(), n + 1, 'one undo step');
      assert(pl()[2].x > 80 && pl()[2].y < 50, 'at the end (the last was selected), where it was clicked: ' + JSON.stringify(pl()[2]));
      H.clickId('kt.xy.p0'); n = steps(); H.click(pad.x + pad.w * 0.5, pad.y + pad.h * 0.2); assert.strictEqual(pl().length, 4, 'after the first'); assert(pl()[1].y > 80, 'the new one second: ' + JSON.stringify(pl()[1])); assert.strictEqual(steps(), n + 1);
      // a place dragged
      const p3 = H.hit('kt.xy.p3'), [x3, y3] = H.center(p3); n = steps(); const was = JSON.stringify(pl()[3]);
      H.drag(x3, y3, x3 - 30, y3 + 20); H.up(x3 - 30, y3 + 20); assert.notStrictEqual(JSON.stringify(pl()[3]), was, 'moved'); assert.strictEqual(steps(), n + 1, 'one undo step for the drag');
      // a leg pulled out
      H.frames(1); const leg = K.hits.find(h => /^kt\.xy\.l\d+$/.test(h.id)); assert(leg, 'a leg handle'); const [lx, ly] = H.center(leg); n = steps();
      H.drag(lx, ly, lx + 15, ly - 15); H.up(lx + 15, ly - 15); assert.strictEqual(pl().length, 5, 'a place pulled out of the leg'); assert.strictEqual(steps(), n + 1, 'pulled and moved: one undo step');
      // a double-click takes one off
      H.frames(1); const [dx, dy] = H.center(H.hit('kt.xy.p2')); n = steps(); H.dbl(dx, dy); assert.strictEqual(pl().length, 4, 'a double-click: a place off'); assert.strictEqual(steps(), n + 1);
      // the loop flag dragged onto the first place
      H.frames(1); const fl = H.hit('kt.xy.loop'), [fx, fy] = H.center(fl), [p0x, p0y] = H.center(H.hit('kt.xy.p0')); n = steps();
      H.drag(fx, fy, p0x, p0y); H.up(p0x, p0y); assert.strictEqual(V.patch().paths[0].loop, 0, 'the loop on the first place'); assert.strictEqual(steps(), n + 1);
      // the keys move the selected place
      H.clickId('kt.xy.p1'); const x1 = pl()[1].x; H.key('ArrowLeft', { altKey: true }); assert.strictEqual(pl()[1].x, x1 - 1, 'Alt and left: a step of one');
      // RIBBON: a place's time dragged
      U.cubeView = { kt: { v: 'ribbon' } }; H.frames(1);
      const rt = H.hit('kt.rt2'); assert(rt, 'a place on the ribbon'); const [rx, ry] = H.center(rt), t0 = pl()[2].time; n = steps();
      H.drag(rx, ry, rx + 40, ry); H.up(rx + 40, ry); assert(pl()[2].time > t0, 'later: ' + t0 + ' -> ' + pl()[2].time); assert.strictEqual(steps(), n + 1);
    });
  };

  T['cube kit: a wrapped axis is drawn joined: FRAMES shows its first column again after the last, TORUS tiles the plane'] = async () => {
    setup();
    // (the seam in the cube's own colour, docs/HIG.md 13)
    const ambers = () => { let k = 0; const f0 = G.fill; G.fill = (x, y, w, h, c) => { if (c === 'opOSC') ++k; return f0(x, y, w, h, c); }; try { H.frames(1); } finally { G.fill = f0; } return k; };
    const wells = () => { let k = 0; const f0 = G.fill; G.fill = (x, y, w, h, c) => { if (c === 'well2' && w > 40 && Math.abs(w - h) < 1) ++k; return f0(x, y, w, h, c); }; try { H.frames(1); } finally { G.fill = f0; } return k; };
    await withCube(async () => {
      U.cubeView = { kt: { v: 'frames' } };
      make = () => desc({ dims: [4, 2, 1] }); const plain = ambers(), cells = K.hits.filter(h => /^kt\.c\d+$/.test(h.id)).length;
      make = () => desc({ dims: [4, 2, 1], wrap: [true, false, false] }); const joined = ambers(), cells2 = K.hits.filter(h => /^kt\.c\d+$/.test(h.id)).length;
      assert.strictEqual(cells, 8, 'a cell a corner'); assert.strictEqual(cells2, 8, 'the column again is a picture, not a place');
      assert(joined > plain, 'the seam drawn: ' + plain + ' -> ' + joined);
      H.clickId('kt.c5'); assert.deepStrictEqual([op0().pos, op0().posY], [32, 127], 'a cell clicked (X 1, Y 1; X wraps, a turn is 128): the point goes there');
      U.cubeView = { kt: { v: 'torus' } }; make = () => desc({ dims: [4, 4, 1], wrap: [true, false, false] }); const one = wells();
      make = () => desc({ dims: [4, 4, 1], wrap: [true, true, false] }); const two = wells();
      assert.strictEqual(one, 3, 'one axis wrapped: the plane and a copy each side'); assert.strictEqual(two, 9, 'two: tiled all round');
      assert(H.hit('kt.torus'), 'the middle tile is the one to drag in');
    });
  };

  T['cube kit: still when asked (K.still): the wave stands and the point jumps; WANDER and RETRACE give the operator a path to walk, one undo step each'] = async () => {
    setup();
    const was = K.still;
    await withCube(async () => {
      U.cubeView = { kt: { v: 'wire' } };
      K.still = true; H.frames(1); assert.strictEqual(K.cube.state('kt').phase, 0, 'the wave stands');
      C.exec('op.value', { k: 0, key: 'pos', value: 127 }); H.frames(1); assert.strictEqual(K.cube.state('kt').at[0], 127, 'the point jumps there');
      K.still = false; H.frames(1); assert(K.cube.state('kt').phase > 0, 'it runs again');
      C.exec('op.value', { k: 0, key: 'pos', value: 0 }); H.frames(1); assert(K.cube.state('kt').at[0] > 0 && K.cube.state('kt').at[0] < 127, 'it glides');
      // WANDER
      let n = steps(); H.clickId('kt.wander'); assert.strictEqual((V.patch().paths || []).length, 1, 'a path'); assert.strictEqual(op0().drive, 1, 'the operator walks it');
      assert(V.patch().paths[0].places.length === 9 && V.patch().paths[0].loop === 0, 'eight places and home, round and round'); assert.strictEqual(steps(), n + 1, 'one undo step');
      H.clickId('kt.wander'); assert.strictEqual(V.patch().paths.length, 1, 'again: another walk on the same path');
      V.undo(); V.undo(); assert(!(V.patch().paths || []).length && !op0().drive, 'undone');
      // RETRACE: where the point has been
      for (const v of [20, 60, 100, 40]) { C.exec('op.value', { k: 0, key: 'posY', value: v }); H.frames(10); }
      n = steps(); H.clickId('kt.retrace'); const p = V.patch().paths[0];
      assert(p && p.places.length >= 3 && op0().drive === 1, 'a path of where it went: ' + (p && p.places.length)); assert(p.places.some(q => q.y >= 90), 'it went high'); assert.strictEqual(steps(), n + 1);
    });
    K.still = was;
  };

  T['cube kit: on SOUND an oscillator card shows its cube; EXPAND gives it the width, WIRE; the lints hold'] = async () => {
    setup(); H.page('sound'); H.frames(2);
    assert(H.hit('op0.cube.wire') && !H.hit('op0.cube.view'), 'the cube on the card, no strip of its own: ' + K.hits.filter(h => /^op0\./.test(h.id)).map(h => h.id + ' ' + h.w).join(', ')); lints('SOUND with a cube oscillator');
    assert(!H.hit('op0.pos') && !H.hit('op0.posY'), 'the point is SHAPE and WIDTH: no bars for them');
    assert(H.hit('snd.k.view') && H.hit('snd.k.wander') && H.hit('snd.k.expand') && !K.hits.some(h => /^op[1-3]\.cube\.(view|wander|expand)$/.test(h.id)), 'one strip on the page (docs/HIG.md 13)');
    H.clickId('snd.k.expand'); H.frames(1);
    assert.strictEqual(V.cubeWideOp(V.patch()), 0, 'expanded'); assert.strictEqual(K.cube.state('op0.cube').view, 'wire', 'WIRE when wide');
    const wr = H.hit('op0.cube.wire'); assert(wr && wr.w > 400, 'the width of the page');
    lints('SOUND with the cube expanded');
    C.exec('path.add', {}); C.exec('op.value', { k: 0, key: 'drive', value: 1 }); H.frames(1); lints('SOUND, the cube on a path');
    H.clickId('op0.narrow'); assert.strictEqual(V.cubeWideOp(V.patch()), -1, 'narrow again');
  };

  // (docs/HIG.md 13) the filter's cube on SOUND: CUT, RES and ENV one place, the voice's face (ui/spl/faces/voice.spl)
  T['cube kit: SOUND\'s filter is a cube: it draws, the point drags in one undo, the envelope a path through it, the page\'s strip speaks for it, lints clean'] = async () => {
    const start = V.clone(M.song);
    try {
      await window.S88App.facesReady; setup(); Object.assign(V.patch(), { filter: 1, cut: 64, res: 20, fenv: 0, menv: { a: 10, d: 300, s: 40, r: 200 } }); Doc.sync(); Doc.seal();
      H.page('sound'); H.frames(2);
      const w = H.hit('v.cube.wire'); assert(w, 'the filter\'s cube, WIRE'); assert(!H.hit('v.cut') && !H.hit('v.fenv'), 'no bars nor a point for CUT, RES, ENV beside it');
      assert.deepStrictEqual(K.cube.state('v.cube') && (K.cube.state('v.cube').trail || []).length > 0, true, 'drawn'); lints('SOUND, the filter\'s cube');
      // the point dragged in a pad: CUT and RES, one undo step
      C.exec('cube.view', { id: 'v.cube', v: 'slices' }); H.frames(1);
      const xy = H.hit('v.cube.xy'), h0 = steps(); assert(xy, 'SLICES: CUT across RES');
      H.drag(xy.x + xy.w * 0.25, xy.y + xy.h * 0.75, xy.x + xy.w * 0.8, xy.y + xy.h * 0.3); H.frames(1);
      assert(V.patch().cut > 64 && V.patch().res > 20, 'CUT and RES followed: ' + V.patch().cut + ' ' + V.patch().res); assert.strictEqual(steps(), h0 + 1, 'one undo step a drag');
      V.undo(); assert.deepStrictEqual([V.patch().cut, V.patch().res], [64, 20], 'undo puts it back');
      lints('SOUND, the filter\'s cube in pads');
      // ENV: its envelope drawn as a path along CUT: rest, its height, its sustain, rest
      C.exec('patch.value', { key: 'fenv', value: 40 }); C.exec('cube.view', { id: 'v.cube', v: 'wire' }); H.frames(2);
      const fc = K.hits.find(q => q.id === 'v.cube.wire'); assert(fc, 'WIRE again');
      U.cubeView['v.cube'] = { v: 'ribbon' }; H.frames(1); lints('SOUND, the filter\'s envelope as a path, RIBBON'); U.cubeView['v.cube'] = { v: 'wire' };
      // the strip over the cards speaks for the cube under the pointer
      H.move(fc.x + fc.w / 2, fc.y + fc.h / 2); H.frames(4); // (the strip draws before the cube: it reads the hover a frame later than the cube)
      const said = H.texts.filter(t => Math.abs(t.y - H.hit('snd.k.view').y - 7) <= 4).sort((a, b) => a.x - b.x).map(t => t.s).join(' '); // (the strip's words, as drawn)
      assert(/HERE OPENS TO \d+ +CUT \d+ RES \d+ ENV [+-]?\d+/.test(said), 'HERE: the cutoff and where the envelope takes it, each in its own units: ' + said);
      H.move(-100, -100); H.frames(2);
    } finally { V.setSong(start); U.cubeView = {}; H.frames(1); }
  };

  // (docs/HIG.md 13, "Hands"; docs/CUBE.md, "Paths are first-class")
  T['cube kit: WIRE turns free on two axes by a drag and edits nothing; let go, it coasts to a stop, not under K.still; a double-click squares it on'] = async () => {
    setup(); const was = K.still;
    try {
      await withCube(async () => {
        U.cubeView = { kt: { v: 'wire' } }; K.still = false; H.frames(1);
        const wr = H.hit('kt.wire'), song = JSON.stringify(M.song), n0 = steps(), turned = () => Object.assign({ yaw: -0.6, pitch: 0.42 }, U.cubeView.kt);
        H.drag(wr.x + 8, wr.y + 8, wr.x + 48, wr.y + 128);
        const a = turned(); assert(Math.abs(a.yaw + 0.6) > 0.3 && Math.abs(a.pitch) > 1.4, 'turned both ways, past where pitch used to stop: ' + JSON.stringify(a));
        assert.strictEqual(JSON.stringify(M.song), song, 'the song as it was'); assert.strictEqual(steps(), n0, 'no undo step');
        H.frames(2); const b = turned(); assert(b.yaw !== a.yaw || b.pitch !== a.pitch, 'let go, it coasts on');
        H.frames(80); const c = turned(); H.frames(5); assert.deepStrictEqual(turned(), c, 'and comes to a stop'); assert(!K.cube.state('kt').coast, 'no coast left');
        // asked for less motion: it stops where it is let go
        K.still = true; H.frames(1); H.drag(wr.x + 8, wr.y + 8, wr.x + 68, wr.y + 28); const d = turned(); H.frames(5);
        assert.deepStrictEqual(turned(), d, 'K.still: no coast'); assert(!K.cube.state('kt').coast);
        const song1 = JSON.stringify(M.song), n1 = steps(); H.dbl(wr.x + 8, wr.y + 8); assert(Math.abs(turned().yaw + 0.6) < 1e-9 && Math.abs(turned().pitch - 0.42) < 1e-9, 'a double-click: square on again: ' + JSON.stringify(turned()));
        H.frames(12); assert.strictEqual(JSON.stringify(M.song), song1, 'the double-click edits nothing: the point stays'); assert.strictEqual(steps(), n1, 'no undo step');
        H.click(wr.x + 8, wr.y + 8); H.frames(12); assert.strictEqual(JSON.stringify(M.song), song1, 'a click on empty space, no path: nothing'); assert.strictEqual(steps(), n1);
        // a path edited: a double-click squares it on and adds no place; a click adds one, once a second click did not come
        C.exec('path.add', {}); C.exec('path.set', { n: 0, places: [{ x: 10, y: 10, z: 0 }, { x: 110, y: 110, z: 0, time: 500 }], loop: -1, rel: -1 }); C.exec('op.value', { k: 0, key: 'drive', value: 1 });
        make = pathed; H.frames(1); H.drag(wr.x + 8, wr.y + 8, wr.x + 68, wr.y + 28); H.frames(1);
        const pn = () => V.patch().paths[0].places.length, n2 = steps(); H.dbl(wr.x + 8, wr.y + 8); H.frames(12);
        assert(Math.abs(turned().yaw + 0.6) < 1e-9, 'squared on, editing a path'); assert.strictEqual(pn(), 2, 'no place added by the double-click'); assert.strictEqual(steps(), n2, 'no undo step');
        H.click(wr.x + 8, wr.y + 8); assert.strictEqual(pn(), 2, 'a click waits out a double-click'); H.frames(12); assert.strictEqual(pn(), 3, 'then its place is added'); assert.strictEqual(steps(), n2 + 1, 'in one undo step');
        make = () => desc(); H.frames(1);
        assert(K.hits.some(h => /^kt\.wire\.t0\.\d+$/.test(h.id)) || H.texts.some(t => t.s === '4'), 'the lattice ticked along X, numbered');
      });
    } finally { K.still = was; }
  };

  T['cube kit: hover shows what is at a place, in the strip; a press held still on the point plays it until let go'] = async () => {
    setup();
    await withCube(async () => {
      U.cubeView = { kt: { v: 'slices' } }; H.frames(1);
      const pad = H.hit('kt.xy'); H.move(pad.x + pad.w * 0.85, pad.y + pad.h * 0.15); H.frames(3); // (the hover is found after a frame, read the next)
      const st = K.cube.state('kt'); assert(st.seen && st.seen[0] > 90 && st.seen[1] > 90, 'what is under the pointer: ' + JSON.stringify(st.seen));
      assert(H.texts.some(t => /^HERE SHAPE (9|1\d)\d WIDTH/.test(t.s)), 'the strip says where: ' + H.texts.filter(t => /SHAPE/.test(t.s)).map(t => t.s));
      // held: the note plays (sound.audition on), let go: it stops
      const ran = () => C.ran.filter(q => q.id === 'sound.audition').map(q => q.args.on);
      const [cx, cy] = H.center(pad); H.down(cx, cy); H.frames(2); assert.deepStrictEqual(ran(), [], 'not yet');
      H.frames(10); assert.deepStrictEqual(ran(), [true], 'held still: it plays'); assert(U.drv.held, 'a note held');
      H.up(cx, cy); H.frames(1); assert.deepStrictEqual(ran(), [true, false], 'let go: it stops'); assert(!U.drv.held);
      H.click(cx, cy); H.frames(12); assert.deepStrictEqual(ran(), [true, false], 'a click alone plays nothing');
    });
  };

  T['cube kit: a drag of the point with REC armed (or Cmd held) is recorded: let go, a path of the library loops on the operator, the drag and the path one undo step'] = async () => {
    setup(); delete M.song.paths; window.S88Doc.sync(); window.S88Doc.seal();
    await withCube(async () => {
      U.cubeView = { kt: { v: 'slices' } }; H.frames(1);
      H.clickId('kt.rec'); assert(U.cubeRec.kt, 'REC armed');
      const pad = H.hit('kt.xy'), n = steps(), P = (f, g) => [pad.x + pad.w * f, pad.y + pad.h * g];
      H.down(...P(0.1, 0.9)); for (let i = 1; i <= 40; ++i) { H.wait(25); H.move(...P(0.1 + 0.8 * i / 40, 0.9 - 0.8 * Math.sin(i / 40 * Math.PI))); } H.up(...P(0.9, 0.9)); H.frames(1);
      const lib = M.song.paths || [], sp = (V.patch().paths || [])[0];
      assert.strictEqual(lib.length, 1, 'a path in the library'); assert(sp && sp.lib === lib[0].name && op0().drive === 1, 'laid on the operator: ' + JSON.stringify(sp && sp.lib));
      assert(sp.places.length >= 3 && sp.places.length <= 16 && sp.loop === 0, 'thinned to sixteen at most, looping: ' + sp.places.length);
      assert(sp.places.some(q => q.y > 90) && sp.places[sp.places.length - 1].x > 90, 'where the hand went: up and over');
      const ms = sp.places.slice(1).reduce((t, q) => t + q.time, 0); assert(ms > 700 && ms < 1300, 'its times kept: about a second: ' + ms);
      assert.strictEqual(steps(), n + 1, 'the drag and the path: one undo step'); assert(!U.cubeRec.kt, 'REC is off again: one take');
      V.undo(); assert(!(M.song.paths || []).length && !op0().drive && op0().pos === 0, 'undone, all of it');
      // Cmd held instead of REC
      const cmd = { metaKey: true }; H.down(...P(0.2, 0.2), cmd); for (let i = 1; i <= 6; ++i) { H.wait(40); H.move(...P(0.2 + 0.1 * i, 0.2), cmd); } H.up(...P(0.8, 0.2), cmd); H.frames(1);
      assert((M.song.paths || []).length === 1 && op0().drive === 1, 'Cmd and a drag: a path');
      // RETRACE: the trail the screen saw, the same way
      V.undo(); for (const v of [20, 60, 100]) { C.exec('op.value', { k: 0, key: 'posY', value: v }); H.frames(10); }
      H.clickId('kt.retrace'); assert((M.song.paths || []).length === 1 && op0().drive === 1 && V.patch().paths[0].places.some(q => q.y >= 90), 'RETRACE: where it went, a library path');
    });
  };

  T['cube kit: a path of the library laid on two operators (dragged onto a cube, and by command): one copy walked by both; an edit of it is the library\'s and every copy\'s; its clock lays it again'] = async () => {
    const t = setup(); delete M.song.paths; Object.assign(V.patch().ops[1], { type: 'TABLE', table: 'BASICS', drive: 0 }); window.S88Doc.sync(); window.S88Doc.seal();
    const pg = V.page('sound'), d0 = pg.draw;
    pg.draw = r => { K.cube('kt', r.x + 16, r.y + 32, 300, 200, desc()); K.paths('kp', r.x + 340, r.y + 10, 300, 90); };
    try {
      H.page('sound'); H.frames(2);
      H.clickId('kp.new'); assert.strictEqual((M.song.paths || []).length, 1, 'NEW: a path in the library');
      lints('the PATHS panel');
      U.cubeView = { kt: { v: 'slices' } }; H.frames(1);
      const chip = H.hit('kp.p0'), pad = H.hit('kt.xy'), n = steps(); H.drag(...H.center(chip), ...H.center(pad));
      assert.strictEqual(op0().drive, 1, 'dropped on the cube: operator A walks it'); assert.strictEqual(V.patch().paths[0].lib, 'PATH', 'a copy of PATH'); assert.strictEqual(steps(), n + 1, 'one undo step');
      C.exec('paths.lay', { i: 0, k: 1 }); assert.strictEqual(V.patch().ops[1].drive, 1, 'and B: the same copy'); assert.strictEqual(V.patch().paths.length, 1, 'one path through two cubes');
      // on another track too
      const t2 = M.song.tracks.findIndex((x, i) => x.mode === 0 && i !== t); V.selectTrack(t2); Object.assign(V.patch().ops[0], { type: 'TABLE', table: 'BASICS', drive: 0 }); delete V.patch().paths;
      C.exec('paths.lay', { i: 0, k: 0 }); assert.strictEqual(V.patch().paths[0].lib, 'PATH'); V.selectTrack(t); H.frames(1);
      // an edit of a copy: the library's and every copy's, one undo step
      const m = steps(); C.exec('path.addPlace', { n: 0, x: 30, y: 90, z: 0 }); assert.strictEqual(steps(), m + 1);
      assert.strictEqual(M.song.paths[0].places.length, 3, 'the library has it'); assert.strictEqual(M.song.tracks[t2].patch.paths[0].places.length, 3, 'and the other track\'s copy');
      // its clock: one round in two bars, laid again everywhere
      C.exec('paths.clock', { i: 0, key: 'bars', value: 2 }); const bar2 = 2 * 4 * 60000 / M.song.bpm, len = q => q.places.slice(1).reduce((s0, x) => s0 + x.time, 0) + (q.loop === 0 ? q.places[0].time : 0);
      assert(Math.abs(len(M.song.tracks[t2].patch.paths[0]) - bar2) < 4, 'two bars round: ' + len(M.song.tracks[t2].patch.paths[0]) + ' ~ ' + bar2);
      C.exec('paths.free', { i: 0 }); assert(V.patch().paths[0].free === 1 && M.song.tracks[t2].patch.paths[0].free === 1, 'FREE on every copy');
      // renamed: every copy follows; deleted: the copies stay, the sound's own
      C.exec('paths.name', { i: 0, value: 'hook' }); assert(V.patch().paths[0].lib === 'HOOK' && M.song.tracks[t2].patch.paths[0].lib === 'HOOK', 'renamed everywhere');
      C.exec('paths.derive', { i: 0, how: 'reverse' }); assert.strictEqual(M.song.paths.length, 2); assert.deepStrictEqual(M.song.paths[1].places.map(q => q.x), M.song.paths[0].places.map(q => q.x).reverse(), 'derived: backwards');
      C.exec('paths.delete', { i: 0 }); assert(V.patch().paths[0].places.length === 3 && !V.patch().paths[0].lib, 'deleted: the sound keeps its copy');
    } finally { pg.draw = d0; H.frames(1); }
  };

  T['cube kit: the CUBE page has one strip and one set of path tools over its four views, and the PATHS beside them'] = async () => {
    const t = setup(); U.cubeView = {}; C.exec('table.open', { t }); H.frames(2);
    assert.strictEqual(U.table.view, 2);
    for (const v of ['wire', 'frames', 'slices', 'ribbon']) assert.strictEqual((K.cube.state('tb.k.' + v) || {}).view, v, v);
    const tools = K.hits.filter(q => /\.(wander|retrace|rec|view|expand)$/.test(q.id) && /^tb\./.test(q.id)).map(q => q.id).sort();
    assert.deepStrictEqual(tools, ['tb.k.rec', 'tb.k.retrace', 'tb.k.wander'], 'one set of path tools, no view buttons: ' + tools);
    assert.strictEqual(H.texts.filter(q => q.s === 'WANDER').length, 1, 'WANDER said once');
    assert(H.hit('tb.paths.new'), 'the PATHS beside the cube');
    lints('CUBE, one strip');
  };
  return T;
};
