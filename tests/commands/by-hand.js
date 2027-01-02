// KEYS, WHEELS, PADS AND A PEN UNDER A HAND, and what is recorded of them (ui/os/app/shell.js, builder, remix, handwriting): every page
// that is played calls these, so what is heard and what is written down is decided here.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, C = window.S88C, A = window.S88App, Doc = window.S88Doc;
  /** the calls the engine gets while F runs @param {() => void} f @param {RegExp} [which] */
  const told = (f, which = /^(live)?[nN]ote(On|Off)$/) => { const from = H.calls.length; f(); return H.calls.slice(from).filter(c => which.test(String(c[0]))); };
  const poly = () => M.song.tracks.findIndex(t => t.mode < 2);
  /** @param {boolean} on @param {() => void} f */
  const recording = (on, f) => { const was = M.transport.rec; M.transport.rec = on; try { f(); } finally { M.transport.rec = was; } };

  T['by hand: a key sounds as it is, or as a keyboard plays it, and is let go the same way'] = () => {
    const t = poly(), steps = Doc.canUndo();
    const how = (/** @type {object} */ a) => told(() => { C.exec('keys.hear', { t, notes: [60], on: true, ...a }); C.exec('keys.hear', { t, notes: [60], on: false }); }).map(c => c.slice(0, 3));
    assert.deepStrictEqual(how({}), [['noteOn', t, 60], ['noteOff', t, 60]]);
    assert.deepStrictEqual(how({ how: 'hand' }), [['liveNoteOn', t, 60], ['liveNoteOff', t, 60]]);
    recording(false, () => assert.deepStrictEqual(how({ how: 'take' }), [['noteOn', t, 60], ['noteOff', t, 60]]));
    recording(true, () => assert.deepStrictEqual(how({ how: 'take' }), [['liveNoteOn', t, 60], ['liveNoteOff', t, 60]], 'into the recording'));
    // (pressed while it records, let go after: still the key that was pressed)
    const calls = told(() => { recording(true, () => C.exec('keys.hear', { t, notes: [60], on: true, how: 'take' })); C.exec('keys.hear', { t, notes: [60], on: false }); });
    assert.deepStrictEqual(calls.map(c => c[0]), ['liveNoteOn', 'liveNoteOff']);
    assert.strictEqual(Doc.canUndo(), steps, 'nothing to undo');
  };
  T['by hand: a phrase keeps its time, and another takes its place'] = () => {
    const t = poly(), from = H.calls.length, on = () => H.calls.slice(from).filter(c => c[0] === 'noteOn').map(c => c[2]), off = () => H.calls.slice(from).filter(c => c[0] === 'noteOff').map(c => c[2]);
    C.exec('keys.hear', { t, notes: [{ n: 60, ms: 100 }, { n: 64, at: 200, ms: 100 }] });
    assert.deepStrictEqual([on(), off()], [[60], []]); H.wait(150); assert.deepStrictEqual([on(), off()], [[60], [60]]); H.wait(100); assert.deepStrictEqual(on(), [60, 64]);
    C.exec('keys.hear', { t, notes: [67, 71], ms: 50 }); assert.deepStrictEqual(off(), [60, 64], 'the last ones are let go'); H.wait(1000); assert.deepStrictEqual(off(), [60, 64, 67, 71]);
  };
  T['by hand: a region alone, and why a key is refused'] = () => {
    const t = poly(), none = M.song.tracks.length;
    assert.match(C.whyNot('keys.hear', { t: none, notes: [60] }), /no such track|no number \d+ of the/); assert.match(C.whyNot('keys.hear', { t, notes: [] }), /Give it notes/);
    assert.match(C.whyNot('keys.hear', { t, notes: [60], how: 'loud' }), /sound, take, hand/); assert.match(C.whyNot('keys.hear', { t, notes: [60], unit: 'nobody' }), /no such machine/);
    assert.match(C.whyNot('keys.hear', { t, notes: [60], region: 3 }), /no such region/); assert(C.can('keys.hear', { t: none, notes: [60], on: false }), 'what is down can always be let go');
    const calls = told(() => C.engine.preview('keys.hear', { t, notes: [60] })); H.wait(1000); assert.deepStrictEqual(calls, [], 'only tried');
  };
  T['by hand: a chord that is not in the song, and a move to it'] = () => {
    const t = poly(); C.exec('track.select', { t }); const from = H.calls.length, on = () => H.calls.slice(from).filter(c => c[0] === 'noteOn').length;
    assert(C.exec('chord.hear', { chords: [{ deg: 'V', q: 'maj', inv: 0, beats: 4 }, { deg: 'I', q: 'maj', inv: 0, beats: 4 }], from: 0, i: 1 }) !== false);
    const first = on(); assert(first > 0); H.wait(700); assert(on() > first, 'then the other'); assert(!C.can('chord.hear', { chords: [], i: 0 }));
  };
  T['by hand: a finger on a wheel of a machine'] = () => {
    const t = poly();
    assert.match(C.whyNot('builder.touch', { wheel: 0 }), /stopped/); assert.match(C.whyNot('builder.touch', { wheel: 0, t: 999 }), /no such track|no number \d+ of the/);
    const calls = told(() => { C.exec('builder.touch', { t, unit: 'WHEELS', wheel: 2, turn: 0.5, far: 20 }); C.exec('builder.touch', { t, unit: 'WHEELS', wheel: -1 }); }, /^fourthTouch$/);
    assert.deepStrictEqual(calls, [['fourthTouch', t, 'u WHEELS', 2, 0.5, 20], ['fourthTouch', t, 'u WHEELS', -1, 0, 8]]);
  };
  T['by hand: a move is held while the song plays'] = () => {
    assert.match(C.whyNot('remix.move', { move: 'STUTTER' }), /Play the song/); assert.match(C.whyNot('remix.move', { move: 'NO' }), /STUTTER/);
    C.exec('transport.play'); H.frames(3); assert(A.playing()); const calls = told(() => { assert(C.exec('remix.move', { move: 'STUTTER', on: true }) !== false); C.exec('remix.move', { on: false }); }, /^remix/); C.exec('transport.stop'); H.T.playing = false;
    assert.deepStrictEqual(calls.map(c => c[0]), ['remix', 'remixStop']); assert.deepStrictEqual(calls[0].slice(1), ['STUTTER', { hold: 1, target: -1 }]);
  };
  T['by hand: a pen on the board is heard, and not written'] = () => {
    assert.match(C.whyNot('hand.feel', { values: { pen: 50 } }), /board/); assert(C.exec('hand.use', { preset: 'chalk' }));
    const steps = Doc.canUndo(), was = JSON.stringify(M.song); assert.match(C.whyNot('hand.feel', { values: { colour: 1 } }), /pen/);
    const calls = told(() => C.exec('hand.feel', { values: { on: 1, live: 100, pen: 60 } }), /^(handOn|setValues)$/), t = calls[0][1];
    assert.strictEqual(calls[0][0], 'handOn'); assert.strictEqual(calls[1][1].length, 3); assert.deepStrictEqual(calls[1][1][0][0].slice(0, 3), ['tracks', t, 'inserts']);
    assert.strictEqual(JSON.stringify(M.song), was); assert.strictEqual(Doc.canUndo(), steps);
  };

  // ---- recorded into a part
  /** time goes by, and what waits for it runs @param {() => unknown} done */
  const pass = async done => { for (let i = 0; i < 400 && !done(); ++i) { H.wait(25); H.frames(); await null; await null; await null; await null; } return done(); };
  /** a part where track T rests, and what was there */
  const rests = () => {
    const t = poly(), k = 0; C.exec('track.select', { t });
    if ((window.S88Edits.sceneOf(M.song, k).pats[t] ?? -1) >= 0) C.exec('cell.clear', { k, t }); if (!Doc.seal()) Doc.seal();
    return { t, k, at: () => window.S88Edits.sceneOf(M.song, k).pats[t] ?? -1, song: () => JSON.stringify({ ...M.song, curScene: 0, tracks: M.song.tracks.map(x => ({ ...x, cur: 0 })) }) };
  };
  const clicks = (/** @type {() => Promise<void>} */ f) => { const heard = [], was = window.S88Host.use({ click: high => { heard.push(high); } }); return f().then(() => heard).finally(() => window.S88Host.use(was)); };
  /** the engine wrote a note @param {number} t @param {number} n @param {number} [s] */
  const writes = (t, n, s = 0) => { const now = JSON.parse(JSON.stringify(M.song)), tr = now.tracks[t]; tr.patterns[tr.cur].notes.push(M.note({ s, n, l: 1, v: 100 })); M.onEngineSong(now, 'RECORDED'); };

  T['recorded: a bar is counted, the part goes round, and with nothing played all is as it was'] = async () => {
    const { t, k, at, song } = rests(), before = song(), steps = Doc.history.length, cur = M.song.tracks[t].cur; assert(at() < 0, 'it rests');
    const heard = await clicks(async () => {
      const r = C.exec('transport.rec', { k, t, count: 1 }); await pass(() => A.notesTake.counting()?.beat); assert(C.get('transport.rec').on(C.ctx(), {}), 'lit while it counts'); assert(!A.playing());
      assert(await pass(() => M.transport.rec)); assert.strictEqual(await r, true);
    });
    assert.deepStrictEqual(heard, [true, false, false, false]); assert(await pass(() => A.playing())); assert.strictEqual(M.transport.mode, 'PATTERN'); assert.strictEqual(A.notesTake.round(), k); assert.strictEqual(M.song.tracks[t].cur, at());
    assert.strictEqual(Doc.history.length, steps, 'Record is no step'); assert.strictEqual(A.captureLoop().start, 0);
    C.exec('transport.rec'); assert(await pass(() => at() < 0), 'the notes made for it are gone'); assert.strictEqual(song(), before); assert.strictEqual(Doc.history.length, steps); assert.strictEqual(M.song.tracks[t].cur, cur, 'the pattern in hand is put back');
    C.exec('transport.stop'); assert(await pass(() => A.notesTake.round() < 0));
  };
  T['recorded: what is played is one step, with the notes that were made for it'] = async () => {
    const { t, k, at, song } = rests(), before = song(), steps = Doc.history.length;
    C.exec('transport.rec', { k, t }); assert(await pass(() => M.transport.rec)); writes(t, 60); writes(t, 62, 2); C.exec('transport.rec'); await pass(() => false);
    assert.strictEqual(M.song.tracks[t].patterns[at()].notes.length, 2); assert.strictEqual(Doc.history.length, steps + 1); C.exec('transport.stop'); C.exec('edit.undo'); assert(at() < 0, 'undone, and it rests'); assert.strictEqual(song(), before);
  };
  T['recorded: a note just before the first beat is on it'] = async () => {
    const { t, k, at } = rests(), steps = Doc.history.length;
    C.exec('transport.rec', { k, t, count: 1 }); await pass(() => A.notesTake.counting()?.beat === 4); const each = 60000 / M.song.bpm;
    for (let ms = 0; ms < each - 110; ms += 25) { H.wait(25); await null; } M.playedKey(t, 60, 90); assert(await pass(() => M.transport.rec)); M.playedKey(t, 60, 0); await null;
    const { notes } = M.song.tracks[t].patterns[at()]; assert.deepStrictEqual(notes.map(n => [n.s, n.n, n.v]), [[0, 60, 90]]);
    C.exec('transport.rec'); C.exec('transport.stop'); await pass(() => false); assert.strictEqual(Doc.history.length, steps + 1); C.exec('edit.undo'); assert(at() < 0);
  };
  T['recorded: an empty take, or a count that is stopped, loses no earlier one'] = async () => {
    const { t, k } = rests();
    C.exec('transport.rec', { k, t }); assert(await pass(() => M.transport.rec)); writes(t, 60); C.exec('transport.rec'); C.exec('transport.stop'); await pass(() => false);
    const p = M.song.tracks[t].cur, notes = JSON.stringify(M.song.tracks[t].patterns[p].notes), id = A.takes.id();
    const r = C.exec('transport.rec', { k, t, count: 2 }); await pass(() => A.notesTake.counting()?.beat); C.exec('transport.rec'); assert.strictEqual(await r, false); assert(!M.transport.rec && !A.playing()); assert.strictEqual(A.takes.id(), id, 'no take began');
    C.exec('transport.rec', { k, t }); assert(await pass(() => M.transport.rec)); C.exec('transport.rec'); C.exec('transport.stop'); await pass(() => false); assert.strictEqual(JSON.stringify(M.song.tracks[t].patterns[p].notes), notes);
  };
  T['recorded: the times round can still be chosen after an empty take'] = async () => {
    const { t, k } = rests(), was = M.heardSteps, bars = M.song.sections[k].bars, round = Math.max(16, bars * 16);
    try {
      C.exec('transport.rec', { k, t }); assert(await pass(() => M.transport.rec && A.playing())); const p = M.song.tracks[t].cur;
      for (const [at, n] of [[4, 60], [round + 4, 62]]) { M.heardSteps = () => at; M.playedKey(t, n, 90); H.wait(100); M.heardSteps = () => at + 1; M.playedKey(t, n, 0); H.wait(round * 15000 / M.song.bpm - 100); writes(t, n, 4); }
      C.exec('transport.rec'); C.exec('transport.stop'); await pass(() => false); const all = A.takes.of(t, p); assert.deepStrictEqual(all.map(l => l.map(x => x.n)), [[60], [62]]);
      C.exec('transport.rec', { k, t }); assert(await pass(() => M.transport.rec)); C.exec('transport.rec'); C.exec('transport.stop'); await pass(() => false);
      assert.deepStrictEqual(A.takes.of(t, p).map(l => l.map(x => x.n)), [[60], [62]], 'and after one that is empty');
      assert(C.exec('take.use', { i: 1 }, { at: { track: t, pattern: p } }) !== false); assert.deepStrictEqual(M.song.tracks[t].patterns[p].notes.map(x => x.n), [62]);
    } finally { M.heardSteps = was; }
  };
  T['recorded: why a part cannot be'] = () => {
    assert.match(C.whyNot('transport.rec', { k: 999 }), /no such part|no number \d+ of the/); assert.match(C.whyNot('transport.rec', { k: 0, t: 999 }), /no such track|no number \d+ of the/); assert.match(C.whyNot('transport.rec', { k: 0, t: poly(), count: 9 }), /0 to 4/);
    C.exec('track.select', { t: poly() }); C.exec('track.mode', { v: 3 }); assert.match(C.whyNot('transport.rec', { k: 0 }), /audio.record/); assert(C.can('transport.rec', {}));
  };
  // ---- the microphone and a MIDI keyboard
  /** the doors of the host as a test has them @param {object} doors @param {() => Promise<void>} f */
  const host = async (doors, f) => { const was = window.S88Host.use(doors); try { await f(); } finally { window.S88Host.use(was); } };
  const ear = () => { const t = poly(); C.exec('track.select', { t }); C.exec('track.mode', { v: 3 }); assert.strictEqual(M.song.tracks[t].mode, 4); return t; };

  T['microphone: an input by its name, for a track, and hearing yourself'] = async () => {
    const t = ear(), input = M.audioInput, asked = [], said = [];
    M.audioInput = async (...a) => { asked.push(a); return true; };
    try {
      await host({ say: x => { said.push(x); }, soundDevices: async () => ({ inputs: [{ id: 'a1', name: 'Desk' }, { id: 'b2', name: 'Booth' }], outputs: [] }) }, async () => {
        assert.match(C.whyNot('audio.input', { on: true, t: 999 }), /no such track|no number \d+ of the/); assert.match(C.whyNot('audio.input', { on: true, device: 'Desk' }), /which track/); assert.match(C.whyNot('audio.input', { on: true, t: M.song.tracks.findIndex(x => x.mode !== 4) }), /recordings/);
        assert.strictEqual(await C.exec('audio.input', { on: true, t, device: 'Attic' }), false); assert.match(said.at(-1), /Attic.*Desk, Booth/); assert.deepStrictEqual(asked, []);
        assert.strictEqual(await C.exec('audio.input', { on: true, t, device: 'booth' }), true); assert.deepStrictEqual(asked, [[true, 'b2']]); assert(M.mic.listening(t) && M.song.tracks[t].arm); assert.notStrictEqual(M.song.tracks[t].monitor, 'IN');
        await C.exec('audio.input', { on: false, t }); assert.deepStrictEqual(asked.at(-1), [false]); assert(!M.mic.listening(t));
        assert.strictEqual(await C.exec('audio.input', { on: true, t, monitor: true }), true); assert.strictEqual(M.song.tracks[t].monitor, 'IN'); C.exec('edit.undo'); assert.notStrictEqual(M.song.tracks[t].monitor, 'IN');
        await C.exec('audio.input', { on: false, t }); M.audioInput = async () => false; assert.strictEqual(await C.exec('audio.input', { on: true, t }), false);
      });
    } finally { M.audioInput = input; }
  };
  T['recorded: bars of sound go round until STOP'] = async () => {
    const t = ear(), was = [M.heardSteps, M.audioRecord, M.audioInput, M.locate], went = [], asked = [], watching = M.statusTo.size; let step = 0;
    assert.match(C.whyNot('audio.record', { from: 2, loop: true }), /to after it/);
    M.heardSteps = () => step; M.audioRecord = async (...a) => { asked.push(a); return true; }; M.audioInput = async () => true; M.locate = at => { went.push(at); };
    const playing = A.playing; A.playing = () => true; const tell = () => { for (const f of [...M.statusTo]) f(M.status); };
    try {
      assert.strictEqual(await C.exec('audio.record', { from: 0, to: 2, count: 0, loop: true }, { at: { track: t } }), true); assert.deepStrictEqual(asked, [[t, 0, -1, 0]], 'the engine is given no end');
      M.audioRec.state = 2; for (const at of [1, 15, 20]) { step = at; tell(); } assert.strictEqual(went.at(-1)?.bar, 0); assert.strictEqual(went.length, 1, 'once each time round'); step = 30; tell(); assert.strictEqual(went.length, 1);
      step = 1; tell(); step = 20; tell(); assert.strictEqual(went.length, 2); M.audioRec.state = 0; tell(); step = 1; tell(); step = 20; tell(); assert.strictEqual(went.length, 2, 'and no more once it is stopped');
      assert.strictEqual(M.statusTo.size, watching);
    } finally { [M.heardSteps, M.audioRecord, M.audioInput, M.locate] = was; A.playing = playing; M.audioRec.state = 0; M.mic.leave(); }
  };
  T['MIDI: a pad that taps the tempo, and a keyboard to practise on'] = async () => {
    const was = M.enableMidi, app = M.plugin, { zones } = window.S88State.U, midi = zones.midi; let plugged, heard; const to = [];
    try {
      assert.match(C.whyNot('midi.practise'), /host/); M.plugin = false; zones.midi = 0; M.enableMidi = async () => false; assert.strictEqual(await C.exec('midi.tapPad'), false); assert.strictEqual(A.capture.pad(), null, 'there is no keyboard to learn it from');
      M.enableMidi = async () => true; assert.strictEqual(await C.exec('midi.tapPad'), true); assert.notStrictEqual(A.capture.pad(), null); await C.exec('midi.tapPad'); assert.strictEqual(A.capture.pad(), null);
      const keys = []; Object.assign(A.practice, { heard: (...e) => { keys.push(e); } });
      assert.strictEqual(await C.exec('midi.practise'), false, 'none here');
      await host({ midiInputs: async f => { plugged = f; return [{ id: '1', name: 'Stage DAW' }, { id: '2', name: 'Stage MIDI' }]; }, midiHear: (id, f) => { to.push(id); heard = f; } }, async () => {
        assert.strictEqual(await C.exec('midi.practise'), true); assert.strictEqual(A.practice.input, '2', 'not the port of its transport'); heard(144, 60, 90, 5); assert.deepStrictEqual(keys, [[144, 60, 90, 5]]);
        assert.strictEqual(await C.exec('midi.practise', { input: 'stage daw' }), true); assert.strictEqual(A.practice.input, '1'); assert.strictEqual(await C.exec('midi.practise', { input: 'Organ' }), false);
        await C.exec('midi.practise'); plugged([{ id: '7', name: 'Other' }]); assert.strictEqual(A.practice.input, '7', 'another takes its place'); C.exec('midi.practise', { on: false }); assert.strictEqual(to.at(-1), null);
      });
    } finally { M.enableMidi = was; M.plugin = app; zones.midi = midi; Object.assign(A.practice, { heard() {}, input: '', inputs: [] }); }
  };
  T['words: of a section and a track, with its pattern put in hand'] = () => {
    const t = poly(), W = A.W, was = W.openLyric, asked = []; W.openLyric = (c, k) => { asked.push([c.t, c.pat === M.song.tracks[t].patterns[window.S88Edits.sceneOf(M.song, k).pats[t]], k]); };
    try {
      const k = M.song.sections.findIndex((_, i) => M.song.tracks[t].patterns[window.S88Edits.sceneOf(M.song, i)?.pats[t] ?? -1]?.notes.length); assert(k >= 0);
      const p = window.S88Edits.sceneOf(M.song, k).pats[t]; C.exec('track.select', { t: t ? 0 : 1 }); const steps = Doc.canUndo();
      assert(C.exec('words.open', { k, t }) !== false); assert.deepStrictEqual(asked, [[t, true, k]]); assert.strictEqual(M.song.tracks[t].cur, p); assert.strictEqual(Doc.canUndo(), steps); assert.match(C.whyNot('words.open', { k: 999, t }), /no such section|no number \d+ of the/);
    } finally { W.openLyric = was; }
  };
  // ---- what plays
  T['play: a scene goes round though the song has it, and a section is heard alone'] = () => {
    const went = [], was = A.transport; A.transport = ev => { went.push(ev); };
    try { C.exec('scene.launch', { i: 0, loop: true }); C.exec('scene.launch', { i: 0 }); C.exec('section.launch', { k: 0, only: true }); C.exec('section.launch', { k: 0 }); } finally { A.transport = was; }
    assert.deepStrictEqual(went.map(e => [e.type, e.k, !!e.audition]), [['LAUNCH_SCENE', -1, false], ['LAUNCH_SCENE', undefined, false], ['SECTION', 0, true], ['SECTION', 0, false]]);
  };
  T['play: one effect, or a band of it, is listened to'] = async () => {
    const t = poly(), was = M.call; C.exec('insert.add', { t, type: 'FILTERLAB' }); const slot = M.song.tracks[t].inserts.findIndex(x => x.type === 'FILTERLAB'); assert(slot >= 0);
    const asked = []; M.call = async (...a) => { if (a[0] !== 'insertListen') return was(...a); asked.push(a.slice(1)); return true; };
    try {
      assert.match(C.whyNot('insert.listen', { t, slot: 14 }), /No insert/); assert.match(C.whyNot('insert.listen', { g: 99, slot: 0 }), /Choose a track/);
      assert.strictEqual(await C.exec('insert.listen', { t, slot }), true); await C.exec('insert.listen', { t, slot, band: 1 }); await C.exec('insert.listen', { t, slot, on: false }); assert.deepStrictEqual(asked, [[t, slot, 0, 1], [t, slot, 0, 3], [t, slot, 0, 0]]);
      M.call = async () => false; assert.strictEqual(await C.exec('insert.listen', { t, slot }), false, 'an engine that cannot');
    } finally { M.call = was; }
  };
  T['play: the decks give way when the song starts'] = async () => {
    const D = A.dj, playing = A.playing; let on = false; const tell = () => { for (const f of [...M.statusTo]) f(M.status); };
    for (const k of [0, 1]) D.load(k, 'HOUSE'); assert(await pass(() => D.ready())); A.playing = () => on;
    try {
      C.exec('dj.play', { deck: 0 }); C.exec('dj.play', { deck: 1 }); tell(); assert(D.deck(0).playing && D.deck(1).playing); on = true; tell(); assert(!D.deck(0).playing && !D.deck(1).playing);
      C.exec('dj.play', { deck: 0 }); tell(); assert(D.deck(0).playing, 'started over a song that plays, it goes on');
    } finally { A.playing = playing; D.release(); }
  };
  return T;
};
