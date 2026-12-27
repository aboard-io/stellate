// A rhythm lesson done by hand (ui/lesson-views-rhythm.js, ui/os/app/rhythm-room.js), on a desk and a phone: the music heard, the
// pad tapped in time with what is heard, hits put in with the keyboard, another rhythm chosen, the lesson left and taken up
// again, the last step's rhythm added to the open song. SHOTS=dir keeps pictures.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const dir = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [name, width, height] of [['desk', 1280, 860], ['phone', 390, 844]]) {
  const errors = [], context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dir ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 }), top = await room(context, 'studio:rhythm-tintal', { errors }), page = top.page;
  const shot = async n => { if (dir) await page.screenshot({ path: `${dir}/lesson-${name}-${n}.png` }); };
  let f = null; const lesson = async id => { for (let i = 0; i < 200; ++i) { f = page.frames().find(q => q !== page.mainFrame() && /room\.html/.test(q.url())); if (f && await f.evaluate(n => !!(window.S88LessonRoom && window.S88LessonRoom.open === n && document.querySelector('.ry .tr-ring')), id).catch(() => false)) return; await page.waitForTimeout(100); } throw new Error('the lesson did not open: ' + id); };
  const K = fn => f.evaluate(fn), step = () => K(() => window.S88LessonRoom.kernel.S88State.U.room.step), to = k => f.locator('.lr-dots button').nth(k).click();
  await lesson('rhythm-tintal'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.rhythmRoom.at() > 0, null, { timeout: 30000 }); await shot('1');
  // tapped on the beat as it is heard, by the page's own clock: a real press each time
  await f.evaluate(() => { const w = window.S88LessonRoom.kernel, R = w.S88App.rhythmRoom; let was = -1; window.beats = setInterval(() => { const at = R.at(); if (at == null) return; const k = Math.floor((at + 0.25) / 4); if (k !== was) { was = k; const b = document.querySelector('.ry-pad'); if (b) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); } } }, 8); });
  await f.waitForFunction(() => document.querySelector('.lr-learned').textContent.length > 10 && document.querySelector('.lr-count svg'), null, { timeout: 30000 }); await K(() => clearInterval(window.beats)); // (said, with its sign, while what was done is heard; then the next step comes by itself)
  await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.step === 1, null, { timeout: 30000 }); await shot('2');
  // a hit put in by the keyboard
  await to(4); await f.waitForSelector('.tr-spot'); const spot = f.locator('.tr-spot').first(); await spot.focus(); await page.keyboard.press('Enter'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.roomScore().have === 1);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.roomScore().have === 2); await shot('5');
  assert.equal(await K(() => document.activeElement.dataset.k), 'spot2.1', 'the focus stays where it was');
  // another rhythm, its picture and its words
  await to(5); await f.locator('[data-rhythm="rhythm/north-india/jhaptal"]').click(); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.step === 6); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.rhythmRoom.at() > 0, null, { timeout: 15000 }); await shot('7');
  await f.locator('.lr-bar button', { hasText: 'Show me' }).click(); await f.waitForFunction(() => !!document.querySelector('.is-watching')); await f.waitForFunction(() => !document.querySelector('.is-watching'), null, { timeout: 30000 }); assert.equal(await step(), 6, 'shown and put back, the step is still yours to do');
  // small things: nothing under 24, nothing past the edge
  const small = await K(() => [...document.querySelectorAll('.lr button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 24 || r.width < 20); }).map(b => b.outerHTML.slice(0, 90))); assert.deepEqual(small, []);
  assert(await K(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'nothing past the edge');
  // the last step: into the open song, the way to the next lesson, and the map
  await to(8); await shot('9'); await f.locator('.ry button', { hasText: 'Add to my song' }).click(); await page.waitForFunction(() => window.S88.song.meter && window.S88.song.meter.cycleName === 'Tintal'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.finished === 1); await shot('done');
  await f.locator('.lr-bar button', { hasText: 'Next:' }).click(); await lesson('rhythm-aksak'); await shot('next');
  if (dir && name === 'desk') for (const [id, k] of [['three-two', 3], ['late', 1], ['colotomy', 0], ['clave', 2], ['pulse', 4]]) { await page.evaluate(n => window.S88Surface.page.enter('studio:rhythm-' + n), id); await lesson('rhythm-' + id); await to(k); await page.waitForTimeout(700); await shot(id); }
  if (dir && name === 'phone') for (const [id, k] of [['three-two', 3], ['late', 1], ['pulse', 4]]) { await page.evaluate(n => window.S88Surface.page.enter('studio:rhythm-' + n), id); await lesson('rhythm-' + id); await to(k); await page.waitForTimeout(700); await shot(id); }
  assert.deepEqual(errors, []); await context.close();
}
await browser.close(); console.log('rhythm lessons: tapped, written, chosen, kept, on a desk and a phone');
