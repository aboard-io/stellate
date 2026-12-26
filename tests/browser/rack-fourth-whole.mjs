// The Fourth Hand in a rack (docs/RACKS.md, Whole instruments): the two pictures of its own page, alone and beside a module, under the
// same hand. One pull is one step back; it turns while the song runs and stands when it stops; two in a rack are two; and the settings
// that are not on it are in its menu. SHOTS=dir keeps pictures.
//   node tests/browser/run.mjs rack-fourth-whole
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const shot = (p, name) => DIR && p.screenshot({ path: join(DIR, name + '.png') }), wait = (p, ms = 300) => p.waitForTimeout(ms), depth = p => p.evaluate(() => window.S88Doc.history.length);
const add = (p, def) => p.evaluate(async d => { const RS = window.S88RackStudio; window.S88App.U.track = RS.state.track; await window.S88C.exec('rack.module', { def: typeof d === 'string' ? RS.state.data.modules.find(x => x.title === d) : d }); }, def);
const undo = async p => { await p.evaluate(() => { window.S88RackStudio.act('undo'); }); await wait(p); }, song = (p, on) => p.evaluate(on => window.S88C.exec(on ? 'transport.play' : 'transport.stop', {}), on);
/** what the watches of the rack are set to */
const states = p => p.evaluate(() => { const s = window.S88.song, at = window.S88Racks.rackAt(s, window.S88RackStudio.state.track); return window.S88Wholes.list(s.micro[at.design].graph).filter(x => x.whole.id === 'fourthhand').map(x => JSON.parse(JSON.stringify(window.S88RackLabs.fourth.state(x)))); });
/** pin K of a watch's left wheel on the strip, on the screen */
const pin = async (p, k, i = 0) => { const b = await p.locator('.cl-fourthhand canvas').nth(2 * i + 1).boundingBox(), z = b.width / 760, w = (await states(p))[i].wheels[0], [x, y, row] = await p.evaluate(([w, k]) => { const A = window.S88FourthArt, S = A.strip(760, 280); return [S.x(A.speaks(w, w.pins[k]), w.teeth), S.y(w.pins[k]), S.row]; }, [w, k]); return [b.x + x * z, b.y + y * z, z, row]; };
const pull = async (p, x, y, dx, dy) => { await p.mouse.move(x, y); await p.mouse.down(); if (dx || dy) await p.mouse.move(x + dx, y + dy, { steps: 8 }); await p.mouse.up(); await wait(p); };
const grip = async (p, k, dx, dy, i = 0) => { const b = await p.locator(`.cl-fourthhand .fh-grip[data-k="${k}"]`).nth(i).boundingBox(); await pull(p, b.x + b.width / 2, b.y + b.height / 2, dx, dy); };
const ink = (p, n = 0) => p.evaluate(n => { const c = document.querySelectorAll('.cl-fourthhand canvas')[n], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let k = 0; k < d.length; k += 28) h = (h * 31 + d[k]) | 0; return h; }, n), still = async p => { const a = await ink(p); await wait(p, 400); return a === await ink(p); };
const settings = async p => { if (!await p.locator('[data-rk-act=settings]:visible').count()) await p.locator('[data-rk-act=more]:visible').first().click(); await p.locator('[data-rk-act=settings]:visible').first().click(); await p.waitForSelector('.rk-all[open] .fh-dials'); await wait(p); };
try {
  const errors = [], p = await room(browser, 'rack:fourth-hand', { errors, viewport: { width: 1440, height: 900 } });
  await p.waitForSelector('.cl-fourthhand canvas'); await wait(p, 1200); await shot(p, 'alone-1440'); const [s0] = await states(p), d0 = await depth(p); assert.equal(s0.preset, 'tune'); assert.equal(await p.locator('.fh-still').count(), 0);
  // ---- the hand, at the scale it is drawn at: a pin goes where the finger does, and each pull is one step
  const [x, y, z, row] = await pin(p, 3); await pull(p, x, y, 0, 4 * row * z); const [s1] = await states(p); assert.equal(s1.wheels[0].pins[3].tongue, s0.wheels[0].pins[3].tongue - 4); assert.equal(await depth(p), d0 + 1);
  assert(await p.locator('.cl-fourthhand [data-k=unpin]').isEnabled(), 'the pin is still the chosen one'); await undo(p); assert.deepEqual((await states(p))[0], s0);
  await grip(p, 'drive.fly', -20, 0); assert((await states(p))[0].drive.fly < s0.drive.fly); assert.equal(await depth(p), d0 + 1); await undo(p); await grip(p, 'comb.gap', 0, -14); assert((await states(p))[0].comb.gap > s0.comb.gap); await undo(p); assert.deepEqual((await states(p))[0], s0);
  // ---- its switches, a pin put in by a tap and taken out by a key, and another start
  await p.locator('.cl-fourthhand [data-k=held]').click(); await wait(p); assert.equal((await states(p))[0].comb.held, 1); assert.equal(await p.locator('.cl-fourthhand [data-k=held]').getAttribute('aria-pressed'), 'true'); await undo(p); assert.equal(await p.locator('.cl-fourthhand [data-k=held]').getAttribute('aria-pressed'), 'false');
  const n = s0.wheels[0].pins.length, strip = await p.locator('.cl-fourthhand canvas').nth(1).boundingBox(); await p.mouse.click(strip.x + strip.width * .8, strip.y + strip.height * .7); await wait(p, 500); assert.equal((await states(p))[0].wheels[0].pins.length, n + 1);
  await p.keyboard.press('Delete'); await wait(p, 500); assert.equal((await states(p))[0].wheels[0].pins.length, n, 'the pin, and not the module'); await undo(p); await undo(p); assert.deepEqual((await states(p))[0], s0);
  await p.locator('.cl-fourthhand [data-k=use]').selectOption('beat'); await wait(p, 500); assert.equal((await states(p))[0].preset, 'beat'); await undo(p); assert.equal(await p.locator('.cl-fourthhand [data-k=use]').inputValue(), 'tune');
  // ---- the song turns it, with no key down; it stands when the song stops, and goes on from where the song is after a jump
  await wait(p, 600); assert(await still(p), 'nothing moves'); await song(p, true); await wait(p, 2500); assert(!await still(p), 'it turns'); await shot(p, 'turning'); await p.evaluate(() => window.S88.call('locate', { bar: 0 })); await wait(p, 900); assert(!await still(p)); await song(p, false); await wait(p, 1500); assert(await still(p), 'it stands');
  // ---- the settings with no place on it: over the page, each a step, and the drawing has them too
  const d1 = await depth(p); await settings(p); await shot(p, 'settings'); const felt = p.locator('.rk-all [data-k="p.felt"] [role=slider], .rk-all [data-k="p.felt"][role=slider]').first(); await felt.focus(); await p.keyboard.press('ArrowUp'); await wait(p, 900); assert((await states(p))[0].felt > 0); assert.equal(await depth(p), d1 + 1);
  await p.locator('.rk-all .fh-pins li button').first().click(); await wait(p, 500); assert.equal((await states(p))[0].wheels[0].pins.length, n - 1); await p.keyboard.press('Escape'); await wait(p); assert.equal(await p.locator('.rk-all').count(), 0); await undo(p); await undo(p); assert.deepEqual((await states(p))[0], s0);
  // ---- beside a module it is as it was; and a second one is another
  const face = () => p.evaluate(() => { const f = document.querySelector('.cl-fourthhand'), a = f.getBoundingClientRect(), k = a.width / f.offsetWidth; return [...f.querySelectorAll('canvas, .fh-grip:not([hidden]), .fh-bar button, .fh-bar select, .fh-head button')].map(e => { const r = e.getBoundingClientRect(); return [(r.left - a.left) / k, (r.top - a.top) / k].map(q => Math.round(q / 4)); }); });
  const f0 = await face(); await add(p, 'EURO LFO'); await p.waitForSelector('.wh-unit .cl-fourthhand canvas'); await wait(p, 900); const f1 = await face(); assert.equal(f1.length, f0.length); f0.forEach((q, i) => q.forEach((v, k) => assert(Math.abs(v - f1[i][k]) <= 1, 'the ' + i + 'th thing on it has not moved'))); await shot(p, 'beside');
  await undo(p); await add(p, { whole: 'fourthhand' }); await p.waitForFunction(() => document.querySelectorAll('.wh-unit .cl-fourthhand canvas').length === 4); await wait(p, 1200); const two = await states(p); await p.locator('.cl-fourthhand').nth(1).scrollIntoViewIfNeeded(); await wait(p); await shot(p, 'two'); const [x2, y2, z2] = await pin(p, 5, 1); await pull(p, x2, y2, 0, -3 * row * z2); const now = await states(p); assert.deepEqual(now[0], two[0]); assert.equal(now[1].wheels[0].pins[5].tongue, two[1].wheels[0].pins[5].tongue + 3);
  assert.deepEqual(errors, []); await p.close();
  // ---- on a phone: nothing goes past its sides, a tap on a part brings it as wide as the page, and there a finger moves a pin
  const q = await room(await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), 'rack:fourth-hand', { errors }), wide = async () => assert(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await q.waitForSelector('.cl-fourthhand canvas'); await wait(q, 1200); await shot(q, 'phone'); await wide();
  await add(q, 'EURO LFO'); await q.waitForSelector('.wh-unit .cl-fourthhand canvas'); await wait(q, 900); await shot(q, 'phone-case'); const far = await q.locator('.cl-fourthhand').boundingBox(); assert(far.width < 500, 'the case is seen, ' + far.width);
  await q.touchscreen.tap(far.x + far.width * .3, far.y + far.height * .8); await wait(q, 700); const near = await q.locator('.cl-fourthhand').boundingBox(); assert(near.width > 1.6 * far.width, 'it comes near: ' + near.width); await shot(q, 'phone-near'); await wide(); const k = near.width / 760; assert(await q.locator('.cl-fourthhand .fh-grip').first().evaluate(e => e.offsetWidth) * k >= 44, 'a grip is 44 px there');
  await q.locator('.wh-name').first().tap(); await wait(q); await settings(q); await shot(q, 'phone-settings'); await wide(); assert(await q.evaluate(() => { const b = document.querySelector('.rk-all-body'); return b.scrollWidth <= b.clientWidth; }), 'and it wraps');
  assert.deepEqual(errors, []); console.log('rack fourth whole ok');
} finally { await browser.close(); }
