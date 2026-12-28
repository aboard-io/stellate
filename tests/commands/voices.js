// The lessons about voices (ui/spl/studios/theory-harmony/voices-*, ui/os/app/voices-room.js): every step of every lesson, done
// as a learner does it with the commands, and shown; then what is particular to them.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({});
  const A = window.S88App, C = window.S88C, U = window.S88State.U, W = window.S88World;
  const lessons = () => (A.splRooms || []).filter(n => /^voices-/.test(n));
  /** one check, done by hand @param {any} c @param {any} s @param {string} where */
  const doing = async (c, s, where) => {
    const R = A.voicesRoom, n = R.now(), has = (/** @type {string} */ v) => assert(R.now().voices.some(q => q.name === v), where + ' has a voice ' + v);
    if (c.sung) { has(c.sung.on); const l = R.heard(c.sung.on), len = n.len; assert(l.length, where + ' has notes to sing'); for (let i = 0; i < c.sung.n; ++i) { await C.exec('voices.sing', { on: true, at: l[i % l.length].s + Math.floor(i / l.length) * len }); await C.exec('voices.sing', { on: false }); } }
    if (c.held) { has(c.held.on); await C.exec('voices.sing', { on: true, at: 0 }); assert(R.down(), where); const real = Date.now; const t0 = real(); Date.now = () => t0 + c.held.secs * 1000 + 50; try { assert(A.roomMet(), where + ' is held: ' + JSON.stringify(A.roomScore())); } finally { Date.now = real; } }
    if (c.voices) { c.voices.forEach(has); for (const v of n.voices) if (v.on !== c.voices.includes(v.name)) await C.exec('voices.hear', { voice: v.name }); }
    if (c.enters) for (const [v, at] of Object.entries(c.enters)) { has(v); await C.exec('voices.enter', { voice: v, at: /** @type {number} */ (at) + 1.4 }); }
    if (c.apart) { has(c.apart.voice); for (let i = 0; i < Math.abs(c.apart.by); ++i) await C.exec('voices.move', { voice: c.apart.voice, by: Math.sign(c.apart.by) }); }
    const w = c.wrote || c.mirrors || c.rubs; if (w) { const v = w.voice || w.b, z = R.slot(), t = W.voice(w.text), l = R.ladder(); has(v); assert.strictEqual(t.bad, ''); assert.strictEqual(t.len, n.len, where + ': the answer is as long as the piece');
      for (let i = 0; i * z < R.span(); ++i) { const q = t.notes.find((/** @type {any} */ x) => x.s <= i * z && x.s + x.l > i * z); if (q) assert(l.includes(q.n), where + ' offers ' + R.nameOf(q.n)); const now = R.noteAt(v, i * z); if ((now ? now.n : null) !== (q ? q.n : null)) await C.exec('voices.write', { voice: v, place: i, ...(q ? { note: q.n } : {}) }); } }
    if (c.cents) { has(c.cents.voice); await C.exec('voices.tune', { voice: c.cents.voice, value: Math.round((c.cents.lo + c.cents.hi) / 2) }); }
    if (c.piece) { assert(s.pick.includes(c.piece), where + ' offers it'); for (const id of s.pick) assert(W.get(id), where + ': ' + id); await C.exec('voices.use', { id: c.piece }); }
    if (c.bpm) await C.exec('song.bpm', { value: c.bpm[1] + 5 });
    if (c.own) { const v = s.edit[0], l = R.ladder(); let left = c.own; s.edit.forEach(has); for (let i = 0; left; ++i) { const now = R.noteAt(v, i * R.slot()), r = now ? R.rung(now.n) + 1 : 36; await C.exec('voices.write', { voice: v, place: i, note: l[r] }); --left; } }
    if (c.taken) await C.exec('voices.keep');
  };
  const inside = async (/** @type {() => Promise<void>} */ fn) => { const start = JSON.stringify(H.M.song), playing = A.playing, wait = global.setTimeout; try { await fn(); } finally { global.setTimeout = wait; if (U.room.id) C.exec('studio.leave'); A.playing = playing; A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); } };
  T['theory: each lesson about voices can be done from its first step to its last, and leaves its voices in the song'] = () => inside(async () => {
    assert.strictEqual(lessons().length, 12, lessons().join());
    for (const name of lessons()) {
      await C.exec('studio.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const l = A.room().lesson; assert(l.length >= 6 && l.length <= 9 && l[l.length - 1].keep, name + ' ends in something to keep'); assert(l[l.length - 2].check.own, name + ' ends in something of yours'); A.playing = () => true;
      for (let k = 0; k < l.length; ++k) {
        const s = l[k], where = name + ' step ' + (k + 1) + ' (' + s.goal + ')'; assert.strictEqual(U.room.step, k, where); assert(!A.roomMet(), where + ' is not done as it opens'); assert(s.recap && s.ask, where);
        assert((s.ask.match(/[.?!](\s|$)/g) || []).length <= 2, where + ' asks in two sentences'); (s.ties || []).forEach((/** @type {string} */ v) => assert(A.voicesRoom.now().voices.some(q => q.name === v), where + ' ' + v));
        if (s.check.listened) { await C.exec('lesson.next'); continue; }
        await doing(s.check, s, where); if (!s.check.held) assert(A.roomMet(), where + ' is done by doing it: ' + JSON.stringify(A.roomScore()));
        if (s.check.held) { await C.exec('lesson.next'); continue; } A.roomTick(); if (U.room.won) await C.exec('lesson.next');
      }
      assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = A.voicesRoom.made(); assert(made.thing.parts.length > 1, name); for (const p of made.thing.parts) assert.strictEqual(W.voice(p.text).bad, '', name + ' ' + p.name);
      C.exec('studio.leave'); A.setSong(JSON.stringify(A.INIT.song())); await C.exec('theory.use', { ...made }); for (const p of made.thing.parts) { const t = H.M.song.tracks.find((/** @type {any} */ x) => x.name === p.name); assert(t && t.patterns[t.cur || 0].notes.length === W.voice(p.text).notes.length, name + ': ' + p.name + ' in the song'); }
    }
  });
  T['theory: a lesson about voices opens at any step, and its answer is the same there'] = () => inside(async () => {
    for (const name of lessons()) { await C.exec('studio.open', { name }); const l = A.room().lesson; for (let k = l.length - 1; k >= 0; --k) { await C.exec('lesson.step', { k }); assert(!A.roomMet(), name + ' step ' + (k + 1) + ' is not done as it opens'); } C.exec('studio.leave'); }
  });
  T['theory: a voice is moved along the scale, comes in where it is told, and a round follows one hand'] = () => inside(async () => {
    const R = A.voicesRoom; await C.exec('studio.open', { name: 'voices-organum' }); await C.exec('lesson.step', { k: 1 }); await C.exec('voices.move', { voice: 'SECOND VOICE', by: -3 });
    assert.deepStrictEqual(R.heard('SECOND VOICE').slice(0, 4).map(n => R.nameOf(n.n)), ['a3', 'b3', 'c4', 'd4'], 'a fourth under the chant, on the white keys'); assert.strictEqual(R.apart(62, 57), 4); C.exec('studio.leave');
    await C.exec('studio.open', { name: 'voices-round' }); await C.exec('lesson.step', { k: 5 }); await C.exec('voices.write', { voice: 'FIRST', place: 0, note: 67 });
    assert.deepStrictEqual(R.now().voices.map(v => R.noteAt(v.name, v.shift)?.n), [67, 67, 67, 67], 'all four sing what one was given'); const t = H.M.song.tracks.find((/** @type {any} */ x) => x.name === 'SECOND'); assert(t.patterns[0].notes.some((/** @type {any} */ n) => n.s === 32 && n.n === 67), 'and the song has it');
  });
  T['theory: two voices beat as fast as their speeds differ, and tapping late is not in time'] = () => inside(async () => {
    const R = A.voicesRoom; await C.exec('studio.open', { name: 'voices-kotekan' }); await C.exec('lesson.step', { k: 6 }); const tune = A.roomStep().tune; assert(R.beating(tune) < 0.01); await C.exec('voices.tune', { voice: 'PENGISEP', value: 23 }); assert(Math.abs(R.beating(tune) - 7) < 0.5, String(R.beating(tune)));
    assert(H.M.song.tracks.find((/** @type {any} */ x) => x.name === 'PENGISEP').patch.ops[0].fine === 23); C.exec('studio.leave');
    await C.exec('studio.open', { name: 'voices-octaves' }); const l = R.heard('LOW'); await C.exec('voices.sing', { at: l[0].s }); await C.exec('voices.sing', { at: l[1].s + 1.9 }); const q = R.taps(); assert(q[0].ok && !q[1].ok, JSON.stringify(q));
  });
  return T;
};
