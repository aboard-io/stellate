'use strict';
module.exports = (H, assert) => {
  const { S88C: C, S88Doc: doc, S88App: A, S88: M, S88ForkEar: Ear } = window, { fork } = A;
  const text = () => JSON.stringify(M.song);
  const tones = (hz, list, fall = .88) => list.map((k, i) => ({ f: hz * k, a: fall ** i }));
  const strong = line => Ear.notes(line).filter(q => q.strong).map(q => q.cents);
  const near = (list, want, by = 3) => want.forEach(w => assert(list.some(c => Math.abs(c - w) <= by), `${w} is not in ${list}`));
  return {
    'fork: whole-number partials rest on the old pure intervals, and others elsewhere'() {
      near(strong(Ear.curve(tones(262, [1, 2, 3, 4, 5, 6]))), [498, 702, 884, 1200]);
      const all = Ear.notes(Ear.curve(tones(262, [1, 2, 3, 4, 5, 6]))).map(q => q.cents);
      near(all, [316, 386]);
      // odd ones alone have no octave to rest on
      const odd = strong(Ear.curve(tones(262, [1, 3, 5, 7, 9])));
      near(odd, [435, 583, 884]);
      assert(!odd.some(c => Math.abs(c - 1200) < 30));
      // octaves stretched to 2.1 stretch the whole scale with them
      const wide = [1, 2, 3, 4, 5, 6].map(k => 2.1 ** Math.log2(k));
      near(strong(Ear.curve(tones(262, wide))), [702 * Math.log2(2.1), 1284], 5);
      assert.equal(Ear.scale(Ear.notes(Ear.curve(tones(262, wide)))).period, 1284);
    },
    'fork: one plain tone claims no scale'() {
      assert.deepEqual(Ear.notes(Ear.curve(tones(440, [1]))), []);
      assert.deepEqual(Ear.notes(Ear.curve([])), []);
    },
    'fork: rubbing is nothing at no distance, most near a quarter of a critical band, and follows the softer of the two'() {
      const at = f => Ear.rub({ f: 500, a: 1 }, { f, a: 1 });
      assert.equal(at(500), 0);
      let top = 500;
      for (let f = 500; f < 700; f++) if (at(f) > at(top)) top = f;
      assert(top > 520 && top < 540, String(top));
      assert(at(650) < at(top) * .1);
      assert.equal(Ear.rub({ f: 500, a: 1 }, { f: 530, a: .25 }), at(530) / 4);
    },
    'fork: it comes on a track of its own, in its own notes, in one undo'() {
      const was = text(), n = M.song.tracks.length;
      assert.notEqual(C.exec('fork.use', { fresh: true }), false);
      assert.equal(M.song.tracks.length, n + 1);
      const tr = M.song.tracks[n];
      assert.deepEqual(fork.settings(tr.patch), fork.start());
      assert(tr.tuning.scale.length >= 3 && tr.tuning.name === 'FORK', JSON.stringify(tr.tuning));
      doc.undo();
      assert.equal(text(), was);
      doc.redo();
      assert(fork.forks(M.song).includes(n));
    },
    'fork: a tine that is moved moves the notes of its keys'() {
      C.exec('fork.use', { fresh: true });
      const t = fork.forks(M.song).at(-1), was = JSON.stringify(M.song.tracks[t].tuning);
      assert.notEqual(C.exec('fork.set', { t, key: 'tine3', value: 41 }), false);
      assert.equal(fork.settings(M.song.tracks[t].patch).tine3, 41);
      assert.notEqual(JSON.stringify(M.song.tracks[t].tuning), was);
      for (const key of ['ring', 'hard']) {
        const [low, high] = fork.SETTINGS[key];
        for (const value of [low, high]) { C.exec('fork.set', { t, key, value }); assert.equal(fork.settings(M.song.tracks[t].patch)[key], value, key); }
      }
      assert(!C.can('fork.set', { t, key: 'tine4', value: 5 }));
      assert(!C.can('fork.set', { t, key: 'prong', value: 40 }));
      // a tuning that somebody chose stays
      C.ctx().t !== t && C.exec('track.select', { t });
      M.song.tracks[t].tuning && C.exec('tuning.set', { where: 'track', t: { name: 'MINE', scale: [600, 1200], root: 60 } });
      const mine = M.song.tracks[t].tuning?.name;
      C.exec('fork.set', { t, key: 'tine4', value: 44 });
      assert.equal(M.song.tracks[t].tuning?.name, mine);
    },
    'fork: every fork in the drawer has notes of its own'() {
      const seen = new Set();
      for (const preset of Object.keys(fork.PRESETS)) {
        const s = { ...fork.start(), ...fork.PRESETS[preset] }, { cents } = Ear.scale(fork.found(s));
        assert(cents.length >= 2, preset + ': ' + cents);
        seen.add(cents.join());
      }
      assert.equal(seen.size, 5);
    },
    'fork: the notes go to the song or to one track as an ordinary tuning'() {
      const cents = [316, 386, 498, 702, 884];
      assert.notEqual(C.exec('fork.scale', { cents, where: 'song', name: 'keys' }), false);
      assert.deepEqual(M.song.tuning.scale, [...cents, 1200]);
      assert.equal(M.song.tuning.name, 'FORK KEYS');
      const t = M.song.tracks.findIndex(tr => tr.mode < 3);
      C.exec('fork.scale', { cents: [400], period: 1284, where: 'track', t });
      assert.deepEqual(M.song.tracks[t].tuning.scale, [400, 1284]);
      doc.undo();
      doc.undo();
      const drums = M.song.tracks.findIndex(tr => tr.mode === 3);
      if (drums >= 0) assert(!C.can('fork.scale', { cents, where: 'track', t: drums }));
      for (const bad of [[], [500, 400], [0, 300], [1300], ['a']]) assert(!C.can('fork.scale', { cents: bad, where: 'song' }), JSON.stringify(bad));
    },
    'fork: a chord lands on the found places, whatever the keys are tuned to'() {
      const t = M.song.tracks.findIndex(tr => tr.mode < 3), p = M.song.tracks[t].cur ?? 0, cents = [0, 435, 884];
      const heard = () => M.song.tracks[t].patterns[p].notes.filter(q => q.s === 0).map(q => {
        const tune = M.song.tracks[t].tuning || M.song.tuning;
        return 100 * ((tune ? window.S88Sung.keyPitch(tune, M.song.key || 0, q.n) : q.n) + (q.x?.b?.[1] || 0) - 60);
      });
      C.exec('fork.chord', { cents, to: [t] });
      near(heard(), cents, 1);
      C.exec('fork.scale', { cents: [435, 884], where: 'track', t });
      C.exec('fork.chord', { cents, to: [t] });
      near(heard(), cents, 1);
      assert(!C.can('fork.chord', { cents, to: [99] }));
    },
    'fork: two sounds share a chord that rubs less than its nearest keys do'() {
      const best = Ear.share(tones(262, [1, 2, 3, 4, 5, 6]), tones(262, [1, 3, 5, 7], .8));
      assert.equal(best.cents.length, 3);
      assert.equal(best.cents[0], 0);
      assert(best.cost <= best.even + 1e-9, JSON.stringify(best));
    },
  };
};
