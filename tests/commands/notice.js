'use strict';
// ADVANCE NOTICE's commands. The sound is in tests/advance-notice.test.mjs.
for (const f of ['clip-analysis', 'third-copy-dsp', 'advance-notice-dsp', 'sheets-work']) require('../../ui/' + f + '.js');
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc } = window;
  const X = A.notice, { wall } = X;
  async function yard(run) {
    const was = A.printTake;
    A.printTake = async (song, t, from, to) => {
      const n = 96000 * (to - from + 1), x = new Float32Array(n);
      for (let at = 24000; at < n; at += 24000) for (let i = 0; i < 5000; ++i) x[at + i] = .6 * Math.exp(-i / 500) * Math.sin(i * i * .7);
      return A.sheets.save('print', { left: x, right: x.slice(), rate: 48000, bpm: 120 });
    };
    C.exec('song.bpm', { value: 120 });
    X.reset();
    try { await run(); } finally { A.printTake = was; X.reset(); }
  }
  const loud = (x, a, b) => { let p = 0; for (let i = a; i < b; ++i) p = Math.max(p, Math.abs(x[i])); return p; };
  return {
    'notice: listen to a bar, move the shadow, hear one or both': () => yard(async () => {
      assert(!C.can('notice.hear'));
      await C.exec('notice.listen', { t: 1 });
      assert.equal(wall.wet.hits.length, 3);
      const near = wall.wet;
      C.exec('notice.set', { key: 'early', value: .25 });
      await X.cast();
      assert.notEqual(wall.wet, near);
      assert.equal(wall.wet.hits[0].long, 6000);
      C.exec('notice.set', { key: 'damage', value: 0 });
      await X.cast();
      assert.equal(loud(wall.wet.left, 0, 96000), 0);
      C.exec('notice.hear', { what: 'shadow' });
      assert.equal(wall.heard, 'shadow');
      assert(!C.can('notice.hear', { what: 'constructor' }));
    }),
    'notice: printed beside the hits, which stay as they are, and one undo': () => yard(async () => {
      const before = JSON.stringify(M.song), drums = JSON.stringify(M.song.tracks[1]);
      assert.notEqual(await C.exec('notice.print', { t: 1, from: 2, to: 3 }), false);
      const tr = M.song.tracks[2];
      assert.equal(JSON.stringify(M.song.tracks[1]), drums);
      assert.equal(tr.mode, 4);
      assert.equal(tr.clips[0].at, 16);
      const { left } = await A.sheets.take(tr.clips[0].media);
      assert.equal(left.length, 192000);
      assert(loud(left, 13000, 23990) > 1e-3 && loud(left, 24000, 24100) < loud(left, 13000, 23990));
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      doc.undo();
      assert.equal(JSON.stringify(M.song), before);
    }),
    'notice: a lane moves how early each shadow is': () => yard(async () => {
      C.exec('auto.add', { module: 'notice', param: 'early', track: 0, points: [{ bar: 0, val: 0 }, { bar: 1, val: .2 }] });
      await C.exec('notice.listen', { t: 1 });
      const [a, b, c] = wall.wet.hits.map(h => h.long);
      assert(a < b && b < c && c < 24000, [a, b, c].join(' '));
    }),
    'notice: what cannot be done says why': () => yard(async () => {
      for (const a of [{ t: 999 }, { t: 1, from: 0 }, { t: 1, from: 3, to: 2 }]) assert(!C.can('notice.print', a) && C.whyNot('notice.print', a));
      for (const [key, value] of [['early', 5], ['toString', 1], ['level', -1]]) assert(!C.can('notice.set', { key, value }));
      A.printTake = async () => A.sheets.save('hum', { left: Float32Array.from({ length: 96000 }, (_, i) => .2 * Math.sin(i * .02)), right: new Float32Array(96000), rate: 48000, bpm: 120 });
      assert.equal(await C.exec('notice.print', { t: 1, from: 1, to: 1 }), false);
      assert.match(wall.error, /no hits/);
    }),
  };
};
