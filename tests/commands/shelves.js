// The library by command with no page (ui/os/app/shelves.js): found by words, put on a track in one undo step, and what needs the page says so.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, Doc = window.S88Doc, T = {};
  T['shelves: a sound is found and put on a track, an effect after those it has, and each is one step'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode !== 3 && x.mode !== 4), r = await C.exec('library.find', { text: 'poly synth', shelf: 'sounds', max: 3 }); assert(r.n >= 1 && r.items.length <= 3); const e = r.items.find(x => x.id === 'patches:poly-synth'); assert(e && e.use && e.address === '#patches:poly-synth', JSON.stringify(r.items));
    const was = JSON.stringify(M.song), n = Doc.history.length; assert.strictEqual(await C.exec('library.use', { id: e.id, t }), true); assert(/poly synth/i.test(M.song.tracks[t].patch.name)); assert.strictEqual(Doc.history.length, n + 1); C.exec('edit.undo'); assert.strictEqual(JSON.stringify(M.song), was);
    const on = () => M.song.tracks[t].inserts.filter(x => x && x.type !== 'OFF').length, had = on(), items = window.S88Library.items(), alone = x => items.filter(y => y.name.toLowerCase() === x.name.toLowerCase()).length === 1, fx = items.find(x => x.kind === 'inserts' && !/:(off|init)$/.test(x.id) && alone(x)); assert.strictEqual(await C.exec('library.use', { id: fx.name, t }), true, 'by its name'); assert.strictEqual(on(), had + 1, 'after those it has'); C.exec('edit.undo'); assert.strictEqual(JSON.stringify(M.song), was);
  };
  T['shelves: what cannot be done is refused and leaves the song alone'] = async () => {
    const was = JSON.stringify(M.song), t = M.song.tracks.findIndex(x => x.mode !== 3 && x.mode !== 4); for (const id of ['no such thing', 'Dub spring' /* a track's effect and a shared one */, 'kits:boom-kit']) assert.strictEqual(await C.exec('library.use', { id, t }), false, id);
    assert.strictEqual(C.exec('library.use', { id: 'patches:poly-synth', t: 99 }), false); assert.strictEqual(C.exec('go.map'), false); assert.strictEqual(C.exec('library.hear', { id: 'patches:poly-synth' }), false); assert.strictEqual(JSON.stringify(M.song), was);
  };
  T['shelves: a given song is heard beside the open one, goes on when it is changed, and ends by itself or when it is told to'] = async () => {
    const { ear } = window.S88Host, { beside } = window.S88App, was = JSON.stringify(M.song), n = Doc.history.length, told = [], off = beside.watch(on => told.push(on));
    const song = JSON.parse(was), other = { ...song, bpm: 77 };
    H.statusPatch = { transport: { playing: true, posSteps: 4, bpm: 90, mode: 'SONG' } }; H.frames(); assert(window.S88App.playing());
    assert.strictEqual(await C.exec('song.hear', { song, id: 'mine', at: 2 }), true);
    assert(H.calls.some(c => c[0] === 'stop'), 'the open song stops'); H.statusPatch = null; H.frames();
    assert.deepStrictEqual([beside.on, ear.song.id, ear.song.at, ear.song.song.bpm], ['mine', 'mine', 2, song.bpm]);
    assert.strictEqual(await C.exec('song.hear', { song: other, id: 'mine' }), true); assert.strictEqual(ear.song.song.bpm, 77); assert.deepStrictEqual(told, ['mine'], 'it is the same one, changed');
    assert.strictEqual(await C.exec('song.hear', { song, ms: 300 }), true); H.wait(200); assert(ear.song); H.wait(200); assert.strictEqual(ear.song, null); assert.strictEqual(beside.on, '');
    await C.exec('song.hear', { song }); C.exec('library.hush'); assert.strictEqual(ear.song, null); off();
    assert.strictEqual(C.exec('song.hear', { song: { tracks: [] } }), false); assert(/a track at least/.test(window.S88Host.said.at(-1)));
    assert.strictEqual(JSON.stringify(M.song), was); assert.strictEqual(Doc.history.length, n);
  };
  T['shelves: a singer is heard alone, by what it sings in a section'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode < 3), { ear } = window.S88Host;
    assert.strictEqual(C.exec('voice.hear', { t }), false); assert.strictEqual(window.S88Host.said.at(-1), 'Choose a track that sings');
    const s = JSON.parse(JSON.stringify(M.song)); s.tracks[t].patch = M.patch({ ops: [{ type: 'VOICE' }] }); assert(Doc.load(s));
    window.S88Web = {}; try { assert.strictEqual(await C.exec('voice.hear', { t, k: 0 }), true); } finally { delete window.S88Web; }
    const heard = ear.song.song; assert.strictEqual(heard.tracks.length, 1); assert(heard.tracks[0].patterns[0].notes.length); assert(heard.tracks[0].patch.ops.some(o => o.type === 'VOICE'));
    H.wait(32 * 15000 / heard.bpm + 400); assert.strictEqual(ear.song, null, 'it ends by itself');
  };
  return T;
};
