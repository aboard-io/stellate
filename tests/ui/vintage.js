// The old instruments on the screen (docs/STELLATE88.md 64..68; ui/os/app/vintage.js): an envelope made an MSEG and
// edited (a point added, its time, the sustain, a loop), on SOUND's card, MOD's envelope and LO-RES; PARA on a POLY
// track; the PLACE page and card; the BBD insert's modes. What the engine does with them is tests/s88vintage.cpp.
'use strict';
module.exports = (H, assert) => {
  const { M, K, U } = H, C = window.S88C, A = window.S88App, V = H.V;
  const T = {};
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
  const run = async (id, args) => { await C.exec(id, args || {}); await H.tick(2); };

  T['vintage: an MSEG on SOUND, MOD and LO-RES; PARA; PLACE; the BBD insert'] = async () => {
    await H.ready;
    const t = M.song.tracks.findIndex(x => x.mode === 0); assert(t >= 0, 'a POLY track');
    window.S88State.U.more.ops = 1; V.selectTrack(t); U.op = 0; H.page('sound'); // (MSEG and the envelope's numbers: under the operators' MORE)
    const env = () => A.patch().ops[0].env, menv = () => A.patch().menv;
    assert(H.hit('op0.env.mseg'), 'MSEG beside the envelope');
    H.clickId('op0.env.mseg'); await H.tick(2);
    assert.strictEqual(env().pts.length, 2, 'two points from A D S R'); assert.strictEqual(env().sus, 1, 'sustain at the second');
    await run('env.add', { where: 'op', k: 0 }); assert.strictEqual(env().pts.length, 3, 'ADD: three');
    await run('env.point', { where: 'op', k: 0, i: 2, key: 't', value: 250 }); assert.strictEqual(env().pts[2][0], 250, 'its time');
    await run('env.pick', { where: 'op', k: 0, i: 0 }); await run('env.ls', { where: 'op', k: 0 }); await run('env.pick', { where: 'op', k: 0, i: 2 }); await run('env.le', { where: 'op', k: 0 });
    await run('env.loop', { where: 'op', k: 0, value: 'ALTERNATE' });
    assert(env().ls === 0 && env().le === 2 && env().loop === 'ALTERNATE', 'a loop, back and forth');
    await run('env.remove', { where: 'op', k: 0 }); assert(env().pts.length === 2 && env().le === -1, 'REMOVE: the loop end with it');
    for (const id of ['op0.env.pt', 'op0.env.pc', 'op0.env.loop', 'op0.env.edit']) assert(H.hit(id), 'SOUND: ' + id);
    lints('SOUND, an MSEG');
    H.page('mod'); await run('env.mseg', { where: 'menv', k: 0 }); assert(menv().pts.length === 2, 'MOD: the mod envelope an MSEG'); lints('MOD, an MSEG');
    // PARA in the bottom panel's title bar
    H.page('sound'); await run('track.para', { value: 'PARA' }); assert.strictEqual(M.song.tracks[t].para, 'PARA', 'PARA');
    await run('track.paraTrig', { value: 'FIRST' }); assert.strictEqual(M.song.tracks[t].paraTrig, 'FIRST', 'FIRST');
    window.S88State.U.more.voice = 1; H.frames(1); // (PARA is under the voice panel's MORE)
    assert(H.hit('v.track.para.0') && H.hit('v.track.paraTrig.0'), 'PARA and TRIG'); lints('SOUND, PARA'); delete window.S88State.U.more.voice;
    // PLACE: from MIX's header
    H.page('mix'); H.clickId('mx.place'); assert.strictEqual(U.page, 'place', 'PLACE opens its page');
    await run('place.render', { value: 'PHONES' }); await run('place.value', { key: 'az', value: 90 });
    assert.deepStrictEqual([M.song.tracks[t].place.render, M.song.tracks[t].place.az], ['PHONES', 90], 'PHONES, at the right');
    await run('machine.led'); assert.strictEqual(M.song.machine.led, 1, 'the LED filter on');
    lints('PLACE');
    // the BBD insert: its five modes
    await run('insert.add', { t, type: 'BBD' }); const slot = A.inserts(M.song.tracks[t]).findIndex(x => x.type === 'BBD');
    assert(slot >= 0 && A.insModes('BBD').length === 5, 'BBD, five modes');
    await run('insert.mode', { t, slot, value: 3 }); assert.strictEqual(A.inserts(M.song.tracks[t])[slot].mode, 3, 'ECHO');
    H.page('mix'); U.mix.slot = slot; lints('MIX, a BBD insert');
    // LO-RES: the operator's MSEG rows, VOICE's PARA, the PLACE card
    C.exec('view.lores', { on: 1 }); H.frames(1); C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'sound' }); C.exec('lo.view', { page: 'sound', v: 'op' }); H.frames(2);
    const seen = new Set(); for (let i = 0; i < 30; ++i) { K.hits.forEach(h => seen.add(h.cmd)); V.lo.scrollBy('lo.op', 40); H.frames(1); }
    for (const c of ['env.pick', 'env.point', 'env.loop', 'env.sus', 'env.add', 'env.mseg']) assert(seen.has(c), 'LO-RES OPERATOR: ' + c);
    lints('LO-RES OPERATOR, an MSEG');
    window.S88State.U.more['lo.dac'] = 1; // (PARAPHONIC: under THE DAC's MORE on LO-RES)
    C.exec('lo.view', { page: 'sound', v: 'voice' }); H.frames(2); const sv = new Set(); for (let i = 0; i < 30; ++i) { K.hits.forEach(h => sv.add(h.cmd)); V.lo.scrollBy('lo.vc', 40); H.frames(1); }
    for (const c of ['track.para', 'track.paraTrig', 'machine.led']) assert(sv.has(c), 'LO-RES VOICE: ' + c); delete window.S88State.U.more['lo.dac'];
    C.exec('lo.tab', { tab: 'more' }); C.exec('lo.card', { card: 'place' }); H.frames(2);
    for (const c of ['place.value', 'place.render']) assert(K.hits.some(h => h.cmd === c), 'LO-RES PLACE: ' + c);
    lints('LO-RES PLACE');
    C.exec('view.lores', { on: 0 }); H.frames(1);
  };
  return T;
};
