// AN EFFECT'S PICTURE, one element of the kit (K.picture, ui/os/toolkit/picture.js; docs/PICTURES.md): each of the five
// kinds, measured from a factory effect of its own (S88Effect.probe: ECHO's taps, ZDF FILTER's response, COMPRESSOR's
// and DRIVE's transfers, AUTOPAN's cycle, DOUBLER's field), drawn at 30, 60, 120 and 240 px with the lints clean and the
// size ladder kept; a handle dragged sets its values once a frame and is one undo step on the effect's insert, and on
// every kind its point goes where the pointer goes; the keys step it, each key counted however fast; a double-click is
// one undo step; a lone shade rail takes the keys; every handle grabbed at least 13 px, inside the frame; no alpha.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, G } = H, C = window.S88C, Doc = window.S88Doc, A = window.S88App, E = window.S88Effect;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()], K.textCheck(H.texts, K.hits)], [[], [], [], [], [], []], 'the lints hold on ' + what); };
  // the factory ECHO on a track's insert: its program, read, and where its insert is
  const echo = async () => {
    await C.exec('song.init', {}, { confirmed: true }); H.page('design');
    const o = await A.splOpen('effects/echo'), r = await A.splRun(o.src); assert(r.ok, r.error);
    const n0 = M.song.tracks.map(tr => A.inserts(tr).length); C.exec('design.use'); H.frames(1);
    const t = M.song.tracks.findIndex((tr, i) => A.inserts(tr).length > n0[i]); assert(t >= 0, 'the echo on a track');
    const p = M.song.micro[U.design.prog];
    return { t, slot: A.inserts(M.song.tracks[t]).length - 1, p, read: E.from(A.designText(p)) };
  };
  /** the echo's handles, bound to its insert: TIME across, FEEDBACK up, TONE a shade; each set counted @param {any} fx @param {Record<string, number>} calls */
  const handles = (fx, calls) => [['across', 0], ['up', 1], ['shade', 2]].map(([role, k]) => {
    const args = { t: fx.t, slot: fx.slot, k }, b = C.bind('insert.param', args), c = fx.read.face.controls[k];
    return { role, value: b.get() / 100, label: c.label, text: String(Math.round(window.S88Spl.controlNumber(c, b.get() / 100))) + c.unit, cmd: 'insert.param', args, def: 0.5,
      set: (v, merge) => { calls[role] = (calls[role] || 0) + 1; C.exec('insert.param', Object.assign({}, args, { value: Math.round(v * 100) }), merge ? { merge } : {}); } };
  });
  const knobs = fx => [0, 1, 2, 3].map(k => C.bind('insert.param', { t: fx.t, slot: fx.slot, k }).get());
  /** each kind measured from a factory effect of its own, at its defaults @returns {Promise<[string, any][]>} */
  const own = async () => { const out = [];
    for (const [kind, name] of [['taps', 'echo'], ['response', 'zdf-filter'], ['transfer', 'compressor'], ['transfer', 'drive'], ['cycle', 'autopan'], ['field', 'doubler']]) {
      const o = await A.splOpen('effects/' + name), r = E.from(o.src), d = E.probe(r, null, kind, { bpm: M.song.bpm });
      assert(d.ok && d.kind === kind && r.face.picture && r.face.picture.kind === kind, name + ': its own ' + kind + ' measured'); out.push([kind, d]);
    }
    return out; };
  // draw the picture alone on a page (the page's draw put back after)
  let box = { w: 240, h: 240 }, make = () => null;
  const withPicture = async fn => { const pg = V.page('sound'), d0 = pg.draw;
    pg.draw = r => { K.panel(r.x + 10, r.y + 10, Math.max(box.w, 120) + 12, box.h + 30, 'A PICTURE', { own: 't3' }); const o = make(); if (o) K.picture('pk', r.x + 16, r.y + 32, box.w, box.h, o); K.owner(null); };
    try { H.page('sound'); H.frames(2); return await fn(); } finally { pg.draw = d0; box = { w: 240, h: 240 }; make = () => null; H.frames(1); } };

  T['picture kit: each kind, measured from a factory effect of its own, drawn at 30, 60, 120 and 240 px, the lints clean, the ladder kept, no alpha'] = async () => {
    const start = V.clone(M.song);
    try {
      const fx = await echo(), calls = {};
      const src = require('fs').readFileSync(require('path').join(__dirname, '../../ui/os/toolkit/picture.js'), 'utf8');
      assert(!/G\.alpha\(|fillStyle|globalAlpha/.test(src), 'no alpha: every colour solid');
      const kinds = await own();
      assert(kinds.some(([k, d]) => k === 'transfer' && d.scale === 'db'), 'a compressor\'s transfer in dB');
      await withPicture(async () => {
        for (const [kind, data] of kinds) {
          for (const s of [30, 60, 120, 240]) {
            box = { w: s, h: s }; make = () => ({ kind, data, handles: handles(fx, calls), col: 't3', click: () => C.exec('view.more', { id: 'pk' }), cmd: 'view.more' });
            H.frames(1); const m = K.picture.state('pk').m;
            assert.strictEqual(m.step, s < 40 ? 'glyph' : s < 70 ? 'face' : 'full', kind + ' at ' + s + ': the ladder');
            assert.strictEqual(!!H.hit('pk.pt'), s >= 70, kind + ' at ' + s + ': handles only above 70 px');
            assert.strictEqual(m.texts > 0, s >= 70, kind + ' at ' + s + ': the values said only above 70 px');
            if (s >= 60) assert.strictEqual(m.read, 2, kind + ' at ' + s + ': what is read 2 px');
            if (s >= 70) assert(m.grab >= 13 && m.handle === 7, kind + ' at ' + s + ': handles 7 px, grabbed 13: ' + JSON.stringify(m));
            if (s >= 70) { const bx = K.picture.state('pk').box; // (every grab inside the frame, its 1 px edge the last)
              for (const g of K.hits.filter(q => /^pk\./.test(q.id))) assert(g.x >= bx.x && g.y >= bx.y && g.x + g.w <= bx.x + bx.w - 1 && g.y + g.h <= bx.y + bx.h - 1, kind + ' at ' + s + ': ' + g.id + ' grabbed inside the frame: ' + JSON.stringify([g.x, g.y, g.w, g.h, bx])); }
            lints(kind + ' at ' + s + ' px');
          }
          // wide and short, tall and narrow
          for (const [w, h] of [[300, 72], [90, 200]]) { box = { w, h }; make = () => ({ kind, data, handles: handles(fx, calls), col: 't3' }); lints(kind + ' at ' + w + ' x ' + h); }
        }
        assert.deepStrictEqual(calls, {}, 'drawing sets nothing');
      });
    } finally { Doc.load(start); H.frames(1); }
  };

  T['picture kit: a handle dragged sets its values once a frame, through the insert, one undo step; Shift is fine; the keys step it; the grab reaches 13 px'] = async () => {
    const start = V.clone(M.song);
    try {
      const fx = await echo(), calls = {};
      await withPicture(async () => {
        make = () => ({ kind: 'taps', data: E.probe(fx.read, knobs(fx), 'taps', { bpm: M.song.bpm }), handles: handles(fx, calls), col: 't3' });
        H.frames(2);
        const pt = H.hit('pk.pt'); assert(pt && pt.w >= 13 && pt.h >= 13, 'the point grabbed 13 px at least');
        const [px, py] = H.center(pt);
        // grabbed from 4 px past its drawn square (7 px: 3 each side), every way
        for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) assert.strictEqual((K.find(px + dx, py + dy) || {}).id, 'pk.pt', 'grabbed ' + dx + ',' + dy + ' from its middle');
        const well = K.picture.state('pk');
        assert(well && well.m.step === 'full');
        const k0 = knobs(fx), n0 = Doc.history.length;
        H.frames(1); H.down(px, py);
        for (let f = 1; f <= 4; ++f) {
          for (const r of Object.keys(calls)) delete calls[r];
          H.move(px + f * 10 - 5, py - f * 6 + 3); H.move(px + f * 10, py - f * 6); // (two moves between frames)
          H.frames(1);
          assert(Object.values(calls).every(n => n === 1) && calls.across === 1 && calls.up === 1, 'frame ' + f + ': each value set once: ' + JSON.stringify(calls));
        }
        for (const r of Object.keys(calls)) delete calls[r];
        H.up(px + 40, py - 24); H.frames(1);
        assert(!calls.across && !calls.up, 'let go: nothing left to set: ' + JSON.stringify(calls));
        const k1 = knobs(fx);
        assert(k1[0] > k0[0] && k1[1] > k0[1] && k1[2] === k0[2], 'right and up: a longer delay and more repeats, the tone as it was: ' + k0 + ' to ' + k1);
        assert.strictEqual(Doc.history.length, n0 + 1, 'the drag is one undo step');
        V.undo(); assert.deepStrictEqual(knobs(fx), k0, 'undone, both');
        // Shift: a tenth as fast
        H.frames(2); const p2 = H.center(H.hit('pk.pt')), a0 = knobs(fx)[0];
        H.drag(p2[0], p2[1], p2[0] + 100, p2[1], 4, { shiftKey: true }); const fine = knobs(fx)[0] - a0; V.undo();
        H.frames(2); const p3 = H.center(H.hit('pk.pt'));
        H.drag(p3[0], p3[1], p3[0] + 100, p3[1], 4); const coarse = knobs(fx)[0] - a0; V.undo();
        assert(coarse > 0 && fine > 0 && fine * 5 < coarse, 'Shift a tenth as fast: ' + fine + ' against ' + coarse);
        // the shade's rail, up: brighter repeats
        H.frames(2); const sh = H.hit('pk.shade'); assert(sh && sh.w >= 13 && sh.h >= 13, 'the shade a rail with its handle');
        const t0 = knobs(fx)[2], n1 = Doc.history.length, [sx, sy] = H.center(sh);
        H.drag(sx, sy, sx, sy - 30); assert(knobs(fx)[2] > t0 && Doc.history.length === n1 + 1, 'the rail dragged up: more tone, one undo step');
        // the keys: the handle pressed last, a twentieth a step, Shift a hundredth (an insert's knob holds no finer)
        H.frames(2); H.clickId('pk.pt'); const k2 = knobs(fx), n2 = Doc.history.length;
        H.key('ArrowRight'); H.key('ArrowUp');
        assert.deepStrictEqual(knobs(fx).slice(0, 2), [k2[0] + 5, k2[1] + 5], 'right and up: a step each');
        assert.strictEqual(Doc.history.length, n2 + 2, 'a key, an undo step');
        H.key('ArrowRight', { shiftKey: true }); H.key('ArrowUp', { shiftKey: true });
        assert.deepStrictEqual(knobs(fx).slice(0, 2), [k2[0] + 6, k2[1] + 6], 'Shift: a hundredth each, a knob\'s step');
        // keys faster than the frames: each counted, from the value the last one set
        const kf = K.keyFor.pk.fn, ev = key => ({ key, preventDefault() {}, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, repeat: false });
        kf(ev('ArrowRight')); kf(ev('ArrowRight')); kf(ev('ArrowUp')); kf(ev('ArrowUp')); H.frames(1);
        assert.deepStrictEqual(knobs(fx).slice(0, 2), [k2[0] + 16, k2[1] + 16], 'two keys a frame: both steps taken');
        // a double-click puts both back: one undo step
        H.frames(2); const n3 = Doc.history.length, [dx, dy] = H.center(H.hit('pk.pt')); H.dbl(dx, dy);
        assert.deepStrictEqual(knobs(fx).slice(0, 2), [50, 50], 'a double-click: both put back');
        assert.strictEqual(Doc.history.length, n3 + 1, 'a double-click: one undo step');
        lints('the taps after the edits');
        // a lone shade: its rail takes the keys
        make = () => ({ kind: 'taps', data: E.probe(fx.read, knobs(fx), 'taps', { bpm: M.song.bpm }), handles: handles(fx, calls).filter(q => q.role === 'shade'), col: 't3' });
        H.frames(2); assert(!H.hit('pk.pt'), 'no point'); H.clickId('pk.shade'); const t1 = knobs(fx)[2];
        H.key('ArrowUp'); H.key('ArrowUp'); H.key('ArrowUp');
        assert.strictEqual(knobs(fx)[2], t1 + 15, 'the lone rail: up three steps');
      });
    } finally { Doc.load(start); H.frames(1); }
  };

  T['picture kit: on every kind the point goes where the pointer goes'] = async () => {
    const start = V.clone(M.song);
    try {
      const fx = await echo(), calls = {}, kinds = await own();
      await withPicture(async () => {
        for (const [kind, data0] of kinds) {
          // (the point's values the echo's TIME and FEEDBACK, set on its insert; the drawing the kind's own)
          make = () => ({ kind, data: data0, handles: handles(fx, calls).filter(q => q.role !== 'shade'), col: 't3' });
          C.exec('insert.param', { t: fx.t, slot: fx.slot, k: 0, value: 30 }); C.exec('insert.param', { t: fx.t, slot: fx.slot, k: 1, value: 30 });
          H.frames(2); const [x0, y0] = H.center(H.hit('pk.pt'));
          H.drag(x0, y0, x0 + 40, y0 - 24, 4); H.frames(2);
          const [x1, y1] = H.center(H.hit('pk.pt'));
          assert(Math.abs(x1 - x0 - 40) <= 3 && Math.abs(y1 - y0 + 24) <= 3, kind + ': the point went where the pointer did, 40 right and 24 up: ' + [x1 - x0, y1 - y0]);
          assert(!K.picture.dragging('pk'), kind + ': let go');
        }
      });
    } finally { Doc.load(start); H.frames(1); }
  };
  return T;
};
