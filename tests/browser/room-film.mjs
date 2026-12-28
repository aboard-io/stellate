// VIDEOTAPE IN THE ROOM (ui/table/things/screen, ui/videotape.js): two televisions at two heads of one loop show the song's picture as it was
// when that bit of tape was recorded, and a lap of it is kept in the film. On a desk and on a phone.
//   SHOTS=folder ONLY=390 node tests/browser/run.mjs room-film
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';
const shots = process.env.SHOTS || join(root, 'build/shots'), errors = []; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
await Promise.all([[1200, 844], [390, 844]].filter(q => !process.env.ONLY || +process.env.ONLY === q[0]).map(async ([width, height]) => {
  const p = await room(browser, 'room', { errors, viewport: { width, height }, hasTouch: width === 390 }), shot = name => p.page.screenshot({ path: join(shots, `room-film-${name}-${width}.png`) }), key = k => p.locator(`.tb [data-k="${k}"]`).first();
  const shown = () => p.evaluate(() => S88App.tabletop().things.filter(t => t.kind === 'screen').map(t => { const T = S88Tabletop, k = T.kind('screen'), q = S88VideoTape.picture({ slot: t.slot, still: false, v: id => T.meant(T.dial(k, id), T.value(t, id)) }), d = q.canvas.getContext('2d').getImageData(0, 0, q.canvas.width, q.canvas.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return { on: q.on, sum: s }; }));
  await p.evaluate(() => S88C.exec('room.use', { preset: 'videotape' })); await p.waitForFunction(() => S88Table.page.room.state.shown); assert.deepEqual((await shown()).map(q => q.on), [false, false], 'nothing on the tape: snow');
  // ---- recorded from the second bar on: that is where its picture begins too
  await p.evaluate(async () => { await S88C.exec('room.tape.bars', { value: 1 }); await S88C.exec('transport.play', {}); });
  await p.waitForFunction(() => S88.transport.posSteps > 18); await p.evaluate(() => S88C.exec('room.tape.record', {}));
  await p.waitForFunction(() => S88App.tapeNow().state === 'PLAY' && S88.song.tapeTable.took > 0); const took = await p.evaluate(() => S88.song.tapeTable.took); assert.equal(took % 4, 0, 'from a bar on: ' + took);
  await p.waitForFunction(() => { const l = S88App.tabletop().things.filter(t => t.kind === 'screen').map(t => S88VideoTape.picture({ slot: t.slot, still: false, v: id => ({ SHOWS: 0, HEAD: t.set.HEAD / 25 })[id] })); return l.every(q => q?.on); }); await p.waitForTimeout(600); await shot('two');
  const on = await shown(); assert.notEqual(on[0].sum, on[1].sum, 'two heads, two places on the tape');
  // ---- the same frame asked for twice is the same picture, and every line of it wears with the tape
  assert.deepEqual(await p.evaluate(async () => { const c = () => Object.assign(document.createElement('canvas'), { width: 384, height: 216 }), sum = q => { const d = q.getContext('2d').getImageData(0, 0, q.width, q.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 3 + d[i + 1] * 5 + d[i + 2]) % 1e9; return h; }, at = S88VideoTape.beatOn(0.25), a = c(), b = c(); const film = async (q, beat) => { while (!S88VideoTape.filmed(q, 0, beat)) await new Promise(ok => setTimeout(ok, 40)); }; await film(a, at); await film(c(), at + 9); await film(b, at); if (sum(a) !== sum(b)) { const x = a.getContext('2d').getImageData(0, 0, 384, 216).data, y = b.getContext('2d').getImageData(0, 0, 384, 216).data; let n = 0, m = 0; for (let i = 0; i < x.length; ++i) if (x[i] !== y[i]) { ++n; m = Math.max(m, Math.abs(x[i] - y[i])); } return ['beat ' + at, n + ' numbers differ, by at most ' + m]; } return [true, sum(a) > 0]; }), [true, true]);
  // ---- a lap of it is as long as the tape, and begins at what that head reads as the lap begins
  const laps = await p.evaluate(async () => { const l = []; for (const head of [1, 3]) l.push(await S88VideoTape.clip({ shows: 0, head, name: 'x' })); return l.map(c => [c.loopBars, c.tapePrint]); }); assert.deepEqual(laps.map(l => l[0]), [1, 1]); assert.notEqual(laps[0][1], laps[1][1], 'each head has its own lap');
  // ---- its page: which head reads it, and a lap of it into the film
  await p.evaluate(() => S88Table.page.choose('g3')); await key('clip').waitFor(); await key('clip').scrollIntoViewIfNeeded(); await shot('page'); await key('clip').click(); await p.waitForFunction(() => JSON.stringify(S88App.labFilm.shot(0)).includes('tapePrint'));
  if (width === 390) assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.tb-panel button, .tb-panel [role=slider]')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent)), []); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.page.close(); console.log(width, Math.round(performance.now() / 1000) + ' s');
}));
assert.deepEqual(errors, []); await browser.close(); console.log('one loop is the sound and the picture');
