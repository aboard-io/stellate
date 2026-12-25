'use strict';
// The Table's commands (ui/os/app/tabletop.js, ui/os/core/tabletop.js)
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Tabletop: T } = window;
  const run = (id, a = {}) => C.exec('tabletop.' + id, a), now = () => A.tabletop();
  const Solid = window.S88TableSolid, all = s => T.bodies(s, T.loop(M.song));
  /** nothing on it in anything else, its microphones and the song's tape among them */
  const apart = s => { const l = all(s); return l.every((a, i) => l.slice(i + 1).every(b => Solid.gap(a, b) > -0.05)); };
  return {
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
      assert.equal(now().things.length, T.MOST); assert(apart(now())); assert(!C.can('tabletop.add', { kind: 'fan' })); assert(C.whyNot('tabletop.add', { kind: 'fan' }).includes(String(T.MOST)));
      run('move', { slot: 5, x: now().things[1].x, y: now().things[1].y }); assert(apart(now()));
      const at = now().things.map(t => [t.x, t.y]); run('place', { things: at.map((_, i) => [i, 0, 0, 0]), mics: [[0, 0, 0], [1, 0, 0]] }); assert(apart(now()), 'all of it let go in one spot'); doc.undo(); assert.deepEqual(now().things.map(t => [t.x, t.y]), at);
      run('turn', { slot: 0, value: 45 }); run('mic', { k: 0, x: now().things[3].x, y: now().things[3].y, z: 20 }); assert(apart(now()));
      assert(!C.can('tabletop.add', { kind: 'in' }) && !C.can('tabletop.add', { kind: 'nothing' }));
    },
    'tabletop: only ends that fit are tied; what was led through is led on'() {
      run('use', { t: 1 }); assert(!C.can('tabletop.tie', { from: 2, to: 1 })); assert(!C.can('tabletop.tie', { from: 1, to: 1 })); assert(!C.can('tabletop.tie', { from: 0, to: 1, belt: true }));
      run('take', { slot: 1 }); assert.deepEqual(now().strings, [[0, 0, 2, 0, 100, 0]]);
      run('add', { kind: 'fan' }); run('add', { kind: 'fan', x: 80 }); run('tie', { from: 1, to: 3, belt: true }); assert(now().strings.some(q => q[5]));
      const [a, b] = [1, 3].map(k => T.at(now(), k)); run('move', { slot: 0, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); assert(now().strings.some(q => q[5]), 'what is put in the way of a belt stands beside it, or under it'); doc.undo(); doc.undo(); assert(!now().strings.some(q => q[5]));
      run('add', { kind: 'fan', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); const mid = now().things.at(-1); run('move', { slot: 3, x: 2 * mid.x - a.x, y: 2 * mid.y - a.y }); assert(!C.can('tabletop.tie', { from: 1, to: 3, belt: true }), 'and no belt goes through a fan');
    },
    'tabletop: a drag is one undo, a kept move stays, any junk is a table'() {
      run('use', { t: 1 }); const at = () => T.value(T.at(now(), 1), 'SPEED'), was = at();
      for (const value of [10, 20, 30]) C.exec('tabletop.set', { slot: 1, key: 'SPEED', value }, { merge: 'drag' }); assert.equal(at(), 30); doc.undo(); assert.equal(at(), was);
      run('gesture', { slot: 1, key: 'SPEED', list: [0, 10, 4, 90] }); run('gesture', { slot: 1, key: 'SPEED', list: [2, 50, 3, 60] }); assert.deepEqual(now().gestures[0][2], [0, 10, 2, 50, 3, 60, 4, 90]); run('forget'); assert(!now().gestures);
      for (const s of [null, 7, { things: [null, { slot: 0, kind: 'x' }, { slot: 0, kind: 'fan', x: 'q', set: { SPEED: 1e9 } }, { slot: 0, kind: 'fan' }], strings: [[0, 0, 0, 0], 4, null], mics: 'x', gestures: [[9]] }]) { const q = T.state(s); assert(q.things.length <= 1); assert.equal(q.strings.length, 0); assert.deepEqual(T.state(q), q); }
    },
    async 'tabletop: what a ball strikes is written down on a new track'() {
      run('use', { t: 1, preset: 'first' }); assert(!C.can('tabletop.print')); run('use', { t: 1, preset: 'ball' }); const n = M.song.tracks.length, call = M.call, asked = [];
      M.call = async (...a) => { asked.push(a); return [0, 60, 0.5, 3.98, 60, 1, 7.25, 62, 0.2]; };
      try { await run('print'); } finally { M.call = call; }
      assert.equal(asked[0][0], 'tabletopHits'); const tr = M.song.tracks[n]; assert.deepEqual(tr.patterns[0].notes.map(q => [q.s, q.o || 0, q.n]), [[0, 0, 60], [4, -2, 60], [7, 25, 62]]); assert.deepEqual(window.S88Schema.validate(M.song), []); doc.undo(); assert.equal(M.song.tracks.length, n);
    },
    'tabletop: the tape machine brings the tape with it, once, and nothing stands in its loop'() {
      run('use', { t: 1 }); assert(!M.song.tapeTable); const was = JSON.stringify(M.song); run('add', { kind: 'tape', x: 10, y: 10 }); assert(M.song.tapeTable.things.length > 2); assert(!C.can('tabletop.add', { kind: 'tape' }), 'one to a song');
      doc.undo(); assert.equal(JSON.stringify(M.song), was, 'the machine and its tape are one step'); doc.redo();
      const slot = now().things.at(-1).slot; assert(T.loop(M.song).length > 10); assert(apart(now()), 'put on clear of what stood there, and its box clear of its own tape');
      const box = all(now()).find(b => b.id === 'g' + slot), own = T.kind('tape').solids.length; assert(Solid.clear({ ...box, solids: box.solids.slice(0, own), flat: null, id: 'box' }, [{ ...box, solids: box.solids.slice(own), flat: null }]));
      const post = A.tabletopTape(now()).tape.things.find(window.S88TapePath.wraps); run('add', { kind: 'fan', x: post.x, y: post.y }); assert(apart(now()), 'a fan put on a post stands beside it'); const f = now().things.at(-1); assert(Math.hypot(f.x - post.x, f.y - post.y) < 40);
      run('move', { slot, x: now().things[1].x, y: now().things[1].y }); assert(apart(now()), 'and the whole loop is moved clear of the rest'); assert.deepEqual(window.S88Schema.validate(M.song), []);
      run('take', { slot }); assert.equal(A.tabletopTape(now()), null); assert(M.song.tapeTable, 'taken off the Table, the song keeps its tape');
      run('use', { t: 1, preset: 'tape' }); assert(now().things.some(t => t.kind === 'tape')); assert(A.tabletopTape(now()));
    },
    async 'tabletop: a script sets it up'() {
      const r = await window.S88Spl.run('tabletop.use t=1\ntabletop.add kind="fan" x=60 y=0\ntabletop.set slot=3 key="SPEED" value=12\ntabletop.tie from=1 to=3', A.splHost); assert(r.ok, r.error && r.error.message);
      assert.equal(T.value(T.at(now(), 3), 'SPEED'), 12); assert(JSON.parse(T.spec(now(), M.song)).strings.some(q => q[0] === 1 && q[2] === 3));
    },
  };
};
