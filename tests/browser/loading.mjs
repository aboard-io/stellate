// What is seen while the program comes (ui/kit/loading.js, the string in ui/index.html): it only goes on, it is not full before the page is
// there, and it goes; what does not come is told, with the way to try again. Then the small line for what comes later. Of a built site:
// node tests/browser/loading.mjs http://localhost:8185/
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';

const browser = await chromium.launch(), start = site + '?demo=river#song';
/** a page that writes down what is shown, and when @param {object} [o] */
async function page(o = {}) {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block', ...o });
  p.setDefaultTimeout(60000);
  await p.addInitScript(() => {
    const seen = window.__seen = /** @type {any[]} */ ([]), later = window.__later = /** @type {any[]} */ ([]);
    new MutationObserver(() => {
      const box = document.querySelector('.loading'), way = box?.querySelector('[role=progressbar]');
      if (way) seen.push([+box.style.getPropertyValue('--p'), +way.getAttribute('aria-valuenow'), box.classList.contains('gone')]);
      const root = document.documentElement; if (root?.dataset.coming) later.push([+root.style.getPropertyValue('--coming'), root.dataset.coming]);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'aria-valuenow', 'data-coming'] });
  });
  return p;
}
const slow = async (/** @type {any} */ p, /** @type {number} */ bytes) => { const c = await p.context().newCDPSession(p); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 20, downloadThroughput: bytes, uploadThroughput: bytes }); return c; };
const rises = (/** @type {number[]} */ l, /** @type {string} */ what) => l.forEach((v, i) => assert.ok(!i || v >= l[i - 1], `${what} went back from ${l[i - 1]} to ${v}`));
const opened = () => window.S88Surface?.ready && !document.querySelector('.loading');

