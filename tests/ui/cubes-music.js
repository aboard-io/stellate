// The first two cubes outside sound (docs/CUBE.md part two, steps 3 and 4), through the app: the harmony cube on CHORDS
// (chord.walk, prog.path, song.modulate; the SPL words of cube-harmony) and the rhythm cube on NOTES (rhythm.make,
// rhythm.density, rhythm.feel, track.clock; the SPL words of cube-rhythm). Each command one undo; the SPL words read
// what the app writes and agree with S88Chords and S88Rhythm; the screens reach the commands.
'use strict';
module.exports = (H, assert) => {
  const T = {}, M = H.M, V = H.V, A = window.S88App, C = window.S88C, U = window.S88State.U, HC = window.S88Chords, R = window.S88Rhythm;
  const json = x => JSON.stringify(x);
  const run = async src => { U.spl.src = src; const r = await A.splRun(src); H.frames(1); return r; };
  const fresh = async () => { await C.exec('song.init', {}, { confirmed: true }); H.frames(1); };
  const ks = () => ({ key: M.song.key, scale: M.song.scale });

  T['cubes: the harmony cube on CHORDS: walk the lattice, a sequence from a path, a key change; one undo each'] = async () => {
    const start = V.clone(M.song);
    try {
      await fresh(); C.exec('song.key', { value: 2 }); C.exec('song.scale', { value: 'DORIAN' }); H.frames(1);
      // RIVER's progression from a path: places from home
      const river = HC.fromText('Dm7 Bbmaj7 Cmaj7 Am7 A7', 1, ks()), path = HC.pathOf(river, ks());
      let h = window.S88Doc.history.length; assert(C.exec('prog.path', { p: 0, path }) !== false);
      assert.strictEqual(window.S88Doc.history.length, h + 1, 'one undo step');
      assert.deepStrictEqual(M.song.progs[0].chords.map(c => HC.name(c, ks())), ['Dm7', 'Bbmaj7', 'Cmaj7', 'Am7', 'A7'], 'the sequence from the path');
      assert.strictEqual(M.song.prog.text.split(' ').length, 5, 'the engine\'s chord line follows');
      assert(!C.can('prog.path', { p: 0, path: [[0, 0]] }) && /\[x, y, z\]/.test(C.whyNot('prog.path', { p: 0, path: [[0, 0]] })), 'a bad place is refused and said');
      // walk: an L flip from Dm adds Bb after it (two notes kept); the tip names it
      const n0 = M.song.progs[0].chords.length; assert(/Add Bb|Add A#/.test(C.tipOf('chord.walk', { p: 0, i: 0, move: 'L' })), C.tipOf('chord.walk', { p: 0, i: 0, move: 'L' }));
      C.exec('chord.walk', { p: 0, i: 0, move: 'L' }); const w = M.song.progs[0].chords[1];
      assert(M.song.progs[0].chords.length === n0 + 1 && HC.rootPc(w, ks()) === 10 && w.q === '7', 'Dm7 L: Bb, the flat seventh carried (Bb7): ' + json(w));
      V.undo(); assert.strictEqual(M.song.progs[0].chords.length, n0, 'one undo');
      assert(!C.can('chord.walk', { p: 0, i: 0, move: 'Q' }), 'a move is P, L, R, UP or DOWN');
      // the key change: the frame moves, every chord and every note written in the key with it; one undo
      const t = M.song.tracks.findIndex(x => x.mode === 0 || x.mode === 1); V.selectTrack(t);
      C.exec('note.add', { notes: [{ s: 0, n: 62, l: 2 }, { s: 4, n: 65, l: 2 }, { s: 8, n: 71, l: 2 }] }); // D F B: degrees 1, 3, 6 of D dorian
      const before = json(M.song), pat = () => M.song.tracks[t].patterns[V.patternIndex(t)];
      h = window.S88Doc.history.length; C.exec('song.modulate', { move: 'UP' }); assert.strictEqual(window.S88Doc.history.length, h + 1, 'one undo step');
      assert(M.song.key === 9 && M.song.scale === 'DORIAN', 'A dorian');
      assert.deepStrictEqual(pat().notes.map(q => q.n).slice(-3), [57, 60, 66], 'the notes by their degree: A C F#');
      assert.deepStrictEqual(HC.pathOf(M.song.progs[0].chords, ks()).map(e => e.at), path.map(e => e.at), 'the progression\'s path from home is the same');
      C.exec('song.modulate', { move: 'PARALLEL' }); assert(M.song.key === 9 && M.song.scale === 'MAJOR', 'the parallel of a minor mode: major');
      V.undo(); V.undo(); assert.strictEqual(json(M.song), before, 'undo, undo: as it was');
      C.exec('song.modulate', { move: 'RELATIVE' }); assert(M.song.key === 5 && M.song.scale === 'LYDIAN', 'D dorian\'s relative: F lydian, the same seven notes');
      V.undo(); assert(!C.can('song.modulate', { move: 'SIDEWAYS' }) && !C.can('song.modulate', { key: 3, scale: 'NOPE' }), 'a move or a key and scale the machine knows');
      // the screens: the harmony cube (CUBE, the page's first view): the moves arrows from the chord chosen, a triad
      // clicked added, HOME dragged a key change; WALK on the chord's row under VOICES; MOVE THE SONG under FIFTHS
      U.chords.p = 0; U.chords.sel = 0; C.exec('chords.view', { v: 0 }); H.page('chords'); H.frames(1);
      assert(H.hit('ch.cube.c0') && H.hit('ch.cube.c23') && H.hit('ch.cube.fp0'), 'CUBE: the harmony cube, in FRAMES: the 24 triads, the chords on them');
      for (let q = 0; q < HC.MOVES.length; ++q) assert(H.hit('ch.cube.mv' + q), 'the move ' + HC.MOVES[q] + ', an arrow in the cube');
      h = window.S88Doc.history.length; H.clickId('ch.cube.mv2'); assert.strictEqual(M.song.progs[0].chords.length, n0 + 1, 'a click on R walks'); assert.strictEqual(window.S88Doc.history.length, h + 1, 'one undo step'); V.undo();
      { const home = H.hit('ch.cube.mk0'), k0 = M.song.key; assert(home, 'HOME marked');
        const hx = home.x + home.w / 2, hy = home.y + home.h / 2, to = H.K.hits.find(q => /^ch\.cube\.c\d+$/.test(q.id) && !(hx >= q.x && hx < q.x + q.w && hy >= q.y && hy < q.y + q.h));
        H.drag(hx, hy, to.x + to.w / 2, to.y + to.h / 2);
        assert(M.song.key !== k0, 'HOME dragged a triad over: the song moves: ' + k0 + ' -> ' + M.song.key); V.undo(); assert.strictEqual(M.song.key, k0, 'one undo'); }
      h = window.S88Doc.history.length; H.clickId('ch.cube.c5'); assert.strictEqual(M.song.progs[0].chords.length, n0 + 1, 'a triad clicked: added after the chord chosen'); assert.strictEqual(window.S88Doc.history.length, h + 1, 'one undo step'); V.undo();
      C.exec('chords.view', { v: 1 }); H.frames(1);
      for (const mv of HC.MOVES) assert(H.hit('ch.walk' + mv), 'WALK ' + mv + ' on the chord\'s row');
      H.clickId('ch.walkR'); assert.strictEqual(M.song.progs[0].chords.length, n0 + 1, 'a click walks'); V.undo();
      C.exec('chords.view', { v: 2 }); H.page('chords'); H.frames(1); for (let j = 0; j < 4; ++j) assert(H.hit('ch.f.key' + j), 'MOVE THE SONG, button ' + j);
      H.clickId('ch.f.key1'); assert.strictEqual(M.song.key, 9, 'FIFTH UP'); V.undo(); C.exec('chords.view', { v: 0 });
    } finally { U.chords.sel = -1; U.chords.circle = false; U.chords.lattice = true; A.setSong(start); H.frames(1); }
  };

  T['cubes: the harmony cube in SPL: places, chords, the path of a sequence, set from a path, moves, walk, modulate; the app agrees'] = async () => {
    const start = V.clone(M.song);
    try {
      await fresh(); C.exec('song.key', { value: 2 }); C.exec('song.scale', { value: 'DORIAN' });
      C.exec('prog.path', { p: 0, path: HC.pathOf(HC.fromText('Dm7 Bbmaj7 Cmaj7 Am7 A7', 1, ks()), ks()) });
      const D = { key: 2, scale: 'DORIAN' }, show = x => window.S88Spl.show(x), expPath = show(HC.pathOf(M.song.progs[0].chords, D));
      const r = await run(['use "cube"', 'say progression_path(0)', 'say chord_at([1, 1, 0])', 'say place_of({root: "F#", q: "SUS4", beats: 2})', 'say harmony_move({at: [0, 0, 1], beats: 4, q: "DIM"}, "L")',
        'say lattice_point([1, 3, 1])', 'set_progression(0, [[0, 0, 1], {at: [1, 1, 0], beats: 8, add: "7"}])', 'walk_chord(0, 1, "UP")', 'modulate("DOWN")', 'say song.key'].join('\n'));
      assert(r.ok, 'line ' + r.line + ': ' + r.error);
      assert.strictEqual(r.out[0], expPath, 'progression_path agrees with S88Chords.pathOf: ' + r.out[0]);
      assert.strictEqual(r.out[1], show(HC.chordAt({ at: [1, 1, 0], beats: 4 }, D)), 'chord_at agrees: ' + r.out[1]);
      assert.strictEqual(r.out[2], show(HC.place({ root: 'F#', q: 'SUS4', beats: 2 }, D)), 'place_of agrees, off the lattice too: ' + r.out[2]);
      assert.strictEqual(r.out[3], show(HC.move({ at: [0, 0, 1], beats: 4, q: 'DIM' }, 'L')), 'harmony_move agrees (off the lattice: lands on the triad): ' + r.out[3]);
      assert.strictEqual(r.out[4], '[43, 96, 127]', 'lattice_point');
      assert.strictEqual(r.out[5], '7', 'modulate DOWN from D: G');
      assert.deepStrictEqual(M.song.progs[0].chords.map(c => c.q), ['MIN', '7', '7'], 'set from a path (Dm, A7 for two bars), then A7 walked up a fifth (E7) after it');
      assert.strictEqual(M.song.progs[0].chords[1].beats, 8, 'the place\'s beats');
      window.S88V.undo(); H.frames(1); assert.strictEqual(M.song.key, 2, 'the whole run, one undo');
    } finally { A.setSong(start); H.frames(1); }
  };

  T['cubes: the rhythm cube on NOTES: a bar from a place, the density swept, a feel, the clock; one undo each; SPL agrees'] = async () => {
    const start = V.clone(M.song);
    try {
      await fresh(); const t = M.song.tracks.findIndex(x => x.mode === 3); V.selectTrack(t); U.pad = 1; H.page('notes'); H.frames(1);
      const row = () => V.pattern().notes.filter(q => q.n === 1).map(q => q.s).sort((a, b) => a - b), n = V.pattern().len;
      let h = window.S88Doc.history.length; C.exec('rhythm.make', { pad: 1, x: 5 * 127 / n, y: 0, z: 0, a: 'EUCLID 5' });
      assert.strictEqual(window.S88Doc.history.length, h + 1, 'one undo step');
      assert.deepStrictEqual(row(), R.euclid(n, 5, 0), 'Euclid\'s five, exactly: ' + row());
      const other = V.pattern().notes.filter(q => q.n !== 1).length;
      C.exec('rhythm.density', { pad: 1, d: 1 }); assert.strictEqual(row().length, 6, 'a hit more: six');
      C.exec('rhythm.make', { pad: 1, x: 4 * 127 / n, y: 0, z: 0 }); assert.deepStrictEqual(row(), [0, 4, 8, 12].filter(s => s < n), 'METRIC at four hits: the beats');
      C.exec('rhythm.density', { pad: 1, d: 1 }); const five = row(); assert(five.length === 5 && [0, 4, 8, 12].every(s => five.includes(s)), 'a hit more keeps the four: ' + five);
      C.exec('rhythm.density', { pad: 1, d: -1 }); assert.deepStrictEqual(row(), [0, 4, 8, 12], 'and a hit fewer takes the same one away');
      assert.strictEqual(V.pattern().notes.filter(q => q.n !== 1).length, other, 'the other pads untouched');
      assert(!C.can('rhythm.make', { pad: 1, x: 64, a: 'WOBBLE' }) && /METRIC, SYNC, EUCLID/.test(C.whyNot('rhythm.make', { pad: 1, x: 64, a: 'WOBBLE' })), 'a corner it does not know is refused and said');
      // a pattern of the track as a corner: its bar is the lowest ranks
      const name = V.pattern().name; C.exec('rhythm.make', { pad: 1, x: 4 * 127 / n, y: 127, z: 0, b: 'PATTERN ' + name }); assert.deepStrictEqual(row(), [0, 4, 8, 12], 'PATTERN corner: its own four hits');
      // the nearest place, as the app says it and as SPL reads it
      const pl = A.rhythmPlace(C.ctx(), { pad: 1 }); assert(pl.miss === 0 && R.density(pl.at[0], n) === 4, 'the place nearest: ' + json(pl));
      const r = await run(['use "cube"', 'say bar_place(here.track, here.pattern, 1)', 'say rhythm_read(16, [40, 127, 0], "METRIC", "SYNC")', 'say rhythm_read(16, [40, 0, 0], "EUCLID 5", "SYNC")',
        'say rank_metric(16)', 'rhythm_make(1, [40, 64, 8])', 'sweep_density(1, -1)', 'feel_mix("STRAIGHT", "SWING", 100)', 'part_clock("FREE")'].join('\n'));
      assert(r.ok, 'line ' + r.line + ': ' + r.error);
      const show = x => window.S88Spl.show(x);
      assert.strictEqual(r.out[0], show(R.nearest([0, 4, 8, 12], { n })), 'bar_place agrees with S88Rhythm.nearest: ' + r.out[0]);
      assert.strictEqual(r.out[1], show(R.read({ n: 16 }, [40, 127, 0])), 'rhythm_read agrees (SYNC): ' + r.out[1]);
      assert.strictEqual(r.out[2], show(R.euclid(16, 5, 0)), 'rhythm_read agrees (EUCLID 5)');
      assert.strictEqual(r.out[3], show(R.metric(16)), 'rank_metric agrees');
      assert.strictEqual(row().length, R.read({ n }, [40, 64, 8]).length - 1, 'rhythm_make then a hit fewer');
      assert(V.pattern().notes.length && V.pattern().notes.every(q => q.o === (q.s % 2 ? 33 : 0)), 'SWING: every other step a triplet late, the rest on time');
      assert.strictEqual(M.song.tracks[t].clock, 'FREE', 'part_clock FREE');
      window.S88V.undo(); H.frames(1); assert.deepStrictEqual(row(), [0, 4, 8, 12], 'the script, one undo');
      // feel and clock as commands; the screens reach them
      h = window.S88Doc.history.length; C.exec('rhythm.feel', { a: 'STRAIGHT', b: 'ACCENT', f: 100 }); assert.strictEqual(window.S88Doc.history.length, h + 1);
      assert(V.pattern().notes.filter(q => q.n === 1 && q.s === 4).every(q => q.v === Math.round(100 * Math.pow(10, -2 / 20))), 'ACCENT: a quarter 2 dB down');
      C.exec('track.clock', { value: 'FREE' }); assert.strictEqual(M.song.tracks[t].clock, 'FREE'); V.undo(); assert.notStrictEqual(M.song.tracks[t].clock, 'FREE');
      U.more['notes.tools'] = 1; H.page('notes'); H.frames(1); assert(H.hit('pat.cube'), 'RHYTHM under MORE on NOTES'); delete U.more['notes.tools'];
      const items = A.rhythmItems(C.ctx()); assert(items.some(it => 'cmd' in it && it.cmd === 'rhythm.make') && items.some(it => 'cmd' in it && it.cmd === 'track.clock') && 'head' in items[0], 'the menu: the place, then the commands');
    } finally { delete U.more['notes.tools']; A.setSong(start); H.frames(1); }
  };
  return T;
};
