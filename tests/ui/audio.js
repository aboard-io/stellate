// The AUDIO track (docs/STELLATE88.md section 44), on the screen against the real engine (WebAssembly, the harness
// sends it every audio* call): a track made AUDIO, a take imported and put on it, a selection edited destructively
// (a new take; UNDO points the clip back at the old one, its bytes as they were), an insert rendered in, the clip's
// settings, the song file carrying its takes, ARRANGE drawing the clips, the lints on the page in both modes.
'use strict';
module.exports = (H, assert) => {
  const { M, K, V, U, L } = H, C = window.S88C, O = window.S88Ops, Doc = window.S88Doc, S = window.S88Schema;
  const T = {};
  // a WAV of n frames: a 330 Hz tone, stereo 16-bit at 44.1 kHz, its level rising
  const wav = n => {
    const b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
    b.writeUInt32LE(44100, 24); b.writeUInt32LE(44100 * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
    for (let i = 0; i < n; ++i) { const v = Math.round(Math.sin(2 * Math.PI * 330 * i / 44100) * 12000 * (0.2 + 0.8 * i / n)); b.writeInt16LE(v, 44 + i * 4); b.writeInt16LE(-v, 46 + i * 4); }
    return b.toString('base64');
  };
  const hash = id => M.call('audioHash', id); // (a Promise: the engine answers after a tick)
  const lints = what => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
    assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };

  T['audio: a track made AUDIO, a take imported onto it, a selection edited (a new take; undo returns the bytes), an insert rendered in, the song file carries the takes'] = async () => {
    const start = V.clone(M.song), t = M.song.tracks.findIndex(x => x.mode === 0);
    V.selectTrack(t); H.page('sound');
    C.exec('track.mode', { v: 3 }); assert.strictEqual(M.song.tracks[t].mode, 4, 'AUDIO is mode 4'); assert.deepStrictEqual(M.song.tracks[t].clips, [], 'with no clips');
    M.song.tracks[t].inserts = (M.song.tracks[t].inserts || []).map(x => Object.assign({}, x, { type: 'OFF' })); // (no insert, whatever a test before left on the track)
    assert.deepStrictEqual(S.validate(M.song), [], 'a valid song');
    H.frames(1); assert(H.hit('snd.goaudio'), 'SOUND says where its clips are');
    H.page('audio'); assert.strictEqual(U.page, 'audio');
    // a take in (the engine reads the WAV), put on the track at bar 1
    const id = await M.audioImport(wav(44100), 'TONE'); assert(id > 0, 'imported: ' + id);
    await M.refreshTakes(); assert(M.takes.some(x => x.id === id && x.frames === 44100), 'the take is listed, a second long');
    C.exec('audio.place', { id }); const clip = () => M.song.tracks[t].clips[U.audio.clip];
    assert.strictEqual(M.song.tracks[t].clips.length, 1); assert.strictEqual(clip().media, id); assert.strictEqual(clip().at, 0, 'on bar 1');
    for (let i = 0; i < 4; ++i) { H.frames(1); await H.tick(2); } // (the waveforms come from the engine)
    assert(H.hit('au.wave') && H.hit('au.c0'), 'the waveform and the clip on the bars');
    lints('AUDIO with a clip');
    // the selection, REVERSE: a new take, the clip pointed at it; UNDO: the old one, byte for byte; REDO: the new
    const h0 = await hash(id);
    C.exec('audio.select', { from: 1000, to: 20000 }); assert.deepStrictEqual(U.audio.sel, [1000, 20000]);
    await C.exec('audio.edit', { op: 'REVERSE' });
    const id2 = clip().media; assert(id2 > id, 'a new take: ' + id2); assert.notStrictEqual(await hash(id2), h0, 'its bytes are not the old ones');
    V.undo(); assert.strictEqual(clip().media, id, 'undo: the clip plays the old take'); assert.strictEqual(await hash(clip().media), h0, '... the same bytes');
    V.redo(); assert.strictEqual(clip().media, id2, 'redo: the new one');
    // CUT shortens it, PASTE puts it back: the same bytes as before the cut
    const hr = await hash(id2);
    C.exec('audio.select', { from: 5000, to: 9000 }); await C.exec('audio.edit', { op: 'CUT' });
    assert.strictEqual(M.takes.find(x => x.id === clip().media).frames, 44100 - 4000, 'cut: 4000 frames shorter');
    C.exec('audio.select', { from: 5000, to: 5000 }); assert.strictEqual(U.audio.sel, null, 'an empty selection is none');
    U.audio.sel = [5000, 5000]; await C.exec('audio.edit', { op: 'PASTE' }); assert.strictEqual(await hash(clip().media), hr, 'pasted back where it was: the bytes before the cut');
    // STRETCH: the selection so many times longer, the rest as it was; past twenty minutes it says so and changes nothing
    { const was = clip().media, n = M.takes.find(x => x.id === was).frames;
      C.exec('audio.stretchBy', { value: 3 }); C.exec('audio.window', { value: 0 }); C.exec('audio.select', { from: 10000, to: 20000 });
      await C.exec('audio.edit', { op: 'STRETCH' });
      assert.strictEqual(M.takes.find(x => x.id === clip().media).frames, n + 20000, 'STRETCH by 3: 10000 frames made 30000'); assert.deepStrictEqual(U.audio.sel, [10000, 40000], '... and still selected');
      C.exec('audio.stretchBy', { value: 1000 }); const now = clip().media; C.exec('audio.selectAll'); await C.exec('audio.edit', { op: 'STRETCH' });
      assert.strictEqual(clip().media, now, 'a second and more, 1000 times: too long, refused');
      V.undo(); assert.strictEqual(clip().media, was, 'undo: the take before'); }
    // an insert of the track rendered in: refused until there is one, then a new take
    U.audio.fx = 0; assert(!C.can('audio.effect'), 'no insert yet: APPLY waits');
    Doc.dispatch([O.set(['tracks', t, 'inserts'], [{ type: 'DRIVE', p: [70, 40, 50, 50], steps: 0xFFFF, mix: 100, mode: 0, on: 1 }])], { label: 'INSERT' });
    C.exec('audio.selectAll'); const before = clip().media; await C.exec('audio.effect');
    assert(clip().media > before, 'DRIVE rendered in: a new take'); assert.notStrictEqual(await hash(clip().media), await hash(before));
    // the clip's settings: one undo each
    C.exec('audio.value', { key: 'gain', value: -6 }); assert.strictEqual(clip().gain, -6);
    C.exec('audio.value', { key: 'lock', value: 0 }); assert.strictEqual(clip().lock, 0);
    C.exec('audio.trim'); assert.strictEqual(clip().len, 44100, 'TRIM: the selection (all of it)');
    C.exec('audio.move', { k: 0, at: 16 }); assert.strictEqual(clip().at, 16, 'moved to bar 2');
    assert.deepStrictEqual(S.validate(M.song), [], 'still a valid song');
    // ARRANGE draws the AUDIO row's clip; a click on its row opens AUDIO
    C.exec('audio.value', { key: 'loops', value: 8 }); assert.strictEqual(clip().loops, 8, 'eight times: long enough on ARRANGE for its name');
    U.arrange.view = 0; U.arrange.zoom = 1; U.arrange.scroll = 0; U.arrange.follow = 0;
    H.page('arrange'); assert(H.texts.some(x => x.s === 'TONE'), 'the clip named on its row'); assert.strictEqual(V.errors.length, 0);
    // the song file: its takes in it, back under new ids, the same bytes
    const want = await hash(clip().media), png = await L.songPNG(), back = await L.songFromPNG(png);
    const bc = back.tracks[t].clips[0]; assert(bc && bc.media > 0 && bc.media !== clip().media, 'the clip points at the take put back: ' + (bc && bc.media));
    assert.strictEqual(await hash(bc.media), want, '... its bytes the same');
    assert(!('media' in back), 'the bytes are not left in the song');
    // the store forgets what neither the song nor the history points at
    const n0 = (await M.call('audioList')).length, gone = await M.call('audioGc', L.mediaOf(M.song));
    assert(gone > 0 && (await M.call('audioList')).length === n0 - gone, 'audioGc let go of ' + gone);
    // LO-RES: each view draws, the lints hold
    H.page('audio'); lints('AUDIO after the edits');
    Doc.load(start); H.frames(1);
  };
  return T;
};