try {
  { // a slow line
    const p = await page(); await slow(p, 3e6);
    await p.goto(start, { waitUntil: 'commit' });
    await p.waitForSelector('.loading', { state: 'attached' });
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.loading > i')].map(e => e.getBoundingClientRect().height > 0)), [true, true, true], 'the shape of the page is there at once');
    const look = await p.locator('.string').evaluate(e => ['role', 'aria-label', 'aria-valuemin', 'aria-valuemax'].map(a => e.getAttribute(a)));
    assert.deepEqual(look, ['progressbar', 'STELLATE 88', '0', '100']);
    const shape = await p.evaluate(() => [...document.querySelectorAll('.loading > i')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); }));
    await p.waitForFunction(opened);
    const l = await p.evaluate(() => window.__seen), way = l.filter(x => !x[2]);
    rises(l.map(x => x[0]), 'the string'); rises(l.map(x => x[1]), 'the number');
    assert.ok(new Set(way.map(x => x[1])).size > 6, 'it goes on in small steps: ' + [...new Set(way.map(x => x[1]))]);
    assert.ok(way.every(x => x[0] < 1 && x[1] < 100), 'it is not full before the page is there');
    assert.ok(way.at(-1)[1] >= 85, 'and it is nearly so then: ' + way.at(-1)[1]);
    const real = await p.evaluate(() => ['bar', 'side', 'dock'].map(k => { const r = document.querySelector(`#daw [data-in=${k}]`).getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); }));
    shape.forEach((s, i) => s.forEach((v, k) => assert.ok(Math.abs(v - real[i][k]) <= 1, `the page's own part ${i} is where it was drawn: ${s}, ${real[i]}`)));
    await p.close(); console.log('a slow line: it rises, ends, and the page stands where its shape was');
  }
  { // on a phone
    const p = await page({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }); await slow(p, 6e6);
    await p.goto(start, { waitUntil: 'commit' }); await p.waitForFunction(() => +document.querySelector('.string')?.getAttribute('aria-valuenow') > 5);
    const r = await p.locator('.string').boundingBox(); assert.ok(r.x >= 24 && r.x + r.width <= 336 && Math.abs(r.x + r.width / 2 - 180) < 2, JSON.stringify(r));
    await p.waitForFunction(opened); await p.close(); console.log('360 px: in the middle, clear of the edges');
  }
  for (const [what, file] of [['a script', /kit\/plain\.js|bundle-surface-0\.js/]]) { // what does not come is told
    const p = await page(); let asked = 0; // (what a page says as it goes is not always heard: it is kept for the next one)
    await p.addInitScript(() => addEventListener('pagehide', () => sessionStorage.setItem('was', JSON.stringify([...JSON.parse(sessionStorage.getItem('was') || '[]'), window.__seen.at(-1)?.[0]]))));
    await p.route(file, r => { asked++; return r.abort(); });
    await p.goto(start, { waitUntil: 'commit' }).catch(() => {});
    await p.waitForSelector('.loading.failed [role=alert] button');
    const words = await p.locator('.loading [role=alert]').innerText(), l = await p.evaluate(() => window.__seen.map(x => x[0])), was = await p.evaluate(() => JSON.parse(sessionStorage.getItem('was') || '[]'));
    assert.match(words, /STELLATE 88 couldn’t load\. Check your connection\./); rises(l, 'the string');
    if (what === 'a script') assert.equal(was.length, 1, 'it is asked for once more first');
    if (was.length) assert.ok(l.at(-1) >= was[0] - 0.001, `after it was asked for again it is where it was: ${was[0]}, ${l.at(-1)}`);
    await p.unroute(file); await p.locator('.loading button').click(); await p.waitForFunction(opened);
    assert.ok(asked); await p.close(); console.log(`${what} did not come: it says so, and Try again opens the page`);
  }
  { // the engine: the song is seen without it, and the page says that it has no sound
    const p = await page(); await p.route(/s88engine\.wasm/, r => r.abort()); await p.goto(start, { waitUntil: 'commit' }); await p.waitForFunction(opened);
    assert.ok(await p.locator('.surface canvas').count()); await p.waitForSelector('#sound-failure button');
    await p.unroute(/s88engine\.wasm/); await p.locator('#sound-failure button').click(); await p.waitForFunction(() => window.S88?.pluginSettings);
    assert.equal(await p.locator('#sound-failure').count(), 0); await p.close(); console.log('the engine did not come: the song is there, it says so, and Try again brings the sound');
  }
  { // later: a lab that takes long has the line under its name, and nothing is seen of one that is there at once
    const p = await page(); await p.goto(start); await p.waitForFunction(() => window.S88Surface?.whole && !window.S88Loading.after.waits.length && !('coming' in document.documentElement.dataset));
    const c = await slow(p, 1.2e6);
    await p.evaluate(() => { window.__later.length = 0; window.S88Surface.page.enter('lab:weather'); });
    await p.waitForFunction(() => document.documentElement.dataset.coming === 'room'); assert.equal(await p.locator('.coming[role=progressbar]').count(), 1);
    await p.waitForFunction(() => !('coming' in document.documentElement.dataset));
    const l = await p.evaluate(() => window.__later.map(x => x[0])); rises(l, 'the small line'); assert.ok(new Set(l).size > 2, 'it goes on: ' + [...new Set(l)]);
    assert.ok(await p.frameLocator('.room iframe').locator('#room > *').count());
    await c.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await p.evaluate(() => { window.S88Surface.page.leave(); window.__later.length = 0; }); await p.waitForTimeout(400);
    await p.evaluate(() => window.S88Surface.page.enter('room:harmony')); await p.waitForFunction(() => document.querySelector('.room .nroom')?.children.length); await p.waitForTimeout(700);
    assert.deepEqual(await p.evaluate(() => window.__later), []);
    await p.close(); console.log('later: a line under the name when it takes long, and none when it does not');
  }
  { // no motion for who wants none
    const p = await page({ reducedMotion: 'reduce' }); await slow(p, 6e6); await p.goto(start, { waitUntil: 'commit' }); await p.waitForFunction(() => +document.querySelector('.string')?.getAttribute('aria-valuenow') > 5);
    assert.equal(await p.evaluate(() => document.getAnimations().filter(a => document.querySelector('.loading').contains(a.effect.target) && a.playState === 'running').length), 0);
    await p.close(); console.log('reduced motion: nothing moves but what has come');
  }
  console.log('loading: ok');
} finally { await browser.close(); }
