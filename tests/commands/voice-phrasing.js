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
    assert.deepStrictEqual([0, 1, 2, 3].map(by), ['man', 'man', 'woman', 'woman'], 'by the voice type');
    assert.deepStrictEqual([M.isHis(1, [48, 55, 62]), M.isHis(1, [60, 67, 72]), M.isHis(2, [48, 55])], [true, false, false], 'a tenor\'s part over his notes is not his');
    const lead = name => { const v = B.vocalStyleFor(B.genre(name)); return [v.style, v.by]; };
    assert.deepStrictEqual(lead('DELTA BLUES'), ['BLUES', 'woman'], 'the genre says so');
    assert.deepStrictEqual(lead('COUNTRY'), ['COUNTRY', 'man']);
    assert.deepStrictEqual(lead('TARAB')[1], 'woman', 'its lead is an alto by name');
    assert.deepStrictEqual(lead('MBUBE')[1], 'man', 'the genre says so');
    const patch = () => ({ ops: [{ type: 'VOICE', engine: 5, voiceType: 0 }], speech: {} });
    assert.strictEqual(M.giveHer(patch(), 1, true).ops[0].voiceType, 0, 'a bass stays one');
    assert.strictEqual(M.giveHer(patch(), 1).ops[0].voiceType, 2);
    assert.deepStrictEqual([false, true].map(his => M.giveHer(patch(), 1, his).ops[0].singRing), [100, 0], 'she has her breath over 7.5 kHz');
  };
  T['voice phrasing: the switch is one for each singer'] = async () => {
    const was = M.SUNG, C = window.S88C, sung = async genre => {
      await C.exec('band.seed', { value: 88 });
      await C.exec('band.newSong', { genre });
      return Object.fromEntries(M.song.tracks.filter(t => t.patch.ops.some(o => o.type === 'VOICE')).map(t => [t.name, M.singerOn(t)]));
    };
    try {
      M.SUNG = { woman: 6, man: 5 };
      assert.deepStrictEqual(await sung('FILMI'), { 'SHE SINGS': 'woman', 'HE SINGS': '' });
      assert.strictEqual((await sung('GOTHIC METAL')).SOPRANO, 'woman', 'she does not growl because the lead does');
      assert.strictEqual((await sung('FOOTWORK'))['CUT VOICE'], '', 'nor rap');
      M.SUNG = { woman: 6, man: 6 };
      assert.strictEqual((await sung('FILMI'))['HE SINGS'], 'man');
    } finally { M.SUNG = was; }
  };
  return T;
};
