// A VERY LONG GOODNIGHT's commands (docs/GOODNIGHT.md; ui/os/app/goodnight.js, ui/os/doc/schema.js):
// layout (90 cm x 3 m grassy hump, loop, wheels, heads, loudspeaker, microphone, Nell & Bert), schema validation,
// night.use / night.stay / night.trick / night.do / night.knock, zero song edits / undo steps on do & knock.
// Full C++ audio, eight-trick acoustic proofs, determinism and export checks live in tests/s88night.cpp.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, G = window.S88TapeGround, Doc = window.S88Doc, T = {};
  const run = async (id, args) => { const r = await C.exec(id, args || {}); await H.tick(3); H.frames(2); await H.tick(2); return r; };
  const t = () => M.song.tapeTable, near = (a, b, d, why) => assert(Math.abs(a - b) <= d, (why || '') + ' ' + a + ' / ' + b);
  const TRICKS = ['NEARER', 'AWAY', 'STEPS', 'AFTERYOU', 'WINDING', 'POLISH', 'MOTH', 'BASKET'];

  T['goodnight: night.use lays out the 90 cm x 3 m hill, loop, wheels, heads, air and night settings, valid in schema'] = async () => {
    await H.ready;
    assert(!C.can('night.stay', {}), 'stay needs goodnight first');
    assert(!C.can('night.trick', { id: 'NEARER' }), 'trick needs goodnight first');
    assert(!C.can('night.do', { id: 'NEARER' }), 'do needs goodnight first');
    assert(!C.can('night.knock', {}), 'knock needs goodnight first');

    const beforeCalls = H.calls.length;
    await run('night.use', {});
    assert.deepStrictEqual(window.S88Schema.validate(M.song), [], 'schema valid');
    const tb = t();
    assert.strictEqual(tb.name, 'GOODNIGHT');
    assert.strictEqual(tb.on, 1);
    assert.strictEqual(tb.always, 1);
    assert.strictEqual(tb.lock, 'BARS');
    assert.strictEqual(tb.bars, 4);
    assert.deepStrictEqual(tb.hill, { x: 0, y: 0, h: 90, w: 150, seed: 1 });
    // Small hump ground math: 90 cm at top, 0 at ends, smooth diffraction over top, 6 countryside faces
    near(G.ground(tb.hill, 0, 0), 90, 0.01, 'top of hump is 90 cm');
    near(G.ground(tb.hill, 150, 0), 0, 0.01, 'ends meet the ground at 3 m across');
    near(G.ground(tb.hill, -150, 0), 0, 0.01, 'left end');
    assert.strictEqual(tb.things.length, 2, 'two wheels');
    near(G.on(tb.hill).solve(tb.things).length, tb.cm, 0.05, 'cm matches 3D path over hump');
    assert.strictEqual(tb.heads.length, 4, 'four head slots');
    assert.deepStrictEqual(tb.heads.map(h => h.kind), ['RECORD', 'PLAY', 'PLAY', 'LOSS']);
    assert.strictEqual(tb.heads[3].level, 0, 'loss head starts silent until BASKET');
    assert.strictEqual(tb.air.speakers.length, 1, 'one loudspeaker');
    assert.strictEqual(tb.air.mics.length, 1, 'one microphone');
    assert(tb.air.speakers[0].over[0] > 0, 'direct path bends over the hump: ' + tb.air.speakers[0].over[0]);
    assert.strictEqual(tb.air.faces.length, 6, 'countryside faces for hill echo');
    assert.strictEqual(tb.walk.rabbits.length, 2, 'Nell and Bert');
    assert.strictEqual(tb.night.on, 1);
    assert.strictEqual(tb.night.stay, 0);
    assert.strictEqual(tb.night.seed, 7);
    for (const id of TRICKS) assert.strictEqual(tb.night.tricks[id], 1, id + ' starts on');
    const resetCall = H.calls.slice(beforeCalls).find(c => c[0] === 'tableAct' && c[1] === 'NIGHT_RESET');
    assert(resetCall, 'night.use sends NIGHT_RESET to engine');

    // One undo step removes it cleanly
    H.undo();
    assert(!t(), 'one undo step');

    // Optional custom seed
    await run('night.use', { seed: 42 });
    assert.strictEqual(t().night.seed, 42);
    assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
  };

  T['goodnight: night.stay and night.trick toggle and set cleanly with one undo step each'] = async () => {
    await H.ready;
    await run('night.use', {});
    assert.strictEqual(C.describe('night.stay').on, false);
    await run('night.stay', {});
    assert.strictEqual(t().night.stay, 1);
    assert.strictEqual(C.describe('night.stay').on, true);
    await run('night.stay', { on: false });
    assert.strictEqual(t().night.stay, 0);
    await run('night.stay', { on: true });
    assert.strictEqual(t().night.stay, 1);
    H.undo();
    assert.strictEqual(t().night.stay, 0, 'stay undone in one step');

    assert(!C.can('night.trick', { id: 'NOT_A_TRICK' }), 'unknown trick refused');
    for (const id of TRICKS) {
      assert.strictEqual(C.describe('night.trick', { id }).on, true, id + ' on');
      await run('night.trick', { id, on: false });
      assert.strictEqual(t().night.tricks[id], 0, id + ' turned off');
      await run('night.trick', { id });
      assert.strictEqual(t().night.tricks[id], 1, id + ' toggled back on');
    }
    assert.deepStrictEqual(window.S88Schema.validate(M.song), []);
    const histBefore = Doc.history.length;
    await run('night.trick', { id: 'MOTH', on: false });
    assert.strictEqual(Doc.history.length, histBefore + 1);
    H.undo();
    assert.strictEqual(t().night.tricks.MOTH, 1, 'trick undone cleanly');
  };

  T['goodnight: night.do and night.knock act in the engine, never edit the song and never make an undo step'] = async () => {
    await H.ready;
    await run('night.use', {});
    const snap = JSON.stringify(M.song);
    const hist0 = Doc.history.length;

    assert(!C.can('night.do', { id: 'BOGUS' }), 'bogus trick refused by night.do');
    const c0 = H.calls.length;
    for (let i = 0; i < TRICKS.length; ++i) {
      await run('night.do', { id: TRICKS[i] });
    }
    await run('night.knock', {});
    const sent = H.calls.slice(c0).filter(c => c[0] === 'tableAct');
    for (let i = 0; i < TRICKS.length; ++i) {
      assert(sent.some(c => c[1] === 'NIGHT_DO' && c[2] === i), 'NIGHT_DO sent for ' + TRICKS[i]);
    }
    assert(sent.some(c => c[1] === 'KNOCK'), 'KNOCK sent to engine');
    assert.strictEqual(JSON.stringify(M.song), snap, 'night.do and night.knock never edit the song');
    assert.strictEqual(Doc.history.length, hist0, 'night.do and night.knock never make an undo step');

    // Contract: night.do works while Stay is on (Stay stops automatic tricks, never what a person asks for)
    await run('night.stay', { on: true });
    assert.strictEqual(t().night.stay, 1, 'stay is on');
    assert(C.when('night.do', { id: 'NEARER' }), 'night.do allowed while Stay is on');
    const cStay = H.calls.length;
    const snapStay = JSON.stringify(M.song);
    const histStay = Doc.history.length;
    await run('night.do', { id: 'WINDING' });
    assert(H.calls.slice(cStay).some(c => c[0] === 'tableAct' && c[1] === 'NIGHT_DO' && c[2] === TRICKS.indexOf('WINDING')),
      'NIGHT_DO sent while Stay is on');
    assert.strictEqual(JSON.stringify(M.song), snapStay, 'night.do under Stay does not edit song');
    assert.strictEqual(Doc.history.length, histStay, 'night.do under Stay makes no undo step');
    await run('night.stay', { on: false });

    // Menu placement
    assert(window.S88Menu.of('night.use'), 'night.use has a menu home');
    assert(window.S88Menu.of('night.knock'), 'night.knock has a menu home');

    // If the loaded WASM already includes TapeNight, verify live A.tapeNow().night shape too
    H.engAudio(0.15, 0);
    const liveNight = A.tapeNow()?.night;
    if (liveNight) {
      assert.strictEqual(liveNight.on, true);
      assert.strictEqual(typeof liveNight.clock, 'number');
      assert.strictEqual(typeof liveNight.dress, 'number');
      assert.strictEqual(typeof liveNight.asleep, 'boolean');
      assert(liveNight.nell && typeof liveNight.nell.do === 'string');
      assert(liveNight.bert && typeof liveNight.bert.do === 'string');
      assert(liveNight.stone === null || typeof liveNight.stone === 'number');
      assert.strictEqual(typeof liveNight.heard, 'number');
      assert.strictEqual(typeof liveNight.sent, 'number');
      assert.strictEqual(typeof liveNight.howl, 'number');
      assert.strictEqual(typeof liveNight.laps, 'number');
    }

    await run('tapeTable.remove', {});
    assert(!C.can('night.knock', {}), 'disabled after tapeTable.remove');
  };

  return T;
};
