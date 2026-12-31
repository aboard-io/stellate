// The sound lessons (ui/os/app/sound-room.js, ui/spl/libraries/hear.spl): every step of every lesson done as a learner does it, by
// the commands a slider, a button and a pad run. What is made is laid in a song of the person's own, and its programs find their place.
'use strict';
module.exports = (/** @type {any} */ H, /** @type {typeof import('assert')} */ assert) => {
  const T = /** @type {Record<string, () => Promise<void>>} */ ({}), M = H.M, S = window.S88Schema;
  /** one check, done by hand @param {any} s @param {any} c @param {string} where */
  const perform = async (s, c, where) => {
    const A = window.S88App, C = window.S88C, R = A.soundRoom, v = () => R.now().v;
    if (c.on) for (let n = 1; n <= 8; ++n) if (!!v().p[n - 1] !== c.on.includes(n)) await C.exec('hear.part', { n });
    if (c.flips) for (let k = 0; k < c.flips.n; ++k) await C.exec('hear.part', { n: c.flips.part });
    if (c.tried) for (let i = 0; i < s.pick.length; ++i) await C.exec('hear.pick', { i });
    if (c.within || c.match || c.swept) for (const k of s.move) if (s.to && typeof s.to[k] === 'number') await C.exec('hear.set', { k, value: s.to[k] });
    if (c.pulsed) for (let k = 0; k <= c.pulsed.n; ++k) await C.exec('hear.tap', { at: 1000 + k * R.every() * 1000 });
    if (c.yours) for (const k of s.move || []) { const r = R.range(k); await C.exec('hear.set', { k, value: R.along(k, v()[k]) > 0.5 ? r.lo : r.hi }); }
    if (c.yours && s.parts) for (let n = 2; n <= 5; ++n) await C.exec('hear.part', { n });
    if (c.yours && s.pick && !A.roomScore()?.ok) await C.exec('hear.pick', { i: s.pick.length - 1 });
    if (c.carried) await C.exec('hear.keep'); assert(A.roomMet(), where + ' is done by doing it: ' + JSON.stringify([c, A.roomScore(), v()]));
  };
  T['theory: sound: each lesson can be done from its first step to its last, and no step is done before it is begun'] = async () => {
    const A = window.S88App, C = window.S88C, U = window.S88State.U, R = A.soundRoom, start = JSON.stringify(M.song), names = (A.splRooms || []).filter((/** @type {string} */ n) => /^sound-/.test(n)), only = process.env.LESSON; assert(names.length, 'there are lessons');
    try {
      for (const name of only ? names.filter((/** @type {string} */ n) => n.includes(only)) : names) {
        await C.exec('studio.open', { name }); assert.strictEqual(U.room.id, name); const l = A.room().lesson; assert(l.length >= 7 && l.length <= 9, name + ' has 7 to 9 steps');
        assert(l[l.length - 1].check.carried && l[l.length - 2].check.yours, name + ' ends with yours, and keeping it');
        for (let k = 0; k < l.length; ++k) {
          if (U.room.step !== k) await C.exec('lesson.step', { k }); const s = A.roomStep(), where = name + ' step ' + (k + 1) + ', ' + s.goal; assert(s.recap && s.recap.length > 20 && s.ask, where + ' says something');
          assert((s.ask.match(/[.?!](\s|$)/g) || []).length <= 2, where + ' asks in two sentences at most'); assert(s.set && s.set.scene, where + ' says what it starts from');
          for (const key of Object.keys(s.set.v || {})) assert(key in A.soundRoom.defaults(s.set.scene), where + ': the scene has no ' + key); assert(!A.roomMet(), where + ' is not done before it is begun: ' + JSON.stringify(A.roomScore()));
          const sc = s.set.scene, own = { mask: 'NOISE BAND', ears: 'TWO EARS', endless: 'ENDLESS GLIDE' }[/** @type {'mask'} */ (sc)]; assert.strictEqual(R.now().scene, sc, where + ' is laid'); assert.strictEqual(((M.song.micro || [])[0] || {}).name, own, where + ' has its program'); assert(M.song.tracks.some((/** @type {any} */ t) => t.patterns[0].notes.length), where + ' sounds');
          const bad = S.validate ? S.validate(JSON.parse(JSON.stringify(M.song))) : []; assert(!bad || bad === true || !bad.length, where + ': ' + JSON.stringify(bad).slice(0, 200));
          for (const c of s.check.all || [s.check]) await perform(s, c, where); if (s.to) for (const c of s.check.all || [s.check]) if (c.within) { assert(A.roomScore()?.ok, where + ': Show me gets there'); }
          await C.exec('lesson.next');
        }
        assert.strictEqual(U.room.finished, 1, name + ' finished'); const made = A.soundRoom.made(); assert(made.tracks.length && made.tracks.every((/** @type {any} */ t) => t.patterns[0].notes.length), name + ' leaves a sound'); C.exec('studio.leave');
        A.setSong(JSON.stringify(A.INIT.song())); const n = M.song.tracks.length; await C.exec('hear.add', { made }); assert.strictEqual(M.song.tracks.length, n + made.tracks.length); assert.strictEqual(M.song.bpm, Math.round(made.bpm), name + ' gives an empty song its tempo');
        for (const x of M.song.tracks.slice(n).flatMap((/** @type {any} */ t) => t.inserts)) if (x.type === 'USER') assert(M.song.micro[x.prog], name + ': its program came with it'); A.undo(); assert.strictEqual(M.song.tracks.length, n, 'one undo takes it out');
      }
    } finally { if (U.room.id) C.exec('studio.leave'); A.setSong(start); }
  };
  T['theory: sound: Show me puts everything back, and what you made goes on into the step that keeps it'] = async () => {
    const A = window.S88App, C = window.S88C, start = JSON.stringify(M.song), R = A.soundRoom;
    try {
      await C.exec('studio.open', { name: 'sound-partials' }); await C.exec('lesson.step', { k: 4 }); const v = JSON.stringify(R.now().v), song = JSON.stringify(M.song.tracks); const shown = C.exec('lesson.show');
      for (let i = 0; i < 400 && window.S88State.U.room.phase === 'show'; ++i) { H.wait(250); await H.tick(1); } await shown; assert.strictEqual(JSON.stringify(R.now().v), v); assert.strictEqual(JSON.stringify(M.song.tracks), song); assert(!A.roomMet(), 'the step is still yours to do');
      await C.exec('lesson.step', { k: 6 }); await C.exec('hear.set', { k: 'tilt', value: -15 }); await C.exec('lesson.step', { k: 7 }); assert.strictEqual(R.now().v.tilt, -15, 'the tone you made is the one you keep');
      await C.exec('lesson.step', { k: 0 }); assert(!C.can || !C.can('hear.set', { k: 'tilt', value: 0 }), 'a step moves only what it is about');
    } finally { if (window.S88State.U.room.id) C.exec('studio.leave'); A.setSong(start); }
  };
  T['theory: sound: the numbers it shows are the numbers it plays'] = async () => {
    const R = window.S88App.soundRoom; let at = 0, top = 0; for (let f = 441; f < 880; ++f) { const q = R.rough(440, f, false); if (q > top) { top = q; at = f - 440; } }
    assert(at > 20 && at < 45, 'two plain tones from 440 are roughest near a quarter of a critical band apart: ' + at); assert(R.rough(110, 137.5, false) > R.rough(440, 550, false) * 3, 'the same third is rougher low down'); assert(R.rough(220, 330, true) < R.rough(220, 320, true), 'full tones have a smooth place at the fifth');
  };
  T['theory: sound: a time in one ear is that time, on either side'] = async () => {
    const A = window.S88App, C = window.S88C, start = JSON.stringify(M.song);
    const play = (/** @type {number} */ secs) => {
      const L = /** @type {number[]} */ ([]), R = /** @type {number[]} */ ([]);
      H.engAudio(secs, 0, 220, (/** @type {Float32Array} */ l, /** @type {Float32Array} */ r) => { L.push(...l); R.push(...r); });
      return { L, R };
    };
    const delay = async (/** @type {number} */ k, /** @type {{k: string, value: number}} */ a) => {
      await C.exec('lesson.step', { k }); await C.exec('hear.set', a);
      const song = M.songForEngine();
      assert(H.eng('setSong', [song, 1]));
      const times = [];
      for (const replay of ['open', 'panic', 'wait', 'edit', 'locate']) {
        if (replay === 'panic' || replay === 'wait') H.eng('allOff');
        if (replay === 'wait') play(.4);
        if (replay === 'edit') {
          const bare = JSON.parse(song);
          bare.tracks[0].inserts = [];
          assert(H.eng('setSong', [JSON.stringify(bare), 1]));
          play(.05);
          assert(H.eng('setSong', [song, 0]));
        }
        H.eng('play');
        if (replay === 'locate') {
          // Stop 12 ms into the pluck. Its release and echo ring on through
          // the jump. Listen for the new attack after the old tail.
          play(.162); H.eng('stop'); H.eng('locate', [{ bar: 1 }]); H.eng('play');
        }
        const x = play(.3), top = Math.max(...x.L.map(Math.abs));
        const on = (/** @type {number[]} */ q) => q.findIndex((v, i) => (replay !== 'locate' || i >= 4800) && Math.abs(v) > top * .3);
        const l = on(x.L), r = on(x.R);
        assert(top > .01 && l >= 0 && r >= 0, replay + ': both ears sound');
        times.push((l - r) / 48);
        H.eng('stop');
      }
      return times;
    };
    try {
      await C.exec('studio.open', { name: 'sound-sides' });
      const right = await delay(1, { k: 'time', value: 500 }), left = await delay(3, { k: 'echo', value: 18 });
      assert(right.every(v => Math.abs(v - 0.5) < 0.05), 'the left ear later by 0.5 ms: ' + right);
      assert(left.every(v => Math.abs(v + 18) < 0.2), 'the right ear later by 18 ms: ' + left);
    }
    finally { if (window.S88State.U.room.id) C.exec('studio.leave'); A.setSong(start); }
  };
  T['inserts: reopening a song leaves a silenced oscillator quiet until Play'] = async () => {
    const { prog } = H.W.S88Effect.from(`effect "Always"
  state phase = 0
  phase = phase + 440 / sr
  phase = phase - floor(phase)
  left = sinTurns(phase) * 0.25
  right = left
end`);
    assert(prog);
    const peak = () => {
      let top = 0;
      H.engAudio(.2, 0, 220, (/** @type {Float32Array} */ l, /** @type {Float32Array} */ r) => {
        for (const ch of [l, r]) for (const v of ch) top = Math.max(top, Math.abs(v));
      });
      return top;
    };
    for (const master of [false, true]) {
      const s = M.initSong(1);
      s.micro = [prog];
      (master ? s.mix : s.tracks[0]).inserts = [M.insert({ type: 'USER', prog: 0, mix: 100, on: 1 })];
      H.eng('stop');
      for (let i = 0; i < 2; i++) {
        assert(H.eng('setSong', [JSON.stringify(s), 1]));
        const stopped = peak(); assert(stopped < 1e-6, 'silent until Play ' + [master, i, stopped]);
        H.eng('play');
        assert(peak() > .01, 'oscillator runs');
        H.eng('stop'); H.eng('allOff');
        const quiet = peak(); assert(quiet < 1e-6, 'panic ' + [master, i, quiet]);
      }
      // The new document can reach the audio thread before its queued Stop.
      H.eng('play');
      assert(peak() > .01);
      H.eng('stop');
      assert(H.eng('setSong', [JSON.stringify(s), 1]));
      assert(peak() < 1e-6, 'Stop and reopen in one block ' + master);
    }
  };
  return T;
};
