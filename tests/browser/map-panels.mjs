// Open a real channel, pull back to the same arrangement, then edit song lanes.
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
const browser = await chromium.launch();
/** @type {string[]} */
const errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1220, height: 810 } });
  p.setDefaultTimeout(8000);
  p.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
  await p.addInitScript('window.studyPage = window');
  await p.goto(site + '#map');
  await p.waitForFunction(() => window.studyPage.S88Surface?.whole);
  await p.evaluate(() => { window.studyPage.plane = () => {
    const frame = [...window.studyPage.S88Surface.app.stage.frames.values()].find(f => f.view === 'map');
    if (!frame) throw new Error('Map frame missing');
    return frame.body.map;
  }; });
  await p.locator('[data-k="map.bus"]').click();
  await p.waitForFunction(() => window.studyPage.S88.song.buses.length === 1 && window.studyPage.plane().scene.of('bus0') && !window.studyPage.plane().moving);
  const view = () => p.evaluate(() => window.studyPage.plane().view.z);
  const before = await view();
  const [x,y] = await p.evaluate(() => {
    const q = window.studyPage.plane().scene.of('t0.strip');
    return [q.x + .15*q.w, q.y + q.h/2 + (document.querySelector('.za-map')?.getBoundingClientRect().top ?? 0)];
  });
  await p.mouse.click(x,y);
  const panel = p.locator('.za-f[data-in=lock]');
  await panel.waitFor();
  await p.waitForFunction(() => window.studyPage.S88Surface.app.state.front === 't0.strip' && !window.studyPage.plane().moving);
  assert((await panel.boundingBox()).width >= 1200);
  assert(await view() > before);
  await p.mouse.move(600,380);
  await p.keyboard.down('Meta');
  for (let i = 0; i < 4; i++) {
    await p.mouse.wheel(0,100);
    await p.waitForTimeout(60);
    if (i === 1) {
      const opacity = await panel.evaluate((/** @type {Element} */ el) => Number(getComputedStyle(el).opacity));
      assert(opacity > 0 && opacity < 1, 'the Map comes through before release');
    }
  }
  await p.keyboard.up('Meta');
  await panel.waitFor({ state: 'detached' });
  await p.waitForFunction((/** @type {number} */ z) => !window.studyPage.plane().moving && Math.abs(window.studyPage.plane().view.z - z) < .01,before);
  await p.locator('[data-k="map.mix"]').click();
  await panel.waitFor();
  await p.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  await p.evaluate(() => window.studyPage.S88Surface.app.run('place.open', {id:'t0.effects'}).ok);
  await panel.locator('.lg-board').first().waitFor();
  await p.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  await p.evaluate(() => window.studyPage.S88Surface.app.run('place.open', {id:'tempo'}).ok);
  await panel.locator('.map-lanes .curve.active').waitFor();
  await p.waitForFunction(() => location.hash === '#map/in/tempo');
  await p.reload();
  await panel.locator('.trn').first().waitFor();
  await panel.locator('.curve.active').click({position: {x: 200, y: 10}});
  await p.waitForFunction(() => window.studyPage.S88.song.tempo?.length);
  await p.evaluate(() => { window.studyPage.plane = () => {
    const frame = [...window.studyPage.S88Surface.app.stage.frames.values()].find(f => f.view === 'map');
    if (!frame) throw new Error('Map frame missing');
    return frame.body.map;
  }; });
  await p.keyboard.press('Escape');
  await panel.waitFor({ state: 'detached' });
  await p.waitForFunction((/** @type {number} */ z) => !window.studyPage.plane().moving && Math.abs(window.studyPage.plane().view.z - z) < .01,before);
  await p.waitForTimeout(550);
  assert.equal(await view(), before, 'no delayed flight to a closed panel');
  await p.setViewportSize({width: 390, height: 844});
  await p.locator('[data-k="map.mix"]').click();
  await panel.waitFor();
  assert((await panel.boundingBox()).y >= 50, 'transport remains visible');
  assert.deepEqual(errors, []);
  console.log('Map bus, channel fade, mixer and timeline panels');
} finally { await browser.close(); }
