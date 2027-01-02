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
  T['shelves: an effect and an instrument are heard as the track would have them, and a sound with other notes and settings'] = async () => {
    const { ear, said } = window.S88Host, A = window.S88App, was = JSON.stringify(M.song), n = Doc.history.length, t = M.song.tracks.findIndex((x, i) => x.mode < 3 && A.audition.alone(i, 0));
    assert(t >= 0, 'a track that plays something');
    // (an effect: this song, with it at the end of the track's chain, and the track alone)
    assert.strictEqual(await C.exec('library.hear', { id: 'effect:VERBLAB', t }), true);
    const on = (s, i = t) => s.tracks[i].inserts.filter(x => x && x.type !== 'OFF').map(x => x.type);
    assert.deepStrictEqual(on(ear.song.song), [...on(M.song), 'VERBLAB']); assert.strictEqual(ear.song.song.tracks[t].solo, 1); assert.strictEqual(A.beside.on, 'effect:VERBLAB');
    await C.exec('library.hear', { id: 'effect:VERBLAB', t, newBus: true }); assert.strictEqual(ear.song.song.buses.length, M.song.buses.length + 1); assert.strictEqual(ear.song.song.tracks[t].sends.at(-1), 80);
    await C.exec('library.hear', { id: 'effect:VERBLAB', g: -1 }); assert.strictEqual(ear.song.song.mix.inserts.filter(x => x?.type === 'VERBLAB').length, 1);
    H.wait(8100); assert.strictEqual(ear.song, null, 'for eight seconds');
    await window.S88Instruments.ready();
    for (const [a, why] of [[{ id: 'effect:NOSUCH' }, /no effect called NOSUCH/], [{ id: 'effect:VERBLAB', t: 99 }, /no such track/], [{ id: 'instrument:nosuch' }, /no instrument called nosuch/]]) { assert.strictEqual(C.exec('library.hear', a), false); assert(why.test(said.at(-1)), said.at(-1)); }
    // (an instrument: what the track plays, on it)
    const id = window.S88Instruments.all().find(x => x.family === 'piano' || /piano/i.test(x.name)).id;
    assert.strictEqual(await C.exec('library.hear', { id: 'instrument:' + id, t, k: 0 }), true, said.at(-1));
    const one = ear.song.song; assert.strictEqual(one.tracks.length, 1); assert.deepStrictEqual(one.tracks[0].patterns[0].notes, A.audition.alone(t, 0).tracks[0].patterns[0].notes); assert.notDeepStrictEqual(one.tracks[0].patch, M.song.tracks[t].patch);
    // (the library's own is the page's to make: here it is stood in for)
    const heard = []; A.shelves = { ready: async () => {}, get: i => ({ id: i, name: i, hear: true }), search: () => [], sample: async () => A.audition.sample(() => [], { notes: [[0, 60, 4, 100]] }), stop() { this.on = ''; }, on: '', async hear(e, own, gain) { this.on = e.id; heard.push([own && await own(), gain]); }, point() {} };
    try {
      assert.strictEqual(await C.exec('library.hear', { id: 'x', notes: [[4, 67, 2, 90]], bpm: 99, gain: 2, settings: [window.S88Ops.set(['tracks', 0, 'level'], 33)] }), true);
      const [[s, gain]] = heard; assert.deepStrictEqual([s.tracks[0].patterns[0].notes.length, s.tracks[0].patterns[0].notes[0].n, s.bpm, s.tracks[0].level, gain, s.mix.comp], [1, 67, 99, 33, 2, 0]);
      await C.exec('library.hear', { id: 'x' }); assert.strictEqual(heard[1][0], null);
      C.exec('library.hush'); assert.strictEqual(A.shelves.on, '');
    } finally { delete A.shelves; }
    assert.strictEqual(JSON.stringify(M.song), was); assert.strictEqual(Doc.history.length, n);
  };
  T['keys: notes are heard on a sound of the library beside the song, held, for a moment, or on the song where there is no engine for it'] = async () => {
    const ear = window.S88Host.ear, was = JSON.stringify(M.song), SAX = 'Oboe, model', KIT = 'Room kit, model', keys = () => ear.keys.map(k => [k.t, k.n, k.vel]), A = window.S88App;
    C.exec('keys.hear', { notes: [60, 64], sound: SAX, on: true, vel: 90 }); await H.tick(4);
    assert.deepStrictEqual(keys(), [[0, 60, 90], [0, 64, 90]]); assert.strictEqual(ear.band.tracks[0].patch.name, window.S88L.patchFrom(window.S88L.presetNamed('patches', SAX)).name);
    C.exec('keys.hear', { notes: [60], sound: SAX, on: false }); assert.deepStrictEqual(keys(), [[0, 64, 90]]);
    C.exec('library.hush'); assert.deepStrictEqual(keys(), []);
    C.exec('keys.hear', { notes: [2], sound: KIT, ms: 300 }); await H.tick(4); assert.deepStrictEqual(keys(), [[1, 2, 100]]); assert.strictEqual(ear.band.tracks[1].mode, 3); H.wait(310); assert.deepStrictEqual(keys(), []);
    // (let go before the engine is there: it never sounds)
    C.exec('keys.hear', { notes: [70], sound: SAX, on: true }); C.exec('keys.hear', { notes: [70], sound: SAX, on: false }); await H.tick(4); assert.deepStrictEqual(keys(), []);
    assert.strictEqual(C.exec('keys.hear', { notes: [60], sound: 'NO SUCH' }), false); assert(/no sound called NO SUCH/.test(window.S88Host.said.at(-1)));
    H.wait(61000); assert.strictEqual(ear.band, null, 'let go of after a minute');
    const back = window.S88Host.use({ band: async () => false }); H.calls.length = 0;
    try { C.exec('keys.hear', { notes: [60], sound: SAX, t: 1 }); await H.tick(4); assert(H.calls.some(x => x[0] === 'noteOn' && x[1] === 1 && x[2] === 60), JSON.stringify(H.calls)); assert(A.audition.bandless); } finally { window.S88Host.use(back); H.wait(61000); }
    assert.strictEqual(JSON.stringify(M.song), was);
  };
  T['song.hear: a song that is there and still has its keys, and plays from a section'] = async () => {
    const { ear, said } = window.S88Host, A = window.S88App, song = JSON.parse(JSON.stringify(M.song));
    assert.strictEqual(C.exec('keys.hear', { notes: [60], t: 0, beside: true }), false); assert(/No song is heard beside/.test(said.at(-1)));
    await C.exec('song.hear', { song, id: 'its', still: true }); assert.strictEqual(ear.song.still, true); assert.deepStrictEqual([A.beside.on, A.beside.still], ['its', true]);
    ear.keys = []; C.exec('keys.hear', { notes: [60, 67], t: 2, beside: true, on: true }); assert.deepStrictEqual(ear.keys.map(k => [k.t, k.n]), [[2, 60], [2, 67]]);
    C.exec('keys.hear', { notes: [60, 67], t: 2, beside: true, on: false }); C.exec('keys.hear', { notes: [1], t: 0, beside: true, ms: 200 }); assert.strictEqual(ear.keys.length, 1); H.wait(210); assert.strictEqual(ear.keys.length, 0);
    await C.exec('song.hear', { song, id: 'its', section: 1 }); assert.deepStrictEqual([ear.song.section, ear.song.still, A.beside.still], [1, undefined, false]);
    C.exec('library.hush'); assert.strictEqual(ear.song, null); assert.strictEqual(A.beside.song, null);
  };
  T['a sound by itself: the steps of a tuning, and a part of a recording or a file, one at a time, until it ends or is hushed'] = async () => {
    const { ear, said } = window.S88Host, A = window.S88App, near = (a, b) => assert(Math.abs(a - b) < .01, a + ' is not ' + b);
    const was = JSON.stringify(M.song), cents = [0, ...(M.song.tuning?.scale || [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(x => x * 100))];
    const went = await C.exec('tuning.hear', {}); assert.strictEqual(went.steps, cents.length); assert.strictEqual(ear.sound.tones.length, cents.length); assert.strictEqual(A.beside.on, 'tuning');
    near(ear.sound.tones.at(-1).hz / ear.sound.tones[0].hz, 2 ** (cents.at(-1) / 1200));
    await C.exec('tuning.hear', { step: 7, over: 0 }); assert.deepStrictEqual(ear.sound.tones.map(x => x.at), [0, .42, .84, .84]);
    assert.strictEqual(C.exec('tuning.hear', { step: 900 }), false); assert(/steps 0 to/.test(said.at(-1)));
    C.exec('library.hush'); assert.strictEqual(ear.sound, null); assert.strictEqual(A.beside.on, '');
    // a file: a WAV of four frames
    const wav = Buffer.alloc(44 + 16); wav.write('RIFF', 0); wav.writeUInt32LE(52, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(32000, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(16, 40);
    for (let i = 0; i < 8; ++i) wav.writeInt16LE(i * 4096, 44 + i * 2);
    assert.strictEqual(await C.exec('audio.hear', { data: wav.toString('base64'), name: 'four.wav', gain: .5, secs: 5 }), true);
    assert.deepStrictEqual([[...ear.sound.left], [...ear.sound.right], ear.sound.rate, ear.sound.gain], [[0, .25, .5, .75], [.125, .375, .625, .875], 8000, .5]); assert.strictEqual(A.beside.on, 'audio');
    const key = window.S88Host.hold(new File([wav], 'four.wav')); await C.exec('audio.hear', { file: key }); assert.strictEqual(ear.sound.gain, 1); window.S88Host.letGo(key); assert.strictEqual(C.exec('audio.hear', { file: key }), false);
    assert.strictEqual(await C.exec('audio.hear', { data: Buffer.from('no').toString('base64'), name: 'no.wav' }), false); assert(said.at(-1).length > 0);
    // hushed while it is read, it is not heard after
    C.exec('library.hush'); const late = C.exec('audio.hear', { data: wav.toString('base64'), name: 'four.wav' }); await C.exec('tuning.hear', { step: 0 }); await late; assert.strictEqual(A.beside.on, 'tuning');
    // a part of a recording of the song, and backwards
    const media = await M.audioImport(wav.toString('base64'), 'FOUR'); await M.refreshTakes(); assert(media > 0);
    assert.strictEqual(await C.exec('audio.hear', { media, from: 1, len: 2 }), true); assert.deepStrictEqual([...ear.sound.left], [.25, .5]);
    await C.exec('audio.hear', { media, from: 1, len: 2, rev: true }); assert.deepStrictEqual([...ear.sound.left], [.5, .25]);
    assert.strictEqual(C.exec('audio.hear', { media: 9e8 }), false); assert(/no such take/.test(said.at(-1)));
    C.exec('library.hush'); assert.strictEqual(JSON.stringify(M.song), was);
  };
  T['insert.compare: two versions of an effect are given to the host, one of them heard, and the song stays'] = async () => {
    const { ear, said } = window.S88Host, A = window.S88App, t = 1;
    assert.notStrictEqual(C.exec('insert.add', { t, type: 'FUZZLAB' }), false, C.whyNot('insert.add', { t, type: 'FUZZLAB' })); const slot = M.song.tracks[t].inserts.findIndex(x => x.type === 'FUZZLAB'), x = M.song.tracks[t].inserts[slot], was = JSON.stringify(M.song);
    assert(slot >= 0); assert.strictEqual(C.exec('insert.compare', { side: 'b' }), false); assert(/two versions/.test(said.at(-1)));
    const a = { p: x.p.slice(), mix: 100 }, b = { p: x.p.slice(), mix: 20 };
    assert.strictEqual(C.exec('insert.compare', { t, slot: 90, a, b }), false);
    assert.notStrictEqual(C.exec('insert.compare', { t, slot, a, b, side: 'a' }), false);
    assert.deepStrictEqual(ear.compare.songs.map(s => JSON.parse(s).tracks[t].inserts[slot].mix), [100, 20]); assert.strictEqual(ear.compare.on, 0); assert(ear.compare.secs > 0);
    C.exec('insert.compare', { side: 'b' }); assert.strictEqual(ear.compare.on, 1); assert.strictEqual(ear.compare.songs.length, 2); assert.strictEqual(JSON.stringify(M.song), was);
    C.exec('insert.compare', { side: 'none' }); assert.strictEqual(ear.compare, null); assert.strictEqual(A.compared.at, null);
  };
  T['lesson: an example, and what is written, are heard on its own sounds or on the song'] = async () => {
    const ear = window.S88Host.ear, A = window.S88App, said = window.S88Host.said, heard = [], back = window.S88Host.use({ press: (t, n, vel) => { if (vel) heard.push([t, n]); } });
    try {
      assert.strictEqual(await C.exec('lesson.hear', { course: 'counterpoint', n: 1 }), true, said.at(-1));
      assert.strictEqual(A.beside.on, 'lesson:counterpoint:1:example'); assert.deepStrictEqual(ear.band.tracks.length >= 2, true);
      H.wait(50); await H.tick(4); assert(heard.length, 'it has begun'); assert(new Set(heard.map(x => x[0])).size >= 1);
      for (let i = 0; i < 60; ++i) { H.wait(300); await H.tick(1); } assert.strictEqual(A.beside.on, '', 'and ends by itself'); assert(heard.length > 8, String(heard.length));
      await C.exec('lesson.hear', { course: 'harmony', n: 2 }); heard.length = 0; C.exec('library.hush'); H.wait(5000); await H.tick(4); assert.deepStrictEqual(heard, [], 'it stops when it is told to'); assert.strictEqual(A.beside.on, '');
      // (chords that were not written yet, then four, on a track of the song)
      assert.strictEqual(await C.exec('lesson.hear', { course: 'chords', n: 1, which: 'mine' }), false);
      window.S88Learn.state.progress.drafts['chords:0'] = [0, 5, 3, 4]; H.calls.length = 0;
      assert.strictEqual(await C.exec('lesson.hear', { course: 'chords', n: 1, which: 'mine', t: 1 }), true); H.wait(30); await H.tick(2);
      assert(H.calls.some(x => x[0] === 'noteOn' && x[1] === 1), JSON.stringify(H.calls)); C.exec('library.hush');
      for (const [a, why] of [[{ course: 'form' }, /courses to hear/], [{ course: 'bass', which: 'given' }, /example, or mine/], [{ course: 'bass', n: 0 }, /first lesson/]]) { assert.strictEqual(C.exec('lesson.hear', a), false); assert(why.test(said.at(-1)), said.at(-1)); }
      assert.strictEqual(await C.exec('lesson.hear', { course: 'bass', n: 99 }), false); assert(/has \d+ lessons/.test(said.at(-1)));
    } finally { window.S88Host.use(back); delete window.S88Learn.state.progress.drafts['chords:0']; }
  };
  return T;
};
