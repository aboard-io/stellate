// node tests/browser/phone-sideways.mjs
// On a phone, upright and on its side, what is in an editor or a room goes down the page and never to the side. Only what is drawn
// along time does, a line of a script, and an instrument that is shown whole, which has a zoom of its own. An editor of a track goes
// down in a window at a desk too.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const ALONG_TIME = '.roll, .surface, .v-time, .ws-frames, .s5-lanes, .crs-roll', OWN_WAY = '.ed, .rk-view';
const PLACES = ['t0.sound', 't0.effects', 't0.strip', 't1.sound', 't1.effects', 't1.strip', 't6.sound', 'moves',
  ...['reference', 'model', 'remix', 'video', 'export', 'score', 'neuron', 'face', 'recording', 'harmony', 'compose', 'theory', 'tuning', 'io', 'script'].map(q => 'room:' + q),
  'studio:chords-one', 'studio:rhythm-swing', 'lab:drone', 'lab:film', 'lab:stellate-85', 'lab:fourth-hand'];
const browser = await chromium.launch(), errors = [], bad = [];
for (const [width, height] of [[844, 390], [390, 844], [1280, 800]]) {
  const phone = width < 1000, page = await (await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone })).newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(home('#map'));
  await page.waitForFunction(() => window.S88Surface?.whole && S88.song?.name === 'RIVER', null, { timeout: 90000 });
  const wide = async id => {
    for (const frame of page.frames()) bad.push(...await frame.evaluate(([of, own, id]) => [...document.querySelectorAll('body *')].filter(e => {
      if (e.clientWidth < 40 || e.matches(of) || e.closest(own) || !e.checkVisibility({ visibilityProperty: true })) return false;
      return /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 2;
    }).map(e => `${innerWidth} px, ${id}: ${e.className} is ${e.scrollWidth} px in ${e.clientWidth}`), [ALONG_TIME, OWN_WAY, id]).catch(() => []));
  };
  for (const id of PLACES.filter(q => phone || /^t\d/.test(q))) {
    await page.evaluate(id => S88Surface.app.run('place.open', { id }), id);
    await page.waitForFunction(id => S88Surface.app.state.front === id, id);
    await page.waitForTimeout(/^t\d|^moves/.test(id) ? 400 : 900);
    await wide(id);
    // (a card with all of its settings out is wider than the window, and has them one under another)
    const more = page.locator('.grid-lay:visible .g-more[aria-expanded=false]').first();
    if (id === 't1.sound' && await more.count()) { await more.click(); await page.waitForTimeout(400); await wide(id + ', with More'); }
    await page.evaluate(() => S88Surface.app.run('place.close', {}));
  }
  await page.close();
}
await browser.close();
assert.deepEqual(errors, []);
assert.deepEqual(bad, []);
console.log('Nothing goes to the side on a phone but time');
