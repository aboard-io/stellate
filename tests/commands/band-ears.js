// SMART MIX hears a song that has one of THE SINGERS behind it (ui/os/app/band.js): the song opens at once, and its levels
// settle when it has been heard, between two phrases.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, Doc = window.S88Doc, A = window.S88App;
  const lead = () => A.leadVoice(M.song), levels = () => M.song.tracks.map(t => t.level);
  /** a song composed for her, with ears that answer when they are told to
   * @param {(o: { heard: (ops: Op[], report?: object) => Promise<void>, asked: { signal: AbortSignal }[] }) => Promise<void>} f */
  const composed = async f => {
    const was = M.SUNG, asked = [];
    M.SUNG = { woman: 6, man: 6 };
    H.replyOverride = cmd => cmd === 'smartMix' ? { ops: [], report: { tracks: [] } } : undefined;
    M.smartListen = (opts, signal) => new Promise(ok => { asked.push({ opts, signal, ok }); });
    try {
      await C.exec('band.seed', { value: 7 });
      await C.exec('band.newSong', { genre: 'DELTA BLUES' });
      assert(lead() >= 0, 'somebody sings');
      assert.strictEqual(asked.length, 1, 'the song is here, and is being heard');
      await f({ asked, heard: async (ops, report) => { asked[0].ok({ ops, report }); await H.tick(3); } });
    } finally { M.SUNG = was; delete M.smartListen; H.replyOverride = undefined; }
  };
  const fader = (t, value) => ({ op: 'set', path: ['tracks', t, 'level'], value });
  /** the lead's pattern, played as far as a step @param {number} at */
  const playedTo = at => {
    M.status = { ...M.status, cur: M.song.tracks.map(() => 0), playStep: M.song.tracks.map(() => at) };
  };

  T['band ears: the levels settle in the step that made the song, and a hand\'s own stay'] = () => composed(async ({ heard }) => {
    M.stop();
    const steps = Doc.history.length, t = lead(), other = t ? 0 : 1;
    C.exec('track.level', { t: other, value: 33 });
    await heard([fader(t, 71), fader(other, 99)]);
    assert.strictEqual(M.song.tracks[t].level, 71);
    assert.strictEqual(M.song.tracks[other].level, 33, 'moved by hand while it listened');
    assert.strictEqual(Doc.history.length, steps + 1, 'no step of its own');
    Doc.undo(); Doc.undo();
    Doc.redo();
    assert.strictEqual(M.song.tracks[t].level, 71, 'done again with the song');
  });
  T['band ears: never in the middle of a phrase'] = () => composed(async ({ heard }) => {
    H.frames(1);
    assert(A.playing(), 'the song plays already');
    const t = lead(), before = levels();
    const phrase = [{ s: 0, n: 60, l: 4, v: 100, w: 'oh' }, { s: 4, n: 60, l: 8, v: 100, w: 'lord' }];
    H.write(s => { s.tracks[t].patterns[0] = { ...s.tracks[t].patterns[0], len: 32, notes: phrase }; });
    playedTo(6);
    await heard([fader(t, 71)]);
    H.wait(400); await H.tick(3);
    assert.deepStrictEqual(levels(), before, 'she is singing');
    playedTo(30);
    H.wait(100); await H.tick(3);
    assert.deepStrictEqual(levels(), before, 'she is about to');
    playedTo(16);
    H.wait(100); await H.tick(3);
    assert.strictEqual(M.song.tracks[t].level, 71, 'she rests');
  });
  T['band ears: no jump in loudness; it comes up slowly after'] = () => composed(async ({ asked, heard }) => {
    const t = lead(), gain = () => M.song.mix.gain;
    H.frames(1);
    H.write(s => s.tracks[t].patterns.forEach(p => { p.notes = []; }));
    await heard([fader(t, 71), { op: 'set', path: ['mix', 'gain'], value: 4 }], { heard: { before: asked[0].opts.target - 6 } });
    assert.deepStrictEqual([M.song.tracks[t].level, gain()], [71, -2], 'as loud as it was');
    for (let s = 0; s < 4; ++s) { H.wait(1000); await H.tick(2); }
    assert.strictEqual(gain(), 0, 'half a decibel a second');
    M.stop(); H.frames(1);
    H.wait(1000); await H.tick(2);
    assert.strictEqual(gain(), 4, 'and the rest at once when nobody listens');
  });
  T['band ears: SMART MIX by hand aims where the new song\'s own mix did'] = () => composed(async ({ asked, heard }) => {
    M.stop(); await heard([]);
    const before = levels(), { target, places, near, eq, inserts } = asked[0].opts;
    assert.strictEqual(places.length, M.song.tracks.length);
    await C.exec('mix.smart');
    const sent = H.calls.findLast(([cmd, o]) => cmd === 'smartMix' && o.listen)[1];
    assert.deepStrictEqual([sent.target, sent.places, sent.near, sent.eq, sent.inserts], [target, places, near, eq, inserts]);
    assert.deepStrictEqual(levels(), before, 'nothing could listen, and it was as its console has it');
  });
  T['band ears: another song, and what was heard of the first is dropped'] = () => composed(async ({ asked, heard }) => {
    M.stop();
    C.exec('song.load', { song: M.initSong(2), fresh: true });
    assert(asked[0].signal.aborted);
    const before = levels();
    await heard([fader(0, 71)]);
    assert.deepStrictEqual(levels(), before);
  });
  return T;
};
