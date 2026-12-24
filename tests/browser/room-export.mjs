// Export and Decks, the two rooms (ui/room-export.js, ui/room-decks.js): a few bars chosen on the drawn song and made into a file and
// its notes, and into a video whose pictures are given the sound and have the clock to themselves; the master changed from here and undone; two songs on the decks, matched, faded across, and quiet once left.
//   node tests/browser/run.mjs room-export
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); const k = id => page.locator(`[data-k=${id}]`);
try {
  await page.goto(new URL('surface.html', studio()).href); await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await page.evaluate(() => window.S88Surface.visit('room:export/in', 0)); await k('exgo').waitFor();
  assert.match(await page.locator('.ex-sum').innerText(), /^3:42 .*The song\. About \d+ MB/);
  const s = await page.locator('.ex-strip').boundingBox(), bar = b => s.x + (b + .5) / 96 * s.width; await page.mouse.move(bar(28), s.y + 50); await page.mouse.down(); await page.mouse.move(bar(29), s.y + 50, { steps: 4 }); await page.mouse.up(); assert.equal(await page.locator('.ex-said').innerText(), 'Bars 29 to 30');
  await k('ex-midi').click(); const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), k('exgo').click()]); assert.equal(file.suggestedFilename(), 'RIVER bars 29-30.zip'); await page.locator('.ex-ok').waitFor(); assert.match(await page.locator('.ex-ok').innerText(), /Saved RIVER bars 29-30\.zip/);
  await k('ex-midi').click(); await k('ex-mix').click(); assert.equal(await k('exgo').isDisabled(), true); await k('ex-mix').click();
  const era = () => page.evaluate(() => window.S88App.eraNow()?.name || ''); await k('exera').selectOption({ index: 1 }); await page.waitForFunction(() => window.S88App.eraNow(), null, { timeout: 30000 }); await page.evaluate(() => window.S88C.exec('edit.undo')); assert.equal(await era(), '');

  // the video, with the drawer's stage asking to be drawn all the while
  await page.evaluate(async () => { const g = window.S88Surface.page.g, VE = window.S88VideoEngine, was = VE.renderFrame, q = window.seen = { film: 0, during: 0, other: 0, heard: 0, back: 0 }; await g.X.videoReady(); let last = 0; const st = document.createElement('canvas'); st.className = 'stage'; document.body.append(st);
    VE.renderFrame = (p, o, c, m) => { if (c === st) q[g.X.film.on ? 'during' : 'other']++; else { q.film++; if (o.audio.scope.length === 1600 && o.audio.bins.length === 24 && Math.max(...o.audio.bins) > 60) q.heard++; } if (o.nowMs < last) q.back++; last = o.nowMs; return was(p, o, c, m); }; window.poke = setInterval(() => { const U = g.U, k = [U.tab, U.shut]; U.tab = 'video'; U.shut = false; g.X.drawFrame(0); [U.tab, U.shut] = k; }, 15); });
  await k('ex-mix').click(); await k('ex-video').click(); const [clip] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), k('exgo').click()]); assert.match(clip.suggestedFilename(), /^RIVER bars 29-30\.(webm|mkv)$/); await page.locator('.ex-ok').waitFor(); await page.waitForTimeout(300);
  const seen = await page.evaluate(() => { clearInterval(window.poke); document.querySelector('body > .stage').remove(); return window.seen; }); assert.ok(seen.film > 130 && seen.heard > 100, 'the pictures are given the sound ' + JSON.stringify(seen)); assert.ok(seen.other > 0); assert.equal(seen.during, 0, 'the stage waits'); assert.equal(seen.back, 0, 'the clock never goes back'); await k('ex-video').click(); await k('ex-mix').click();

  // the decks. Two short songs, so the sound is ready soon
  const before = await page.evaluate(() => JSON.stringify(window.S88.song)); await page.evaluate(() => { window.S88C.exec('dj.song', { deck: 0, file: 'necklaces.json' }); window.S88C.exec('dj.song', { deck: 1, file: 'euclid.json' }); window.S88Surface.visit('room:decks/in', 0); }); await page.waitForFunction(() => window.S88App.dj.ready(), null, { timeout: 120000 }); await page.waitForTimeout(200);
  const deck = n => page.evaluate(n => { const d = window.S88App.dj.deck(n); return { name: d.name, playing: d.playing, pos: d.pos, tempo: d.tempo, loud: Math.max(...d.peaks) }; }, n); assert.ok((await deck(0)).loud > .05 && (await deck(1)).loud > .05);
  await k('deck1match').click(); assert.ok(Math.abs((await deck(1)).tempo - (await deck(0)).tempo) < .1); await k('deck0play').click(); await page.keyboard.press('b'); await page.waitForTimeout(300); const a = await deck(0); assert.ok(a.playing && a.pos > 0 && (await deck(1)).playing);
  await k('xf').focus(); await page.keyboard.press('End'); assert.equal(await page.evaluate(() => window.S88App.dj.xf()), 100); await page.keyboard.press('Escape'); await page.waitForTimeout(300); assert.equal((await deck(0)).playing || (await deck(1)).playing, false);
  assert.equal(await page.evaluate(() => JSON.stringify(window.S88.song)), before); assert.deepEqual(errors, []); console.log('room-export: ok');
} finally { await browser.close(); }
