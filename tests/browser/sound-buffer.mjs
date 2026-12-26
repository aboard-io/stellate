// The page's buffer: a song put on is rehearsed off the sound's thread; a larger buffer opens the sound again, with the song still there.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await browser.newPage(), errors = [];
p.on('pageerror', e => errors.push(e.message));
try {
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole && window.S88Web?.soundBuffer?.(), null, { timeout: 60000 });
  await p.mouse.click(5, 5); await p.waitForFunction(() => S88Web.context().state === 'running', null, { timeout: 20000 });
  assert.equal(await p.evaluate(() => S88Web.soundBuffer().choice), 'AUTO');
  await p.evaluate(async () => {
    const g = S88Surface.page.g, s = g.blankSong(), r = await fetch('presets/patches.json').then(r => r.json());
    const v = (r.patches || r).find(x => x.name.startsWith('Cello, model')); s.tracks[0].patch = v.patch || v; S88.rehearsed = null;
    g.openSong(s);
  });
  await p.waitForFunction(() => S88.rehearsed && S88.rehearsed.ms > 0, null, { timeout: 60000 });
  const before = await p.evaluate(() => { window.was = S88Web.context(); return was.baseLatency; });
  await p.evaluate(() => S88Web.soundBuffer().choose('SONGS')); await p.waitForFunction(() => S88Web.context() !== was && S88Web.context().state === 'running' && S88.revived, null, { timeout: 60000 });
  const after = await p.evaluate(() => S88Web.context().baseLatency); assert.ok(after > before, before + ' then ' + after);
  await p.evaluate(() => S88.call('play')); await p.waitForFunction(() => S88.status.transport.playing, null, { timeout: 10000 });
  await p.evaluate(() => S88.call('stop')); await p.evaluate(() => S88Surface.page.g.enter('room:io'));
  const pick = p.locator('select', { has: p.locator('option[value=SONGS]') }).first();
  await pick.waitFor({ timeout: 20000 });
  if (process.env.PICTURES) await p.screenshot({ path: process.env.PICTURES + '/buffer.png' });
  assert.equal(await pick.inputValue(), 'SONGS'); await pick.selectOption('AUTO'); assert.equal(await p.evaluate(() => S88Web.soundBuffer().choice), 'AUTO');
  assert.equal(await p.evaluate(() => was.state), 'closed'); assert.deepEqual(errors, []); console.log('ok   the buffer went from ' + (before * 1000).toFixed(0) + ' to ' + (after * 1000).toFixed(0) + ' ms, the song still there');
} finally { await browser.close(); }
