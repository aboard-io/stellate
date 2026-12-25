// PUMP on a track (ui/spl/effects/dynamics/pump.spl): the one press that makes room for another sound, one undo step,
// and what its settings are called.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, Doc = window.S88Doc, A = window.S88App;
  /** a track, another it can hear, and the first with no effects */
  const pair = () => { const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.mode !== 4), key = M.song.tracks.findIndex(x => x.mode === 3); while ((M.song.tracks[t].inserts || []).length) C.exec('insert.remove', { t, slot: 0 }); return { t, key }; };

  T['pump: make room for the drums in one press, and one undo takes it off'] = () => {
    const { t, key } = pair(), before = JSON.stringify(M.song);
    C.exec('insert.makeRoom', { t, key });
    const x = M.song.tracks[t].inserts[0], own = M.song.micro[x.prog], v = Object.fromEntries(own.knobs.map((k, i) => [k.id || k.name || k, x.p[i]]));
    assert.strictEqual(x.type, 'USER'); assert.strictEqual(own.name, 'PUMP'); assert.strictEqual(x.key, key); assert.strictEqual(x.keyPad, -1);
    assert.strictEqual(x.p[3], 100, 'it waits for hits: ' + JSON.stringify(v));
    assert(x.p[11] < 20, 'it hears only the lowest of a whole kit');
    C.exec('insert.makeRoom', { t, key });
    assert.strictEqual(M.song.micro.filter(m => m.name === 'PUMP').length, 1, 'a second one is the same program');
    Doc.undo(); Doc.undo(); assert.strictEqual(JSON.stringify(M.song), before);
  };
  T['pump: it says why it cannot'] = () => {
    const { t, key } = pair(), no = a => { const c = C.ctx ? C.ctx() : null, d = C.get('insert.makeRoom'); return c && d.when(c, a) ? '' : c ? d.whyNot(c, a) : C.why?.('insert.makeRoom', a) || ''; };
    assert(/another track/.test(no({ t, key: t })), no({ t, key: t }));
    if (!A.programHearsPads) assert(/one drum/.test(no({ t, key, keyPad: 0 })), no({ t, key, keyPad: 0 }));
  };
  T['pump: its settings have names, words and groups, from its own file'] = () => {
    const { t, key } = pair(); C.exec('insert.makeRoom', { t, key });
    const q = window.S88D.insertParams(M.song.tracks[t].inserts[0], M.song);
    assert.strictEqual(q[0].label.toUpperCase(), 'DEPTH'); assert(/dips/.test(q[0].help)); assert(q.some(x => x.group === 'Shape'));
    Doc.undo();
  };
  return T;
};
