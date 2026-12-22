// The radar (docs/STELLATE88.md 57.9, docs/HIG.md 9): a modelled kind's numbers as one shape on its SOUND card, a spoke
// each. Each corner is the field's own control (op.value: its tip, its M badge, MODULATE), dragged along its spoke; the
// dotted outline is the operator sound it was loaded as; KEEP keeps the shape as an operator sound of your own.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, A = window.S88App;
  const T = {};
  const OWN = ['partials', 'sample', 'table', 'fm'];
  const poly = () => M.song.tracks.findIndex(t => t.mode === 0);
  /** operator A of the first poly track made a kind, on a model; SOUND drawn */
  const kindOn = (ty, wave = 0) => { V.selectTrack(poly()); U.op = 0; H.page('sound'); C.exec('op.kind', { k: 0, type: ty }); C.exec('op.value', { k: 0, key: 'wave', value: wave }); H.page('sound'); return V.patch().ops[0]; };
  const numsOf = op => M.kindFields(op).filter(q => !OWN.includes(q[0]));
  const corner = key => { const h = H.hit('op0.' + key); assert(h, 'a corner for ' + key); return h; };
  const without = (op, ...keys) => { const o = V.clone(op); for (const k of keys) delete o[k]; return o; };

  T['radar: every kind and model draws one spoke a number, named on the card; a field another model has drops out'] = async () => {
    for (const ty of Object.keys(M.KINDS)) {
      const kd = M.KINDS[ty];
      for (let w = 0; w < kd.models.length; ++w) {
        const op = kindOn(ty, w), nums = numsOf(op), where = ty + ' ' + kd.models[w];
        const spokes = V.kindSpokes(op, 0);
        assert.deepStrictEqual(spokes.map(s => s.args.key), nums.map(q => q[0]), where + ': a spoke a number field, in the table\'s order');
        const big = !!H.hit('op0.radar.bg'); // (the card's room decides: a shape, or its smallest step, bars)
        if (['PIANO', 'WIND', 'BRASS', 'BUILT', 'GUITAR', 'STRUCK', 'WILD'].includes(ty) && nums.length >= 3) assert(big, where + ': the modelled instruments are shapes on the card');
        if (nums.length < 3) assert(!big, where + ': fewer than three numbers are bars');
        for (const [key, label] of nums) {
          const h = corner(key);
          assert.strictEqual(h.cmd, 'op.value', where + ': ' + label + ' is op.value');
          assert(h.dest && h.dest.id, where + ': ' + label + ' can be modulated');
          if (big) assert(h.float && h.w === 11, where + ': ' + label + ' a corner on the shape');
          else assert.strictEqual(h.h, K.H, where + ': ' + label + ' a bar (too few spokes, or too small)');
          assert(H.texts.some(x => x.s === label), where + ': ' + label + ' named');
        }
        // a field of another model (a key this model does not have): no corner, no name
        const mine = new Set(nums.map(q => q[0]));
        for (const [key, label] of kd.fields) if (!OWN.includes(key) && !mine.has(key)) {
          assert(!H.hit('op0.' + key), where + ': ' + label + ' (another model\'s) has no corner');
        }
        const ov = [...K.overlapCheck()].filter(s => /op0\./.test(s));
        assert.deepStrictEqual(ov, [], where + ': nothing over anything');
      }
    }
  };

  T['radar: a corner dragged along its spoke sets its field and nothing else, one undo step; shift is fine; a double-click, the wheel and the keys'] = async () => {
    const op0 = kindOn('PIANO'), before = V.clone(op0);
    // HAMMER, the top spoke: up is more
    let h = corner('pos'); const [x, y] = H.center(h);
    H.drag(x, y, x, y - 20);
    let op = V.patch().ops[0];
    assert(op.pos > before.pos, 'HAMMER rose: ' + before.pos + ' -> ' + op.pos);
    assert.deepStrictEqual(without(op, 'pos'), without(before, 'pos'), 'nothing else moved');
    const coarse = op.pos - before.pos;
    C.exec('edit.undo'); H.frames(1);
    assert.strictEqual(V.patch().ops[0].pos, before.pos, 'one undo step undoes the drag');
    // shift: a quarter as fast
    h = corner('pos'); const [x2, y2] = H.center(h);
    H.drag(x2, y2, x2, y2 - 20, 6, { shiftKey: true });
    const fine = V.patch().ops[0].pos - before.pos;
    assert(fine > 0 && fine < coarse, 'a fine drag moves less: ' + fine + ' against ' + coarse);
    // a double-click: its default
    h = corner('pos'); H.dbl(...H.center(h));
    assert.strictEqual(V.patch().ops[0].pos, h.def, 'a double-click resets HAMMER');
    // the wheel steps it
    const w0 = V.patch().ops[0].posY; h = corner('posY'); K.wheel(...H.center(h), 0, -1); H.frames(1);
    assert(V.patch().ops[0].posY > w0, 'the wheel steps STRIKE up');
    // the keys: pressed last, the arrows choose a spoke and step it
    const bg = H.hit('op0.radar.bg'); assert(bg, 'the well');
    H.click(bg.x + 3, bg.y + 3); // (a corner of the well: the press takes the nearest spoke, the keys follow)
    const sel = V.clone(V.patch().ops[0]);
    H.key('ArrowRight'); H.key('ArrowUp');
    const after = V.patch().ops[0], moved = Object.keys(after).filter(k => JSON.stringify(after[k]) !== JSON.stringify(sel[k]));
    assert.strictEqual(moved.length, 1, 'the arrow keys step one field: ' + moved);
    assert(numsOf(after).some(q => q[0] === moved[0]), 'a field of the radar');
  };

  T['radar: a route to a field draws its reach on the spoke; a right-click on a corner or near a spoke offers MODULATE'] = async () => {
    const op = kindOn('WIND'), dest = corner('damp').dest;
    assert(!V.kindSpokes(op, 0).find(s => s.args.key === 'damp').mod, 'no route, no reach');
    C.exec('mod.modulate', { dst: dest.id, t: dest.t, stay: true }); H.page('sound');
    const sp = V.kindSpokes(V.patch().ops[0], 0).find(s => s.args.key === 'damp');
    assert(sp.mod && sp.mod[0] < sp.get() && sp.mod[1] > sp.get(), 'an LFO swings REED both ways: ' + JSON.stringify(sp.mod));
    assert(/Moved by LFO/.test(corner('damp').tip), 'the corner says what moves it: ' + corner('damp').tip);
    const c = corner('pos'); H.frames(1); H.down(...H.center(c), { button: 2 }); H.up(...H.center(c), { button: 2 }); H.frames(1);
    assert(K.menu && K.menu.id === 'dest.menu', 'a right-click on a corner: MODULATE and AUTOMATE');
    K.menu = null; H.frames(1);
    const bg = H.hit('op0.radar.bg'), cx = bg.x + bg.w / 2, cy = bg.y + bg.h / 2;
    H.down(cx, bg.y + 4, { button: 2 }); H.up(cx, bg.y + 4, { button: 2 }); H.frames(1); // (over BREATH, the top spoke)
    assert(K.menu && K.menu.id === 'dest.menu', 'a right-click in the well: the nearest spoke\'s');
    K.menu = null; assert(cy > bg.y);
  };

  T['radar: KEEP keeps the shape as an operator sound; the outline is it; loaded again it comes back exactly'] = async () => {
    kindOn('BRASS', 2); // (TROMBONE: SLIDE where the others have VALVE)
    for (const [key, v] of [['pos', 90], ['posY', 30], ['posZ', 100], ['damp', 10], ['snap', 77], ['cons', 5], ['breath', 40]]) C.exec('op.value', { k: 0, key, value: v });
    const kept = V.clone(V.patch().ops[0]);
    await C.exec('op.keep', { k: 0, value: 'SLIDE ME' }); await H.tick(4); H.page('sound');
    assert.strictEqual(A.opRef(0).name, 'SLIDE ME', 'the outline is the kept shape');
    assert(A.presetPicker({ for: 'op', op: 0 }).items.some(i => i.name === 'SLIDE ME' && i.src === 'USER'), 'an operator sound of your own');
    assert(H.texts.some(x => x.s === 'SLIDE ME'), 'its name over the radar');
    assert(V.kindSpokes(V.patch().ops[0], 0).every(s => s.ghost === s.get()), 'the outline and the shape agree');
    C.exec('op.value', { k: 0, key: 'snap', value: 0 }); C.exec('op.value', { k: 0, key: 'pos', value: 10 }); H.page('sound');
    assert(V.kindSpokes(V.patch().ops[0], 0).some(s => s.ghost !== s.get()), 'a change shows against the outline');
    C.exec('preset.load', { for: 'op', name: 'SLIDE ME', op: 0 }); H.page('sound');
    assert.deepStrictEqual(without(V.patch().ops[0], 'mangles'), without(kept, 'mangles'), 'recalled exactly');
    // the kind's own sounds: one loaded is the outline
    kindOn('PIANO');
    assert.strictEqual(A.opRef(0).name, '', 'another kind: its defaults are the outline');
    C.exec('preset.load', { for: 'op', name: 'Soft-pedal grand', op: 0 }); H.page('sound');
    assert.strictEqual(A.opRef(0).name, 'Soft-pedal grand');
    assert(V.kindSpokes(V.patch().ops[0], 0).every(s => s.ghost === s.get()), 'loaded: the outline is the sound');
  };

  T['radar: too small for its names, or fewer than three, its spokes are bars; LO-RES draws it as a picture with KEEP'] = async () => {
    const op = kindOn('PIANO'), sp = V.kindSpokes(op, 0);
    assert(!K.radarFits(sp, 120, 60) && K.radarFits(sp, 220, 84), 'the ladder: 220 by 84 fits, 120 by 60 does not');
    kindOn('CHAOS', 2); // (LOGISTIC: CHAOS and SMOOTH)
    assert(!H.hit('op0.radar.bg') && corner('pos').h === K.H && corner('posY').h === K.H, 'CHAOS, two numbers: two bars');
    kindOn('WIND');
    C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      U.lo.scr = {}; C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); H.frames(2);
      assert(H.texts.some(x => x.s === 'BREATH') && H.texts.some(x => x.s === 'THROAT'), 'the shape, its names');
      assert(K.hits.some(h => h.cmd === 'op.keep'), 'KEEP');
      assert(!K.hits.some(h => /^lo\.radar/.test(h.id)), 'a picture: the rows below take the finger');
      C.exec('lo.sheet', { kind: 'opSounds' }); H.frames(2);
      assert(H.texts.some(x => x.s === 'OPERATOR SOUNDS') && K.hits.some(h => h.cmd === 'preset.load'), 'SOUNDS: the kind\'s operator sounds, each loaded into it');
      C.exec('lo.sheetClose'); H.frames(1);
    } finally { C.exec('view.lores', { on: 0 }); H.frames(2); }
  };
  return T;
};
