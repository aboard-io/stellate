// The theory shelf (ui/spl/theory, os/music/world.js, os/app/theory.js): each thing in it is laid in a song and the
// song is still a song; the cycle is the bar, the kit is the rhythm's, the scale's cents are under the keys.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({}), M = H.M, A = window.S88App, C = window.S88C, W = window.S88World, S = window.S88Schema;
  const blank = () => A.setSong(JSON.stringify(A.INIT.song()));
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
        await C.exec('room.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const spec = A.room(); assert(spec.lesson.length >= 6 && spec.lesson[spec.lesson.length - 1].keep, name + ' ends in something to keep');
        for (let k = 0; k < spec.lesson.length; ++k) {
          const s = spec.lesson[k], where = name + ' step ' + (k + 1) + ' (' + s.goal + ')'; assert.strictEqual(U.room.step, k, where); assert(!A.roomMet(), where + ' is not done as it opens'); assert(s.recap && s.ask, where + ' asks, and says what was learned');
          for (const c of s.check.all || [s.check]) {
            if (c.tapped) { const g = A.rhythmRoom.targets(c.tapped.on); assert(g.at.length, where + ' has something to tap'); for (let i = 0; i < c.tapped.n; ++i) await C.exec('beat.tap', { pad: c.tapped.pad || 0, at: g.at[i % g.at.length] + Math.floor(i / g.at.length) * g.len }); }
            if (c.put) for (const p of c.put.at) await C.exec('beat.put', { row: c.put.row, pulse: p - 1, on: true });
            if (c.cycle) { assert(s.pick.includes(c.cycle), where + ' offers it'); for (const id of s.pick) assert(W.get(id), id); await C.exec('beat.use', { id: c.cycle }); }
            if (c.turned) for (let i = 0; i < c.turned; ++i) await C.exec('beat.turn', { by: 1 });
            if (c.late) await C.exec('beat.late', { row: c.late.row, value: Math.round((c.late.lo + c.late.hi) / 2) });
            if (c.swing) await C.exec('song.swing', { value: c.swing[1] + (c.swing[0] === 'above' ? 2 : -2) }); if (c.bpm) await C.exec('song.bpm', { value: c.bpm[1] + (c.bpm[0] === 'above' ? 6 : -4) });
            if (c.made) { const n = A.rhythmRoom.now(), r = n.thing; let left = c.made; for (let p = 0; p < r.pulses && left; ++p) { await C.exec('beat.put', { row: s.edit[0], pulse: p }); --left; } }
            if (c.kept) await C.exec('beat.keep');
          }
          assert(A.roomMet(), where + ' is done by doing it: ' + JSON.stringify(A.roomScore())); A.roomTick();
          if (U.room.won) await C.exec('room.next');
        }
        assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = A.rhythmRoom.made(); assert(made.notes.length && W.get(made.id), name + ' leaves a rhythm'); C.exec('room.leave');
        // (and in the song it came from: as it was made)
        await C.exec('theory.use', { ...made }); const t = W.trackOf(H.M.song); assert.strictEqual(H.M.song.tracks[t].patterns[H.M.song.tracks[t].cur || 0].notes.length, made.notes.length, name + ' in the song');
      }
      // left at the fourth step, it opens there, with what came before it done
      await C.exec('room.open', { name: 'rhythm-clave' }); assert(U.room.done.every(Boolean), 'what was done is remembered'); await C.exec('room.step', { k: 3 }); C.exec('room.leave'); await C.exec('room.open', { name: 'rhythm-clave' }); assert.strictEqual(U.room.step, 3);
      assert.deepStrictEqual(A.rhythmRoom.now().hits.filter(n => n.n === 0).map(n => n.s), [0, 3, 6, 10, 12], 'the clave stands as the steps before it leave it');
      // taps too early or too late are not in time, and say by how much
      await C.exec('room.step', { k: 0 }); await C.exec('beat.tap', { at: 0 }); await C.exec('beat.tap', { at: 5.4 }); const l = A.rhythmRoom.taps(); assert(l[0].ok && !l[1].ok && l[1].ms > 100, JSON.stringify(l));
    } finally { if (U.room.id) C.exec('room.leave'); window.S88App.playing = heard; A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
  T['theory: a clave stands behind the drums as a guide, and is let go with no name'] = async () => {
    const start = JSON.stringify(H.M.song), C = window.S88C; try {
      await C.exec('theory.guide', { id: 'rhythm/caribbean/son-clave-3-2' }); assert.strictEqual(H.M.song.theory.guide, 'rhythm/caribbean/son-clave-3-2'); assert(!H.M.song.meter || !H.M.song.meter.cycleName, 'the metre is left alone');
      await C.exec('theory.use', { id: 'rhythm/north-india/tintal' }); assert.strictEqual(H.M.song.theory.guide, 'rhythm/caribbean/son-clave-3-2', 'kept beside a rhythm'); await C.exec('theory.guide', {}); assert.strictEqual(H.M.song.theory.guide, '');
    } finally { window.S88App.setSong(start); } };
  return T;
};
