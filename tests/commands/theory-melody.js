// The melody lessons (ui/os/app/line-room.js, ui/spl/studios/theory-melody) and what they stand on (ui/os/music/line.js): a
// line's words, how a note bends, a line's shape; every lesson done from its first step to its last by doing what it asks; and what
// is left of it in a song, on the pitches it was made with.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({});
  T['theory: a line is read, bends as it says, and has a shape'] = async () => {
    const N = window.S88Line, W = window.S88World; await window.S88App.worldReady(); const x = W.get('scale/arab/rast'), { line, bad } = N.read('1@4 3<2@8 | -@4 5w@8 3k@2 0@2 1!@4');
    assert.strictEqual(bad, ''); assert.strictEqual(line.map(N.word).join(' '), '1@4 3<2@8 -@4 5w@8 3k@2 0@2 1!@4'); assert.strictEqual(N.size(line), 32); assert.strictEqual(N.read('1@4 9x@2').bad, '9x@2');
    assert.strictEqual(N.cents(x, 3), 350); assert.strictEqual(N.cents(x, 8), 1200); assert.strictEqual(N.cents(x, 0), -150); assert.strictEqual(N.near(x, 340, 1, 8), 3);
    const slide = N.bend(x, line[1], { ms: 100, slide: 300 }); assert.strictEqual(slide[1], -1.5, 'it starts on the note it comes from'); assert.strictEqual(slide[slide.length - 1], 0); assert(Math.abs(slide[slide.length - 2] - 3) < 0.01, 'and takes 300 ms'); assert.strictEqual(N.bend(x, line[0], { ms: 100 }), null);
    for (const g of 'wsktfr') { const b = N.bend(x, N.read('3' + g + '@16').line[0], { ms: 60 }); assert(b.length > 4 && b.length <= 256 && b.every(Number.isFinite), g); for (let i = 2; i < b.length; i += 2) assert(b[i] >= b[i - 2], g + ' goes forward: ' + b); }
    assert.deepStrictEqual([[1, 3, 5, 3, 1], 'arch'].reduce((l, s) => N.fits(l, s)), [4, 4]); assert.deepStrictEqual(N.fits([5, 3, 4, 1], 'fall'), [2, 3]); assert.strictEqual(N.leaps([1, 2, 5, 4]), 1);
    // a note of another scale lands on its own pitch, on the keys of the first
    const other = Object.assign({}, x, { id: 'other', steps: [0, 200, 350, 500, 700, 800, 1100] }), q = N.notes(x, N.read('6@2 7@2').line.map(n => Object.assign(n, { in: other })), { ms: 100, under: x }), tune = W.tuning(x).scale; const heard = q.map(n => tune[n.n - 60 - 1] + (n.x ? n.x.b[1] * 100 : 0)); assert.deepStrictEqual(heard, [800, 1100]);
  };
  T['theory: each melody lesson can be done from its first step to its last, and what it leaves is in tune in a song'] = async () => {
    const A = window.S88App, C = window.S88C, U = window.S88State.U, W = window.S88World, N = window.S88Line, start = JSON.stringify(H.M.song), names = (A.splRooms || []).filter(n => /^melody-/.test(n)), playing = A.playing;
    assert(names.length >= 12, 'the lessons: ' + names.length);
    const does = async (c, s) => { const q = c.line; if (!q) return;
      if (q.sung) for (const d of q.sung) await C.exec('line.play', { d }); if (q.at) for (const [i, d] of q.at) await C.exec('line.note', { i, d }); if (q.shape || q.leaps != null) for (const [i, d] of s.way.entries()) await C.exec('line.note', { i: i + 1, d });
      if (q.quiet) for (const i of q.quiet) await C.exec('line.note', { i, on: false }); if (q.long) { let n = q.long.n; for (const [i, v] of A.lineRoom.now().line.entries()) if (!v.rest && v.d === q.long.note && n-- > 0) await C.exec('line.note', { i: i + 1, long: true }); }
      if (q.low) { assert(s.lows.includes(q.low)); await C.exec('line.low', { d: q.low }); } if (q.scale) { assert(s.scales.includes(q.scale)); for (const id of s.scales) assert(W.get(id), id); await C.exec('line.use', { id: q.scale }); } if (q.pitch) await C.exec('line.set', { what: 'pitch', d: q.pitch.note, value: (q.pitch.lo + q.pitch.hi) / 2 });
      if (q.laid) for (const name of q.laid) await C.exec('line.lay', { name }); if (q.slid) { if (s.press === 'slide') await C.exec('line.note', { i: q.slid.i, from: q.slid.from }); if (q.slid.lo) { assert(s.slideBar); await C.exec('line.set', { what: 'slide', value: (q.slid.lo + q.slid.hi) / 2 }); } }
      if (q.graced) { assert(s.graces.includes(q.graced.is)); await C.exec('line.note', { i: q.graced.i, grace: q.graced.is }); } if (q.rate) { assert(s.rateBar); await C.exec('line.set', { what: 'rate', value: (q.rate.lo + q.rate.hi) / 2 }); } if (q.behind) { assert(s.behindBar); await C.exec('line.set', { what: 'behind', value: (q.behind.lo + q.behind.hi) / 2 }); }
      if (q.parts) { assert(s.players); const n = A.lineRoom.now(); for (const p of n.parts) if (p.notes.length && n.hear.includes(p.name) !== q.parts.includes(p.name)) await C.exec('line.hear', { part: p.name }); } if (q.picked) { assert(s.shapes.includes(q.picked)); await C.exec('line.pick', { name: q.picked }); }
      if (q.made) { const l = A.lineRoom.now().line; let left = q.made; if (s.pieces) while (left--) await C.exec('line.lay', { name: s.pieces[0].name }); else for (const [i, v] of l.entries()) if (!v.rest && left-- > 0) await C.exec('line.note', { i: i + 1, d: v.d + 1 }); } if (q.kept) await C.exec('line.keep'); };
    try {
      for (const name of names) {
        await C.exec('studio.open', { name }); H.frames(1); assert.strictEqual(U.room.id, name); const spec = A.room(), last = spec.lesson[spec.lesson.length - 1]; assert(spec.lesson.length >= 7 && spec.lesson.length <= 9 && last.keep, name + ' has 7 to 9 steps, and something to keep'); assert(spec.lesson[spec.lesson.length - 2].check.line.made, name + ' has something of your own before that');
        for (let k = 0; k < spec.lesson.length; ++k) {
          const s = spec.lesson[k], where = name + ' step ' + (k + 1) + ' (' + s.goal + ')'; assert.strictEqual(U.room.step, k, where); assert(!A.roomMet(), where + ' is not done as it opens: ' + JSON.stringify(A.roomScore())); assert(s.recap && s.ask, where + ' asks, and says what was learned');
          const n = A.lineRoom.now(); assert(n.parts[0].notes.length || s.pieces, where + ' has a line'); assert(n.line.length === 0 || n.parts[0].notes.every(q => q.n > 30 && q.n < 100), where); const bare = JSON.stringify([n.line, n.id, n.low]);
          for (const c of s.check.all || [s.check]) await does(c, s); assert(A.roomMet() || s.check.listened, where + ' is done by doing it: ' + JSON.stringify(A.roomScore())); A.roomTick(); if (s.check.listened || U.room.won) await C.exec('lesson.next'); void bare;
        }
        assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = A.lineRoom.made(), now = A.lineRoom.now(), own = now.thing; assert(made.thing.parts.length, name + ' leaves a line'); C.exec('studio.leave');
        // in a new song, in a song in another key, and beside other music: the pitches are the lesson's
        for (const [key, full] of [[0, false], [3, false], [0, true]]) {
          A.setSong(JSON.stringify(A.INIT.song())); if (key) await C.exec('song.key', { value: key }); if (full) { await C.exec('track.select', { t: 0 }); assert((await C.run('note.add', { notes: [{ s: 0, n: 0, l: 4, v: 90 }] })).ok); }
          await C.exec('theory.use', { ...JSON.parse(JSON.stringify(made)), tempo: true }); const S = H.M.song, title = made.thing.parts[0].name, t = S.tracks.findIndex(q => q.name === title), notes = S.tracks[t].patterns[S.tracks[t].cur || 0].notes, want = now.parts[0].notes, scale = S.tuning ? S.tuning.scale : null; assert.strictEqual(notes.length, want.length, name + ' in the song');
          if (full) assert(!S.tuning, name + ': other music keeps its tuning'); const cents = (n, sc, k) => { const r = n.n - 60 - k, m = ((r % 12) + 12) % 12; return Math.floor(r / 12) * 1200 + (m && sc ? sc[m - 1] : m * 100) + (n.x && n.x.b ? n.x.b[n.x.b.length - 1] * 100 : 0); }, mine = W.tuning(own);
          notes.forEach((n, i) => assert(Math.abs(cents(n, scale, key) - cents(want[i], mine && mine.scale, 0)) < 2, `${name} in key ${key}${full ? ', beside music' : ''}, note ${i + 1}: ${cents(n, scale, key)} for ${cents(want[i], mine && mine.scale, 0)}`));
        }
      }
      // left half way, it opens there with what came before it done
      const name = names[0]; await C.exec('studio.open', { name }); await C.exec('lesson.step', { k: 3 }); C.exec('studio.leave'); await C.exec('studio.open', { name }); assert.strictEqual(U.room.step, 3); assert(A.lineRoom.now().line.length, 'the line is there');
    } finally { if (U.room.id) C.exec('studio.leave'); A.playing = playing; A.setSong(start); if (typeof localStorage !== 'undefined') localStorage.removeItem('s88.rooms'); void N; }
  };
  return T;
};
