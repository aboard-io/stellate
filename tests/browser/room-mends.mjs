// THE ROOM, WHERE IT ONCE WENT WRONG (docs/ROOM-PLAN.md): a track's face, two presets of the same things, all that draws the film,
// a picture whose context was lost, rest when nothing turns, and the stops on the tape's line. On a desk and on a phone.
//   ONLY=390 node tests/browser/run.mjs room-mends
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';
const shots = process.env.SHOTS || join(root, 'build/shots'), errors = []; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
await Promise.all([[1200, 844], [390, 844]].filter(q => !process.env.ONLY || +process.env.ONLY === q[0]).map(async ([width, height]) => {
  const p = await room(browser, 'room/first', { errors, viewport: { width, height }, hasTouch: width === 390 }), shot = name => p.page.screenshot({ path: join(shots, `room-mends-${name}-${width}.png`) });
  const places = () => p.evaluate(() => JSON.stringify(S88App.tabletop().things.map(t => [t.x, t.y]))), go = async id => { await p.page.evaluate(h => { location.hash = h; }, '#room/' + id); await p.waitForTimeout(700); };
  // ---- two that have the same things in other places: each address has its own. One that was moved in is not laid out again
  const first = await places(); await go('air'); assert.notEqual(await places(), first, 'Fan in the air is another room than Fan');
  await p.evaluate(() => S88C.exec('room.move', { slot: 1, x: 10, y: 25 })); const moved = await places(); await go('air'); assert.equal(await places(), moved);
  // ---- rest: a tape in the song, and no machine for it here, draws nothing
  const drawn = ms => p.evaluate(async ms => { const r = S88Table.page.room, was = r.draw; let n = 0; r.draw = (...a) => { ++n; return was(...a); }; await new Promise(ok => setTimeout(ok, ms)); r.draw = was; return n; }, ms);
  await p.evaluate(() => S88C.exec('room.use', { preset: 'videotape' })); await p.waitForFunction(() => S88Table.page.room.state.shown);
  // ---- the television brought all that draws the film with it
  await p.page.waitForFunction(() => window.S88SolidLib && window.S88VideoFx && window.S88Video, null, { timeout: 60000 });
  await p.evaluate(async () => { await S88C.exec('room.tape.bars', { value: 1 }); await S88C.exec('transport.play', {}); await S88C.exec('room.tape.record', {}); });
  await p.waitForFunction(() => S88App.tapeNow().state === 'PLAY', null, { timeout: 40000 });
  // ---- the stops on the tape's line stand where they are
  await p.evaluate(() => S88Table.page.choose('g1')); await p.locator('.tb .tt-stop').first().waitFor();
  const off = await p.evaluate(() => { const l = document.querySelector('.tb .tt-lane').getBoundingClientRect(); return [...document.querySelectorAll('.tb .tt-stop')].map(e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2 - l.x - parseFloat(e.style.left) / 100 * l.width, b.y + b.height / 2 - l.y - l.height / 2]; }).filter(q => Math.hypot(...q) > 1.5); }); assert.deepEqual(off, []);
  await p.locator('.tb .tt-lane').scrollIntoViewIfNeeded(); await shot('line');
  // ---- the context lost, and back: the same picture as before
  await p.evaluate(async () => { await S88C.exec('transport.stop', {}); if (S88.song.tapeTable.run) S88C.exec('room.tape.run', { value: 0 }); }); await p.waitForFunction(() => Math.abs(S88App.tapeNow().speed) < 1e-3, null, { timeout: 20000 });
  const look = () => p.evaluate(() => { const r = S88Table.page.room, c = S88Table.page.box.querySelector('canvas'), q = Object.assign(document.createElement('canvas'), { width: 48, height: 48 }), g = q.getContext('2d'); r.draw(performance.now() / 1000); g.drawImage(c, 0, 0, 48, 48); return [...g.getImageData(0, 0, 48, 48).data]; });
  await p.waitForTimeout(2500); const before = await look();
  await p.evaluate(async () => { const c = S88Table.page.box.querySelector('canvas'), x = c.getContext('webgl2').getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise(ok => setTimeout(ok, 400)); x.restoreContext(); });
  await p.waitForTimeout(4000); const after = await look(), far = before.filter((v, i) => Math.abs(v - after[i]) > 24).length / before.length * 100; console.log(width, 'changed by the loss:', far.toFixed(2) + '%'); await shot('back'); assert(far < 1, width + ': the picture is not what it was: ' + far.toFixed(1));
  // ---- and it rests when the tape does, here and in a room without one
  await p.waitForTimeout(3000); assert((await drawn(1500)) < 4, 'nothing turns, and it is drawn'); await go('first'); await p.evaluate(() => S88C.exec('room.tape.run', { value: 1 })); await p.waitForTimeout(6000); const n = await drawn(1500); assert(n < 4, 'no machine here, and it is drawn ' + n + ' times');
  // ---- the face of a track that sounds through the Room is the Room
  await p.out(); await p.page.evaluate(() => { const t = S88App.tabletopTrack(); S88Surface.page.g.U.t = t; S88Surface.page.enter('room:face'); }); await p.page.waitForFunction(() => /^#room(\/|$)/.test(location.hash) && document.querySelector('.room iframe'), null, { timeout: 20000 });
  await p.page.close(); console.log(width, Math.round(performance.now() / 1000) + ' s');
}));
assert.deepEqual(errors, []); await browser.close(); console.log('it does not go wrong there again');
