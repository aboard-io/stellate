// The Yard (docs/YARD.md), by hand: it plays with the song still and leaves it so, a thing is moved, thrown, taken from the palette and
// put away, each one step; and it is as wide as a phone, where two fingers zoom. Nothing is drawn while nothing moves. SHOTS=dir keeps pictures.
//   node tests/browser/run.mjs yard
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [], wait = (p, ms = 250) => p.waitForTimeout(ms);
const shot = (p, n) => DIR && (p.page || p).screenshot({ path: join(DIR, n + '.png') });
const state = p => p.evaluate(() => window.S88LabStore.state('yard')), depth = p => p.evaluate(() => window.S88Doc.history.length), run = (p, id, a = {}) => p.evaluate(([id, a]) => window.S88C.exec(id, a), [id, a]), on = p => p.evaluate(() => window.S88YardPlayer.on);
/** a place in metres, as a place in the window */
const spot = async (p, x, y) => { const b = await p.locator('.yd-pic').boundingBox(), at = await p.evaluate(([x, y]) => { const V = window.S88YardRoom.page.view; return [V.x(x), V.y(y)]; }, [x, y]); return [b.x + at[0], b.y + at[1]]; };
const drag = async (p, a, b, steps = 8) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps }); await p.mouse.move(...b, { steps }); await wait(p, 160); await p.mouse.up(); await wait(p); };
const open = async (ctx, o) => { const p = await room(ctx, 'lab:motion', { errors, ...o }); await p.waitForSelector('.yd-pic'); await p.waitForFunction(() => window.S88YardWorld.on && window.S88YardRoom.page.view, null, { timeout: 30000 }); await wait(p, 400); return p; };
async function wide() {
  const p = await open(browser, { viewport: { width: 1440, height: 900 } }); await run(p, 'yard.use', { value: 'balls' }); await wait(p);
  // it plays, and the song knows nothing of it
  const before = await p.evaluate(() => JSON.stringify([window.S88.transport.playing, window.S88.transport.posSteps, window.S88.song.tracks.length])); await p.evaluate(() => { window.__heard = 0; window.S88YardPlayer.heard.add(() => ++window.__heard); });
  await p.locator('[data-k=go]').click(); await p.waitForFunction(() => window.__heard > 3, null, { timeout: 25000 }); assert.equal(await p.evaluate(() => window.S88YardPlayer.track()), -1, 'in its own voice'); assert.equal(await p.evaluate(() => JSON.stringify([window.S88.transport.playing, window.S88.transport.posSteps, window.S88.song.tracks.length])), before); await p.locator('[data-k=go]').click(); assert.equal(await on(p), false);
  // the song plays, and the yard's start and stop leave it at that
  await p.evaluate(() => window.S88C.exec('transport.play', {})); await p.waitForFunction(() => window.S88.transport.playing && window.S88.transport.posSteps > 4, null, { timeout: 15000 }); const steps = () => p.evaluate(() => [performance.now(), window.S88.transport.posSteps, window.S88.transport.bpm]); const a = await steps(); await p.locator('[data-k=go]').click(); await wait(p, 900); await p.locator('[data-k=go]').click(); await wait(p, 200); const b = await steps(), due = (b[0] - a[0]) / 60000 * b[2] * 4; assert.equal(await p.evaluate(() => window.S88.transport.playing), true); assert(Math.abs(b[1] - a[1] - due) < 3, 'the song went ' + (b[1] - a[1]) + ' steps, of ' + due); await p.evaluate(() => window.S88C.exec('transport.stop', {}));
  // nothing moves: no frame is drawn
  await wait(p, 900); assert.equal(await p.evaluate(async () => { const V = document.querySelector('.yd-pic').getContext('2d'); let n = 0; const real = V.setTransform; V.setTransform = function (...a) { ++n; return real.apply(this, a); }; await new Promise(ok => setTimeout(ok, 700)); delete V.setTransform; return n; }), 0, 'still');
  // moved, one step; thrown, it sets out
  let s = await state(p); const ball = s.things[0], d = await depth(p); await drag(p, await spot(p, ball.x / 10, ball.y / 10), await spot(p, 3, 6)); s = await state(p); assert(Math.abs(s.things[0].x - 30) < 3 && Math.abs(s.things[0].y - 60) < 3, JSON.stringify(s.things[0])); assert.equal(await depth(p), d + 1); assert.equal(await on(p), false); await p.evaluate(() => window.S88Doc.undo()); await wait(p); assert.equal((await state(p)).things[0].x, ball.x);
  const before2 = await depth(p);
  { const [x, y] = await spot(p, ball.x / 10, ball.y / 10); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 8; ++i) { await p.mouse.move(x + i * 14, y + i * 3); await wait(p, 12); } await p.mouse.up(); await wait(p, 300); } s = await state(p); assert(s.things[0].vx > 20, 'thrown at ' + s.things[0].vx); assert.equal(await depth(p), before2 + 1, 'a throw is one step'); await p.waitForFunction(() => window.S88YardPlayer.on, null, { timeout: 15000 });
  // a ball held as it plays is pulled, and nothing is written
  const n = await depth(p); { const at = await p.evaluate(() => { const q = window.S88YardPlayer.poses()[1]; return [q.x, q.y]; }); await drag(p, await spot(p, ...at), await spot(p, 12, 7), 4); } assert.equal(await depth(p), n); await run(p, 'yard.stop');
  // from the palette by a drag, and away again
  await run(p, 'yard.empty'); await wait(p); const f = await p.locator('[data-k=add-flower]').boundingBox(); await drag(p, [f.x + 20, f.y + 20], await spot(p, 9, 4)); s = await state(p); assert.equal(s.things[0].kind, 'flower'); assert(Math.abs(s.things[0].x - 90) < 3); await p.locator('.yd-pic').focus(); await p.keyboard.press('ArrowRight'); assert.equal((await state(p)).things[0].x, s.things[0].x + 2); await p.keyboard.press('Delete'); assert.equal((await state(p)).things.length, 0);
  await p.locator('[data-k=add-planet]').focus(); await p.keyboard.press('Enter'); await wait(p); assert.equal((await state(p)).things[0].kind, 'planet');
  // a setting turned by the keys, twice; then a hand can take hold, and nothing is drawn for ever
  const slider = p.locator('.yd-side [data-k=bounce]'); await slider.focus(); const b0 = (await state(p)).bounce; await p.keyboard.press('ArrowLeft'); await wait(p, 80); await p.keyboard.press('ArrowLeft'); await wait(p, 80); assert.equal((await state(p)).bounce, b0 - 2, 'the keyboard is still on it'); { const t = (await state(p)).things[0]; await drag(p, await spot(p, t.x / 10, t.y / 10), await spot(p, 11, 5)); assert(Math.abs((await state(p)).things[0].x - t.x) > 5, 'it can be taken hold of'); }
  // three LFOs, and every part of them has a name of its own
  for (const to of ['gravity', 'wind', 'len']) await run(p, 'yard.sway', { to }); await wait(p); const names = await p.locator('.yd-lfo [role=slider], .yd-lfo select').evaluateAll(l => l.map(e => e.getAttribute('aria-label'))); assert.equal(names.length, 9); assert.equal(new Set(names).size, 9, names.join(' | '));
  // a finger over the strings
  await run(p, 'yard.use', { value: 'harp' }); await wait(p, 300); const h = await p.evaluate(() => window.__heard); await drag(p, await spot(p, 1.5, 5), await spot(p, 14, 5), 30); await wait(p, 600); assert(await p.evaluate(() => window.__heard) >= h + 7, 'the strings sounded');
  for (const id of DIR ? ['shaken', 'rings', 'moon', 'all', 'bloom', 'harp', 'dawn', 'landing'] : []) { await run(p, 'yard.use', { value: id }); await run(p, 'yard.start'); await p.waitForFunction(() => window.S88YardPlayer.beat > 9, null, { timeout: 20000 }); if (id === 'moon') await p.evaluate(() => window.S88YardRoom.page.choose(1)); await wait(p, 100); await shot(p, 'desk-' + id); await run(p, 'yard.stop'); await p.evaluate(() => window.S88YardRoom.page.choose(null)); }
  // the room left, it is silent
  await run(p, 'yard.start'); await p.page.waitForFunction(() => window.S88YardPlayer.on); await p.out(); assert.equal(await p.page.evaluate(() => window.S88YardPlayer.on), false); await p.page.close();
}
async function phone() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await open(ctx, {}); await run(p, 'yard.use', { value: 'shaken' }); await wait(p, 300); await shot(p, 'phone-shaken');
  const bad = await p.evaluate(() => { const out = [...document.querySelectorAll('.yd *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && !e.closest('svg') && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName), small = [...document.querySelectorAll('.yd button, .yd select, .yd .rg')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map(e => e.dataset.k + ' ' + e.getBoundingClientRect().width.toFixed() + 'x' + e.getBoundingClientRect().height.toFixed()); return { out, small }; }); assert.deepEqual(bad.out, []); assert.deepEqual(bad.small, []);
  // two fingers: closer, and nothing is moved
  const cdp = await ctx.newCDPSession(p.page), b = await p.locator('.yd-pic').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height * 0.6, touch = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) }), was = JSON.stringify(await state(p)), z = await p.evaluate(() => window.S88YardRoom.page.view.zoom);
  await touch('touchStart', [[x - 30, y]]); await touch('touchStart', [[x - 30, y], [x + 30, y]]); for (let i = 1; i <= 6; ++i) { await touch('touchMove', [[x - 30 - i * 10, y], [x + 30 + i * 10, y]]); await wait(p, 20); } await touch('touchEnd', []); await wait(p, 200); assert(await p.evaluate(() => window.S88YardRoom.page.view.zoom) > z * 2); assert.equal(JSON.stringify(await state(p)), was); await shot(p, 'phone-closer');
  await p.locator('[data-k=all]').click(); await run(p, 'yard.use', { value: 'all' }); await run(p, 'yard.start'); await p.waitForFunction(() => window.S88YardPlayer.beat > 6, null, { timeout: 25000 }); await p.evaluate(() => window.S88YardRoom.page.choose(1)); await wait(p, 150); await shot(p, 'phone-all'); await run(p, 'yard.stop');
  if (DIR) { await p.evaluate(() => document.scrollingElement.scrollTo(0, 560)); await wait(p, 200); await shot(p, 'phone-settings'); } await ctx.close();
}
/** less motion asked for; a lock between the keys; and a file made while it stands on a track */
async function calm() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }), p = await open(ctx, {}); await run(p, 'yard.use', { value: 'rings' });
  // (five equal steps to the octave, in the song's own form of a lock)
  await p.evaluate(() => { const S = window.S88LabStore; window.S88Doc.dispatch(S.opsTo('yard', { ...S.state('yard'), lock: { to: 'five', name: 'Five', pull: 100, steps: [0, 240, 480, 720, 960], period: 1200 } }), { label: 'LOCK' }); });
  await run(p, 'yard.start'); await p.waitForFunction(() => window.S88YardPlayer.on && window.S88YardPlayer.beat > 2, null, { timeout: 25000 }); assert.equal(await p.evaluate(() => window.S88YardPlayer.pitches().fixed && window.S88YardPlayer.say), '');
  const n = await p.evaluate(async () => { const g = document.querySelector('.yd-pic').getContext('2d'); let n = 0; const real = g.setTransform; g.setTransform = function (...a) { ++n; return real.apply(this, a); }; await new Promise(ok => setTimeout(ok, 2000)); delete g.setTransform; return n; }); assert(n >= 3 && n <= 10, 'with less motion it is drawn ' + n + ' times in two seconds'); await run(p, 'yard.stop');
  // the file: a track with nothing of its own is silent, and with the yard on it is not
  const loud = await p.evaluate(async () => {
    const M = window.S88, C = window.S88C, t = M.song.tracks.findIndex(x => x.mode === 0), peak = async () => { const r = await window.S88ExportPage.run({ mix: true, format: '16', range: 'bars', from: 1, to: 2, tail: 0 }, { keep: true }), d = new DataView(await r.blob.arrayBuffer()); let m = 0; for (let i = 4096; i + 2 < d.byteLength; i += 2) m = Math.max(m, Math.abs(d.getInt16(i, true))); return m; };
    const O = window.S88Ops; window.S88Doc.dispatch(M.song.tracks.map((x, i) => O.set(['tracks', i, 'mute'], i === t ? 0 : 1)).concat([O.set(['tracks', t, 'patterns'], M.song.tracks[t].patterns.map(q => ({ ...q, notes: [] })))]), { label: 'ALONE' });
    const without = await peak(); C.exec('yard.set', { control: 'track', value: t }); C.exec('yard.set', { control: 'stand', value: 1 }); const song = JSON.stringify(M.song), withIt = await window.S88App.exporter.run({ mix: true, midi: 'written', range: 'bars', from: 1, to: 2 }).then(r => r.error || r.name); return { without, withIt, peak: await peak(), same: song === JSON.stringify(M.song) };
  });
  assert(loud.without < 40, 'silent: ' + JSON.stringify(loud)); assert(loud.peak > 400, 'the yard is in the file: ' + JSON.stringify(loud)); assert(loud.same); await ctx.close();
}
try { await Promise.all([wide(), phone(), calm()]); assert.deepEqual(errors, []); console.log('yard ok'); } finally { await browser.close(); }
