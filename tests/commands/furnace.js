'use strict';
module.exports = (H, assert) => {
  const M = H.M, C = window.S88C, A = window.S88App;
  return {
    'furnace: it is added, every setting has a command and a destination, and one gesture is one Undo'() {
      const t = M.song.tracks.findIndex(x => x.mode === 0);
      while (M.song.tracks[t].inserts?.length) C.exec('insert.remove', { t, slot: 0 });
      C.exec('insert.add', { t, type: 'FURNACE' });
      const it = () => M.song.tracks[t].inserts[0], sheet = window.S88D.effectSheet(it(), M.song), start = sheet.params.map(q => q.def);
      assert.strictEqual(sheet.params.length, 68);
      assert.strictEqual(sheet.presets.length, 24);
      assert.deepStrictEqual(it().p, start);
      sheet.params.forEach((q, k) => assert.strictEqual(A.destFor('insert.param', { t, slot: 0, k })?.id, 'INSERT 1 P' + (k + 1)));
      assert.strictEqual(M.insertCost(M.song, it()), 480);
      const wreck = sheet.presets.find(p => p.name === 'Wreck it');
      for (const [k, value] of Object.entries(wreck.values)) C.exec('insert.param', { t, slot: 0, k: +k, value }, { merge: 'one' });
      for (const [k, value] of Object.entries(wreck.values)) assert.strictEqual(it().p[k], value);
      assert.ok(M.insertCost(M.song, it()) > 750, 'three stages and a loop cost more');
      assert.deepStrictEqual(JSON.parse(M.songForEngine(M.song)).tracks[t].inserts[0].p, it().p);
      window.S88Doc.undo();
      assert.deepStrictEqual(it().p, start);
    }
  };
};
