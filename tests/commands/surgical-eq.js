'use strict';
module.exports = (H, assert) => {
  const M = H.M, C = window.S88C, A = window.S88App;
  return {
    'surgical: every band has a command, destination and saved setting'() {
      const t = M.song.tracks.findIndex(x => x.mode === 0);
      while (M.song.tracks[t].inserts?.length) C.exec('insert.remove', { t, slot: 0 });
      C.exec('insert.add', { t, type: 'SURGICAL EQ' });
      const slot = 0, eq = () => M.song.tracks[t].inserts[slot];
      const sheet = window.S88D.effectSheet(eq(), M.song);
      assert.strictEqual(sheet.params.length, 80);
      assert.strictEqual(sheet.presets.length, 4);
      assert.deepStrictEqual(eq().p, sheet.params.map(q => q.def));
      for (let k = 0; k < 80; ++k) {
        const d = A.destFor('insert.param', { t, slot, k });
        assert.strictEqual(d?.id, 'INSERT 1 P' + (k + 1));
      }
      for (const [k, value] of [[70, 35.4321], [79, 100]])
        C.exec('insert.param', { t, slot, k, value }, { merge: 'one' });
      assert.strictEqual(eq().p[70], 35.4321);
      assert.strictEqual(eq().p[79], 100);
      const saved = JSON.parse(M.songForEngine(M.song));
      assert.deepStrictEqual(saved.tracks[t].inserts[slot].p, eq().p);
      window.S88Doc.undo();
      assert.deepStrictEqual(eq().p, sheet.params.map(q => q.def));
    }
  };
};
