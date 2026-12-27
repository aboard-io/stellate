// THE PIANO'S ROLL by hand (ui/table/piano-hand.js): held it stops, pushed back it goes back, let go it is caught up again,
// pulled across it tears; and what is left of the piano is mended with one press. At both sizes.
//   WIDTH=390 SHOTS=folder node tests/browser/run.mjs table-roll
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const one = async width => {
  const phone = width === 390, p = await room(browser, 'lab:table', { errors, viewport: { width, height: phone ? 844 : 640 }, deviceScaleFactor: 1, hasTouch: phone });
  const state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88App.tabletop()))), piano = async () => (await state()).things[0];
  await p.evaluate(() => { S88C.exec('tabletop.use', { t: 0, preset: 'piano-prepared' }); const t = S88App.tabletop().things.find(q => q.kind === 'piano'); S88C.exec('tabletop.move', { slot: t.slot, x: 0, y: 0 }); S88C.exec('tabletop.roll', { slot: t.slot, notes: Array.from({ length: 400 }, (_, i) => [i, 48 + i * 7 % 24, 2, 90]).flat(), length: 400 }); S88Table.page.choose('g' + t.slot); }); await p.waitForTimeout(1200);
  assert((await piano()).roll.notes.length === 1600, 'there is a roll in it');
  /** a place on the paper, in the window: across it, in cm from its middle. The piano stands at 0, 0, its keys towards one */
  const paper = (across, down = 0) => p.place(([across, down]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), q = S88Table.page.room.at([across, 101.4 - down * 0.84, 97.6 + down * 0.54]); return [r.left + q[0], r.top + q[1]]; }, [across, down]);
  const until = (word, fn, arg) => p.waitForFunction(fn, arg, { timeout: 12000, polling: 100 }).catch(async () => { throw new Error(width + ': ' + word + ' ' + JSON.stringify(await p.evaluate(() => [S88App.tabletop().things[0], S88.status.tabletop]).then(([t, n]) => [t.set, t.roll.tears, t.worn, n.pos, n.things[0]]))); });
  let still = await paper(0); for (let i = 0; i < 30; ++i) { await p.waitForTimeout(400); const now = await paper(0), d = Math.hypot(now[0] - still[0], now[1] - still[1]); still = now; if (d < 0.5) break; } // (one has walked up to it)
  const [mx, my] = still, [bx, by] = await paper(0, 6), { mouse } = p;

  // ---- held and pushed back while the song plays
  await p.evaluate(() => { S88.start?.(); S88.call('transport', { mode: 'SONG' }); return S88.call('play'); }); await p.waitForTimeout(1500);
  const paperAt = () => S88.status.tabletop.things[0].slice(3); // [4]: where in the paper, [5]: how fast it goes
  await mouse.move(mx, my); await mouse.down(); await until('held it stops', () => S88App.tabletop().things[0].set?.PAPER === 50 && S88.status.tabletop.things[0][8] < 0.1); // held it stops
  await p.page.screenshot({ path: join(shots, `table-roll-held-${width}.png`) }); const b = (await p.evaluate(paperAt))[4];
  await mouse.move(bx, by, { steps: 12 }); await until('it goes with the hand', b => Math.abs(S88.status.tabletop.things[0][7] - b) > 0.3, b); await mouse.up(); // and goes with the hand
  await until('it is let go', () => (S88App.tabletop().things[0].set?.PAPER ?? 75) === 75); assert(!(await piano()).roll.tears?.length, 'it was not torn by that');
  const d = (await p.evaluate(paperAt))[4]; await until('it runs on', d => S88.status.tabletop.things[0][7] > d + 2, d); // let go it runs on
  await p.evaluate(() => S88.call('stop')); await p.waitForTimeout(300);
  // ---- torn across
  const n = ((await piano()).roll.tears || []).length, [x0, y0] = await paper(-14), [x1, y1] = await paper(14); await mouse.move(x0, y0); await mouse.down(); await mouse.move(x1, y1, { steps: 10 }); await mouse.up(); await until('it tears', n => (S88App.tabletop().things[0].roll.tears || []).length > n, n);
  assert.equal((await piano()).roll.tears.length, n + 1, 'one tear'); await p.page.screenshot({ path: join(shots, `table-roll-torn-${width}.png`) });
  // ---- worn and mended, a press and an Undo
  await p.evaluate(() => S88C.exec('tabletop.wear', { slot: 0, what: 'string', which: 50, how: 1 })); assert.equal((await piano()).worn.length, 1);
  await p.locator('.tb [data-k="mend"]').first().click(); await until('it is mended', () => !S88App.tabletop().things[0].worn?.length); await p.evaluate(() => S88Doc.undo()); assert.equal((await piano()).worn.length, 1, 'one Undo');
  await p.page.close();
};
try { for (const width of process.env.WIDTH ? [+process.env.WIDTH] : [1000, 390]) await one(width); assert.deepEqual(errors, []); console.log('ok'); } finally { await browser.close(); }
