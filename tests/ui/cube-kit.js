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
    wander: { cmd: 'cube.wander', args: { k: 0 } }, retrace: { cmd: 'cube.retrace', args: { k: 0 } } }, o);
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
    const ambers = () => { let k = 0; const f0 = G.fill; G.fill = (x, y, w, h, c) => { if (c === 'amber') ++k; return f0(x, y, w, h, c); }; try { H.frames(1); } finally { G.fill = f0; } return k; };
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
    assert(H.hit('op0.cube.view'), 'the cube on the card: ' + K.hits.filter(h => /^op0\./.test(h.id)).map(h => h.id + ' ' + h.w).join(', ')); lints('SOUND with a cube oscillator');
    H.clickId('op0.cube.expand'); H.frames(1);
    assert.strictEqual(V.cubeWideOp(V.patch()), 0, 'expanded'); assert.strictEqual(K.cube.state('op0.cube').view, 'wire', 'WIRE when wide');
    const wr = H.hit('op0.cube.wire'); assert(wr && wr.w > 400, 'the width of the page');
    lints('SOUND with the cube expanded');
    C.exec('path.add', {}); C.exec('op.value', { k: 0, key: 'drive', value: 1 }); H.frames(1); lints('SOUND, the cube on a path');
    H.clickId('op0.cube.expand'); assert.strictEqual(V.cubeWideOp(V.patch()), -1, 'narrow again');
  };
  return T;
};
