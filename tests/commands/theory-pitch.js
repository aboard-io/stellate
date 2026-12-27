// THE PITCH LESSONS (ui/os/app/pitch-room.js, ui/spl/libraries/tune.spl): every step of every one done as a learner does it, shown
// and put back, and what is made in it added to the song it came from.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({});
  T['theory: each pitch lesson can be done from its first step to its last, and taken up where it was left'] = async () => {
    const A = window.S88App, C = window.S88C, U = window.S88State.U, W = window.S88World, start = JSON.stringify(H.M.song), names = (A.splRooms || []).filter(n => /^pitch-/.test(n)), Room = A.pitchRoom, was = Room.patience;
    const only = process.env.LESSON; if (!only) assert(names.length >= 12, 'twelve lessons: ' + names.length); Room.patience = 0;
    try {
      for (const name of names) {
        if (only && !name.includes(only)) continue;
        await C.exec('studio.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const spec = A.room(); assert(spec.lesson.length >= 7 && spec.lesson.length <= 9 && spec.lesson[spec.lesson.length - 1].keep, name + ' is of a length, and ends in something to keep');
        for (let k = 0; k < spec.lesson.length; ++k) {
          for (let i = 0; i < 9; ++i) await null; // (a step begins a moment after the one before it ends)
          const s = spec.lesson[k], c = s.check, where = name + ' step ' + (k + 1) + ' (' + s.goal + ')', now = () => Room.now(); assert.strictEqual(U.room.step, k, where); assert(!A.roomMet(), where + ' is not done as it opens'); assert(s.recap && s.ask, where + ' asks, and says what was learned');
          assert(s.ask.split(/[.?!] /).length <= 2, where + ' asks in two sentences at most'); for (const id of s.pick || []) assert(W.get(id), where + ' offers ' + id);
          if (c.near) { const r = now().range; assert(r[0] < c.near[0] && r[1] > c.near[1], where + ' can be reached'); await C.exec('tune.move', { cents: (c.near[0] + c.near[1]) / 2 }); }
          else if (c.stopped) await C.exec('tune.finger', { at: c.stopped[0] / c.stopped[1] });
          else if (c.rang) for (const n of c.rang) await C.exec('tune.touch', { at: 1 / n });
          else if (c.path) { const n = q => [...now().path].filter(x => x === q).length; let left = 40; while ((n('u') < c.path.up || n('d') < (c.path.down || 0)) && left--) await C.exec(n('u') < c.path.up && n('u') < 4 * (n('d') + 1) || n('d') >= (c.path.down || 0) ? 'tune.up' : 'tune.down'); }
          else if (c.wide) await C.exec('tune.size', { cents: (c.wide[0] + c.wide[1]) / 2 });
          else if (c.went) for (const d of c.went) { assert(now().bars.includes(d), where + ' has the bar ' + d); await C.exec('tune.play', { k: d }); }
          else if (c.chose) { assert(s.pick.includes(c.chose), where); await C.exec('tune.use', { id: c.chose }); }
          else if (c.home != null) { assert(s.homes.includes(c.home), where); await C.exec('tune.home', { k: c.home }); }
          else if (c.rung) for (const q of c.rung) { assert(now().chords[q], where); await C.exec('tune.chord', { k: q }); }
          else if (c.told) for (let i = 0; i < c.told; ++i) { await C.exec('tune.hear', { k: 0 }); const right = now().held.join() === s.tell[0].cents.join(); await C.exec('tune.tell', { k: right ? 0 : 1 }); }
          else if (c.shifted != null) for (let i = 0; i < c.shifted; ++i) await C.exec('tune.shift', { by: 1 });
          else if (c.wrote) for (let i = 0; i < c.wrote; ++i) await C.exec(now().chords.length ? 'tune.chord' : 'tune.play', { k: i % 3 });
          else if (c.taken) await C.exec('tune.keep'); else assert.fail(where + ' has a check nobody knows');
          assert(A.roomMet(), where + ' is done by doing it: ' + JSON.stringify(A.roomScore())); A.roomTick(); if (U.room.won) await C.exec('lesson.next');
        }
        assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = Room.made(); C.exec('studio.leave');
        await C.exec('theory.use', { ...made, play: true }); assert(H.M.song.tracks.some(t => t.patterns[t.cur || 0].notes.length), name + ' in the song'); assert(H.M.song.tuning || made.thing.steps.every(x => x % 100 === 0), name + ' brings its tuning'); A.setSong(start);
      }
      if (only) return;
      await C.exec('studio.open', { name: 'pitch-fifth' }); assert(U.room.done.every(Boolean), 'what was done is remembered'); await C.exec('lesson.step', { k: 3 }); C.exec('studio.leave'); await C.exec('studio.open', { name: 'pitch-fifth' }); assert.strictEqual(U.room.step, 3, 'it opens where it was left');
      // Show me does it, and puts back what was there
      const song = JSON.stringify(H.M.song.tracks); await C.exec('tune.move', { cents: 510 }); const mine = JSON.stringify(H.M.song.tracks); assert.notStrictEqual(mine, song, 'the note is in the song'); { let on = true; Promise.resolve(C.exec('lesson.show')).then(() => { on = false; }); for (let i = 0; on && i < 4000; ++i) { H.frames(6); await null; await null; } assert(!on, 'Show me ends'); } assert.strictEqual(JSON.stringify(H.M.song.tracks), mine, 'as it was');
    } finally { Room.patience = was; if (U.room.id) C.exec('studio.leave'); A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
  T['theory: how fast two notes beat is what their harmonics make'] = async () => {
    const b = window.S88App.pitchRoom.beats, near = (x, y, t) => assert(Math.abs(x - y) < 0.06, t + ': ' + x);
    near(b(0, 700).rate, 0.89, 'the fifth of a piano'); near(b(0, 400).rate, 10.38, 'its third'); near(b(0, 1200).rate, 0, 'an octave'); assert.deepStrictEqual(b(0, 969).of, [7, 4]); near(b(0, 1901.955).rate, 0, 'a twelfth'); assert.strictEqual(b(0, 100), null, 'nothing near');
  };
  return T;
};
