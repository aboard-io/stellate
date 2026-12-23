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
  const walkers = () => { const l = now().walk || [], o = {}; for (let i = 0; i + 4 < l.length; i += 5) o[l[i]] = { x: l[i + 1], y: l[i + 2], turn: l[i + 3], moves: l[i + 4] }; return o; };
  const looks = o => JSON.stringify(o), W = window.S88TapeWalk;
  T['tape mountain: a rabbit goes where it is told, over the ground and round what stands there, saved and undone'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeHill.use', { value: 'HOWL' }); H.engAudio(0.1, 0); const was = looks(t());
    const from = { ...t().walk.rabbits[0] }; await run('tapeWalk.go', { who: 'r0', x: 300, y: 200 }); assert.deepStrictEqual(window.S88Schema.validate(M.song), []); const o = t().walk.orders[0], leg = o.legs[0], n = leg.rows.length / 4, secs = leg.rows[(n - 1) * 4];
    near(t().walk.rabbits[0].x, 300, 30, 'it is there from now on'); near(leg.rows[1], from.x, 0.2); assert(secs > 4 && secs < 25, 'a rabbit\'s pace: ' + secs);
    for (let i = 0; i <= 200; ++i) { const p = W.at(leg, secs * i / 200); for (const q of [...t().air.speakers.map(s => [s, 30]), ...t().air.mics.map(s => [s, 14]), ...t().things.map(s => [s, P.radius(s)])]) assert(Math.hypot(p.x - q[0].x, p.y - q[0].y) >= q[1], 'through nothing: ' + looks([p, q])); }
    H.engAudio(secs / 2, 0); const mid = walkers()[54], want = W.at(leg, secs / 2); near(mid.x, want.x, 3, 'the engine has it there too'); near(mid.y, want.y, 3); H.engAudio(secs, 0); near(walkers()[54].x, t().walk.rabbits[0].x, 0.2);
    H.undo(); assert.strictEqual(looks(t()), was, 'one step'); assert(!C.can('tapeWalk.stay', { who: 'r0' })); await run('tapeWalk.go', { who: 'rabbits', x: 0, y: 260 }); assert.strictEqual(t().walk.orders.length, 3); const l = t().walk.rabbits; assert(l.every((a, i) => l.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 24)), 'not on top of each other: ' + looks(l));
    H.engAudio(1, 0); await run('tapeWalk.stay', { who: 'rabbits' }); assert.strictEqual(t().walk.orders.length, 0); assert(Math.hypot(t().walk.rabbits[0].x - from.x, t().walk.rabbits[0].y - from.y) > 20, 'stopped on the way');
    await run('tapeWalk.wander', { who: 'r1' }); assert(t().walk.orders[0].legs[0].loop > 5); await run('tapeWalk.rabbit', {}); await run('tapeWalk.rabbitTake', { k: 0 }); assert.strictEqual(t().walk.orders[0].who, 'r0'); assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
  };
  T['tape mountain: a loudspeaker on its cart is pushed to a microphone at a bar, and it is the same each time'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeHill.use', { value: 'HOWL' }); await run('song.bpm', { value: 120 }); await run('tapeAir.speakerMove', { k: 0, x: -420, y: 185 }); await run('tapeWalk.go', { who: 's0', x: -90, y: 185, bar: 1 }); await run('tapeWalk.go', { who: 's0', x: -420, y: 215, bar: 9 });
    const o = t().walk.orders; assert.strictEqual(o.length, 2); assert.strictEqual(o[0].legs.length, 2, 'and a rabbit to push it'); assert.strictEqual(o[1].legs[1].who, o[0].legs[1].who, 'the same one goes on'); near(o[1].legs[0].rows[1], -90, 3, 'from where it was left'); assert.strictEqual(t().air.speakers[0].x, -420, 'where the song begins'); assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
    const play = () => { H.eng('stop'); H.engAudio(0.3, 0); H.eng('transport', [{ mode: 'SONG', rec: false, metro: false }]); H.eng('locate', [0]); H.eng('play'); const l = []; for (let i = 0; i < 48; ++i) { H.engAudio(0.5, 0); l.push(walkers()[0]); } H.eng('stop'); return l; };
    const a = play(), b = play(); assert.strictEqual(looks(a), looks(b), 'the same each time'); near(a[0].x, -420, 1); near(a[35].x, -90, 3); assert(a[47].x < -200, looks(a[47]));
    for (let i = 1; i < a.length; ++i) assert(Math.hypot(a[i].x - a[i - 1].x, a[i].y - a[i - 1].y) <= 62 * 0.5 + 2, 'no faster than it can be pushed');
    const { song, media } = await window.S88L.songWithMedia(JSON.stringify(M.song)); window.S88L.remapMedia(song, await M.audioIn(media || [])); window.S88Doc.load(song); await H.tick(5); assert.strictEqual(looks(play()), looks(a), 'and when it is opened again');
    await run('tapeWalk.cart', { who: 's0', value: 0 }); assert.strictEqual(t().walk.orders.length, 0); assert.strictEqual(t().air.speakers[0].cart, 0); H.undo(); assert.strictEqual(t().walk.orders.length, 2); await run('tapeAir.speakerTake', { k: 0 }); assert.strictEqual(t().walk.orders.length, 0); await run('tapeTable.remove');
  };
  T['tape mountain: a wheel walks with the tape, and the loop keeps its length'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeHill.use', { value: 'HOWL' }); await run('tapeTable.lock', { value: 'FREE' }); await run('tapeTable.record'); const lap = A.tapeSecs(); H.engAudio(lap + 1, 0); assert.strictEqual(now().state, 'PLAY');
    const frames = now().frames, at = t().heads.map(x => x.at), path = G.on(t().hill).solve(t().things).length; await run('tapeWalk.go', { who: 't0', x: -330, y: 120 }); assert(G.on(t().hill).solve(t().things).length > path + 50, 'the way is longer'); assert.strictEqual(t().cm, H.clone(t().cm)); near(A.tapeSecs(), lap, 0.01, 'the lap is not');
    const leg = t().walk.orders[0].legs[0]; assert.strictEqual(leg.heads.length, leg.rows.length); leg.heads.slice(0, 4).forEach((d, h) => { const e = at[h] - t().heads[h].at; near(d, e - Math.round(e), 1e-5, 'it begins where the heads were'); }); assert.deepStrictEqual(leg.heads.slice(-4), [0, 0, 0, 0]);
    H.engAudio(8, 0); assert.strictEqual(now().frames, frames, 'not a frame longer'); H.undo(); near(t().heads[1].at, at[1], 1e-9); await run('tapeTable.clear'); H.engAudio(0.3, 0); await run('tapeTable.remove');
  };
  return T;
};
