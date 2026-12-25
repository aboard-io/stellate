// A lesson on words done by hand (ui/lesson-views-words.js, ui/os/app/words-room.js), on a desk and a phone: the line heard, the pad
// tapped in time with what is heard, a syllable dragged and one moved with the keyboard, a choice made, the last step's line
// added to the open song. SHOTS=dir keeps a picture of every step of every lesson; ONLY=words-tone of one.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';
const KIND = process.env.KIND || 'words', dir = process.env.SHOTS, only = process.env.ONLY || '', browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const names = readdirSync(`${root}ui/spl/studios/theory-${KIND}`).map(f => f.replace('.spl', '')).filter(n => n.includes(only));
for (const [name, width, height] of [['desk', 1280, 860], ['phone', 390, 844]]) {
  const errors = [], context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dir ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 }), top = await room(context, 'studio:' + (only ? names[0] : 'words-stress'), { errors }), page = top.page;
  let f = null; const lesson = async id => { for (let i = 0; i < 300; ++i) { f = page.frames().find(q => q !== page.mainFrame() && /room\.html/.test(q.url())); if (f && await f.evaluate(n => !!(window.S88LessonRoom && window.S88LessonRoom.open === n && document.querySelector('.lr-goal')), id).catch(() => false)) return; await page.waitForTimeout(100); } throw new Error('the lesson did not open: ' + id + ' ' + await f?.evaluate(() => document.body.innerText.slice(0, 300))); };
  const tidy = async where => { const small = await f.evaluate(() => [...document.querySelectorAll('.wl button, .wl input')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 40 || r.width < 18) && !b.closest('.is-drone'); }).map(b => b.outerHTML.slice(0, 120))); assert.deepEqual(small, [], where); assert(await f.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), where + ': nothing past the edge'); };
  if (dir) for (const id of names) { await page.evaluate(n => window.S88Surface.page.enter('studio:' + n), id); await lesson(id); const n = await f.evaluate(() => window.S88LessonRoom.kernel.S88App.room().lesson.length); for (let k = 0; k < n; ++k) { await f.locator('.lr-dots button').nth(k).click(); await page.waitForTimeout(900); await page.screenshot({ path: `${dir}/${id}-${k + 1}-${name}.png` }); await tidy(id + ' step ' + (k + 1) + ' ' + name); } }
  if (KIND === 'words' && !only) {
    if (dir) { await page.evaluate(() => window.S88Surface.page.enter('studio:words-stress')); } await lesson('words-stress'); const K = fn => f.evaluate(fn), to = k => f.locator('.lr-dots button').nth(k).click(), step = () => K(() => window.S88LessonRoom.kernel.S88State.U.room.step); if (dir) await to(0);
    await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.lineRooms.words.at() > 0, null, { timeout: 30000 });
    // tapped with the strong syllables as they are heard, by the page's own clock
    await K(() => { const R = window.S88LessonRoom.kernel.S88App.lineRooms.words; let was = null; window.beats = setInterval(() => { const at = R.at(); if (at == null) return; for (const q of R.targets('strong').at) if (was != null && was <= at && q > was && q <= at) { const b = document.querySelector('.ry-pad'); if (b) { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); } } was = at; }, 8); });
    await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.step === 1, null, { timeout: 40000 }); await K(() => clearInterval(window.beats));
    // the line dragged back by two steps
    const b = await f.locator('.wl-b[data-k="3"]').first().boundingBox(), lane = await f.locator('.wl-lane').first().boundingBox(), w = lane.width / (name === 'desk' ? 32 : 16); await page.mouse.move(b.x + b.width / 2, b.y + 20); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 - w * 1, b.y + 20, { steps: 4 }); await page.mouse.move(b.x + b.width / 2 - w * 2, b.y + 20, { steps: 4 }); await page.mouse.up();
    await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.step === 2, null, { timeout: 9000 });
    // a syllable raised with the arrow keys, and the focus stays on it
    await to(3); await page.waitForTimeout(300); await f.locator('.wl-b[data-k="3"]').first().focus(); await page.keyboard.press('ArrowUp'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.roomScore() && window.S88LessonRoom.kernel.S88App.roomScore().ok || window.S88LessonRoom.kernel.S88State.U.room.won); assert.equal(await K(() => document.activeElement.dataset.k), '3');
    await to(6); await f.locator('.wl-b[data-k="1"]').first().click(); await f.locator('.wl-word').fill('wa-'); await page.keyboard.press('Enter'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.lineRooms.words.now().voices[0].cells[1].w === 'wa-');
    await to(7); await f.locator('.wl button', { hasText: 'Add to my song' }).click(); await page.waitForFunction(() => window.S88.song.tracks.some(t => t.patterns.some(p => p.notes.some(n => n.w === 'wa-'))), null, { timeout: 8000 }).catch(async () => { throw new Error('not in the song: ' + await page.evaluate(() => JSON.stringify(window.S88.song.tracks.map(t => [t.name, t.patterns.map(p => p.notes.slice(0, 3).map(n => n.w))])))); }); void step;
  }
  assert.deepEqual(errors, []); await context.close();
}
await browser.close(); console.log(KIND + ' lessons: heard, tapped, moved, chosen, kept, on a desk and a phone');
