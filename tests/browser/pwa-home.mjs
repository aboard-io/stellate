// The deployed page (tools/build.mjs web): it opens from its bundles, installs, and is whole without a network: the song as it was
// left, a room, a sound heard from the library. A studio's short address leads to that studio, and an update says so.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, root, serve } from './site.mjs';

const sw = readFileSync(root + 'dist/web/sw.js', 'utf8'), version = /VERSION = '(\w+)'/.exec(sw)[1]; let newer = false;
const site = await serve(root + 'dist/web', (path, data) => newer && /sw\.js$|build\.txt$/.test(path) ? Buffer.from(data.toString().replaceAll(version, '2222222222222222')) : data);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const context = await browser.newContext({ viewport: { width: 1320, height: 850 } }), page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  const up = () => page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }), room = () => page.waitForFunction(() => { const e = document.querySelector('iframe')?.contentDocument?.getElementById('room'); return e && !e.querySelector('.wait') && e.querySelectorAll('*').length > 12; }, null, { timeout: 60000 });
  await page.goto(site); await up(); assert.equal(await page.evaluate(() => document.documentElement.dataset.build), version);
  assert.ok(await page.evaluate(() => performance.getEntriesByType('resource').filter(r => /\/bundle-surface/.test(r.name)).length), 'from its bundle');
  await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js?editor=1'), null, { timeout: 90000 });
  await page.evaluate(() => window.S88C.exec('section.copy', { k: 0 })); const parts = await page.evaluate(() => S88.song.sections.length); await page.waitForTimeout(2000);
  await context.setOffline(true); await page.reload(); await up(); assert.equal(await page.evaluate(() => S88.song.sections.length), parts, 'the song as it was left');
  await page.goto(site + '?studio=acid'); await up(); await room(); assert.match(page.url(), /#studio:acid\/in$/); await page.goto(site + 'acid.html'); await up(); await room();
  await page.evaluate(() => S88Surface.page.leave()); for (const id of ['room:neuron', 'room:score', 'room:export', 'room:recording']) { await page.evaluate(id => S88Surface.page.enter(id), id); await page.waitForFunction(() => document.querySelector('.room')?.innerText.length > 30, null, { timeout: 20000 }); await page.evaluate(() => S88Surface.page.leave()); await page.waitForTimeout(500); }
  await context.setOffline(false); newer = true; await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); }); await page.waitForFunction(() => /Update ready/.test(document.title), null, { timeout: 60000 });
  assert.deepEqual(errors, []); console.log('The page installs, is whole offline with its song and rooms, and says when an update is ready');
} finally { await browser.close(); }
