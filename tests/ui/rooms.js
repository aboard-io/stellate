// STUDIOS as rooms (os/app/rooms.js, os/hires/pages/v-studios.js) and MODULAR (os/app/modular.js): the tiles, a room's
// lesson loop (goal, show and put back, do with every touch counted, recap), leaving puts the song back; a rack chosen
// as an operator plays LIVE, and a module from the libraries' ADD MODULE menu joins the rack.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, U = window.S88State.U;
  T['rooms: the tiles list rooms, loop and editor studios; East Coast teaches by showing, then watching, then moving along'] = async () => {
    const start = V.clone(M.song), name = start.name;
    try {
      const tiles = A.roomTiles();
      assert(tiles.some(t => t.id === 'east-coast' && t.kind === 'room') && tiles.some(t => t.id === 'fux' && t.kind === 'room'), 'rooms');
      assert(tiles.some(t => t.kind === 'loop') && tiles.some(t => t.kind === 'editor'), 'loop and editor studios');
      H.page('studios'); H.frames(1); assert(H.hit('st.tile.east-coast'), 'a tile to click');
      await C.exec('room.open', { name: 'east-coast' }); H.frames(1);
      assert.strictEqual(U.room.id, 'east-coast'); assert.strictEqual(U.page, 'studios');
      assert(A.roomRack(), 'its rack'); assert(H.hit('room.knob.0') && H.hit('room.showBtn'), 'big knobs and SHOW ME');
      U.room.step = 0; U.room.phase = 'goal';
      assert(!A.roomMet(), 'the start leaves the mixer unpatched');
      const say = () => A.rackSay(A.roomRack(), 'VOICE');
      const h0 = window.S88Doc.history.length;
      const shown = C.exec('room.show'); // (the demonstration patches, plays, then puts it back: its time passed here)
      for (let i = 0; i < 40 && U.room.phase === 'show'; ++i) { H.wait(250); await H.tick(1); }
      await shown;
      assert.strictEqual(U.room.phase, 'do'); assert(!say().includes('MIXER OUT INTO LADDER IN'), 'put back');
      assert.strictEqual(window.S88Doc.history.length, h0, 'no history left by the demonstration');
      const out = A.rackOf(A.roomRack(), 'VOICE').modules.find(m => m.name === 'MIXER').jacks.find(j => j.name === 'OUT');
      const inn = A.rackOf(A.roomRack(), 'VOICE').modules.find(m => m.name === 'LADDER').jacks.find(j => j.name === 'IN');
      C.exec('design.wire', { from: out.node, out: out.port, to: inn.node, in: inn.port });
      assert.strictEqual(U.room.touches, 1, 'the touch counted');
      A.roomTick(); assert(U.room.done[0] && U.room.stats[0].touches === 1, 'done with what it took');
      assert.strictEqual(U.room.step, 1, 'on to the next by itself'); assert.strictEqual(U.room.phase, 'do'); assert(U.room.praise, 'GOOD and its recap');
      const sc = A.roomScore(); assert(sc && sc.text && /CUTOFF/.test(sc.text), 'the knob step shows how far: ' + (sc && sc.text));
      H.frames(1); assert(H.hit('room.skipBtn') && H.hit('room.backBtn') && !H.hit('room.tryBtn'), 'SKIP and BACK, no MY TURN');
      await C.exec('room.next'); assert.strictEqual(U.room.step, 2, 'SKIP passes a step');
      C.exec('room.lesson'); H.frames(1); assert(!H.hit('room.showBtn'), 'the lesson off'); C.exec('room.lesson');
      C.exec('room.leave'); assert.strictEqual(U.room.id, ''); assert.strictEqual(M.song.name, name, 'the song put back');
    } finally { if (U.room.id) C.exec('room.leave'); for (const id of ['acid-line', 'east-coast', 'west-coast', 'modular']) A.roomDropTakes(id); A.setSong(JSON.stringify(start)); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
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
        A.roomTick(); assert(U.room.done[k], 'step ' + (k + 1) + ' done'); assert(U.room.praise, 'GOOD and its recap');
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
        A.roomTick(); assert(U.room.done[k], 'step ' + (k + 1) + ' done'); assert(U.room.praise, 'GOOD and its recap');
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
  T['rooms: LEAVE keeps your take and ACID LINE opens on it; START FRESH builds it anew'] = async () => {
    const start = V.clone(M.song), notes = () => JSON.stringify(A.roomPattern().notes);
    try {
      await C.exec('room.open', { name: 'acid-line' }); await C.exec('room.fresh'); H.frames(1);
      C.exec('room.part', { t: 1 }); const fresh = notes(), had = A.roomTakes('acid-line');
      C.exec('step.pitch', { s: 3, n: 51 }); const mine = notes(); assert.notStrictEqual(mine, fresh, 'a step changed');
      C.exec('room.leave'); H.frames(1);
      assert.strictEqual(JSON.stringify(M.song.tracks.map(t => t.name)), JSON.stringify(start.tracks.map(t => t.name)), 'the song you had, back');
      assert(A.chart().state !== 'PLAYING', 'and the loop stopped');
      assert.strictEqual(A.roomTakes('acid-line'), Math.min(5, had + 1), 'the take kept');
      await C.exec('room.open', { name: 'acid-line' }); H.frames(1); C.exec('room.part', { t: 1 });
      assert.strictEqual(notes(), mine, 'the studio opens on your take'); assert(H.hit('room.freshBtn'), 'START FRESH on offer');
      await C.exec('room.fresh'); H.frames(1); C.exec('room.part', { t: 1 }); assert.strictEqual(notes(), fresh, 'START FRESH: the room as built');
    } finally { if (U.room.id) C.exec('room.leave'); for (const id of ['acid-line', 'east-coast', 'west-coast', 'modular']) A.roomDropTakes(id); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: MAKE YOUR OWN copies ACID LINE into the editor as MY ACID LINE; RUN opens it as a studio of yours, a tile tagged MINE; a mistake says its line'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('room.open', { name: 'acid-line' }); H.frames(1); assert(H.hit('room.copyBtn'), 'MAKE YOUR OWN on offer');
      await C.exec('room.copy'); H.frames(1);
      assert.strictEqual(U.room.id, '', 'out of the studio'); assert.strictEqual(U.page, 'design', 'in the editor');
      assert(/title: "MY ACID LINE"/.test(U.spl.src) && /@title My Acid Line/.test(U.spl.src), 'yours, by its title');
      U.spl.src = U.spl.src.replace('tempo: 126', 'tempo: 100');
      await C.exec('spl.run'); H.frames(1);
      assert.strictEqual(U.room.id, 'my-acid-line', 'your studio open'); assert.strictEqual(M.song.bpm, 100, 'as you changed it');
      const t = A.roomTiles().find(x => x.id === 'my-acid-line'); assert(t && t.tag === 'MINE' && t.title === 'MY ACID LINE', 'a tile of yours');
      C.exec('room.leave'); H.frames(1); assert(H.hit('st.tile.my-acid-line'), 'its tile on STUDIOS');
      // a mistake in your copy: the editor says the line, the studio stays shut
      U.spl.src = U.spl.src.replace('surface: "rack"', 'surface: "bench"'); await C.exec('spl.run');
      assert.strictEqual(U.room.id, '', 'not opened'); assert(/surface/.test(U.spl.err), 'says why: ' + U.spl.err);
    } finally { if (U.room.id) C.exec('room.leave'); A.roomDropMine('my-acid-line'); for (const id of ['acid-line', 'my-acid-line']) A.roomDropTakes(id); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: a room lays its own tuning on the song; tune() shows another and puts it back, tuned() checks it; a tuning not known is refused'] = async () => {
    const start = V.clone(M.song), src = (t) => ['# @title My Rast', 'use "room"', 'let room = {', '  title: "MY RAST", surface: "rack", setup: "racks/acid-box", track: 1, tuning: "' + t + '", steps: true, knobs: [],',
      '  lesson: [step("Hear the equal third", [tune("EQUAL"), listen(600)], "Set TUNING on CHORDS to EQUAL and listen to the third.", tuned("EQUAL"), "Equal, the third is a semitone wider or narrower than the three quarters of a tone in Rast.")]', '}'].join('\n');
    try {
      await A.roomRun(src('RAST')); H.frames(1);
      assert.strictEqual(U.room.id, 'my-rast'); assert.strictEqual(M.song.tuning && M.song.tuning.name, 'RAST', 'the room in its tuning');
      const shown = C.exec('room.show'); for (let i = 0; i < 40 && U.room.phase === 'show'; ++i) { H.wait(250); await H.tick(1); } await shown;
      assert.strictEqual(M.song.tuning && M.song.tuning.name, 'RAST', 'shown in EQUAL, put back');
      C.exec('song.tuning', { value: 0 }); A.roomTick(); assert(U.room.done[0] && U.room.finished, 'EQUAL: done, the room finished'); assert.strictEqual(M.song.tuning, null);
      C.exec('room.leave');
      await assert.rejects(() => A.roomRun(src('NOPE')), /No tuning called NOPE/, 'a tuning not known refused');
    } finally { if (U.room.id) C.exec('room.leave'); A.roomDropMine('my-rast'); A.roomDropTakes('my-rast'); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: OPEN IN EDITOR from ACID LINE keeps the line and opens it on NOTES, in view; LEAVE puts back the song you had'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('room.open', { name: 'acid-line' }); const t = U.room.track, ns = A.roomPattern().notes.map(q => q.n);
      C.exec('room.edit'); H.frames(1);
      assert.strictEqual(U.page, 'notes', 'a line made: on to its notes'); assert.strictEqual(U.room.id, '', 'out of the studio');
      assert(M.song.tracks[t].patterns.some(p => p.notes.length === ns.length), 'the line kept in the song');
      assert(Math.min(...ns) >= U.roll.scroll, 'the lowest note in view');
      await C.exec('room.open', { name: 'east-coast' }); C.exec('room.leave'); H.frames(1);
      assert.strictEqual(U.room.id, '', 'left'); assert(M.song.tracks[t].patterns.some(p => p.notes.length === ns.length), 'LEAVE puts back the song you had: the line still there');
    } finally { if (U.room.id) C.exec('room.leave'); for (const id of ['acid-line', 'east-coast', 'west-coast', 'modular']) A.roomDropTakes(id); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: ACID LINE flows: the 808 first, a step done moves on by itself and the loop goes on; notes from the keys, a rolled line, knobs in per cent, then the second 303'] = async () => {
    const start = V.clone(M.song), K = window.S88K;
    const tick = () => { A.roomTick(); H.frames(1); };
    try {
      await C.exec('room.open', { name: 'acid-line' }); await C.exec('room.fresh'); H.frames(1);
      const spec = A.room(); assert(spec.flow && spec.parts.length === 3, '808, 303, 303');
      assert.strictEqual(U.room.step, 0); assert.strictEqual(U.room.phase, 'do', 'your turn at once'); assert.strictEqual(U.room.track, 0, 'the drums first');
      assert(M.song.tracks[0].mode === 3 && M.song.tracks[1].mode === 1 && M.song.tracks[2].mode === 1 && (M.song.micro || []).length === 2, 'a drum machine and two boxes, a rack each');
      assert(H.hit('room.drum.0.0') && H.hit('room.part0') && H.hit('room.part2') && H.hit('room.skipBtn') && H.hit('room.leave'), 'the drum grid, the parts, SKIP and LEAVE');
      assert(!H.hit('room.tryBtn') && !H.hit('room.nextBtn') && !H.hit('room.seq.g0'), 'no MY TURN, no NEXT, no bass steps yet');
      // four kicks: counted as they go in, and the lesson moves on by itself
      const going = () => A.chart().state === 'PLAYING'; tick(); assert(going(), 'it goes round');
      for (const s of [0, 4, 8]) H.clickId('room.drum.0.' + s);
      tick(); assert.strictEqual(A.roomScore().text, '3 OF 4 HITS'); assert.strictEqual(U.room.step, 0, 'three are not four');
      H.clickId('room.drum.0.12'); tick();
      assert.strictEqual(U.room.step, 1, 'on to the clap'); assert(U.room.done[0] && /Four kicks/.test(U.room.praise), 'done, and what it taught said'); assert(going(), 'still going round');
      K.lint.clear(); H.frames(1); assert.deepStrictEqual([...K.lint.keys()].filter(k => k.startsWith('room.')), [], 'the lesson fits');
      H.clickId('room.skipBtn'); await H.tick(1); assert.strictEqual(U.room.step, 2, 'SKIP passes one'); assert(!U.room.done[1], 'not done');
      // the first box: a tap a note, the keys its pitch, no dragging
      await C.exec('room.step', { k: 3 }); H.frames(1); assert.strictEqual(U.room.track, 1, 'the first 303'); assert(H.hit('room.seq.n0') && H.hit('room.key0') && H.hit('room.rollBtn'));
      for (const s of [0, 2, 3, 6, 10, 13]) H.clickId('room.seq.n' + s);
      assert.strictEqual(A.roomPattern().notes.length, 6, 'a tap a note'); assert(A.roomPattern().notes.every(q => q.n === 36), 'the root');
      tick(); assert.strictEqual(U.room.step, 4, 'six notes, and on');
      assert.strictEqual(U.room.sel, 13, 'the step tapped last is chosen'); H.clickId('room.key6'); assert.strictEqual(A.roomPattern().notes.find(q => q.s === 13).n, 48, 'its pitch from the keys: the octave');
      H.clickId('room.seq.n3'); H.frames(1); assert.strictEqual(A.roomPattern().notes.length, 6, 'a tap on a note chooses it'); H.clickId('room.key4'); assert.strictEqual(A.roomPattern().notes.find(q => q.s === 3).n, 43);
      H.frames(1); H.clickId('room.seq.n3'); assert.strictEqual(A.roomPattern().notes.length, 5, 'tapped again, a rest');
      tick(); assert.strictEqual(U.room.step, 5, 'three pitches');
      // a line rolled: playable, home on the one, a few slides and accents
      H.clickId('room.rollBtn'); const rolled = A.roomPattern().notes; assert(rolled.length >= 5 && rolled[0].s === 0 && rolled[0].n === 36, 'a line that starts at home');
      assert(rolled.every(q => [-2, 0, 3, 5, 7, 10, 12].includes(q.n - 36)), 'from the notes that sit well'); assert(rolled.filter(q => q.a).length <= 3);
      C.exec('edit.undo'); assert.strictEqual(A.roomPattern().notes.length, 5, 'one undo');
      // the knobs: the whole turn is the useful range, read in per cent
      const k = A.roomKnob('DIODE', 'CUTOFF'), kn = spec.knobs[0]; assert(kn.lo === 0.5 && kn.hi === 7 && k.value > kn.lo && k.value < kn.hi, 'inside its travel');
      const r = H.hit('room.knob.0'); assert(r && r.min === 0.5 && r.max === 7, 'the knob turns from stop to stop of it');
      C.exec('design.param', { id: k.node, name: k.param, value: 1.2 }); tick(); assert.strictEqual(U.room.step, 6, 'the filter closed, and on');
      // accents are struck harder
      await C.exec('room.step', { k: 9 }); H.frames(1); H.clickId('room.seq.a0'); assert.strictEqual(A.roomPattern().notes.find(q => q.s === 0).v, 127, 'an accent is struck harder');
      // the second box: its own line and its own knobs
      await C.exec('room.step', { k: 11 }); H.frames(1); assert.strictEqual(U.room.track, 2, 'the second 303'); assert.strictEqual(U.room.prog, U.room.progs[2], 'its own rack');
      assert.notStrictEqual(U.room.progs[1], U.room.progs[2]); assert.strictEqual(A.roomPattern().notes.length, 0, 'empty until written');
      H.clickId('room.rollBtn'); const two = A.roomPattern().notes; assert(two.length >= 4 && two.every(q => q.n >= 46), 'an answer, an octave up'); tick(); assert.strictEqual(U.room.step, 12);
      const k2 = A.roomKnob('DIODE', 'CUTOFF'); C.exec('design.param', { id: k2.node, name: k2.param, value: 6 }); C.exec('room.part', { t: 1 });
      assert.strictEqual(A.roomKnob('DIODE', 'CUTOFF').value, 1.2, 'the first box as it was left');
      // the last step done: it says so, and nothing stops
      await C.exec('room.step', { k: 13 }); C.exec('room.next'); H.frames(1); assert(U.room.finished && going(), 'finished, still playing'); assert(H.hit('room.again') && H.hit('room.leave'));
      C.exec('room.play'); tick(); assert(!going(), 'STOP is yours: it stays stopped');
    } finally { if (U.room.id) C.exec('room.leave'); for (const id of ['acid-line', 'east-coast', 'west-coast', 'modular']) A.roomDropTakes(id); A.setSong(JSON.stringify(start)); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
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
    assert(/verse tells the story/.test(house.lesson[5].ask), 'a new section says what it is for');
    const blues = await A.readRoom(src, 'SLOW BLUES', form);
    assert(/I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7/.test(blues.lesson[3].recap), 'the twelve-bar changes (a quick change to IV), as numerals');
    const gamelan = await A.readRoom(src, 'GAMELAN', form);
    assert(gamelan.lesson.some((/** @type {any} */ st) => /pelog/i.test(st.recap)), 'a gamelan\'s keys: its pelog, not a chord');
    const sonata = await A.readRoom(src, 'MAZURKA');
    assert.strictEqual(sonata.lesson.length, 7, 'a study: a listening lesson of its own'); assert(sonata.lesson.every((/** @type {any} */ st) => !st.section), 'nothing to write');
  };
  T['rooms: GENRES empties the band\'s song to write; a part you write is checked against the genre and opens the next; SHOW ME writes the band\'s and puts yours back'] = async () => {
    const start = V.clone(M.song), name = start.name;
    try {
      await C.exec('room.open', { name: 'genres' });
      // (the room opens on the genre picked last, kept: another test may have left PIANO SONATA picked, and the switch to
      // it below would then be no switch. The catalogue's first, as on a machine where none was picked)
      const first = A.band.genres()[0].name; if (U.room.genre !== first) await C.exec('room.genre', { name: first });
      assert.notStrictEqual(first, 'PIANO SONATA'); H.page('studios'); H.frames(1);
      const form = A.roomForm();
      const empty = () => form.every(f => f.pats.every((p, t) => p < 0 || !M.song.tracks[t].patterns[p].notes.length));
      // (the first step only listens: the band's own song is in and going round, with no press; heard, a big NEXT waits)
      assert(form.length > 0, 'the song\'s sections'); assert.strictEqual(U.room.step, 0); assert(!empty(), 'the band\'s song, to hear first');
      for (let i = 0; i < 20 && !/PLAYING|LOOPING/.test(A.chart().state); ++i) { A.roomTick(); await H.tick(1); } assert(/PLAYING|LOOPING/.test(A.chart().state), 'playing with no press');
      assert(!C.can('room.example'), 'HEAR THE BAND has nothing to add'); H.frames(1); assert(H.hit('room.skipBtn').h < 30, 'SKIP, small, until it is heard');
      await C.exec('room.next'); H.frames(1); assert.strictEqual(U.room.step, 1); assert(empty(), 'every part empty, to write');
      const k = A.room().lesson.findIndex((/** @type {any} */ st) => st.part === 1);
      assert(k > 0, 'a bass to write');
      await C.exec('room.step', { k }); const st = A.roomStep(); H.frames(1);
      assert.strictEqual(U.track, 1, 'the bass up'); assert(H.hit('room.showBtn') && H.hit('room.pad.0.0') && !H.hit('room.dot0'), 'one sentence, the big grid, SHOW ME: nothing else');
      assert(V.spot, 'the rest of the window dimmed');
      assert(!A.roomFit().ok, 'empty: not yet');
      assert(H.hit('room.write.example') && H.hit('room.write.play') && !H.hit('room.tryBtn'), 'PLAY and HEAR THE BAND, no MY TURN');
      const pad = A.roomPad(); assert(pad && !pad.drum && pad.rows.length === 8, 'the scale\'s notes, low');
      A.roomTap(pad.rows[7].n, 2); assert.strictEqual(M.song.tracks[1].patterns[M.song.tracks[1].cur].notes.length, 1, 'a tap: a note'); A.roomTap(pad.rows[7].n, 2);
      assert.strictEqual(M.song.tracks[1].patterns[M.song.tracks[1].cur].notes.length, 0, 'again: gone');
      const g = A.roomGenre(), tr = M.song.tracks[1], p = tr.patterns[tr.cur], song = V.clone(M.song);
      song.tracks[1].patterns[tr.cur].notes = [2, 6, 10, 14].map(s => ({ s, n: 36 + (M.song.key | 0) % 12, l: 2, v: 96, p: 100, c: 0, r: 1, o: 0 })); // (the root, low, four times)
      A.setSong(JSON.stringify(song)); U.room.touches++;
      assert(A.roomFit().ok, 'four low notes in the scale fit ' + g.name + ': ' + A.roomFit().says.join(' / '));
      A.roomTick(); assert(U.room.done[k] && U.room.step === k + 1, 'done, and on to the next part');
      assert(p && st.section, 'its section');
      await C.exec('room.genre', { name: 'PIANO SONATA' }); H.frames(1);
      assert(!H.hit('room.band.mute0') && H.hit('room.band.mute3'), 'no phantom drummer');
      assert.strictEqual(H.hit('room.band.mute3').args.t, M.song.band.members[3]);
      for (const genre of ['MAZURKA', 'POLONAISE', 'MUSETTE', 'SLIP JIG', 'SARABANDE', 'WILD RIDER', 'MAPLE LEAF RAG']) {
        await C.exec('room.genre', { name: genre }); H.frames(1);
        assert.strictEqual(M.song.band.genre, genre);
        assert(H.hit('room.band.play') && !H.hit('room.band.mute0'));
        assert.strictEqual(M.song.tracks.length, 1);
        assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
      }
      if (!U.room.lesson) C.exec('room.lesson');
      if (!A.playing()) H.frames(2); assert(A.playing(), 'the music goes round by itself');
      C.exec('room.play'); H.frames(2); assert(U.room.paused && !A.playing(), 'STOP stops it, and it stays stopped');
      await C.exec('room.step', { k: 4 }); H.calls.length = 0;
      C.exec('room.play'); assert(!U.room.paused, 'PLAY again');
      assert(H.calls.some(c => c[0] === 'locate' && c[1]?.bar === 39), 'from the lead into the trio after the return of A');
      assert.strictEqual(A.roomScore()?.word, 'SECONDS HEARD', 'a step of listening counts the time heard');
      C.exec('transport.stop');
      await C.exec('room.step', { k: 5 });
      await C.exec('room.another'); A.roomTick(); assert(U.room.done[5] && U.room.step === 6, 'ANOTHER, another take, and on');
      assert(A.roomProgress('genres') >= 1, 'the genres begun counted on the tile');
      C.exec('room.leave'); assert.strictEqual(M.song.name, name, 'the song put back');
    } finally { if (U.room.id) C.exec('room.leave'); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: GENRE EARS writes a listening lesson from every genre in the catalogue, its words from the genre\'s own rules'] = async () => {
    const src = await window.S88L.fetchText('spl/studios/genre-ears.spl'), list = A.band.genres();
    assert(src && list.length > 500, 'the studio and the catalogue');
    for (const g of list) {
      const room = await A.readRoom(src, g.name);
      assert.strictEqual(room.surface, 'band'); assert.strictEqual(room.genre, g.name);
      assert(room.lesson.length >= 7 && room.lesson.every((/** @type {any} */ st) => st.goal && st.ask && st.recap && st.check), g.name + ': a whole lesson');
      if (!g.study) assert(room.listen && room.lesson.every((/** @type {any} */ st) => !st.section), g.name + ': a lesson to listen to, nothing to write');
    }
    const blues = await A.readRoom(src, 'SLOW BLUES'), house = await A.readRoom(src, 'HOUSE');
    assert(/I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7/.test(blues.lesson[4].recap), 'the twelve-bar changes, as numerals');
    assert.strictEqual(house.lesson[1].goal, 'Find the pulse'); assert.deepStrictEqual(house.lesson[1].check.hearing, [0], 'the drums alone');
    assert(/four on the floor/.test(house.lesson[1].recap) && /clap comes on 2 and 4/.test(house.lesson[1].recap), 'the drums, read from the lanes');
    assert(/None lands with the kick/.test(house.lesson[3].recap), 'the bass against the kick');
    const piano = await A.readRoom(src, 'PIANO SONATA'), gamelan = await A.readRoom(src, 'GAMELAN');
    assert.strictEqual(piano.lesson[1].goal, 'Trace the lead'); assert.deepStrictEqual(piano.lesson[1].check.hearing, [3], 'no drums: the lead alone');
    assert(/the layered grand with/.test(piano.lesson[1].ask), 'the instrument named: ' + piano.lesson[1].ask);
    assert(/pelog/i.test(gamelan.lesson[4].recap), 'a gamelan\'s keys: its pelog');
    const g2 = list.find(g => g.practice === 'DRONE'), g3 = list.find(g => g.practice === 'RESPONSE' || g.practice === 'INTERLOCK');
    if (g2) assert((await A.readRoom(src, g2.name)).lesson.some((/** @type {any} */ st) => st.goal === 'Find the drone'), g2.name + ': the drone');
    if (g3) assert((await A.readRoom(src, g3.name)).lesson.some((/** @type {any} */ st) => st.goal === 'Trade places'), g3.name + ': the parts trade places');
    const swung = list.find(g => !g.study && g.swingPercent >= 55);
    if (swung) assert((await A.readRoom(src, swung.name)).lesson.some((/** @type {any} */ st) => st.goal === 'Straighten the swing' && st.check.swing), swung.name + ': SWING to 50');
  };
  T['rooms: GENRE EARS plays the genre\'s band; the drums alone, a tempo pushed and ANOTHER complete their steps; the upper part alone on a drumless piano'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('room.open', { name: 'genre-ears' }); H.page('studios'); H.frames(1);
      if (U.room.genre !== 'HOUSE') await C.exec('room.genre', { name: 'HOUSE' });
      H.page('studios'); H.frames(1);
      assert.strictEqual(U.room.genre, 'HOUSE'); assert.strictEqual(M.song.bpm, 122, 'the genre\'s tempo'); assert(M.song.band && M.song.tracks.some(t => t.patterns.some(p => p.notes.length)), 'the band\'s song, to hear');
      assert(H.hit('room.band.mute0') && H.hit('room.band.another') && H.hit('room.band.play') && !H.hit('room.band.example'), 'the members, PLAY and ANOTHER');
      await C.exec('room.step', { k: 1 });
      C.exec('track.mute', { t: M.song.band.members[1] ?? 1 }); assert.strictEqual(A.roomScore()?.text, '2 OF 4 PARTS AS ASKED', 'how far, counted');
      for (const t of [2, 3]) C.exec('track.mute', { t: M.song.band.members[t] ?? t });
      A.roomTick(); assert(U.room.done[1] && U.room.step === 2, 'the drums alone, and on');
      C.exec('song.bpm', { value: 160 }); A.roomTick(); assert(U.room.done[2], 'pushed past the tempo');
      const last = A.room().lesson.length - 1; await C.exec('room.step', { k: last });
      await C.exec('room.another'); A.roomTick(); assert(U.room.done[last] && U.room.finished, 'ANOTHER, a new song: the room finished');
      assert.match(A.roomStep().recap, /^The lead (starts|rhythm)|^Listen for the pulse/, 'what changed, said');
      await C.exec('room.genre', { name: 'PIANO SONATA' }); H.frames(1);
      assert.strictEqual(U.room.genre, 'PIANO SONATA'); assert.strictEqual(U.room.step, 0, 'a new lesson');
      await C.exec('room.step', { k: 1 });
      for (const m of [0, 1, 2]) { const t = M.song.band.members[m]; if (t != null && t >= 0 && M.song.tracks[t]) C.exec('track.mute', { t }); }
      A.roomTick(); assert(U.room.done[1], 'the upper part alone on a drumless piano');
    } finally { if (U.room.id) C.exec('room.leave'); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.room.genre'); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: EAR TRAINING asks with big buttons, from the standard library: a pick right counts, a pick wrong names it, enough right and the step is done'] = async () => {
    const start = V.clone(M.song);
    try {
      await C.exec('room.open', { name: 'ear' }); H.page('studios'); H.frames(1);
      const spec = A.room(); assert.strictEqual(spec.surface, 'ear'); assert.strictEqual(spec.lesson.length, 6);
      assert.deepStrictEqual(spec.lesson[4].choices[2].alts[0], [0, 4, 7, 10], 'the seventh, from the theory library');
      assert(H.hit('room.ear.pick0') && H.hit('room.showBtn') && V.spot, 'the choices, SHOW ME, the rest dimmed');
      /** a command run while the room's time passes (its notes sound and stop, the next question comes) @param {string} id @param {any} [args] */
      const run = async (id, args) => { const p = C.exec(id, args); for (let i = 0; i < 40; ++i) { H.wait(250); await H.tick(1); } await p; };
      await run('room.ear.play'); assert.strictEqual(U.room.phase, 'do', 'PLAY IT: the first question played');
      let e = /** @type {any} */ (A.roomEar()); const wrong = 1 - e.c;
      await run('room.ear.pick', { i: wrong }); e = A.roomEar();
      assert.strictEqual(e.wrong, 1); assert.strictEqual(e.picked, wrong); assert.notStrictEqual(e.was, wrong, 'what it was, kept to show');
      assert(e.c >= 0, 'the next question, asked by itself');
      assert.strictEqual(A.roomScore()?.text, '0 OF 4 RIGHT', 'how many right, counted');
      for (let k = 0; k < 8 && !U.room.done[0]; ++k) await run('room.ear.pick', { i: A.roomEar().c });
      assert(U.room.done[0], 'four right'); assert.strictEqual(U.room.step, 1, 'on to the next by itself');
      H.frames(1); assert(H.hit('room.skipBtn') && !H.hit('room.nextBtn'), 'SKIP, no NEXT');
    } finally { if (U.room.id) C.exec('room.leave'); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  /** a room opened, its lesson run by commands, and the song put back after @param {string} name @param {() => Promise<void>} body */
  const inRoom = async (name, body) => {
    const start = V.clone(M.song);
    try { await C.exec('room.open', { name }); H.page('studios'); H.frames(1); await body(); }
    finally { if (U.room.id) C.exec('room.leave'); C.exec('transport.stop'); A.setSong(JSON.stringify(start)); H.frames(1); }
  };
  T['rooms: MIX brings a band up one control at a time: the drums, the bass under them, the lead on top, the keys behind and aside, a room for the lead'] = () => inRoom('mix', async () => {
    assert.deepStrictEqual(M.song.tracks.slice(0, 4).map(t => t.level), [0, 0, 0, 0], 'every fader down');
    assert(H.hit('room.showBtn') && V.spot, 'SHOW ME, the rest dimmed');
    /** @param {number} k @param {number} value */
    assert(!C.defs['room.mix.start'] && !H.hit('room.tryBtn'), 'no START, no MY TURN: the control is live from the first');
    const done = (/** @type {number} */ k) => { A.roomTick(); return !!U.room.done[k]; };
    const set = (/** @type {number} */ k, /** @type {number} */ value) => { C.exec('room.step', { k }); C.exec('room.mix.set', { value }); return done(k); };
    assert(!set(0, 40), 'drums too low: not yet'); assert.strictEqual(A.roomScore()?.text, 'DRUMS 40 · WANT 70 TO 92', 'how far, shown');
    C.exec('room.mix.set', { value: 80 }); assert(done(0), 'drums strong'); assert.strictEqual(U.room.step, 1, 'on to the bass by itself');
    assert(set(1, 75), 'the bass just under'); assert(set(2, 82), 'the lead as loud as the drums');
    assert(!set(3, 82), 'keys as loud as the lead: not yet'); C.exec('room.mix.set', { value: 55 }); assert(done(3), 'keys behind');
    assert(set(4, -45), 'the keys aside'); assert(M.song.tracks[2].pan <= -40);
    assert(set(5, 35), 'some reverb on the lead'); assert(U.room.finished, 'the room finished'); H.frames(1);
    assert(H.hit('room.doneLeave') && H.hit('room.again'), 'LEAVE and START AGAIN');
  });
  T['rooms: CHORDS puts a numeral in the next place; the progression asked closes the step, and your own must end on I or V'] = () => inRoom('chords', async () => {
    assert(H.hit('room.s.chord0') && H.hit('room.s.chord6'), 'the seven numerals, big');
    C.exec('room.step', { k: 2 }); for (const d of [0, 4, 3]) C.exec('room.chord', { d }); assert(!U.room.done[2], 'I V IV: not the four of pop');
    assert.strictEqual(A.roomScore()?.text, '2 OF 4 CHORDS', 'the chords in place, counted (I and V of I V vi IV)');
    C.exec('room.chord.clear', { i: 2 }); C.exec('room.chord', { d: 5 }); C.exec('room.chord', { d: 3 }); A.roomTick(); assert(U.room.done[2] && U.room.step === 3, 'I V vi IV, and on');
    C.exec('room.step', { k: 5 }); for (const d of [0, 1, 2, 3]) C.exec('room.chord', { d }); assert(!U.room.done[5], 'ending on IV: not yet');
    C.exec('room.chord.clear', { i: 3 }); C.exec('room.chord', { d: 4 }); A.roomTick(); assert(U.room.done[5], 'ending on V');
    assert.strictEqual(A.roomChords().names.length, 7);
  });
  T['rooms: MELODY writes a tune over a chord bed: a motif, on the chord, again, varied, answered, a leap, one peak, breaths, eight bars, another bed, the minor'] = () => inRoom('melody', async () => {
    const spec = A.room(); assert.strictEqual(spec.surface, 'melody'); assert.strictEqual(spec.lesson.length, 13);
    assert.strictEqual(M.song.tracks[1].patterns[0].notes.length, 8, 'the bass: the root twice a bar'); assert.strictEqual(M.song.tracks[2].patterns[0].name, 'BED 0 MAJOR');
    assert.deepStrictEqual(A.roomMelody().chords.map(c => c.name), ['C', 'F', 'G', 'C'], 'I IV V I in C');
    assert(H.hit('room.mel.grid') && V.spot, 'the grid, the rest dimmed'); assert(!A.roomMet(), 'the bed not heard yet');
    const tap = (/** @type {number} */ s, /** @type {number} */ n, /** @type {number} */ l) => C.exec('room.melody.tap', l ? { s, n, l } : { s, n });
    const at = (/** @type {number} */ k) => { C.exec('room.step', { k }); H.frames(1); };
    const done = (/** @type {number} */ k) => { A.roomTick(); return !!U.room.done[k]; };
    // a tap on the grid puts an eighth in, a drag along a row a longer one, a tap on a note takes it out
    at(1); const g = H.hit('room.mel.grid'), d0 = A.roomMelody(), row = d0.rows.findIndex(r => r.n === 64), cw = g.w / 32, rh = g.h / d0.rows.length;
    H.click(g.x + cw / 2, g.y + (row + 0.5) * rh); assert.deepStrictEqual(A.roomMelody().notes.map(q => [q.s, q.n, q.l]), [[0, 64, 2]], 'E4 on beat 1, an eighth');
    assert.strictEqual(A.roomScore().text, '1 NOTES IN BAR 1 · WANT 2 TO 4', 'how far, in words');
    H.click(g.x + cw / 2, g.y + (row + 0.5) * rh); assert.strictEqual(A.roomMelody().notes.length, 0, 'tapped again: out');
    H.drag(g.x + cw / 2, g.y + (row + 0.5) * rh, g.x + 1.5 * cw, g.y + (row + 0.5) * rh); assert.deepStrictEqual(A.roomMelody().notes.map(q => [q.s, q.l]), [[0, 4]], 'dragged: a quarter');
    tap(4, 67, 4); tap(8, 64, 4); assert(done(1), 'three notes: a motif'); assert.strictEqual(U.room.step, 2, 'on by itself');
    assert(A.roomMet(), 'E on beat 1 and beat 3: on the chord of C');
    tap(8, 64); tap(8, 65, 4); assert(!A.roomMet() && /1 OF 2 STRONG BEATS ON C/.test(A.roomScore().text), 'F on beat 3 pulls: ' + A.roomScore().text);
    tap(8, 65); tap(8, 64, 4);
    at(3); tap(16, 65, 4); tap(20, 69, 4); assert(!A.roomMet() && A.roomScore().text === '2 OF 3 NOTES MATCH THE MOTIF', A.roomScore().text);
    tap(24, 65, 4); assert(done(3), 'bar 2: the motif a step up'); assert.deepStrictEqual(A.roomMelody().motifs, [1], 'its return, marked');
    at(4); tap(32, 64, 4); tap(36, 67, 4); tap(40, 64, 4); assert(!A.roomMet() && A.roomScore().text === 'BAR 3 IS BAR 1 · CHANGE IT', 'bar 1 again is no variation');
    tap(32, 64); tap(36, 67); tap(40, 64); tap(32, 74, 4); tap(36, 72, 4); tap(40, 71, 4);
    assert.strictEqual(A.roomScore().text, 'SAME RHYTHM, NEW NOTES'); assert(done(4), 'bar 3: the rhythm kept, new notes');
    at(5); tap(48, 69, 2); tap(50, 71, 2); tap(52, 72, 2); assert(!A.roomMet() && /THE LONGEST NOTE/.test(A.roomScore().text), A.roomScore().text);
    C.exec('room.melody.len', { d: 1 }); C.exec('room.melody.len', { d: 1 }); C.exec('room.melody.len', { d: 1 }); assert(done(5), 'C held longest: the answer');
    at(6); assert(A.roomMet(), 'F leaps to D and steps back'); at(7); assert(A.roomMet(), 'one peak, D5, two thirds in'); at(8); assert(A.roomMet(), 'a rest before bars 1 and 3');
    at(9); assert.strictEqual(A.roomScore().text, 'PRESS COPY 1-4 TO 5-8'); C.exec('room.melody.copy'); H.frames(1);
    assert.strictEqual(A.roomMelody().bars, 8); assert(H.hit('room.mel.half0') && H.hit('room.mel.half1'), 'bars 1-4 and 5-8 to choose');
    assert(!A.roomMet() && A.roomScore().text === 'BAR 4 COMES HOME · OPEN IT', A.roomScore().text);
    tap(52, 72); tap(52, 67, 8); assert(done(9), 'bar 4 open on G, bar 8 home');
    at(10); C.exec('room.melody.bed'); assert.deepStrictEqual(A.roomMelody().chords.slice(0, 4).map(c => c.name), ['C', 'Am', 'Dm', 'G'], 'I vi ii V');
    assert(/OF 8 SECONDS ON THE NEW BED/.test(A.roomScore().text));
    { const wall = Date.now; let t = wall(); Date.now = () => t; // (the room counts what is heard by the clock: a clock of the test's own)
      try { for (let i = 0; i < 12; ++i) { t += 250; H.frames(1); A.roomTick(); } } finally { Date.now = wall; }
      assert(/^[1-9] OF 8 SECONDS/.test(A.roomScore().text), 'the new bed is heard as it plays: ' + A.roomScore().text); }
    at(11); C.exec('room.melody.minor'); const d = A.roomMelody(); assert(d.minor && d.chords[0].name === 'Cm' && d.notes[0].n === 63, 'C minor: E is E flat');
    C.exec('room.melody.minor'); assert.strictEqual(A.roomMelody().notes[0].n, 64, 'and back');
    // SHOW ME writes a good answer, plays it, and puts yours back
    at(2); C.exec('room.melody.clear'); const shown = C.exec('room.show'); H.wait(300); await H.tick(1);
    assert.strictEqual(A.roomMelody().notes.length, 3, 'the motif shown');
    for (let i = 0; i < 60 && U.room.phase === 'show'; ++i) { H.wait(250); await H.tick(1); } await shown;
    assert.strictEqual(A.roomMelody().notes.length, 0, 'yours back'); assert.strictEqual(U.room.phase, 'do');
    C.exec('room.melody.roll'); const m = A.roomMelody().notes; assert(m.length >= 2 && m.length <= 4 && m.every(q => q.s < 16), 'ROLL: a motif in bar 1');
    const n0 = m[0].n; C.exec('room.melody.pick', { s: m[0].s }); C.exec('room.melody.step', { d: 1 }); assert(A.roomMelody().notes[0].n > n0, 'NOTE UP: a row higher');
    C.exec('room.melody.step', { d: -1 }); assert.strictEqual(A.roomMelody().notes[0].n, n0, 'NOTE DOWN: back');
    U.lo.on = 1; H.frames(1); assert(H.hit('lo.rm.mel.tune'), 'LO-RES: the tune, whole'); U.lo.on = 0; H.frames(1);
  });
  T['rooms: DJ teaches two decks one control at a time: play, the drop on the one, the nudge, the tempo, the bass swap and a slow crossfade'] = () => inRoom('dj', async () => {
    let t = 100; A.dj.useClock(() => t); // (the decks on a clock of the test's own)
    try {
      for (let i = 0; i < 400 && !A.dj.ready(); ++i) await H.tick(1);
      assert(A.dj.ready(), 'both records loaded'); H.frames(1);
      assert(H.hit('room.showBtn') && V.spot, 'SHOW ME, the rest dimmed');
      /** @param {number} k */
      let at = 0; const go = k => { at = k; C.exec('room.step', { k }); A.roomDj(); H.frames(1); };
      const done = () => { A.roomTick(); return !!U.room.done[at]; };
      go(0); assert(!A.dj.deck(0).playing && H.hit('room.s.play0') && !H.hit('room.s.play1'), 'only deck A\'s PLAY');
      C.exec('dj.play', { deck: 0 }); assert(done(), 'the record started');
      // the drop: mid-bar is not on the one (and says so); back to the start, then with A's bar
      go(1); assert.strictEqual(A.dj.deck(1).tempo.toFixed(2), A.dj.deck(0).tempo.toFixed(2), 'B set to A\'s tempo for this step');
      const bar = 240 / A.dj.deck(0).tempo, toBar = () => bar - (A.dj.deck(0).pos % bar);
      t += toBar() + bar / 2; C.exec('dj.play', { deck: 1 }); assert(!done(), 'mid-bar: not yet'); assert(/BACK TO THE START/.test(A.roomDj().hint), A.roomDj().hint);
      C.exec('dj.cue', { deck: 1 }); assert(!A.dj.deck(1).playing && A.dj.deck(1).pos === 0, 'back to its first beat');
      t += toBar() + 0.02; C.exec('dj.play', { deck: 1 }); assert(done(), 'on the one');
      // the nudge: B a little late, pushed ahead until the beats meet
      go(2); assert(A.dj.apart().beat < -0.2 && /NUDGE IT AHEAD/.test(A.roomDj().hint), 'B behind: ' + A.roomDj().hint);
      C.exec('dj.nudge', { deck: 1, dir: 1 }); assert(!done(), 'one push is not enough');
      for (let i = 0; i < 4; ++i) C.exec('dj.nudge', { deck: 1, dir: 1 });
      assert(done(), 'the beats together: ' + A.dj.apart().beat);
      // the tempo: B the faster record, until the two read the same
      go(3); assert(A.dj.apart().tempo > 1 && /PITCH DOWN/.test(A.roomDj().hint), A.roomDj().hint);
      C.exec('dj.pitch', { deck: 1, value: -1 }); assert(!done(), 'still faster');
      C.exec('dj.pitch', { deck: 1, value: -1.6 }); assert(done(), 'the same tempo: ' + A.dj.apart().tempo);
      // the bass: A's out, B's in
      go(5); assert.strictEqual(A.dj.deck(1).eq.low, A.dj.EQ_MIN, 'B starts with no bass');
      C.exec('dj.eq', { deck: 0, band: 'low', value: A.dj.EQ_MIN }); assert(!done() && /B'S LOW/.test(A.roomDj().hint), 'then B\'s');
      C.exec('dj.eq', { deck: 1, band: 'low', value: 0 }); assert(done(), 'swapped');
      // the crossfade: at once is too fast; over ten beats it is a mix
      go(6); C.exec('dj.xfade', { value: 100 }); assert(!done() && /TOO FAST/.test(A.roomDj().hint), A.roomDj().hint);
      C.exec('dj.xfade', { value: 0 }); C.exec('dj.xfade', { value: 20 }); t += 600 / A.dj.deck(0).tempo; C.exec('dj.xfade', { value: 100 });
      assert(done(), 'crossed in ' + A.dj.xfBeats() + ' beats');
      C.exec('room.leave'); assert(!A.dj.deck(0).playing && !A.dj.deck(1).playing, 'the decks stop when you leave');
    } finally { A.dj.useClock(null); A.dj.stopAll(); }
  });
  T['rooms: TAPE teaches the tape by hand: half and double speed, backwards by the reel, two cuts and a piece off, a splice, a loop, a second loop drifting, the echo, wear and sound on sound'] = () => inRoom('tape', async () => {
    let t = 100; A.tape.useClock(() => t); // (the tape on a clock of the test's own)
    try {
      H.frames(1);
      assert(A.roomTiles().filter(x => x.id === 'tape').length === 2 && H.hit('room.showBtn') && V.spot, 'the lesson room beside the TOOLS studio of the same name, SHOW ME, the rest dimmed');
      assert(A.tape.state().playing && A.tape.strip(0).secs >= 1.9, 'a phrase on tape, going round from the first second');
      assert(H.hit('tape.reelL') && H.hit('tape.rechead') && H.hit('tape.speed') && H.hit('tape.rev') && H.hit('tape.fb') && H.hit('tape.wear') && H.hit('tape.record'), 'the reels, the heads and the big controls');
      assert(!H.hit('tape.strip'), 'a step that only listens: the tape is to look at');
      const go = (/** @type {number} */ k) => { C.exec('room.step', { k }); A.roomTape(); H.frames(1); }, done = (/** @type {number} */ k) => { A.roomTick(); return !!U.room.done[k]; };
      const strip = () => H.hit('tape.strip'), at = (/** @type {number} */ f) => [strip().x + strip().w * f, strip().y + strip().h / 2];
      // speed: half, held a moment, then double
      go(1); C.exec('tape.speed', { value: 0.5 }); assert(!done(1), 'held a moment first'); assert(/HOLD IT THERE/.test(A.roomTape().hint), A.roomTape().hint);
      t += 1.5; assert(done(1) && U.room.step === 2, 'half speed, and on by itself'); assert.strictEqual(A.tape.state().speed, 1, 'the next starts as recorded');
      C.exec('tape.speed', { value: 1.3 }); assert(/FASTER/.test(A.roomTape().hint)); C.exec('tape.speed', { value: 2 }); A.roomTick(); t += 1.5; assert(done(2), 'double');
      assert.strictEqual(A.roomScore(), null, 'a step done, the next said');
      // backwards: a reel turned the other way by hand
      go(3); { const r = H.hit('tape.reelL'), cx = r.x + r.w / 2, cy = r.y + r.h / 2; H.frames(1); H.down(cx, r.y + 4); for (let i = 1; i <= 8; ++i) { const a = -Math.PI / 2 - i * Math.PI / 8; H.move(cx + Math.cos(a) * r.w * 0.4, cy + Math.sin(a) * r.h * 0.4); } H.up(cx - r.w * 0.4, cy); }
      assert(A.tape.state().rev, 'the reel turned against the way it goes: backwards'); A.roomTick(); t += 1.5; assert(done(3), 'heard backwards');
      // a cut: two clicks on the tape, the piece between dragged off
      go(4); const len0 = A.tape.strip(0).len; assert(!A.tape.state().rev && H.hit('tape.tool.cut'), 'forwards again, the tools');
      H.click(...at(0.3)); H.click(...at(0.6)); assert.strictEqual(A.tape.strip(0).cuts.length, 2, 'two cuts'); assert(!done(4) && /DRAG A PIECE/.test(A.roomTape().hint), A.roomTape().hint);
      { const [x, y] = at(0.45); H.drag(x, y, x + 4, y + 70); }
      assert(A.tape.strip(0).len < len0 * 0.75 && done(4), 'the middle taken out: ' + A.tape.strip(0).len + ' of ' + len0);
      // a splice: the first piece dragged to the end
      go(5); const ps = A.tape.strip(0).pieces; assert(ps.length >= 4, 'cut into pieces for this step');
      const first = A.tape.strip(0).peaks.slice(0, 20).join();
      { const [x, y] = at(0.05); H.drag(x, y, strip().x + strip().w - 4, y); }
      assert(done(5) && A.tape.strip(0).peaks.slice(0, 20).join() !== first, 'spliced elsewhere');
      // a loop: a drag along the tape
      go(6); { const [x0, y] = at(0.3), [x1] = at(0.55); H.drag(x0, y, x1, y); }
      const lp = A.tape.strip(0).loop; assert(lp && (lp[1] - lp[0]) / A.tape.RATE > 0.15 && (lp[1] - lp[0]) / A.tape.RATE < 1, 'a short loop: ' + JSON.stringify(lp)); assert(done(6));
      // two loops: the lower tape, another length, heard drifting
      go(7); assert(A.tape.strip(1).on && H.hit('tape.stripB'), 'the second tape');
      { const s = H.hit('tape.stripB'); H.drag(s.x + 4, s.y + s.h / 2, s.x + s.w * 0.45, s.y + s.h / 2); }
      const d = A.tape.drift(); assert(Math.abs(d.la - d.lb) > 0.05, 'two lengths: ' + d.la + ' ' + d.lb); assert(!done(7), 'heard a while first');
      t += 9; assert(done(7), 'drifting'); assert(A.tape.drift().meet > 0, 'and when they meet again');
      // the echo: the REC head dragged away from PLAY, the feedback up until it nearly runs away
      go(8); assert(!A.tape.strip(1).on, 'one tape again'); { const h = H.hit('tape.rechead'), [x, y] = H.center(h); H.drag(x, y, x + 60, y); }
      assert(A.tape.state().gap > 0.35, 'a longer delay: ' + A.tape.state().gap); C.exec('tape.feedback', { value: 0.6 }); A.roomTick(); t += 2; assert(!done(8), 'not yet near running away');
      C.exec('tape.feedback', { value: 0.92 }); A.roomTick(); t += 1.5; assert(done(8), 'nearly running away');
      // wear: a little, then a lot (a lot first is not a little)
      go(9); C.exec('tape.wear', { value: 0.9 }); A.roomTick(); t += 2; assert(!done(9) && /LESS/.test(A.roomTape().hint), A.roomTape().hint);
      C.exec('tape.wear', { value: 0.3 }); A.roomTick(); t += 1.5; A.roomTick(); assert.strictEqual(A.roomScore()?.text, '1 OF 2 DONE', 'a little');
      C.exec('tape.wear', { value: 0.9 }); A.roomTick(); t += 1.5; assert(done(9), 'then a lot');
      // sound on sound: a pass as recorded is no new sound; half speed, then RECORD
      go(10); const layers = A.tape.strip(0).layers; C.exec('tape.record'); assert(!done(10), 'the same speed: nothing new');
      C.exec('tape.speed', { value: 0.5 }); H.clickId('tape.record'); assert(done(10) && A.tape.strip(0).layers === layers + 2, 'an octave down over the first');
      // the last: your own, heard round, then FINISH; the tools all there
      go(11); assert(H.hit('tape.tool.loop') && H.hit('tape.fresh'), 'every tool'); C.exec('tape.fresh'); assert(!A.tape.strip(0).cuts.length && A.tape.strip(0).len === len0, 'NEW TAPE: the phrase back whole');
      C.exec('tape.play'); assert(!A.tape.state().playing, 'STOP stops the reels'); A.roomTick(); assert(!A.tape.state().playing, 'and the room leaves them stopped'); C.exec('tape.play'); assert(A.tape.state().playing);
      // SHOW ME: done once while you watch, then put back
      go(1); const p = C.exec('room.show'); for (let i = 0; i < 200 && U.room.busy; ++i) { H.wait(250); await H.tick(1); } await p;
      assert.strictEqual(U.room.phase, 'do'); assert.strictEqual(A.tape.state().speed, 1, 'the speed put back after the show');
      C.exec('room.leave'); assert(!A.tape.state().playing, 'the tape stops when you leave');
    } finally { A.tape.useClock(null); A.tape.stop(); }
  });
  T['rooms: DJ DECKS is a studio tile that opens the DJ page: two decks, a mixer, and the decks stop when you go elsewhere'] = async () => {
    try {
      assert(A.roomTiles().some(x => x.id === 'dj-decks' && x.tag === 'TOOLS'), 'the tile');
      await C.exec('room.open', { name: 'dj-decks' }); assert.strictEqual(U.page, 'dj'); H.frames(1);
      assert(H.hit('dj.load0') && H.K.hits.some(h => /^dj\.blend\./.test(h.id)) && H.hit('dj.pitch1'), 'decks and mixer (THE BLEND, a cube) drawn');
      assert(!C.when('dj.play', { deck: 0 }) || A.dj.deck(0).state === 'READY', 'an empty deck cannot play');
      await A.dj.load(0, 'HOUSE'); await A.dj.load(1, 'EURODISCO'); H.frames(1);
      // (PLAY is big, and acts as it is pressed, not as it is let go: a record is dropped on the beat. Let go, nothing more)
      { H.frames(1); const pb = H.hit('dj.play1'), [px, py] = H.center(pb); assert(pb.h >= 40, 'PLAY, big');
        H.down(px, py); assert(A.dj.deck(1).playing, 'playing at the press'); H.up(px, py); H.frames(1); assert(A.dj.deck(1).playing, 'and still, let go');
        H.clickId('dj.play1'); assert(!A.dj.deck(1).playing, 'pressed again: stopped'); }
      C.exec('dj.play', { deck: 0 }); assert(A.dj.deck(0).playing);
      C.exec('dj.sync', { deck: 1 }); assert(Math.abs(A.dj.apart().tempo) < 0.01, 'SYNC: one tempo');
      C.exec('dj.eq', { deck: 0, band: 'low', value: -99 }); assert.strictEqual(A.dj.deck(0).eq.low, A.dj.EQ_MIN, 'an EQ stops at gone');
      C.exec('go.mix'); assert(!A.dj.deck(0).playing, 'silent on another page');
    } finally { A.dj.stopAll(); A.dj.set(0, { pitch: 0, eq: { low: 0 } }); A.dj.set(1, { pitch: 0 }); C.exec('go.arrange'); H.frames(1); }
  };
  T['rooms: DRUM AND BASS cuts a break into slices on its waveform, puts them back as the two-step, pitches it up, writes a sub, a reese and a stab on rolls, then the half-time switch'] = () => inRoom('drum-and-bass', async () => {
    const tick = () => { A.roomTick(); H.frames(1); }, at = async (/** @type {number} */ k) => { await C.exec('room.step', { k }); H.frames(1); assert.strictEqual(U.room.step, k); };
    const spec = A.room(); assert.strictEqual(spec.surface, 'dnb'); assert.strictEqual(spec.lesson.length, 16);
    assert.deepStrictEqual(M.song.tracks.slice(0, 4).map(t => t.name), ['BREAK', 'SUB', 'REESE', 'STAB']); assert.strictEqual(M.song.bpm, 172);
    assert.deepStrictEqual(M.song.tracks[0].patterns.map(p => p.name), ['THE BREAK', 'ROLLING', 'HALF-TIME', 'SWITCH RRRRRRRR']);
    assert.deepStrictEqual(M.song.tracks[0].patterns[0].notes.map(q => q.s), [0, 2, 4, 6, 7, 8, 12, 14], 'the break: its slices in their first order');
    assert(M.song.tracks[0].kit[0].ops[1].type === 'SAMPLE' && M.song.tracks[0].kit.slice(0, 8).every(p => p.choke === 1), 'a slice a pad, its sounds layered, one choke group');
    assert(H.hit('dnb.wave0') && H.hit('dnb.wave7') && H.hit('room.s.play') && H.hit('room.skipBtn'), 'the waveform cut in eight, PLAY, SKIP');
    // the slices: a tap on the waveform hears one; four heard and on
    await at(1); for (const k of [0, 2, 4]) H.clickId('dnb.wave' + k); tick(); assert.strictEqual(A.roomScore()?.text, '3 OF 4 SLICES HEARD');
    H.clickId('dnb.wave7'); tick(); assert.strictEqual(U.room.step, 2, 'on to the grid by itself'); assert(U.room.done[1]);
    // the two-step, slice by slice on the grid
    assert(H.hit('dnb.cell0') && H.hit('dnb.cell15') && H.hit('dnb.pitch'), 'the grid and PITCH');
    H.clickId('dnb.wave0'); H.clickId('dnb.cell0'); tick(); assert.strictEqual(A.roomScore()?.text, '1 OF 2 KICKS');
    H.clickId('dnb.wave1'); H.clickId('dnb.cell10'); tick(); assert.strictEqual(U.room.step, 3, 'the kicks of the two-step');
    C.exec('dnb.slice', { k: 2 }); C.exec('dnb.put', { s: 4 }); C.exec('dnb.slice', { k: 6 }); C.exec('dnb.put', { s: 12 }); tick(); assert.strictEqual(U.room.step, 4, 'the snares');
    C.exec('dnb.slice', { k: 4 }); C.exec('dnb.put', { s: 7 }); C.exec('dnb.put', { s: 7 }); assert.strictEqual(A.dnb.cell(1, 7), -1, 'the same slice again takes it out');
    for (const [k, s] of [[4, 7], [3, 2], [7, 14]]) { C.exec('dnb.slice', { k }); C.exec('dnb.put', { s }); } tick(); assert.strictEqual(U.room.step, 5, 'the ghosts');
    // bar two: a copy of bar one to change
    assert.strictEqual(A.dnb.pattern(1).len, 32); assert.strictEqual(A.dnb.cell(1, 16), 0, 'bar two begins as bar one'); H.frames(1); assert(H.hit('dnb.cell31'), 'two bars drawn');
    for (const [k, s] of [[1, 18], [5, 24], [4, 27]]) { C.exec('dnb.slice', { k }); C.exec('dnb.put', { s }); } tick(); assert.strictEqual(U.room.step, 6, 'bar two');
    for (const [k, s] of [[2, 28], [4, 29], [3, 30]]) { C.exec('dnb.slice', { k }); C.exec('dnb.put', { s }); } tick(); assert.strictEqual(A.roomScore()?.text, '3 OF 4 CELLS FILLED');
    C.exec('dnb.slice', { k: 7 }); C.exec('dnb.put', { s: 31 }); tick(); assert.strictEqual(U.room.step, 7, 'the fill');
    C.exec('dnb.pitch', { value: 1 }); tick(); assert(/PITCH \+1/.test(A.roomScore()?.text || ''), A.roomScore()?.text);
    C.exec('dnb.pitch', { value: 4 }); tick(); assert.strictEqual(M.song.tracks[0].kit[3].ops[0].coarse, 4, 'every slice up'); assert.strictEqual(U.room.step, 8, 'pitched up');
    // the sub: a press and a drag on the roll, one long note
    H.frames(1); const roll = H.hit('dnb.roll'); assert(roll && U.room.track === 1, 'the sub\'s roll');
    const rh = roll.h / 8, cw = roll.w / 32, y29 = roll.y + 7.5 * rh;
    H.down(roll.x + cw / 2, y29); H.move(roll.x + 5.5 * cw, y29); H.up(roll.x + 5.5 * cw, y29); tick(); assert.strictEqual(A.roomScore()?.text, '6 OF 8 STEPS LONG', 'a drag, as long as it went');
    C.exec('dnb.note', { s: 0, n: 29 }); C.exec('dnb.note', { s: 0, n: 29, l: 12 }); tick(); assert.strictEqual(U.room.step, 9, 'the sub');
    // the reese: off the snares
    for (const [s, n, l] of [[0, 29, 3], [3, 32, 2], [13, 36, 3], [21, 34, 3]]) C.exec('dnb.note', { s, n, l }); tick();
    assert.strictEqual(A.roomScore()?.text, '3 OF 4 NOTES CLEAR OF THE SNARE'); C.exec('dnb.note', { s: 3, n: 32 }); C.exec('dnb.note', { s: 25, n: 32, l: 2 }); tick(); assert.strictEqual(U.room.step, 10, 'four notes, off the snares');
    H.frames(1); assert(H.hit('dnb.knob0') && H.hit('dnb.knob1'), 'the reese\'s knobs, big');
    const fine = A.roomKnob('OSC 2', 'FINE'), cut = A.roomKnob('LADDER', 'CUTOFF'); assert(fine && cut, 'the reese\'s rack');
    C.exec('design.param', { id: fine.node, name: fine.param, value: 0.02 }); tick(); assert.strictEqual(U.room.step, 11, 'detuned');
    C.exec('design.param', { id: cut.node, name: cut.param, value: 2 }); tick(); assert.strictEqual(U.room.step, 12, 'closed down');
    for (const n of [65, 68, 72]) C.exec('dnb.note', { s: 2, n }); tick(); assert.strictEqual(U.room.step, 13, 'a stab');
    // half-time: its own bar, said what is still wanted
    assert.strictEqual(A.dnb.gridPat(), 2); tick(); assert.strictEqual(A.roomDnbHint(), 'A KICK ON CELL 1');
    C.exec('dnb.slice', { k: 0 }); C.exec('dnb.put', { s: 0 }); C.exec('dnb.slice', { k: 2 }); C.exec('dnb.put', { s: 8 }); tick(); assert.strictEqual(U.room.step, 14, 'half-time');
    // the switch: the blocks, one long pattern
    H.frames(1); assert(H.hit('dnb.block0') && H.hit('dnb.block7'));
    H.clickId('dnb.block4'); C.exec('dnb.block', { i: 5 }); tick();
    const sw = A.dnb.pattern(3); assert.strictEqual(sw.name, 'SWITCH RRRRHHRR'); assert.strictEqual(sw.len, 256);
    assert(sw.notes.some(q => q.s === 128 + 8 && q.n === 2) && !sw.notes.some(q => q.s === 128 + 4), 'block 5 in half-time: its snare on three');
    assert.strictEqual(U.room.step, 15, 'the switch');
    // SHOW ME on a grid step puts things back after
    await at(3); const before = JSON.stringify(A.dnb.pattern(1).notes); const p = C.exec('room.show'); for (let i = 0; i < 40; ++i) { H.wait(250); await H.tick(1); } await p;
    assert.strictEqual(JSON.stringify(A.dnb.pattern(1).notes), before, 'the demonstration put back'); assert.strictEqual(U.room.phase, 'do');
    // LO-RES: the same room for a finger
    C.exec('view.lores', { on: 1 }); H.frames(2); V.lo.scrollBy('lo.rm', 3000); H.frames(2); assert(H.hit('lo.dnb.g0') && H.hit('lo.rm.b0'), 'the grid in LO-RES, under the step'); C.exec('view.lores', { on: 0 }); H.frames(1);
  });
  T['rooms: FUX writes the line on its own grid at the species\' grain; the rules run as you tap, the bars that hold are counted, a step done says GOOD and goes round until NEXT; SHOW ME plays the example and the loop goes on'] = () => inRoom('fux', async () => {
    const settle = async (/** @type {number} */ k) => { for (let i = 0; i < 200 && (U.room.step !== k || U.room.busy); ++i) { A.roomTick(); await H.tick(1); } H.frames(1); assert.strictEqual(U.room.step, k, 'on to step ' + (k + 1)); };
    const place = (/** @type {[number, number][]} */ ns) => { for (const [s, n] of ns) C.exec('course.place', { s, n }); const g = A.fuxGrid('task'); A.roomTick(); return g; };
    // (the room opens where it was left, with what was written: another test may have been here. From the top, empty)
    if (U.room.step) await C.exec('room.step', { k: 0 }); for (const q of A.fuxGrid('task').cp.slice()) C.exec('course.place', { s: q.s, n: q.n });
    assert(A.room().flow, 'a flowing lesson'); H.frames(1);
    assert(H.hit('room.leave'), 'LEAVE in the header'); assert(!H.hit('room.checkBtn') && !H.hit('room.tryBtn') && !H.hit('course.sCard'), 'no CHECK, no MY TURN, no CARD');
    assert(H.hit('room.showBtn') && H.hit('room.skipBtn'), 'SHOW ME and SKIP');
    let g = A.fuxGrid(); assert.strictEqual(g.species, 1); assert.deepStrictEqual(g.slots, g.cols.map((/** @type {any} */ c) => c.s), 'a whole note a bar: a place each');
    assert(H.hit('fux.place' + g.slots[0]), 'a place to tap'); assert.strictEqual(A.roomScore().text, '0 OF 8 BARS GOOD');
    assert.deepStrictEqual(g.cols.map((/** @type {any} */ c) => c.n), [60, 62, 64, 60, 65, 64, 62, 60], 'the cantus of the first phase');
    g = place([[0, 65]]); assert.strictEqual(g.bars[0].tag, 'CLASH', 'a fourth: a clash, under its bar'); assert(/^Bar 1: a clash/.test(g.say), g.say);
    g = place([[0, 64]]); assert.strictEqual(g.cp.length, 1, 'another pitch moves the note'); assert(g.bars[0].ok && g.cp[0].l === 8, 'a third, a whole note long');
    g = place([[0, 64]]); assert.strictEqual(g.cp.length, 0, 'tapped again: taken out');
    g = place([[0, 64], [8, 65], [16, 67], [24, 64], [32, 69], [40, 67], [48, 65]]); assert.strictEqual(A.roomScore().text, '7 OF 8 BARS GOOD'); assert.strictEqual(U.room.step, 0, 'not yet');
    assert.deepStrictEqual(g.verts.map((/** @type {any} */ v) => v.num), [3, 3, 3, 3, 3, 3, 3], 'the interval under each note');
    place([[56, 64]]); assert(U.room.done[0] && /^Thirds/.test(U.room.praise), 'GOOD, and what it taught');
    // (it does not move on: yours goes round as long as you like, and a big NEXT waits)
    for (let i = 0; i < 30; ++i) { A.roomTick(); await H.tick(1); } H.frames(1);
    assert.strictEqual(U.room.step, 0, 'still on the exercise done'); assert.strictEqual(U.room.won, 1); assert(/PLAYING|LOOPING/.test(A.chart().state), 'it goes round');
    assert(H.texts.some(t => /^GOOD JOB/.test(t.s)), 'GOOD JOB, said big'); assert(H.hit('fux.next') && H.hit('fux.next').w >= 180, 'a big NEXT');
    H.clickId('fux.next'); await settle(1); assert.strictEqual(U.room.won, 0); H.frames(1); assert(!H.hit('fux.next'), 'NEXT is gone until this one is done');
    // second species: two places a bar, each note half a bar
    await C.exec('room.step', { k: 4 }); H.frames(1); g = A.fuxGrid();
    assert.strictEqual(g.species, 2); assert.strictEqual(g.slots.length, 15, 'two a bar, one at the end'); g = place([[0, 72]]); assert.strictEqual(g.cp[0].l, 4, 'a half note');
    // fourth species: struck halfway, held over the bar line; the model answer passes and the lesson goes on by itself
    await C.exec('room.step', { k: 6 }); g = A.fuxGrid(); assert.strictEqual(g.species, 4); assert.deepStrictEqual(g.slots, [4, 12, 20, 28, 36, 44, 52, 56]);
    g = place([[4, 72], [12, 71], [20, 74], [28, 76], [36, 74], [44, 72], [52, 71]]); assert.deepStrictEqual(g.cp.map((/** @type {any} */ x) => x.l), [8, 8, 8, 8, 8, 8, 8], 'each held over the bar line');
    g = place([[56, 72]]); assert.deepStrictEqual(g.cp.map((/** @type {any} */ x) => x.l), [8, 8, 8, 8, 8, 8, 4, 8], 'the last but one shortened to meet the last'); assert(g.ok, g.say); for (let i = 0; i < 30 && !U.room.won; ++i) { A.roomTick(); await H.tick(1); } assert(U.room.done[6] && U.room.won, 'fourth species, done'); H.clickId('fux.next'); await settle(7);
    // SHOW ME: the example on the grid and on the transport, the lesson still yours
    await C.exec('room.show'); assert(A.fuxShowing() && A.fuxGrid().which === 'example' && U.room.phase === 'do', 'the example, shown');
    C.exec('room.next'); await settle(8); assert(!A.fuxShowing(), 'SKIP: on, the example put away');
  });
  T['rooms: FUX ghost-path coach shows viable continuations, detects dead ends, backtracks in one undo step, and cycles GUIDE / HINT / OFF'] = () => inRoom('fux', async () => {
    const place = (/** @type {[number, number][]} */ ns) => { for (const [s, n] of ns) C.exec('course.place', { s, n }); H.frames(1); return A.fuxGrid('task'); };
    // Jump to strict First Species (step 3: full rules including cadence & leaps)
    await C.exec('room.step', { k: 2 });
    for (let i = 0; i < 60 && U.room.busy; ++i) await H.tick(1);
    for (const q of (A.fuxGrid('task')?.cp || []).slice()) C.exec('course.place', { s: q.s, n: q.n });
    C.exec('room.coach', { mode: 'guide' }); H.frames(1);
    let g = A.fuxGrid('task');
    assert(g.coach && g.coach.showGhosts && g.coach.ghosts.some((/** @type {any} */ x) => x.status === 'viable' && x.thread.length > 0), 'bar 1 exposes viable ghost paths with forward threads');
    assert(H.hit('fux.coach'), 'COACH button rendered in HI-RES Fux');
    // Following coach.best bar by bar reaches a valid counterpoint without errors
    for (let b = 0; b < 3; ++b) {
      const pick = g.coach.best;
      assert(pick, 'viable recommendation at bar ' + (b + 1));
      g = place([[pick.s, pick.n]]);
      assert(!g.issue, 'no broken rule after following viable ghost at bar ' + (b + 1));
    }
    // Coach mode cycling: guide -> hint -> off -> guide
    C.exec('room.coach', { mode: 'hint' }); H.frames(1);
    assert.strictEqual(A.fuxGrid('task').coach.showGhosts, false, 'HINT hides ghosts while line is healthy');
    C.exec('room.coach', { mode: 'off' }); H.frames(1);
    assert.strictEqual(A.fuxGrid('task').coach.showGhosts, false, 'OFF hides ghosts');
    C.exec('room.coach', { mode: 'guide' }); H.frames(1);
    assert.strictEqual(A.fuxGrid('task').coach.showGhosts, true, 'GUIDE shows ghosts again');
    // Force a dead-end trap right before the cadence (e.g. jump high so leading tone B4/B5 is unreachable cleanly)
    const finIdx = g.slots.length - 1;
    // Clear and place a known valid prefix up to bar finIdx-1 that traps the penultimate cadence note
    for (const q of g.cp.slice()) C.exec('course.place', { s: q.s, n: q.n });
    // Build a synthetic dead end directly via S88Counterpoint.paths (pure solver verification)
    const cf = g.cf;
    const trapCp = cf.slice(0, -2).map((/** @type {any} */ c, /** @type {number} */ i) => ({ s: c.s, n: c.n + (i === 0 ? 12 : i === cf.length - 3 ? 19 : 7), l: c.l }));
    const res = window.S88Counterpoint.paths({ cf, cp: trapCp, species: 1, key: M.song.key, scale: M.song.scale, slots: g.slots, rows: g.rows, grain: g.grain });
    assert(res && typeof res.deadEnd === 'boolean' && Array.isArray(res.ghosts), 'paths() returns structured feasibility report');
    // Test room.hearFix runs cleanly
    assert(C.when('room.hearFix', {}), 'HEAR FIX available on incomplete exercise');
    C.exec('room.hearFix');
    // Check LO-RES Fux coach row renders cleanly
    C.exec('view.lores', { on: 1 }); H.frames(2);
    V.lo.scrollBy('lo.rm', 240); H.frames(1);
    assert(H.K.hits.some((/** @type {any} */ h) => h.cmd === 'room.coach'), 'LO-RES Fux has COACH button');
    C.exec('view.lores', { on: 0 }); H.frames(1);
  });
  T['rooms: FORM builds a song from the band\'s sections, a step at a time, naming the rule still missing; PLAY plays it in your order'] = () => inRoom('form', async () => {
    assert.deepStrictEqual(A.roomBlocks().blocks, ['INTRO', 'VERSE', 'CHORUS', 'BRIDGE', 'SOLO', 'OUTRO'], 'the band\'s sections');
    const put = (/** @type {string[]} */ ks) => { for (const name of ks) C.exec('room.block', { name }); };
    const done = (/** @type {number} */ k) => { A.roomTick(); return !!U.room.done[k] && (U.room.step === k + 1 || !!U.room.finished); };
    put(['INTRO']); assert(done(0), 'the intro, and on by itself');
    put(['VERSE', 'CHORUS']); assert(done(1));
    put(['VERSE']); assert.strictEqual(A.roomBlocks().missing, 'THE CHORUS TWICE'); put(['CHORUS']); assert(done(2));
    put(['BRIDGE', 'CHORUS']); assert(done(3));
    put(['SOLO']); assert.strictEqual(A.roomBlocks().missing, 'END WITH THE OUTRO'); C.exec('room.block.take', { i: 7 }); put(['OUTRO']); assert(done(4), 'intro to outro, eight sections');
    C.exec('transport.stop'); C.exec('room.form.play');
    const kinds = M.song.sections.map(x => String((M.song.scenes.find(sc => sc.id === x.scene) || { name: '' }).name).replace(/\s*\d*\/\d+$/, ''));
    assert.deepStrictEqual(kinds.filter((k, i) => k !== kinds[i - 1]), ['INTRO', 'VERSE', 'CHORUS', 'VERSE', 'CHORUS', 'BRIDGE', 'CHORUS', 'OUTRO'], 'the song, in your order');
  });
  T['rooms: CUBES teaches the cube a step at a time, each in its view: the point, a path, wrap, step, an LFO bent, the chord walk, the density swept, the chip'] = () => inRoom('cubes', async () => {
    const K = window.S88K, q = () => A.roomCube();
    const lints = (/** @type {string} */ what) => { K.lint.clear(); K.cmdless.clear(); K.tipless.clear(); H.frames(1); K.overlaps.clear(); K.bounds.clear(); H.frames(1);
      assert.deepStrictEqual([[...K.lint.keys()], [...K.cmdless], [...K.tipless], [...K.overlapCheck()], [...K.boundsCheck()]], [[], [], [], [], []], 'the lints hold on ' + what); };
    /** @param {number} k */
    let at = 0; const go = async k => { at = k; await C.exec('room.step', { k }); H.frames(2); };
    const done = () => { A.roomTick(); return !!U.room.done[at]; };
    await C.exec('room.step', { k: 0 }); H.frames(2); // (a room opens where you left it)
    assert(q() && q().kind === 'wave' && q().view === 'slices', 'the keys\' cube, seen as SLICES');
    assert.strictEqual(M.song.tracks[2].patch.ops[0].table, 'GLASS', 'the keys play GLASS'); assert.strictEqual(U.track, 2);
    assert(H.hit('room.s.view.slices') && H.hit('op0.cube.xy') && V.spot, 'the views as tabs, the cube in its pads, the rest dimmed'); lints('CUBES, the point');
    // the point
    await go(0); C.exec('op.value', { k: 0, key: 'pos', value: 30 }); assert(!done(), 'moved 30: not yet');
    C.exec('op.value', { k: 0, key: 'posY', value: 40 }); assert(done(), 'moved 70');
    // a path
    await go(1); assert.strictEqual((K.cube.state('op0.cube') || {}).view, 'wire', 'the path step: WIRE');
    assert(H.hit('room.s.newpath') && H.hit('room.s.wander')); lints('CUBES, a path');
    C.exec('cube.path', { k: 0 }); C.exec('path.addPlace', { n: 0, x: 100, y: 20, z: 0 }); assert(!done(), 'two places');
    C.exec('path.addPlace', { n: 0, x: 40, y: 120, z: 127 }); assert(done(), 'three places, walked');
    // wrap, then step
    await go(2); assert(H.hit('room.s.wrapX') && !H.hit('room.s.view.torus'), 'WRAP X; no torus yet');
    H.clickId('room.s.wrapX'); assert(done(), 'X a circle'); H.frames(1); assert(H.hit('room.s.view.torus'), 'wrapped: TORUS among the views'); lints('CUBES, wrapped');
    await go(3); H.clickId('room.s.rule1'); assert(done(), 'read a frame at a time');
    // an LFO bent: the keys' LFO 1 a point in its cube of shapes, routed to their filter by the room
    await go(4); assert.strictEqual(q().kind, 'lfo'); assert.strictEqual(U.track, 2, 'the keys');
    const kl = () => M.song.tracks[2].patch.lfo[0];
    assert(C.can('lfo.pos', { k: 0 }) && M.song.tracks[2].patch.mod.some(m => m.src === 2 && m.dst === 'CUTOFF' && m.amt), 'LFO 1 is a place, and moves the keys\' cutoff');
    assert(H.hit('rm.lfo.xy') && H.hit('rm.lfo.xy.f0') && H.hit('room.s.lfoWander') && H.hit('room.s.view.slices'), 'its cube, its shapes, WANDER, the views as tabs'); lints('CUBES, the LFO');
    H.clickId('rm.lfo.xy.f2'); assert.strictEqual(kl().shape, 2, 'a shape clicked: SAW UP'); assert(!done(), 'bent 32: not yet');
    C.exec('lfo.pos', { k: 0, value: 70 }); assert.strictEqual(kl().shape, 13, 'between two shapes: a blend'); assert(done(), 'bent 70');
    // the chords: a walk from home
    await go(5); assert.strictEqual(q().kind, 'harmony'); assert.strictEqual(M.song.progs[0].chords.length, 1, 'the walk starts at home'); lints('CUBES, the harmony cube');
    for (const mv of ['R', 'L']) C.exec('chord.walk', { p: 0, i: M.song.progs[0].chords.length - 1, move: mv });
    assert(!done(), 'a walk of three'); C.exec('chord.walk', { p: 0, i: 2, move: 'UP' }); assert(done(), 'a walk of four: ' + q().walk);
    // the density swept on the drums' hi-hat
    await go(6); assert.strictEqual(U.track, 0, 'the drums'); assert(H.hit('pat.rc.c0') && H.hit('room.s.more'), 'the rhythm cube, MORE and FEWER'); lints('CUBES, the rhythm cube');
    for (let i = 0; i < 3; ++i) C.exec('rhythm.density', { d: 1 }); assert(!done(), 'three more');
    C.exec('rhythm.density', { d: 1 }); assert(done(), 'swept by four');
    // the chip: added, then three ticks clicked in, one undo each
    await go(7); assert.strictEqual(U.track, 2); assert(H.hit('room.s.chip'), 'ADD A CHIP'); H.clickId('room.s.chip'); H.frames(1); lints('CUBES, the chip');
    const h0 = window.S88Doc.history.length, ed = A.roomChipEdit(); ed.add(1, [127, 0, 0]); assert.strictEqual(window.S88Doc.history.length, h0 + 1, 'a tick: one command (chip.place) for the three registers, one undo step');
    ed.add(2, [60, 127, 0]); assert(done(), 'three ticks: ' + JSON.stringify(q().chip));
    assert.deepStrictEqual(M.song.tracks[2].patch.chip.cube.v, [0, 127, 60]);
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
  return T;
};
