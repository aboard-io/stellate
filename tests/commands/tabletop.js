'use strict';
// The Table's commands (ui/os/app/tabletop.js, ui/os/core/tabletop.js)
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Tabletop: T } = window;
  const run = (id, a = {}) => C.exec('room.' + id, a), now = () => A.tabletop();
  const Solid = window.S88TableSolid, all = s => T.bodies(s, T.loop(M.song));
  /** nothing on it in anything else, its microphones and the song's tape among them */
  const apart = s => { const l = all(s); return l.every((a, i) => l.slice(i + 1).every(b => Solid.gap(a, b) > -0.05)); };
  return {
    async 'room: the trumpet, its fingers, a dent and a shared bag'() {
      await run('use', { preset: 'trumpet' });
      const slot = now().things.find(t => t.kind === 'trumpet').slot;
      const horn = () => T.at(now(), slot);
      for (const key of ['FIRST', 'SECOND', 'THIRD', 'LENGTH', 'LIPS', 'BREATH']) {
        run('set', { slot, key, value: 80 });
        assert.equal(T.value(horn(), key), 80);
      }
      run('lay', { slot, what: 'dent', key: 45, along: 60 });
      assert.deepEqual([...horn().lies[0]], ['dent', 45, 60]);
      run('carry', { slot, one: 0, along: 30 });
      assert.equal(horn().lies[0][2], 30);
      run('lift', { slot, one: 0 });
      assert(!horn().lies.length);
      run('wear', { slot, what: 'dent', which: 35, how: 40 });
      assert.deepEqual([...horn().worn[0]], ['dent', 35, 40]);
      run('mend', { slot });
      assert.equal(horn().mends, 1);
      run('add', { kind: 'bagpipe-trumpet' });
      assert(now().things.some(t => t.kind === 'bagpipe-trumpet'));
      assert.deepEqual(window.S88Schema.validate(M.song), []);
    },
    async 'room: a piece replaces even a furnished song, and one undo restores it'() {
      run('use', { preset: 'first' });
      const before = JSON.stringify(M.song), n = doc.history.length;
      assert(window.S88L.songChanged());
      assert(await run('use', { preset: 'duet-in-stone' }));
      assert.equal(doc.history.length, n + 1);
      assert.equal(M.song.bpm, 60);
      assert(now().things.some(t => t.kind === 'cello'));
      assert(M.song.tracks.some(t => t.patterns.some(p => p.notes.length)));
      assert(!A.playing());
      doc.undo();
      assert.equal(JSON.stringify(M.song), before);
    },
    async 'tabletop: things by name, a table with the first of them, and all in time at once'() {
      const go = (id, a) => C.run('room.' + id, a), led = () => now().strings.map(q => [q[0], q[2]].map(k => T.called(now(), T.at(now(), k))).join(q[5] ? '=' : '>'));
      assert.equal(now(), null); await go('bring', { preset: 'drums' }); assert(now().things.some(t => t.kind === 'mainspring')); assert(led().includes('Way in>Way out'));
      doc.undo(); assert.equal(now(), null); await go('bring', { preset: 'drums' }); await go('add', { kind: 'tape' }); assert(M.song.tapeTable);
      await go('tie', { from: 'Snare', to: 'Tape machine' }); assert(led().includes('Snare>Tape machine')); const n = now().strings.length;
      await go('tie', { from: 'Big drum', to: 'Tape machine', instead: 'Snare' }); assert(led().includes('Big drum>Tape machine')); assert(!led().includes('Snare>Tape machine')); assert.equal(now().strings.length, n);
      const no = await go('take', { slot: 'Trumpet' }); assert(!no.ok); assert(/Big drum/.test(no.why), no.why);
      assert(!C.when('room.inTime', {})); C.exec('room.tape.lock', { value: 'FREE' }); C.exec('room.tape.secs', { value: 9.1 }); await go('set', { slot: 'Spring drive', key: 'CLOCK', value: 50 });
      assert.equal(A.tabletopAstray().length, 2); await go('inTime', {}); assert.equal(A.tabletopAstray().length, 0); assert.equal(M.song.tapeTable.lock, 'BARS'); assert.equal(M.song.tapeTable.bars % 1, 0);
      doc.undo(); assert.equal(A.tabletopAstray().length, 2, 'one step');
    },
    'tabletop: a longer tape makes way for itself, in one step'() {
      run('use', { preset: 'tape', t: 1 }); assert(apart(now())); const was = JSON.stringify(now().things.map(t => [t.slot, t.x, t.y]));
      for (const value of [14, 40, 2]) { C.exec('room.tape.bars', { value }); assert(apart(now()), value + ' bars'); }
      doc.undo(); doc.undo(); doc.undo(); assert.equal(JSON.stringify(now().things.map(t => [t.slot, t.x, t.y])), was, 'one undo for each');
    },
    'tabletop: a television between two marks of its head says what its page says, and no number that is none is kept'() {
      run('use', { preset: 'videotape', t: 1 }); const t = now().things.find(q => q.kind === 'screen'); run('set', { slot: t.slot, key: 'HEAD', value: 10 }); assert.equal(C.whyNot('room.clip', { slot: t.slot }), window.S88L10n.t('screen-why-straight'));
      const s = T.acts.gesture(now(), { slot: t.slot, key: 'SIZE', list: [0, NaN] }); assert.equal(typeof s, 'string'); assert(!T.state({ ...now(), gestures: [[t.slot, 'SIZE', [0, Infinity]]] }).gestures);
    },
    'tabletop: wheels in each other\u2019s teeth go aside together'() {
      const wheels = s => { const q = T.trains(s); return s.things.filter(t => q[t.slot]).map(t => q[t.slot].root); };
      run('use', { t: 1, preset: 'drums' }); const was = wheels(now()), s = now(), spring = s.things.find(t => t.kind === 'mainspring');
      const next = T.state({ ...s, things: [{ slot: 20, kind: 'fan', x: spring.x + 2, y: spring.y, turn: 0, set: {} }, ...s.things] });
      assert(next.things.find(t => t.slot === spring.slot).x !== spring.x || next.things.find(t => t.slot === spring.slot).y !== spring.y); assert.deepEqual(wheels(next), was); assert(apart(next));
    },
    'tabletop: what is thrown lies where it came to rest, a dozen at most, and is gathered, one undo for each'() {
      run('use', { t: 1, preset: 'piano-prepared' }); const slot = now().things.find(t => t.kind === 'piano').slot, lies = [slot, -126, 4, 78.6, 0, 0.7071, 0, -0.7071];
      run('throw', { what: 'brick', lies }); assert.deepEqual(JSON.parse(JSON.stringify(now().thrown)), [['brick', ...lies]]); assert.deepEqual(window.S88Schema.validate(M.song), []);
      doc.undo(); assert(!now().thrown?.length); doc.redo(); for (let i = 0; i < 14; ++i) run('throw', { what: 'coin', lies: [-1, i * 3, 90, 0.1, 0, 0, 0, 1] });
      assert.equal(now().thrown.length, 12); assert(now().thrown.every(q => q[0] === 'coin')); run('gather', { one: 0 }); assert.equal(now().thrown.length, 11); run('gather'); assert(!now().thrown?.length); doc.undo(); assert.equal(now().thrown.length, 11);
      assert(!C.when('room.throw', { what: 'piano' })); run('take', { slot }); assert(now().thrown.every(q => q[1] !== slot));
    },
    'tabletop: put on a track, taken off, and one undo for each'() {
      const was = JSON.stringify(M.song.tracks); run('use', { t: 1 }); assert.equal(A.tabletopTrack(), 1); assert.equal(now().things.length, 3);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      run('use', { t: 2, preset: 'air' }); assert.equal(A.tabletopTrack(), 2, 'a song has one'); assert(!M.song.tracks[1].host);
      doc.undo(); assert.equal(A.tabletopTrack(), 1); doc.undo(); assert.equal(JSON.stringify(M.song.tracks), was);
      run('use', { t: 1 }); run('off'); assert.equal(now(), null);
    },
    'tabletop: one pour at the start of a round, stopped or undone'() {
      run('use', { t: 1, preset: 'harp-window' });
      run('pour', { x: 4, y: 12, grams: 20 });
      assert.deepEqual(JSON.parse(T.spec(now())).pour, [4, 12, 20]);
      run('pour', { x: 4, y: 12, grams: 0 });
      assert(!now().pour);
      doc.undo();
      assert.deepEqual(now().pour, [4, 12, 20]);
    },
    'tabletop: nothing stands in anything else, and there is an end to it'() {
      run('use', { t: 1 });
      for (let i = 0; i < T.MOST - 3; ++i) {
        const before = now();
        run('add', { kind: 'fan', x: 0, y: 0 });
        assert.deepEqual(now().things.slice(0, -1), before.things);
        assert.deepEqual(now().mics, before.mics);
      }
      assert.equal(now().things.length, T.MOST); assert(apart(now())); assert(!C.can('room.add', { kind: 'fan' })); assert(C.whyNot('room.add', { kind: 'fan' }).includes(String(T.MOST)));
      run('move', { slot: 5, x: now().things[1].x, y: now().things[1].y }); assert(apart(now()));
      const at = now().things.map(t => [t.x, t.y]); run('place', { things: at.map((_, i) => [i, 0, 0, 0]), mics: [[0, 0, 0], [1, 0, 0]] }); assert(apart(now()), 'all of it let go in one spot'); doc.undo(); assert.deepEqual(now().things.map(t => [t.x, t.y]), at);
      run('turn', { slot: 0, value: 45 }); run('mic', { k: 0, x: now().things[3].x, y: now().things[3].y, z: 20 }); assert(apart(now()));
      assert(!C.can('room.add', { kind: 'in' }) && !C.can('room.add', { kind: 'nothing' }));
    },
    'tabletop: only ends that fit are tied; what was led through is led on'() {
      run('use', { t: 1 }); assert(!C.can('room.tie', { from: 2, to: 1 })); assert(!C.can('room.tie', { from: 1, to: 1 })); assert(!C.can('room.tie', { from: 0, to: 1, belt: true }));
      run('take', { slot: 1 }); assert.deepEqual(now().strings, [[0, 0, 2, 0, 100, 0]]);
      run('add', { kind: 'fan' }); run('add', { kind: 'fan', x: 80 }); run('tie', { from: 1, to: 3, belt: true }); assert(now().strings.some(q => q[5]));
      const [a, b] = [1, 3].map(k => T.at(now(), k)); run('move', { slot: 0, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); assert(now().strings.some(q => q[5]), 'what is put in the way of a belt stands beside it, or under it'); doc.undo(); doc.undo(); assert(!now().strings.some(q => q[5]));
      run('add', { kind: 'fan', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); const mid = now().things.at(-1); run('move', { slot: 3, x: 2 * mid.x - a.x, y: 2 * mid.y - a.y }); assert(!C.can('room.tie', { from: 1, to: 3, belt: true }), 'and no belt goes through a fan');
    },
    'tabletop: a drag is one undo, a kept move stays, any junk is a table'() {
      run('use', { t: 1 }); const at = () => T.value(T.at(now(), 1), 'SPEED'), was = at();
      for (const value of [10, 20, 30]) C.exec('room.set', { slot: 1, key: 'SPEED', value }, { merge: 'drag' }); assert.equal(at(), 30); doc.undo(); assert.equal(at(), was);
      run('gesture', { slot: 1, key: 'SPEED', list: [0, 10, 4, 90] }); run('gesture', { slot: 1, key: 'SPEED', list: [2, 50, 3, 60] }); assert.deepEqual(now().gestures[0][2], [0, 10, 2, 50, 3, 60, 4, 90]); run('forget'); assert(!now().gestures);
      for (const s of [null, 7, { things: [null, { slot: 0, kind: 'x' }, { slot: 0, kind: 'fan', x: 'q', set: { SPEED: 1e9 } }, { slot: 0, kind: 'fan' }], strings: [[0, 0, 0, 0], 4, null], mics: 'x', gestures: [[9]] }]) { const q = T.state(s); assert(q.things.length <= 1); assert.equal(q.strings.length, 0); assert.deepEqual(T.state(q), q); }
    },
    async 'tabletop: what a ball strikes is written down on a new track'() {
      run('use', { t: 1, preset: 'first' }); assert(!C.can('room.print')); run('use', { t: 1, preset: 'ball' }); const n = M.song.tracks.length, call = M.call, asked = [];
      M.call = async (...a) => { asked.push(a); return [0, 60, 0.5, 3.98, 60, 1, 7.25, 62, 0.2]; };
      try { await run('print'); } finally { M.call = call; }
      assert.equal(asked[0][0], 'tabletopHits'); const tr = M.song.tracks[n]; assert.deepEqual(tr.patterns[0].notes.map(q => [q.s, q.o || 0, q.n]), [[0, 0, 60], [4, -2, 60], [7, 25, 62]]); assert.deepEqual(window.S88Schema.validate(M.song), []); doc.undo(); assert.equal(M.song.tracks.length, n);
    },
    async 'tabletop: of a round of sixty-four bars the first sixteen are written down'() {
      run('use', { t: 1, preset: 'drums' }); run('bars', { value: 64 }); assert.equal(now().bars, 64); const n = M.song.tracks.length, call = M.call; if (n >= A.maxTracks()) return;
      M.call = async (_what, _spec, slot) => (slot === 1 ? [0, 36, 1, 250, 36, 0.5, 300, 36, 1, 1020, 36, 1] : []); try { await run('printAll'); } finally { M.call = call; }
      assert.equal(M.song.tracks.length, n + 1, 'a track was made'); assert.equal(M.song.tracks[n].patterns[0].notes.length, 2); assert.deepEqual(window.S88Schema.validate(M.song), []);
    },
    'tabletop: the tape machine brings the tape with it, once, and nothing stands in its loop'() {
      run('use', { t: 1 }); assert(!M.song.tapeTable); const was = JSON.stringify(M.song); run('add', { kind: 'tape', x: 10, y: 10 }); assert(M.song.tapeTable.things.length > 2); assert(!C.can('room.add', { kind: 'tape' }), 'one to a song');
      doc.undo(); assert.equal(JSON.stringify(M.song), was, 'the machine and its tape are one step'); doc.redo();
      const slot = now().things.at(-1).slot; assert(T.loop(M.song).length > 10); assert(apart(now()), 'put on clear of what stood there, and its box clear of its own tape');
      const box = all(now()).find(b => b.id === 'g' + slot), own = T.kind('tape').solids.length; assert(Solid.clear({ ...box, solids: box.solids.slice(0, own), flat: null, id: 'box' }, [{ ...box, solids: box.solids.slice(own), flat: null }]));
      const post = A.tabletopTape(now()).tape.things.find(window.S88TapePath.wraps); run('add', { kind: 'fan', x: post.x, y: post.y }); assert(apart(now()), 'a fan put on a post stands beside it'); const f = now().things.at(-1); assert(Math.hypot(f.x - post.x, f.y - post.y) < 40);
      run('move', { slot, x: now().things[1].x, y: now().things[1].y }); assert(apart(now()), 'and the whole loop is moved clear of the rest'); assert.deepEqual(window.S88Schema.validate(M.song), []);
      run('take', { slot }); assert.equal(A.tabletopTape(now()), null); assert(M.song.tapeTable, 'taken off the Table, the song keeps its tape');
      run('use', { t: 1, preset: 'tape' }); assert(now().things.some(t => t.kind === 'tape')); assert(A.tabletopTape(now()));
    },
    'tabletop: pegs put in, taken out, slid and raised, and why not'() {
      run('use', { t: 1, preset: 'drums' }); assert.deepEqual(window.S88Schema.validate(M.song), []); assert(apart(now())); const pins = slot => T.at(now(), slot).pins;
      run('pins', { slot: 1, list: [[4, 80], [0, 90], [4.05, 10], [99, 5]] }); assert.deepEqual(pins(1), [[0, 90], [4, 80]]); run('pin', { slot: 1, step: 6, high: 50 }); run('pin', { slot: 1, step: 4, high: 20 }); assert.deepEqual(pins(1), [[0, 90], [4, 20], [6, 50]]);
      run('slide', { slot: 1, step: 6, to: 6.5 }); assert.deepEqual(pins(1)[2], [6.5, 50]); run('slide', { slot: 1, step: 0, to: -1 }); assert.deepEqual(pins(1)[2], [15, 90], 'back past the first hole it is the last'); run('unpin', { slot: 1, step: 15 }); assert.equal(pins(1).length, 2);
      const no = (id, a) => { assert(!C.when('room.' + id, a)); return C.whyNot('room.' + id, a); }; assert(no('unpin', { slot: 1, step: 3 })); assert(no('pin', { slot: 1, step: 16 })); assert(no('pin', { slot: 0, step: 1 })); assert(no('slide', { slot: 1, step: 4, to: 6.5 }));
      doc.undo(); assert.equal(pins(1).length, 3, 'each is one undo');
    },
    'tabletop: a wheel of another size keeps its place in the train, and nothing stands in anything'() {
      run('use', { t: 1, preset: 'drums' }); for (const [slot, count] of [[1, 5], [4, 12], [6, 32], [1, 24], [3, 7]]) { const d = T.dial(T.kind('pegwheel'), 'COUNT'); run('set', { slot, key: 'COUNT', value: T.asked(d, count) }); assert.equal(T.steps(T.at(now(), slot)), count); const t = T.trains(now()); assert(Object.values(t).every(q => q.root === 0 && !q.jam), `${slot} to ${count}: ` + JSON.stringify(t)); }
    },
    'tabletop: a whole machine stood beside what is there, and moved as one'() {
      run('use', { t: 1 }); const n = now().things.length; run('bring', { preset: 'drums' }); assert(now().things.length > n + 5); assert(apart(now())); const drive = now().things.find(t => t.kind === 'mainspring'), was = JSON.stringify(T.trains(now()));
      run('shift', { slot: drive.slot, x: drive.x + 30, y: drive.y - 40 }); assert(T.at(now(), drive.slot).x > drive.x + 5); assert.equal(JSON.stringify(T.trains(now())), was); assert(apart(now())); assert.deepEqual(window.S88Schema.validate(M.song), []);
    },
    'tabletop: the program\'s own drummers on the wheels, in the time they are written in'() {
      run('use', { t: 1, preset: 'drums' }); const on = lane => { const w = now().things.find(t => T.kind(t.kind).pins && T.WANTS[Math.round(T.meant(T.dial(T.kind(t.kind), 'STRIKES'), T.value(t, 'STRIKES')))][0] === lane); return w && w.pins.map(q => q[0]).join(); };
      run('pattern', { name: 'house' }); assert.equal(on('K'), '0,4,8,12'); assert.equal(on('O'), '2,6,10,14'); assert.equal(on('S'), '4,7,12,15', 'no snare: the claps are on it'); assert(A.tabletopBeats().length > 200);
      for (const g of A.tabletopBeats().filter((_, i) => i % 9 === 0)) { run('pattern', { name: g.name }); const t = T.trains(now()); assert(Object.values(t).every(q => q.root === 0 && !q.jam), g.name); assert(apart(now()), g.name); assert(now().things.some(x => x.pins?.length)); }
      assert(!C.when('room.pattern', { name: 'no such music' }));
    },
    async 'tabletop: from a drum track to the wheels, and from the wheels to a drum track'() {
      run('use', { t: 1, preset: 'drums' }); const k = M.song.tracks.findIndex(t => t.mode === 3 && t.patterns.some(p => p.notes.length)); assert(k >= 0); run('learn', { track: k }); assert(now().things.some(t => t.pins?.length)); const n = M.song.tracks.length, call = M.call;
      if (n >= A.maxTracks()) return; M.call = async (_what, _spec, slot) => (slot === 1 ? [0, 36, 1, 8.03, 36, 0.5] : slot === 2 ? [4, 38, 0.8] : []); try { await run('printAll'); } finally { M.call = call; }
      const tr = M.song.tracks[n]; assert.equal(tr.mode, 3); assert.equal(tr.patterns[0].notes.length, 3); assert.equal(tr.patterns[0].notes[0].n, 0); assert.deepEqual(window.S88Schema.validate(M.song), []);
    },
    'tabletop: a thing laid on the piano, carried and taken off, each one Undo, and its pattern given to a track with none'() {
      const t = M.song.tracks.findIndex(q => q.mode !== 3 && !q.patterns.some(p => p.notes?.length)); if (t >= 0) run('use', { t, preset: 'piano-prepared' }); else run('use', { t: 1, preset: 'piano-prepared' });
      const slot = now().things.find(q => q.kind === 'piano').slot, lies = () => JSON.stringify(T.at(now(), slot).lies.map(q => q[0])), was = lies(); if (t >= 0) assert(M.song.tracks[t].patterns[0].notes.length > 20);
      run('lay', { slot, what: 'coin', key: 67, along: 45 }); assert.equal(T.at(now(), slot).lies.length, 3); run('carry', { slot, one: 2, along: 60 }); assert.equal(T.at(now(), slot).lies[2][2], 60);
      A.undo(); assert.equal(T.at(now(), slot).lies[2][2], 45); A.undo(); assert.equal(lies(), was); A.redo(); A.undo();
      run('lift', { slot, one: 0 }); assert.equal(T.at(now(), slot).lies.length, 1); assert.deepEqual(window.S88Schema.validate(M.song), []); assert(!C.when('room.lay', { slot: 99, what: 'coin', key: 60, along: 30 }));
    },
    'tabletop: a part of another material, one of many or all, each one Undo, and never one it cannot be'() {
      run('use', { t: 1, preset: 'marimba-clay' }); const slot = now().things.find(q => q.kind === 'marimba').slot, made = () => T.at(now(), slot).made || {}, spec = () => JSON.parse(T.spec(now(), M.song)).things.find(q => q.slot === slot).made;
      run('make', { slot, part: 'BAR', of: 'glass', one: 12 }); assert.deepEqual({ ...made() }, { 'BAR.12': 'glass' }); assert.deepEqual(spec(), [[0, 12, 'glass']]); assert.deepEqual(window.S88Schema.validate(M.song), []);
      run('make', { slot, part: 'BAR', of: 'maple' }); assert.deepEqual({ ...made() }, { BAR: 'maple' }); A.undo(); assert.deepEqual({ ...made() }, { 'BAR.12': 'glass' }); A.undo(); assert.deepEqual({ ...made() }, {});
      assert(!C.can('room.make', { slot, part: 'BAR', of: 'gut' })); assert(C.whyNot('room.make', { slot, part: 'BAR', of: 'gut' }));
    },
    async 'tabletop: a script sets it up'() {
      const r = await window.S88Spl.run('room.use track=1\nroom.add kind="fan" x=60 y=0\nroom.set slot=3 key="SPEED" value=12\nroom.tie from=1 to=3', A.splHost); assert(r.ok, r.error && r.error.message);
      assert.equal(T.value(T.at(now(), 3), 'SPEED'), 12); assert(JSON.parse(T.spec(now(), M.song)).strings.some(q => q[0] === 1 && q[2] === 3));
    },
    async 'tabletop: a roll is cut from a track or from notes, torn, taken out; the piano is worn, mended and kept as it is'() {
      run('use', { t: 1, preset: 'piano-prepared' }); const slot = now().things.find(t => t.kind === 'piano').slot, it = () => T.at(now(), slot);
      assert(!C.can('room.tear', { slot, at: 4 })); assert(C.whyNot('room.tear', { slot, at: 4 })); run('roll', { slot, notes: [0, 60, 2, 90, 4, 64, 2, 90, 8, 0, 4, 100], name: 'Two notes' });
      assert.equal(it().roll.length, 16); assert.equal(JSON.parse(T.spec(now())).things.find(t => t.slot === slot).roll.holes.length, 3); assert.deepEqual(window.S88Schema.validate(M.song), []);
      run('tear', { slot, at: 5, key: 60, size: 40 }); assert(T.holes(it().roll).holes.length > 10); run('tear', { slot, at: 9, key: 60, size: 100 }); assert.equal(T.holes(it().roll).parts, 9); doc.undo(); assert.equal(T.holes(it().roll).parts, -1);
      const from = M.song.tracks.findIndex((x, k) => k !== 1 && x.mode !== 4 && x.mode !== 3 && x.patterns?.some(p => p.notes?.length)); if (from >= 0) { run('roll', { slot, track: from }); assert(it().roll.notes.length >= 4); assert.equal(it().roll.notes.filter((v, i, l) => i % 4 === 1 && v === 0).length > 0, true, 'and its pedal'); }
      assert(!C.can('room.roll', { slot, track: 99 })); assert(!C.can('room.roll', { slot, track: 1 }));
      run('wear', { slot, what: 'string', which: 60, how: 2 }); run('wear', { slot, what: 'leg', which: 1, how: 100 }); assert.deepEqual(it().worn, [['string', 60, 2], ['leg', 1, 100]]); run('wear', { slot, what: 'string', which: 60, how: 0 }); assert.equal(it().worn.length, 1);
      run('mend', {}); assert(!it().worn); assert.equal(it().mends, 1); assert(!it().roll?.tears?.length); doc.undo(); assert.equal(it().worn.length, 1);
      const call = M.call; M.call = async name => (name === 'tabletopWorn' ? [0, 72, 1, 6, 0, 40] : null); try { await run('scars', { slot }); } finally { M.call = call; } assert.deepEqual(it().worn, [['string', 72, 1], ['crack', 0, 40]]);
      run('unroll', { slot }); assert(!it().roll); for (const roll of [7, { notes: 'x' }, { notes: [NaN, 60, 1, 1] }, { notes: [0, 60, 2, 900], tears: [3, [1]], length: -4 }]) { const q = T.state({ ...now(), things: now().things.map(t => ({ ...t, roll, worn: [[], ['x', 1, 2], ['string', 999, 99]] })) }); assert(T.spec(q)); }
    },
    'tabletop: a look of the Room is kept with the song, undone, and changes nothing the engine is told': () => {
      run('use', { t: 1, preset: 'first' }); const told = T.spec(now());
      for (const value of T.STYLES) { run('style', { value }); assert.equal(it_style(), value === 'PHOTO' ? undefined : value); assert.equal(T.spec(now()), told); }
      doc.undo(); assert.equal(it_style(), 'PEN'); assert(!C.can('room.style', { value: 'OIL' }));
      function it_style() { return now().style; }
    },
  };
};
