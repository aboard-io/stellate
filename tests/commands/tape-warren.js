// THE TAPE WARREN's commands (docs/TAPE-WARREN.md; ui/os/app/tape-warren.js) into the real engine: a starting page, a loop
// recorded, worn, held and started again, what stands on the table moved, the tape saved with the song. What the engine does
// with the tape, sample by sample, is tests/s88tape.cpp; the path alone is here too.
'use strict';
module.exports = (H, assert) => {
  const { M } = H, C = window.S88C, A = window.S88App, P = window.S88TapePath, T = {};
  const run = async (id, args) => { const r = await C.exec(id, args || {}); await H.tick(3); H.frames(2); await H.tick(2); return r; };
  const t = () => M.song.tapeWarren, now = () => M.tapeWarren;
  T['tape warren: every starting page is a song the schema knows, its tape pulled round what stands there'] = async () => {
    for (const x of A.tapeWarrens) {
      await run('tapeWarren.use', { value: x.id }); assert.deepStrictEqual(window.S88Schema.validate(M.song), [], x.id);
      const p = P.solve(t().things); assert(p.length > 350 && p.length < 650, x.id + ' ' + p.length);
      t().things.forEach((o, k) => { if (P.wraps(o)) { assert(Math.abs(o.at - p.at[k]) < 1e-4, x.id + ' ' + k); const q = P.point(p, o.at); assert(Math.abs(Math.hypot(q.x - o.x, q.y - o.y) - P.radius(o)) < 1e-6); } });
      for (const o of t().things) if (['PINE', 'BIRCH', 'OAK'].includes(o.kind)) assert(o.at > 0.02, x.id);
      let q = P.point(p, 0); for (let i = 1; i <= 2000; ++i) { const r = P.point(p, i / 2000); assert(Math.hypot(r.x - q.x, r.y - q.y) < p.length / 2000 * 1.02, 'the tape is one closed line'); q = r; }
    }
    H.undo(); assert.strictEqual(t().name, 'LOST'); await run('tapeWarren.remove'); assert(!t()); H.undo(); assert(t());
  };
  T['tape warren: moving, adding and taking away keep the heads where they stand on the page'] = async () => {
    await run('tapeWarren.use', { value: 'BARK' }); const pine = t().things.findIndex(x => x.kind === 'PINE'), was = t().things[pine].at;
    await run('tapeWarren.move', { k: pine, x: 40, y: -26 }); assert(t().things[pine].at > was + 0.05); assert.strictEqual(t().things[pine].side, 1);
    await run('tapeWarren.move', { k: pine, x: 40, y: -5 }); assert.strictEqual(t().things[pine].side, -1, 'pulled through the tape, it leans on it from outside');
    H.undo(); H.undo(); assert.strictEqual(t().things[pine].at, was);
    const spot = k => { const q = P.point(P.solve(t().things), t().heads[k].at); return [q.x, q.y]; }, near = (a, b) => assert(Math.hypot(a[0] - b[0], a[1] - b[1]) < P.nearest(P.solve(t().things), b[0], b[1]).d + 0.01, a + ' / ' + b); let a1 = spot(1);
    await run('tapeWarren.take', { k: 0 }); assert.strictEqual(t().things.length, 8); near(spot(1), a1); a1 = spot(1);
    await run('tapeWarren.add', { kind: 'BIRCH', x: 50, y: 0 }); assert.strictEqual(t().things.length, 9); near(spot(1), a1);
    await run('tapeWarren.add', { kind: 'MAGNET', at: 0.5 }); assert.strictEqual(t().things[9].kind, 'MAGNET'); assert.strictEqual(C.exec('tapeWarren.press', { k: 9, value: 10 }), false);
    while (t().things.filter(P.wraps).length > 2) await run('tapeWarren.take', { k: t().things.findIndex(P.wraps) }); assert(!C.can('tapeWarren.take', { k: t().things.findIndex(P.wraps) }));
  };
  T['tape warren: a loop is recorded, goes round, wears, holds and starts again'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeWarren.use', { value: 'BARK' }); await run('tapeWarren.lock', { value: 'FREE' }); await run('tapeWarren.secs', { value: 1 });
    assert.strictEqual(C.exec('tapeWarren.dub'), false); await run('tapeWarren.press', { k: 1, value: 100 }); await run('tapeWarren.rough', { k: 1, value: 100 });
    H.engAudio(0.05, 0); await run('tapeWarren.record'); H.engAudio(1.2, 0); assert.strictEqual(now().state, 'PLAY'); assert.strictEqual(now().frames, 48000);
    H.engAudio(4, 0); await H.tick(4); assert(now().laps > 3.9 && now().laps < 5.3, 'laps ' + now().laps); assert(now().left < 0.97, 'worn: ' + now().left);
    assert(t().tape && t().tape.media > 0, 'the take is in the song'); assert(window.S88L.mediaOf(M.song).includes(t().tape.media));
    await run('tapeWarren.hold'); H.engAudio(0.1, 0); const left = now().left; H.engAudio(2, 0); assert.strictEqual(now().left, left, 'held');
    await run('tapeWarren.again'); H.engAudio(0.1, 0); assert(now().left > 0.99, 'unworn: ' + now().left);
    await run('tapeWarren.run', { value: 0 }); H.engAudio(2, 0); const pos = now().pos; H.engAudio(1, 0); assert(Math.abs(now().pos - pos) < 1e-3, 'stopped');
    await run('tapeWarren.clear'); H.engAudio(0.2, 0); assert.strictEqual(now().state, 'EMPTY'); assert(!t().tape);
  };
  T['tape warren: the worn tape is saved with the song and comes back as worn'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeWarren.use', { value: 'BARK' }); await run('tapeWarren.lock', { value: 'FREE' }); await run('tapeWarren.secs', { value: 1 }); await run('tapeWarren.press', { k: 1, value: 100 });
    H.engAudio(0.05, 0); await run('tapeWarren.record'); H.engAudio(6, 0); await H.tick(4); await run('tapeWarren.hold', { value: 1 }); H.engAudio(0.1, 0); const left = now().left; assert(left < 0.97);
    const { song, media } = await window.S88L.songWithMedia(JSON.stringify(M.song)); assert(song.tapeWarren.tape.worn > 0 && media.length === 2, JSON.stringify(song.tapeWarren.tape)); assert(Math.abs(song.tapeWarren.tape.laps - now().laps) < 0.2);
    const before = H.eng('warrenMap', [64]); await run('tapeWarren.clear'); H.engAudio(0.2, 0);
    window.S88Doc.load(song); await H.tick(3); H.engAudio(0.3, 0); assert.strictEqual(now().state, 'PLAY'); assert(Math.abs(now().left - left) < 1e-3, now().left + ' / ' + left); assert.strictEqual(H.eng('warrenMap', [64]), before, 'every place as it was');
  };
  T['tape warren: a song whose tape comes back from storage after it is strung up when the tape arrives'] = async () => {
    await H.ready; H.eng('stop'); await run('tapeWarren.use', { value: 'BARK' }); const n = 48000, x = new Float32Array(n * 2).map((_, i) => 0.3 * Math.sin((i >> 1) * 0.05)), id = 777001, pcm = Buffer.from(x.buffer).toString('base64');
    window.S88Doc.dispatch([{ op: 'set', path: ['tapeWarren', 'tape'], value: { media: id, steps: 16, speed: 19.05, splice: 0, seed: 88 } }]); await H.tick(3); H.engAudio(0.2, 0); assert.strictEqual(now().state, 'EMPTY');
    assert.strictEqual(H.eng('audioPut', [id, { name: 'TAPE', rate: 48000 }, pcm]), id); H.engAudio(0.3, 0); assert.strictEqual(now().state, 'PLAY');
  };
  T['tape warren: its settings go to the engine as values, not as a whole song'] = async () => {
    await run('tapeWarren.use', { value: 'BARK' }); const a = JSON.parse(JSON.stringify(M.song)); await run('tapeWarren.headAt', { k: 1, value: 0.31 }); await run('tapeWarren.move', { k: 3, x: 5, y: 12 });
    const edits = M.editsBetween(a, M.song); assert(edits && edits.length < 12, 'values: ' + (edits && edits.length)); assert(edits.every(e => e[0][0] === 'tapeWarren'));
  };
  T['tape warren: the SPL example takes its chord down at the first bar, and the tape goes on when the chord has stopped'] = async () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '../../ui/spl/examples/tape-warren.spl'), 'utf8'), r = await window.S88Spl.run(src, A.splHost); assert(r.ok, r.line + ': ' + r.error);
    const s = M.song; assert.strictEqual(s.sections.length, 2); assert.strictEqual(s.tapeWarren.arm, 0); assert.deepStrictEqual(window.S88Schema.validate(s), []);
    await H.tick(4); assert.strictEqual(s.tracks[3].patterns[s.scenes[0].pats[3]].notes.length, 5); assert(s.sections.map(x => s.scenes.find(q => q.id === x.scene)).slice(1).every(c => !(s.tracks[3].patterns[c.pats[3]]?.notes || []).length), 'then nothing');
    await H.ready; H.eng('stop'); H.engAudio(0.1, 0); H.eng('transport', [{ mode: 'SONG', rec: false, metro: false }]); H.eng('locate', [0]); H.eng('play'); H.engAudio(17, 0); assert.strictEqual(now().state, 'PLAY'); H.engAudio(12, 0); assert(now().laps > 0.6, 'round: ' + now().laps); assert(now().heads[0] > 0.005, 'heard: ' + now().heads); H.eng('stop');
  };
  return T;
};
