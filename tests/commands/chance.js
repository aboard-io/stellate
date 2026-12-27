// The lessons on rules and chance (ui/spl/studios/theory-chance, os/app/chance-room.js, os/music/chance.js): the rules keep what
// they promise, the same number gives the same music, and every step can be done and shown.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({}), Q = window.S88Chance, m = Q.machines;
  T['chance: the rules keep what they promise'] = async () => {
    for (let n = 5; n < 17; ++n) for (let k = 1; k < n; ++k) { const g = Q.gaps(Q.spread(n, k), n); assert.strictEqual(g.length, k); assert(Math.max(...g) - Math.min(...g) < 2, k + ' in ' + n); }
    const b = m.bells.start({}); for (let i = 0; i < 3; ++i) m.bells.acts.rule(b); const f = m.bells.facts(b); assert.strictEqual(f.whole, 24, 'every row of four bells once'); for (let i = 1; i < b.rows.length; ++i) b.rows[i].forEach((/** @type {number} */ x, /** @type {number} */ p) => assert(Math.abs(b.rows[i - 1].indexOf(x) - p) < 2, 'one place at most'));
    const r = [0, 5, 10, 4, 6, 3, 1, 8, 2, 9, 7, 11]; for (const way of [0, 1, 2, 3]) assert.strictEqual(new Set(m.row.form(r, way, 5)).size, 12); assert.deepStrictEqual(m.row.form(m.row.form(r, 1), 1), r);
    for (const kind of Object.keys(m)) { const v = m[kind].start({}), q = m[kind].score(v); if (q.rhythm) continue; for (const p of q.parts) for (const n of p.notes) assert(n.s >= 0 && n.s + n.l <= q.len && n.n > 20 && n.n < 109, kind + ' ' + JSON.stringify(n)); const x = Q.thing(kind, v, 'x'); for (const p of x.parts) { const back = window.S88World.voice(p.text); assert(!back.bad && back.len % 16 === 0 && back.len >= q.len && back.len <= 256, kind + ' written as words: ' + back.bad + ' ' + back.len); } }
  };
  T['chance: the same number gives the same music, and another number another'] = async () => {
    for (const kind of ['waltz', 'walk', 'listener']) { const at = (/** @type {number} */ seed) => JSON.stringify(m[kind].score(m[kind].start({ seed, way: 1, stride: 3 }))); assert.strictEqual(at(1474), at(1474)); assert(new Set([1, 2, 3, 4, 5, 6, 7, 8].map(at)).size > 6, kind); }
  };
  /** what a step asks for, found the way a learner would: by what Show me does @param {any} s */
  const answer = async s => { const C = window.S88C; for (const x of s.show) { if (x.do === 'set') await C.exec('chance.set', { name: x.name, value: x.value }); if (x.do === 'rule') await C.exec('chance.do', { name: x.name, at: x.name === 'guess' ? window.S88App.chanceRoom.now().v.ask : x.at, to: x.to }); for (let i = 0; i < 80 && window.S88App.chanceRoom.now().waiting.length; ++i) H.frames(1); } }; // (a card waits for the next bar)
  T['chance: each lesson can be done from its first step to its last, shown and put back, and taken up where it was left'] = async () => {
    const A = window.S88App, C = window.S88C, U = window.S88State.U, W = window.S88World, start = JSON.stringify(H.M.song), names = (A.splRooms || []).filter(n => /^chance-/.test(n)); assert.strictEqual(names.length, 10);
    try {
      for (const name of names) {
        await C.exec('studio.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const spec = A.room(); assert(spec.lesson.length > 6 && spec.lesson.length < 10 && spec.lesson[spec.lesson.length - 1].keep, name);
        for (let k = 0; k < spec.lesson.length; ++k) {
          const s = spec.lesson[k], where = name + ' step ' + (k + 1) + ' (' + s.goal + ')', n = A.chanceRoom.now(); assert.strictEqual(U.room.step, k, where); assert(!A.roomMet(), where + ' is not done as it opens'); assert(s.recap && s.ask, where);
          for (const p of s.play || []) assert(p in n.knobs || p in m[n.kind].acts || ['seed', 'ask'].includes(p), where + ' has ' + p); assert(s.edit || H.M.song.tracks.some((/** @type {any} */ t) => t.patterns[0].notes.length), where + ' has music');
          if (s.check.listened) { await C.exec('lesson.next'); continue; }
          if (s.keep) await C.exec('chance.keep'); else { assert((s.show || []).length > 1, where + ' can be shown'); await answer(s); }
          const on = U.room.step !== k || !!U.room.finished; assert(on ? U.room.done[k] : A.roomMet(), where + ' is done by doing it: ' + JSON.stringify([A.roomScore(), A.chanceRoom.now().facts])); if (!on) A.roomTick(); if (U.room.won) await C.exec('lesson.next');
        }
        assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = A.chanceRoom.made(); C.exec('studio.leave');
        await C.exec('theory.use', { ...made, tempo: true }); const want = made.thing.parts ? made.thing.parts.length : 1; assert(want > 0 && H.M.song.tracks.filter((/** @type {any} */ t) => t.patterns[t.cur || 0].notes.length).length >= want, name + ' in the song'); const bad = window.S88Schema.validate(JSON.parse(JSON.stringify(H.M.song))); assert(!bad || bad === true || !bad.length, JSON.stringify(bad)); A.setSong(start);
        // (each step by itself, as it is when a lesson is taken up there)
        await C.exec('studio.open', { name }); for (let k = spec.lesson.length - 1; k >= 0; --k) { await C.exec('lesson.step', { k }); assert(!A.roomMet(), name + ' taken up at step ' + (k + 1)); } C.exec('studio.leave');
      }
    } finally { if (U.room.id) C.exec('studio.leave'); A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); } void W;
  };
  return T;
};
