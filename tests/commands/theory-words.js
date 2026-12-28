// The lessons on words and on writing (ui/spl/studios/theory-words, theory-writing; os/app/words-room.js, writing-room.js): each
// done from its first step to its last by the commands a hand would give, taken up again where it was left, and what it makes
// put in the open song.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({}), A = window.S88App, C = window.S88C, U = window.S88State.U, W = window.S88World;
  const doing = async (/** @type {string} */ kind, /** @type {string} */ verb, /** @type {string} */ key) => {
    const start = JSON.stringify(H.M.song), names = (A.splRooms || []).filter((/** @type {string} */ n) => n.startsWith(kind + '-')), heard = A.playing, Room = () => A.lineRooms[kind];
    assert.strictEqual(names.length, 8, 'eight lessons: ' + names);
    try { for (const name of names) {
      await C.exec('studio.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const spec = A.room(); assert(spec.lesson.length >= 7 && spec.lesson.length <= 9 && spec.lesson[spec.lesson.length - 1].keep, name + ' is seven to nine steps, the last a keeping');
      for (let k = 0; k < spec.lesson.length; ++k) {
        const s = spec.lesson[k], where = name + ' step ' + (k + 1) + ' (' + s.goal + ')', c = s.check[key]; assert.strictEqual(U.room.step, k, where); assert(s.recap && s.ask, where + ' asks, and says what was learned');
        if (s.check.listened) { await C.exec('lesson.next'); continue; }
        assert(!A.roomMet(), where + ' is not done as it opens'); if (s.set.o && s.set.o.script) assert.strictEqual(Room().now().voices[0].script, s.set.o.script, where + ' is in its script');
        if ((s.can || []).includes('write')) assert(s.pens && s.pens.length, where + ' has signs to write with'); for (const m of s.moves || []) if (m.do === 'write') assert(s.pens.some((/** @type {any} */ p) => p.sign === m.sign), where + ' offers ' + m.sign);
        for (const x of s.choose || []) if (x.what === 'use') assert(W.get(x.value), where + ' offers ' + x.value);
        if (c.tap) { const g = Room().targets(c.tap.on); assert(g.at.length, where + ' has something to tap'); for (let i = 0; i < c.tap.n; ++i) await C.exec(verb + '.tap', { at: g.at[i % g.at.length] + Math.floor(i / g.at.length) * g.len }); }
        for (const m of s.moves || []) { const { do: op, wait, ...a } = m; void wait; await C.exec(verb + '.' + op, a); }
        if (c.made && !A.roomMet()) for (let i = 0; i < c.made + 6 && !A.roomMet(); ++i) await C.exec(verb + '.' + mine(s.can[0]).op, { ...(s.can[0] === 'draw' ? {} : { k: (s.only || [0, 1, 2, 3, 4, 5, 6, 7])[i % (s.only || [0, 1, 2, 3, 4, 5, 6, 7]).length] }), ...mine(s.can[0]).a(i, s) });
        if (c.kept) await C.exec(verb + '.keep');
        assert(A.roomMet(), where + ' is done by doing it: ' + JSON.stringify(A.roomScore())); A.roomTick(); if (U.room.won) await C.exec('lesson.next');
      }
      assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = Room().made(); assert(made.thing.parts.length, name + ' leaves a line'); C.exec('studio.leave');
      for (const p of made.thing.parts) assert.strictEqual(W.voice(p.text).bad, '', name + ': ' + p.text); assert.strictEqual(new Set(made.thing.parts.map((/** @type {any} */ p) => W.voice(p.text).len)).size, 1, name + ': parts as long as one another');
      A.setSong(JSON.stringify(A.INIT.song())); await C.exec('theory.use', { ...made }); for (const p of made.thing.parts) assert(H.M.song.tracks.some((/** @type {any} */ t) => t.name === p.name && t.patterns[0].notes.length), name + ' in the song: ' + p.name);
      // each step by itself: set up from nothing, not done as it opens, done by its own moves
      await C.exec('studio.open', { name }); for (let k = spec.lesson.length - 2; k > 0; --k) { const s = spec.lesson[k]; await C.exec('lesson.step', { k }); if (!s.check[key]) continue; assert(!A.roomMet(), name + ' step ' + (k + 1) + ' taken up by itself is not done'); if (s.moves) { for (const m of s.moves) { const { do: op, wait, ...a } = m; void wait; await C.exec(verb + '.' + op, a); } assert(A.roomMet(), name + ' step ' + (k + 1) + ' by itself: ' + JSON.stringify(A.roomScore())); } } C.exec('studio.leave');
    } } finally { if (U.room.id) C.exec('studio.leave'); A.playing = heard; A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); }
  };
  const mine = (/** @type {string} */ op) => /** @type {any} */ ({ say: { op: 'say', a: () => ({ word: 'la' }) }, notes: { op: 'notes', a: () => ({ by: 1 }) }, pitch: { op: 'pitch', a: () => ({ by: -1 }) }, weigh: { op: 'weigh', a: () => ({}) }, flip: { op: 'flip', a: () => ({}) }, write: { op: 'write', a: (/** @type {number} */ i, /** @type {any} */ s) => ({ sign: s.pens[(i * 3 + 1) % s.pens.length].sign }) }, draw: { op: 'draw', a: (/** @type {number} */ i) => ({ kind: 'line', x: i * 6, y: 2, to: 6, w: 5 }) } }[op] || { op, a: () => ({ by: 1 }) });
  T['words: each lesson on words is done from its first step to its last, and each step by itself'] = () => doing('words', 'verse', 'sung');
  T['writing: each lesson on writing music down is done from its first step to its last, and each step by itself'] = () => doing('writing', 'signs', 'written');
  T['words: undo finds the line again, and a sung example keeps its words in the song'] = async () => {
    const start = JSON.stringify(H.M.song); try {
      await C.exec('studio.open', { name: 'words-stress' }); const R = A.lineRooms.words, was = JSON.stringify(R.now().voices); await C.exec('verse.pitch', { k: 1, by: 1 }); assert.notStrictEqual(JSON.stringify(R.now().voices), was); A.undo(); assert.strictEqual(JSON.stringify(R.now().voices), was, 'undone');
      C.exec('studio.leave'); A.setSong(JSON.stringify(A.INIT.song())); await C.exec('theory.use', { id: 'words/scotland/lining-out' }); const l = H.M.song.tracks.find((/** @type {any} */ t) => t.name === 'LEADER').patterns[0].notes; assert.strictEqual(l.map((/** @type {any} */ n) => n.w).join(' '), 'The boats are in the day is done');
    } finally { if (U.room.id) C.exec('studio.leave'); A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); } };
  return T;
};
