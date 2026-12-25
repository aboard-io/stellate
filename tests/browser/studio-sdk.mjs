// The scripted studios (ui/studio-runner.js, ui/kit/sdk-canvas.js): every triangle of the lattice can be pressed and plays its chord,
// the compass moves the chord it names, the grid of steps evolves, clears and goes to the song, a key plays what it is bound to, and
// what swings strikes while the song plays. No page errors.
//   node tests/browser/run.mjs studio-sdk
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await b.newPage({ viewport: { width: 1300, height: 800 } }), errors = []; p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => { window.heard = []; const M = window.S88, on = M.noteOn; M.noteOn = function (t, n, v) { window.heard.push([t, n]); return on.apply(this, arguments); }; });
  const heard = () => p.evaluate(() => window.heard.splice(0)), notes = async () => (await heard()).map(x => x[1]).sort((a, c) => a - c);
  const open = async name => { await p.evaluate(id => window.S88Surface.visit('studio:' + id + '/in', 0), name); for (let i = 0; i < 200; ++i) { const f = p.frames().find(q => q.url().endsWith('room.html#studio:' + name) || q.url().endsWith('room.html#' + encodeURIComponent('studio:' + name))); if (f && await f.locator('.sr-canvas-view').count()) { await heard(); return f; } await p.waitForTimeout(100); } throw Error(name + ' did not open'); };

  let f = await open('tonnetz-lattice');
  for (const [name, want] of [['C MAJ', [0, 4, 7]], ['A MIN', [0, 4, 9]], ['F MAJ', [0, 5, 9]], ['E MIN', [4, 7, 11]], ['G MAJ', [2, 7, 11]], ['D MIN', [2, 5, 9]], ['B DIM', [2, 5, 11]]]) {
    await f.locator('.sr-cv-tri').filter({ hasText: name }).locator('span').click(); assert.deepEqual([...new Set((await notes()).map(n => n % 12))].sort((a, c) => a - c), want, name);
  }

  f = await open('chord-compass'); const press = t => f.locator('button', { hasText: t }).first().click(), said = () => f.locator('body').innerText();
  let was = await said(); await press('+1 SEMI'); let now = await said(); assert.notEqual(now, was, 'the chord’s name moves with it'); const one = await notes(); assert.ok(one.length >= 3, 'and it is heard');
  await press('+1 SEMI'); assert.deepEqual(await notes(), one.map(n => n + 1), 'from where it was left');

  f = await open('life-sequencer'); const on = () => f.locator('.sr-cv-cell[aria-pressed=true]').count(), shape = () => f.locator('.sr-cv-cell').evaluateAll(l => l.map(e => +(e.getAttribute('aria-pressed') === 'true')).join(''));
  assert.equal(await f.locator('.sr-cv-cell').count(), 32); assert.equal(await on(), 5); const cell = f.locator('.sr-cv-cell').nth(31); await cell.click(); assert.equal(await on(), 6); assert.deepEqual(await notes(), [64]); await cell.click(); assert.equal(await on(), 5);
  const glider = await shape(); await press('EVOLVE'); assert.notEqual(await shape(), glider);
  const song = () => p.evaluate(() => JSON.stringify(window.S88.song.tracks[1].patterns)), before = await song(); await press('COMMIT'); assert.notEqual(await song(), before, 'the grid is in the song');
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); assert.equal(await song(), before, 'one step of undo');

  f = await open('gravity-arp'); await f.locator('h1, h2, .sr-canvas-view').first().click({ position: { x: 4, y: 4 } }); await heard(); await p.keyboard.press('g'); assert.deepEqual(await notes(), [60, 64, 67, 71], 'G is a chord');
  await f.locator('.sr-cv-poly').first().click({ position: { x: 12, y: 50 } }); assert.deepEqual(await heard(), [[0, 36]], 'the polygon of the kick plays the drums');

  f = await open('pendulum-clock'); await f.locator('.sr-cv-ball', { hasText: '5B' }).dispatchEvent('click'); assert.equal((await heard()).length, 1);
  await p.evaluate(() => window.S88Surface.page.g.play()); await p.waitForFunction(() => window.S88.heardSteps() > 26, null, { timeout: 30000 }); const swung = await heard(); assert.ok(swung.length >= 5, 'what swings strikes: ' + swung.length);
  await p.evaluate(() => window.S88Surface.page.g.play()); await p.waitForTimeout(400); await heard(); await p.waitForTimeout(1500); assert.deepEqual(await heard(), [], 'and stands still when the song stops');
  assert.deepEqual(errors, []); console.log('the scripted studios: ok');
} finally { await b.close(); }
