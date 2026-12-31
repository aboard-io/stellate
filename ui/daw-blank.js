// THE EMPTY SONG that the page starts from: drums, a bass, keys and a lead, eight bars with nothing in them yet, and four chords
// to write with. The first visit, New song and the first lessons all begin with it. Defines S88DawBlank(), a song of its own each time.
(function (root) {
'use strict';
const TRACKS = [['DRUMS', 3], ['BASS', 1, 'Sub bass'], ['KEYS', 0, 'Grand piano, model'], ['LEAD', 0, 'Vibraphone, model']];
root.S88DawBlank = () => {
  const M = root.S88, O = root.S88Ops, s = root.S88Schema.readSong(M.initSong(4));
  const kept = (kind, name) => {
    const l = root.S88L.loadPresets(kind) || [];
    return O.clone(root.S88Library.named(l, name) || l[1] || l[0]);
  };
  Object.assign(s, { name: 'NEW SONG', bpm: 110, key: 0, scale: 'MAJOR' });
  const kit = (kept('kits', 'Room kit, sampled').kit || []).slice(0, 8)
    .map((p, k) => M.patch(Object.assign({ note: 36 + k }, p)));
  TRACKS.forEach(([name, mode, sound], i) => {
    const tr = s.tracks[i];
    Object.assign(tr, { name, mode });
    // (a part plays what is drawn, and a chord that is changed moves what is drawn: os/doc/chord-move.js)
    tr.follow = 'OFF';
    if (mode === 3) tr.kit = kit;
    else tr.patch = M.patch(O.clone(kept('patches', sound).patch || {}));
    tr.patterns = [{ name: 'A', len: mode === 3 ? 16 : 32, notes: [], mangles: [], lanes: [] }];
  });
  Object.assign(s.scenes[0], { name: 'VERSE', pats: [0, 0, 0, 0] });
  s.sections = [{ scene: s.scenes[0].id, bars: 8 }];
  const chord = (deg, q) => ({ deg, q, inv: 0, beats: 4 });
  s.progs = [{ id: s.scenes[0].prog || 'p1', name: 'CHORDS',
    chords: [chord('I', 'MAJ'), chord('V', 'MAJ'), chord('vi', 'MIN'), chord('IV', 'MAJ')], home: chord('I', 'MAJ') }];
  return s;
};
})(window);
