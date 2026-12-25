'use strict';
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc } = window;
  const list = t => A.inserts(M.song.tracks[t]);
  const read = t => list(t).find(x => x.type === 'AQUARIUM' && x.on);
  const use = a => C.exec('aquarium.use', a);
  return {
    async 'aquarium: four tanks, a script and undo'() {
      const t = 1;
      const before = JSON.stringify(list(t));
      use({ t });
      assert.deepEqual(read(t).p, [28, 24, 18, 54]);
      for (const preset of ['cathedral', 'soda', 'feeding']) use({ t, preset });
      assert.equal(read(t).p[2], 100);
      assert.equal(list(t).filter(x => x.type === 'AQUARIUM').length, 1);
      const script = 'aquarium.set t=1 key="hunger" value=82';
      assert((await window.S88Spl.run(script, A.splHost)).ok);
      assert.equal(read(t).p[2], 82);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      doc.undo();
      assert.equal(read(t).p[2], 100);
      for (let k = 0; k < 4; ++k) doc.undo();
      assert.equal(JSON.stringify(list(t)), before);
    },
    'aquarium: refuses bad values and a fourth insert'() {
      const t = 0;
      for (let k = 0; k < 3 && A.insertFree(list(t)) < 3; ++k)
        C.exec('insert.add', { t, type: 'DRIVE' });
      assert(!C.can('aquarium.use', { t }));
      assert(!C.can('aquarium.tap', { t }));
      for (const bad of [-1, 99, 1.5, 'constructor'])
        assert(!C.can('aquarium.use', { t: bad }));
      assert(!C.can('aquarium.use', { t: 1, preset: '__proto__' }));
      use({ t: 1 });
      for (const value of [-1, 101, 7.5, NaN, Infinity])
        assert(!C.can('aquarium.set', { t: 1, key: 'water', value }));
      assert(!C.can('aquarium.set', { t: 1, key: 'constructor', value: 0 }));
    },
    async 'aquarium: the first one switched on receives both settings and taps'() {
      const t = 2;
      for (let i = 0; i < 2; ++i) C.exec('insert.add', { t, type: 'AQUARIUM' });
      C.exec('insert.bypass', { t, slot: 0 });
      for (const key of ['sink', 'hunger', 'water', 'mix', 'bubbles'])
        C.exec('aquarium.set', { t, key, value: 91 });
      assert.deepEqual(list(t)[0].p, [28, 24, 18, 54]);
      assert.deepEqual(list(t)[1].p, [91, 91, 91, 91]);
      assert.equal(read(t).mix, 91);
      const call = M.call, calls = [];
      M.call = (...args) => calls.push(args);
      try {
        await C.exec('aquarium.tap', { t });
        assert(calls.some(([id, track, slot]) => id === 'tapGlass' && track === t && slot === 1));
      } finally { M.call = call; }
      doc.undo();
      assert.equal(read(t).p[1], 24);
      use({ t, preset: 'soda' });
      assert.equal(list(t)[1].p[1], 86);
      assert.equal(list(t)[0].on, 0);
    },
  };
};
