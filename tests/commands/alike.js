// Sounds like this one, by command and with no page (ui/os/app/shelves.js): the list, the ways to steer it, and a drum used.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, Doc = window.S88Doc, T = {};
  T['alike: the sounds like one are listed, and say how they differ'] = async () => {
    const was = JSON.stringify(M.song), r = await C.exec('library.alike', { id: 'patches:violin-sampled', max: 12 });
    assert.strictEqual(r.n, 12); assert(r.items.slice(0, 5).some(x => /violin/i.test(x.name)), JSON.stringify(r.items));
    assert(!r.items.some(x => x.id === 'patches:violin-sampled')); assert(r.items.every((x, i) => !i || x.far >= r.items[i - 1].far));
    const s = await C.exec('library.alike', { id: 'patches:violin-sampled', toward: 'darker, shorter', kind: 'instruments' });
    assert(s.n && s.items.every(x => /darker/.test(x.words) && /shorter/.test(x.words)), JSON.stringify(s.items[0]));
    assert.strictEqual(JSON.stringify(M.song), was);
  };
  T['alike: a drum of a kit goes on a pad in one step, and only there'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode === 3), was = JSON.stringify(M.song), kit = M.song.tracks[t].kit.map(x => JSON.stringify(x)), n = Doc.history.length;
    const r = await C.exec('library.alike', { id: 'recordings:std-snare', kind: 'drums', max: 5 }); assert(r.items.every(x => /^pad:/.test(x.id) && !/^pad:/.test(x.name)), JSON.stringify(r.items));
    assert.strictEqual(await C.exec('library.use', { id: r.items[0].id, t, pad: 1 }), true);
    assert.strictEqual(Doc.history.length, n + 1); M.song.tracks[t].kit.forEach((x, k) => assert.strictEqual(JSON.stringify(x) === kit[k], k !== 1, 'pad ' + k));
    assert.strictEqual(M.song.tracks[t].kit[1].note, JSON.parse(kit[1]).note); C.exec('edit.undo'); assert.strictEqual(JSON.stringify(M.song), was);
  };
  T['alike: what cannot be is refused'] = async () => {
    for (const a of [{ id: 'patches:poly-synth', toward: 'nicer' }, { id: 'patches:poly-synth', kind: 'soup' }, { id: 'no such thing' }, { id: 'inserts:hall' }, { t: 0 }]) assert.strictEqual(await C.exec('library.alike', a), false, JSON.stringify(a));
  };
  return T;
};
