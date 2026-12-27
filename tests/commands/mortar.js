'use strict';
module.exports = (H, assert) => {
  const M = H.M, C = window.S88C, A = window.S88App;
  return {
    'mortar: it is added to a kit, every setting has a command and a destination, a preset goes in whole, and one gesture is one Undo'() {
      const t = M.song.tracks.findIndex(x => x.mode === 3);
      while (M.song.tracks[t].inserts?.length) C.exec('insert.remove', { t, slot: 0 });
      C.exec('insert.add', { t, type: 'MORTAR' });
      const it = () => M.song.tracks[t].inserts[0], sheet = window.S88D.effectSheet(it(), M.song), start = sheet.params.map(q => q.def);
      assert.strictEqual(sheet.params.length, 13);
      assert.strictEqual(sheet.presets.length, 16);
      assert.deepStrictEqual(it().p, start);
      assert.strictEqual(M.insertCost(M.song, it()), 400);
      sheet.params.forEach((q, k) => assert.ok(A.destFor('insert.param', { t, slot: 0, k })?.id, q.id));
      const trap = sheet.presets.find(p => p.name === 'Trap low end');
      for (const [k, value] of Object.entries(trap.values)) C.exec('insert.param', { t, slot: 0, k: +k, value }, { merge: 'one' });
      for (const [k, value] of Object.entries(trap.values)) assert.strictEqual(it().p[k], value);
      assert.deepStrictEqual(JSON.parse(M.songForEngine(M.song)).tracks[t].inserts[0].p, it().p);
      window.S88Doc.undo();
      assert.deepStrictEqual(it().p, start);
    }
  };
};
