// THE TAPE IN THE ROOM (ui/table/tape.js): its heads, posts and logs are had hold of one by one, with a finger, the arrows beside
// them and the keys; each has its page; and the loop stays where it is while they move. On a desk and on a phone.
//   SHOTS=folder ONLY=390 node tests/browser/run.mjs room-tape
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';
const shots = process.env.SHOTS || join(root, 'build/shots'), errors = []; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all([[1200, 900], [390, 844]].filter(q => !process.env.ONLY || +process.env.ONLY === q[0]).map(async ([width, height]) => {
  const phone = width === 390, p = await room(browser, 'room', { errors, viewport: { width, height }, hasTouch: phone }), key = k => p.locator(`.tb [data-k="${k}"]`).first(), shot = name => p.page.screenshot({ path: join(shots, `room-tape-${name}-${width}.png`) });
  const tape = () => p.evaluate(() => ({ things: S88.song.tapeTable.things.map(t => [t.kind, t.x, t.y, t.z || 0, t.turn || 0]), heads: S88.song.tapeTable.heads.map(q => q.at), at: (q => [q.x, q.y])(S88App.tabletopTape(S88App.tabletop())), sel: S88Table.page.sel }));
  const spot = id => p.place(id => { const r = S88Table.page.room, m = r.middle(id), a = r.at([m[0], m[1], m[2]]), b = document.querySelector('.tb canvas').getBoundingClientRect(); return [b.left + a[0], b.top + a[1]]; }, id);
  const drag = async (from, dx, dy) => { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move(from[0] + dx / 2, from[1] + dy / 2, { steps: 3 }); await p.mouse.move(from[0] + dx, from[1] + dy, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(150); };
  // ---- the room with a tape in it opens at the tape's own page: how long it is, and what stands on it
  await key('in-tape').click(); await key('bark').click(); await key('record').waitFor(); await p.waitForFunction(() => S88Table.page.room.state.shown && !S88Table.page.room.state.goal); assert.match(await p.locator('.tb-facts').textContent(), /Nothing on the tape yet/); await shot('tape');
  // ---- a head goes along the tape, and nothing else does; a log is moved, and the tape with it, and the loop stays in its place
  const a = await tape(); await drag(await spot('h0'), phone ? 30 : 110, 6); const b = await tape(); assert.equal(b.sel, 'h0'); assert.notEqual(b.heads[0], a.heads[0]); assert.deepEqual(b.things, a.things);
  const pine = a.things.findIndex(t => t[0] === 'PINE'); await drag(await spot('t' + pine), 24, 10); const c = await tape(); assert.equal(c.sel, 't' + pine); assert.notDeepEqual(c.things[pine], b.things[pine]); c.things.forEach((t, i) => i === pine || assert.deepEqual(t, b.things[i])); c.at.forEach((v, i) => assert(Math.abs(v - a.at[i]) < 0.2, 'the loop jumped')); await shot('log');
  // ---- one drag is one step of undo
  await p.evaluate(() => S88Doc.undo()); assert.deepEqual((await tape()).things, b.things);
  // ---- a post: its arrows raise it. The keys move it, and take it away; what is left keeps its name
  await p.evaluate(() => S88Table.page.choose('t0')); const lift = p.locator('.tt-lift'); await lift.waitFor(); { const q = await lift.boundingBox(); assert(q.width >= 44 && q.height >= 44, 'room for a finger on the arrows'); await drag([q.x + q.width / 2, q.y + q.height / 2], 0, -40); } const d = await tape(); assert(d.things[0][3] > 8, 'raised'); await shot('lift');
  await p.locator('.tb canvas').focus(); await p.page.keyboard.press('ArrowLeft'); assert((await tape()).things[0][1] < d.things[0][1]); await p.page.keyboard.press('Delete'); assert.equal((await tape()).things.length, d.things.length - 1);
  await p.evaluate(n => S88Table.page.choose('t' + n), pine); await key('material').waitFor(); assert.match(await key('material').textContent(), /Pine/);
  // ---- by the tape: added from the shelf, its page opens
  await key('add').click(); await p.getByRole('menuitem', { name: 'Tape', exact: true }).click(); await p.getByRole('menuitem', { name: 'Hammer', exact: true }).click(); await p.locator('.tb-panel h4').getByText('Hammer').waitFor();
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ': nothing goes off to the side'); if (phone) assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.tb-panel button, .tb-panel [role=slider]')].filter(e => e.offsetParent && !e.closest('.tt-lane') && e.getBoundingClientRect().height < 43.5).map(e => e.textContent)), []);
  // ---- another tape is another room, though the same things stand in it
  await p.page.evaluate(() => { location.hash = '#room/marbles'; }); await p.waitForFunction(() => S88.song.tapeTable.name === 'MARBLES');
  await p.page.close(); console.log(width, Math.round(performance.now() / 1000) + ' s');
}));
assert.deepEqual(errors, []); await browser.close(); console.log('the tape in the room is had hold of part by part');
