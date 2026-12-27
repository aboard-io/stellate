'use strict';
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc } = window;
  const list = t => A.inserts(M.song.tracks[t]);
  const use = a => C.exec('moth.use', a);
  return {
    async 'moth: four presets, a script and one undo per change'() {
      const t = 1, was = JSON.stringify(list(t));
      const current = () => list(t).find(x => x.type === 'MOTH');
      for (const preset of ['best', 'brushed', 'night', 'lace']) use({ t, preset });
      assert.equal(list(t).filter(x => x.type === 'MOTH').length, 1);
      assert.equal(current().mix, 100);
      const script = 'moth.set track=1 key="fray" value=70';
      assert((await window.S88Spl.run(script, A.splHost)).ok);
      assert.equal(current().p[2], 70);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      doc.undo();
      assert.equal(current().p[2], 98);
      for (let k = 0; k < 4; ++k) doc.undo();
      assert.equal(JSON.stringify(list(t)), was);
    },
    'moth: the lamp, settings and track must exist'() {
      for (const t of [-1, 999, 1.2, NaN, 'constructor', {}]) assert(!C.can('moth.use', { t }));
      for (const preset of ['constructor', '__proto__', [], 7])
        assert(!C.can('moth.use', { t: 1, preset }));
      for (let i = 0; i < 5; ++i) C.exec('insert.add', { t: 0, type: 'DRIVE' });
      assert(C.can('moth.use', { t: 0 }), 'never full');
      assert(!C.can('moth.lamp', { t: 0, hz: 440 }));
      use({ t: 1 });
      for (const value of [-1, 101, 7.5, NaN, Infinity])
        assert(!C.can('moth.set', { t: 1, key: 'mix', value }));
      for (const hz of [-1, 62, 16001, 123.5, Infinity, NaN, '200'])
        assert(!C.can('moth.lamp', { t: 1, hz }));
      assert(!C.can('moth.set', { t: 1, key: 'constructor', value: 0 }));
    },
    async 'moth: first working insert, lamp plays without writing'() {
      const t = 2;
      for (let i = 0; i < 2; ++i) C.exec('insert.add', { t, type: 'MOTH' });
      C.exec('insert.bypass', { t, slot: 0 });
      for (const key of ['flutter', 'appetite', 'fray', 'mending', 'mix'])
        C.exec('moth.set', { t, key, value: 91 });
      assert.deepEqual(list(t)[0].p, [46, 62, 38, 44]);
      assert.deepEqual(list(t)[1].p, [91, 91, 91, 91]);
      const call = M.call, played = [];
      M.call = (id, ...args) => {
        if (id === 'mothLamp') played.push(args);
        else return call(id, ...args);
      };
      try {
        const script = 'moth.lamp track=2 frequency=2400\nmoth.lamp track=2 frequency=0';
        assert((await window.S88Spl.run(script, A.splHost)).ok);
        assert.deepEqual(played, [[2, 1, 2400], [2, 1, 0]]);
      } finally {
        M.call = call;
        H.frames(2);
      }
      doc.undo();
      assert.equal(list(t)[1].mix, 64);
      use({ t, preset: 'night' });
      assert.equal(list(t)[1].p[0], 93);
    },
  };
};
