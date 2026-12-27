// The lessons in form and sound colour (ui/spl/studios/theory-form, theory-colour; os/app/colour-room.js): each done from its first
// step to its last as a learner does it, taken up again where it was left, and what was made put in the song.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({}), A = window.S88App, C = window.S88C, U = window.S88State.U, W = window.S88World;
  const inLessons = async (/** @type {() => Promise<void>} */ f) => { const start = JSON.stringify(H.M.song), was = [U.track, U.screen, U.room.done.slice()]; try { await f(); } finally { if (A.room()) C.exec('studio.leave'); A.setSong(start); [U.track, U.screen, U.room.done] = was; } };
  /** what a step asks, done by its commands @param {any} c @param {any} s @param {string} where */
  const answer = async (c, s, where) => {
    const R = A.colourRoom, n = R.now();
    if (c.tapped) { const g = R.targets(c.tapped.on); assert(g.at.length, where + ' has something to tap'); for (let i = 0; i < c.tapped.n; ++i) await C.exec('colour.tap', { at: g.at[i % g.at.length] + Math.floor(i / g.at.length) * g.len }); }
    if (c.letters) { assert.strictEqual(c.letters.length, n.blocks.length, where + ' has a letter for each block'); for (let i = 0; i < c.letters.length; ++i) await C.exec('colour.letter', { block: i + 1, letter: c.letters[i] }); }
    if (c.order) { while (R.now().blocks.length) await C.exec('colour.unblock', { block: 1 }); for (const name of c.order) await C.exec('colour.block', { name }); }
    if (c.layers) for (const [part, l] of Object.entries(c.layers)) { assert(s.layer.includes(part)); n.blocks.forEach((/** @type {any} */ _, /** @type {number} */ k) => { const on = /** @type {number[]} */ (l).includes(k + 1); if (R.hasNotes(part, k)) C.exec('colour.layer', { part, block: k + 1, on }); else assert(!on, where + ': ' + part + ' has nothing to play in block ' + (k + 1)); }); }
    if (c.heard) for (const p of n.parts) if (p.on !== c.heard.includes(p.name)) await C.exec('colour.part', { part: p.name });
    if (c.sound) { for (const x of c.sound.any) assert(s.sounds.among.some((/** @type {any} */ q) => q.sound === x), where + ' offers it'); await C.exec('colour.sound', { part: c.sound.part, name: c.sound.any[0] }); }
    if (c.span) for (let i = 0; i < 5 && !A.roomMet(); ++i) await C.exec('colour.octave', { part: c.span.part, by: R.span(c.span.part)[0] < c.span.lo ? 1 : -1 });
    if (c.level) await C.exec('colour.level', { part: c.level.part, value: Math.round((c.level.lo + c.level.hi) / 2) });
    if (c.beats) { let v = 0; while (R.beats(v) < (c.beats.lo + c.beats.hi) / 2 - 0.2) ++v; assert(v <= 50, where + ' is within the slider'); await C.exec('colour.apart', { part: c.beats.part, cents: v }); }
    if (c.handed) for (let i = 0; i < n.line.length; ++i) await C.exec('colour.give', { note: i + 1, part: n.parts[i % c.handed.using].name });
    if (c.guessed) { const wrong = s.guess.among.find((/** @type {string} */ x) => x !== R.now().secret); await C.exec('colour.guess', { name: wrong }); assert.strictEqual(R.now().guessed, 0, where + ' knows a wrong answer'); for (let i = 0; i < c.guessed; ++i) await C.exec('colour.guess', { name: R.now().secret }); }
    if (c.made) for (let i = 0, p = n.parts[0].name; i < c.made && !A.roomMet(); ++i) {
      if (s.order) await C.exec('colour.block', { name: n.palette[0].name }); else if (s.dial) await (s.dial.of === 'apart' ? C.exec('colour.apart', { part: s.dial.part, cents: 11 }) : C.exec('colour.level', { part: s.dial.part, value: 11 })); else if (s.octave && !i) await C.exec('colour.octave', { part: s.octave, by: 1 }); else if (s.give) await C.exec('colour.give', { note: i + 1, part: n.parts[(i + 2) % n.parts.length].name }); else if (s.sounds) await C.exec('colour.sound', { part: s.sounds.part, name: s.sounds.among[i + 1].sound }); else await C.exec('colour.layer', { part: s.layer ? s.layer[0] : p, block: i + 1 });
      if (s.order && !A.roomMet()) await C.exec('colour.unblock', { block: 1 }); if (s.layer && !A.roomMet()) await C.exec('colour.layer', { part: s.layer[0], block: 1 }); if (s.sounds && !A.roomMet()) await C.exec('colour.part', { part: n.parts[1].name }); }
    if (c.kept) await C.exec('colour.keep');
  };
  const each = (/** @type {RegExp} */ re, /** @type {number} */ least) => () => inLessons(async () => {
    const names = (A.splRooms || []).filter(n => re.test(n) && !['form'].includes(n)); assert(names.length >= least, least + ' lessons: ' + names.length);
    for (const name of names) {
      await C.exec('studio.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const spec = A.room(); assert.strictEqual(spec.surface, 'colour'); assert(spec.lesson.length >= 7 && spec.lesson.length <= 9 && spec.lesson[spec.lesson.length - 1].keep, name + ' has seven to nine steps, and ends in something to keep');
      for (let k = 0; k < spec.lesson.length; ++k) {
        const s = spec.lesson[k], where = name + ' step ' + (k + 1) + ' (' + s.goal + ')'; assert.strictEqual(U.room.step, k, where); assert(!A.roomMet(), where + ' is not done as it opens'); assert(s.recap && s.ask, where + ' asks, and says what was learned');
        if (s.check.listened) { await C.exec('lesson.next'); continue; }
        assert(A.colourRoom.now().parts.some((/** @type {any} */ p) => p.on && p.notes.length), where + ' starts with something to hear');
        await answer(s.check.piece, s, where); assert(A.roomMet(), where + ' is done by doing it: ' + JSON.stringify(A.roomScore())); A.roomTick(); if (U.room.won) await C.exec('lesson.next');
      }
      assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = A.colourRoom.made(), q = W.score(made.thing); assert(q.parts.length && q.len % 16 === 0, name + ' leaves a piece in whole bars'); C.exec('studio.leave');
      A.setSong(JSON.stringify(A.INIT.song())); await C.exec('theory.use', { ...made, tempo: true }); for (const p of q.parts) assert(H.M.song.tracks.some((/** @type {any} */ t) => t.name === p.name && t.patterns[t.cur || 0].notes.length === p.notes.length), name + ' puts ' + p.name + ' in the song');
    }
  });
  T['colour: each lesson in form can be done from its first step to its last'] = each(/^form-/, 8);
  T['colour: each lesson in sound colour can be done from its first step to its last'] = each(/^colour-/, 8);
  T['colour: a lesson is taken up where it was left, with what came before it in place'] = () => inLessons(async () => {
    const R = A.colourRoom; await C.exec('studio.open', { name: 'form-rondo' }); await C.exec('lesson.step', { k: 5 }); assert.deepStrictEqual(R.now().blocks.map((/** @type {any} */ b) => b.name), ['Refrain', 'Episode 1', 'Refrain', 'Episode 2', 'Refrain']);
    C.exec('studio.leave'); await C.exec('studio.open', { name: 'form-rondo' }); assert.strictEqual(U.room.step, 5); await C.exec('lesson.step', { k: 3 }); assert(!A.roomMet()); assert.strictEqual(R.now().blocks.length, 5);
    await C.exec('lesson.step', { k: 2 }); await C.exec('lesson.step', { k: 3 }); assert(!A.roomMet(), 'a step passed over is done for you, and the next is not'); assert.strictEqual(R.now().blocks.length, 5);
    await C.exec('lesson.step', { k: 0 }); C.exec('colour.tap', { at: 0 }); C.exec('colour.tap', { at: 48 }); const l = R.taps(); assert(l[0].ok && !l[1].ok && l[1].ms !== 0, 'a tap where nothing starts does not count: ' + JSON.stringify(l));
  });
  T['colour: the notes go where the blocks go, and a part keeps its level and its tuning'] = () => inLessons(async () => {
    const R = A.colourRoom; await C.exec('studio.open', { name: 'form-again' }); await C.exec('lesson.step', { k: 6 }); const before = R.now(); await C.exec('colour.block', { name: 'B' }); const n = R.now(); assert.strictEqual(n.total, before.total + 32);
    const tune = n.parts[0].notes, b = before.blocks.findIndex((/** @type {any} */ x) => x.name === 'B'), at = before.blocks[b].at, was = tune.filter((/** @type {any} */ x) => x.s >= at && x.s < at + 32).map((/** @type {any} */ x) => [x.s - at, x.n]), now = tune.filter((/** @type {any} */ x) => x.s >= before.total).map((/** @type {any} */ x) => [x.s - before.total, x.n]); assert.deepStrictEqual(now, was);
    const t = H.M.song.tracks.find((/** @type {any} */ x) => x.name === 'TUNE'); assert.strictEqual(t.patterns[t.cur || 0].len, n.total); assert.strictEqual(H.M.song.sections[0].bars * 16, n.total);
    await C.exec('studio.open', { name: 'colour-ombak' }); await C.exec('lesson.step', { k: 5 }); const q = H.M.song.tracks.find((/** @type {any} */ x) => x.name === 'PENGISEP'), p = H.M.song.tracks.find((/** @type {any} */ x) => x.name === 'PENGUMBANG'), on = (/** @type {any} */ x) => x.patch.ops.filter((/** @type {any} */ o) => o.type !== 'OFF').map((/** @type {any} */ o) => o.fine || 0);
    assert(on(q).every((/** @type {number} */ f, /** @type {number} */ i) => f === on(p)[i] + 23), 'tuned apart in every tone: ' + on(q) + ' and ' + on(p)); assert.deepStrictEqual(R.made().thing.parts.find((/** @type {any} */ x) => x.name === 'PENGISEP').set, { fine: 23 });
  });
  return T;
};
