// One press adds a keyed Duck part. No circuit needs copying into the song.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, Doc = window.S88Doc, A = window.S88App;
  /** a track, another it can hear, and the first with no effects */
  const pair = () => { const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.mode !== 4), key = M.song.tracks.findIndex(x => x.mode === 3); while ((M.song.tracks[t].inserts || []).length) C.exec('insert.remove', { t, slot: 0 }); return { t, key }; };

  T['pump: make room for the drums in one press, and one undo takes it off'] = () => {
    const { t, key } = pair(), before = JSON.stringify(M.song);
    C.exec('insert.makeRoom', { t, key });
    const x = M.song.tracks[t].inserts[0];
    assert.strictEqual(x.type, 'LIMITLAB');
    assert.strictEqual(x.p[9], 71);
    assert.strictEqual(x.key, key);
    assert.strictEqual(x.keyPad, -1);
    C.exec('insert.makeRoom', { t, key });
    assert.strictEqual(M.song.tracks[t].inserts.length, 2);
    Doc.undo(); Doc.undo(); assert.strictEqual(JSON.stringify(M.song), before);
  };
  T['pump: with nothing said it makes room for the kick, and it says so when there is none'] = () => {
    const { t, key } = pair(), kit = M.song.tracks[key].kit, before = JSON.stringify(M.song), kick = A.kickOf(M.song, t);
    assert(kick && /kick|bass drum|bd/i.test(M.song.tracks[kick.key].kit[kick.keyPad].name));
    C.exec('insert.makeRoom', { t });
    const x = M.song.tracks[t].inserts[0]; assert.deepStrictEqual([x.key, x.keyPad], [kick.key, kick.keyPad]);
    Doc.undo(); assert.strictEqual(JSON.stringify(M.song), before);
    const names = M.song.tracks.map(q => (q.mode === 3 ? q.kit.map(p => p?.name) : [])); assert(kit);
    try {
      H.write(s => s.tracks.forEach(q => q.mode === 3 && q.kit.forEach(p => { if (p) p.name = 'X'; })));
      const c = C.ctx(), d = C.get('insert.makeRoom'); assert(!d.when(c, { t })); assert(/kick/.test(d.whyNot(c, { t })));
    } finally { H.write(s => s.tracks.forEach((q, i) => names[i].forEach((n, k) => { if (q.kit[k]) q.kit[k].name = n; }))); }
  };
  T['pump: it says why it cannot'] = () => {
    const { t, key } = pair(), no = a => { const c = C.ctx ? C.ctx() : null, d = C.get('insert.makeRoom'); return c && d.when(c, a) ? '' : c ? d.whyNot(c, a) : C.why?.('insert.makeRoom', a) || ''; };
    assert(/another track/.test(no({ t, key: t })), no({ t, key: t }));
  };
  return T;
};
