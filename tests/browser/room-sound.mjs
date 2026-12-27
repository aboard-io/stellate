// Sound lessons done by hand (ui/lesson-views-sound.js, ui/os/app/sound-room.js), on a desk and a phone: tones pressed in and out by
// mouse and by keyboard, a wave of beats tapped as fast as it comes, a slider moved with the arrow keys, a comparison heard, Show me
// watched, a sound added to the open song with its effect. The loudness that is drawn is what left the machine. SHOTS=dir keeps pictures.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const dir = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
await Promise.all([['desk', 1280, 860], ['phone', 390, 844]].map(async ([name, width, height]) => {
  const errors = [], context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dir ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 }), top = await room(context, 'studio:sound-partials', { errors }), page = top.page;
  const shot = async n => { if (dir) await page.screenshot({ path: `${dir}/sound-${name}-${n}.png` }); };
  let f = null; const lesson = async id => { for (let i = 0; i < 300; ++i) { f = page.frames().find(q => q !== page.mainFrame() && /room\.html/.test(q.url())); if (f && await f.evaluate(n => !!(window.S88LessonRoom && window.S88LessonRoom.open === n && document.querySelector('.hr-box > *')), id).catch(() => false)) return; await page.waitForTimeout(100); } throw new Error('the lesson did not open: ' + id); };
  const K = (fn, a) => f.evaluate(fn, a), at = k => f.waitForFunction(n => window.S88LessonRoom.kernel.S88State.U.room.step === n, k, { timeout: 15000 }), to = async k => { await f.locator('.lr-dots button').nth(k).click(); await at(k); }, press = l => width < 500 ? l.tap() : l.click();
  await lesson('sound-partials'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.playing(), null, { timeout: 15000 }); await shot('1');
  // taken apart: by hand, and by the keyboard, where the focus stays
  for (const n of [8, 7, 6, 5]) await press(f.locator(`.hr-col[data-n="${n}"]`)); await f.locator('.hr-col[data-n="4"]').focus(); await page.keyboard.press('Enter'); await f.waitForFunction(() => document.querySelector('.hr-col[data-n="4"]').getAttribute('aria-pressed') === 'false');
  assert.equal(await K(() => document.activeElement.dataset.n), '4', 'the focus stays where it was'); for (const n of [3, 2]) await press(f.locator(`.hr-col[data-n="${n}"]`));
  await f.waitForFunction(() => document.querySelector('.lr-learned').textContent.length > 10 && document.querySelector('.lr-count svg'), null, { timeout: 30000 }); await at(1); await shot('2'); // (said, with its sign, while what was done is heard; then the next step comes by itself)
  // a slider, by its keys; then Show me, which puts it back
  await to(4); const slide = f.locator('.hr-set [role=slider]'); await slide.focus(); const was = await slide.getAttribute('aria-valuenow'); await page.keyboard.press('ArrowRight'); await f.waitForFunction(v => document.querySelector('.hr-set [role=slider]').getAttribute('aria-valuenow') !== v, was);
  const v = await K(() => window.S88LessonRoom.kernel.S88App.soundRoom.now().v.tilt); await press(f.locator('.lr-bar button', { hasText: 'Show me' })); await f.waitForFunction(() => !!document.querySelector('.is-watching')); await f.waitForFunction(() => !document.querySelector('.is-watching'), null, { timeout: 30000 }); assert.equal(await K(() => window.S88LessonRoom.kernel.S88App.soundRoom.now().v.tilt), v, 'shown, and put back');
  const small = await K(() => [...document.querySelectorAll('.lr button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 24 || r.width < 20); }).map(b => b.outerHTML.slice(0, 90))); assert.deepEqual(small, []);
  assert(await K(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'nothing past the edge');
  // beats: two a second, tapped twice a second on the pad; and the picture goes up and down as often
  await page.evaluate(() => window.S88Surface.page.enter('studio:sound-beating')); await lesson('sound-beating'); await page.waitForTimeout(3300); await shot('beats');
  const waves = await K(() => { const d = document.querySelector('.hr-curve').getAttribute('d').match(/L[\d.]+ [\d.]+/g).map(q => +q.split(' ')[1]); let up = false, n = 0; for (const y of d) { if (!up && y < 90) { up = true; ++n; } if (up && y > 190) up = false; } return n; }); assert(waves >= 5 && waves <= 7, 'two swells a second for three seconds, and no thump before them: ' + waves);
  await K(() => { window.taps = setInterval(() => { const b = document.querySelector('.ry-pad'); if (b) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); } }, 500); }); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.won, null, { timeout: 30000 }); await K(() => clearInterval(window.taps)); await at(1); // (who goes on tapping is let go on: the next step comes when the hand rests)
  // a comparison heard to its end, and a sound with its effect added to the open song
  await page.evaluate(() => window.S88Surface.page.enter('studio:sound-glide')); await lesson('sound-glide'); await to(4); await press(f.locator('[data-way="0"]')); await press(f.locator('[data-way="1"]')); await at(5); await to(7); await shot('keep'); const n = await page.evaluate(() => window.S88.song.tracks.length);
  await press(f.locator('.hr button', { hasText: 'Add to my song' })); await page.waitForFunction(k => window.S88.song.tracks.length === k + 1 && (window.S88.song.micro || []).some(m => m.name === 'ENDLESS GLIDE'), n); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.finished === 1); await shot('done');
  assert.deepEqual(errors, []); await context.close();
}));
await browser.close(); console.log('sound lessons: pressed, moved, tapped, compared, kept, on a desk and a phone');
