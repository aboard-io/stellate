// An operator's MANGLE tab (docs/STELLATE88.md 30): each operator card (A to D) has SOUND and MANGLE tabs; the MANGLE tab
// holds that operator's own chain, edited with the strip NOTES edits a pattern's chain with (the same mangle commands,
// with { op: k }), every edit one undo step. With a chain the operator plays its mangled notes as a layer, lifted out of
// the algorithm (drawn so, its card says A LAYER). A has one too; not on a drum track, nor on an OFF operator. A version 3
// song's MANGLE operator loads as its chain on the operator to its left. LO-RES's OPERATOR view has the tabs too.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, D = window.S88D, LO = V.lo, S = window.S88Schema;
  const T = {};
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);
  const ops = () => V.patch().ops;

  T['opmangle: each operator\'s MANGLE tab (A too); its chain edited with NOTES\'s strip, each edit one undo; the layer lifted out'] = async () => {
    const start = V.clone(M.song);
    const t = trackOfMode(0); V.selectTrack(t); H.page('sound');
    assert(!D.OPTYPES.includes('MANGLE'), 'MANGLE is no kind of operator now');
    C.exec('op.kind', { k: 0, type: 'OSC' }); C.exec('op.kind', { k: 1, type: 'FM' }); C.exec('op.kind', { k: 3, type: 'OFF' }); H.page('sound');
    assert(H.hit('op0.tab.SOUND') && H.hit('op0.tab.MANGLE'), 'A has the two tabs');
    assert(!H.hit('op3.tab.MANGLE') && !C.when('op.tab', { k: 3, tab: 'MANGLE' }), 'not on an OFF operator');
    H.clickId('op0.tab.MANGLE'); H.page('sound');
    assert(H.hit('op0.mg.add'), 'the strip\'s ADD, in A');
    assert(H.texts.some(x => /NO MANGLES/.test(x.s)), 'it says it plays the track\'s notes');
    // the chain: the same commands as NOTES's, with { op: 0 }
    C.exec('mangle.add', { op: 0, type: 'ARP' }); H.page('sound');
    assert.strictEqual(ops()[0].mangles.length, 1); assert.strictEqual(ops()[0].mangles[0].type, 'ARP');
    assert.strictEqual(ops()[0].type, 'TABLE', 'the operator keeps its kind (the one oscillator: a TABLE on BASICS, docs/CUBE.md)');
    assert.deepStrictEqual(M.opLayers(V.patch(), V.tr().mode), [{ op: 0 }], 'A is a layer');
    assert(H.texts.some(x => x.s === 'LAYER'), 'the card names its role in full');
    assert(H.texts.some(x => x.s === 'A OSC'), 'the card keeps the operator name');
    assert(H.texts.some(x => /A LIFTED OUT/.test(x.s)), 'the algorithm says A is lifted out');
    assert(H.texts.some(x => x.s === 'MANGLE 1'), 'the tab counts the chain');
    assert(H.hit('op0.mg.chip0') && H.hit('op0.mg.p.rate'), 'its chip and its settings, a row each');
    C.exec('mangle.param', { op: 0, i: 0, k: 'rate', value: 2 }); assert.strictEqual(ops()[0].mangles[0].p.rate, 2, 'a setting');
    V.undo(); assert.notStrictEqual(ops()[0].mangles[0].p.rate, 2, 'one undo');
    C.exec('mangle.add', { op: 0, type: 'ECHO' }); H.page('sound');
    assert.strictEqual(ops()[0].mangles.length, 2);
    assert(!C.when('mangle.add', { op: 0, type: 'ROLL' }), 'two at most');
    assert(!H.hit('op0.mg.add'), 'no ADD at two');
    C.exec('mangle.left', { op: 0, i: 1 }); assert.deepStrictEqual(ops()[0].mangles.map(m => m.type), ['ECHO', 'ARP'], 'moved earlier');
    C.exec('mangle.bypass', { op: 0, i: 0 }); assert.strictEqual(ops()[0].mangles[0].on, 0, 'bypassed');
    C.exec('mangle.remove', { op: 0, i: 0 }); assert.deepStrictEqual(ops()[0].mangles.map(m => m.type), ['ARP'], 'removed');
    V.undo(); V.undo(); V.undo(); assert.deepStrictEqual(ops()[0].mangles.map(m => m.type), ['ARP', 'ECHO'], 'each edit one undo step');
    // a neighbour has its own: nothing depends on another; two layers side by side
    C.exec('op.tab', { k: 1, tab: 'MANGLE' }); C.exec('mangle.add', { op: 1, type: 'ROLL' }); H.page('sound');
    assert.deepStrictEqual(M.opLayers(V.patch(), V.tr().mode), [{ op: 0 }, { op: 1 }], 'A and B both layers');
    assert.deepStrictEqual(S.validate(M.song), [], 'the song is valid');
    // the SOUND tab back; another kind keeps the chain, OFF drops it
    H.clickId('op0.tab.SOUND'); H.page('sound'); assert(H.hit('op0.level'), 'SOUND: its settings');
    C.exec('op.kind', { k: 0, type: 'PLUCK' }); assert.strictEqual(ops()[0].mangles.length, 2, 'another kind keeps its chain');
    C.exec('op.kind', { k: 0, type: 'OFF' }); assert.strictEqual(ops()[0].mangles, undefined, 'OFF drops it');
    V.undo(); assert.strictEqual(ops()[0].mangles.length, 2);
    // the last removed: no layer, the operator back in the algorithm
    C.exec('mangle.remove', { op: 1, i: 0 }); assert.deepStrictEqual(M.opLayers(V.patch(), V.tr().mode), [{ op: 0 }], 'an empty chain is no layer');
    // a drum track: no tab
    const d = trackOfMode(3); V.selectTrack(d); H.page('sound');
    assert(!C.when('op.tab', { k: 0, tab: 'MANGLE' }) && !H.hit('op0.tab.MANGLE'), 'not on a drum track');
    assert(!C.when('mangle.add', { op: 0, type: 'ARP' }), 'nor its commands');
    U.opTab = {}; V.setSong(start); H.frames(1);
  };

  T['opmangle: a version 3 song\'s MANGLE operator loads as its chain on the operator to its left, the socket OFF (as the engine migrates it)'] = async () => {
    const arp = { type: 'ARP', on: 1, p: { mode: 0, rate: 1, oct: 1, gate: 60 } }, roll = { type: 'ROLL', on: 1, p: { chance: 30, count: 2, decay: 20 } };
    const o = (type, extra) => Object.assign({ type, level: 100 }, extra || {});
    const v3 = { v: 3, name: 'OLD', tracks: [
      { name: 'P', mode: 0, patch: { ops: [o('FM'), o('MANGLE', { mangles: [arp] }), o('OSC'), o('MANGLE', { mangles: [roll] })] }, patterns: [{ len: 16 }],
        sounds: [{ name: 'Q', patch: { ops: [o('MANGLE', { mangles: [arp] }), o('OSC'), o('OFF'), o('MANGLE', { mangles: [roll] })] } }] },
      { name: 'D', mode: 3, kit: [{ ops: [o('DRUM'), o('MANGLE', { mangles: [arp] }), o('OFF'), o('OFF')] }], patterns: [{ len: 16 }] },
      { name: 'S', mode: 0, patch: { ops: [o('OSC', { mangles: [roll] }), o('OSC'), o('MANGLE', { mangles: [] }), o('OFF')] }, patterns: [{ len: 16 }] }],
      scenes: [{ id: 's1', pats: [0, 0, 0] }], sections: [{ scene: 's1', bars: 1 }] };
    const s = S.migrateRaw(v3), P = s.tracks[0].patch.ops, Q = s.tracks[0].sounds[0].patch.ops;
    assert.strictEqual(s.v, 4);
    assert.deepStrictEqual(P.map(x => x.type), ['FM', 'OFF', 'OSC', 'OFF'], 'the sockets OFF');
    assert.deepStrictEqual(P[0].mangles, [arp], 'B\'s chain on A'); assert.deepStrictEqual(P[2].mangles, [roll], 'D\'s on C');
    assert(P[1].mangles === undefined && P[3].mangles === undefined, 'no chain left on the sockets');
    assert.deepStrictEqual(Q.map(x => x.type), ['OFF', 'OSC', 'OFF', 'OFF'], 'a track sound\'s too');
    assert(Q.every(x => x.mangles === undefined), 'a MANGLE in A, and one beside OFF, did nothing: no chain');
    assert.strictEqual(s.tracks[1].kit[0].ops[1].type, 'OFF'); assert(s.tracks[1].kit[0].ops[0].mangles === undefined, 'a pad\'s did nothing either');
    assert.deepStrictEqual(s.tracks[2].patch.ops[0].mangles, [roll], 'another operator\'s chain left as it is'); assert(s.tracks[2].patch.ops[2].mangles === undefined, 'an empty MANGLE leaves none');
    assert.deepStrictEqual(S.migrateRaw(s), s, 'idempotent');
    // a sound kept before version 4 loads the same way (M.patch, the library's)
    const kept = M.patch({ ops: [o('PLUCK'), o('PLUCK'), o('MANGLE', { mangles: [roll] })] });
    assert.deepStrictEqual(kept.ops.map(x => x.type), ['PLUCK', 'PLUCK', 'OFF', 'OFF']); assert.deepStrictEqual(kept.ops[1].mangles, [roll], 'a kept sound\'s chain on B');
  };

  T['opmangle: the band\'s planner counts a layer\'s notes from its chain (ECHO repeats, ARP steps, ROLL counts), never fewer than one a note'] = async () => {
    const B = M.band, osc = (o) => Object.assign(D.initOp(), { type: 'OSC', env: { a: 2, d: 300, s: 80, r: 100 } }, o);
    const patchOf = ops => Object.assign(D.initPatch(), { ops }), n = x => ({ s: 0, n: x, l: 4, v: 100 });
    const song = pt => ({ bpm: 120, sections: [{ scene: 'a', bars: 1 }], scenes: [{ id: 'a', pats: [0] }], tracks: [{ mode: 0, patch: pt, patterns: [{ len: 16, notes: [n(60), n(64), n(67)] }] }] });
    const mg = (type, p) => [{ type, on: 1, p }];
    const plain = B.budget(song(patchOf([osc({ unison: 2 }), osc({}), osc({}), osc({ type: 'OFF' })]))).peak;
    const echo = B.budget(song(patchOf([osc({ unison: 2, mangles: mg('ECHO', { time: 2, repeats: 3, decay: 40, pitch: 0 }) }), osc({}), osc({}), osc({ type: 'OFF' })]))).peak;
    const roll = B.budget(song(patchOf([osc({ unison: 2, mangles: mg('ROLL', { chance: 100, count: 2, decay: 30 }) }), osc({}), osc({}), osc({ type: 'OFF' })]))).peak;
    assert.strictEqual(plain, 3 * (4 + 1), 'three notes of four slots, and each its filter (section 22.10)');
    assert.strictEqual(echo, 3 * 2 + 2 * 8, 'the echo layer: 3 notes and 3 repeats each, its eight voices at most (' + echo + ')');
    assert.strictEqual(roll, 3 * 2 + 2 * 6, 'the ratchet layer: each note twice (' + roll + ')');
    const arp = B.budget(song(patchOf([osc({ unison: 2, env: { a: 2, d: 300, s: 80, r: 250 }, mangles: mg('ARP', { mode: 0, rate: 1, oct: 2, gate: 60 }) }), osc({}), osc({}), osc({ type: 'OFF' })]))).peak;
    assert.strictEqual(arp, 3 * 2 + 2 * 3, 'the arpeggio layer: a note a sixteenth, its 250 ms tail over two more (' + arp + ')');
    const both = B.budget(song(patchOf([osc({ unison: 2, mangles: mg('ROLL', { chance: 100, count: 2, decay: 30 }) }), osc({ mangles: mg('ECHO', { time: 2, repeats: 1, decay: 40, pitch: 0 }) }), osc({}), osc({ type: 'OFF' })]))).peak;
    assert.strictEqual(both, 3 * 1 + 2 * 6 + 1 * 6, 'two layers side by side, each its own (' + both + ')');
  };
  T['opmangle: LO-RES OPERATOR has the SOUND and MANGLE tabs, the chain with NOTES\'s rows; ADD by touch; the parity routes reach the mangle commands from SOUND'] = async () => {
    const start = V.clone(M.song);
    const t = trackOfMode(0); V.selectTrack(t);
    C.exec('op.kind', { k: 0, type: 'PLUCK' }); C.exec('op.kind', { k: 1, type: 'OSC' }); C.exec('op.kind', { k: 2, type: 'OSC' });
    const r = LO.routes();
    assert((r.get('mangle.add') || []).some(x => x.page === 'sound' && x.view === 'op'), 'mangle.add has a route in SOUND/OPERATOR');
    assert((r.get('mangle.param') || []).some(x => x.page === 'sound' && x.view === 'op'), 'and mangle.param');
    assert((r.get('op.tab') || []).some(x => x.page === 'sound' && x.view === 'op'), 'and op.tab');
    const rep = LO.parity(); assert.deepStrictEqual(rep.missing.filter(id => /^(mangle|op)\./.test(id)), [], 'parity: every mangle and operator command has a route');
    C.exec('view.lores', { on: 1 }); H.frames(2);
    try {
      U.op = 2; U.lo.scr = {}; C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); H.frames(2); // (from the top, whatever a test before scrolled)
      const tab = K.hits.find(h => h.cmd === 'op.tab' && h.args && h.args.tab === 'MANGLE');
      assert(tab, 'the MANGLE tab on the OPERATOR view: ' + K.hits.filter(h => h.cmd).map(h => h.cmd).slice(0, 40).join(' '));
      const touch = { pointerType: 'touch', pointerId: 2, isPrimary: true };
      { const [x, y] = H.center(tab); H.down(x, y, touch); H.up(x, y, touch); H.frames(2); }
      const add = K.hits.find(h => h.cmd === 'lo.sheet' && h.args && h.args.kind === 'mangleAdd');
      assert(add, 'ADD A MANGLE on its MANGLE tab');
      { const [x, y] = H.center(add); H.down(x, y, touch); H.up(x, y, touch); H.frames(1); }
      assert(U.lo.sheet && U.lo.sheet.kind === 'mangleAdd' && U.lo.sheet.op === 2, 'the sheet, for operator C');
      const items = LO.sheetDef(U.lo.sheet).items, it = items.find(i => i.label === 'STRUM');
      assert(it && it.args.op === 2, 'STRUM offered (a layer is a POLY part), for operator C');
      C.exec(it.cmd, it.args); C.exec('lo.sheetClose'); H.frames(2);
      assert.deepStrictEqual(V.patch().ops[2].mangles.map(m => m.type), ['STRUM'], 'added');
      // (the form scrolls: its rows are looked for at the top and at the bottom of it)
      const seen = new Set(K.hits.map(h => h.cmd)); Object.values(U.lo.scr).forEach(s => { s.y = 1e6; }); H.frames(2); K.hits.forEach(h => seen.add(h.cmd));
      Object.values(U.lo.scr).forEach(s => { s.y = 0; }); H.frames(1);
      assert(seen.has('mangle.select') && seen.has('mangle.param'), 'its row and its settings, as NOTES shows them');
      V.undo(); assert(!(V.patch().ops[2].mangles || []).length, 'one undo');
      // the kind sheet: no MANGLE kind
      C.exec('lo.sheet', { kind: 'opKind', k: 2 }); H.frames(1);
      assert(!LO.sheetDef(U.lo.sheet).items.some(i => i.label === 'MANGLE'), 'no MANGLE kind');
      C.exec('lo.sheetClose');
    } finally { C.exec('view.lores', { on: 0 }); H.frames(2); U.opTab = {}; V.setSong(start); H.frames(1); }
  };
  return T;
};
