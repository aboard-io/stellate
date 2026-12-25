'use strict';
// The Table's commands (ui/os/app/tabletop.js, ui/os/core/tabletop.js)
module.exports = (H, assert) => {
  const { S88C: C, S88App: A, S88: M, S88Doc: doc, S88Tabletop: T } = window;
  const run = (id, a = {}) => C.exec('tabletop.' + id, a), now = () => A.tabletop();
  const apart = s => s.things.every((a, i) => s.things.every((b, j) => j <= i || Math.hypot(a.x - b.x, a.y - b.y) >= T.reach(T.kind(a.kind)) + T.reach(T.kind(b.kind)) - 0.2));
  return {
    'tabletop: put on a track, taken off, and one undo for each'() {
      const was = JSON.stringify(M.song.tracks); run('use', { t: 1 }); assert.equal(A.tabletopTrack(), 1); assert.equal(now().things.length, 3);
      assert.deepEqual(window.S88Schema.validate(M.song), []);
      run('use', { t: 2, preset: 'air' }); assert.equal(A.tabletopTrack(), 2, 'a song has one'); assert(!M.song.tracks[1].host);
      doc.undo(); assert.equal(A.tabletopTrack(), 1); doc.undo(); assert.equal(JSON.stringify(M.song.tracks), was);
      run('use', { t: 1 }); run('off'); assert.equal(now(), null);
    },
    'tabletop: nothing stands in anything else, and there is an end to it'() {
      run('use', { t: 1 }); for (let i = 0; i < T.MOST - 3; ++i) run('add', { kind: 'fan', x: 0, y: 0 });
      assert.equal(now().things.length, T.MOST); assert(apart(now())); assert(!C.can('tabletop.add', { kind: 'fan' })); assert(C.whyNot('tabletop.add', { kind: 'fan' }).includes(String(T.MOST)));
      run('move', { slot: 5, x: now().things[1].x, y: now().things[1].y }); assert(apart(now()));
      assert(!C.can('tabletop.add', { kind: 'in' }) && !C.can('tabletop.add', { kind: 'nothing' }));
    },
    'tabletop: only ends that fit are tied; what was led through is led on'() {
      run('use', { t: 1 }); assert(!C.can('tabletop.tie', { from: 2, to: 1 })); assert(!C.can('tabletop.tie', { from: 1, to: 1 })); assert(!C.can('tabletop.tie', { from: 0, to: 1, belt: true }));
      run('take', { slot: 1 }); assert.deepEqual(now().strings, [[0, 0, 2, 0, 100, 0]]);
      run('add', { kind: 'fan' }); run('add', { kind: 'fan', x: 80 }); run('tie', { from: 1, to: 3, belt: true }); assert(now().strings.some(q => q[5])); doc.undo(); assert(!now().strings.some(q => q[5]));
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
      const P = window.S88TapePath, slot = now().things.at(-1).slot, r = T.reach(T.kind('fan'));
      /** how near the tape's posts and the tape itself come to a thing */
      const near = x => { const q = A.tabletopTape(now()), path = P.solve(q.tape); return Math.min(...q.tape.things.filter(P.wraps).map(t => Math.hypot(t.x - x.x, t.y - x.y) - P.radius(t)), ...Array.from({ length: 300 }, (_, i) => { const e = P.point(path, i / 300); return Math.hypot(e.x - x.x, e.y - x.y); })); };
      const clear = () => now().things.filter(t => t.kind !== 'tape').every(t => near(t) >= T.reach(T.kind(t.kind)) - 0.2); assert(clear(), 'put on clear of what stood there'); assert(near(T.at(now(), slot)) > T.reach(T.kind('tape')) - 0.2, 'and its box clear of its own tape');
      const post = A.tabletopTape(now()).tape.things.find(P.wraps); run('add', { kind: 'fan', x: post.x, y: post.y }); assert(near(now().things.at(-1)) >= r - 0.2, 'a fan put on a post stands beside it');
      run('move', { slot, x: now().things[1].x, y: now().things[1].y }); assert(clear(), 'and the whole loop is moved clear of the rest'); assert.deepEqual(window.S88Schema.validate(M.song), []);
      run('take', { slot }); assert.equal(A.tabletopTape(now()), null); assert(M.song.tapeTable, 'taken off the Table, the song keeps its tape');
      run('use', { t: 1, preset: 'tape' }); assert(now().things.some(t => t.kind === 'tape')); assert(A.tabletopTape(now()));
    },
    async 'tabletop: a script sets it up'() {
      const r = await window.S88Spl.run('tabletop.use t=1\ntabletop.add kind="fan" x=60 y=0\ntabletop.set slot=3 key="SPEED" value=12\ntabletop.tie from=1 to=3', A.splHost); assert(r.ok, r.error && r.error.message);
      assert.equal(T.value(T.at(now(), 3), 'SPEED'), 12); assert(JSON.parse(T.spec(now(), M.song)).strings.some(q => q[0] === 1 && q[2] === 3));
    },
  };
};
