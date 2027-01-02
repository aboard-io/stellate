// THE WALK (tests/command-walk.js says what must hold after every step): a short one, and the shortest sequence of each fault that
// longer ones found. Its seed is printed, and may be given: WALK_SEED=1234 node tools/test.mjs "/^walk:/"  (WALK_SEED=any: one by chance)
'use strict';
module.exports = (/** @type {any} */ H, /** @type {any} */ assert) => {
  const W = require('../command-walk')(H), G = /** @type {any} */ (globalThis), { M } = H, O = G.S88Ops;
  const T = /** @type {Record<string, () => any>} */ ({});
  /** each step done, with all that must hold after it @param {any} song @param {any[]} steps [id, args, at] */
  const go = async (song, ...steps) => { W.start(song); for (const [id, args, at] of steps) { const did = await W.run({ id, args, at }); assert(did, id + ' could not: ' + G.S88C.whyNot(id, args)); } return M.song; };
  const wired = (/** @type {(s: any) => void} */ f = () => {}) => { const s = W.SONGS.wired(); f(s); return s; };
  const given = process.env.WALK_SEED, seed = given === 'any' ? Math.floor(Math.random() * 1e6) : Number(given) || 88;

  /** every rule of a step (tests/rules), asked after each @type {Promise<any> | undefined} */ let rules;
  const judge = () => rules ||= import('../../ui/lib/command-graph/index.js').then(g => require('../rules')(H, W, g).judged);

  for (const [name, count] of /** @type {[string, number][]} */ ([['wired', 90], ['kit', 25], ['audio', 50], ['racks', 25], ['empty', 60]]))
    T[`walk: ${name}, ${count} commands at random, seed ${seed}`] = async () => {
      const out = await W.walk(W.SONGS[name](), seed, count, { judge: await judge() });
      assert(!out.faults.length, `seed ${seed}: ` + out.faults.map((/** @type {any} */ f) => f.why + '\n' + f.steps.map((/** @type {any} */ x) => JSON.stringify(x)).join('\n')).join('\n\n') + `\nto make it short: node tests/command-walk.js ${name} ${seed} ${count}`);
      assert(out.ran > count / 4, 'it did something: ' + out.ran);
    };

  // ------------------------------------------------------------------------------------------------ what a track is named by
  T['walk: what names a track by its place goes with it when it is moved, copied over or removed'] = async () => {
    const song = wired(s => { s.tapeTable = { from: 3 }; s.tracks[2].patch.trackIn = [[4, 0, 1, 50], [1, 1, 1, 50]]; s.band = { members: [0, 1, 4, -1], added: [{ role: 'lead', track: 4 }], layers: [{ track: 5, of: 4 }] }; });
    const names = (/** @type {any} */ s) => { const n = (/** @type {number} */ t) => t >= 0 ? s.tracks[t].name : t; return {
      words: Object.fromEntries(s.tracks.map((/** @type {any} */ t) => [t.name, n(t.wordsFrom ?? -1)])), loops: s.loops.map((/** @type {any} */ x) => n(x.track)), remix: n(s.remix.target), tape: n(s.tapeTable.from),
      heard: s.tracks.find((/** @type {any} */ t) => t.name === 'T2').patch.trackIn.map((/** @type {any} */ x) => n(x[0])), band: s.band.members.map(n), added: s.band.added.map((/** @type {any} */ x) => n(x.track)), layers: s.band.layers.map((/** @type {any} */ x) => [n(x.track), n(x.of)]) }; };
    const was = names(song);
    assert.deepStrictEqual(names(await go(song, ['track.move', { from: 1, to: 4 }])), was, 'moved');
    const now = names(await go(song, ['track.duplicate', { t: 0 }])); delete now.words[M.song.tracks[1].name]; assert.deepStrictEqual(now, was, 'and past a copy');
    const less = names(await go(song, ['track.remove', { t: 4 }]));
    assert.deepStrictEqual([less.loops, less.heard, less.band, less.added, less.layers, less.words.T5, less.remix], [['T2', -1], ['T1'], ['T0', 'T1', -1, -1], [], [], 'T1', 'T3'], 'one that is gone is named by nobody');
  };
  T['walk: a copy of a track listens to what the first one listens to, though that has moved along'] = async () => {
    const s = await go(wired(s => { s.tracks[1].inserts[1].key = 4; s.tracks[1].inserts[1].keyPad = -1; s.tracks[1].wordsFrom = 3; }), ['track.duplicate', { t: 1 }]);
    assert.deepStrictEqual([1, 2].map(t => [s.tracks[t].inserts[1].key, s.tracks[t].wordsFrom]), [[5, 4], [5, 4]]);
  };
  // ------------------------------------------------------------------------------------------------ buses and inserts
  T['walk: a bus removed takes its automation and its controllers with it, and those of the buses after it follow'] = async () => {
    const s = await go(wired(), ['bus.remove', { g: 1 }]);
    assert.deepStrictEqual(s.automation.filter((/** @type {any} */ l) => l.target.module === 'bus').map((/** @type {any} */ l) => [l.id, l.target.k]), [['a5', 1]]);
    assert.deepStrictEqual(s.midiKnobs, { 31: 'buses.1.pan', 32: 'master' });
  };
  T['walk: a bus with no sends takes one'] = async () => { const s = await go(wired(s => { delete s.buses[0].sends; }), ['bus.send', { g: 0, k: 1, value: 40 }]); assert.deepStrictEqual(s.buses[0].sends, [0, 40]); };
  const refs = (/** @type {any} */ tr) => ({ lanes: tr.patterns[0].lanes.map((/** @type {any} */ l) => l.dst), routes: tr.patch.mod.filter((/** @type {any} */ r) => r.src).map((/** @type {any} */ r) => r.dst), knobs: tr.midiKnobs });
  T['walk: an effect moved along its track takes its lanes, its routes and its controllers, KEY HP and those of another sound too'] = async () => {
    const s = await go(wired(), ['insert.move', { t: 1, slot: 1, to: 0 }]);
    assert.deepStrictEqual(refs(s.tracks[1]), { lanes: ['INSERT 2 P1', 'INSERT 1 KEY HP', 'INSERT 3 MIX'], routes: ['INSERT 2 P2', 'INSERT 1 KEY HP', 'INSERT 3 P1'], knobs: { 20: 'inserts.1.p.0', 21: 'inserts.2.mix', 22: 'level' } });
    assert.deepStrictEqual(refs({ ...s.tracks[1], patch: s.tracks[1].sounds[0].patch }).routes, ['INSERT 2 P2', 'INSERT 1 KEY HP', 'INSERT 3 P1'], 'the sound that waits');
  };
  T['walk: an effect moved to another track takes its lanes, its routes and its controllers there'] = async () => {
    const s = await go(wired(s => { s.tracks[4].inserts = []; }), ['insert.move', { t: 1, slot: 0, toT: 4 }]);
    assert.deepStrictEqual(refs(s.tracks[1]), { lanes: ['INSERT 1 KEY HP', 'INSERT 2 MIX'], routes: ['INSERT 1 KEY HP', 'INSERT 2 P1'], knobs: { 21: 'inserts.1.mix', 22: 'level' } });
    assert.deepStrictEqual(refs(s.tracks[4]), { lanes: ['INSERT 1 P1'], routes: ['INSERT 1 P2'], knobs: { 20: 'inserts.0.p.0' } });
    assert.deepStrictEqual(s.tracks[4].patterns[0].lanes[0].vals, W.SONGS.wired().tracks[1].patterns[0].lanes[0].vals, 'the lane as it was');
  };
  T['walk: an effect taken out takes its lanes, its routes and its controllers away'] = async () => {
    const s = await go(wired(), ['insert.remove', { t: 1, slot: 0 }]);
    assert.deepStrictEqual(refs(s.tracks[1]), { lanes: ['INSERT 1 KEY HP', 'INSERT 2 MIX'], routes: ['INSERT 1 KEY HP', 'INSERT 2 P1'], knobs: { 21: 'inserts.1.mix', 22: 'level' } });
  };
  // ------------------------------------------------------------------------------------------------ saved, loaded and saved again
  T['walk: a track made a kit, a sound put back to plain, a route, an LFO and a cube of a rack are saved whole'] = async () => {
    await go(wired(), ['track.mode', { v: 2 }, { track: 1 }]); await go(wired(), ['sound.init', {}, { track: 3 }]); await go(wired(), ['sound.edit', { p: 1 }, { track: 1 }]);
    await go(wired(), ['sound.put', { sound: { patch: G.S88D.initPatch() } }, { track: 3 }]);
    await go(wired(), ['mod.add', { g: 6 }, { track: 3 }], ['mod.remove', { k: 0 }]); await go(wired(), ['mod.modulate', { dst: 'CUTOFF', t: 3 }]); await go(wired(), ['lfo.put', { k: 3, lfo: { shape: 4, rate: 12 } }, { track: 3 }]);
    await go(wired(), ['op.modular', { k: 0, name: 'east' }, { track: 3 }], ['rack.cube', {}]);
  };
  T['walk: a song that names no scale has one'] = async () => { const s = W.SONGS.empty(); assert(M.SCALES[s.scale]); await go(s, ['note.chord', { s: 2, n: 60, shape: 'OPEN', l: 2 }]); };
  T['walk: an LFO whose point is turned by a knob of a surface, or by a controller, stands there and is saved there'] = async () => {
    const pos = ['tracks', 1, 'patch', 'lfo', 0, 'pos'], song = wired(s => { s.tracks[1].midiKnobs = { 20: 'patch.lfo.0.pos' }; });
    assert(O.get(song, pos) !== 40 && M.lfoPlace(song.tracks[1].patch.lfo[0].shape) >= 0, 'a shape with a place');
    const l = (await go(song, ['midi.move', { cc: 20, v: 40 }])).tracks[1].patch.lfo[0]; assert.deepStrictEqual([l.shape, l.pos], [13, 40]);
    W.start(song); G.S88App.editBy([O.set(pos, 40)], 'POS'); const k = M.song.tracks[1].patch.lfo[0]; assert.deepStrictEqual([k.shape, k.pos], [13, 40]);
    assert.deepStrictEqual(G.S88Schema.readSong(O.clone(M.song)).tracks[1].patch.lfo[0], O.clone(k), 'saved');
  };
  T['walk: a motion scene and the tape take any track of a song of more than sixteen, and follow it'] = async () => {
    W.start(wired()); while (M.song.tracks.length < 18) G.S88C.exec('track.add', { mode: 0 });
    const s = await go(O.clone(M.song), ['motion.new', {}], ['motion.track', { value: 17 }], ['room.tape.use', { value: 'BARK' }], ['room.tape.from', { value: 16 }], ['track.duplicate', { t: 2 }]);
    assert.deepStrictEqual([s.drawings.motion[0].track, s.tapeTable.from], [17, 17]);
  };
  T['walk: a voice given to THE SINGER is saved whole'] = async () => { const s = wired(); s.tracks[1].patch.ops[0] = M.op({ type: 'VOICE' }); const S = G.S88Schema.readSong(O.clone(s)); await go(S, ['voice.sung', { t: 1 }]); };
  T['walk: which tape it is, is a whole number'] = async () => { await go(wired(), ['room.tape.use', { value: 'BARK' }], ['room.tape.seed', { value: 7.6 }]); assert.strictEqual(M.song.tapeTable.seed, 8); };
  T['walk: a command that takes two steps of undo is undone when the history is full, and the history stays as long'] = async () => {
    const Doc = G.S88Doc; W.start(W.SONGS['general-midi'] ? W.SONGS['general-midi']() : W.SONGS.empty());
    for (let i = 0; Doc.history.length < 199 && i < 400; i++) G.S88C.exec('song.key', { value: (M.song.key + 1) % 12 });
    assert.strictEqual(Doc.history.length, 199, 'all but full');
    assert(await W.run({ id: 'cube.shape', args: { name: 'SQUARE' } }), 'drawn'); assert.strictEqual(Doc.history.length, 200, 'no longer');
  };
  // ------------------------------------------------------------------------------------------------ one step made of many
  T['walk: commands that join are one step, undone and done again as one, and the song is no larger for it'] = async () => {
    const song = W.SONGS.wired(); W.start(song); const was = M.song, Doc = G.S88Doc;
    for (let v = 10; v < 60; v += 5) { G.S88C.exec('track.level', { t: 2, value: v }, { merge: 'a drag' }); G.S88C.exec('insert.mix', { t: 1, slot: 0, value: v }, { merge: 'another' }); }
    const now = M.song, size = JSON.stringify(now).length; assert(!O.equal(was, now));
    for (let k = 0; k < 5; ++k) { let n = 0; while (Doc.canUndo()) { Doc.undo(); n++; } assert(O.equal(M.song, was), 'as it was'); while (n--) Doc.redo(); assert(O.equal(M.song, now), 'and as it was made'); }
    assert.strictEqual(JSON.stringify(M.song).length, size);
  };
  return T;
};
