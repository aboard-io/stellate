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
  return T;
};
