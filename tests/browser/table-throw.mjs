// THROWING by hand (ui/table/throw.js): a tap on the tray throws at what is chosen, a drag carries it there and lets go of it, what
// lies about is taken up again and put back, and every one of these is one Undo. With a mouse, and with a finger on a phone.
//   WIDTH=390 SHOTS=folder node tests/browser/run.mjs table-throw
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const one = async (/** @type {number} */ width) => {
  const phone = width === 390, p = await room(browser, 'room', { errors, viewport: { width, height: phone ? 844 : 700 }, deviceScaleFactor: 1, hasTouch: phone });
  const lying = () => p.evaluate(() => JSON.parse(JSON.stringify(S88App.tabletop().thrown || [])));
  const until = (word, fn, arg) => p.waitForFunction(fn, arg, { timeout: 15000, polling: 100 }).catch(async () => { await p.page.screenshot({ path: join(shots, `table-throw-fail-${width}.png`) }); throw new Error(width + ': ' + word + ' ' + JSON.stringify(await lying())); });
  const cdp = phone ? await p.page.context().newCDPSession(p.page) : null, { mouse } = p;
  /** a finger, or the mouse, along these places */
  const drag = async (...at) => {
    const touch = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
    if (cdp) await touch('touchStart', at[0]); else { await mouse.move(...at[0]); await mouse.down(); }
    for (let i = 1; i < at.length; ++i) for (let k = 1; k <= 6; ++k) { const f = k / 6, q = [0, 1].map(j => at[i - 1][j] + (at[i][j] - at[i - 1][j]) * f); if (cdp) await touch('touchMove', q); else await mouse.move(...q); await p.waitForTimeout(16); }
    await p.waitForTimeout(150); if (cdp) await touch('touchEnd'); else await mouse.up(); // (held still, it is let go of and not flung)
  };
  const middle = async key => { const b = await p.locator(`.tb-tray [data-k="${key}"]`).boundingBox(); assert(b && b.width >= 44 && b.height >= 44, key + ' is as big as a finger: ' + JSON.stringify(b)); return [b.x + b.width / 2, b.y + b.height / 2]; };
  /** a place in the room, in the window */
  const at = (...q) => p.place(q => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), a = S88Table.page.room.at(q); return [r.left + a[0], r.top + a[1]]; }, q);
  await p.evaluate(() => { S88C.exec('room.use', { t: 0, preset: 'piano-prepared' }); const t = S88App.tabletop().things.find(q => q.kind === 'piano'); S88C.exec('room.move', { slot: t.slot, x: 0, y: 0 }); S88C.exec('room.menu', { section: 'throw', open: true }); });
  await p.waitForTimeout(phone ? 5000 : 4000);
  // ---- a tap
  await p.locator('.tb-tray [data-k="throwbrick"]').click(); await until('a tap throws the brick', () => S88App.tabletop().thrown?.length === 1);
  let l = await lying(); assert.equal(l[0][0], 'brick'); assert(l[0][1] >= 0, 'it lies on the piano: ' + JSON.stringify(l));
  await until('it has come to rest', () => !S88TableThrow.flying()); await p.page.screenshot({ path: join(shots, `table-throw-brick-${width}.png`) });
  // ---- a drag
  const over = await at(0, 85, 60); await drag(await middle('throwball'), over); await until('a drag lets go of the ball', () => S88App.tabletop().thrown?.length === 2);
  await until('and that too', () => !S88TableThrow.flying()); await p.page.screenshot({ path: join(shots, `table-throw-ball-${width}.png`) });
  await p.evaluate(() => S88Doc.undo()); assert.equal((await lying()).length, 1, 'one Undo');
  // ---- Escape puts it back, and there is nothing to undo
  { const a = await middle('throwball'), n = await p.evaluate(() => JSON.stringify(S88App.tabletop().thrown)); await p.page.mouse.move(...a); await p.page.mouse.down(); await p.page.mouse.move(...over, { steps: 6 }); await p.page.keyboard.press('Escape'); await p.page.mouse.move(over[0] + 9, over[1]); await p.page.mouse.up(); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => JSON.stringify(S88App.tabletop().thrown)), n, 'Escape throws nothing'); }
  // ---- taken up again, and back into the tray
  const lies = await p.place(() => { const s = S88App.tabletop(), q = S88Tabletop.lying(s, s.thrown[0]), r = document.querySelector('.tb canvas').getBoundingClientRect(), a = S88Table.page.room.at([q.x, q.y, q.z]); return [r.left + a[0], r.top + a[1]]; });
  const bin = await middle('gather'); await drag(lies, [(lies[0] + bin[0]) / 2, (lies[1] + bin[1]) / 2 - 60], bin); await until('it is back in the tray', () => !S88App.tabletop().thrown?.length);
  await p.evaluate(() => S88Doc.undo()); assert.equal((await lying()).length, 1, 'and one Undo'); await p.locator('.tb-tray [data-k="gather"]').click(); await until('all of it gathered', () => !S88App.tabletop().thrown?.length);
  await p.page.close();
};
try { for (const width of process.env.WIDTH ? [+process.env.WIDTH] : [1000, 390]) await one(width); assert.deepEqual(errors, []); console.log('ok'); } finally { await browser.close(); }
