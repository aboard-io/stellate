// A lesson in form and one in sound colour done by hand (ui/lesson-views-colour.js, ui/os/app/colour-room.js), on a desk and a phone:
// the refrain tapped as it is heard, blocks named with the keyboard and put in order, an instrument chosen, a slider moved, a step
// shown and put back, the piece added to the open song. SHOTS=dir keeps pictures.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const dir = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [name, width, height] of [['desk', 1280, 860], ['phone', 390, 844]].filter(x => !process.env.ONLY || x[0] === process.env.ONLY)) { // (ONLY=phone does one)
  const errors = [], context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dir ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 }), top = await room(context, 'studio:form-rondo', { errors }), page = top.page;
  const shot = async n => { if (dir) await page.screenshot({ path: `${dir}/colour-${name}-${n}.png` }); };
  let f = null; const lesson = async id => { for (let i = 0; i < 300; ++i) { f = page.frames().find(q => q !== page.mainFrame() && /room\.html/.test(q.url())); if (f && await f.evaluate(n => !!(window.S88LessonRoom && window.S88LessonRoom.open === n && document.querySelector('.co .co-lane')), id).catch(() => false)) return; await page.waitForTimeout(100); } throw new Error('the lesson did not open: ' + id); };
  const K = fn => f.evaluate(fn), step = k => f.waitForFunction(n => window.S88LessonRoom.kernel.S88State.U.room.step === n, k, { timeout: 60000 }), to = k => f.locator('.lr-dots button').nth(k).click(), heard = () => f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.colourRoom.at() > 0, null, { timeout: 30000 });
  const now = () => K(() => { const n = window.S88LessonRoom.kernel.S88App.colourRoom.now(); return { blocks: n.blocks.map(b => b.name), letters: n.letters, sound: n.parts.map(p => p.sound), fine: n.parts.map(p => p.fine), won: !!window.S88LessonRoom.kernel.S88State.U.room.won }; });
  const small = async where => { assert.deepEqual(await K(() => [...document.querySelectorAll('.lr button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 24 || r.width < 20); }).map(b => b.outerHTML.slice(0, 90))), [], where); assert(await K(() => document.documentElement.scrollWidth <= window.innerWidth + 1), where + ': nothing past the edge'); };
  await lesson('form-rondo'); await heard(); await shot('1'); await small('step 1');
  // tapped when the refrain is heard, a third of a second late, as a listener is
  await K(() => { const R = window.S88LessonRoom.kernel.S88App.colourRoom; let was = false; window.beats = setInterval(() => { const at = R.at(); if (at == null) return; const on = R.targets('Refrain').at.some(q => at >= q + 3 && at < q + 8); if (on && !was) { const b = document.querySelector('.co-pad'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); b.click(); } was = on; }, 8); });
  await f.waitForFunction(() => document.querySelector('.lr-learned').textContent.length > 10 && document.querySelector('.lr-count svg'), null, { timeout: 30000 }); await K(() => clearInterval(window.beats)); await step(1); // (said, with its sign, while what was done is heard; then the next step comes by itself)
  // named with the keyboard; the focus stays where it was
  for (const [k, n] of [[1, 2], [2, 1], [3, 3], [4, 1]]) { await f.locator('button.co-block').nth(k).focus(); for (let i = 0; i < n; ++i) await page.keyboard.press('Enter'); await f.waitForFunction(k => document.activeElement.dataset.k === 'b' + k, k); }
  await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.won); assert.deepEqual((await now()).letters, ['A', 'B', 'A', 'C', 'A']); await shot('2'); await f.locator('.lr-bar button.is-won').click(); await step(2);
  // shown and put back, then done by hand
  await f.locator('.lr-bar button', { hasText: 'Show me' }).click(); await f.waitForFunction(() => !!document.querySelector('.is-watching')); await f.waitForFunction(() => !document.querySelector('.is-watching'), null, { timeout: 30000 }); assert.deepEqual((await now()).blocks, ['Refrain'], 'put back');
  for (const n of ['Episode 1', 'Refrain', 'Episode 2', 'Refrain']) await f.locator(`[data-block="${n}"]`).click(); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.won); await heard(); await small('step 3'); await shot('3');
  // a part's place on the score, by the keyboard: along the lane with an arrow
  await to(3); await f.waitForSelector('.co-cell'); await f.locator('.co-cell').first().focus(); await page.keyboard.press('Space'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Space'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.won);
  // the last step: into the open song
  await to(7); await f.locator('.co button', { hasText: 'Add to my song' }).click(); await page.waitForFunction(() => window.S88.song.tracks.some(t => t.name === 'STRINGS')); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.finished === 1); await shot('done');
  // a lesson in colour: the brightest chosen, and told by ear
  await page.evaluate(() => window.S88Surface.page.enter('studio:colour-voice')); await lesson('colour-voice'); await to(1); await f.locator('[data-sound="Oboe, model"]').click(); assert(!(await now()).won); await f.locator('[data-sound="Trumpet, model"]').click(); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.won); await shot('sound'); await small('sounds');
  await to(3); for (let i = 0; i < 3; ++i) { const s = await K(() => window.S88LessonRoom.kernel.S88App.colourRoom.now().secret); await f.locator(`[data-sound="${s}"]`).click(); await page.waitForTimeout(150); } await step(4);
  // two tones tuned apart, with the slider's keys
  await page.evaluate(() => window.S88Surface.page.enter('studio:colour-ombak')); await lesson('colour-ombak'); await to(1); await f.locator('.co-set [role=slider], .co-set input[type=range]').first().focus(); for (let i = 0; i < 9; ++i) await page.keyboard.press('ArrowRight'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.won); assert((await now()).fine[1] >= 7); await shot('ombak'); await small('slider');
  assert.deepEqual(errors, []); await context.close(); console.log(name + ': tapped, named, ordered, layered, chosen, tuned and kept');
}
await browser.close();
