// The theory shelf (ui/spl/theory, os/music/world.js, os/app/theory.js): each thing in it is laid in a song and the
// song is still a song; the cycle is the bar, the kit is the rhythm's, the scale's cents are under the keys.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({}), M = H.M, A = window.S88App, C = window.S88C, W = window.S88World, S = window.S88Schema;
  const blank = () => A.setSong(JSON.stringify(A.INIT.song()));
  T['theory: the pair beats on the shelf and in the song, and the quartet keeps its seventh'] = async () => {
    blank(); await A.worldReady();
    const id = 'harmony/bali/a-pair-that-beats', x = W.get(id);
    assert(x);
    const fine = (/** @type {any} */ s, /** @type {string} */ name) =>
      s.tracks.find((/** @type {any} */ t) => t.name === name).patch.ops[0].fine;
    const heard = await A.worldSong(x);
    assert.strictEqual(fine(heard, 'PENGISEP') - fine(heard, 'PENGUMBANG'), 23);
    await C.exec('theory.use', { id });
    assert.strictEqual(fine(M.song, 'PENGISEP'), 23);
    try {
      await C.exec('studio.open', { name: 'voices-close' });
      await C.exec('lesson.step', { k: 3 });
      const chord = A.roomStep().set.use;
      assert.deepStrictEqual(W.score(chord).parts.map(p => p.tune), [2, -14, -31, 0]);
      assert(!A.roomMet(), 'the baritone is left for you');
      await C.exec('voices.tune', { voice: 'BARITONE', value: -31 });
      assert(A.roomMet());
      const made = A.voicesRoom.made();
      await C.exec('lesson.step', { k: 0 });
      C.exec('studio.leave'); blank();
      await C.exec('theory.use', made);
      assert.strictEqual(fine(M.song, 'BARITONE'), -31);
      const kept = W.inSong(M.song, made.id);
      assert(kept);
      assert.strictEqual(W.score(kept).parts[2].tune, -31);
    } finally { if (A.room()) C.exec('studio.leave'); }
  };
  T['theory: a list of drums to hear and a count of right answers'] = async () => {
    const id = await A.roomRun([
      'use "room"', 'use "beat"', 'let room = {title: "Rows", surface: "rhythm", lesson: [',
      'begins(leaving("One", "Leave GE.", ["GE"], "One drum."), "rhythm/north-india/tintal"),',
      'tapping("Two", "Tap.", "beats", 2, "Done.")]}'
    ].join('\n'));
    try {
      assert(!A.roomMet());
      assert.strictEqual(A.roomScore()?.need, A.rhythmRoom.now().rows.length);
      await C.exec('beat.row', { row: 'GE', alone: true });
      assert(A.roomMet() && A.roomScore()?.ok);
      A.roomStep().check = { heard: 3 };
      assert(!A.roomMet());
      assert.strictEqual(A.roomScore()?.text, '0 OF 3 RIGHT');
    } finally { C.exec('studio.leave'); A.roomDropMine(id); }
  };
  T['theory: a private record travels in the song and follows undo, even under the same id'] = async () => {
    blank(); await A.worldReady();
    const id = 'scale/mine/glass', thing = { name: 'Glass', steps: [0, 200, 390, 700] };
    await C.exec('theory.use', { id, thing });
    const saved = JSON.stringify(M.song);
    assert.strictEqual(W.get(id), null);
    await C.exec('theory.use', { id, thing: { ...thing, name: 'Water' } });
    assert.strictEqual(W.now(M.song).scale?.name, 'Water');
    A.undo();
    assert.strictEqual(W.now(M.song).scale?.name, 'Glass');
    const png = await H.L.songPNG();
    blank(); assert(A.setSong(await H.L.songFromPNG(png)));
    assert.strictEqual(W.now(M.song).scale?.name, 'Glass');
    const pack = require('../../ui/song-pack.js');
    const link = await pack.encodeSongUrl(M.song);
    blank(); assert(A.setSong(await pack.decodeSongHash(link.hash)));
    assert.deepStrictEqual(W.now(M.song).scale?.steps, thing.steps);
    for (const change of [{ steps: [0, 300, 100] }, { use: 'x'.repeat(17000) }, { id: 'scale/other' }]) {
      const bad = JSON.parse(saved);
      Object.assign(bad.theory.own[0], change);
      assert(S.validate(bad).some(e => e.includes('theory.own')));
    }
    const bad = JSON.parse(saved), doc = window.S88Doc, before = M.song;
    bad.theory.own[0].steps = [];
    const errors = doc.errors.length, logged = H.errors.length;
    try {
      assert.strictEqual(doc.load(bad), false);
      assert.strictEqual(M.song, before);
    } finally { doc.errors.length = errors; H.errors.length = logged; }
    await C.exec('theory.use', { id: 'scale/arab/rast' });
    assert(!M.song.theory.own);
    A.undo();
    assert.strictEqual(W.now(M.song).scale?.name, 'Glass');
    C.exec('theory.clear'); assert(!M.song.theory);
  };
  T['theory: the map starts, resumes and moves on past empty subjects'] = async () => {
    const map = [{ lessons: [] }, { lessons: [{ id: 'studio:first' }, { id: 'studio:second' }] }];
    assert.deepStrictEqual(W.follow(map, {}), { action: 'start', id: 'studio:first' });
    const first = { at: 10, finished: 1 };
    assert.deepStrictEqual(W.follow(map, { first }), { action: 'next', id: 'studio:second' });
    const second = { at: 11, step: 2 };
    assert.deepStrictEqual(W.follow(map, { first, second }), { action: 'resume', id: 'studio:second' });
    assert.strictEqual(W.follow(map, { first, second: first }), null);
  };
  T['theory: every thing on the shelf goes into a song, and the song is right'] = async () => {
    const all = await A.worldReady(); assert(all.length > 100, 'the shelf is read');
    for (const x of all) {
      blank(); await C.exec('theory.use', { id: x.id }); const s = M.song, now = W.now(s), kind = W.sort(x);
      if (kind !== 'example') assert.strictEqual(now[kind] && now[kind].id, x.id, x.id + ' is what the song keeps to');
      const bad = S.validate ? S.validate(JSON.parse(JSON.stringify(s))) : []; assert(!bad || !bad.length || bad === true, x.id + ': ' + JSON.stringify(bad).slice(0, 200));
      if (kind === 'rhythm') { const t = W.trackOf(s), tr = s.tracks[t], p = tr.patterns[tr.cur || 0];
        assert.strictEqual(p.len, W.steps(x), x.id + ' as long as its cycle'); assert(p.notes.length > 1 && p.notes.every((/** @type {any} */ n) => n.s < p.len && n.n < tr.kit.length), x.id + ' in its pattern');
        assert.strictEqual(s.sections[0].bars * 16 % (p.len * (x.triple ? 4 / 3 : 1)), 0, x.id + ' comes round whole'); assert.strictEqual(s.meter.groups.reduce((/** @type {number} */ a, /** @type {number} */ b) => a + b, 0), x.pulses); }
      else if (kind === 'example') { const q = W.score(x); for (const part of q.parts) assert(s.tracks.some((/** @type {any} */ t) => t.name === part.name && t.patterns[t.cur || 0].len === q.len && t.patterns[t.cur || 0].notes.length === part.notes.length), x.id + ' has ' + part.name); assert.strictEqual(s.bpm, x.bpm); assert.strictEqual(s.sections[0].bars * 16, q.len); }
      else if (W.fits(x)) { const key = W.keys(x), sc = s.tuning ? s.tuning.scale : Array.from({ length: 12 }, (_, i) => (i + 1) * 100); x.steps.forEach((/** @type {number} */ c, /** @type {number} */ i) => { if (i) assert(Math.abs(sc[key[i] - 1] - c) < 0.01, x.id + ' note ' + (i + 1)); }); }
    }
  };
  T['theory: another rhythm takes the last one\'s place, and undo brings it back'] = async () => {
    blank(); await C.exec('theory.use', { id: 'rhythm/north-india/tintal' }); const n = M.song.tracks.length; await C.exec('theory.use', { id: 'rhythm/turkey/aksak' });
    assert.strictEqual(M.song.tracks.length, n); assert.strictEqual(W.now(M.song).rhythm?.name, 'Aksak'); A.undo(); assert.strictEqual(W.now(M.song).rhythm?.name, 'Tintal'); assert.strictEqual(M.song.bpm, 150);
  };
  T['theory: notes go into a scale the way they are going'] = async () => {
    blank(); await C.exec('theory.use', { id: 'scale/north-india/bhimpalasi' }); A.selectTrack(2);
    await C.exec('note.add', { notes: [{ s: 0, n: 60, l: 2, v: 90 }, { s: 2, n: 62, l: 2, v: 90 }, { s: 4, n: 67, l: 2, v: 90 }, { s: 6, n: 62, l: 2, v: 90 }, { s: 8, n: 60, l: 2, v: 90 }] });
    await C.exec('theory.fit', { t: 2 }); const p = M.song.tracks[2].patterns[0].notes.slice().sort((/** @type {any} */ a, /** @type {any} */ b) => a.s - b.s).map((/** @type {any} */ x) => x.n);
    assert.deepStrictEqual(p, [60, 63, 67, 62, 60], 'Re is left out going up and kept coming down');
  };
  T['theory: why names what is there, and only that'] = async () => {
    blank(); assert.deepStrictEqual((await C.exec('theory.why')).found, []);
    A.selectTrack(0); for (const s of [0, 3, 6, 10, 12]) C.exec('drum.hit', { pad: 0, s }); const r = (await C.exec('theory.why')).found;
    assert(r.some((/** @type {any} */ f) => f.id === 'line' && f.thing === 'rhythm/caribbean/son-clave-3-2'), JSON.stringify(r));
    blank(); await C.exec('theory.use', { id: 'rhythm/everywhere/three-against-two' }); assert((await C.exec('theory.why')).found.some((/** @type {any} */ f) => f.id === 'cycle'));
  };
  T['theory: letting go leaves the notes'] = async () => {
    blank(); await C.exec('theory.use', { id: 'rhythm/spain/solea' }); await C.exec('theory.use', { id: 'scale/arab/rast' }); const n = M.song.tracks[W.trackOf(M.song)].patterns[0].notes.length;
    C.exec('theory.clear', {}); assert(!M.song.meter && !M.song.tuning && !M.song.theory); assert(M.song.tracks.some((/** @type {any} */ t) => t.patterns[0].notes.length === n));
  };
  // every step of every rhythm lesson, done as a learner does it: the taps at the places asked for, the hits put in, the choice made
  T['theory: each rhythm lesson can be done from its first step to its last, and taken up again where it was left'] = async () => {
    const A = window.S88App, C = window.S88C, U = window.S88State.U, W = window.S88World, start = JSON.stringify(H.M.song), names = (A.splRooms || []).filter(n => /^rhythm-/.test(n));
    assert(names.length >= 12, 'twelve lessons or more: ' + names.length); const heard = window.S88App.playing;
    try {
      for (const name of names) {
        await C.exec('studio.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const spec = A.room(); assert(spec.lesson.length >= 6 && spec.lesson[spec.lesson.length - 1].keep, name + ' ends in something to keep');
        for (let k = 0; k < spec.lesson.length; ++k) {
          const s = spec.lesson[k], where = name + ' step ' + (k + 1) + ' (' + s.goal + ')'; assert.strictEqual(U.room.step, k, where); assert(!A.roomMet(), where + ' is not done as it opens'); assert(s.recap && s.ask, where + ' asks, and says what was learned');
          for (const c of s.check.all || [s.check]) {
            if (c.tapped) { const g = A.rhythmRoom.targets(c.tapped.on); assert(g.at.length, where + ' has something to tap'); for (let i = 0; i < c.tapped.n; ++i) await C.exec('beat.tap', { pad: c.tapped.pad || 0, at: g.at[i % g.at.length] + Math.floor(i / g.at.length) * g.len }); }
            if (Array.isArray(c.heard)) {
              const n = A.rhythmRoom.now();
              for (const row of n.rows) if (n.heard.includes(row) !== c.heard.includes(row)) {
                await C.exec('beat.row', { row });
              }
            }
            if (c.put) for (const p of c.put.at) await C.exec('beat.put', { row: c.put.row, pulse: p - 1, on: true });
            if (c.cycle) { assert(s.pick.includes(c.cycle), where + ' offers it'); for (const id of s.pick) assert(W.get(id), id); await C.exec('beat.use', { id: c.cycle }); }
            if (c.turned) for (let i = 0; i < c.turned; ++i) await C.exec('beat.turn', { by: 1 });
            if (c.late) await C.exec('beat.late', { row: c.late.row, value: Math.round((c.late.lo + c.late.hi) / 2) });
            if (c.swing) await C.exec('song.swing', { value: c.swing[1] + (c.swing[0] === 'above' ? 2 : -2) }); if (c.bpm) await C.exec('song.bpm', { value: c.bpm[1] + (c.bpm[0] === 'above' ? 6 : -4) });
            if (c.made) { const n = A.rhythmRoom.now(), r = n.thing; let left = c.made; for (let p = 0; p < r.pulses && left; ++p) { await C.exec('beat.put', { row: s.edit[0], pulse: p }); --left; } }
            if (c.kept) await C.exec('beat.keep');
          }
          assert(A.roomMet(), where + ' is done by doing it: ' + JSON.stringify(A.roomScore())); A.roomTick();
          if (U.room.won) await C.exec('lesson.next');
        }
        assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = A.rhythmRoom.made(); assert(made.notes.length && W.get(made.id), name + ' leaves a rhythm'); C.exec('studio.leave');
        // (and in the song it came from: as it was made)
        await C.exec('theory.use', { ...made }); const t = W.trackOf(H.M.song); assert.strictEqual(H.M.song.tracks[t].patterns[H.M.song.tracks[t].cur || 0].notes.length, made.notes.length, name + ' in the song');
      }
      // left at the fourth step, it opens there, with what came before it done
      await C.exec('studio.open', { name: 'rhythm-clave' }); assert(U.room.done.every(Boolean), 'what was done is remembered'); await C.exec('lesson.step', { k: 3 }); C.exec('studio.leave'); await C.exec('studio.open', { name: 'rhythm-clave' }); assert.strictEqual(U.room.step, 3);
      assert.deepStrictEqual(A.rhythmRoom.now().hits.filter(n => n.n === 0).map(n => n.s), [0, 3, 6, 10, 12], 'the clave stands as the steps before it leave it');
      // taps too early or too late are not in time, and say by how much
      await C.exec('lesson.step', { k: 0 }); await C.exec('beat.tap', { at: 0 }); await C.exec('beat.tap', { at: 5.4 }); const l = A.rhythmRoom.taps(); assert(l[0].ok && !l[1].ok && l[1].ms > 100, JSON.stringify(l));
    } finally { if (U.room.id) C.exec('studio.leave'); window.S88App.playing = heard; A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
  T['theory: a clave stands behind the drums as a guide, and is let go with no name'] = async () => {
    const start = JSON.stringify(H.M.song), C = window.S88C; try {
      await C.exec('theory.guide', { id: 'rhythm/caribbean/son-clave-3-2' }); assert.strictEqual(H.M.song.theory.guide, 'rhythm/caribbean/son-clave-3-2'); assert(!H.M.song.meter || !H.M.song.meter.cycleName, 'the metre is left alone');
      await C.exec('theory.use', { id: 'rhythm/north-india/tintal' }); assert.strictEqual(H.M.song.theory.guide, 'rhythm/caribbean/son-clave-3-2', 'kept beside a rhythm'); await C.exec('theory.guide', {}); assert.strictEqual(H.M.song.theory.guide, '');
    } finally { window.S88App.setSong(start); } };
  const filled = () => M.song.tracks.filter(
    (/** @type {Track} */ t) => t.patterns[0].notes.length
  );
  T['theory: a phrase leaves an occupied namesake alone'] = async () => {
    blank();
    H.write(s => { s.tracks[1].name = 'AMADINDA'; s.tracks[1].patterns[0].notes = [M.note({ s: 0, n: 45, l: 2, v: 88 })]; });
    const tr = M.song.tracks[1];
    const before = JSON.parse(JSON.stringify(tr));
    await C.exec('theory.use', { id: 'tuning/uganda/amadinda', play: true });
    assert.deepStrictEqual(M.song.tracks[1], before);
    assert.strictEqual(filled().length, 2);
  };
  const rast = {
    name: 'Third', kind: 'melody', bpm: 96, keyed: 1, scale: 'scale/arab/rast',
    parts: [{ name: 'THIRD', sound: 'Oud, model', text: 'e4@4' }], marks: []
  };
  T['theory: a third keeps its pitch over another tuning'] = async () => {
    for (const id of ['', 'tuning/europe/just-seven', rast.scale]) {
      blank();
      if (id) await C.exec('theory.use', { id });
      H.write(s => { s.tracks[1].patterns[0].notes = [M.note({ s: 0, n: 60, l: 1 })]; });
      await C.exec('theory.use', { thing: rast });
      const note = filled()[1].patterns[0].notes[0];
      const pitch = window.S88Sung.keyPitch(M.song.tuning, M.song.key, note.n);
      assert.strictEqual(pitch + (note.x?.b?.[1] || 0), 63.5, id || 'equal');
    }
  };
  T['theory: a scale and explicit tuning both survive insertion'] = async () => {
    blank();
    const tuning = 'tuning/europe/just-seven';
    await C.exec('theory.use', { thing: { ...rast, tuning } });
    assert.strictEqual(A.worldNow().scale?.id, rast.scale);
    assert.strictEqual(A.worldNow().tuning?.id, tuning);
    assert.deepStrictEqual(M.song.tuning, W.tuning(W.get(tuning)));
  };
  T['theory: sung examples fill melodic tracks in mode 0'] = async () => {
    blank();
    await C.exec('theory.use', { id: 'words/tuva/sygyt' });
    assert(filled().some((/** @type {Track} */ t) => t.name === 'DRONE'));
    for (const t of filled()) assert.strictEqual(t.mode, 0, t.name);
  };
  T['theory: each phrase uses one notation'] = async () => {
    const x = { name: 'Mine', id: 'tuning/mine/check', kind: 'tuning', steps: [0, 200] };
    const q = { d: 2, l: 3 };
    assert(W.valid({ ...x, phrases: [[1], [q]] }));
    for (const p of [[1, q], [q, 1]]) assert(!W.valid({ ...x, phrases: [p] }));
  };
  T['theory: a chosen tuning stays under a scale of the shelf that has all its notes on the keys'] = async () => {
    await A.worldReady(); const name = () => M.song.tuning?.name || '';
    for (const text of ['1/4 comma meantone', '19 equal']) {
      blank(); await C.run('tuning.write', { text }); const was = name(); assert(was);
      await C.run('theory.use', { id: 'scale/arab/ajam' }); assert.strictEqual(name(), was); assert.strictEqual(M.song.theory.scale, 'scale/arab/ajam');
      await C.run('scale.write', { text: 'D dorian' }); assert.strictEqual(name(), was);
      await C.run('theory.clear', { what: 'scale' }); assert.strictEqual(name(), was);
    }
    // (one between the keys brings its own, which goes with it)
    blank(); await C.run('tuning.write', { text: 'just' }); await C.run('theory.use', { id: 'scale/arab/bayati' }); assert.strictEqual(name(), 'Bayati');
    await C.run('scale.write', { text: 'D dorian' }); assert.strictEqual(name(), '');
  };
  T['theory: tuning phrases keep note lengths, filled tracks use mode 0, and a learner tuning saves and can be used again'] = async () => {
    const start = JSON.stringify(M.song), Room = A.pitchRoom, wasPatience = Room.patience;
    Room.patience = 0;
    try {
      await A.worldReady();
      // Shelf tuning with play=true sets mode 0 even when filling Track 1 (BASS, mode 1)
      blank();
      assert.strictEqual(M.song.tracks[1].mode, 1, 'BASS starts mono');
      await C.exec('theory.use', { id: 'tuning/europe/just-seven', play: true });
      const jt = M.song.tracks.find((/** @type {any} */ t) => t.name === 'JUST MAJOR');
      assert(jt && jt.mode === 0, 'tuning track gets mode 0');
      // Example with chords also sets mode 0 on filled tracks
      blank();
      await C.exec('theory.use', { id: 'harmony/united-states/twelve-bar-blues' });
      const bt = M.song.tracks.filter((/** @type {any} */ t) => t.patterns[0].notes.length > 0);
      assert(bt.length > 0 && bt.every((/** @type {any} */ t) => t.mode === 0), 'example tracks get mode 0');
      // Learner tuning with mixed note lengths keeps exact rhythm, saves, reloads, and can be used again by id
      const custom = {
        id: 'tuning/mine/rhythm-check',
        thing: {
          name: 'Rhythm check', kind: 'tuning', place: 'Your own', region: 'New', who: 'You',
          steps: [0, 204, 386, 498, 702, 884, 1088], period: 1200, names: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
          phrases: [[{ d: 1, l: 2 }, { d: 3, l: 6 }, { d: [1, 3, 5], l: 8 }]],
          use: '', sure: 'own', source: ['Your own']
        },
        play: true
      };
      blank();
      await C.exec('theory.use', custom);
      const tr = M.song.tracks.find((/** @type {any} */ t) => t.name === 'RHYTHM CHECK');
      assert(tr && tr.mode === 0, 'learner tuning track gets mode 0');
      assert.deepStrictEqual(tr.patterns[0].notes.map((/** @type {any} */ n) => [n.s, n.l]), [[0, 2], [2, 6], [8, 8], [8, 8], [8, 8]], 'each note keeps its length');
      // Save, reload, clear notes, and reuse by id alone
      const saved = JSON.stringify(M.song);
      blank(); A.setSong(saved);
      assert.strictEqual(W.inSong(M.song, custom.id)?.name, 'Rhythm check');
      H.write(s => s.tracks.forEach((/** @type {any} */ t) => { t.patterns[0].notes = []; }));
      await C.exec('theory.use', { id: custom.id, play: true });
      const tr2 = M.song.tracks.find((/** @type {any} */ t) => t.name === 'RHYTHM CHECK');
      assert(tr2 && tr2.mode === 0 && tr2.patterns[0].notes.length === 5, 'saved learner tuning can be used again');
      // Pitch lesson with closed fifths (duplicate 0 in raw stack) produces a valid tuning that saves and reuses
      await C.exec('studio.open', { name: 'pitch-comma' });
      await C.exec('lesson.step', { k: 6 });
      const made = Room.made();
      await C.exec('lesson.step', { k: 0 });
      C.exec('studio.leave');
      assert(W.valid(Object.assign({ id: made.id }, made.thing)), 'pitch-comma step 7 made() is valid');
      blank();
      await C.exec('theory.use', made);
      assert.strictEqual(W.now(M.song).tuning?.id, made.id, 'pitch-comma tuning saved in song');
      const saved2 = JSON.stringify(M.song);
      blank(); A.setSong(saved2);
      await C.exec('theory.use', { id: made.id, play: true });
      assert.strictEqual(W.now(M.song).tuning?.id, made.id, 'pitch-comma tuning reused after reload');
    } finally {
      Room.patience = wasPatience;
      if (window.S88State.U.room.id) C.exec('studio.leave');
      A.setSong(start);
      if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms');
    }
  };
  T['theory: worldSound chooses existing presets for Bali, Korea, West Africa, Uganda and Mozambique, and Central and North Asia holds Tuva'] = async () => {
    await Promise.all([A.worldReady(), window.S88L.presetsReady('patches')]);
    const want = [
      ['scale/bali/gender-wayang', 'Gamelan, FM'],
      ['scale/korea/pyeongjo', 'Koto, model'],
      ['scale/west-africa/gyil', 'Marimba, model'],
      ['scale/west-africa/kora-sauta', 'Harp, model'],
      ['tuning/uganda/amadinda', 'Xylophone, model'],
      ['tuning/mozambique/timbila', 'Marimba, model'],
    ];
    for (const [id, sound] of want) {
      const x = W.get(id);
      assert(x, id + ' on shelf');
      assert.strictEqual(A.worldSound(x), sound, id + ' sound');
      const preset = window.S88L.presetNamed('patches', sound);
      assert(preset, sound + ' exists in presets');
      blank();
      await C.exec('theory.use', { id, play: true });
      const expected = window.S88L.patchFrom(preset);
      assert.deepStrictEqual(filled()[0].patch, expected, id);
      const preview = await A.worldSong(x);
      assert.deepStrictEqual(preview.tracks[1].patch, expected, id);
    }
    assert.strictEqual(W.get('words/tuva/sygyt')?.region, 'Central and North Asia');
    // worldExampleOps keeps notes, bends, scale, tuning and words in one function (no wrappers)
    const ex = {
      id: 'melody/mine/combined', name: 'Combined', kind: 'melody', bpm: 96, keyed: 1,
      scale: 'scale/arab/rast', bends: { VOICE: [[12, [0, 0.5, 4, 0]]] },
      parts: [{ name: 'VOICE', sound: 'Contralto, sung', text: 'c4@4 d4@4', words: "'sun- shine", lang: 'EN' }],
      marks: []
    };
    blank();
    await C.exec('theory.use', { id: ex.id, thing: ex });
    const tr = M.song.tracks.find((/** @type {any} */ t) => t.name === 'VOICE');
    assert(tr, 'combined example track');
    assert.strictEqual(tr.patterns[0].notes[0].w, 'sun-');
    assert.strictEqual(tr.patterns[0].notes[0].o, 12);
    assert.deepStrictEqual(tr.patterns[0].notes[0].x?.b, [0, 0.5, 4, 0]);
    assert.strictEqual(W.now(M.song).scale?.id, 'scale/arab/rast', 'scale and tuning kept alongside words and bends');
  };
  T['theory: Shur, Homayun and Chahargah are one thing in the shelf, in the machine and in the tunings'] = async () => {
    const D = window.S88D, L = window.S88Scales;
    for (const name of ['SHUR', 'HOMAYUN', 'CHAHARGAH']) {
      const x = W.get('scale/iran/' + name.toLowerCase()), built = D.TUNINGS.find((/** @type {any} */ t) => t.name === name).t;
      assert.deepStrictEqual(W.keys(x), M.SCALES[name], name + ': the same keys');
      for (const t of [W.tuning(x), L.tuning(name)]) {
        assert.deepStrictEqual({ ...t, name }, built, name + ': the same notes');
        assert.strictEqual(D.TUNINGS[D.tuningIndex(t)].name, name, name + ': found among the tunings');
      }
      blank();
      await C.exec('theory.use', { id: x.id });
      assert.strictEqual(M.song.scale, name);
      const picker = A.tuningOpts(M.song.tuning).map((/** @type {any} */ o) => o.label.toUpperCase());
      assert.strictEqual(picker.filter((/** @type {string} */ l) => l === name).length, 1, name + ' is offered once');
    }
    // another measured gamelan has the name, not the notes
    const slendro = W.tuning(W.get('tuning/java/slendro'));
    assert.strictEqual(D.TUNINGS[D.tuningIndex(slendro)].name, 'SLENDRO, JAVA', 'the shelf\'s Slendro is its own');
    assert.strictEqual(L.on('=hamsadhvani'), 'scale/south-india/hamsadhwani');
  };
  return T;
};
