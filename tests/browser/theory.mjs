// The theory room (ui/room-theory.js): the map, the shelf, hearing a thing with the song left alone, using it, and what the song is
// made of, on a desk and a phone. SHOTS=dir keeps pictures.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const dir = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [name, width, height] of [['desk', 1280, 860], ['phone', 390, 844]]) {
  const errors = [], context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dir ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 }), p = await room(context, 'room:theory', { errors });
  const shot = async n => { if (dir) await p.page.screenshot({ path: `${dir}/${name}-${n}.png` }); }, tab = t => p.click(`.r-theory .pl-seg [data-k$=":${t}"]`);
  const fits = () => p.evaluate(() => { const r = document.querySelector('.nroom'); return r.scrollWidth <= r.clientWidth + 1; });
  await p.waitForSelector('.th-map'); assert.equal(await p.locator('.th-sub').count(), 10, 'ten subjects'); assert(await fits(), 'the map wraps'); await shot('map');
  assert.match(await p.locator('.th-start').innerText(), /Start here/);
  if (width === 390) {
    await tab('rhythm');
    await p.click('.th-jump');
    await p.page.keyboard.type('tintal');
    assert.equal(await p.locator('.th-items button').count(), 1);
    await p.click('.th-items button');
    await p.waitForFunction(() => document.activeElement.matches('.th-head h3'));
    assert.equal(await p.locator('.th-head h3').evaluate(e => e.getBoundingClientRect().top < 390), true);
    await tab('map');
  }
  for (const kind of ['rhythm', 'scale', 'tuning', 'example']) { await tab(kind); await p.waitForSelector('.th-one'); assert(await fits(), kind + ' wraps'); await shot(kind); }
  await tab('rhythm'); await p.click('.th-items [data-k="rhythm/java/lancaran"]'); await shot('lancaran'); await p.click('.th-items [data-k="rhythm/spain/solea"]'); await shot('solea');
  const before = await p.evaluate(() => JSON.stringify(window.S88.song));
  await p.click('[data-k=hear]'); await p.waitForFunction(() => window.S88Audition.page.peak() > 0.01, null, { timeout: 30000 }); await p.waitForFunction(() => document.querySelector('.tr-hand').getAttribute('visibility') === 'visible'); await shot('hearing');
  assert.equal(await p.evaluate(() => JSON.stringify(window.S88.song)), before, 'heard with the song left alone'); await p.click('[data-k=hear]');
  await tab('example'); await p.click('.th-items [data-k="harmony/bali/kotekan-telu"]'); await p.click('[data-k=hear]'); await p.waitForFunction(() => window.S88Audition.page.peak() > 0.01 && document.querySelector('.th-now').style.display === 'block', null, { timeout: 30000 }); await shot('kotekan'); await p.click('[data-k=hear]'); await tab('rhythm');
  await p.click('.th-items [data-k="rhythm/north-india/tintal"]'); await p.click('[data-k=use]'); await p.waitForFunction(() => window.S88.song.meter && window.S88.song.meter.cycleName === 'Tintal');
  await tab('scale'); await p.click('.th-items [data-k="scale/arab/rast"]'); await shot('rast'); await p.click('[data-k=use]'); await p.waitForFunction(() => window.S88.song.tuning && window.S88.song.tuning.name === 'Rast');
  // one note of the scale sounds, and stops when the scales are left
  await p.locator('.th-octave .th-note').first().click();
  await p.waitForFunction(() => String(window.S88Audition.page.on).startsWith('theory:note'));
  await tab('why');
  await p.waitForFunction(() => !window.S88Audition.page.on, null, { timeout: 5000 });
 await p.waitForSelector('.th-why li'); assert((await p.locator('.th-why').innerText()).includes('Tintal')); await shot('why'); assert(await fits());
  // by keyboard: from the choice into the list and back
  await tab('rhythm'); await p.locator('.th-items [data-k="rhythm/turkey/aksak"]').focus(); await p.page.keyboard.press('Enter'); await p.waitForSelector('[data-id="rhythm/turkey/aksak"]');
  const small = await p.evaluate(() => [...document.querySelectorAll('.r-theory button, .r-theory input')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 24 || r.width < 24); }).map(b => b.dataset.k)); assert.deepEqual(small, [], 'nothing too small to press');
  // the drum editor goes by the cycle, and shows a clave to write against
  await p.out(); const drum = await p.evaluate(() => { const t = window.S88World.trackOf(window.S88.song); window.S88Surface.visit('t' + t + '.p0'); return t; }); assert(drum >= 0); await p.page.waitForSelector('.roll.ne'); assert((await p.page.locator('.nroom, .room').first().innerText()).includes('One round'), 'its length is counted in rounds');
  await p.page.locator('[data-k=guide]').scrollIntoViewIfNeeded(); await p.page.selectOption('[data-k=guide]', 'rhythm/caribbean/son-clave-3-2'); await p.page.waitForFunction(() => window.S88.song.theory.guide === 'rhythm/caribbean/son-clave-3-2'); await p.page.waitForTimeout(300); if (dir) await p.page.screenshot({ path: `${dir}/${name}-guide.png` });
  assert.deepEqual(errors, []); await context.close();
}
await browser.close(); console.log('theory: the map, the shelf and the song, on a desk and a phone');
