// THE ROOM'S HOME (docs/ROOM-PLAN.md, 1): it stands at the top of the library, its presets in folders; its address is #room, and
// #room/NAME with one in it; and things are added by their kinds. On a desk and on a phone.
//   SHOTS=folder ONLY=390 node tests/browser/run.mjs room-home
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';
const shots = process.env.SHOTS || join(root, 'build/shots'), errors = []; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all([[1440, 900], [390, 844]].filter(q => !process.env.ONLY || +process.env.ONLY === q[0]).map(async ([width, height]) => {
  const phone = width === 390, p = await room(browser, 'room', { errors, viewport: { width, height }, hasTouch: phone }), key = k => p.locator(`.tb [data-k="${k}"]`).first();
  const hash = () => p.page.evaluate(() => location.hash), kinds = () => p.evaluate(() => S88App.tabletop().things.map(t => t.kind)), at = to => p.page.waitForFunction(h => location.hash === h, to, { timeout: 15000 });
  const wide = async () => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ': nothing goes off to the side');
  const shot = name => p.page.screenshot({ path: join(shots, `room-home-${name}-${width}.png`) }).then(() => console.log(width, name, Math.round(performance.now() / 1000) + ' s'));
  assert.equal(await hash(), '#room'); await wide(); await shot('empty');
  // ---- an empty room: a folder, and a room of it
  await key('in-how').click(); await key('the-drop').click(); await at('#room/the-drop'); assert((await kinds()).includes('the-drop')); await wide();
  // ---- the shelf to add from: a kind, and a thing of it. And the room itself has walls, or none
  const add = async (kind, name) => { await key('add').click(); await p.getByRole('menuitem', { name: kind, exact: true }).click(); const it = p.locator('.pl-pop').getByText(name, { exact: true }).last(); await it.waitFor(); if (name === 'Fan') await shot('add'); await it.click(); };
  const n = (await kinds()).length; await add('Machines', 'Fan'); await p.waitForFunction(k => S88App.tabletop().things.length === k, n + 1); assert.equal((await kinds()).at(-1), 'fan');
  await add('Rooms', 'Church'); assert((await p.evaluate(() => S88App.tabletop().room.w)) >= 2000); await add('Rooms', 'No walls'); assert.equal(await p.evaluate(() => S88App.tabletop().room ?? null), null);
  // ---- from the library: Room, a folder, a room of it. It opens there, and says so in its address
  await p.out(); if (phone) await p.page.locator('[data-k="dock.browser"]').click();
  const list = p.page.locator('.finder'); await list.locator('[data-id="lib/room"]:visible').last().click(); await list.getByText('This song’s room').last().waitFor(); await list.getByText('Begin here').last().click();
  await list.locator('[data-item="room/first"]:visible').last().waitFor(); await shot('library'); await list.locator('[data-item="room/first"]:visible').last().click(); await at('#room/first');
  await p.ready(); assert.deepEqual((await kinds()).sort(), ['fan', 'in', 'out'], 'a fuller room gives way to the one that was pressed'); await wide(); await shot('first');
  // ---- and by its address alone, from another place
  await p.page.evaluate(() => { location.hash = '#song'; }); await p.page.locator('.room').waitFor({ state: 'detached' }); await p.page.evaluate(() => { location.hash = '#room/kick-pillow'; }); await p.ready(); await p.waitForFunction(() => S88App.tabletop().things.some(t => t.kind === 'kick'));
  await p.page.close();
}));
assert.deepEqual(errors, []); await browser.close(); console.log('the room has its place, its addresses and its shelf');
