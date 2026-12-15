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

  // (docs/HIG.md 13, "Pixel rules") what a cube's frame drew, read back (K.cube.state(id).m): the point, the lines, the
  // grabs and the size ladder; a handle grabbed from 4 px past what is drawn; WIRE turns only after 4 px; a still cube
  // draws the same pixels frame after frame
  T['cube kit: the pixel rules: the point 15 px, near edges 2 and far 1, the edited path 2 and the others 1, grabs at least 13 px, the size ladder; still, the same pixels each frame'] = async () => {
    setup(); const was = K.still; K.still = true; const P = K.cube.PIX;
    try { await withCube(async () => {
      C.exec('path.add', {}); C.exec('path.add', {}); C.exec('op.value', { k: 0, key: 'drive', value: 1 }); make = () => pathed();
      U.cubeView = { kt: { v: 'wire' } }; H.frames(2);
      const m = K.cube.state('kt').m;
      assert.strictEqual(m.step, 'full', 'full at 420 by 300');
      assert(P.core >= 7 && m.point >= P.core + 8, 'the point a 7 px disc, outlined, ringed and outlined again: ' + m.point);
      assert.deepStrictEqual([m.near, m.far], [2, 1], 'near edges 2 px, far 1');
      assert.deepStrictEqual([m.pathSel, m.path], [2, 1], 'the edited path 2 px, another 1');
      assert(m.place >= 7, 'a place a 7 px square: ' + m.place); assert.strictEqual(m.read, 2, 'what is read 2 px');
      assert.strictEqual(m.lattice, 0, 'no dotted lattice'); assert.strictEqual(m.corners, 8, 'the eight corners'); assert(m.ticks > 0 && m.ticks <= 3 * P.ticks, 'a few strong ticks: ' + m.ticks);
      assert(m.grab >= 13 && P.grab >= 13, 'every handle grabbed at least 13 px: ' + m.grab);
      // near misses grab: 4 px past the point's drawn edge
      const pt = H.hit('kt.wire.pt'), [px, py] = H.center(pt), r = Math.floor(m.point / 2);
      for (const [dx, dy] of [[r + 3, 0], [-(r + 3), 0], [0, r + 3], [0, -(r + 3)]]) assert.strictEqual((K.find(px + dx, py + dy) || {}).id, 'kt.wire.pt', 'grabbed ' + (r + 3) + ' px out');
      // a drag of empty WIRE under 4 px does not turn it
      const wr = H.hit('kt.wire'), free = (() => { for (let fy = 0.1; fy < 0.95; fy += 0.05) for (let fx = 0.05; fx < 0.5; fx += 0.05) { const x = wr.x + wr.w * fx, y = wr.y + wr.h * fy; if ((K.find(x, y) || {}).id === 'kt.wire' && (K.find(x + 3, y) || {}).id === 'kt.wire') return [x, y]; } return null; })();
      assert(free, 'empty WIRE'); const v0 = JSON.stringify(U.cubeView.kt); H.drag(free[0], free[1], free[0] + 3, free[1], 3); assert.strictEqual(JSON.stringify(U.cubeView.kt), v0, 'a 3 px drag does not turn it');
      // still: the same pixels, frame after frame
      const bx = K.cube.state('kt').box, inBox = (/** @type {any[]} */ a) => a[0] >= bx.x && a[1] >= bx.y && a[0] < bx.x + bx.w && a[1] < bx.y + bx.h; // (the cube's own pixels: the page's meters move)
      const rec = () => { const out = [], f0 = G.fill, l0 = G.line, d0 = G.disc; G.fill = (...a) => { if (inBox(a)) out.push(['f', ...a]); return f0(...a); }; G.line = (...a) => { if (inBox(a)) out.push(['l', ...a]); return l0(...a); }; G.disc = (...a) => { if (inBox(a)) out.push(['d', ...a]); return d0(...a); };
        try { H.frames(1); } finally { G.fill = f0; G.line = l0; G.disc = d0; } return JSON.stringify(out); };
      H.move(-50, -50); H.frames(2); const r1 = rec(); assert(r1.length > 100, 'its pixels recorded'); assert.strictEqual(rec(), r1, 'a still cube draws the same pixels each frame');
      // the ladder, by size: a glyph, the point on one face, two pads, the full view; EXPAND from 40 px
      make = () => desc(); U.cubeView = {};
      for (const [s, step, pads] of [[30, 'glyph', []], [60, 'face', ['kt.xy']], [90, 'two', ['kt.xy', 'kt.zy']], [160, 'full', null]]) {
        box = { w: s, h: s }; H.frames(1); assert.strictEqual(K.cube.state('kt').step, step, step + ' at ' + s + ' px');
        if (pads) assert.deepStrictEqual(['kt.xy', 'kt.zy', 'kt.xz'].filter(id => H.hit(id)), pads, 'the pads at ' + s);
        assert.strictEqual(!!H.hit('kt.expand'), s >= K.cube.LADDER.glyph, 'EXPAND from 40 px, at ' + s);
        if (step === 'face') assert.strictEqual(K.cube.state('kt').m.ticks, 0, 'the face: no lattice');
        if (s >= 60) lints('the ladder at ' + s);
      }
    }); } finally { K.still = was; }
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

  // (docs/HIG.md 13, "Pixel rules") FRAMES' places grabbed as in the other views: each twice, its reach (4 px past it)
  // under them all, then its own square (PIX.grab) over them; places crowded into one cell, each pressed is its own
  T['cube kit: FRAMES\' places have the two-layer grab: each its reach under all, its own square over them; crowded places stay apart'] = async () => {
    setup();
    C.exec('path.add', {}); C.exec('path.set', { n: 0, places: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, time: 500 }, { x: 0, y: 0, z: 0, time: 500 }, { x: 127, y: 127, z: 0, time: 500 }], loop: -1, rel: -1 }); C.exec('op.value', { k: 0, key: 'drive', value: 1 });
    make = pathed;
    try { await withCube(async () => {
      U.cubeView = { kt: { v: 'frames' } }; H.frames(2);
      const P = K.cube.PIX, hs = K.hits.map((h, i) => ({ h, i })).filter(q => /^kt\.fp\d+$/.test(q.h.id)), n = V.patch().paths[0].places.length;
      assert.strictEqual(hs.length, 2 * n, 'each place twice: ' + hs.map(q => q.h.id + ' ' + q.h.w).join(', '));
      const reach = hs.slice(0, n), own = hs.slice(n);
      assert(reach.every(q => q.h.w > P.grab) && own.every(q => q.h.w === P.grab), 'its reach first (' + reach.map(q => q.h.w) + '), then its own ' + P.grab + ' px square (' + own.map(q => q.h.w) + ')');
      // the three in the first cell, side by side: a press on each, and just beside it toward the next, is that one
      for (let i = 0; i < 3; ++i) { const [cx, cy] = H.center(own[i].h); assert.strictEqual((K.find(cx, cy) || {}).id, 'kt.fp' + i, 'place ' + (i + 1) + ' at its middle');
        assert.strictEqual((K.find(cx + (i < 2 ? 5 : -5), cy) || {}).id, 'kt.fp' + i, 'place ' + (i + 1) + ', 5 px toward its neighbour'); }
    }); } finally { C.exec('path.remove', { n: 0 }); }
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

  T['cube kit: on SOUND an oscillator card shows its cube; its EXPAND lays it over the page, WIRE; the lints hold'] = async () => {
    setup(); H.page('sound'); H.frames(2);
    assert(H.hit('op0.cube.wire') && !H.hit('op0.cube.view'), 'the cube on the card, no strip of its own: ' + K.hits.filter(h => /^op0\./.test(h.id)).map(h => h.id + ' ' + h.w).join(', ')); lints('SOUND with a cube oscillator');
    assert(!H.hit('op0.pos') && !H.hit('op0.posY'), 'the point is SHAPE and WIDTH: no bars for them');
    assert(H.hit('snd.k.view') && H.hit('snd.k.wander') && !K.hits.some(h => /^op[1-3]\.cube\.(view|wander)$/.test(h.id)), 'one strip on the page (docs/HIG.md 13)');
    { const c = K.cube.state('op0.cube').box, e = H.hit('op0.cube.expand'); assert(e && e.x + e.w <= c.x + c.w && e.x + e.w >= c.x + c.w - 4 && e.y <= c.y + 4, 'EXPAND at the cube\'s top right corner'); }
    H.clickId('op0.cube.expand'); H.frames(1);
    assert.strictEqual(U.cubeFocus, 'op0.cube', 'laid over the page'); assert.strictEqual(K.cube.state('op0.cube').view, 'wire', 'WIRE, large');
    const wr = H.hit('op0.cube.wire'); assert(wr && wr.w > 400, 'most of the page: ' + (wr && wr.w));
    lints('SOUND with the cube expanded');
    C.exec('path.add', {}); C.exec('op.value', { k: 0, key: 'drive', value: 1 }); H.frames(1); lints('SOUND, the cube on a path');
    H.clickId('op0.cube.expand'); H.frames(1); assert.strictEqual(U.cubeFocus, null, 'the same control closes it'); assert(H.hit('op1.cube.wire'), 'the cards again');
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
      H.frames(1); const free = (() => { for (let fy = 0.3; fy < 0.95; fy += 0.1) for (let fx = 0.3; fx < 0.95; fx += 0.1) { const t = K.find(fc.x + fc.w * fx, fc.y + fc.h * fy); if (t && t.id === 'v.cube.wire') return [fc.x + fc.w * fx, fc.y + fc.h * fy]; } return [fc.x + fc.w / 2, fc.y + fc.h / 2]; })(); // (empty space: not a handle of the envelope's)
      H.move(free[0], free[1]); H.frames(4); // (the strip draws before the cube: it reads the hover a frame later than the cube)
      const said = H.texts.filter(t => Math.abs(t.y - H.hit('snd.k.view').y - 7) <= 4).sort((a, b) => a.x - b.x).map(t => t.s).join(' '); // (the strip's words, as drawn)
      assert(/HERE OPENS TO \d+ +CUT \d+ RES \d+ ENV [+-]?\d+/.test(said), 'HERE: the cutoff and where the envelope takes it, each in its own units: ' + said);
      H.move(-100, -100); H.frames(2);
    } finally { V.setSong(start); U.cubeView = {}; H.frames(1); }
  };

  // (docs/HIG.md 13, "Never a cube without a path") the filter's envelope is its path, edited on it; REC records it
  T['cube kit: SOUND\'s filter envelope is a path along CUT, each place and time a drag in one undo; REC and WANDER make the path the filter walks, routed by MOD'] = async () => {
    const start = V.clone(M.song);
    try {
      await window.S88App.facesReady; setup(); Object.assign(V.patch(), { filter: 1, cut: 40, res: 20, fenv: 40, menv: { a: 100, d: 300, s: 50, r: 400 } }); Doc.sync(); Doc.seal();
      H.page('sound'); C.exec('cube.view', { id: 'v.cube', v: 'wire' }); H.frames(2);
      // in the voice panel's small WIRE the envelope is edited too: its four places (fixed: no leg pulls one out) and the
      // point, each a handle; empty space still takes an LFO's drop (its dest), and a drag there turns it
      { const bg = H.hit('v.cube.wire'); assert(bg && bg.dest, 'small: empty space a drop target'); }
      assert([0, 1, 2, 3].every(i => H.hit('v.cube.wire.p' + i)) && H.hit('v.cube.wire.pt') && !H.hit('v.cube.wire.l1'), 'small: four places and the point, no leg handles');
      // the sustain where the point is (S 0: the held level CUT's own, as in most sounds): the point is still the
      // topmost handle there, and a drag of it moves the filter, not the envelope; REC armed, the drag is recorded
      for (const rec of [false, true]) {
        Object.assign(V.patch(), { menv: { a: 100, d: 300, s: 0, r: 400 } }); Doc.sync(); Doc.seal(); H.frames(2);
        const pt = H.hit('v.cube.wire.pt'), c = [pt.x + pt.w / 2, pt.y + pt.h / 2]; assert.strictEqual(K.find(c[0], c[1]).id, 'v.cube.wire.pt', 'the point the topmost handle where it is');
        if (rec) { H.clickId('snd.k.rec'); assert(U.cubeRec['snd.k'], 'armed'); }
        const s0 = JSON.stringify(V.patch().menv), c0 = V.patch().cut, n = steps(); H.drag(c[0], c[1], c[0] + 24, c[1] - 12, 8); H.frames(1);
        assert(V.patch().cut !== c0 && JSON.stringify(V.patch().menv) === s0, 'a drag of the point moves the filter, not the envelope: ' + [c0, V.patch().cut, JSON.stringify(V.patch().menv)]);
        assert.strictEqual(steps(), n + 1, 'one undo step');
        if (rec) assert(window.S88App.filterPath() >= 0 && !U.cubeRec['snd.k'], 'REC: the drag a path the filter walks');
        V.undo(); H.frames(1);
      }
      Object.assign(V.patch(), { menv: { a: 100, d: 300, s: 50, r: 400 } }); Doc.sync(); Doc.seal(); H.frames(2);
      lints('SOUND, the filter envelope in the voice panel\'s WIRE');
      // the RIBBON drags the times: A, D, R; the page's strip names the path edited and holds REC, RETRACE, WANDER, EXPAND
      C.exec('cube.view', { id: 'v.cube', v: 'ribbon' }); H.frames(2); lints('SOUND, the filter envelope on the RIBBON');
      let n0 = steps(); const t1 = H.hit('v.cube.rt1'); assert(t1, 'place 2\'s time a handle'); H.drag(t1.x + 4, t1.y + 4, t1.x + 34, t1.y + 4); H.frames(1);
      assert(V.patch().menv.a > 100, 'its time is A: ' + V.patch().menv.a); assert.strictEqual(steps(), n0 + 1, 'one undo step'); V.undo();
      const t3 = H.hit('v.cube.rt3'); n0 = steps(); H.drag(t3.x + 4, t3.y + 4, t3.x - 10, t3.y + 4); H.frames(1); assert(V.patch().menv.r < 400, 'the last is R: ' + V.patch().menv.r); V.undo();
      H.frames(3); assert(H.hit('snd.k.rec') && H.hit('snd.k.wander') && H.hit('snd.k.retrace') && H.hit('v.cube.expand'), 'REC, RETRACE, WANDER on the strip for the filter, EXPAND at its corner');
      // REC armed, a drag of the filter's point is a path the filter walks: PATH n to CUTOFF, RESONANCE and ENV at 100,
      // CUT, RES and ENV where the gesture was lowest, the path the motion above them; one undo step
      C.exec('cube.view', { id: 'v.cube', v: 'slices' }); H.frames(1); H.clickId('snd.k.rec'); assert(U.cubeRec['snd.k'], 'armed');
      const lib0 = (M.song.paths || []).length; n0 = steps(); const xy2 = H.hit('v.cube.xy');
      H.drag(xy2.x + xy2.w * 0.2, xy2.y + xy2.h * 0.8, xy2.x + xy2.w * 0.85, xy2.y + xy2.h * 0.2, 8); H.frames(1);
      assert.strictEqual((M.song.paths || []).length, lib0 + 1, 'a library path'); assert.strictEqual(steps(), n0 + 1, 'the drag and its path, one undo step');
      const n = window.S88App.filterPath(), mod = V.patch().mod.filter(m => m.amt && m.src >= 16);
      assert(n >= 0, 'the filter walks a path of the sound');
      assert.deepStrictEqual(mod.map(m => [m.src, m.dst, m.amt]), [[M.PATH_SRC(n, 0), 'CUTOFF', 100], [M.PATH_SRC(n, 1), 'RESONANCE', 100], [M.PATH_SRC(n, 2), 'ENV', 100]], 'routed by MOD');
      const pl = V.patch().paths[n].places; assert(pl.length >= 2 && Math.min(...pl.map(q => q.x)) === 0 && Math.max(...pl.map(q => q.x)) > 20, 'the motion above the rest: ' + JSON.stringify(pl.map(q => q.x)));
      assert(V.patch().cut <= 45, 'CUT where the gesture was lowest: ' + V.patch().cut);
      H.frames(1); lints('SOUND, the filter walking its path');
      V.undo(); assert.strictEqual((M.song.paths || []).length, lib0, 'undo takes it back'); assert.strictEqual(window.S88App.filterPath(), -1, 'and its routes');
      // WANDER: a loop round the point, the same way
      C.exec('filter.wander', { seed: 7 }); const m2 = window.S88App.filterPath(); assert(m2 >= 0 && V.patch().paths[m2].loop === 0, 'WANDER loops on the filter');
      V.undo();
      // EXPAND (its corner's): the filter's cube over the page, the song's PATHS beside it; a path dropped on it, the filter walks it
      H.clickId('v.cube.expand'); H.frames(2); { const o0 = H.hit('op0.cube.wire'), cov = o0 && K.find(o0.x + o0.w / 2, o0.y + o0.h / 2);
        assert(H.hit('v.cube.expand') && H.hit('v.cube.fx.paths.new') && H.hit('v.f.filter') && cov && !/^op0\./.test(cov.id), 'the filter over SOUND, the page under it out of reach: ' + (cov && cov.id)); }
      lints('SOUND, the filter\'s cube expanded');
      // expanded, WIRE edits the envelope beside the point: four places, each a handle, the point its own
      const ps = [0, 1, 2, 3].map(i => H.hit('v.cube.wire.p' + i)); assert(ps.every(Boolean) && H.hit('v.cube.wire.pt'), 'four places and the point, each a handle: ' + ps.map(Boolean));
      { const pt = H.hit('v.cube.wire.pt'); assert.strictEqual(K.find(pt.x + pt.w / 2, pt.y + pt.h / 2).id, 'v.cube.wire.pt', 'expanded: the point the topmost handle where it is'); }
      assert(H.texts.some(t => t.s === 'ENVELOPE') && H.hit('v.cube.rec') && H.hit('v.cube.wander'), 'its own strip names the path edited, with REC and WANDER');
      const mid = (/** @type {any} */ q) => { assert(q, 'a handle: ' + K.hits.filter(h => /^v\.cube/.test(h.id)).map(h => h.id).join(' ')); return [q.x + q.w / 2, q.y + q.h / 2]; };
      // the height: dragged on along CUT (away from the rest), ENV follows; CUT and RES stay; one undo step
      n0 = steps(); const [a0, a1] = [mid(ps[0]), mid(ps[1])];
      H.drag(a1[0], a1[1], a1[0] + (a1[0] - a0[0]) * 0.5, a1[1] + (a1[1] - a0[1]) * 0.5); H.frames(1);
      assert(V.patch().fenv > 40 && V.patch().cut === 40 && V.patch().res === 20, 'the height is ENV: ' + [V.patch().cut, V.patch().res, V.patch().fenv]); assert.strictEqual(steps(), n0 + 1, 'one undo step');
      V.undo(); assert.strictEqual(V.patch().fenv, 40, 'undone');
      // the sustain (place 2), dragged back toward the rest: a smaller share of the height
      H.frames(1); n0 = steps(); const a2 = mid(H.hit('v.cube.wire.p2')), b0 = mid(H.hit('v.cube.wire.p0'));
      H.drag(a2[0], a2[1], a2[0] + (b0[0] - a2[0]) * 0.5, a2[1] + (b0[1] - a2[1]) * 0.5); H.frames(1);
      assert(V.patch().menv.s < 50 && V.patch().fenv === 40, 'the sustain is S: ' + V.patch().menv.s); assert.strictEqual(steps(), n0 + 1, 'one undo step'); V.undo(); H.frames(1);
      C.exec('paths.new', {}); H.frames(2); const chip = H.hit('v.cube.fx.paths.p0'), big = H.hit('v.cube.wire'); assert(chip && big, 'a path to drag, the cube to drop it on');
      const spot = (() => { for (let fy = 0.2; fy < 0.95; fy += 0.1) for (let fx = 0.2; fx < 0.95; fx += 0.1) { const t = K.find(big.x + big.w * fx, big.y + big.h * fy); if (t && t.id === 'v.cube.wire') return [big.x + big.w * fx, big.y + big.h * fy]; } return null; })();
      assert(spot, 'empty space on the cube'); n0 = steps(); H.drag(chip.x + 8, chip.y + 8, spot[0], spot[1]); H.frames(1);
      assert(window.S88App.filterPath() >= 0 && V.patch().paths[window.S88App.filterPath()].lib === M.song.paths[0].name, 'dropped: the filter walks it'); assert.strictEqual(steps(), n0 + 1, 'one undo step');
      lints('SOUND, the filter expanded, walking a path');
      H.key('Escape'); H.frames(1); assert(!U.cubeFocus && H.hit('op0.cube.wire') && K.find(H.hit('op0.cube.wire').x + 20, H.hit('op0.cube.wire').y + 20).id !== 'v.cube.fx.away', 'Escape: the cards again');
    } finally { V.setSong(start); U.cubeView = {}; U.cubeRec = {}; H.frames(1); }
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

  T['cube kit: a path\'s tools change it where it is: SLOWER and FASTER (its clock where BARS holds the round), SMOOTH, SIMPLER and EVEN, one undo each, every copy laid again; in the PATHS panel and under the path\'s name on the strip'] = async () => {
    const t = setup(); delete M.song.paths; window.S88Doc.sync(); window.S88Doc.seal();
    const PM = window.S88App.pathMath, bpm = M.song.bpm, P = (x, y, time, more) => M.place(Object.assign({ x, y, z: 0, time }, more || {}));
    // the maths: places in, places out
    const zig = [P(0, 0, 0), P(20, 1, 100), P(40, 0, 100), P(60, 90, 300), P(80, 0, 100), P(100, 2, 100), P(127, 0, 300)];
    const len = pl => PM.length(pl, -1, bpm);
    assert.strictEqual(len(PM.tempo(zig, 2, bpm)), 2 * len(zig), 'SLOWER: twice as long'); assert.strictEqual(len(PM.tempo(zig, 0.5, bpm)), len(zig) / 2, 'FASTER: half');
    const synced = [P(0, 0, 0), P(60, 0, 0, { sync: 5 }), P(127, 0, 0, { sync: 9 })], slow = PM.tempo(synced, 2, bpm);
    assert.strictEqual(slow[1].sync, 4, 'a quarter note leg, slower: a half note, still on the tempo'); assert(slow[2].sync === 0 && Math.abs(slow[2].time - 2 * (2 / 3) * 60000 / bpm) <= 1, 'no division twice a triplet quarter: its ms');
    assert(PM.eased(PM.ease(zig, true)) && !PM.eased(PM.ease(zig, false)), 'SMOOTH: every leg eased, or every leg straight');
    const sim = PM.simpler(zig, [-1, -1], bpm); assert.strictEqual(sim.places.length, 5, 'SIMPLER: about a third fewer (7 to 5)'); assert.strictEqual(len(sim.places), len(zig), 'as long as it was');
    assert(sim.places.some(q => q.y === 90) && sim.places[0].x === 0 && sim.places[4].x === 127, 'the sharp turn and both ends stay'); assert.deepStrictEqual(sim.map.filter(v => v >= 0), [0, 1, 2, 3, 4], 'where each place went');
    assert.strictEqual(PM.simpler(zig, [1, 5], bpm).map[1] >= 0 && PM.simpler(zig, [1, 5], bpm).map[5] >= 0, true, 'the loop and release places are kept');
    assert.strictEqual(PM.simpler(zig.slice(0, 2), [], bpm).places.length, 2, 'never under two');
    const ev = PM.even(zig, bpm); assert(ev.slice(1).every(q => q.time === ev[1].time) && Math.abs(len(ev) - len(zig)) <= 6, 'EVEN: the same time on every leg, the whole as long');
    assert.strictEqual(PM.said(4 * 60000 / bpm, bpm), '1 BAR'); assert.strictEqual(PM.said(8 * 60000 / bpm, bpm), '2 BARS'); assert.strictEqual(PM.said(3 * 60000 / bpm, bpm), '3 BEATS'); assert(/ S$/.test(PM.said(1300, 97)), 'else seconds');
    // a sound's own path, by command: one undo step each
    C.exec('path.add', {}); C.exec('path.set', { n: 0, places: zig, loop: 0 }); C.exec('op.value', { k: 0, key: 'drive', value: 1 });
    const sp = () => V.patch().paths[0]; let n = steps();
    C.exec('path.tool', { n: 0, how: 'slower' }); assert.strictEqual(len(sp().places), 2 * len(zig)); assert.strictEqual(steps(), n + 1, 'one undo step');
    C.exec('path.tool', { n: 0, how: 'faster' }); assert.strictEqual(len(sp().places), len(zig));
    C.exec('path.tool', { n: 0, how: 'smooth' }); assert(sp().places.every(q => q.smooth === 1)); assert(C.get('path.tool').on(C.ctx(), { n: 0, how: 'smooth' }), 'lit while every leg is eased');
    C.exec('path.tool', { n: 0, how: 'smooth' }); assert(sp().places.every(q => !q.smooth), 'again: straight');
    C.exec('path.tool', { n: 0, how: 'simpler' }); assert(sp().places.length === 5 && sp().loop === 0, 'SIMPLER, its loop point where it was');
    C.exec('path.tool', { n: 0, how: 'simpler' }); C.exec('path.tool', { n: 0, how: 'simpler' }); C.exec('path.tool', { n: 0, how: 'simpler' }); assert.strictEqual(sp().places.length, 2, 'down to two');
    assert(!C.can('path.tool', { n: 0, how: 'simpler' }) && C.whyNot('path.tool', { n: 0, how: 'simpler' }), 'and no further, said why');
    // on the strip: the path's name and its length a button, its menu the tools
    const pg = V.page('sound'), d0 = pg.draw;
    pg.draw = r => { K.cubeBar('kb', r.x + 16, r.y + 10, 500, Object.assign(pathed(), { of: 'kt' })); K.cube('kt', r.x + 16, r.y + 32, 300, 200, pathed()); K.paths('kp', r.x + 340, r.y + 40, 320, 110); };
    try {
      H.page('sound'); H.frames(2);
      const chip = H.hit('kb.path'); assert(chip, 'the path on the strip'); assert(H.texts.some(x => /^PATH · /.test(x.s)), 'its name and how long a round is');
      H.clickId('kb.path'); H.frames(1); assert(K.menu && K.menu.opts.map(o => o.label).join() === 'SLOWER,FASTER,SMOOTH,SIMPLER,EVEN', 'its menu: the five tools'); K.menu = null;
      // kept in the library: the same tools change the library's path and every copy
      C.exec('path.set', { n: 0, places: zig, loop: 0 }); C.exec('paths.keep', { n: 0 }); H.frames(2);
      for (const how of ['slower', 'faster', 'smooth', 'simpler']) assert(H.hit('kp.' + how), 'PATHS: ' + how + ' in the chosen path\'s row');
      assert(H.hit('kp.len') || H.texts.some(x => / S$| BARS?$| BEATS?$/.test(x.s)), 'and its length');
      lints('the PATHS panel with its tools');
      n = steps(); H.clickId('kp.slower'); assert.strictEqual(steps(), n + 1); assert.strictEqual(len(M.song.paths[0].places), 2 * len(zig), 'SLOWER: the library\'s'); assert.strictEqual(len(sp().places), 2 * len(zig), 'and the copy the sound plays');
      H.clickId('kp.simpler'); assert(M.song.paths[0].places.length === 5 && sp().places.length === 5, 'SIMPLER on both');
      C.exec('path.tool', { n: 0, how: 'smooth' }); assert(M.song.paths[0].places.every(q => q.smooth === 1), 'from the sound\'s copy: the library\'s too');
      // its clock holds the round to bars: SLOWER and FASTER move the bars, the places as they were
      C.exec('paths.clock', { i: 0, key: 'bars', value: 2 }); const before = JSON.stringify(M.song.paths[0].places);
      C.exec('paths.tool', { i: 0, how: 'slower' }); assert.strictEqual(M.song.paths[0].bars, 4, 'two bars round, slower: four'); assert.strictEqual(JSON.stringify(M.song.paths[0].places), before);
      C.exec('paths.tool', { i: 0, how: 'faster' }); C.exec('paths.tool', { i: 0, how: 'faster' }); assert.strictEqual(M.song.paths[0].bars, 1); H.frames(1);
      assert(H.texts.some(x => x.s === '1 BAR' || /· 1 BAR$/.test(x.s)), 'said: 1 BAR');
    } finally { pg.draw = d0; H.frames(1); }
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

  // ======================================================================= the kit for the pages to come (docs/CUBE.md, "Paths are first-class")
  // a path kept in the test, changed through a CubePathEdit of its own (each change counted as one step)
  const local = (places, o = {}) => { const P = { places: places.map(q => Object.assign({}, q)), loop: -1, rel: -1, axis: o.axis, name: o.name, steps: 0, orders: [] };
    P.pe = { cmds: ['path.addPlace', 'path.place', 'path.delPlace'],
      add: (i, p) => { P.places.splice(i, 0, { x: p[0], y: p[1], z: p[2], time: 300 }); ++P.steps; },
      move: (i, p) => { Object.assign(P.places[i], { x: p[0], y: p[1], z: p[2] }); ++P.steps; },
      del: i => { P.places.splice(i, 1); ++P.steps; },
      time: (i, ms) => { P.places[i].time = ms; },
      order: (i, to) => { const [q] = P.places.splice(i, 1); P.places.splice(to, 0, q); P.orders.push([i, to]); ++P.steps; } };
    P.path = () => ({ places: P.places, loop: -1, rel: -1, axis: P.axis, name: P.name }); return P; };

  T['cube kit: several points on one cube (a stage): each its handle and name, a drag of any one is one undo step and chooses it; the chosen one takes the keys; names never overlap'] = async () => {
    setup(); [1, 2].forEach(k => Object.assign(V.patch().ops[k], { type: 'TABLE', table: 'BASICS', pos: 40 * k, posY: 30 * k, posZ: 0 })); Doc.sync(); Doc.seal(); U.cubeSel = {};
    const pt = k => ({ id: 'op' + k, name: ['ALPHA', 'BETA', 'GAMMA'][k], col: ['t4', 't2', 't0'][k], point: ['pos', 'posY', 'posZ'].map(key => C.bind('op.value', { k, key })) });
    make = () => desc({ point: null, points: [0, 1, 2].map(pt), record: null, audition: null });
    await withCube(async () => {
      U.cubeView = { kt: { v: 'wire' } }; H.frames(1);
      assert(H.hit('kt.wire.pt') && H.hit('kt.wire.q1') && H.hit('kt.wire.q2'), 'the chosen point and the others, each a handle');
      for (const nm of ['ALPHA', 'BETA', 'GAMMA']) assert(H.texts.some(t => t.s === nm), nm + ' named beside its point');
      lints('a stage of three points, WIRE');
      U.cubeView = { kt: { v: 'slices' } }; H.frames(1); lints('a stage of three points, SLICES');
      const q1 = H.hit('kt.xy.q1'); assert(q1, 'another point\'s handle on a pad'); const [x1, y1] = H.center(q1), n = steps(), a0 = op0().pos;
      H.drag(x1, y1, x1 + 30, y1 - 20); H.up(x1 + 30, y1 - 20); H.frames(1);
      assert(V.patch().ops[1].pos > 40 && V.patch().ops[1].posY > 30, 'B moved: ' + V.patch().ops[1].pos + ', ' + V.patch().ops[1].posY); assert.strictEqual(op0().pos, a0, 'A stays');
      assert.strictEqual(steps(), n + 1, 'one undo step for the drag'); assert.strictEqual(U.cubeSel['kt.pt'], 1, 'B is chosen');
      assert(H.hit('kt.xy.q0') && !H.hit('kt.xy.q1'), 'now A is one of the others');
      const b = V.patch().ops[1].pos; H.clickId('kt.zy'); H.key('ArrowRight'); assert(V.patch().ops[1].pos > b && op0().pos === a0, 'the keys move the chosen one');
      V.undo(); V.undo(); V.undo(); assert.deepStrictEqual([V.patch().ops[1].pos, V.patch().ops[1].posY], [40, 30], 'undone: the key, the press on the pad, the drag');
      // the names are never written over each other: two points at one place, the second's name goes aside or not at all
      Object.assign(V.patch().ops[2], { pos: 40, posY: 30 }); Doc.sync(); U.cubeView = { kt: { v: 'wire' } }; H.frames(2); lints('two points at one place');
      const nm = H.texts.filter(t => /^(ALPHA|BETA|GAMMA)$/.test(t.s)).map(t => ({ x: t.x, y: t.y, w: G.tw(t.s, 'small') }));
      for (let i = 0; i < nm.length; ++i) for (let j = i + 1; j < nm.length; ++j) assert(!(Math.abs(nm[i].y - nm[j].y) < 9 && nm[i].x < nm[j].x + nm[j].w && nm[j].x < nm[i].x + nm[i].w), 'names apart: ' + JSON.stringify(nm));
    });
  };

  T['cube kit: places that are fixed (lattice: marks): a click on a mark adds it to the path, a place drags from mark to mark, the marks do not move, the RIBBON reorders; no point needed'] = async () => {
    setup(); const at = [[0, 0, 0], [127, 0, 0], [127, 127, 0], [0, 127, 0]], L = local([0, 1].map(i => ({ x: at[i][0], y: at[i][1], z: 0, time: 500 })));
    make = () => ({ dims: [2, 2, 1], axes: ['DENSITY', 'ENERGY', 'BRIGHT'], col: 'g9', lattice: 'marks', marks: at.map((p, i) => ({ name: 'SCENE ' + (i + 1), at: p, drop: { cmd: 'cube.view', to() {} } })),
      paths: [L.path()], edit: 0, pathEdit: L.pe, flat: false });
    await withCube(async () => {
      U.cubeView = { kt: { v: 'slices' } }; H.frames(1);
      assert.strictEqual(K.cube.state('kt').drawn, null, 'no point: the path is all'); lints('a path on fixed places, SLICES');
      const pad = H.hit('kt.xy'); H.click(pad.x + pad.w * 0.4, pad.y + pad.h * 0.45); H.frames(12); assert.strictEqual(L.places.length, 2, 'a click between the places adds nothing');
      H.clickId('kt.xy.k2'); assert.strictEqual(L.places.length, 2, 'a click on a mark waits out a double-click'); H.frames(12);
      assert.deepStrictEqual([L.places.length, L.places[2].x, L.places[2].y], [3, 127, 127], 'then the mark is added, after the selected place'); assert.strictEqual(L.steps, 1);
      // a place dragged goes from mark to mark, never between
      H.frames(1); const p1 = H.hit('kt.xy.p1'), [x1, y1] = H.center(p1), k3 = H.center(H.hit('kt.xy.k3'));
      H.drag(x1, y1, (x1 + k3[0]) / 2, (y1 + k3[1]) / 2); assert.deepStrictEqual([L.places[1].x, L.places[1].y], [127, 0], 'halfway: still on its mark');
      H.drag(x1, y1, k3[0] + 3, k3[1] - 2); H.up(k3[0] + 3, k3[1] - 2); assert.deepStrictEqual([L.places[1].x, L.places[1].y], [0, 127], 'near another mark: on it');
      // a click on a place adds its mark after the selected place, not after itself (a scene already in the song, again)
      H.frames(1); U.cubeSel.kt = 0; H.frames(1); const sel0 = JSON.stringify(L.places[0]), mark2 = [L.places[2].x, L.places[2].y];
      H.clickId('kt.xy.p2'); H.frames(12); assert.deepStrictEqual([L.places.length, L.places[1].x, L.places[1].y], [4, ...mark2], 'a click on place 3: its mark added after the selected first');
      assert.strictEqual(JSON.stringify(L.places[0]), sel0, 'the first kept'); L.places.splice(1, 1); H.frames(1);
      // a double-click on a place takes it off, and adds nothing
      H.frames(1); const n0 = L.places.length; H.dbl(...H.center(H.hit('kt.xy.p2'))); H.frames(12); assert.strictEqual(L.places.length, n0 - 1, 'a double-click: a place off, none added');
      // FRAMES: the marks are not dragged here
      U.cubeView = { kt: { v: 'frames' } }; H.frames(1); assert(!K.hits.some(h => /^kt\.mk\d+$/.test(h.id)), 'no mark is a tag to drag'); lints('a path on fixed places, FRAMES');
      // RIBBON: the first place dragged past the last
      L.places.push({ x: 127, y: 127, z: 0, time: 500 }); U.cubeView = { kt: { v: 'ribbon' } }; H.frames(1);
      const r0 = H.hit('kt.ro0'), rl = H.hit('kt.ro' + (L.places.length - 1)); assert(r0 && rl, 'each place a handle on the ribbon');
      const first = JSON.stringify(L.places[0]); H.drag(...H.center(r0), rl.x + rl.w + 6, rl.y + 4); H.up(rl.x + rl.w + 6, rl.y + 4);
      assert.deepStrictEqual(L.orders[L.orders.length - 1], [0, L.places.length - 1], 'reordered: first to last'); assert.strictEqual(JSON.stringify(L.places[L.places.length - 1]), first);
      // and each place after the first has a grip over its line that drags its time
      const g1 = H.hit('kt.rt1'), t0 = L.places[1].time; assert(g1, 'a time grip on the ribbon'); H.drag(...H.center(g1), g1.x + 40, g1.y + 4); H.up(g1.x + 40, g1.y + 4);
      assert(L.places[1].time > t0, 'dragged later: ' + t0 + ' to ' + L.places[1].time);
      lints('a path on fixed places, RIBBON');
      U.cubeView = { kt: { v: 'wire' } }; H.frames(1); lints('a path on fixed places, WIRE'); assert(H.hit('kt.wire.k0') && !H.hit('kt.wire.l1'), 'marks to click in WIRE, no leg to pull a place out between them');
    });
  };

  T['cube kit: edit beside drag: with a path edited the point drags by its handle, the places by theirs, empty space adds; a path along one axis (an envelope) moves only that axis, its times beside it'] = async () => {
    setup(); C.exec('op.value', { k: 0, key: 'pos', value: 64 }); C.exec('op.value', { k: 0, key: 'posY', value: 40 }); Doc.seal();
    const L = local([{ x: 64, y: 0, z: 0, time: 0 }, { x: 110, y: 0, z: 0, time: 20 }, { x: 90, y: 0, z: 0, time: 300 }, { x: 64, y: 0, z: 0, time: 400 }], { axis: 'x' });
    make = () => desc({ paths: [L.path()], edit: 0, pathEdit: L.pe });
    await withCube(async () => {
      U.cubeView = { kt: { v: 'slices' } }; H.frames(1);
      const pt = H.hit('kt.xy.pt'); assert(pt && H.hit('kt.xy.p1'), 'the point and the places, each a handle'); lints('an envelope on the cube, SLICES');
      const n = steps(), [px, py] = H.center(pt); H.drag(px, py, px - 25, py - 25); H.up(px - 25, py - 25);
      assert(op0().pos < 64 && op0().posY > 40, 'the point dragged: ' + op0().pos + ', ' + op0().posY); assert.strictEqual(steps(), n + 1, 'one undo step'); assert.strictEqual(L.steps, 0, 'no place moved');
      V.undo(); H.frames(2);
      const p1 = H.hit('kt.xy.p1'), [x1, y1] = H.center(p1); H.drag(x1, y1, x1 - 20, y1 - 30); H.up(x1 - 20, y1 - 30);
      assert(L.places[1].x < 110, 'the place moved along its axis: ' + L.places[1].x); assert.deepStrictEqual([L.places[1].y, L.places[1].z], [40, 0], 'its other two where the point is, not where the hand went');
      const pad = H.hit('kt.xy'); H.click(pad.x + pad.w * 0.9, pad.y + pad.h * 0.9); assert.strictEqual(L.places.length, 5, 'empty space: a place added');
      assert.deepStrictEqual([L.places[2].x > 100, L.places[2].y, L.places[2].z], [true, 40, 0], 'after the selected place, on the axis: ' + JSON.stringify(L.places[2]));
      U.cubeView = { kt: { v: 'wire' } }; H.frames(2); lints('an envelope on the cube, WIRE');
      assert(H.texts.some(t => /^\d+ MS$/.test(t.s)), 'its times beside its places: ' + H.texts.filter(t => /MS/.test(t.s)).map(t => t.s));
      assert(H.hit('kt.wire.pt') && H.hit('kt.wire.p1'), 'WIRE: the point and the places to drag'); const wr = H.hit('kt.wire'), y0 = U.cubeView.kt.yaw;
      H.drag(wr.x + 6, wr.y + 6, wr.x + 60, wr.y + 10); H.up(wr.x + 60, wr.y + 10); assert(U.cubeView.kt.yaw !== y0, 'empty space turns');
      U.cubeView = { kt: { v: 'ribbon' } }; H.frames(1); lints('an envelope on the cube, RIBBON');
    });
  };

  T['cube kit: the strip says each axis in the field\'s units (its fmt, its choices), and never elides: what fits least is dropped'] = async () => {
    setup();
    const hz = { get: () => 500, set() {}, min: 0, max: 1000, fmt: v => v + ' HZ', cmd: 'op.value', args: { k: 0, key: 'pos' } }, ch = { get: () => 1, set() {}, min: 0, max: 2, opts: ['LOW', 'MID', { label: 'HIGH' }], cmd: 'op.value', args: { k: 0, key: 'posY' } };
    const o = { dims: [4, 3, 1], point: [hz, ch, null] };
    assert.strictEqual(K.cube.said(o, 0, 127), '1000 HZ', 'its fmt'); assert.strictEqual(K.cube.said(o, 1, 127), 'HIGH', 'its choices'); assert.strictEqual(K.cube.said(o, 1, 64), 'MID');
    assert.strictEqual(K.cube.said({ dims: [4, 1, 1], fmt: [v => 'AT ' + v] }, 0, 3), 'AT 3', 'o.fmt first');
    for (const w of [120, 170, 260, 420]) { box = { w, h: 130 }; make = () => desc({ title: 'A LONG TITLE FOR A CUBE', point: [hz, ch, C.bind('op.value', { k: 0, key: 'posZ' })] });
      await withCube(async () => { U.cubeView = { kt: { v: 'slices' } }; H.frames(2); lints('the strip at ' + w);
        const said = H.texts.filter(t => t.y < H.hit('kt.xy').y && /HZ|WIDTH|SHAPE|TITLE/.test(t.s)).map(t => t.s);
        assert(!H.texts.some(t => /…/.test(t.s)), 'nothing elided at ' + w + ': ' + said);
        if (w >= 260) assert(said.some(s => /SHAPE 500 HZ/.test(s)), 'X in hertz at ' + w + ': ' + said); }); }
  };

  T['cube kit: a set one layer deep is a sheet in WIRE, its frames a ridge each standing on it; it still turns, and squares on to a view that reads at once'] = async () => {
    setup();
    await withCube(async () => {
      U.cubeView = { kt: { v: 'wire' } };
      make = () => desc({ dims: [8, 1, 1] }); H.frames(1); assert(K.cube.state('kt').flat, 'flat'); assert.strictEqual(K.cube.state('kt').ridges, 8, 'a ridge a frame'); lints('a row of 8, WIRE');
      make = () => desc({ dims: [4, 3, 1] }); H.frames(1); assert.strictEqual(K.cube.state('kt').ridges, 12, 'a sheet of 4 by 3'); lints('a sheet of 4 by 3, WIRE');
      make = () => desc({ dims: [4, 2, 2] }); H.frames(1); assert(!K.cube.state('kt').flat && !K.cube.state('kt').ridges, 'a cube is a box');
      make = () => desc({ dims: [4, 3, 1] }); H.frames(1);
      const wr = H.hit('kt.wire'); H.drag(wr.x + 6, wr.y + 6, wr.x + 66, wr.y + 36); H.up(wr.x + 66, wr.y + 36); assert(U.cubeView.kt.yaw != null && Math.abs(U.cubeView.kt.yaw + 0.28) > 0.3, 'it turns');
      H.frames(20); H.dbl(wr.x + 6, wr.y + 6); assert(Math.abs(U.cubeView.kt.yaw + 0.28) < 1e-9 && Math.abs(U.cubeView.kt.pitch + 0.62) < 1e-9, 'squared on: looked down on, a little turned: ' + JSON.stringify(U.cubeView.kt));
      assert(H.hit('kt.wire.pt'), 'the point still has its handle');
      // SLICES: with no third axis set by hand, the X-Y pad alone, larger, what is read beside it (no empty X-Z, Z-Y)
      U.cubeView = { kt: { v: 'slices' } }; make = () => desc({ dims: [4, 3, 1], point: ['pos', 'posY'].map(key => C.bind('op.value', { k: 0, key })).concat([null]) }); H.frames(1);
      { const xy = H.hit('kt.xy'); assert(xy && !H.hit('kt.zy') && !H.hit('kt.xz'), 'one pad'); assert(xy.w >= box.w / 2 - 8, 'half the cube\'s width, beside what is read: ' + xy.w); } lints('a sheet of 4 by 3, SLICES');
      make = () => desc({ dims: [4, 3, 1] }); H.frames(1); assert(H.hit('kt.zy') && H.hit('kt.xz'), 'its depth set by hand: the three pads');
    });
  };

  T['cube kit: a cube with no point takes the page\'s take on its strip (REC, lit while it records)'] = async () => {
    setup(); delete U.cubeRec['kt.take']; // (the page's take here: cube.rec under a key of its own)
    make = () => desc({ point: null, record: null, take: { cmd: 'cube.rec', args: { id: 'kt.take' }, on: !!U.cubeRec['kt.take'], tip: 'Record a take' } });
    await withCube(async () => { H.frames(1); assert(H.hit('kt.rec'), 'REC on the strip'); H.clickId('kt.rec'); H.frames(1); assert(U.cubeRec['kt.take'], 'the page\'s take runs'); lints('a take on the strip'); delete U.cubeRec['kt.take']; });
  };

  T['cube kit: one set of path tools: the strip has REC and WANDER and the edited path\'s name, no NEW, DUP or DEL; MOD draws one strip for its CUBE LFOs'] = async () => {
    setup(); const L = local([{ x: 0, y: 0, z: 0 }, { x: 90, y: 90, z: 0, time: 300 }], { name: 'HOOK' });
    make = () => desc({ paths: [Object.assign(L.path(), { col: 't2l' })], edit: 0, pathEdit: L.pe });
    await withCube(async () => { H.frames(1);
      assert(H.hit('kt.rec') && H.hit('kt.wander') && H.texts.some(t => t.s === 'HOOK' && Math.abs(t.y - H.hit('kt.rec').y - 7) <= 4), 'REC, WANDER and the path\'s name on the strip');
      assert(!K.hits.some(h => /^kt\.(new|dup|del|make|name|bars|ratio|free)$/.test(h.id)), 'the PATHS panel\'s tools are not the strip\'s'); lints('the strip with a path\'s name'); });
    const start = V.clone(M.song);
    try { H.page('mod'); [0, 1].forEach(k => C.exec('lfo.shape', { k, value: 13 })); H.frames(2);
      assert(H.hit('md.l0.cube.c0') || H.hit('md.l0.cube.xy'), 'the CUBE LFOs\' cubes'); assert(H.hit('md.k.view') && !K.hits.some(h => /^md\.l\d\.cube\.(view|wander|rec)$/.test(h.id)), 'one strip on MOD, none a cube');
      lints('MOD, two CUBE LFOs');
    } finally { V.setSong(start); H.frames(1); }
  };

  T['cube kit: every path through a cube has its own moving point in its colour; a path no engine walks is walked by the song\'s time (K.cube.songAt)'] = async () => {
    setup(); const rings = []; const r0 = G.ring;
    make = () => desc({ paths: [{ places: [{ x: 0, y: 0, z: 0 }, { x: 127, y: 0, z: 0, time: 400 }], col: 't2l', live: [60, 0, 0] }, { places: [{ x: 0, y: 127, z: 0 }, { x: 127, y: 127, z: 0, time: 400 }], col: 't6l', live: [30, 127, 0] }] });
    await withCube(async () => { U.cubeView = { kt: { v: 'wire' } };
      G.ring = (x, y, r, c, w) => { rings.push(c); return r0(x, y, r, c, w); }; try { H.frames(1); } finally { G.ring = r0; }
      assert(rings.includes('t2l') && rings.includes('t6l'), 'each path\'s point in its colour: ' + rings); lints('two paths, each moving'); });
    const path = { places: [{ x: 0, y: 0, z: 0, time: 1000 }, { x: 127, y: 64, z: 0, time: 1000 }, { x: 0, y: 127, z: 0, time: 1000 }], loop: 0 };
    const a = K.cube.songAt('t1', path, { ms: 500 }); assert(Math.abs(a[0] - 63.5) < 1 && Math.abs(a[1] - 32) < 1, 'halfway along the first leg: ' + a);
    const b = K.cube.songAt('t1', path, { ms: 1500 }); assert(Math.abs(b[0] - 63.5) < 1 && Math.abs(b[1] - 95.5) < 1, 'stepped on from there: ' + b);
    const c = K.cube.songAt('t1', path, { ms: 250 }); assert(Math.abs(c[0] - 31.75) < 1, 'a seek back walks it again: ' + c);
    const d = K.cube.songAt('t1', path, { ms: 3500 }); assert(Math.abs(d[0] - 63.5) < 1 && Math.abs(d[1] - 32) < 1, 'round from its loop: ' + d);
    const was = M.transport; try { M.transport = Object.assign({}, was || {}, { playing: false }); assert.strictEqual(K.cube.songAt('t2', path), null, 'stopped: nowhere');
      M.transport = Object.assign({}, was || {}, { playing: true, posSteps: 4, bpm: 120 }); const e = K.cube.songAt('t2', path); assert(Math.abs(e[0] - 63.5) < 1, 'playing, a beat in (500 ms at 120): ' + e);
    } finally { M.transport = was; }
  };

  T['cube kit: a turn let go coasts gently: eased out within about 400 ms, its speed capped however fast the drag'] = async () => {
    setup(); const was = K.still; K.still = false;
    try { await withCube(async () => { U.cubeView = { kt: { v: 'wire' } }; H.frames(1);
      const wr = H.hit('kt.wire'), yaw = () => U.cubeView.kt.yaw;
      H.frames(1); H.down(wr.x + 6, wr.y + 6); for (let i = 1; i <= 4; ++i) H.move(wr.x + 6 + 90 * i, wr.y + 6); H.up(wr.x + 366, wr.y + 6);
      const y0 = yaw(); assert(K.cube.state('kt').coast, 'coasting'); let f = 0; while (K.cube.state('kt').coast && f < 40) { H.frames(1); ++f; }
      assert(f * 40 <= 440, 'stopped within about 400 ms: ' + f * 40 + ' ms'); const da = Math.abs(Math.atan2(Math.sin(yaw() - y0), Math.cos(yaw() - y0)));
      assert(da > 0.02 && da < 0.42, 'a short, gentle coast however fast the drag: ' + da.toFixed(3) + ' rad'); }); } finally { K.still = was; }
  };
  return T;
};
