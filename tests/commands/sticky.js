'use strict';
module.exports = (H, assert) => {
  const { S88: M, S88Doc: doc, S88C: C, S88App: A, S88Automation: Auto, S88Schema: schema } = window;
  const init = () => C.exec('song.init', {}, { confirmed: true });
  const run = (what, args) => assert.notStrictEqual(C.exec('sticky.' + what, { t: 0, ...args }), false, what);
  const notes = () => M.song.tracks[0].stickies || [];
  const play = () => JSON.parse(M.songForEngine());
  return {
    async 'sticky: each gesture edits the song once, including replacement and peeling'() {
      await init();
      const before = M.songJSON();
      for (const [action, args] of [
        ['put', { id: 'pump', bar: 1 }], ['move', { i: 0, bar: 2.25 }], ['size', { i: 0, beats: 7 }],
        ['amount', { i: 0, amount: 31 }], ['change', { i: 0, id: 'filter-sweep' }], ['remove', { i: 0 }],
      ]) {
        const was = M.songJSON(), count = doc.history.length;
        run(action, args);
        const now = M.songJSON();
        assert.notEqual(was, now);
        assert.equal(doc.history.length, count + 1);
        assert.deepEqual(schema.validate(M.song), []);
        if (action === 'change') assert.deepEqual(notes(), [{ bar: 2.25, beats: 7, amount: 31, id: 'filter-sweep' }]);
        doc.undo(); assert.equal(M.songJSON(), was); doc.redo(); assert.equal(M.songJSON(), now);
      }
      assert.equal(M.songJSON(), before);
    },
    async 'sticky: a hand can go on editing a lane, including through a save and reopen'() {
      await init();
      C.exec('auto.add', { track: 0, param: 'level', points: [{ bar: 0, val: .3, curve: 'smooth' }, { bar: 4, val: .9 }, { bar: 6, val: .8 }] });
      const id = M.song.automation[0].id;
      run('put', { bar: 1, id: 'pump' }); run('put', { bar: 2, id: 'swell' });
      C.exec('auto.point', { id, bar: 7, val: .7 });
      const line = H.clone(M.song.automation);
      assert.equal(line[0].points.at(-1).val, .7);
      const engine = play();
      assert.equal(engine.autos.length, 1);
      doc.load(JSON.parse(M.songJSON()));
      assert.equal(notes().length, 2); assert.deepEqual(play().autos, engine.autos);
      const l = A.sticky.plan(M.song).lanes[0];
      for (const bar of [.23, .73, 4.5, 6, 7]) assert(Math.abs(Auto.eval(l, bar) - Auto.eval(line[0], bar)) < .0001);
      assert(Auto.eval(l, 1.02) < Auto.eval(line[0], 1.02));
      run('remove', { i: 0 }); assert.equal(notes()[0].id, 'swell');
      run('remove', { i: 0 }); assert.deepEqual(M.song.automation, line);
    },
    async 'sticky: custom ranges and offset automation survive a zero amount and a peel'() {
      await init();
      C.exec('auto.add', { track: 0, param: 'pan', lo: -60, hi: 80, points: [{ bar: 0, val: .4, curve: 'step' }, { bar: 4, val: .65 }] });
      const id = M.song.automation[0].id;
      C.exec('auto.mode', { id, mode: 'offset' });
      const before = play().autos;
      run('put', { id: 'pan-drift', bar: 1 });
      const [line] = play().autos;
      assert.deepEqual([line.lo, line.hi, line.add], [-100, 100, undefined]);
      assert.notDeepEqual(line.pts, before[0].pts);
      assert.equal(Auto.eval(A.sticky.plan(M.song).lanes[0], 3.5), .43);
      run('amount', { i: 0, amount: 0 });
      assert.deepEqual(play().autos, before);
      run('remove', { i: 0 });
      assert.deepEqual(play().autos, before);
    },
    async 'sticky: overlaps are local to one setting on one track, including on move and resize'() {
      await init();
      run('put', { bar: 0, id: 'pump' }); run('put', { bar: 0, id: 'pan-drift' });
      run('put', { bar: 1, id: 'tremolo' }); run('put', { t: 1, bar: 0, id: 'pump' });
      const before = M.songJSON();
      for (const [cmd, a] of [['put', { bar: .5, id: 'swell' }], ['size', { i: 0, beats: 5 }], ['move', { i: 2, bar: .75 }], ['change', { i: 1, id: 'swell' }]]) {
        const args = { ...a, t: 0 };
        assert.match(C.whyNot('sticky.' + cmd, args), /another note/i);
        assert.equal(C.exec('sticky.' + cmd, args), false);
      }
      for (const a of [{ id: '?' }, { bar: -1 }, { bar: .1 }, { beats: 0 }, { beats: 64 }, { amount: 101 }])
        assert(!C.can('sticky.put', { t: 0, bar: 3, id: 'pump', ...a }));
      assert.equal(M.songJSON(), before);
    },
    async 'sticky: the library reaches real track paths, a kit explains why it cannot rise'() {
      await init(); await A.chalk.ready(); await A.worldReady();
      C.exec('chalk.new', { kind: 'drums' });
      const t = M.song.tracks.length - 1;
      assert.equal(M.song.tracks[t].mode, 3);
      assert.match(C.whyNot('sticky.put', { t, id: 'riser', bar: 1 }), /pitched/);
      const { fxStickies, modStickies } = window.S88StickyData;
      for (const r of [...fxStickies, ...modStickies]) {
        const args = { t: r.pitched ? M.song.tracks.findIndex(tr => tr.mode === 0) : t, bar: 1, id: r.id };
        run('put', args);
        const song = play();
        assert(song.autos.length);
        for (const row of song.autos) {
          assert.equal(row.to[0].p[1], args.t);
          assert.equal(typeof window.S88Ops.get(song, row.to[0].p), 'number');
          assert(row.pts.every(Number.isFinite));
        }
        run('remove', { t: args.t, i: 0 });
      }
    },
  };
};
