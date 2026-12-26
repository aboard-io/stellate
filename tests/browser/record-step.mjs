// Record is no step of undo: only what is played is, and in a part that rests the notes made for it go back with it.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', e => errors.push(e.stack));
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  // the bass rests in the first part
  await p.evaluate(() => { Object.assign(window.S88Daw.ui, { t: 1, k: 0 }); window.S88Daw.paint(); });
  const rests = () => p.evaluate(() => window.S88Surface.page.g.patAt(0, 1) < 0);
  // (which scene and which patterns are in hand while it plays is no change of the song's)
  const state = () => p.evaluate(() => {
    const { song } = window.S88, Doc = window.S88Doc;
    return { song: JSON.stringify({ ...song, curScene: 0, tracks: song.tracks.map(t => ({ ...t, cur: 0 })) }), done: Doc.history.map(q => q.label), next: Doc.future.map(q => q.label) };
  });
  // (an older word from the engine can say otherwise for a moment: it is so when it stays so)
  const recording = on => p.waitForFunction(on => {
    if (!!window.S88.transport.rec !== on) window.since = 0;
    else window.since ||= performance.now();
    return window.since && performance.now() - window.since > 400;
  }, on, { timeout: 20000 });
  const still = () => p.waitForFunction(() => !window.S88.unheard());
  assert(await rests(), 'nothing is played there');
  await p.evaluate(() => { window.S88App.editBy([window.S88Ops.set(['bpm'], 99)], 'TEMPO'); window.S88Doc.undo(); });
  const before = await state();
  assert.equal(before.next.length, 1, 'there is something to do again');

  // pressed twice, with nothing played
  await p.locator('body').press('r');
  await recording(true);
  assert.deepEqual((await state()).done, before.done, 'no step when it begins');
  await p.locator('body').press('r');
  await recording(false);
  await p.waitForFunction(() => window.S88Surface.page.g.patAt(0, 1) < 0, null, { timeout: 20000 });
  assert.deepEqual(await state(), before, 'and all is as it was');

  // with a note played: only what was played is a step (its length can come after it, as another), and the first has the notes made for it
  await p.evaluate(() => window.S88C.exec('transport.stop'));
  await p.waitForFunction(() => !window.S88.transport.playing);
  await p.waitForTimeout(400);
  await p.locator('body').press('r');
  await recording(true);
  await p.waitForFunction(() => window.S88.transport.playing);
  await p.waitForTimeout(400);
  // (played until one is written down: the sound can start late)
  await p.waitForFunction(async () => {
    const M = window.S88;
    M.liveNoteOn(1, 40, 100);
    await new Promise(r => setTimeout(r, 300));
    M.liveNoteOff(1, 40);
    await new Promise(r => setTimeout(r, 300));
    return M.song.tracks[1].patterns[window.S88Surface.page.g.patAt(0, 1)]?.notes.length;
  }, null, { timeout: 20000 });
  await p.locator('body').press('r');
  await recording(false);
  await still();
  await p.waitForTimeout(500);
  const played = await state();
  assert(played.done.length && played.done.every(q => q === 'RECORDED'), played.done.join());
  await p.evaluate(() => { window.S88C.exec('transport.stop'); while (window.S88Doc.canUndo()) window.S88Doc.undo(); });
  assert.equal((await state()).song, before.song, 'undone, and the part rests');
  assert(await rests());
  await p.evaluate(() => { while (window.S88Doc.canRedo()) window.S88Doc.redo(); });
  assert.equal((await state()).song, played.song, 'and Redo has it again');

  // while the song plays: it stops, and goes round again, recording
  await p.evaluate(() => { while (window.S88Doc.canUndo()) window.S88Doc.undo(); });
  await p.locator('body').press('Space');
  await p.waitForFunction(() => window.S88.transport.playing);
  await p.waitForTimeout(800);
  await p.locator('body').press('r');
  await recording(true);
  await p.waitForFunction(() => window.S88.transport.playing);
  await p.waitForTimeout(500);
  assert(await p.evaluate(() => window.S88.transport.playing && window.S88.transport.rec), 'it plays, and records');
  assert.deepEqual((await state()).done, [], 'and no step');
  assert.deepEqual(errors, []);
  console.log('record-step: ok');
} finally { await b.close(); }
