// ROOM FOR THE VOICE (ui/os/app/mix.js): the band turned down where the words are, while somebody sings them. One press,
// one undo, never twice; and nothing where nobody sings.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, Doc = window.S88Doc, A = window.S88App, O = window.S88Ops;
  const copy = x => JSON.parse(JSON.stringify(x));
  /** a song with a bass, two parts that play chords, drums and one who sings `w`, with so many of her */
  const sung = (w = 'la', choir = 1) => {
    const s = copy(M.initSong(4)), part = (name, mode, ops) => M.newTrack(0, { name, mode, patch: M.patch({ name, ops: [M.op(ops)] }) });
    const drums = M.newTrack(0, { name: 'DRUMS', mode: 3 });
    s.tracks = [drums, part('BASS', 1, { type: 'OSC', wave: 0 }), part('KEYS', 0, { type: 'OSC', wave: 0 }), part('PAD', 0, { type: 'OSC', wave: 0 }), part('VOICE', 1, { type: 'VOICE', engine: 6, choir })];
    s.tracks[4].patterns[0].notes = [{ s: 0, n: 64, l: 4, v: 100, ...(w ? { w } : {}) }];
    s.tracks.forEach(t => { t.level = 80; });
    return s;
  };
  const room = s => A.voiceRoomOps(s, ['DRUMS', 'BASS', 'KEYS', 'PAD', 'VOICE']);

  T['voice room: the chords go down for the words, and only while they are sung'] = () => {
    const s = sung(), out = O.applyAll(s, room(s)), on = i => (out.tracks[i].inserts || []).filter(x => x.type === 'FREQLAB');
    assert.deepStrictEqual([0, 1, 2, 3, 4].map(i => on(i).length), [0, 0, 1, 1, 0], 'the keys and the pad, not the drums, the bass or the voice');
    const x = on(2)[0];
    assert.strictEqual(x.key, 4, 'it hears the voice');
    for (const b of [9, 19]) {
      assert.strictEqual(x.p[b + 3], 50, 'flat when nobody sings');
      assert(x.p[b + 6] < 50 && x.p[b + 6] > 50 - 5 / 0.36, 'gently: 5 dB at most');
      assert(x.p[b + 9] >= 50, 'set off by the voice, not by itself');
    }
    assert(out.tracks[4].eq.mid > 64 && out.tracks[4].level > 80, 'and the voice has a little more of its own');
    assert.deepStrictEqual(room(out), [], 'once is enough');
  };
  T['voice room: in a song that is still being written, not the one that is open'] = () => {
    const s = sung(); // (more tracks than the open song has, and an effect that must stay)
    while (s.tracks.length <= M.song.tracks.length) s.tracks.splice(3, 0, copy(s.tracks[3]));
    const key = s.tracks.length - 1, drive = M.insert({ type: 'FUZZLAB' });
    s.tracks[2].inserts = [drive];
    const roles = s.tracks.map((t, i) => i === key ? 'VOICE' : i === 0 ? 'DRUMS' : i === 1 ? 'BASS' : 'KEYS');
    const out = O.applyAll(s, A.voiceRoomOps(s, roles));
    assert.deepStrictEqual(out.tracks[2].inserts.map(x => x.type), ['FUZZLAB', 'FREQLAB']);
    assert.strictEqual(out.tracks[key - 1].inserts[0].key, key);
  };
  T['voice room: only for one voice with words'] = () => {
    assert.deepStrictEqual(room(sung('')), []);
    assert.deepStrictEqual(room(sung('la', 3)), []);
    const s = sung(); s.tracks[4].mute = 1;
    assert.deepStrictEqual(room(s), []);
  };
  T['voice room: the one who sings, not a bass that talks'] = () => {
    const s = sung(), bass = s.tracks[1];
    bass.patch.ops[0] = M.op({ type: 'VOICE', engine: 3 }); bass.lyric = 'move your body';
    bass.patterns[0].notes = [{ s: 0, n: 36, l: 2, v: 100 }, { s: 8, n: 38, l: 2, v: 100 }];
    const roles = ['DRUMS', 'VOICE', 'KEYS', 'PAD', 'VOICE']; // (as SMART MIX has them)
    assert.strictEqual(A.leadVoice(s), 4);
    s.tracks[4].patterns[0].notes = [];
    assert.strictEqual(A.leadVoice(s), -1, 'nobody sings');
    assert.deepStrictEqual(A.voiceRoomOps(s, roles), []);
  };
  T['voice room: a track that comes later gets its bell, and the voice is not brought up again'] = () => {
    const s = sung(), once = O.applyAll(s, room(s)), voice = JSON.stringify([once.tracks[4].level, once.tracks[4].eq]);
    once.tracks[3].inserts = [];
    const twice = O.applyAll(once, room(once));
    assert.strictEqual(twice.tracks[3].inserts.length, 1);
    assert.strictEqual(JSON.stringify([twice.tracks[4].level, twice.tracks[4].eq]), voice);
  };
  T['voice room: append after existing inserts and leave a manual EQ alone'] = () => {
    const s = sung(), full = [1, 2, 3].map(() => M.insert({ type: 'FUZZLAB' }));
    s.tracks[2].inserts = full; s.tracks[4].eq = { ...M.EQ_DEFAULTS(), mid: 50 };
    const out = O.applyAll(s, room(s));
    assert.strictEqual(out.tracks[2].inserts.length, 4); assert.strictEqual(out.tracks[4].eq.mid, 50); assert.strictEqual(out.tracks[3].inserts.length, 1);
  };
  T['voice room: one press, and one undo takes it off'] = () => {
    const was = M.song;
    C.exec('song.load', { song: sung(), fresh: true });
    const before = JSON.stringify(M.song);
    C.exec('mix.voiceRoom');
    assert(M.song.tracks.some(t => (t.inserts || []).some(x => x.type === 'FREQLAB')));
    Doc.undo();
    assert.strictEqual(JSON.stringify(M.song), before);
    C.exec('song.load', { song: was, fresh: true });
  };
  return T;
};
