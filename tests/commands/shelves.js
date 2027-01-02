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
  T['shelves: a groove, a mangle, a chain, aging, a wave, a rack and a shared effect go in the song with no page, each one step'] = async () => {
    await window.S88Library.ready();
    const said = [], was0 = window.S88Host.say, by = kind => window.S88Library.items().filter(x => x.kind === kind), song = () => JSON.stringify(M.song);
    const uses = async (id, t, sees) => { const was = song(), n = Doc.history.length; assert.strictEqual(await C.exec('library.use', { id, t }), true, id + ': ' + said.at(-1)); assert.strictEqual(Doc.history.length, n + 1, id + ' is one step'); assert.deepStrictEqual(window.S88Schema.validate(M.song), [], id); sees(M.song.tracks[t]); C.exec('edit.undo'); assert.strictEqual(song(), was, id + ' is undone'); };
    window.S88Host.say = x => { said.push(x); };
    try {
      const keys = M.song.tracks.findIndex(x => x.mode < 2), drums = M.song.tracks.findIndex(x => x.mode === 3), live = tr => tr.inserts.filter(x => x && x.type !== 'OFF').length, had = live(M.song.tracks[keys]), pat = tr => tr.patterns[window.S88Edits.sceneOf(M.song, window.S88State.U.arrange.at | 0).pats[M.song.tracks.indexOf(tr)]];
      C.front({ section: M.song.sections.findIndex((_, k) => [keys, drums].every(t => window.S88Edits.sceneOf(M.song, k).pats[t] >= 0)) });
      for (const x of by('grooves').slice(0, 3)) await uses(x.id, drums, tr => assert(pat(tr).notes.length));
      await uses(by('mangles')[1].id, keys, tr => assert(pat(tr).mangles.length));
      await uses(by('chains')[0].id, keys, tr => assert(live(tr)));
      await uses('aging:tape', keys, tr => assert(live(tr) > had));
      await uses('fx:small-hall', keys, tr => assert(tr.sends.some(v => v === 40)));
      await uses(by('waves')[0].id, keys, tr => assert.strictEqual(tr.patch.ops[0].type, 'TABLE'));
      await uses('racks:acid-box', keys, () => assert(window.S88Hosts.at(M.song, keys)));
      const was = song(); assert.strictEqual(await C.exec('library.use', { id: by('ops')[0].id, t: drums }), false); assert.strictEqual(song(), was); assert(said.at(-1));
      // (as it was turned while it was heard)
      const unit = M.insert({ type: 'FILTERLAB', mix: 31 }); assert.strictEqual(await C.exec('library.use', { id: by('inserts')[2].id, t: keys, as: { insert: unit } }), true); assert(M.song.tracks[keys].inserts.some(x => x && x.mix === 31)); C.exec('edit.undo');
      const n = M.song.tracks.length; assert.strictEqual(await C.exec('library.use', { id: 'patches:poly-synth', add: true, as: { patch: M.patch({ cut: 77 }) } }), true); assert.strictEqual(M.song.tracks[n].patch.cut, 77); C.exec('edit.undo'); assert.strictEqual(song(), was);
      assert.strictEqual(C.exec('library.use', { id: 'patches:poly-synth', as: {} }), false);
    } finally { window.S88Host.say = was0; }
  };
  T['shelves: what you kept is used and thrown away with no page'] = async () => {
    const t = M.song.tracks.findIndex(x => x.mode < 2), d = M.song.tracks.findIndex(x => x.mode === 3), L = window.S88L;
    await L.saveUser('patches', 'MINE', { name: 'MINE', patch: M.patch({ name: 'MINE', cut: 61 }) }); await L.saveUser('kits', 'MY KIT', { name: 'MY KIT', kit: M.song.tracks[d].kit.map(p => ({ ...window.S88Ops.clone(p), cut: 62 })) });
    assert.strictEqual(await C.exec('library.use', { id: 'mine:patches/MINE', t }), true); assert.strictEqual(M.song.tracks[t].patch.cut, 61); C.exec('edit.undo');
    assert.strictEqual(await C.exec('library.use', { id: 'mine:kits/MY KIT', t }), false, 'a kit goes on the drums'); assert.strictEqual(await C.exec('library.use', { id: 'mine:kits/MY KIT', t: d }), true); assert.strictEqual(M.song.tracks[d].kit[0].cut, 62);
    assert.strictEqual(C.can('library.forget', { id: 'patches:poly-synth' }), false, 'only one of yours');
    const forget = id => C.exec('library.forget', { id }, { confirmed: true });
    assert(await forget('mine:patches/MINE') !== false); assert(!L.user.patches.some(x => x.name === 'MINE')); assert(L.user.kits.some(x => x.name === 'MY KIT'));
    assert.strictEqual(await forget('mine:patches/MINE'), false, 'it is not there any more'); await forget('mine:kits/MY KIT');
    await L.api('saveSong', 'MY SONG', 'x'); assert(await forget('mine:songs/MY SONG') !== false); assert(!(await L.api('listSongs')).some(x => x.name === 'MY SONG'));
  };
  return T;
};
