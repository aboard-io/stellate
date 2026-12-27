// A chord lesson done by hand (ui/lesson-views-chords.js, ui/os/app/chords-room.js), on a desk and a phone: the music heard, the
// chord found by ear, home tapped as it is heard, chords put in with the keyboard, a note lowered, the lesson left and taken up
// again, the last step's chords added to the open song. SHOTS=dir keeps a picture of every step of every lesson; ONLY=desk or phone,
// PICTURES=1 leaves the pressing out.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const dir = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ALL = ['home', 'three', 'minor', 'leading', 'sevenths', 'twelve', 'two-five', 'borrowed', 'one', 'sliding', 'bossa', 'spectrum'], some = process.env.LESSONS ? process.env.LESSONS.split(',') : ALL;
for (const [name, width, height] of [['desk', 1280, 860], ['phone', 390, 844]].filter(x => !process.env.ONLY || process.env.ONLY === x[0])) {
  const errors = [], context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dir ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 }), top = await room(context, 'studio:chords-home', { errors }), page = top.page;
  const shot = async n => { if (dir) await page.screenshot({ path: `${dir}/chords-${name}-${n}.png` }); };
  let f = null; const lesson = async id => { for (let i = 0; i < 200; ++i) { f = page.frames().find(q => q !== page.mainFrame() && /room\.html/.test(q.url())); if (f && await f.evaluate(n => !!(window.S88LessonRoom && window.S88LessonRoom.open === n && document.querySelector('.cy .cy-place, .cy-partials')), id).catch(() => false)) return; await page.waitForTimeout(100); } throw new Error('the lesson did not open: ' + id); };
  const K = (fn, a) => f.evaluate(fn, a), step = () => K(() => window.S88LessonRoom.kernel.S88State.U.room.step), to = k => K(n => { window.S88LessonRoom.kernel.S88C.exec('room.step', { k: n }); }, k), won = () => f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.won, null, { timeout: 5000 }), next = () => f.locator('.lr-bar button', { hasText: /^Next$/ }).click();
  /** what a finger has to reach: big enough, and nothing past the edge */
  const fits = async where => { const bad = await K(() => [...document.querySelectorAll('.cy button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < (b.matches('.p-btn') ? 32 : 44) || r.width < (b.matches('.cy-hit') ? 34 : 44)); }).map(b => b.outerHTML.slice(0, 90))); assert.deepEqual(bad, [], where + ' has small buttons'); assert(await K(() => document.documentElement.scrollWidth <= window.innerWidth + 1), where + ': nothing past the edge'); const over = await K(() => [...document.querySelectorAll('.cy .cy-place b, .cy .cy-place span, .cy .cy-b')].filter(b => b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).display !== 'inline' || b.getBoundingClientRect().right > (b.closest('.cy-place') || document.body).getBoundingClientRect().right + 1).map(b => b.textContent)); assert.deepEqual(over, [], where + ' has words that do not fit'); };
  await lesson('chords-home'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.chordsRoom.at() > 0, null, { timeout: 30000 }); assert(await K(() => /^\?/.test(document.querySelector('.cy-place b').textContent)), 'the names are hidden');
  if (!process.env.PICTURES) {
  // found by ear: the wrong one says so, the right one is named
  await f.locator('.cy-place').nth(0).click(); await f.waitForFunction(() => /Not there/.test(document.querySelector('.cy-said').textContent)); await f.locator('.cy-place').nth(2).click(); await won(); await f.waitForFunction(() => document.querySelectorAll('.cy-place b')[2].textContent === 'V'); await next();
  // tapped as home is heard, by the page's own clock: a real press each time
  await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.step === 1); await K(() => { const R = window.S88LessonRoom.kernel.S88App.chordsRoom; let was = -1; window.taps = setInterval(() => { const p = R.place(); if (p !== was) { was = p; const b = document.querySelector('.cy-pad'); if (b && (p === 0 || p === 2)) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); } } }, 8); });
  await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.won, null, { timeout: 40000 }); await K(() => clearInterval(window.taps)); // (who goes on tapping is let go on: the next step comes when the hand rests)
  await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.step === 2, null, { timeout: 40000 });
  // a chord put in by its key, and the focus kept where it was
  await to(3); await f.waitForSelector('.cy-grid .cy-b'); await page.waitForTimeout(300); const b = f.locator('.cy-grid .cy-b').nth(1); await b.focus(); await page.keyboard.press('Enter'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.chordsRoom.now().places[3].word === 'V'); await page.waitForTimeout(100); assert.equal(await K(() => document.activeElement.dataset.k), 'cV', 'the focus stays where it was'); await page.keyboard.press('1'); await won();
  await f.locator('.lr-bar button', { hasText: 'Show me' }).click(); await f.waitForFunction(() => !!document.querySelector('.is-watching')); await f.waitForFunction(() => !document.querySelector('.is-watching'), null, { timeout: 30000 }); assert.equal(await step(), 3, 'shown and put back');
  // the last step: into the open song
  await to(7); await f.locator('.cy button', { hasText: 'Add to my song' }).click(); await page.waitForFunction(() => window.S88.song.tracks.some(t => t.name === 'CHORDS' && t.patterns[t.cur || 0].notes.length)); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.finished === 1); await shot('done');
  // a note of a chord lowered by a finger, and how the chord is named after it
  await page.evaluate(() => window.S88Surface.page.enter('studio:chords-minor')); await lesson('chords-minor'); const k = await K(() => window.S88LessonRoom.kernel.S88App.room().lesson.findIndex(s => s.check.changes.tones)); await to(k); await f.waitForSelector('.cy-voices'); await f.locator('[data-k="d1"]').click(); await won(); assert.equal(await K(() => document.querySelector('.cy-place span').textContent), 'Cm');
  }
  // every step of every lesson, as it stands when it opens
  for (const id of dir ? some : []) { await page.evaluate(n => window.S88Surface.page.enter('studio:chords-' + n), id); await lesson('chords-' + id); const n = await K(() => window.S88LessonRoom.kernel.S88App.room().lesson.length); for (let i = 0; i < n; ++i) { await to(i); await page.waitForTimeout(350); await shot(id + '-' + (i + 1)); await fits(id + ' step ' + (i + 1)); } }
  assert.deepEqual(errors, []); await context.close();
}
await browser.close(); console.log('chord lessons: found, tapped, put in, lowered, kept, on a desk and a phone');
