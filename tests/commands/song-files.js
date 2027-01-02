// Opening a song: a file of each kind and an address, the same one song.load puts in, one step to undo; and what will not open.
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const W = /** @type {any} */ (window), { S88: M, S88C: C, S88Doc: Doc, S88L: L, S88PNG: P, S88Host: Host, S88Ops: O } = W, T = /** @type {Record<string, () => Promise<void>>} */ ({});
  const utf = (/** @type {string} */ s) => P.toB64(new TextEncoder().encode(s)), steps = () => Doc.history.length;
  W.S88SongPack ||= require('../../ui/song-pack.js');
  require('../../ui/os/doc/zip.js'); require('../../ui/os/export/parts.js'); require('../../ui/os/export/plugins.js'); W.S88DawProject ||= require('../../ui/os/export/dawproject.js');
  /** it opens, in one step, and undo brings the last one back @param {any} args @param {string} name */
  const opens = async (args, name) => {
    const was = M.song, n = steps(), r = await C.run('song.import', args); assert(r.ok, r.why);
    assert.equal(M.song.name, name); assert.equal(steps(), n + 1); assert(Host.said.at(-1).includes(name)); C.exec('edit.undo'); assert.equal(JSON.stringify(M.song), JSON.stringify(was));
  };
  T['song files: a disk picture, a song file, a script and a .dawproject each open as the song, one step to undo'] = async () => {
    C.exec('song.name', { value: 'PAPER BOATS' }); const png = P.toB64(await L.songPNG()), json = JSON.stringify(M.song), spl = W.S88SongSpl.write(M.song), zip = P.toB64((await W.S88DawProject.exportProject(O.clone(M.song))).bytes);
    C.exec('song.name', { value: 'ANOTHER' });
    await opens({ name: 'a.png', data: png }, 'PAPER BOATS'); await opens({ name: 'a.json', text: json }, 'PAPER BOATS'); await opens({ name: 'a.s88', data: utf(json) }, 'PAPER BOATS');
    await opens({ name: 'a.spl', text: spl }, 'PAPER BOATS'); await opens({ name: 'a.dawproject', data: zip }, 'PAPER BOATS');
  };
  T['song files: a script that plays the machine runs from an empty song, and a bad one leaves the song alone'] = async () => {
    await opens({ name: 'b.spl', text: 'song.name value="MADE"\nsong.bpm value=141' }, 'MADE');
    const was = JSON.stringify(M.song), n = steps(), r = await C.run('song.import', { name: 'b.spl', text: 'song.nothing 4' });
    assert.equal(r.ok, false); assert(r.why); assert.equal(JSON.stringify(M.song), was); assert.equal(steps(), n);
  };
  T['song files: with none given it asks for one; what is no song is refused in words'] = async () => {
    const was = Host.use({ pickFile: async () => ({ name: 'c.json', bytes: new TextEncoder().encode(JSON.stringify({ ...M.song, name: 'PICKED' })) }) });
    try { await opens({}, 'PICKED'); } finally { Host.use(was); }
    const before = JSON.stringify(M.song);
    for (const a of [{ name: 'd.png', data: utf('no') }, { name: 'd.json', text: '{' }, { name: 'd.zzz', text: 'x' }, { name: 'd.png', data: utf('x'), add: true }]) { const r = await C.run('song.import', a); assert.equal(r.ok, false, a.name); assert(r.why, a.name); }
    assert.equal(JSON.stringify(M.song), before);
  };
  T['song files: the address of a song opens it, the address of a sound puts it on the track in front'] = async () => {
    C.exec('song.name', { value: 'FAR AWAY' }); const url = await C.exec('song.link'); C.exec('song.name', { value: 'HERE' });
    let n = steps(); assert((await C.run('song.openLink', { url })).ok); assert.equal(M.song.name, 'FAR AWAY'); assert.equal(steps(), n + 1); C.exec('edit.undo'); assert.equal(M.song.name, 'HERE');
    const t = M.song.tracks.findIndex((/** @type {any} */ x) => x.mode < 3); C.front({ track: t });
    const sound = W.S88SongPack.encodePresetUrl({ name: 'BELL', patch: { ...O.clone(M.song.tracks[t].patch), name: 'BELL', cut: 31 } }, '').url; n = steps();
    assert((await C.run('song.openLink', { url: sound })).ok); assert.equal(M.song.tracks[t].patch.cut, 31); assert.equal(steps(), n + 1); C.exec('edit.undo');
    for (const bad of ['#s=zzzz', '#p=zzzz', 'hello']) { const r = await C.run('song.openLink', { url: bad }); assert.equal(r.ok, false); assert(r.why); }
  };
  T['song files: a song put back as it was keeps its id; a first page gives up a draft that cannot be read'] = async () => {
    const was = O.clone(M.song), n = steps(); C.exec('song.bpm', { value: 77 }); C.exec('song.load', { song: was, back: true }); assert.deepEqual(M.song, was); assert.equal(steps(), n + 2); C.exec('edit.undo'); assert.equal(M.song.bpm, 77);
    M.refuseSong('{'); C.exec('song.load', { song: was, fresh: true }); assert.equal(M.refusedSong, '{'); C.exec('song.load', { song: was, fresh: true, giveUp: true }); assert.equal(M.refusedSong, undefined);
  };
  return T;
};
