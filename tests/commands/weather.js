'use strict';
module.exports = (H, assert) => {
  const { S88C: C, S88Doc: doc, S88App: A, S88: M } = window;
  const list = t => A.inserts(M.song.tracks[t]);
  const use = a => C.exec('weather.use', a);
  return {
    'weather: add, edit, script a distance in seconds and undo a preset'() {
      const t = 0;
      assert(!C.can('weather.set', { t, key: 'rain', value: 30 }));
      const before = JSON.stringify(list(t));
      use({ t });
      const slot = list(t).findIndex(x => x.type === 'WEATHER');
      const read = () => list(t)[slot];
      assert.deepEqual(read().p, [26, 60, 42, 48, 1, 1]);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      for (const [i, key] of ['wind', 'rain', 'fog', 'thunder', 'distance', 'step', 'mix'].entries()) {
        const value = key === 'distance' ? 1 : key === 'step' ? 16 : 31 + i;
        C.exec('weather.set', { t, key, value });
        assert.equal(key === 'mix' ? read().mix : read().p[i],
          key === 'distance' ? 0 : key === 'step' ? 2 : value);
      }
      C.exec('weather.set', { t, key: 'step', value: 4 });
      assert.equal(read().p[5], 0);
      const edited = JSON.stringify(list(t));
      use({ t, preset: 'storm' });
      assert.equal(read().p[3], 88);
      assert.equal(read().p[5], 1);
      assert.equal(list(t).filter(x => x.type === 'WEATHER').length, 1);
      doc.undo();
      assert.equal(JSON.stringify(list(t)), edited);
      for (let i = 0; i < 9; ++i) doc.undo();
      assert.equal(JSON.stringify(list(t)), before);
    },
    async 'weather: the umbrella belongs to its track and has one step of undo'() {
      const t = 1, id = 'weather.umbrella';
      assert(!C.can(id, { t, side: 'right' }));
      use({ t, preset: 'storm' });
      const read = () => list(t).find(x => x.type === 'WEATHER');
      const before = JSON.stringify(list(t));
      assert(!C.can(id, { t, side: 'constructor' }));
      assert(!C.can(id, { t: 99, side: 'left' }));
      C.exec(id, { t, side: 'right' });
      assert.equal(read().mode, 2);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      doc.undo();
      assert.equal(JSON.stringify(list(t)), before);
      const script = 'weather.umbrella track=1 side="left"';
      const result = await window.S88Spl.run(script, A.splHost);
      assert(result.ok);
      assert.equal(read().mode, 1);
      C.exec(id, { t, side: 'auto' });
      assert.equal(JSON.stringify(list(t)), before);
    },
    'weather: rejects bad settings and never replaces another insert'() {
      const t = 0;
      for (let i = 0; i < 5; ++i) C.exec('insert.add', { t, type: 'FUZZLAB' });
      const before = JSON.stringify(list(t)), n = list(t).length;
      use({ t });
      assert.equal(JSON.stringify(list(t).slice(0, n)), before);
      assert.equal(list(t).length, n + 1);
      window.S88Doc.undo();
      assert.equal(JSON.stringify(list(t)), before);
      assert(!C.can('weather.use', { t: 99 }));
      assert(!C.can('weather.use', { t: 1, preset: 'constructor' }));
      use({ t: 1, preset: 'drizzle' });
      for (const [key, value] of [['distance', 3], ['step', 12], ['wind', -1], ['fog', 101], ['snow', 5]])
        assert(!C.can('weather.set', { t: 1, key, value }));
      assert.equal(JSON.stringify(list(t)), before);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
    },
    'weather: works on the first Weather that is on'() {
      const t = 2;
      C.exec('insert.add', { t, type: 'WEATHER' });
      C.exec('insert.add', { t, type: 'WEATHER' });
      C.exec('insert.bypass', { t, slot: 0 });
      assert.equal(list(t)[0].on, 0);
      assert.equal(list(t)[1].on, 1);
      C.exec('weather.set', { t, key: 'rain', value: 91 });
      C.exec('weather.umbrella', { t, side: 'right' });
      assert.equal(list(t)[0].p[1], 60);
      assert.equal(list(t)[0].mode, 0);
      assert.equal(list(t)[1].p[1], 91);
      assert.equal(list(t)[1].mode, 2);
      use({ t, preset: 'storm' });
      assert.equal(list(t)[0].on, 0);
      assert.equal(list(t)[1].p[3], 88);
    },
  };
};
