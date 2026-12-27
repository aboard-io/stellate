// Lessons about voices done by hand (ui/lesson-views-voices.js, ui/os/app/voices-room.js), on a desk and a phone: a voice sung on
// the pad in time with what is heard, a note held, a voice brought in, moved, tuned and written with the keyboard, another piece
// chosen, a step shown and given back, the voices added to the open song. SHOTS=dir keeps pictures.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const dir = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [name, width, height] of [['desk', 1280, 860], ['phone', 390, 844]]) {
  const errors = [], context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dir ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 }), top = await room(context, 'studio:voices-octaves', { errors }), page = top.page;
  const shot = async n => { if (dir) await page.screenshot({ path: `${dir}/voices-${name}-${n}.png` }); };
  let f = null; const lesson = async id => { for (let i = 0; i < 300; ++i) { f = page.frames().find(q => q !== page.mainFrame() && /room\.html/.test(q.url())); if (f && await f.evaluate(n => !!(window.S88LessonRoom && window.S88LessonRoom.open === n && document.querySelector('.vx-svg')), id).catch(() => false)) return; await page.waitForTimeout(100); } throw new Error('the lesson did not open: ' + id); };
  const go = async id => { await page.evaluate(n => window.S88Surface.page.enter('studio:' + n), id); await lesson(id); };
  const K = (fn, a) => f.evaluate(fn, a), step = () => K(() => window.S88LessonRoom.kernel.S88State.U.room.step), to = k => f.locator('.lr-dots button').nth(k).click(), on = n => f.waitForFunction(k => window.S88LessonRoom.kernel.S88State.U.room.step === k, n, { timeout: 30000 });
  const playing = () => f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.voicesRoom.at() > 0, null, { timeout: 30000 });
  const tidy = async () => { const small = await K(() => [...document.querySelectorAll('.lr button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 24 || r.width < 20); }).map(b => b.outerHTML.slice(0, 90))); assert.deepEqual(small, []); assert(await K(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'nothing past the edge'); };
  // sung: pressed where each note begins as it is heard, and let go where it ends
  await lesson('voices-octaves'); await playing(); await tidy(); await shot('sing');
  await K(() => { const R = window.S88LessonRoom.kernel.S88App.voicesRoom; let was = null; window.singer = setInterval(() => { const at = R.at(), b = document.querySelector('.ry-pad'); if (at == null || !b) return; const v = R.now().voices.find(x => x.name === 'LOW'), q = v.notes.find(x => at >= x.s && at < x.s + x.l - 0.4) || null; if (q === was) return; if (was) b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); was = q; if (q) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, 8); });
  await f.waitForFunction(() => document.querySelector('.lr-learned').textContent.length > 10 && document.querySelector('.lr-count svg'), null, { timeout: 30000 }); await K(() => clearInterval(window.singer)); await on(1); // (said, with its sign, while what was done is heard; then the next step comes by itself)
  // shown, and put back as it was
  await to(2); const before = await K(() => JSON.stringify(window.S88LessonRoom.kernel.S88App.voicesRoom.now().voices)); await f.locator('.lr-bar button', { hasText: 'Show me' }).click(); await f.waitForFunction(() => !!document.querySelector('.is-watching')); await f.waitForFunction(() => !document.querySelector('.is-watching'), null, { timeout: 30000 });
  assert.equal(await step(), 2, 'shown and put back, the step is still yours to do'); assert.equal(await K(() => JSON.stringify(window.S88LessonRoom.kernel.S88App.voicesRoom.now().voices)), before, 'the voices are as they were');
  // moved a note
  await f.locator('.vx button', { hasText: 'One note higher' }).click(); await on(3); await playing(); // (the music goes on into the next step)
  // tuned with the arrow keys, until it stops beating
  await tidy(); await shot('tune'); const bar = f.locator('.vx input[type=range], .vx [role=slider]').first(); await bar.focus(); for (let i = 0; i < 40 && await step() === 3; ++i) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(60); } await on(4);
  // written with the keyboard, and the focus stays
  await tidy(); await shot('write'); const n0 = await K(() => window.S88LessonRoom.kernel.S88App.roomScore().have), cell = f.locator('.vx-cell[tabindex="0"]').first(); await cell.focus(); const k0 = await K(() => document.activeElement.dataset.k); await page.keyboard.press('ArrowRight'); const k1 = await K(() => document.activeElement.dataset.k); assert.notEqual(k0, k1, 'the arrows walk the places');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); assert.equal(await K(() => document.activeElement.dataset.k), k1, 'the focus stays where it was'); assert(typeof n0 === 'number');
  // a note held, with a real press on the pad
  await go('voices-drone'); await playing(); const pad = f.locator('.ry-pad').first(); await pad.scrollIntoViewIfNeeded(); await pad.hover(); await page.mouse.down(); await f.waitForFunction(() => /8 of 8 seconds held/.test(document.body.innerText), null, { timeout: 30000 }); await shot('held'); await page.mouse.up(); await on(1); // (it counts once the hand lets go)
  // another piece
  await to(4); await f.locator('[data-piece="harmony/europe/iso"]').click(); await on(5); await tidy();
  // the second voice brought in at bar 3, with the F key
  await go('voices-round'); await to(1); await playing(); await tidy(); await f.waitForFunction(() => { const at = window.S88LessonRoom.kernel.S88App.voicesRoom.at(); return at > 31.6 && at < 33; }, null, { timeout: 40000, polling: 10 }); await page.keyboard.press('f'); await on(2); await playing(); await shot('round');
  // the last step: into the open song, a track for each voice
  const tracks = await page.evaluate(() => window.S88.song.tracks.length); await to(6); await tidy(); await shot('keep'); await f.locator('.vx button', { hasText: 'Add to my song' }).click(); await page.waitForFunction(n => window.S88.song.tracks.length >= n + 4 || window.S88.song.tracks.some(t => t.name === 'FOURTH'), tracks); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.finished === 1); await shot('done');
  assert.deepEqual(errors, []); await context.close();
}
await browser.close(); console.log('lessons about voices: sung, held, moved, tuned, written, chosen, kept, on a desk and a phone');
