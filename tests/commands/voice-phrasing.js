// PHRASING (ui/os/app/voice.js, docs/SINGER.md): how much THE SINGER phrases, and as whom: the way of the song's genre.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, Doc = window.S88Doc;
  /** a song written in a genre with this vocal style, its one track made hers @param {string} voice */
  const hers = voice => {
    const s = M.initSong();
    s.tracks = [M.newTrack(0, { name: 'VOICE', mode: 1, patch: M.patch({ ops: [{ type: 'VOICE', engine: 5 }, { type: 'OFF' }, { type: 'OFF' }, { type: 'OFF' }] }) })];
    if (voice) s.band = { genre: 'X', cast: { voice, sing: {} } };
    C.exec('song.load', { song: s, fresh: true });
    C.exec('voice.engine', { value: 6 });
    return M.song.tracks[0].patch.ops[0];
  };
  T['phrasing: SINGER starts at 80, and phrases as the genre does'] = () => {
    const as = Object.fromEntries(['ART SONG', 'COUNTRY', 'RAP', 'DIVA', ''].map(v => { const o = hers(v); assert.equal(o.phrasing, 80); return [v, o.phraseAs]; }));
    assert.deepEqual(as, { 'ART SONG': 0, COUNTRY: 1, RAP: 2, DIVA: 3, '': 1 });
  };
  T['phrasing: one control, from 0 to 100, and undo'] = () => {
    hers('');
    C.exec('voice.phrasing', { value: 30 });
    assert.equal(M.song.tracks[0].patch.ops[0].phrasing, 30);
    C.exec('voice.phrasing', { value: 400 });
    assert.equal(M.song.tracks[0].patch.ops[0].phrasing, 100);
    Doc.undo();
    assert.equal(M.song.tracks[0].patch.ops[0].phrasing, 30);
  };
  T['phrasing: every vocal style of the cast has a way'] = () => {
    const B = M.band, cast = B.cast();
    for (const v of Object.keys(cast.voices)) assert.ok(B.PHRASINGS.includes(cast.phrasing[v]), v);
  };
  T['voice phrasing: a low part is the man\'s, a high one the woman\'s'] = () => {
    const B = M.band, by = voiceType => M.singerOn({ patch: { ops: [{ type: 'VOICE', engine: 6, voiceType }] } });
    assert.deepStrictEqual([0, 1, 2, 3].map(by), ['Baritone', 'Baritone', 'Soprano', 'Soprano'], 'by the voice type');
    assert.deepStrictEqual([M.isHis(1, [48, 55, 62]), M.isHis(1, [60, 67, 72]), M.isHis(2, [48, 55])], [true, false, false], 'a tenor\'s part over his notes is not his');
    const lead = name => { const v = B.vocalStyleFor(B.genre(name)); return [v.style, v.by]; };
    assert.deepStrictEqual(lead('DELTA BLUES'), ['BLUES', 'woman'], 'the genre says so');
    assert.deepStrictEqual(lead('COUNTRY'), ['COUNTRY', 'man']);
    assert.deepStrictEqual(lead('TARAB')[1], 'woman', 'its lead is an alto by name');
    assert.deepStrictEqual(lead('MBUBE')[1], 'woman', 'cast.him.hers gives the lead to the contralto');
    const patch = () => ({ ops: [{ type: 'VOICE', engine: 5, voiceType: 0 }], speech: {} });
    assert.strictEqual(M.castSinger(patch(), 1, 5).ops[0].voiceType, 0, 'a bass stays one');
    assert.strictEqual(M.castSinger(patch(), 1, 2).ops[0].voiceType, 2);
    assert.deepStrictEqual(M.SINGERS.map((_, i) => M.castSinger(patch(), 1, i).ops[0].singRing), [100, 85, 72, 70, 58, 52], 'she has her breath over 7.5 kHz');
  };
  T['voice phrasing: a woman and a man, each by the new voice'] = async () => {
    const C = window.S88C, sung = async genre => {
      await C.exec('band.seed', { value: 88 });
      await C.exec('band.newSong', { genre });
      return Object.fromEntries(M.song.tracks.filter(t => M.layers(t.patch).some(o => o.type === 'VOICE')).map(t => [t.name, M.singerOn(t)]));
    };
    assert.deepStrictEqual(await sung('SOUL'), { SINGER: 'Baritone', BACKING: 'Contralto' });
    assert.strictEqual((await sung('FILMI'))['SHE SINGS'], 'Soprano');
    assert.strictEqual((await sung('GOTHIC METAL')).SOPRANO, 'Soprano', 'she does not growl because the lead does');
  };
  T['phrasing: singer number in SPL, saved and restored'] = async () => {
    hers('');
    for (let id = 0; id < M.SINGERS.length; ++id) {
      const r = await window.S88Spl.run('voice.singer value=' + id, window.S88App.splHost);
      assert.ok(r.ok, r.error);
      const song = window.S88Schema.readSong(JSON.parse(JSON.stringify(M.song)));
      assert.equal(song.tracks[0].patch.ops[0].singer, id);
      assert.deepEqual(M.trackSingers(song.tracks[0]), [id]);
    }
  };
  T['phrasing: saved solo patches from before the singer numbers'] = () => {
    for (const [old, id] of [['Alto', 2], ['Man', 4]]) {
      hers('');
      const song = JSON.parse(JSON.stringify(M.song)), p = song.tracks[0].patch;
      p.name = old + ', sung';
      delete p.ops[0].singer;
      const restored = window.S88Schema.readSong(song).tracks[0];
      assert.equal(restored.patch.name, M.SINGERS[id].name + ', sung');
      assert.deepEqual(M.trackSingers(restored), [id]);
    }
  };
  const voice = (/** @type {number | undefined} */ singer, extra = {}) => ({ type: 'VOICE', engine: 6, singer, ...extra });

  Object.assign(T, {
    'phrasing: the first singer and the highest of a choir agree with the engine, independent of card order'() {
      const s = M.initSong(1), tr = s.tracks[0];
      tr.mode = 0;
      tr.sounds = [{ patch: { ops: [voice(0)] } }];
      /** @type {Array<[ReturnType<typeof voice>, number]>} */
      const cases = [[voice(5), 5], [voice(5, { members: [{ voice: 2 }, { voice: 5 }], choir: 2 }), 2], [voice(5, { members: [{ voice: 2 }], choir: 1 }), 5], [voice(4, { seng: [1] }), 0]];
      for (const [first, id] of cases) {
        tr.patch = { ops: [first] };
        assert(H.eng('setSong', [JSON.stringify(s), 1]));
        assert.equal(H.eng('singer').singers[0][0], id);
        assert.equal(M.singerOn(tr), M.SINGERS[id].name);
        if (id === 2) assert.deepEqual(M.trackSingers(tr), [0, 2, 5]);
      }
    },
    'phrasing: old voices load identically in main and alternate patches'() {
      const s = M.initSong(1), tr = s.tracks[0], start = M.song;
      tr.mode = 0;
      try {
        /** @type {Array<[string, number, number]>} */
        const cases = [['Alto, sung', 3, 2], ['Man, sung', 3, 4], ['Other', 0, 4], ['Other', 3, 0]];
        for (const [name, voiceType, id] of cases) {
          tr.patch = { name, ops: [voice(undefined, { voiceType })] };
          tr.sounds = [{ patch: tr.patch }];
          const raw = JSON.stringify(s);
          assert(M.loadSong(raw));
          for (const song of [M.song, H.W.S88Schema.readSong(JSON.parse(raw))]) {
            const t = song.tracks[0];
            for (const { patch: p } of [t, ...t.sounds]) {
              assert.equal(p.ops[0].singer, id, name);
              assert.equal(p.name, name === 'Other' ? name : M.SINGERS[id].name + ', sung');
            }
          }
          assert(H.eng('setSong', [raw]));
          assert.equal(H.eng('singer').singers[0][0], id);
        }
      } finally { M.song = start; }
    },
  });
  return T;
};
