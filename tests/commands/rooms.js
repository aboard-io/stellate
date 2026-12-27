// STUDIOS as rooms (os/app/rooms.js) and MODULAR (os/app/modular.js): the tiles, a room's
// lesson loop (goal, show and put back, do with every touch counted, recap), leaving puts the song back; a rack chosen
// as an operator plays LIVE, and a module from the libraries' ADD MODULE menu joins the rack.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, U = window.S88State.U;
  T['rooms: CABINET opens the big cabinet half patched, and each step done by its commands moves the lesson on to the end'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('room.open', { name: 'cabinet' }); H.frames(1);
      assert.strictEqual(U.room.id, 'cabinet'); const spec = A.room(), R = () => A.rackOf(A.roomRack(), 'VOICE');
      assert(R().modules.some(m => m.name === '960 SEQUENCER') && R().modules.some(m => m.name === '914 FILTER BANK'), 'the 55, sequencer and filter bank and all');
      const say = () => A.rackSay(A.roomRack(), 'VOICE');
      assert(!say().includes('CP3 MIXER OUT INTO') && say().includes('951 KEYBOARD GATE INTO MULTIPLE 1 IN') && say().includes('902 VCA 1 OUT INTO 905 REVERB IN'), 'the lesson\'s cables out, the key on the multiple, the amplifier to the reverb');
      assert.strictEqual(U.room.step, 0); assert(!A.roomMet(), 'the first step not done as it opens');
      const jack = (/** @type {string} */ name, /** @type {string} */ dir) => { for (const m of R().modules) if (name.startsWith(m.name + ' ')) { const j = m.jacks.find(x => x.dir === dir && x.name === name.slice(m.name.length + 1)); if (j) return j; } throw Error('no jack ' + name); };
      // each step's own demonstration, done by hand through the commands a cable or a knob runs
      for (let k = 0; k < spec.lesson.length - 1; ++k) {
        assert.strictEqual(U.room.step, k, 'on step ' + (k + 1) + ': ' + spec.lesson[k].goal);
        for (const x of spec.lesson[k].show) {
          if (x.do === 'patch') { const a = jack(x.from, 'out'), b = jack(x.to, 'in'); C.exec('design.wire', { from: a.node, out: a.port, to: b.node, in: b.port }); }
          if (x.do === 'unpatch') { const b = jack(x.to, 'in'); C.exec('design.unwire', { to: b.node, in: b.port }); }
          if (x.do === 'knob') { const q = A.roomKnob(x.module, x.knob); C.exec('design.param', { id: q.node, name: q.param, value: x.value }); }
        }
        assert(A.roomMet(), 'step ' + (k + 1) + ' met by what it shows: ' + spec.lesson[k].goal);
        A.roomTick(); assert(U.room.done[k], 'step ' + (k + 1) + ' done'); assert(U.room.praise, 'GOOD and its recap'); if (U.room.won) await C.exec('room.next');
      }
      const last = spec.lesson.length - 1;
      assert.strictEqual(U.room.step, last, 'on to the last step'); assert(spec.lesson[last].check.listened > 0 && !A.roomMet(), 'the last step listens, and waits');
      for (const c of ['921B OSC 3 SAWTOOTH INTO CP3 MIXER IN 3', '904C COUPLER UPPER INTO 904A LOW PASS CV 3', '960 SEQUENCER CLOCK INTO MULTIPLE 1 IN', '911A DELAY OUT 1 INTO 911 ENVELOPE 2 TRIGGER', '914 FILTER BANK OUT INTO 905 REVERB IN']) assert(say().includes(c), 'patched at the end: ' + c);
      const d = M.song.micro[U.room.prog]; assert(!d.error && d.wave && d.wave.code.length <= window.S88Micro.MAXLIVE, 'the whole patch compiles and runs LIVE');
    } finally { if (U.room.id) C.exec('room.leave'); A.roomDropTakes('cabinet'); A.setSong(JSON.stringify(start)); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
  T['rooms: WEST 200 opens the cream cabinet half patched, and each step done by its commands moves the lesson on to the end'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('room.open', { name: 'west-200' }); H.frames(1);
      assert.strictEqual(U.room.id, 'west-200'); const spec = A.room(), R = () => A.rackOf(A.roomRack(), 'VOICE');
      assert(['259 COMPLEX 2', '246 SEQUENCER', '296 SPECTRAL', '292 GATES 2'].every(n => R().modules.some(m => m.name === n)), 'the whole cabinet, both complex oscillators and the spectral processor');
      const say = () => A.rackSay(A.roomRack(), 'VOICE');
      assert(!say().includes('INTO 292 GATES 1 IN 1') && !say().includes('INTO 245 SEQUENCER PULSE IN') && say().includes('285 SHIFTER UP INTO 207 MIXER IN 1'), 'the lesson\'s cables out, the gate to the mixer kept');
      assert.strictEqual(U.room.step, 0); assert(!A.roomMet(), 'the first step not done as it opens');
      const jack = (/** @type {string} */ name, /** @type {string} */ dir) => { for (const m of R().modules) if (name.startsWith(m.name + ' ')) { const j = m.jacks.find(x => x.dir === dir && x.name === name.slice(m.name.length + 1)); if (j) return j; } throw Error('no jack ' + name); };
      // each step's own demonstration, done by hand through the commands a cable or a knob runs
      for (let k = 0; k < spec.lesson.length - 1; ++k) {
        assert.strictEqual(U.room.step, k, 'on step ' + (k + 1) + ': ' + spec.lesson[k].goal);
        for (const x of spec.lesson[k].show) {
          if (x.do === 'patch') { const a = jack(x.from, 'out'), b = jack(x.to, 'in'); C.exec('design.wire', { from: a.node, out: a.port, to: b.node, in: b.port }); }
          if (x.do === 'unpatch') { const b = jack(x.to, 'in'); C.exec('design.unwire', { to: b.node, in: b.port }); }
          if (x.do === 'knob') { const q = A.roomKnob(x.module, x.knob); C.exec('design.param', { id: q.node, name: q.param, value: x.value }); }
        }
        assert(A.roomMet(), 'step ' + (k + 1) + ' met by what it shows: ' + spec.lesson[k].goal);
        A.roomTick(); assert(U.room.done[k], 'step ' + (k + 1) + ' done'); assert(U.room.praise, 'GOOD and its recap'); if (U.room.won) await C.exec('room.next');
      }
      const last = spec.lesson.length - 1;
      assert.strictEqual(U.room.step, last, 'on to the last step'); assert(spec.lesson[last].check.listened > 0 && !A.roomMet(), 'the last step listens, and waits');
      for (const c of ['259 COMPLEX 1 FINAL INTO 292 GATES 1 IN 1', '281 FUNCTIONS 1 PEAK 1 INTO 245 SEQUENCER PULSE IN', '245 SEQUENCER ROW A INTO 259 COMPLEX 1 PITCH', '266 UNCERTAINTY FLUCT 1 INTO 259 COMPLEX 1 FM CV', '257 PROCESSOR OUT 1 INTO 292 GATES 1 CV 2']) assert(say().includes(c), 'patched at the end: ' + c);
      assert(!say().includes('INTO 207 MIXER IN 2'), 'the first cable taken out again');
      const d = M.song.micro[U.room.prog]; assert(!d.error && d.wave && d.wave.code.length <= window.S88Micro.MAXLIVE, 'the whole patch compiles and runs LIVE');
    } finally { if (U.room.id) C.exec('room.leave'); A.roomDropTakes('west-200'); A.setSong(JSON.stringify(start)); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
  T['rooms: every rack room names only jacks and knobs its rack has, and turns knobs within their range'] = async () => {
    const start = V.clone(M.song);
    try {
      for (const id of A.splRooms) {
        await C.exec('room.open', { name: id }); const spec = A.room(); if (!spec || spec.surface !== 'rack') { C.exec('room.leave'); continue; }
        const R = A.rackOf(A.roomRack(), 'VOICE'), jacks = new Set(), knobs = new Map();
        for (const m of R.modules) { for (const j of m.jacks) jacks.add(m.name + ' ' + j.name); for (const k of m.knobs) knobs.set(m.name + ' ' + k.name, k); }
        const jack = (/** @type {string} */ x) => assert(jacks.has(x), id + ': no jack ' + x);
        const knob = (/** @type {string} */ mod, /** @type {string} */ k, /** @type {number} */ v) => { const q = knobs.get(mod + ' ' + k); assert(q, id + ': no knob ' + mod + ' ' + k); if (v != null) assert(v >= q.min && v <= q.max, id + ': ' + mod + ' ' + k + ' ' + v + ' outside ' + q.min + '..' + q.max); };
        const check = (/** @type {any} */ c) => { if (!c) return; (c.all || []).forEach(check); (c.cable || []).forEach(jack); if (c.free) jack(c.free); if (c.knob) knob(c.knob[0], c.knob[1], c.value); };
        for (const x of spec.start || []) if (x.to) jack(x.to);
        for (const b of spec.knobs || []) knob(b.module, b.knob);
        spec.lesson.forEach((s, i) => { check(s.check); assert(!A.roomMet() || i > 0, id + ': the first step is not done before it starts');
          for (const x of s.show || []) { if (x.from) jack(x.from); if (x.to) jack(x.to); if (x.knob) knob(String(x.module), x.knob, x.value); } });
        C.exec('room.leave');
      }
    } finally { if (U.room.id) C.exec('room.leave'); for (const id of ['acid-line', 'east-coast', 'west-coast', 'modular']) A.roomDropTakes(id); A.setSong(JSON.stringify(start)); }
  };
  T['rooms: a step that is done is heard before the next one, stays done after an undo, and waits for the hand and for STAY'] = () => inRoom('form', async () => {
    const real = Date.now; let at = real();
    const run = (/** @type {number} */ ms) => { for (let t = 0; t < ms; t += 100) { at += 100; A.roomTick(); } };
    Date.now = () => at; C.exec('transport.stop'); U.room.paused = 1; // (nothing plays: a short pause)
    try {
      U.room.hand = 1; C.exec('room.block', { name: 'INTRO' }); run(500); assert(!U.room.done[0], 'a hand that is still at it is not there yet');
      U.room.hand = 0; const cheer = U.room.cheer; run(100); assert(U.room.done[0] && U.room.won && U.room.step === 0 && U.room.praise, 'done, and still on its step'); assert.strictEqual(U.room.cheer, cheer + 1, 'it is marked');
      run(1000); assert(U.room.step === 0 && U.room.part > 0, 'being heard');
      C.exec('room.block.take', { i: 0 }); run(1000); assert(!A.roomMet() && U.room.done[0] && U.room.won && U.room.step === 0, 'taken back: it stays done, and does not jump'); assert.strictEqual(U.room.cheer, cheer + 1, 'and is not marked again');
      U.room.hand = 1; run(20000); assert.strictEqual(U.room.step, 0, 'a hand that holds something is waited for'); U.room.hand = 0;
      run(20000); assert.strictEqual(U.room.step, 1, 'and then it goes on by itself');
      for (const name of ['INTRO', 'VERSE', 'CHORUS']) C.exec('room.block', { name }); run(300); assert(U.room.won); C.exec('room.stay'); run(60000); assert(U.room.step === 1 && U.room.won, 'STAY stays'); C.exec('room.next'); assert.strictEqual(U.room.step, 2, 'and NEXT goes on');
    } finally { Date.now = real; }
  });
  T['rooms: a room lays its own tuning on the song; tune() shows another and puts it back, tuned() checks it; a tuning not known is refused'] = async () => {
    const start = V.clone(M.song), src = (t) => ['# @title My Rast', 'use "room"', 'let room = {', '  title: "MY RAST", surface: "rack", setup: "racks/acid-box", track: 1, tuning: "' + t + '", steps: true, knobs: [],',
      '  lesson: [step("Hear the equal third", [tune("EQUAL"), listen(600)], "Set TUNING on CHORDS to EQUAL and listen to the third.", tuned("EQUAL"), "Equal, the third is a semitone wider or narrower than the three quarters of a tone in Rast.")]', '}'].join('\n');
    try {
      await A.roomRun(src('RAST')); H.frames(1);
      assert.strictEqual(U.room.id, 'my-rast'); assert.strictEqual(M.song.tuning && M.song.tuning.name, 'RAST', 'the room in its tuning');
      const shown = C.exec('room.show'); for (let i = 0; i < 40 && U.room.phase === 'show'; ++i) { H.wait(250); await H.tick(1); } await shown;
      assert.strictEqual(M.song.tuning && M.song.tuning.name, 'RAST', 'shown in EQUAL, put back');
      C.exec('song.tuning', { value: 0 }); A.roomTick(); if (U.room.won) await C.exec('room.next'); assert(U.room.done[0] && U.room.finished, 'EQUAL: done, the room finished'); assert.strictEqual(M.song.tuning, null);
      C.exec('room.leave');
      await assert.rejects(() => A.roomRun(src('NOPE')), /No tuning called NOPE/, 'a tuning not known refused');
    } finally { if (U.room.id) C.exec('room.leave'); A.roomDropMine('my-rast'); A.roomDropTakes('my-rast'); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: OPEN IN EDITOR from ACID LINE keeps the line and opens it on NOTES; LEAVE puts back the song you had'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('room.open', { name: 'acid-line' }); const t = U.room.track, ns = A.roomPattern().notes.map(q => q.n);
      C.exec('room.edit'); H.frames(1);
      assert.strictEqual(U.page, 'notes', 'a line made: on to its notes'); assert.strictEqual(U.room.id, '', 'out of the studio');
      assert(M.song.tracks[t].patterns.some(p => p.notes.length === ns.length), 'the line kept in the song');
      await C.exec('room.open', { name: 'east-coast' }); C.exec('room.leave'); H.frames(1);
      assert.strictEqual(U.room.id, '', 'left'); assert(M.song.tracks[t].patterns.some(p => p.notes.length === ns.length), 'LEAVE puts back the song you had: the line still there');
    } finally { if (U.room.id) C.exec('room.leave'); for (const id of ['acid-line', 'east-coast', 'west-coast', 'modular']) A.roomDropTakes(id); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: MODULAR puts a rack on the operator LIVE, and ADD MODULE adds one from the libraries'] = async () => {
    const start = V.clone(M.song), design = { ...U.design };
    try {
      V.selectTrack(1);
      await C.exec('op.modular', { k: 1, name: 'west' });
      const op = M.song.tracks[1].patch.ops[1];
      assert.strictEqual(op.type, 'TABLE'); assert(op.live, 'live'); assert(C.can('op.rack', { k: 1 }));
      assert.strictEqual(U.track, 1, 'the track stays');
      await C.exec('op.rack', { k: 1 });
      const n0 = A.rackOf(A.designProg(M.song).graph, 'VOICE').modules.length;
      assert(A.modularModules().length >= 15, 'the libraries offer modules');
      await C.exec('design.module', { lib: 'east', fn: 'ladder' });
      const R = A.rackOf(A.designProg(M.song).graph, 'VOICE');
      assert.strictEqual(R.modules.length, n0 + 1); const m = R.modules.find(q => q.name === 'LADDER FILTER');
      assert(m && m.face === 'west:filter', 'in the rack\'s own style'); assert(!A.designProg(M.song).error, 'it compiles');
    } finally { Object.assign(U.design, design); A.setSong(JSON.stringify(start)); }
  };
  T['rooms: GENRES writes a lesson from every genre in the catalogue: the most important section first, a part at a time, then the next section'] = async () => {
    const src = await window.S88L.fetchText('spl/studios/genres.spl'), list = A.band.genres();
    const form = [{ name: 'INTRO', lead: false, parts: [0, 1, 2] }, { name: 'VERSE', lead: true, parts: [0, 1, 2, 3] }, { name: 'CHORUS', lead: true, parts: [0, 1, 2, 3] }, { name: 'BREAK', lead: false, parts: [1, 2] }];
    assert(list.length > 500, 'the catalogue');
    for (const g of list) {
      const room = await A.readRoom(src, g.name, form);
      assert.strictEqual(room.surface, 'band'); assert.strictEqual(room.genre, g.name);
      assert.strictEqual(room.lesson.length, g.study ? 7 : 1 + 3 + 4 + 4 + 2 + 1, g.name + (g.study ? ': a study, to hear' : ': a step a part of each section, around the hearing'));
      assert(room.lesson.every((/** @type {any} */ st) => st.goal && st.ask && st.recap && st.check), g.name + ': a whole lesson');
    }
    const house = await A.readRoom(src, 'HOUSE', form), order = house.lesson.filter((/** @type {any} */ st) => st.section).map((/** @type {any} */ st) => st.section + st.part).join(' ');
    assert.strictEqual(order, 'CHORUS0 CHORUS1 CHORUS2 CHORUS3 VERSE0 VERSE1 VERSE2 VERSE3 BREAK1 BREAK2 INTRO0 INTRO1 INTRO2', 'the chorus first, a part at a time; a break without drums');
    assert(/kick on every beat/.test(house.lesson[1].ask) && /four on the floor/.test(house.lesson[1].recap), 'the drums, read from the lanes');
    assert(/space between phrases in the verse/.test(house.lesson[5].ask), 'a new section says what it is for');
    const blues = await A.readRoom(src, 'SLOW BLUES', form);
    assert(/I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 /.test(blues.lesson[3].recap), blues.lesson[3].recap + ': the twelve-bar changes (a quick change to IV), as numerals');
    const gamelan = await A.readRoom(src, 'GAMELAN', form);
    assert(gamelan.lesson.some((/** @type {any} */ st) => /pelog/i.test(st.recap)), 'a gamelan\'s keys: its pelog, not a chord');
    const sonata = await A.readRoom(src, 'MAZURKA');
    assert.strictEqual(sonata.lesson.length, 7, 'a study: a listening lesson of its own'); assert(sonata.lesson.every((/** @type {any} */ st) => !st.section), 'nothing to write');
  };
  /** a room opened, its lesson run by commands, and the song put back after @param {string} name @param {() => Promise<void>} body */
  const inRoom = async (name, body) => {
    const start = V.clone(M.song);
    try { await C.exec('room.open', { name }); H.page('studios'); H.frames(1); await body(); }
    finally { if (U.room.id) C.exec('room.leave'); C.exec('transport.stop'); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: FORM builds a song from the band\'s sections, a step at a time, naming the rule still missing; PLAY plays it in your order'] = () => inRoom('form', async () => {
    assert.deepStrictEqual(A.roomBlocks().blocks, ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'OUTRO'], 'the band\'s sections, by what they do');
    const put = (/** @type {string[]} */ ks) => { for (const name of ks) C.exec('room.block', { name }); };
    const done = (/** @type {number} */ k) => { A.roomTick(); if (U.room.won) C.exec('room.next'); return !!U.room.done[k] && (U.room.step === k + 1 || !!U.room.finished); };
    put(['INTRO']); assert(done(0), 'the intro, and on by itself');
    put(['VERSE', 'CHORUS']); assert(done(1));
    put(['VERSE']); assert.strictEqual(A.roomBlocks().missing, 'THE CHORUS TWICE'); put(['CHORUS']); assert(done(2));
    put(['BRIDGE', 'CHORUS']); assert(done(3));
    put(['VERSE']); assert.strictEqual(A.roomBlocks().missing, 'END WITH THE OUTRO'); C.exec('room.block.take', { i: 7 }); put(['OUTRO']); assert(done(4), 'intro to outro, eight sections');
    C.exec('transport.stop'); C.exec('room.form.play');
    const kinds = M.song.sections.map(x => String((M.song.scenes.find(sc => sc.id === x.scene) || { name: '' }).name).replace(/\s*\d*\/\d+$/, ''));
    assert.deepStrictEqual(kinds.filter((k, i) => k !== kinds[i - 1]), ['INTRO', 'VERSE', 'CHORUS', 'VERSE', 'CHORUS', 'BRIDGE', 'CHORUS', 'OUTRO'], 'the song, in your order');
  });
  T['rooms: CUBES shows each step once and puts the song back: the point glides, a path wanders, X wraps, STEP, an LFO swept, a walk, a sweep, the chip\'s ticks'] = () => inRoom('cubes', async () => {
    const Doc = window.S88Doc;
    for (let k = 0; k < 8; ++k) {
      await C.exec('room.step', { k }); const was = JSON.stringify(M.song.tracks.map(t => [t.patch, t.patterns])) + JSON.stringify(M.song.progs), h = Doc.history.length;
      const p = C.exec('room.show'); for (let i = 0; i < 200 && U.room.busy; ++i) { H.wait(250); await H.tick(1); } await p;
      assert.strictEqual(U.room.phase, 'do', 'step ' + (k + 1) + ': SHOW ME, then your turn'); assert.strictEqual(Doc.history.length, h, 'step ' + (k + 1) + ': the history as it was');
      assert.strictEqual(JSON.stringify(M.song.tracks.map(t => [t.patch, t.patterns])) + JSON.stringify(M.song.progs), was, 'step ' + (k + 1) + ': put back');
      C.exec('transport.stop');
    }
  });
  const pump = async (/** @type {any} */ result) => {
    assert.notStrictEqual(result, false);
    let done = false;
    const finish = () => { done = true; };
    const pending = Promise.resolve(result);
    pending.then(finish, finish);
    for (let i = 0; !done && i < 100; ++i) { H.wait(250); await H.tick(2); }
    assert(done, 'the demonstration finished');
    await pending;
  };
  const pulse = async () => {
    await C.exec('room.step', { k: 4 });
    C.exec('transport.stop');
    U.room.paused = 1;
    H.frames(1);
  };
  const playing = () => {
    H.frames(1);
    return A.playing();
  };
  const closed = (/** @type {string} */ song) => {
    assert(JSON.stringify(M.song) === song, 'the original song is back');
    assert.strictEqual(U.room.id, '');
    assert.strictEqual(U.room.phase, 'goal');
    assert.strictEqual(U.room.busy, 0);
  };
  T['rooms: interrupt a playing answer by leaving'] = async () => {
    const song = JSON.stringify(M.song);
    await inRoom('rhythm-pulse', async () => {
      await pulse();
      const pending = C.exec('room.show');
      H.wait(400); await H.tick(2);
      assert(playing());
      C.exec('room.leave');
      closed(song);
      await pump(pending);
      closed(song);
    });
  };
  T['rooms: interrupt by moving to another step'] = () =>
    inRoom('rhythm-pulse', async () => {
      await pulse();
      const pending = C.exec('room.show');
      await C.exec('room.back');
      assert.strictEqual(U.room.step, 3);
      const song = JSON.stringify(M.song);
      await pump(pending);
      assert(JSON.stringify(M.song) === song);
      assert.strictEqual(U.room.busy, 0);
    });
  const house = () => C.exec('room.open', { name: 'genres', genre: 'HOUSE' });
  T['rooms: interrupt a genre switch by closing before the new room opens'] = async () => {
    const song = JSON.stringify(M.song);
    try {
      await house();
      const show = C.exec('room.show');
      const change = C.exec('room.genre', { name: 'REGGAE' });
      C.exec('room.leave');
      await change;
      await pump(show);
      closed(song);
    } finally { if (U.room.id) C.exec('room.leave'); }
  };
  T['rooms: interrupt the counterpoint example while paused'] = () =>
    inRoom('fux', async () => {
      C.exec('transport.stop');
      H.frames(1);
      U.room.paused = 1;
      await C.exec('room.show');
      assert(A.fuxShowing());
      assert.strictEqual(C.exec('song.bpm', { value: 153 }), false);
      await C.exec('room.step', { k: 0 });
      assert(!A.fuxShowing());
      assert(U.room.paused);
      assert(!playing());
    });
  T['rooms: interrupt a delayed start without restarting a paused lesson'] = () =>
    inRoom('sound-partials', async () => {
      C.exec('transport.stop');
      H.frames(1);
      U.room.paused = 1;
      const pending = C.exec('room.show');
      await C.exec('room.step', { k: 1 });
      await pump(pending);
      H.wait(500);
      assert(!playing());
    });
  T['rooms: interrupt a glide before its next command'] = async () => {
    const song = JSON.stringify(M.song);
    await inRoom('cubes', async () => {
      await C.exec('room.step', { k: 0 });
      const pending = C.exec('room.show');
      H.wait(100);
      C.exec('room.leave');
      await pump(pending);
      closed(song);
    });
  };
  T['rooms: interrupt the opening band by changing genres'] = async () => {
    const song = JSON.stringify(M.song);
    try {
      await house();
      assert.strictEqual(C.exec('song.bpm', { value: 153 }), false);
      await C.exec('room.genre', { name: 'REGGAE' });
      assert.strictEqual(U.room.genre, 'REGGAE');
      const pending = C.exec('room.show');
      C.exec('room.leave');
      closed(song);
      await pump(pending);
      closed(song);
    } finally { if (U.room.id) C.exec('room.leave'); A.setSong(song); }
  };
  T['rooms: interrupt Hear the band without changing track or pattern'] = async () => {
    try {
      await house();
      await C.exec('room.step', { k: 1 });
      assert.strictEqual(A.roomStep().part, 0);
      A.roomTick();
      assert(playing());
      for (const id of ['room.show', 'room.example']) {
        A.selectTrack(3);
        H.write(s => { s.curScene = 0; });
        const song = JSON.stringify(M.song);
        await pump(C.exec(id));
        assert(playing(), id);
        assert.strictEqual(U.track, 3, id);
        assert(JSON.stringify(M.song) === song);
      }
      const pending = C.exec('room.example');
      await C.exec('room.next');
      assert.strictEqual(U.room.step, 2);
      const song = JSON.stringify(M.song);
      await pump(pending);
      assert(JSON.stringify(M.song) === song);
    } finally { if (U.room.id) C.exec('room.leave'); }
  };
  T['rooms: demonstration plays the two missing claps then respects pause'] = () =>
    inRoom('rhythm-pulse', async () => {
      await pulse();
      const song = JSON.stringify(M.song);
      assert(!A.roomMet());
      assert(!playing());
      const pending = C.exec('room.show');
      for (let i = 0; !A.roomMet() && i < 8; ++i) { H.wait(200); await H.tick(1); }
      assert(A.roomMet() && playing(), 'the answer is playing');
      assert(JSON.stringify(M.song) !== song);
      await pump(pending);
      assert(JSON.stringify(M.song) === song);
      assert(!playing());
      assert(U.room.paused);
      C.exec('room.play');
      assert(playing());
      await pump(C.exec('room.show'));
      assert(playing(), 'the loop continues');
    });
  T['rooms: demonstration refuses edits and leaves both undo branches usable'] = () =>
    inRoom('rhythm-pulse', async () => {
      await pulse();
      const D = window.S88Doc, host = window.S88Host, say = host.say;
      const tempo = (/** @type {number} */ value, /** @type {string} */ merge) =>
        C.exec('song.bpm', { value }, { merge });
      D.clearHistory();
      tempo(125, 'one'); tempo(130, 'two'); D.undo();
      const op = D.history[0].ops[0];
      const pending = C.exec('room.show');
      let message = '';
      host.say = text => { message = text; };
      try {
        for (const edit of [
          () => tempo(153, 'one'), () => C.exec('edit.undo'), () => C.exec('edit.redo'),
          () => C.exec('beat.put', { row: 'KICK', pulse: 1 })
        ]) {
          message = '';
          assert.strictEqual(edit(), false);
          assert.match(message, /demonstration/i);
        }
        assert.strictEqual(D.dispatch([window.S88Ops.set(['bpm'], 171)]), false);
        assert.strictEqual(D.undo(), null);
        assert.strictEqual(D.redo(), null);
      } finally { host.say = say; await pump(pending); }
      assert.strictEqual(D.history[0].ops[0], op);
      D.undo(); assert.strictEqual(M.song.bpm, 112);
      D.redo(); assert.strictEqual(M.song.bpm, 125);
      D.redo(); assert.strictEqual(M.song.bpm, 130);
    });
  T['rooms: demonstration cleans up after an action or restore throws'] = () =>
    inRoom('rhythm-pulse', async () => {
      await pulse();
      const kind = A.roomKinds.rhythm, { act, keep } = kind;
      const song = JSON.stringify(M.song);
      const fail = () => { throw Error('test failure'); };
      try {
        for (const restore of [false, true]) {
          kind.act = async () => {
            C.exec('transport.play');
            U.room.focus = ['test'];
            H.write(s => { s.bpm = 190; });
            if (!restore) fail();
            return true;
          };
          if (restore) kind.keep = () => fail;
          await assert.rejects(pump(C.exec('room.show')), /test failure/);
          assert.strictEqual(U.room.phase, 'do');
          assert.strictEqual(U.room.busy, 0);
          assert.deepStrictEqual(U.room.focus, []);
          assert(!playing());
          assert(JSON.stringify(M.song) === song);
        }
      } finally { kind.act = act; kind.keep = keep; }
    });
  T['rooms: demonstration still releases the song if Stop throws'] = () =>
    inRoom('rhythm-pulse', async () => {
      await pulse();
      const stop = C.get('transport.stop'), run = stop.run;
      const song = JSON.stringify(M.song);
      const pending = C.exec('room.show');
      H.frames(1);
      stop.run = () => { throw Error('stop failed'); };
      try {
        await assert.rejects(pump(pending), /stop failed/);
        assert.strictEqual(U.room.busy, 0);
        assert.strictEqual(U.room.phase, 'do');
        assert(JSON.stringify(M.song) === song);
        assert(!playing());
      } finally { stop.run = run; }
    });
  T['rooms: interrupt opening after setup has replaced the song'] = async () => {
    const song = JSON.stringify(M.song), kind = A.roomKinds.rhythm;
    const open = kind.open;
    kind.open = async room => { await open(room); throw Error('bad setup'); };
    try {
      await assert.rejects(C.exec('room.open', { name: 'rhythm-pulse' }), /bad setup/);
      closed(song);
    } finally { kind.open = open; }
  };
  T['rooms: interrupt even when the room restore throws on leave'] = async () => {
    const song = JSON.stringify(M.song);
    await inRoom('rhythm-pulse', async () => {
      await pulse();
      const kind = A.roomKinds.rhythm, { keep } = kind;
      kind.keep = () => () => { throw Error('bad restore'); };
      const pending = C.exec('room.show');
      kind.keep = keep;
      assert.throws(() => C.exec('room.leave'), /bad restore/);
      closed(song);
      await pump(pending);
      closed(song);
    });
  };
  // One rule: whatever a lesson does, your song, its undo history, your place in the step
  // and a music that was stopped are given back exactly.
  T['rooms: BEFORE lends the song: undo is kept, an edit is refused, and AFTER brings your work back'] = () =>
    inRoom('east-coast', async () => {
      const D = window.S88Doc;
      D.clearHistory();
      C.exec('song.bpm', { value: 93 });
      C.exec('song.bpm', { value: 97 });
      D.undo();
      U.room.touches = 3;
      const song = JSON.stringify(M.song), undo = JSON.stringify([D.history, D.future]);
      const same = (/** @type {string} */ where) => {
        assert(JSON.stringify(M.song) === song, where + ': the song');
        assert.strictEqual(JSON.stringify([D.history, D.future]), undo, where + ': undo and redo');
        assert.strictEqual(U.room.touches, 3, where + ': your touches');
        assert(!U.room.ab, where + ': AFTER again');
      };
      C.exec('room.compare');
      assert(U.room.ab && JSON.stringify(M.song) !== song, 'BEFORE is another song');
      const before = JSON.stringify(M.song);
      C.exec('song.bpm', { value: 150 });
      C.exec('edit.undo');
      assert(JSON.stringify(M.song) === before, 'no edit is taken while BEFORE is heard');
      C.exec('room.compare');
      same('AFTER');
      C.exec('room.compare');
      await pump(C.exec('room.show'));
      same('SHOW ME from BEFORE');
      C.exec('room.compare');
      const next = C.exec('room.show');
      await C.exec('room.step', { k: 1 });
      await pump(next);
      assert(JSON.stringify(M.song) === song, 'on to the next step with your song');
    });
  T['rooms: USE ON SONG goes to the track you had chosen in your song'] = async () => {
    const start = V.clone(M.song), t0 = U.track;
    try {
      A.selectTrack(5);
      const patches = M.song.tracks.map(t => JSON.stringify(t.patch));
      await C.exec('room.open', { name: 'east-coast' });
      assert.notStrictEqual(U.room.track, 5);
      C.exec('room.apply');
      const changed = M.song.tracks.map((t, i) => JSON.stringify(t.patch) === patches[i] ? -1 : i).filter(i => i >= 0);
      assert.deepStrictEqual(changed, [5]);
    } finally {
      if (U.room.id) C.exec('room.leave');
      A.roomDropTakes('east-coast');
      A.setSong(JSON.stringify(start)); A.selectTrack(t0);
    }
  };
  T['rooms: Stop while a step is shown ends the showing and leaves the lesson quiet'] = async () => {
    const stop = async (/** @type {string} */ room, /** @type {string} */ id, k = 0, prepare = () => {}) => inRoom(room, async () => {
      await C.exec('room.step', { k });
      prepare();
      U.room.paused = 0; A.roomTick(); H.frames(1);
      const song = JSON.stringify(M.song), where = room + ', ' + id;
      const pending = C.exec('room.show');
      for (let i = 0; i < 6; ++i) { H.wait(250); await H.tick(2); H.frames(1); }
      assert.strictEqual(U.room.phase, 'show', where);
      assert.notStrictEqual(C.exec(id, id === 'dj.play' ? { deck: 0 } : {}), false, where + ': not refused');
      const quiet = () => {
        H.frames(1); A.roomTick(); H.frames(1);
        assert.strictEqual(U.room.phase, 'do', where + ': your turn');
        assert(!A.playing() && !A.roomChords().busy && !A.tape.state().playing && !A.dj.deck(0).playing, where + ': quiet');
        assert(U.room.paused, where + ': and stays so');
        assert(JSON.stringify(M.song) === song, where + ': your song');
        assert.strictEqual(U.room.busy, 0);
      };
      quiet();
      await pump(pending);
      quiet();
    });
    for (const id of ['room.play', 'transport.stop', 'transport.play', 'transport.toggle']) await stop('rhythm-pulse', id, 4);
    await stop('chords', 'room.chords.play');
    await stop('form', 'room.form.play', 0, () => { C.exec('room.block', { name: 'VERSE' }); C.exec('room.form.play'); });
    await stop('tape', 'tape.play', 1);
    await stop('dj', 'dj.play');
    await inRoom('fux', async () => {
      H.frames(2);
      await C.exec('room.show');
      H.frames(2);
      assert(A.fuxShowing());
      C.exec('room.play');
      H.frames(1); A.roomTick(); H.frames(1);
      assert(!A.fuxShowing() && U.room.paused && !A.playing(), 'the counterpoint example too');
    });
  };
  T['rooms: a chord or a question cut short lets its notes go'] = async () => {
    const { noteOn, noteOff } = M, held = new Set();
    M.noteOn = (/** @type {number} */ t, /** @type {number} */ n) => { held.add(t + ':' + n); };
    M.noteOff = (/** @type {number} */ t, /** @type {number} */ n) => { held.delete(t + ':' + n); };
    try {
      for (const name of ['chords', 'ear']) await inRoom(name, async () => {
        U.room.paused = 1;
        const pending = C.exec('room.show');
        for (let i = 0; !held.size && i < 40; ++i) { H.wait(50); await H.tick(2); }
        assert(held.size, name + ' sounds');
        await C.exec('room.next');
        await pump(pending);
        U.room.paused = 1;
        assert.deepStrictEqual([...held], [], name);
      });
    } finally { Object.assign(M, { noteOn, noteOff }); }
  };
  T['rooms: GENRES writes and marks a part in the genre\'s own scale, shelf scales and Persian modes too'] = async () => {
    const want = { DASTGAH: [0, 1, 3, 5, 7, 8, 10], TASNIF: [0, 1, 4, 5, 7, 8, 10], GAMELAN: [0, 1, 3, 7, 8], TARAB: [0, 2, 4, 5, 7, 9, 11], HOUSE: [0, 2, 3, 5, 7, 9, 10] };
    for (const [genre, scale] of Object.entries(want)) try {
      await C.exec('room.open', { name: 'genres', genre });
      const k = A.room().lesson.findIndex((/** @type {any} */ s) => s.section && s.part === 1);
      await C.exec('room.step', { k });
      const key = M.song.key | 0, pcs = new Set(A.roomPad().rows.map((/** @type {any} */ r) => ((r.n - key) % 12 + 12) % 12));
      assert.deepStrictEqual([...pcs].sort((a, b) => a - b), scale, genre + ': the rows');
      const rows = A.roomPad().rows;
      rows.forEach((/** @type {any} */ r, /** @type {number} */ s) => C.exec('note.add', { notes: [{ s, n: r.n, l: 1 }] }));
      assert(A.roomFit().says.includes('✓ IN THE SCALE: ' + rows.length + ' OF ' + rows.length), genre + ': ' + A.roomFit().says.join('; '));
    } finally { if (U.room.id) C.exec('room.leave'); }
  };
  /** SHOW ME, and what the lesson says of you before and after it */
  const shown = async (/** @type {string} */ where, /** @type {() => unknown} */ state) => {
    const was = JSON.stringify(state());
    await pump(C.exec('room.show'));
    assert.strictEqual(JSON.stringify(state()), was, where);
  };
  T['rooms: SHOW ME half way through a step leaves you where you were in it'] = async () => {
    const said = () => (A.roomScore() || {}).text;
    await inRoom('cubes', async () => {
      await C.exec('room.step', { k: 0 });
      C.exec('op.value', { k: 0, key: 'pos', value: 84 });
      assert.strictEqual(said(), '20 OF 48 MOVED');
      await shown('cubes', said);
    });
    await inRoom('ear', async () => {
      const sound = C.exec('room.ear.play');
      await pump(sound);
      const right = A.roomEar().c, picked = C.exec('room.ear.pick', { i: right });
      await pump(picked);
      assert.strictEqual(A.roomEar().right, 1);
      await shown('ear', () => { const { right: r, wrong, mine } = A.roomEar(); return [r, wrong, mine, said()]; });
    });
    await inRoom('acid-line', async () => {
      await C.exec('room.step', { k: 5 });
      Object.assign(U.room, { touches: 4, keys: 2, ran: ['step.pitch', 'room.show'] });
      await shown('acid-line', () => [U.room.touches, U.room.keys, U.room.ran, U.room.t0]);
    });
  };
  T['rooms: SHOW ME gives the tape and the decks back as you had set them'] = async () => {
    await inRoom('tape', async () => {
      await C.exec('room.step', { k: A.room().lesson.findIndex((/** @type {any} */ s) => s.goal === 'Cut it') });
      let t = 5; A.tape.useClock(() => t);
      try {
        C.exec('tape.cut', { at: 0.3 }); C.exec('tape.cut', { at: 0.6 });
        C.exec('tape.wear', { value: 0.2 });
        const strip = () => { const { cuts, loop, len, layers } = A.tape.strip(0); return [cuts, loop, len, layers, A.tape.state()]; };
        await shown('the tape', strip);
        // (a pass recorded over the phrase is not on a new tape)
        C.exec('tape.fresh');
        const peaks = () => [...A.tape.strip(0).peaks].slice(0, 40), was = peaks();
        C.exec('tape.speed', { value: 0.5 }); C.exec('tape.record');
        assert.notDeepStrictEqual(peaks(), was);
        C.exec('tape.fresh');
        assert.deepStrictEqual(peaks(), was, 'NEW TAPE is the phrase as it was recorded');
      } finally { A.tape.useClock(null); }
    });
    await inRoom('dj', async () => {
      for (let i = 0; i < 60 && !A.dj.ready(); ++i) { H.wait(50); await H.tick(4); }
      let t = 5; A.dj.useClock(() => t);
      try {
        await C.exec('room.step', { k: 2 });
        C.exec('dj.pitch', { deck: 1, value: -3 }); C.exec('dj.eq', { deck: 0, band: 'low', value: -9 });
        C.exec('dj.xfade', { value: 40 });
        const decks = () => [A.dj.xf(), ...[0, 1].map(k => { const { playing, pitch, eq, pos, cue, vol } = A.dj.deck(k); return { playing, pitch, eq, pos, cue, vol }; })];
        await shown('the decks', decks);
      } finally { A.dj.useClock(null); }
    });
  };
  T['rooms: Show me puts the song and undo history back on every step of every lesson'] = async () => {
    const Doc = window.S88Doc, O = window.S88Ops, start = V.clone(M.song);
    const realNow = Date.now, t0 = realNow(), opened = [];
    Date.now = () => t0 + performance.now();
    const runShow = async (/** @type {string} */ where) => {
      let done = false;
      const result = C.exec('room.show');
      assert.notStrictEqual(result, false, where);
      if (A.room().surface === 'counterpoint') assert(A.fuxShowing(), where);
      else assert.strictEqual(U.room.phase, 'show', where);
      const p = Promise.resolve(result).then(() => { done = true; });
      for (let i = 0; !done && i < 600; ++i) { H.wait(250); await H.tick(2); }
      assert(done, where + ': Show me finishes');
      await p;
    };
    let lessons = 0, steps = 0;
    try {
      await A.worldReady();
      for (const id of A.splRooms) {
        await C.exec('room.open', { name: id });
        const spec = A.room();
        if (!spec || !Array.isArray(spec.lesson) || !spec.lesson.some((/** @type {any} */ s) => (s.show || []).length)) {
          if (U.room.id) C.exec('room.leave');
          continue;
        }
        opened.push(id);
        ++lessons;
        for (let k = 0; k < spec.lesson.length; ++k) {
          const s = spec.lesson[k];
          if (!(s.show || []).length) continue;
          await C.exec('room.step', { k });
          // Seed undo/redo history on each checked step (and fill history to 200 on pulse step 5)
          // to verify Show me preserves both undo and redo stacks even under merged or trimmed history.
          Doc.clearHistory();
          const seed = id === 'rhythm-pulse' && k === 4 ? 200 : 1;
          for (let j = 0; j < seed; ++j) Doc.dispatch([O.set(['name'], 'WORK ' + j)], { label: 'WORK', merge: j === seed - 1 ? 'drag' : undefined });
          if (seed === 1) {
            Doc.dispatch([O.set(['name'], 'UNDO ME')], { label: 'UNDO ME' });
            Doc.undo();
          }
          Object.assign(U.room, { touches: 2, keys: 1, ran: ['room.show'] });
          const beforeRoom = JSON.stringify(U.room);
          const beforeSong = JSON.stringify(M.song);
          const beforeHist = JSON.stringify(Doc.history);
          const beforeFut = JSON.stringify(Doc.future);
          const where = id + ' step ' + (k + 1) + ' (' + s.goal + ')';
          await runShow(where);
          assert.strictEqual(JSON.stringify(M.song), beforeSong, where + ': song put back exactly');
          assert.strictEqual(JSON.stringify(Doc.history), beforeHist, where + ': undo history left as it was');
          assert.strictEqual(JSON.stringify(Doc.future), beforeFut, where + ': redo history left as it was');
          if (spec.surface !== 'counterpoint') {
            const was = JSON.parse(beforeRoom), now = JSON.parse(JSON.stringify(U.room));
            assert.deepStrictEqual(Object.keys(now).filter(q => q !== 'focus' && JSON.stringify(now[q]) !== JSON.stringify(was[q])), [], where + ': your place in the step');
          }
          C.exec('transport.stop');
          ++steps;
        }
        await C.exec('room.step', { k: 0 });
        C.exec('room.leave');
      }
      assert(lessons >= 50 && steps >= 200, 'walked all lessons with show: ' + lessons + ' lessons, ' + steps + ' steps');
    } finally {
      Date.now = realNow;
      if (U.room.id) C.exec('room.leave');
      for (const id of opened) A.roomDropTakes(id);
      C.exec('transport.stop');
      A.setSong(JSON.stringify(start));
      if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms');
    }
  };
  return T;
};
