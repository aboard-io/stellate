// The synthesis kinds past DRUM (docs/STELLATE88.md 57): PHYS, ADD, SPECTRA, VECTOR, SPLICE, SHAPER, FORMANT, CHAOS, and
// FM6 and FM4 (70, a whole FM voice an operator: its own editor, tests/ui/fm.js). The
// screens build an operator's editor from the engine's table (M.KINDS, held equal to Kinds.cpp by tests/s88kinds.cpp):
// each kind is picked as any other, starts where the table's defaults put it, shows its MODEL and the fields of the
// model it is on, and is priced in the chip's budget.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U } = H, C = window.S88C, D = window.S88D;
  const T = {};
  const trackOfMode = mode => M.song.tracks.findIndex(t => (t.mode === 2 ? 1 : t.mode) === mode);

  T['kinds: the band prices a patch as the screen and the engine do, a kind\'s unison and CHORUS included (57.6)'] = () => {
    const B = window.S88.band;
    for (const [ty, kd] of Object.entries(M.KINDS)) assert.deepStrictEqual(B.KIND_UNI[ty], kd.models.map((_, m) => (kd.uni >> m) & 1), ty + ': the band knows which models take unison');
    let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) % n; };
    assert.deepStrictEqual(B.FILTER_COST, M.FILTER_LIB.map(f => f[2]), 'the band knows each filter type\'s slots');
    const types = Object.keys(M.OP_COST);
    for (let i = 0; i < 400; ++i) {
      const ops = [0, 1, 2, 3].map(() => ({ type: types[rnd(types.length)], wave: rnd(40), unison: 1 + rnd(9), choir: 1 + rnd(5), chorus: rnd(3) ? 0 : 1.005, sync: rnd(6) ? 0 : 1, ring: rnd(8) ? 0 : 1 }));
      const p = { ops, filter: rnd(M.FILTER_LIB.length), drive: rnd(2), bits: rnd(2) ? 16 : 8, rate: rnd(2), crush: rnd(3) ? 0 : 1, age: rnd(3) ? 0 : 1 };
      assert.strictEqual(B.patchCost(p), M.patchCost(p), 'the band and the screen price ' + JSON.stringify(p));
    }
    const shaper = { ops: [{ type: 'SHAPER', wave: 0, unison: 4 }] }, reed = { ops: [{ type: 'PHYS', wave: 0, unison: 4 }] };
    assert.strictEqual(B.patchCost(shaper), 8, 'SHAPER in a unison of four: 2 slots a voice, four voices');
    assert.strictEqual(B.patchCost(reed), 4, 'a REED takes no unison: one voice');
    assert.strictEqual(B.patchCost({ ops: [{ type: 'OSC', wave: 0, unison: 1, chorus: 2.01 }] }), 2, 'CHORUS on a single voice doubles it');
  };
  T['kinds: a whole sound goes on a pad or a track, and the parts of a voice are put, pointed, wired and shaped by name'] = () => {
    const C = window.S88C, Doc = window.S88Doc, start = V.clone(M.song), d = M.song.tracks.findIndex(t => t.mode === 3), t = M.song.tracks.findIndex(x => x.mode === 0), at = { at: { track: t } };
    const tr = () => /** @type {any} */ (M.song.tracks[t]), run = (/** @type {string} */ id, /** @type {any} */ args, o = at) => { const n = Doc.history.length; assert(C.exec(id, args, o) !== false, id); assert.strictEqual(Doc.history.length, n + 1, id + ' is one step'); };
    try {
      const was = V.clone(M.song.tracks[d].kit[2]), patch = V.clone(tr().patch); run('sound.put', { sound: { patch }, name: 'ON A PAD' }, { at: { track: d, pad: 2 } });
      const pad = M.song.tracks[d].kit[2]; assert.strictEqual(M.song.tracks[d].mode, 3); assert.strictEqual(pad.name, 'ON A PAD'); assert.strictEqual(pad.note, was.note, 'the pad keeps its key');
      run('op.put', { k: 0, op: { type: 'TABLE', level: 80 }, fresh: true, off: [1, 2, 3], set: { algo: 11 } }); assert.deepStrictEqual(tr().patch.ops.map((/** @type {any} */ o) => o.type), ['TABLE', 'OFF', 'OFF', 'OFF']); assert.strictEqual(tr().patch.algo, 11);
      run('op.point', { k: 0, x: 1, y: 0.5, z: 0 }); assert.deepStrictEqual(['pos', 'posY', 'posZ'].map(k => tr().patch.ops[0][k]), [127, 64, 0]);
      for (const id of ['neuron.route', 'neuron.clear', 'sound.algo', 'sound.join', 'sound.feed', 'op.model']) assert.strictEqual(C.when(id, { k: 0, value: 0, src: 0, dst: 1, from: 0, to: 1, mode: 2, amt: 40 }, { at: { track: t } }), false, id + ' is retired');
      assert.strictEqual(C.when('op.kind', { k: 0, type: 'FM4' }, { at: { track: t } }), false, 'FM4 authoring is retired');
      assert(window.S88Schema.checkOp(M.song, { op: 'set', path: ['tracks', t, 'patch', 'n9Mat'], value: [[0, 1, 2, 40]] }).length > 0, 'n9Mat authoring is blocked');
      assert(window.S88Schema.checkOp(M.song, { op: 'set', path: ['tracks', t, 'patch', 'ops', 0, 'type'], value: 'FM4' }).length > 0, 'FM4 op authoring is blocked');
      run('mod.wire', { src: 2, dst: 'VEC X', amt: 30, one: true }); assert(tr().vecOn, 'a route to the VECTOR turns it on'); run('vector.at', { x: 20, y: 900 }); assert.strictEqual(tr().vecY, 100);
      run('env.shape', { where: 'op', k: 0, shape: 'bounce' }); assert(tr().patch.ops[0].env.pts.length > 2); run('env.shape', { where: 'op', k: 0 }); assert(!tr().patch.ops[0].env.pts);
      run('patch.set', { fields: [['cut', 31], [['ops', 0, 'level'], 42]] }); assert.strictEqual(tr().patch.cut, 31); assert.strictEqual(tr().patch.ops[0].level, 42); Doc.undo(); assert.strictEqual(tr().patch.ops[0].level, 80);
      assert.deepStrictEqual(C.argErrors, []); assert.deepStrictEqual(C.writeErrors, []);
    } finally { window.S88App.setSong(start); H.frames(1); }
  };
  T['kinds: NET: the guide\'s script puts a patch of joined units on the operator, it sounds, a broken one is refused in words'] = async () => {
    const A = window.S88App, start = V.clone(M.song), fs = require('fs');
    const poly = M.song.tracks.findIndex(t => t.mode === 0);
    V.selectTrack(poly); U.op = 0; H.page('sound');
    const listen = (key) => {
      H.eng('allOff'); H.engAudio(0.3, 0);
      H.eng('noteOn', [poly, key, 100]);
      let e = 0, n = 0, bad = 0;
      H.engAudio(0.5, 0, 220, (L, R) => { for (let i = 0; i < L.length; ++i) { const v = L[i] + R[i]; if (!Number.isFinite(v)) ++bad; e += v * v; ++n; } });
      H.eng('noteOff', [poly, key, 64]);
      return { rms: Math.sqrt(e / Math.max(1, n)), bad };
    };
    H.replyOverride = (cmd, args) => cmd === 'net.check' ? H.eng(cmd, args) : undefined;
    try {
      const guide = fs.readFileSync(require.resolve('../../docs/MODELLER-GUIDE.md'), 'utf8');
      const r = await A.splRun(guide.split('```spl\n')[1].split('```')[0]); H.frames(2);
      assert(r.ok, 'the script runs: ' + r.error);
      const op = V.patch().ops[U.op | 0];
      assert.strictEqual(op.type, 'NET'); assert.strictEqual(op.net.slots.length, 3);
      const l = listen(57); assert(l.bad === 0 && l.rms > 1e-3, 'it sounds: rms ' + l.rms);
      const before = JSON.stringify(M.song);
      const bad = await A.splRun('design.net net={slots: [{unit: "harp"}]}'); H.frames(1);
      assert(!bad.ok && /harp/i.test(bad.error) && JSON.stringify(M.song) === before, 'refused in words, nothing changed: ' + bad.error);
    } finally { H.replyOverride = undefined; }
    M.song = start; V.selectTrack(0); H.page('sound');
  };
  return T;
};
