'use strict';
// THIRD COPY's commands. The sound is in tests/third-copy.test.mjs; the track's bar is made here in place of the engine's.
require('../../ui/clip-analysis.js');
require('../../ui/third-copy-dsp.js');
require('../../ui/advance-notice-dsp.js');
require('../../ui/sheets-work.js');
/** a bar of clicks over a held note, put in the engine as printing a track would */
async function printed(A, long = 2) {
  const n = 48000 * long, x = new Float32Array(n);
  for (let i = 0; i < n; ++i) x[i] = .1 * Math.sin(i * .03) + (i % 12000 > 6000 && i % 12000 < 6400 ? .5 * Math.sin(i * i) * Math.exp(-(i % 12000 - 6000) / 90) : 0);
  return A.sheets.save('print', { left: x, right: x.slice(), rate: 48000, bpm: 120 });
}
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Ops: O } = window;
  const X = A.copier, desk = X.desk;
  async function office(run) {
    const was = A.printTake;
    A.printTake = async (song, t, from, to) => printed(A, 2 * (to - from + 1));
    C.exec('song.bpm', { value: 120 });
    X.reset();
    try { await run(); } finally { A.printTake = was; X.reset(); }
  }
  return {
    'copier: a copy of a copy, a perfect one, and what is on the glass': () => office(async () => {
      assert(!C.can('copier.copy') && /nothing on the glass/.test(C.whyNot('copier.copy')));
      await C.exec('copier.glass', { t: 1, bar: 1 });
      const [first] = desk.list, before = JSON.stringify(M.song);
      assert.equal(first.kind, 'original');
      assert.equal(first.sheet.left.length, 96000);
      assert(first.dark.some(v => v > 200));
      await C.exec('copier.copy');
      await C.exec('copier.copy', { times: 2 });
      assert.deepEqual(desk.list.map(q => q.gen), [0, 1, 2, 3]);
      assert.deepEqual(desk.list.map(q => q.of), [undefined, 1, 2, 3]);
      assert.notDeepEqual(desk.list[1].sheet.left, first.sheet.left);
      assert.equal(JSON.stringify(M.song), before, 'nothing is in the song until it is kept');
      C.exec('copier.use', { preset: 'perfect' });
      C.exec('copier.lay', { sheet: first.id });
      await C.exec('copier.copy');
      assert.deepEqual(desk.list.at(-1).sheet.left, first.sheet.left);
    }),
    'copier: sizes, three at once, and no paper past 400 %': () => office(async () => {
      await C.exec('copier.glass', { t: 1 });
      C.exec('copier.use', { preset: 'perfect' });
      await C.exec('copier.copy', { size: 141 });
      const big = desk.list.at(-1);
      assert(Math.abs(big.size - Math.SQRT2) < 1e-9);
      assert.equal(big.sheet.left.length, Math.round(96000 * Math.SQRT2));
      assert(!C.can('copier.copy', { size: 400 }));
      assert(!C.can('copier.copy', { size: 141, times: 4 }));
      assert(!C.can('copier.lamp', { sizes: '100' }) && !C.can('copier.lamp', { sizes: '100 9000' }) && !C.can('copier.lamp', { sizes: 'a b' }));
      await C.exec('copier.lamp', { sheet: 1 });
      assert.equal(desk.list.at(-1).kind, 'lamp');
      assert.equal(desk.list.at(-1).sheet.left.length, Math.round(96000 * Math.SQRT2));
    }),
    'copier: a sheet that is kept is a clip at its bar, and one undo takes it away': () => office(async () => {
      await C.exec('copier.glass', { t: 1, bar: 2 });
      await C.exec('copier.copy');
      const before = JSON.stringify(M.song), n = M.song.tracks.length;
      assert.notEqual(await C.exec('copier.keep'), false);
      const tr = M.song.tracks[2];
      assert.equal(M.song.tracks.length, n + 1);
      assert.equal(tr.mode, 4);
      assert.equal(tr.clips[0].at, 16);
      assert.equal(tr.clips[0].lock, 0);
      assert.equal(tr.level, M.song.tracks[1].level);
      assert(H.L.mediaOf(M.song).includes(tr.clips[0].media));
      const { left } = await A.sheets.take(tr.clips[0].media);
      assert(left.every((v, i) => Math.abs(v - desk.list[1].sheet.left[i]) < 1e-6), 'the clip is what was heard');
      await C.exec('copier.keep', { bar: 3 });
      assert.equal(M.song.tracks.length, n + 1, 'the next one goes on the same track');
      await C.exec('copier.keep', { bar: 3 });
      assert.equal(M.song.tracks.length, n + 2, 'unless its place is taken');
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      for (let k = 0; k < 3; ++k) doc.undo();
      assert.equal(JSON.stringify(M.song), before);
    }),
    'copier: settings are refused, kept in the song and moved by a lane that leaves the mix alone': () => office(async () => {
      for (const [key, value] of [['constructor', 1], ['contrast', 101], ['crooked', NaN], ['size', 5], ['', 1]])
        assert(!C.can('copier.set', { key, value }), key);
      assert(!C.can('copier.use', { preset: '__proto__' }));
      C.exec('copier.set', { key: 'crooked', value: 2.5 });
      assert.equal(M.song.labs.copier.crooked, 2.5);
      C.exec('auto.add', { module: 'copier', param: 'contrast', track: 0,
        points: [{ bar: 0, val: 0 }, { bar: 2, val: 1 }] });
      const lane = M.song.automation.at(-1);
      assert.equal(X.store.at(M.song, 1).contrast, 50);
      assert.equal(X.store.at(M.song, 2).contrast, 100);
      const level = M.song.tracks[0].level;
      A.sdk.paramApply(lane.target, .1);
      assert.equal(M.song.tracks[0].level, level);
      assert(Math.abs(A.sdk.paramGet(lane.target).value - .42) < 1e-9);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      assert.equal(JSON.stringify(O.clone(M.song).labs.copier), JSON.stringify(M.song.labs.copier));
    }),
    'copier: a silent bar, a bar that is not there and a sheet that is thrown away': () => office(async () => {
      assert(!C.can('copier.glass', { t: 999 }) && !C.can('copier.glass', { t: 1, bar: 0 }) && !C.can('copier.glass', { t: 1, bars: 9 }));
      A.printTake = async () => A.sheets.save('empty', { left: new Float32Array(9000), right: new Float32Array(9000), rate: 48000, bpm: 120 });
      assert.equal(await C.exec('copier.glass', { t: 1 }), false);
      assert.match(desk.error, /silent/);
      A.printTake = async () => printed(A);
      await C.exec('copier.glass', { t: 1 });
      C.exec('copier.bin');
      assert.equal(desk.list.length, 0);
      assert(!C.can('copier.keep'));
    }),
  };
};
