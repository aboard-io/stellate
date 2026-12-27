// THE TAPE TABLE's commands (docs/TAPE-TABLE.md; ui/os/app/tape-table.js) into the real engine: a starting page, a loop
// recorded, worn, held and started again, what stands on the table moved, the tape saved with the song. What the engine does
// with the tape, sample by sample, is tests/s88tape.cpp; the path alone is here too.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, P = window.S88TapePath, T = {};
  const run = async (id, args) => { const r = await C.exec(id, args || {}); await H.tick(3); H.frames(2); await H.tick(2); return r; };
  const t = () => M.song.tapeTable, now = () => M.tapeTable;
  T['tape table: a part keeps its number when another is taken away, and the loop stays where it is in the room when one is moved'] = async () => {
    await run('tabletop.use', { preset: 'tape' }); await run('tapeTable.add', { kind: 'OAK' }); await run('tapeTable.add', { kind: 'HAMMER' }); const kit = A.tapeKit, kind = n => t().things[kit.numbers(t()).indexOf(n)]?.kind, n = kit.numbers(t()), oak = n.at(-2), hammer = n.at(-1);
    await run('tapeTable.section', { from: 'h0', to: 't' + hammer, value: 8 }); assert.strictEqual(C.get('tapeTable.section').get(C.ctx(), { from: 'h0', to: 't' + hammer }), 8); const pine = n[t().things.findIndex(x => x.kind === 'PINE')];
    await run('tapeTable.take', { k: pine }); assert.strictEqual(kind(oak), 'OAK'); assert.strictEqual(kind(hammer), 'HAMMER'); assert(!C.when('tapeTable.press', { k: pine, value: 1 }), 'the one that went is not another now');
    await run('tapeTable.press', { k: oak, value: 33 }); assert.strictEqual(t().things.find(x => x.kind === 'OAK').press, 33); assert.strictEqual(C.get('tapeTable.section').get(C.ctx(), { from: 'h0', to: 't' + hammer }), 8, 'kept by its own number');
    await run('tapeTable.take', { k: hammer }); await run('tapeTable.add', { kind: 'PINCH' }); assert(!n.includes(kit.numbers(t()).at(-1)), 'a number is not given twice');
    const at = () => { const q = A.tabletopTape(A.tabletop()); return [q.x, q.y]; }, was = at(), post = kit.numbers(t())[0]; for (const [x, y] of [[-20, 5], [0, 0], [30, 10], [-58, -28]]) { await run('tapeTable.move', { k: post, x, y }); at().forEach((v, i) => assert(Math.abs(v - was[i]) < 0.2, 'the loop jumped: ' + was + ' to ' + at())); }
  };
  T['tape table: every starting table is a song the schema knows, its tape pulled round what stands there'] = async () => {
    for (const x of A.tapeTables) {
      await run('tapeTable.use', { value: x.id }); assert.deepStrictEqual(window.S88Schema.validate(M.song), [], x.id);
      const p = P.solve(t()), secs = A.tapeSecs(); assert(Math.abs(p.length - t().cm) < 0.01); assert(Math.abs(p.length / t().speed - secs) < 0.02 * secs, x.id + ': the path is as long as its tape: ' + p.length / t().speed + ' s of ' + secs);
      t().things.forEach((o, k) => { if (P.wraps(o) && !P.hangs(o) && !o.off) { assert(Math.abs(o.at - p.at[k]) < 1e-6, x.id + ' ' + k); const q = P.point(p, o.at); assert(o.off || Math.abs(Math.hypot(q.x - o.x, q.y - o.y) - P.radius(o)) < 0.2, x.id + ' ' + k); } });
      for (const o of t().things) if (['PINE', 'BIRCH', 'OAK'].includes(o.kind)) assert(o.at > 0, x.id);
      let q = P.point(p, 0); for (let i = 1; i <= 2000; ++i) { const r = P.point(p, i / 2000); assert(Math.hypot(r.x - q.x, r.y - q.y) < p.length / 2000 * 1.02, 'the tape is one closed line'); q = r; }
    }
    H.undo(); assert.strictEqual(t().name, A.tapeTables.at(-2).id); await run('tapeTable.remove'); assert(!t()); H.undo(); assert(t());
  };
  T['tape table: what stands by a post stays by it when things move, and nothing is lost of the path'] = async () => {
    await run('tapeTable.use', { value: 'BARK' }); const pine = t().things.findIndex(x => x.kind === 'PINE'), was = t().things[pine];
    const spot = k => { const q = P.point(P.solve(t()), t().heads[k].at); return [q.x, q.y]; }, near = (a, b, d = 0.5) => assert(Math.hypot(a[0] - b[0], a[1] - b[1]) < d, a + ' / ' + b); let a1 = spot(1);
    await run('tapeTable.move', { k: pine, x: was.x, y: was.y + 20 }); assert.strictEqual(t().things[pine].side, was.side, 'pushed in, it takes the tape with it, and never goes through'); H.undo(); assert.deepStrictEqual(t().things[pine], was);
    await run('tapeTable.move', { k: 4, x: -900, y: 40 }); near(spot(1), a1, 3); assert(t().cm > 1700, 'a post far off is a long loop: ' + t().cm); H.undo();
    await run('tapeTable.add', { kind: 'BIRCH', x: 0, y: -60 }); assert.strictEqual(t().things.length, 6); await run('tapeTable.add', { kind: 'MAGNET', at: 0.5 }); assert.strictEqual(t().things[6].kind, 'MAGNET'); assert.strictEqual(C.exec('tapeTable.press', { k: 6, value: 10 }), false);
    const first = () => A.tapeKit.numbers(t())[t().things.findIndex(P.wraps)]; while (t().things.filter(P.wraps).length > 2) await run('tapeTable.take', { k: first() }); assert(!C.can('tapeTable.take', { k: first() }));
  };
  T['tape table: nothing stands in anything else, and the tape goes round it all, whatever is moved, typed, added or loaded'] = async () => {
    let seed = 7; const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, apart = why => { const c = P.clashes(t()); assert.strictEqual(c.length, 0, why + ': ' + JSON.stringify(c)); assert(Math.abs(P.solve(t()).length - t().cm) < 0.02, why + ': the length'); };
    for (const x of A.tapeTables) { await run('tapeTable.use', { value: x.id }); apart(x.id); }
    for (const id of ['BARK', 'PENDULUM']) {
      await run('tapeTable.use', { value: id }); if (id === 'BARK') await run('tapeTable.add', { kind: 'MAGNET', at: 0.62 });
      const pick = f => { const l = t().things.map((x, k) => (f(x) ? k : -1)).filter(k => k >= 0); return l[Math.floor(R() * l.length)]; }, magnet = () => pick(x => x.kind === 'MAGNET');
      for (let i = 0; i < 90; ++i) {
        const w = Math.floor(R() * 8), k = pick(P.wraps), [c, a] = [['move', { k, x: R() * 120 - 60, y: R() * 80 - 40 }], ['move', { k, x: t().things[k].x + R() * 8 - 4, y: t().things[k].y + R() * 8 - 4 }], ['size', { k, value: 1.5 + R() * 10 }], ['headAt', { k: Math.floor(R() * 4), value: R() }], ['headKind', { k: Math.floor(R() * 4), value: ['OFF', 'PLAY', 'LOSS'][Math.floor(R() * 3)] }], ['place', { k: magnet(), value: R() }], ['swing', { k: magnet(), value: R() * 8 }], ['add', { kind: ['POST', 'OAK', 'MAGNET', 'MARBLE', 'HAMMER', 'ROLLER', 'ICE'][Math.floor(R() * 7)], x: R() * 80 - 40, y: R() * 40 - 20 }]][w];
        if (c === 'add' && t().things.length > 14) continue; await run('tapeTable.' + c, a); apart(id + ' ' + i + ' ' + c + ' ' + JSON.stringify(a));
      }
    }
    // the magnet put right on the log, by the command and by the song itself
    await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.add', { kind: 'MAGNET', at: 0.5 }); const m = t().things.length - 1, pine = t().things.find(x => x.kind === 'PINE'); await run('tapeTable.place', { k: m, value: pine.at }); apart('on the pine'); assert(Math.abs(t().things[m].at - pine.at) > 0.01);
    const s = JSON.parse(JSON.stringify(M.song)); s.tapeTable.things[m].at = pine.at; s.tapeTable.things[1].x = pine.x + 1; s.tapeTable.things[1].y = pine.y; s.tapeTable.heads[1].at = s.tapeTable.heads[0].at; window.S88Doc.load(s); apart('loaded');
    const was = JSON.stringify(t()); await run('tapeTable.level', { value: 50 }); window.S88Doc.load(JSON.parse(JSON.stringify(M.song))); assert.strictEqual(JSON.stringify({ ...t(), level: JSON.parse(was).level }), was, 'and then it stands still');
  };
  T['tape table: the tape goes through nothing, itself least of all, however far a thing is flung'] = async () => {
    let seed = 5; const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    // the path walked in small steps, and every two of them looked at: what it says of itself is not asked
    const crossed = c => { const p = P.solve(c), n = []; for (const q of p.parts) { const m = q.arc ? Math.max(2, Math.ceil(Math.abs(q.turn) * 12)) : 1; for (let i = 0; i < m; ++i) n.push(P.point(p, (q.from + q.len * i / m) / p.length)); }
      const L = n.length; for (let i = 0; i < L; ++i) { const a = n[i], b = n[(i + 1) % L]; for (let j = 0; j < i - 1; ++j) { if (i === L - 1 && !j) continue; const d = n[j], e = n[(j + 1) % L], s = [side(a, b, d), side(a, b, e), side(d, e, a), side(d, e, b)]; if (s[0] * s[1] >= 0 || s[2] * s[3] >= 0) continue; const w = (b.x - a.x) * (e.y - d.y) - (b.y - a.y) * (e.x - d.x), f = side(d, e, a) / (side(d, e, a) - side(d, e, b)), g = s[0] / (s[0] - s[1]); if (Math.abs(w) > 1e-9 && Math.min(...s.map((v, k) => Math.abs(v) / Math.hypot(...(k < 2 ? [b.x - a.x, b.y - a.y] : [e.x - d.x, e.y - d.y])))) > 0.03 && Math.abs(a.z + (b.z - a.z) * f - d.z - (e.z - d.z) * g) < 5) return [i, j]; }
        for (const t of c.things) if (P.wraps(t) && !P.hangs(t) && Math.abs(a.z - P.MID) < 4 && Math.hypot(a.x - t.x, a.y - t.y) < P.radius(t) - 0.02) return t; } return null; };
    let met = 0; for (let r = 0; r < 16; ++r) {
      const things = []; for (let i = 0, n = 4 + Math.floor(R() * 8); i < n; ++i) things.push({ kind: ['POST', 'PINE', 'OAK'][Math.floor(R() * 3)], x: R() * 120 - 60, y: R() * 80 - 40, side: R() < 0.5 ? 1 : -1, at: i / n });
      let c = P.thread({ things, heads: [] }); assert(P.sound(c) && !crossed(c), 'strung ' + r);
      for (let i = 0; i < 25; ++i) { const u = JSON.parse(JSON.stringify(c)), k = Math.floor(R() * u.things.length), w = R(); if (w < 0.1) u.things.push({ kind: r % 2 ? 'HOOK' : 'OAK', z: r % 2 ? 20 + R() * 40 : 0, x: R() * 120 - 60, y: R() * 80 - 40, side: 1, at: R() }); else if (w < 0.16 && u.things.length > 4) u.things.splice(k, 1); else if (w < 0.3 && (P.hangs(u.things[k]) || u.things[k].kind === 'POST')) u.things[k].z = Math.max(P.hangs(u.things[k]) ? 20 : 5.3, P.height(u.things[k]) + R() * 160 - 80); else { u.things[k].x += R() * 300 - 150; u.things[k].y += R() * 300 - 150; }
        const d = P.change(c, u); if (!d) continue; assert(P.sound(d), r + ' ' + i + ': its way'); assert.strictEqual(crossed(d), null, r + ' ' + i); met += d.path.rubs.length; const { path, path0, ...is } = d; c = is; }
    }
    assert(met > 100, 'and it lay on itself ' + met + ' times');
  };
  T['tape table: the tape goes up over hooks and pulleys and down round a weight, as long as it is, up and down too'] = async () => {
    await run('tapeTable.use', { value: 'BARK' }); assert(!C.when('tapeTable.add', { kind: 'WEIGHT' }), 'a weight wants tape that hangs'); const long = t().cm; await run('tapeTable.add', { kind: 'PULLEY', z: 100 }); const k = t().things.length - 1, up = t().cm;
    assert.strictEqual(t().things[k].z, 100); assert(up > long + 60, long + ' to ' + up); let p = P.solve(t()), top = Math.max(...Array.from({ length: 400 }, (_, i) => P.point(p, i / 400).z)); assert(top > 95 && top <= 100.01, 'to the pulley: ' + top); assert(p.parts.some(q => q.hung && q.sag > 0), 'and it sags');
    await run('tapeTable.height', { k, value: 150 }); assert(t().cm > up + 60); await run('tapeTable.add', { kind: 'WEIGHT' }); const w = k + 1, z = t().things[w].z; p = P.solve(t()); assert(p.pull > P.PULL, 'it pulls the tape tight'); await run('tapeTable.height', { k: w, value: 215 }); assert(t().things[w].z < 150 && t().things[w].z >= z, 'and hangs in it, no higher: ' + t().things[w].z); assert.deepStrictEqual(P.clashes(t()), []); assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
    await run('tapeTable.headAt', { k: 0, value: P.solve(t()).at[k] + 0.06 }); assert.deepStrictEqual(P.clashes(t()), [], 'a head stands up there'); await run('tapeTable.take', { k }); await run('tapeTable.take', { k: k + 1 }); assert(t().cm < up);
    await run('tapeTable.height', { k: 0, value: 60 }); assert.strictEqual(t().things[0].z, 60, 'a taller post'); assert(P.point(P.solve(t()), P.solve(t()).at[0]).z > 59);
  };
  T['tape table: it runs backwards and forwards, and a hand pulls it'] = async () => {
    await run('tapeTable.use', { value: 'BARK' }); assert.strictEqual(t().back, 0); await run('tapeTable.back'); assert.strictEqual(t().back, 1); await run('tapeTable.back', { value: 0 }); assert.strictEqual(t().back, 0); assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
    if (A.tapeNow()?.state !== 'PLAY') assert(!C.when('tapeTable.pull', { cm: 4 }), 'no tape, nothing to pull');
  };
  T['tape table: the path is the length of the loop, by the bar or free, up to an hour of tape'] = async () => {
    H.write(s => { s.bpm = 60; }); await run('tapeTable.use', { value: 'BARK' }); assert.strictEqual(t().bars, 4); assert(Math.abs(t().cm - 16 * 19.05) < 0.1);
    await run('tapeTable.bars', { value: 8 }); assert.strictEqual(t().bars, 8); assert(Math.abs(t().cm - 32 * 19.05) < 0.1); assert(Math.abs(P.solve(t()).length - t().cm) < 0.01);
    await run('tapeTable.speed', { value: 9.53 }); assert.strictEqual(t().bars, 8, 'by the bar, a slower tape is a shorter one'); assert(Math.abs(t().cm - 32 * 9.53) < 0.1);
    await run('tapeTable.lock', { value: 'FREE' }); assert(Math.abs(A.tapeSecs() - 32) < 0.1); await run('tapeTable.speed', { value: 19.05 }); assert(Math.abs(A.tapeSecs() - 16) < 0.1, 'free, the same tape goes round sooner');
    await run('tapeTable.more', { value: 340 }); assert(Math.abs(t().cm - 34305) < 5, 'more tape: ' + t().cm); assert(A.tapeSecs() > 1790); const n = t().things.length; H.undo(); assert(t().things.length < n && t().cm < 400, 'one step'); await run('tapeTable.more', { value: 340 });
    const k = t().things.length - 1; await run('tapeTable.move', { k, x: 39000, y: 39000 }); assert(A.tapeSecs() <= 3600.01 && A.tapeSecs() > 3590, 'as far as the tape goes: ' + A.tapeSecs()); await run('tapeTable.more', { value: 100 }); assert(A.tapeSecs() <= 3600.01); assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
    await run('tapeTable.secs', { value: 60 }); assert(Math.abs(A.tapeSecs() - 60) < 0.05 || t().cm / 19.05 > 60);
  };
  const TT = window.S88TapeTime, between = (a, b) => TT.gap(TT.item(t(), a).at, TT.item(t(), b).at, A.tapeSteps()), is = (a, b, n, why) => assert(Math.abs(between(a, b) - n) < (a[0] + b[0] === 'tt' ? 0.006 : 1e-3), (why || '') + ' ' + a + ' to ' + b + ': ' + between(a, b) + ', not ' + n);
  T['tape table: a stretch of the tape is set to beats or bars, by where the head stands, and kept so when the loop is another'] = async () => {
    await run('song.bpm', { value: 120 }); await run('tapeTable.use', { value: 'BARK' }); const ok = why => { assert.deepStrictEqual(window.S88Schema.validate(M.song), [], why); assert.deepStrictEqual(P.clashes(t()), [], why); }; ok('a table'); const heads = [[0, 1], [1, 2]]; for (const [a, b] of heads) is('h' + a, 'h' + b, Math.round(between('h' + a, 'h' + b) / 2) * 2, 'to begin with, eighths');
    await run('tapeTable.section', { from: 'h0', to: 'h1', value: 12 }); await run('tapeTable.section', { from: 'h1', to: 'h2', value: 16 }); is('h0', 'h1', 12); is('h1', 'h2', 16, 'three beats against four'); ok('set');
    for (const v of [1.5, 4 / 3, 7, 20, 3]) if (await run('tapeTable.section', { from: 'h0', to: 'h1', value: v }) !== false && t().heads[1].gap !== 20) { if (Math.abs(t().heads[1].gap - v) < 1e-3) is('h0', 'h1', v); } await run('tapeTable.section', { from: 'h0', to: 'h1', value: 12 }); is('h0', 'h1', 12);
    // the pine is pulled about, the loop made longer, shorter, odd: the heads go along the tape
    for (const [c, a] of [['move', { k: 3, x: 6, y: 34 }], ['move', { k: 0, x: -80, y: -30, snap: true }], ['bars', { value: 3.25 }], ['bars', { value: 11 }], ['add', { kind: 'PULLEY', z: 100 }], ['height', { k: 5, value: 140, snap: true }], ['speed', { value: 15 }]]) { await run('tapeTable.' + c, a); is('h0', 'h1', 12, c); is('h1', 'h2', 16, c); ok(c); if (a.snap) assert(Math.abs(t().cm / t().speed * t().bars / A.tapeSecs() - t().bars) < 0.003, c + ': so much tape as the beats take'); }
    assert.strictEqual(A.tapeSteps() % 4, 0); await run('tapeTable.bars', { value: 3.25 }); assert.strictEqual(A.tapeSteps(), 52); assert.strictEqual(TT.say(52), '3 bars 1 beat'); await run('tapeTable.even'); assert.strictEqual(t().bars, 3); assert(!C.can('tapeTable.even'));
    // dragged along the tape, one that is kept has a new length; let go, it stays by its post
    await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.section', { from: 'h0', to: 'h1', value: 12 }); await run('tapeTable.section', { from: 'h1', to: 'h2', value: 16 }); const s = A.tapeSnap('h1', t().heads[0].at + 21.3 / A.tapeSteps()); await run('tapeTable.headAt', { k: 1, value: s }); is('h0', 'h1', 20, 'to the beat'); assert.strictEqual(t().heads[1].gap, 20); is('h1', 'h2', 16, 'and what is kept by it goes with it'); await run('tapeTable.grid', { value: 0 }); assert.strictEqual(A.tapeSnap('h1', 0.3), 0.3);
    await run('tapeTable.section', { from: 'h0', to: 'h1', value: 0 }); assert(!t().heads[1].after); assert.strictEqual(C.exec('tapeTable.section', { from: 'h0', to: 'h0', value: 4 }), false); const was = JSON.stringify(t()); await run('tapeTable.section', { from: 'h0', to: 'h1', value: 900 }); assert.strictEqual(JSON.stringify(t()), was, 'longer than the loop: no');
    // from a thing, between two posts, a mark, one that holds the other; one taken away
    await run('tapeTable.grid', { value: 4 }); await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.bars', { value: 8 }); await run('tapeTable.section', { from: 't3', to: 'h2', value: 14 }); is('t3', 'h2', 14); await run('tapeTable.section', { from: 't0', to: 't1', value: 40 }); is('t0', 't1', 40, 'a post is moved'); is('t3', 'h2', 14); ok('posts');
    await run('tapeTable.section', { from: 'h2', to: 'h0', value: 24 }); is('h2', 'h0', 24); await run('tapeTable.add', { kind: 'MARK', at: 0.8 }); const k = t().things.length - 1; await run('tapeTable.section', { from: 'h0', to: 't' + k, value: 6 }); is('h0', 't' + k, 6); await run('tapeTable.section', { from: 't' + k, to: 'h0', value: 100 }); is('t' + k, 'h0', 100, 'the other way about'); ok('a mark');
    await run('tapeTable.take', { k: 1 }); assert.strictEqual(t().heads[2].after, 't2'); is('t2', 'h2', 14); await run('tapeTable.take', { k: 3 }); assert(!t().heads[2].after); ok('taken');
    // by its own clock nothing is kept in beats, and it is again when it goes by the song's
    await run('tapeTable.lock', { value: 'FREE' }); assert(!C.can('tapeTable.section', { from: 'h0', to: 'h1' })); assert.strictEqual(A.tapeSteps(), 0); await run('tapeTable.lock', { value: 'BARS' }); ok('locked again');
    // another tempo: the motor gives way, and a length in beats stays that
    await run('tapeTable.use', { value: 'BARK' }); const v = A.tapeSpeed(), n = between('h0', 'h1'), cm = t().cm; await run('song.bpm', { value: 90 }); assert.strictEqual(t().cm, cm); is('h0', 'h1', n); assert(Math.abs(A.tapeSpeed() - v * 0.75) < 0.02 && Math.abs(t().speed - A.tapeSpeed()) < 0.1, 'slower: ' + t().speed); H.undo(); assert.strictEqual(M.song.bpm, 120); assert(Math.abs(t().speed - 19.05) < 1e-9); window.S88Doc.redo(); await run('song.bpm', { value: 120 });
  };
  T['tape table: made longer or shorter, or set out again, its heads stay by the posts they were by'] = async () => {
    await run('song.bpm', { value: 104 }); for (const name of ['BARK', 'LOST', 'CEILING']) { await run('tapeTable.use', { value: name }); const first = JSON.stringify(t().heads.map(h => h.at)); await run('tapeTable.use', { value: name }); assert.strictEqual(JSON.stringify(t().heads.map(h => h.at)), first, name + ': the same again'); }
    for (const [from, to] of [[8, 4], [12, 4], [8, 3], [4, 12], [7, 13]]) { await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.bars', { value: from }); const o = t(), was = P.solve(o); await run('tapeTable.bars', { value: to }); assert.strictEqual(t().bars, to, from + ' bars to ' + to); if (to > from) assert(Math.abs(P.carry(was, P.solve(t()), o.heads[0].at) - t().heads[0].at) < 0.02, from + ' to ' + to + ': the first head by its post'); } await run('song.bpm', { value: 120 });
  };
  T['tape table: its echoes land on the beat after many laps, at another tempo, backwards, and saved'] = async () => {
    await H.ready; H.eng('stop'); await run('song.bpm', { value: 120 }); await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.bars', { value: 3.25 }); for (const [k, pan] of [[0, -100], [1, 100], [2, 0]]) { await run('tapeTable.headPan', { k, value: pan }); await run('tapeTable.headLevel', { k, value: k < 2 ? 100 : 0 }); } for (const slot of [0, 1, 2]) await run('tapeTable.send', { slot, value: 0 }); await run('tapeTable.hiss', { value: 0 }); await run('tapeTable.hold', { value: 1 });
    await run('tapeTable.section', { from: 'h0', to: 'h1', value: 12 }); is('h0', 'h1', 12); const n = 13 * 24000, x = new Float32Array(n * 2), id = 777002; for (let i = 0; i < 64; ++i) x[i] = 0.9; window.S88Doc.dispatch([...M.song.tracks.map((_x, k) => ({ op: 'set', path: ['tracks', k, 'mute'], value: 1 })), { op: 'set', path: ['tapeTable', 'tape'], value: { media: id, steps: 52, speed: 19.05, cm: t().cm, seed: 88 } }]); await H.tick(3); H.engAudio(0.2, 0); H.eng('audioPut', [id, { name: 'TAPE', rate: 48000 }, Buffer.from(x.buffer).toString('base64')]); H.engAudio(0.3, 0); assert.strictEqual(now().state, 'PLAY');
    H.eng('transport', [{ mode: 'SONG', rec: false, metro: false }]); H.eng('locate', [0]); H.eng('play');
    const echoes = why => { let at = 0; const l = [], r = [], hit = (list, v, i) => { if (Math.abs(v) > 0.04 && i - (list.at(-1) ?? -1e9) > 9000) list.push(i); }; H.engAudio(22, 0, 220, (L, R) => { for (let i = 0; i < L.length; ++i) { hit(l, L[i], at + i); hit(r, R[i], at + i); } at += L.length; });
      const beat = 60 / M.song.bpm * 48000; let seen = 0, worst = 0; for (const p of l) for (const q of r) { const d = (t().back ? p - q : q - p) - 3 * beat; if (Math.abs(d) < beat / 2) { ++seen; worst = Math.max(worst, Math.abs(d)); } } assert(seen >= 1, why + ': heard ' + l + ' / ' + r); assert(worst < 48, why + ': ' + worst + ' samples off'); };
    echoes('at first'); H.engAudio(120, 0); echoes('after twenty laps'); await run('song.bpm', { value: 93 }); H.engAudio(1, 0); echoes('at another tempo'); await run('tapeTable.back', { value: 1 }); H.engAudio(4, 0); echoes('backwards'); await run('tapeTable.back', { value: 0 }); H.engAudio(4, 0);
    const { song } = await window.S88L.songWithMedia(JSON.stringify(M.song)); H.eng('stop'); await run('tapeTable.clear'); H.engAudio(0.3, 0); window.S88Doc.load(song); await H.tick(3); H.engAudio(0.3, 0); H.eng('play'); H.engAudio(3, 0); is('h0', 'h1', 12); echoes('saved and opened'); H.eng('stop'); await run('tapeTable.clear'); await run('song.bpm', { value: 120 }); H.engAudio(0.3, 0); now(); await H.tick(3);
  };
  T['tape table: a loop is recorded, goes round, wears, holds and starts again'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.lock', { value: 'FREE' }); await run('tapeTable.secs', { value: 4 }); const lap = A.tapeSecs();
    assert.strictEqual(C.exec('tapeTable.dub'), false); await run('tapeTable.press', { k: 3, value: 100 }); await run('tapeTable.rough', { k: 3, value: 100 });
    H.engAudio(0.05, 0); await run('tapeTable.record'); H.engAudio(lap + 0.2, 0); assert.strictEqual(now().state, 'PLAY'); assert.strictEqual(now().frames, Math.round(lap * 48000));
    H.engAudio(4 * lap, 0); await H.tick(4); assert(now().laps > 3.9 && now().laps < 5.3, 'laps ' + now().laps); assert(now().left < 0.97, 'worn: ' + now().left);
    assert(t().tape && t().tape.media > 0, 'the take is in the song'); assert(window.S88L.mediaOf(M.song).includes(t().tape.media));
    await run('tapeTable.hold'); H.engAudio(0.1, 0); const left = now().left; H.engAudio(2, 0); assert.strictEqual(now().left, left, 'held');
    await run('tapeTable.again'); H.engAudio(0.1, 0); assert(now().left > 0.99, 'unworn: ' + now().left);
    await run('tapeTable.run', { value: 0 }); H.engAudio(2, 0); const pos = now().pos; H.engAudio(1, 0); assert(Math.abs(now().pos - pos) < 1e-3, 'stopped');
    await run('tapeTable.clear'); H.engAudio(0.2, 0); assert.strictEqual(now().state, 'EMPTY'); assert(!t().tape);
  };
  T['tape table: the worn tape is saved with the song and comes back as worn'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.lock', { value: 'FREE' }); await run('tapeTable.secs', { value: 4 }); const lap = A.tapeSecs(); await run('tapeTable.press', { k: 3, value: 100 });
    H.engAudio(0.05, 0); await run('tapeTable.record'); H.engAudio(lap * 6, 0); await H.tick(4); await run('tapeTable.hold', { value: 1 }); H.engAudio(0.1, 0); const left = now().left; assert(left < 0.97);
    const { song, media } = await window.S88L.songWithMedia(JSON.stringify(M.song)); assert(song.tapeTable.tape.worn > 0 && media.length === 2, JSON.stringify(song.tapeTable.tape)); assert(Math.abs(song.tapeTable.tape.laps - now().laps) < 0.2);
    const before = H.eng('tableMap', [64]); await run('tapeTable.clear'); H.engAudio(0.2, 0);
    window.S88Doc.load(song); await H.tick(3); H.engAudio(0.3, 0); assert.strictEqual(now().state, 'PLAY'); assert(Math.abs(now().left - left) < 1e-3, now().left + ' / ' + left); assert.strictEqual(H.eng('tableMap', [64]), before, 'every place as it was');
  };
  T['tape table: a song whose tape comes back from storage after it is strung up when the tape arrives'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeTable.use', { value: 'BARK' }); const n = 48000, x = new Float32Array(n * 2).map((_, i) => 0.3 * Math.sin((i >> 1) * 0.05)), id = 777001, pcm = Buffer.from(x.buffer).toString('base64');
    window.S88Doc.dispatch([{ op: 'set', path: ['tapeTable', 'tape'], value: { media: id, steps: 16, speed: 19.05, seed: 88 } }]); await H.tick(3); H.engAudio(0.2, 0); assert.strictEqual(now().state, 'EMPTY');
    assert.strictEqual(H.eng('audioPut', [id, { name: 'TAPE', rate: 48000 }, pcm]), id); H.engAudio(0.3, 0); assert.strictEqual(now().state, 'PLAY');
  };
  T['tape table: a recorded loop made longer has blank tape, made shorter its end waits, and laps run on wear it'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.lock', { value: 'FREE' }); await run('tapeTable.secs', { value: 14 }); await run('tapeTable.press', { k: 3, value: 100 }); const lap = A.tapeSecs(), settle = async () => { for (let i = 0; i < 12; ++i) { H.engAudio(0.1, 0); now(); await H.tick(1); } };
    H.engAudio(0.05, 0); await run('tapeTable.record'); H.engAudio(lap + 1, 0); await H.tick(4); const n = now().frames, media = t().tape.media, cm = t().cm; assert.strictEqual(now().whole, n);
    await run('tapeTable.move', { k: 0, x: -400, y: -100 }); await settle(); assert(Math.abs(now().frames - A.tapeSecs() * 48000) < 200 && now().frames > n * 2, 'longer: ' + now().frames); assert.strictEqual(now().whole, n); assert.strictEqual(t().tape.media, media, 'and still its recording');
    const { song } = await window.S88L.songWithMedia(JSON.stringify(M.song)); const long = now().frames; await run('tapeTable.clear'); H.engAudio(0.2, 0); window.S88Doc.load(song); await H.tick(3); await settle(); assert.strictEqual(now().frames, long, 'saved so'); assert.strictEqual(now().whole, n);
    await run('tapeTable.secs', { value: 10 }); await settle(); assert(now().frames < n); await run('tapeTable.secs', { value: cm / 19.05 }); await settle(); assert.strictEqual(now().frames, n, 'and back');
    const left = now().left, laps = now().laps; await run('tapeTable.later', { value: 5 }); H.engAudio(2, 0); assert(now().laps > laps + 5 && now().laps < laps + 6, 'five laps in a moment: ' + (now().laps - laps)); assert(now().left < left - 0.02, 'worn by them'); assert.strictEqual(now().later, 0);
  };
  T['tape table: a marble rolls by the engine, is flicked, saved as it is, and rolls the same again'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeTable.use', { value: 'MARBLES' }); await run('tapeTable.lock', { value: 'FREE' }); await run('tapeTable.secs', { value: 16 }); const lap = A.tapeSecs(), k = t().things.findIndex(P.free), at = () => now().moves.slice(4 * k, 4 * k + 2);
    H.engAudio(0.05, 0); await run('tapeTable.record'); H.engAudio(lap + 0.5, 0); await H.tick(3); assert.strictEqual(now().state, 'PLAY'); const a = at(); H.engAudio(1, 0); await H.tick(2); const b = at(); assert(Math.hypot(a[0] - b[0], a[1] - b[1]) > 5, 'it rolls: ' + a + ' ' + b);
    H.engAudio(3, 0); await H.tick(2); await run('tapeTable.flick', { k, vx: 90, vy: -60 }); assert.strictEqual(t().flicks.length, 1); H.engAudio(0.12, 0); await H.tick(2); assert.strictEqual(now().flicked, 1); assert(now().moves[4 * k + 3] > 60, 'flicked: ' + now().moves[4 * k + 3]);
    const { song } = await window.S88L.songWithMedia(JSON.stringify(M.song)); assert(song.tapeTable.tape.moved.length > 13 * k); const go = () => { H.engAudio(6, 0); }; go(); await H.tick(3); const one = at(), laps = now().laps;
    await run('tapeTable.clear'); H.engAudio(0.2, 0); window.S88Doc.load(song); await H.tick(3); let n = 0; do { H.engAudio(0.01, 0); await H.tick(1); } while (now().laps < laps - 1e-9 && ++n < 900); const two = at(); assert(Math.hypot(one[0] - two[0], one[1] - two[1]) < 2.5, 'saved and gone on with: ' + one + ' / ' + two);
    await run('tapeTable.again'); H.engAudio(0.5, 0); await H.tick(2); assert.strictEqual(now().flicked, 0, 'from the start, the flick is yet to come');
    for (const x of window.S88App.tapeKinds.things) { await run('tapeTable.use', { value: 'BARK' }); if (x === 'WEIGHT') await run('tapeTable.add', { kind: 'HOOK' }); await run('tapeTable.add', { kind: x }); assert.strictEqual(t().things.at(-1).kind, x); assert.deepStrictEqual(P.clashes(t()), [], x); assert.deepStrictEqual(window.S88Schema.validate(M.song), [], x); }
  };
  T['tape table: a head can be broken and biased, sheds into its cake, is cleaned, and all of it is saved'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeTable.use', { value: 'BARK' }); await run('tapeTable.lock', { value: 'FREE' }); await run('tapeTable.secs', { value: 4 }); await run('tapeTable.press', { k: 3, value: 100 }); await run('tapeTable.rough', { k: 3, value: 100 });
    assert.strictEqual(A.tapeHeadState(t().heads[0]), 'GOOD'); await run('tapeTable.headState', { k: 0, value: 'DIRTY' }); assert.strictEqual(t().heads[0].set.dirt, 0.4); assert.strictEqual(A.tapeHeadState(t().heads[0]), 'DIRTY'); await run('tapeTable.headSet', { k: 0, what: 'cakes', value: 1 }); assert.strictEqual(A.tapeHeadState(t().heads[0]), '');
    await run('tapeTable.headSet', { k: 1, what: 'tilt', value: 9 }); assert.strictEqual(t().heads[1].set.tilt, 2); assert.strictEqual(C.exec('tapeTable.headState', { k: 0, value: 'DC BIAS' }), false, 'a play head has no bias'); assert.strictEqual(C.exec('tapeTable.headSet', { k: 0, what: 'nose', value: 1 }), false);
    await run('tapeTable.headKind', { k: 3, value: 'RECORD' }); await run('tapeTable.headState', { k: 3, value: 'DC BIAS' }); assert.strictEqual(t().heads[3].set.dc, 1); await run('tapeTable.headSet', { k: 3, what: 'tilt', value: 0.5 });
    H.engAudio(0.05, 0); await run('tapeTable.record'); H.engAudio(A.tapeSecs() * 6, 0); await H.tick(4); const caked = now().works[0]; assert(caked > 0.05, 'caked: ' + now().works); assert(!now().works[4], 'and no other');
    await run('tapeTable.hold', { value: 1 }); H.engAudio(0.1, 0); const { song } = await window.S88L.songWithMedia(JSON.stringify(M.song)), map = H.eng('tableMap', [64]); assert(song.tapeTable.tape.caked[0] > 0.05); await run('tapeTable.clear'); H.engAudio(0.2, 0); window.S88Doc.load(song); await H.tick(3); H.engAudio(0.1, 0); await H.tick(2); assert(Math.abs(now().works[0] - caked) < 0.05 * caked + 0.02, 'caked as it was: ' + now().works[0] + ' / ' + caked); assert.strictEqual(H.eng('tableMap', [64]), map);
    await run('tapeTable.clean', { k: 0 }); H.engAudio(0.1, 0); await H.tick(2); assert.strictEqual(now().works[0], 0); assert.strictEqual(t().heads[0].set.dirt, 0);
  };
  T['tape table: its settings go to the engine as values, not as a whole song'] = async () => {
    await run('tapeTable.use', { value: 'BARK' }); const a = JSON.parse(JSON.stringify(M.song)); await run('tapeTable.headAt', { k: 1, value: 0.31 }); await run('tapeTable.move', { k: 3, x: 5, y: 12 });
    const edits = M.editsBetween(a, M.song); assert(edits && edits.length < 24, 'values: ' + (edits && edits.length)); assert(edits.every(e => e[0][0] === 'tapeTable'));
  };
  T['tape table: the SPL example takes its chord down at the first bar, and the tape goes on when the chord has stopped'] = async () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../ui/spl/examples/tape-table.spl'), 'utf8'), r = await window.S88Spl.run(src, A.splHost); assert(r.ok, r.line + ': ' + r.error);
    const s = M.song; assert.strictEqual(s.sections.length, 2); assert.strictEqual(s.tapeTable.arm, 0); assert.deepStrictEqual(window.S88Schema.validate(s), []);
    await H.tick(4); assert.strictEqual(s.tracks[3].patterns[s.scenes[0].pats[3]].notes.length, 5); assert(s.sections.map(x => s.scenes.find(q => q.id === x.scene)).slice(1).every(c => !(s.tracks[3].patterns[c.pats[3]]?.notes || []).length), 'then nothing');
    await H.ready; H.eng('stop'); H.engAudio(0.1, 0); H.eng('transport', [{ mode: 'SONG', rec: false, metro: false }]); H.eng('locate', [0]); H.eng('play'); H.engAudio(17, 0); assert.strictEqual(now().state, 'PLAY'); H.engAudio(12, 0); assert(now().laps > 0.6, 'round: ' + now().laps); assert(now().heads[0] > 0.005, 'heard: ' + now().heads); H.eng('stop');
  };
  T['tape table: a magnet clears the entire log on both halves of its swing'] = async () => {
    await run('tapeTable.use', { value: 'BARK' });
    const log = t().things.find(x => x.kind === 'PINE');
    const k = t().things.length;
    await run('tapeTable.add', { kind:'MAGNET', at: log.at });
    const clear = () => {
      const m = t().things[k], p = P.point(P.solve(t().things),m.at);
      for (let i = -10; i <= 10; i++) {
        const w = m.swing * 1.25 * i / 10;
        for (const post of t().things.filter(P.wraps)) assert(Math.hypot(p.x + p.uy*w - post.x,p.y - p.ux*w - post.y) > P.radius(post) + 2.19);
      }
      return p;
    };
    clear();
    await run('tapeTable.place', { k, value:log.at });
    const p = clear();
    await run('tapeTable.move', { k:t().things.findIndex(x => x.kind === 'PINE'), x:p.x, y:p.y });
    clear();
  };
  return T;
};
