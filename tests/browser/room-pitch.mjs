// A pitch lesson done by hand (ui/lesson-views-pitch.js, ui/os/app/pitch-room.js), on a desk and a phone: the free note slid with the
// keys and by its place on the ring, bars played with the keyboard, a string touched, a tuning chosen, Show me watched and put
// back, a tune made and added to the open song. SHOTS=dir keeps pictures.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const dir = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [name, width, height] of [['desk', 1280, 860], ['phone', 390, 844]]) {
  const errors = [], context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, isMobile: width < 500 }), top = await room(context, 'studio:pitch-fifth', { errors }), page = top.page;
  const shot = async n => { if (dir) await page.screenshot({ path: `${dir}/pitch-${name}-${n}.png` }); };
  let f = null; const lesson = async id => { for (let i = 0; i < 200; ++i) { f = page.frames().find(q => q !== page.mainFrame() && /room\.html/.test(q.url())); if (f && await f.evaluate(n => !!(window.S88LessonRoom && window.S88LessonRoom.open === n && document.querySelector('.pt')), id).catch(() => false)) return; await page.waitForTimeout(100); } throw new Error('the lesson did not open: ' + id); };
  const K = (fn, a) => f.evaluate(fn, a), now = () => K(() => { const n = window.S88LessonRoom.kernel.S88App.pitchRoom.now(); return { move: n.move, id: n.id, line: n.line.length, rang: n.rang, held: n.held, taken: n.taken }; });
  const at = k => f.waitForFunction(k => window.S88LessonRoom.kernel.S88State.U.room.step === k, k, { timeout: 30000 }), to = async k => { await f.locator('.lr-dots button').nth(k).click(); await at(k); await page.waitForTimeout(250); };
  const enter = async id => { await page.evaluate(n => window.S88Surface.page.enter('studio:pitch-' + n), id); await lesson('pitch-' + id); };
  const tidy = async what => { const bad = await K(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('.lr button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.height < 24 || r.width < 20); }).map(b => b.outerHTML.slice(0, 90)) })); assert(bad.over <= 1, what + ': nothing past the edge'); assert.deepEqual(bad.small, [], what); };
  await lesson('pitch-fifth'); await f.waitForFunction(() => window.S88LessonRoom.kernel.S88App.playing(), null, { timeout: 30000 }); await shot('1'); await tidy('fifth');
  // Show me, watched, and everything put back
  const was = (await now()).move; await f.locator('.lr-bar button', { hasText: 'Show me' }).click(); await f.waitForFunction(() => !!document.querySelector('.is-watching')); await f.waitForFunction(() => !document.querySelector('.is-watching'), null, { timeout: 40000 });
  assert.equal((await now()).move, was, 'what was shown is put back'); assert.equal(await K(() => window.S88LessonRoom.kernel.S88State.U.room.step), 0, 'and the step is still yours');
  // the free note dragged on the ring to where the held one is
  const spots = await K(() => { const h = document.querySelector('.pt-hand').getBoundingClientRect(), g = document.querySelector('.pt-held').getBoundingClientRect(); return [h.x + h.width / 2, h.y + h.height / 2, g.x + g.width / 2, g.y + g.height / 2]; });
  const a = await top.at(spots[0], spots[1]), b = await top.at(spots[2], spots[3]); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await page.mouse.move(...b, { steps: 6 }); await page.mouse.up();
  assert(Math.abs((await now()).move) < 6, 'the ring moves the note: ' + (await now()).move);
  // and to the very place with the arrow keys
  const dial = f.locator('.pt [role=slider], .pt input[type=range]').first(); await dial.focus(); for (let i = 0; i < 30 && Math.abs((await now()).move) > 1; ++i) await page.keyboard.press((await now()).move > 0 ? 'ArrowLeft' : 'ArrowRight');
  await f.waitForFunction(() => document.querySelector('.lr-learned').textContent.length > 10 && document.querySelector('.lr-count svg'), null, { timeout: 30000 }); await at(1); await shot('2'); // (said, with its sign, while what was done is heard; then the next step comes by itself)
  // bars by the number keys
  await enter('seven'); await to(0); await K(() => /** @type {HTMLElement} */ (document.activeElement)?.blur()); await enter('sevens'); for (const k of '12345678') { await page.keyboard.press(k); await page.waitForTimeout(60); } await at(1); await shot('bars');
  // a string touched where it rings
  await enter('string'); await to(4); const string = f.locator('.pt [role=slider], .pt input[type=range]').first(); await string.focus(); for (let i = 0; i < 60 && !(await now()).rang.includes(2); ++i) await page.keyboard.press('ArrowRight'); assert((await now()).rang.includes(2), 'the middle of the string rings'); await shot('string');
  // another tuning, chosen
  await enter('gamelan'); await to(3); await tidy('gamelan'); await f.locator('.pt button', { hasText: 'Pelog' }).click(); assert.equal((await now()).id, 'tuning/java/pelog'); await at(4);
  // a tune of your own, and into the open song
  await enter('no-octave'); await to(7); await tidy('no-octave'); for (const k of [0, 4, 9, 13, 9, 4]) await f.locator('.pt-bar').nth(k).click(); assert.equal((await now()).line, 6); await shot('own'); await f.locator('.lr-bar button', { hasText: 'Next' }).click(); await at(8);
  await f.locator('.pt button', { hasText: 'Add to my song' }).click(); await page.waitForFunction(() => window.S88.song.tuning && Math.abs(window.S88.song.tuning.scale[0] - 78) < 0.1); await shot('done');
  for (const id of ['wolf', 'comma', 'third', 'twelve']) { await enter(id); await tidy(id); }
  assert.deepEqual(errors, []); await context.close();
}
await browser.close(); console.log('pitch lessons: slid, played, touched, chosen, made and kept, on a desk and a phone');
