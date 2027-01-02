// A FILE THAT COMES IN: a sound as a recording or a sample, an instrument, a film (docs/MAP.md, section 8). Each is its name and its bytes, or the key the host holds it by.
'use strict';
/** a WAV of a tone, and its bytes in base 64 @param {number} secs */
const wav = (secs, rate = 8000) => {
  const n = Math.round(secs * rate), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; ++i) b.writeInt16LE(Math.round(9000 * Math.sin(i / 6)), 44 + i * 2);
  return b;
};
const b64 = (/** @type {Buffer} */ b) => b.toString('base64');

module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, Doc = window.S88Doc, T = {}, { said } = window.S88Host, song = () => JSON.stringify(M.song);
  T['a file in: sounds on a track of recordings, one after another, or on a new one, one step of undo'] = async () => {
    const was = song(), n = M.song.tracks.length, t = M.song.tracks.findIndex(x => x.mode !== 4), steps = Doc.history.length;
    const files = [{ data: b64(wav(3)), name: 'Verse one.wav' }, { data: b64(Buffer.from('not a sound')), name: 'notes.wav' }, { data: b64(wav(1)), name: 'End.wav' }];
    assert.strictEqual(C.exec('audio.import', { t, files }), false); assert(/AUDIO track/.test(said.at(-1))); assert.strictEqual(C.exec('audio.import', { add: true, files: [{ name: 'x.wav' }] }), false); assert(/Each file/.test(said.at(-1))); assert.strictEqual(C.exec('audio.import', { add: true, file: 'gone' }), false);
    await C.exec('audio.import', { add: true, files, at: 32, free: true });
    const tr = M.song.tracks[n]; assert.deepStrictEqual([tr.mode, tr.name, tr.clips.map(c => [c.name, c.at, c.lock])], [4, 'Verse one', [['Verse one', 32, 0], ['End', 32 + Math.ceil(3 * M.song.bpm / 60 / 4 - 1e-6) * 16, 0]]]);
    assert.strictEqual(Doc.history.length, steps + 1); assert.strictEqual(window.S88App.U.track, n); assert.strictEqual(window.S88App.U.audio.clip, 1);
    // on that track, from a beat; and after its last clip, when no place is said
    await C.exec('audio.import', { t: n, files: [files[2], files[2]], at: 0, grid: 4, free: true }); const two = M.song.tracks[n].clips; assert.deepStrictEqual(two.slice(0, 2).map(c => c.at), [0, Math.ceil(M.song.bpm / 60 - 1e-6) * 4]); assert.strictEqual(Doc.history.length, steps + 2);
    H.saved.importNext = { name: 'asked.wav', base64: b64(wav(.5)) }; await C.exec('audio.import', { t: n }); H.saved.importNext = null;
    const last = M.song.tracks[n].clips.at(-1); assert(last.at > two.at(-1).at && last.at % 16 === 0, 'on the next bar'); assert.strictEqual(last.name, 'asked');
    // nothing that is a sound: nothing changes
    const now = song(); await C.exec('audio.import', { t: n, files: [files[1]] }); assert.strictEqual(song(), now); assert.strictEqual(await C.exec('audio.import', { t: n }) && song(), now, 'none was picked');
    Doc.undo(); Doc.undo(); Doc.undo(); assert.strictEqual(song(), was);
  };
  /** RUN with a sampler: the list of samples grows by each WAV that is given */
  const sampling = async run => {
    const had = M.samples.map((s, index) => ({ ...s, index, user: false, card: undefined, data: undefined })), mine = [], back = H.replyOverride;
    H.replyOverride = (cmd, a) => cmd === 'getSamples' ? [...had, ...mine] : cmd === 'getSample' && mine[a[0] - had.length] ? { ...mine[a[0] - had.length], pcm: b64(Buffer.alloc(8)) } : cmd !== 'importSample' ? back?.(cmd, a) : Buffer.from(a[0], 'base64').toString('latin1', 0, 4) !== 'RIFF' ? -1
      : had.length + mine.push({ ...had[0], index: had.length + mine.length, name: a[1], group: a[1], cat: 'YOURS', vel: 1, rr: 1, len: 4, loop: -1, slices: null, user: true }) - 1;
    try { await run(); } finally { H.replyOverride = back; await M.refreshSamples(); }
  };
  T['a file in: a sample on a sound, on one of its layers, and on the pads from one on, one step of undo'] = () => sampling(async () => {
    const t = M.song.tracks.findIndex(x => x.mode < 3), d = M.song.tracks.findIndex(x => x.mode === 3), was = song(), steps = Doc.history.length, on = op => M.samples[op.sample]?.name ?? op.sample;
    const host = window.S88Host, key = host.hold(new File([wav(.5)], 'Bell.wav'));
    await C.exec('sample.import', { file: key, t, alone: true }); const p = M.song.tracks[t].patch; assert.strictEqual(p.ops[0].type, 'SAMPLE'); assert.strictEqual(on(p.ops[0]), 'Bell'); assert(p.ops.slice(1).every(x => x.type === 'OFF'));
    host.letGo(key); assert.strictEqual(C.exec('sample.import', { file: key, t }), false); assert.strictEqual(C.exec('sample.import', { t: 90, data: 'x' }), false); assert.strictEqual(C.exec('sample.import', { t: d, pad: 90, data: 'x' }), false);
    const pads = M.song.tracks[d].kit.length, hit = (name) => ({ data: b64(wav(.2)), name }); await C.exec('sample.import', { t: d, pad: pads - 2, files: [hit('One.wav'), hit('Two.wav'), hit('Three.wav')], alone: true });
    assert.deepStrictEqual(M.song.tracks[d].kit.slice(-2).map(x => on(x.ops[0])), ['One', 'Two']); assert.strictEqual(Doc.history.length, steps + 2);
    const now = song(); await C.exec('sample.import', { t: d, pad: 0, data: b64(Buffer.from('no')), name: 'no.wav' }); assert.strictEqual(song(), now);
    Doc.undo(); Doc.undo(); assert.strictEqual(song(), was);
  });
  T['a file in: a film of your own is kept, its sound goes on a track, and it is thrown away when no clip shows it'] = async () => {
    const F = window.S88Footage, was = song(), steps = Doc.history.length, { film, blobOf, add, mine, remove } = F, kept = new Map(), host = window.S88Host;
    // (no browser to read a film here: this one is four seconds long, and its sound is a WAV)
    Object.assign(F, { add: async (f, name) => { if (!/mp4/.test(f.name)) throw Error('no'); const card = { id: '0123456789abcdef', name: name.replace(/\..*/, ''), secs: 4 }; kept.set('own:' + card.id, { card, secs: 4, blob: f }); return { ...card, ref: 'own:' + card.id }; },
      film: ref => kept.get(ref) || { secs: 1 }, blobOf: async ref => kept.get(ref)?.blob, mine: async () => [...kept.values()].map(x => x.card), remove: async ref => { kept.delete(ref); } });
    try {
      const got = await C.exec('film.bring', { files: [{ data: b64(wav(4)), name: 'Sea.mp4' }, { data: 'AAAA', name: 'x.doc' }] }); assert.deepStrictEqual(got.films.map(x => x.ref), ['own:0123456789abcdef']); assert.strictEqual(song(), was);
      const heard = said.length; assert.strictEqual(await C.exec('film.bring', {}) ?? null, null, 'none chosen: nothing is done, and nothing said'); assert.strictEqual(said.length, heard);
      const ref = got.films[0].ref, i = 1, beats = M.song.sections[0].bars * (M.song.sections[0].repeat || 1) * 4;
      C.exec('film.put', { i, thing: { kind: 'CLIP', clip: ref, name: 'Sea', at: 2, len: 2, loop: 'ONCE', from: 1 } }); const id = window.S88App.film.shotAt(M.song, i).objects.at(-1).id, n = M.song.tracks.length;
      assert.strictEqual(C.exec('film.sound', { i, id: 'nobody' }), false); await C.exec('film.sound', { i, id });
      const tr = M.song.tracks[n], c = tr.clips[0], secs = Math.min(3, 2 * 60 / M.song.bpm); assert.deepStrictEqual([tr.mode, tr.name, c.at, c.from], [4, 'Sea', (beats + 2) * 4, 8000]); assert(Math.abs(c.len - secs * 8000) < 2, c.len + ' frames'); assert.strictEqual(Doc.history.length, steps + 2);
      // (a song that does not take it: said, and nothing of it stays, nor is what was undone forgotten)
      C.exec('film.change', { i, set: { name: 'SEA' } }); Doc.undo(); const Clips = window.S88Clips, { tidy } = Clips, had = [song(), Doc.history.length, Doc.future.length], errors = Doc.errors.length, logged = H.errors.length; assert(had[2] > 0);
      Clips.tidy = x => ({ ...tidy(x), len: 'long' }); try { assert.strictEqual(await C.exec('film.sound', { i, id }), false); } finally { Clips.tidy = tidy; }
      assert.strictEqual(said.at(-1), window.S88L10n.t('daw-that-can-t-be-done-here')); assert.strictEqual(Doc.errors.splice(errors).length, 1); H.errors.length = logged; assert.deepStrictEqual([song(), Doc.history.length, Doc.future.length], had);
      assert.strictEqual(C.exec('film.forget', { ref }), false); assert.strictEqual(said.at(-1), C.whyNot('film.forget', { ref })); assert.strictEqual(C.exec('film.forget', { ref: 'sea' }), false);
      Doc.undo(); Doc.undo(); assert.strictEqual(song(), was);
      const asks = host.confirm; let asked = ''; host.confirm = o => { asked = o.text; }; try { assert.strictEqual(C.exec('film.forget', { ref }), 'asked'); } finally { host.confirm = asks; } assert(asked && kept.size === 1);
      assert.strictEqual(await C.exec('film.forget', { ref }, { confirmed: true }), true); assert.strictEqual(kept.size, 0); assert.strictEqual(await C.exec('film.forget', { ref }, { confirmed: true }), false);
    } finally { Object.assign(F, { film, blobOf, add, mine, remove }); }
  };
  T['a file in: a recording on a tape deck, one channel of it at the bench\'s rate, one step of undo'] = async () => {
    const Takes = window.S88LabTakes, st = () => window.S88LabStore.state('radiophonic'), source = st().decks[1].source, n = Takes.list.length;
    assert.strictEqual(C.exec('radiophonic.load', { deck: 4, data: 'x' }), false); assert.strictEqual(said.at(-1), 'The decks are 1 to 3');
    await C.exec('radiophonic.load', { deck: 2, data: b64(wav(.5)), name: 'Door.wav' }); const take = Takes.list[n]; assert(/Door\.wav$/.test(take.name)); assert.strictEqual(take.data.length, 24000); assert(Math.max(...take.data) > .25); assert.strictEqual(st().decks[1].source, take.name);
    await C.exec('radiophonic.load', { deck: 1, data: b64(Buffer.from('no')), name: 'no.wav' }); assert.strictEqual(Takes.list.length, n + 1); Doc.undo(); assert.strictEqual(st().decks[1].source, source);
  };
  T['a file in: an instrument and its recordings on a track, after what there is to choose from is given'] = async () => {
    const I = window.S88Inst, host = window.S88Host, A = window.S88App, { load } = I, t = M.song.tracks.findIndex(x => x.mode < 3), d = M.song.tracks.findIndex(x => x.mode === 3), was = song(), steps = Doc.history.length, asked = [];
    // (the engine's memory is not here: what would be read into it is told)
    I.load = async plan => { asked.push(plan); return { sampler: { regions: [{ sample: 0, lokey: 0, hikey: 127, pitch_keycenter: 60 }] }, warnings: ['A note'], name: plan.name, zones: 1, layers: 1, got: plan.parts.length, first: 0, of: plan.parts.length }; };
    const text = (name, s) => ({ name, data: b64(Buffer.from(s)) }), one = text('Piano/soft.sfz', '<region> sample=a.wav key=60'), two = text('Piano/hard.sfz', '<region> sample=a.wav key=60\n<region> sample=a.wav key=62'), tone = { name: 'Piano/a.wav', data: b64(wav(.2)) };
    try {
      assert.strictEqual(C.exec('sample.load', { t: d, files: [one] }), false); assert.strictEqual(said.at(-1), C.whyNot('sample.load', { t: d, files: [one] }));
      const none = await C.exec('sample.load', { t, files: [tone] }); assert.deepStrictEqual(none.instruments, []); assert.strictEqual(said.at(-1), none.lines[0]);
      const many = await C.exec('sample.load', { t, files: [one, two, tone] }); assert.deepStrictEqual(many.instruments, ['Piano/soft.sfz', 'Piano/hard.sfz']); assert.strictEqual(asked.length, 0); assert.strictEqual(song(), was);
      await C.exec('sample.load', { t, files: [one, two, tone], entry: 'Piano/hard.sfz' }); assert.strictEqual(asked[0].parts.length, 2); assert.strictEqual(M.song.tracks[t].patch.sampler.regions.length, 1); assert.strictEqual(Doc.history.length, steps + 1); assert.deepStrictEqual(A.instrument.lines.slice(1), ['A note']);
      Doc.undo(); assert.strictEqual(song(), was);
      // a folder held as one; and what a layer is called
      const key = host.hold([one, tone].map(x => new File([Buffer.from(x.data, 'base64')], x.name))); await C.exec('sample.load', { t, file: key }); assert.strictEqual(A.instrument.entry, 'Piano/soft.sfz'); assert(M.song.tracks[t].patch.sampler);
      const now = song(), no = await C.exec('sample.load', { t, file: key, layer: 'loud' }); host.letGo(key); assert(/loud/.test(no.lines[0])); assert.strictEqual(song(), now); Doc.undo(); assert.strictEqual(song(), was);
    } finally { I.load = load; }
  };
  return T;
};
