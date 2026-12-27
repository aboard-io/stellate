'use strict';
module.exports = (H, assert) => {
  const M = H.M, C = window.S88C, A = window.S88App;
  return {
    'camshaft: its settings and its lanes have commands, a pattern goes to the engine, and one gesture is one Undo'() {
      const t = M.song.tracks.findIndex(x => x.mode === 0);
      while (M.song.tracks[t].inserts?.length) C.exec('insert.remove', { t, slot: 0 });
      C.exec('insert.add', { t, type: 'CAMSHAFT' });
      const it = () => M.song.tracks[t].inserts[0], sheet = window.S88D.effectSheet(it(), M.song), start = sheet.params.map(q => q.def);
      assert.deepStrictEqual([sheet.params.length, sheet.presets.length, sheet.rows.length], [42, 20, 7]);
      assert.deepStrictEqual(it().p, start); assert.deepStrictEqual(M.rowsOf(it()), sheet.rows.map(r => r.text));
      assert.strictEqual(M.insertCost(M.song, it()), 355);
      sheet.params.forEach((q, k) => { if (q.scale !== 'choice') assert.strictEqual(A.destFor('insert.param', { t, slot: 0, k })?.id, 'INSERT 1 P' + (k + 1)); });
      C.exec('insert.row', { t, slot: 0, k: 2, value: ' 50  . 200?40_ x 30/ . .' }, { merge: 'one' });
      C.exec('insert.row', { t, slot: 0, k: 3, value: '-30 7' }, { merge: 'one' });
      assert.deepStrictEqual(M.rowsOf(it()).slice(2, 4), ['50 . 100?40_ . 30/', '-24 7']); // (as the engine will read it)
      assert.deepStrictEqual(JSON.parse(M.songForEngine(M.song)).tracks[t].inserts[0].rows, it().rows);
      assert.strictEqual(M.insertCost(M.song, it()), 385);
      window.S88Doc.undo();
      assert.deepStrictEqual(M.rowsOf(it()), sheet.rows.map(r => r.text));
      // it comes back from a file as it was
      C.exec('insert.row', { t, slot: 0, k: 6, value: '. . 80?50' });
      const back = JSON.parse(JSON.stringify(M.song)); assert.strictEqual(M.rowsOf(back.tracks[t].inserts[0])[6], '. . 80?50');
      assert.strictEqual(C.exec('insert.row', { t, slot: 0, k: 7, value: '' }), false);
    }
  };
};
