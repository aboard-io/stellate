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
      assert.deepEqual(read().p, [26, 60, 42, 48, 1]);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      for (const [i, key] of ['wind', 'rain', 'fog', 'thunder', 'distance', 'mix'].entries()) {
        const value = i === 4 ? 1 : 31 + i;
        C.exec('weather.set', { t, key, value });
        assert.equal(i === 5 ? read().mix : read().p[i], i === 4 ? 0 : value);
      }
      const edited = JSON.stringify(list(t));
      use({ t, preset: 'storm' });
      assert.equal(read().p[3], 88);
      assert.equal(list(t).filter(x => x.type === 'WEATHER').length, 1);
      doc.undo();
      assert.equal(JSON.stringify(list(t)), edited);
      for (let i = 0; i < 7; ++i) doc.undo();
      assert.equal(JSON.stringify(list(t)), before);
    },
    'weather: rejects bad settings and never replaces another insert'() {
      const t = 0;
      for (let i = 0; i < 3 && A.insertFree(list(t)) < 3; ++i)
        C.exec('insert.add', { t, type: 'DRIVE' });
      const before = JSON.stringify(list(t));
      assert(!C.can('weather.use', { t }));
      assert.equal(JSON.stringify(list(t)), before);
      assert(!C.can('weather.use', { t: 99 }));
      assert(!C.can('weather.use', { t: 1, preset: 'constructor' }));
      use({ t: 1, preset: 'drizzle' });
      for (const [key, value] of [['distance', 3], ['wind', -1], ['fog', 101], ['snow', 5]])
        assert(!C.can('weather.set', { t: 1, key, value }));
      assert.equal(JSON.stringify(list(t)), before);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
    },
  };
};
