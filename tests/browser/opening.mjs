// What stands between a person and the song, a rack and what is looked for, on the built site (dist/web: tools/build.mjs web, which
// run.mjs runs for it). The budgets are what it took in December 2026 and some room: a change that goes over one of them made an opening
// slower, and is to say why. Bytes are as they are in the folder, before a server packs them; script time is of a computer that does
// nothing else, with much room.   SITE=folder: another built copy
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, root, serve } from './site.mjs';
import { silent } from './silent.mjs';

const MOST = {
  song: { KB: 15500, script: 1500 },          // from the address to the song on the page
  lists: { files: 4 },                        // waiting files run to have the library's lists
  rack: { KB: 1800, script: 250, files: 12 }, // from the press to a control of the rack that can be turned, the first time
  again: { script: 150, files: 2 },           // and the second time
  search: { script: 250, files: 2 },          // from the first word to its rows
  manual: { task: 250 },                      // the longest that the page stands still for the manual's words
};
const dir = process.env.SITE || join(root, 'dist/web');
assert.ok(existsSync(join(dir, 'build.txt')), 'there is no built site: node tools/build.mjs web');
const at = await serve(dir), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), over = [], said = [];
/** a window of the site, and what it has cost so far */
async function visit(viewport, path) {
  const context = await browser.newContext({ viewport, serviceWorkers: 'block' }), page = await context.newPage(), cdp = await context.newCDPSession(page), errors = [];
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  await silent(page);
  await page.addInitScript(() => { window.__still = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__still = Math.max(window.__still, e.duration); }).observe({ type: 'longtask' }); });
  await cdp.send('Network.enable'); await cdp.send('Performance.enable');
  let bytes = 0; cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; });
  const cost = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics');
    return { KB: bytes / 1000, script: 1000 * metrics.find(m => m.name === 'ScriptDuration').value, files: await page.evaluate(() => window.S88Later?.log.length || 0) };
  };
  await page.goto(at + path, { waitUntil: 'commit' });
  return { page, cost, errors, close: () => context.close() };
}
/** what NAME cost is within its budget */
function within(name, had) {
  for (const [k, most] of Object.entries(MOST[name])) { said.push(`${name} ${Math.round(had[k])} ${k}`); if (had[k] > most) over.push(`${name}: ${Math.round(had[k])} ${k}, and ${most} is the most`); }
}
const since = (a, b) => Object.fromEntries(Object.keys(a).map(k => [k, b[k] - a[k]]));
const seen = page => page.waitForFunction(() => { const l = document.querySelector('.loading'); return document.querySelector('.surface canvas') && (!l || l.classList.contains('gone')); }, null, { timeout: 60000, polling: 20 });

// ---- the song, in a window where the library opens by itself: its lists wait until the song is there
{
  const v = await visit({ width: 3008, height: 1692 }, '?demo=river');
  await seen(v.page);
  const first = await v.cost();
  within('song', first);
  const early = await v.page.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name).pathname.slice(1)).filter(f => /^(library-index|docs\/\w+|spl\/scripts|spl\/scores\/index|presets\/\w+)\.json$/.test(f)));
  assert.deepEqual(early, [], 'read before the song could be seen');
  await v.page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  within('lists', since(first, await v.cost()));
  assert.deepEqual(v.errors, []); await v.close();
}
const { page, cost, errors, close } = await visit({ width: 1440, height: 900 }, '?demo=river');
await seen(page);
await page.waitForFunction(() => window.S88Surface?.ready && window.S88.libraryLoaded && !window.S88Loading.after.waits.length, null, { timeout: 60000 });
await page.waitForFunction(() => window.S88Later.ran('os/app/shelves.js'), null, { timeout: 60000 }); // (the page is at rest, and what a first touch needs is there)
await page.waitForTimeout(1500);

// ---- a rack, twice
for (const name of ['rack', 'again']) {
  const before = await cost();
  await page.evaluate(() => { window.S88Surface.page.enter('rack:acid-box'); });
  await page.waitForFunction(() => { const q = document.querySelector('.room iframe')?.contentDocument?.getElementById('room'); return q && !q.querySelector(':scope > .wait') && q.querySelector('.rk-case button, .rk-case input, .rk-case [role=slider]'); }, null, { timeout: 60000 });
  within(name, since(before, await cost()));
  await page.evaluate(() => window.S88Surface.page.leave());
  await page.waitForFunction(() => !document.querySelector('.room')); await page.waitForTimeout(400);
}
assert.equal(await page.evaluate(() => !!Object.getOwnPropertyDescriptor(window, 'S88VideoEngine')?.value), false, 'a rack started the video');

// ---- a word looked for
await page.keyboard.press('/');
await page.waitForSelector('.pl-in', { state: 'visible' });
await page.waitForFunction(() => window.S88Surface.whole, null, { timeout: 60000 }); await page.waitForTimeout(2000);
{
  const before = await cost(), rows = page.locator('.found [role=option][data-item]');
  await page.locator('.pl-in').first().fill('reverb');
  await page.waitForFunction(() => document.querySelectorAll('.found h3[id^=found-]').length > 3, null, { timeout: 20000 });
  within('search', since(before, await cost()));
  assert.ok(await rows.count() > 20);
  await page.evaluate(() => { window.__still = 0; });
  await page.locator('.pl-in').first().fill('echo');
  await page.waitForFunction(() => document.querySelector('#found-manual ~ [role=option][data-id*="#"]'), null, { timeout: 30000 }); // (a heading: from the words of the manual, not its titles)
  within('manual', { task: await page.evaluate(() => window.__still) });
}
assert.deepEqual(errors, []);
await close(); await browser.close();
console.log('opening: ' + said.join(', '));
assert.deepEqual(over, []);
