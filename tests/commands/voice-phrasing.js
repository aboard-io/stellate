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
  return T;
};
