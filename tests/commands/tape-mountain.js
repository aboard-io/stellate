// THE TAPE MOUNTAIN's commands (docs/TAPE-MOUNTAIN.md; ui/os/app/tape-mountain.js, ui/os/core/tape-ground.js) into the real
// engine: the tape's true length over the ground, the mountain made larger, and loudspeakers and microphones whose places are
// heard. What the air does sample by sample is tests/s88tapeair.cpp.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, P = window.S88TapePath, G = window.S88TapeGround, T = {};
  const run = async (id, args) => { const r = await C.exec(id, args || {}); await H.tick(3); H.frames(2); await H.tick(2); return r; };
  const t = () => M.song.tapeTable, now = () => M.tapeTable, near = (a, b, d, why) => assert(Math.abs(a - b) <= d, (why || '') + ' ' + a + ' / ' + b);
  T['tape mountain: every mountain is a song the schema knows, and the loop is as long as the tape over the ground'] = async () => {
    for (const x of A.tapeHills) {
      await run('tapeHill.use', { value: x.id }); assert.deepStrictEqual(window.S88Schema.validate(M.song), [], x.id);
      const W = G.on(t().hill), p = W.solve(t().things); near(p.length, t().cm, 0.01, x.id); near(A.tapeSecs(), t().cm / t().speed, 0.02, x.id);
      // walked step by step, it is that long, one closed line, and it goes over the top
      let q = W.point(p, 0), d = 0, top = 0; const n = 20000; for (let i = 1; i <= n; ++i) { const r = W.point(p, i / n), l = Math.hypot(r.x - q.x, r.y - q.y, r.z - q.z); assert(l < p.length / n * 1.05, x.id + ': one line, ' + l); d += l; top = Math.max(top, r.z); q = r; } near(d, p.length, p.length * 0.002, x.id);
      near(top, t().hill.h + G.LIFT, t().hill.h * 0.05 + 100, 'over the top'); assert(p.length > p.flat.length * 1.05, 'the slope counts: ' + p.length + ' / ' + p.flat.length);
      t().things.forEach((o, k) => { if (P.wraps(o)) near(o.at, p.at[k], 1e-6); });
      for (const s of [0.01, 0.2, 0.37, 0.5, 0.81]) { const a = W.point(p, s); near(W.nearest(p, a.x, a.y).s, s, 0.004, 'nearest'); near(W.up(p, W.down(p, s)), s, 1e-9); }
    }
    await run('tapeTable.use', { value: 'BARK' }); assert(!t().hill && !t().air, 'a table is a table again');
  };
  T['tape mountain: a longer lap is a higher mountain, and what stands by the start stays there'] = async () => {
    await run('tapeHill.use', { value: 'HOWL' }); const was = JSON.parse(JSON.stringify(t())), top = t().things.findIndex(x => Math.hypot(x.x, x.y) > 1000);
    await run('tapeTable.secs', { value: 200 }); near(A.tapeSecs(), 200, 0.1); assert(t().hill.h > was.hill.h * 2, 'higher: ' + was.hill.h + ' to ' + t().hill.h); near(t().things[top].x, t().hill.x, 1); near(t().things[top].y, t().hill.y, 1); assert.deepStrictEqual([t().things[0].x, t().air.speakers[0].x], [was.things[0].x, was.air.speakers[0].x]);
    const W = G.on(t().hill), W0 = G.on(was.hill), a = W.point(W.solve(t().things), t().heads[1].at), b = W0.point(W0.solve(was.things), was.heads[1].at); near(a.x, b.x, 1, 'the head stays'); near(a.y, b.y, 1);
    H.undo(); assert.deepStrictEqual(t(), was, 'one step'); await run('tapeHill.height', { value: 60 }); near(t().hill.h, 6000, 1); await run('tapeHill.height', { value: 250 }); await run('tapeTable.speed', { value: 4 }); assert(A.tapeSecs() <= 3600.01);
    await run('tapeTable.lock', { value: 'BARS' }); assert.strictEqual(t().bars, Math.max(1, Math.round(t().cm / (t().speed * 240 / M.song.bpm)))); await run('tapeTable.more', { value: 1 });
    await run('tapeHill.use', { value: 'HOWL' }); const n = t().things.length; await run('tapeTable.add', { kind: 'OAK', x: 0, y: 95 }); assert.strictEqual(t().things.length, n + 1); await run('tapeTable.move', { k: n, x: 300, y: -900 }); near(t().cm, G.on(t().hill).solve(t().things).length, 0.01); const cm = t().cm; await run('tapeHill.shape', { value: 11 }); assert(t().cm !== cm); assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
  };
  T['tape mountain: loudspeakers and microphones are put down, carried, turned and taken away'] = async () => {
    await run('tapeTable.use', { value: 'BARK' }); await run('tapeAir.speaker', {}); assert.strictEqual(t().air.speakers.length, 1, 'round a table too'); assert.deepStrictEqual(t().air.faces, []);
    await run('tapeHill.use', { value: 'MOUNTAIN' }); await run('tapeAir.speaker', { x: 100, y: 100, turn: 90 }); assert.strictEqual(t().air.speakers.length, 3); assert.strictEqual(t().air.faces.length, 6);
    assert.strictEqual(t().air.speakers[2].over[0], 0); const h = t().hill; await run('tapeAir.speakerMove', { k: 2, x: h.x, y: h.y - h.w * 0.8 }); assert(t().air.speakers[2].over[0] > 100, 'behind the mountain it goes over: ' + t().air.speakers[2].over); near(t().air.speakers[2].z, G.ground(h, t().air.speakers[2].x, t().air.speakers[2].y) + 52, 0.1);
    await run('tapeAir.speakerTurn', { k: 2, value: 180 }); await run('tapeAir.speakerLevel', { k: 2, value: 80 }); await run('tapeAir.speaker', {}); assert(!C.can('tapeAir.speaker', {})); assert(!C.can('tapeAir.mic', {})); await run('tapeAir.micTake', { k: 0 }); await run('tapeAir.mic', {});
    assert.deepStrictEqual(window.S88Schema.validate(M.song), []); await run('tapeAir.speakerTake', { k: 2 }); assert.strictEqual(t().air.speakers.length, 3); H.undo(); assert.strictEqual(t().air.speakers[2].turn, 180); assert(!C.can('tapeAir.speakerTake', { k: 7 }));
    const a = JSON.parse(JSON.stringify(M.song)); await run('tapeAir.speakerMove', { k: 0, x: -300, y: 40 }); assert(M.editsBetween(a, M.song).length < 12, 'carried, only its values are sent');
  };
  T['tape mountain: the loop is heard in the air, goes back on the tape, and near enough it howls'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeHill.use', { value: 'HOWL' }); await run('tapeTable.lock', { value: 'FREE' }); await run('tapeAir.amp', { value: 0 }); await run('tapeTable.record'); H.engAudio(0.1, 0);
    const lap = A.tapeSecs(); H.engAudio(lap + 1, 0); assert.strictEqual(now().state, 'PLAY');
    const far = -900; await run('tapeAir.speakerMove', { k: 0, x: far, y: 170 }); H.engAudio(4, 0); const quiet = now().mics[0];
    await run('tapeAir.speakerMove', { k: 0, x: -60, y: 185 }); await run('tapeAir.amp', { value: 100 }); H.engAudio(8, 0); const loud = now().mics[0]; assert(loud > 0.1 && loud > quiet * 20, 'it howls: ' + quiet + ' / ' + loud); assert(now().speakers[0] <= 1);
    await run('tapeAir.speakerMove', { k: 0, x: far, y: 170 }); await run('tapeAir.amp', { value: 0 }); H.engAudio(1, 0); assert(now().mics[0] < loud * 0.3, 'taken away, it stops: ' + now().mics[0]); await run('tapeTable.clear'); H.engAudio(0.5, 0); assert.strictEqual(now().state, 'EMPTY'); await run('tapeTable.remove');
  };
  return T;
};
