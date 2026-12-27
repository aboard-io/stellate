// A BAND IN A ROOM on the Table's page and at a track's header (docs/ROOM.md): who plays a thing is said and changed at the thing, the
// room has one slider, and a player is moved with a finger. At both sizes.
//   SHOTS=folder node tests/browser/run.mjs table-room
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [], only = process.env.WIDTH ? [+process.env.WIDTH] : [390, 1440];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const width of only) {
    const phone = width === 390, p = await room(browser, 'room', { errors, viewport: { width, height: phone ? 844 : 900 }, deviceScaleFactor: 2, hasTouch: phone });
    const shot = name => p.screenshot({ path: join(shots, `room-${name}-${width}.png`) }), part = k => p.locator(`.tb [data-k="${k}"]`).first(), settled = () => p.waitForTimeout(1200);
    const state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88App.tabletop()))), who = slot => p.evaluate(s => S88App.standBy(s), slot), tracks = () => p.evaluate(() => S88.song.tracks.length);
    const fits = async () => assert.deepEqual(await p.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.tb button')].filter(b => b.offsetWidth).filter(b => b.getBoundingClientRect().height < 44 && matchMedia('(pointer: coarse)').matches).map(b => b.dataset.k)]), [true, []]);
    // ---- a start with players: its room, and one slider
    const n = await tracks(); await part('in-bands').click(); await part('trio-room').click(); await settled(); await settled(); assert.equal(await tracks(), n + 3); let s = await state(); assert.equal(s.things.length, 3); await fits(); await shot('trio');
    await p.locator('.tb-panel').first().scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await shot('trio-panel');
    // ---- who plays the trombone, said there and changed there: by nobody, and then by a new track. One undo each
    await p.evaluate(() => S88Table.page.choose('g1', true)); await part('who').waitFor(); assert.match(await part('who').innerText(), /Trombone \(track \d+\)/); await part('who').scrollIntoViewIfNeeded(); await fits(); await part('who').click(); await p.waitForTimeout(300); await shot('who');
    await p.getByRole('menuitem', { name: /Nobody/ }).or(p.getByRole('menuitemradio', { name: /Nobody/ })).first().click(); await p.waitForTimeout(400); assert.deepEqual(await who(1), []); assert.match(await part('who').innerText(), /Nobody/);
    await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(400); assert.equal((await who(1)).length, 1);
    // ---- moved with a finger, by the foot
    await p.evaluate(() => { document.querySelector('.tb').scrollIntoView(); S88Table.page.choose('', true); S88Table.page.room.all(true); }); await settled(); await settled();
    const from = await p.place(() => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), R = S88Table.page.room, t = S88App.tabletop().things.find(x => x.slot === 2), [x, y] = R.at([t.x, 5, t.y]); return [r.left + x, r.top + y]; });
    const was = s.things.find(t => t.slot === 2); await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(from[0] - 12, from[1] + 6, { steps: 4 }); await p.mouse.move(from[0] - 30, from[1] + 12, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(500);
    s = await state(); const now = s.things.find(t => t.slot === 2); assert(Math.hypot(now.x - was.x, now.y - was.y) > 3, `it was moved: ${was.x}, ${was.y} to ${now.x}, ${now.y}`); assert.equal((await who(2)).length, 1);
    // ---- another player, by the usual menu
    const m = await tracks(); await part('add').click(); await p.getByRole('menuitem', { name: 'Instruments' }).click(); await p.waitForTimeout(150); await p.getByText('Cello', { exact: true }).first().click(); await settled(); assert.equal(await tracks(), m + 1); assert.equal((await state()).things.at(-1).kind, 'cello'); await settled(); await shot('cello');
    // ---- everybody
    await p.evaluate(() => { S88C.exec('tabletop.use', { t: S88App.tabletopTrack(), preset: 'everybody' }); S88Table.page.choose('', true); S88Table.page.room.state.shown = false; S88Table.page.room.all(true); }); await settled(); await settled(); await shot('everybody');
    // ---- the song: at the track's header it says so, and its menu takes it out
    await p.out(); await p.page.waitForTimeout(1200); await p.page.screenshot({ path: join(shots, `room-song-${width}.png`) });
    if (!phone) {
      const t = await p.page.evaluate(() => S88.song.tracks.findIndex(x => x.host?.id === 'stand')); await p.page.locator(`[data-k="tr${t}.menu"]`).first().click({ timeout: 8000 }); await p.page.waitForTimeout(300); await p.page.screenshot({ path: join(shots, `room-menu-${width}.png`) });
      await p.page.getByText(/^Plays: /).first().click(); await p.page.waitForTimeout(300); await p.page.screenshot({ path: join(shots, `room-menu2-${width}.png`) }); await p.page.getByText('Leave the room').first().click(); await p.page.waitForTimeout(400); assert.equal(await p.page.evaluate(k => S88.song.tracks[k].host || null, t), null);
    }
    await p.page.close();
  }
  assert.deepEqual(errors, []);
  console.log('ok');
} finally { await browser.close(); }
