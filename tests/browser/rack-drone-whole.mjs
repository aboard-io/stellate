// The Drone Lab in a rack (docs/RACKS.md, Whole instruments): the machine of its own page, alone and beside a module, under the same
// hand. One pull is one step back; what moves on it is what its unit says; two in a rack are two. SHOTS=dir keeps pictures.
//   node tests/browser/run.mjs rack-drone-whole
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const shot = (p, name) => DIR && p.screenshot({ path: join(DIR, name + '.png') }), wait = (p, ms = 300) => p.waitForTimeout(ms), depth = p => p.evaluate(() => window.S88Doc.history.length);
const add = (p, def) => p.evaluate(async d => { const RS = window.S88RackStudio; window.S88App.U.track = RS.state.track; await window.S88C.exec('rack.module', { def: typeof d === 'string' ? RS.state.data.modules.find(x => x.title === d) : d }); }, def);
const undo = async p => { await p.evaluate(() => { window.S88RackStudio.act('undo'); }); await wait(p); };
/** what the drones of the rack are set to */
const states = p => p.evaluate(() => { const s = window.S88.song, at = window.S88Racks.rackAt(s, window.S88RackStudio.state.track); return window.S88Wholes.list(s.micro[at.design].graph).filter(x => x.whole.id === 'dronelab').map(x => JSON.parse(JSON.stringify(window.S88RackLabs.drone.state(x)))); });
/** a place on the plate of drone I, in its own 1320 by 1108, on the screen */
const at = async (p, x, y, i = 0) => { const b = await p.locator('.dm-plate').nth(i).boundingBox(); return [b.x + x * b.width / 1320, b.y + y * b.width / 1320]; };
/** takes hold of a part, by its name for the keyboard, and pulls it by DX, DY of the screen */
const part = async (p, name, dx, dy, i = 0) => { const e = p.locator(`.dm-key[data-part="${name}"]`).nth(i); if (i) { await e.scrollIntoViewIfNeeded(); await wait(p); } const b = await e.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await p.mouse.move(x, y); await p.mouse.down(); if (dx || dy) await p.mouse.move(x + dx, y + dy, { steps: 8 }); await p.mouse.up(); await wait(p); };
const ink = (p, i = 0) => p.evaluate(i => { const c = document.querySelectorAll('.dm-plate')[i], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let k = 0; k < d.length; k += 28) h = (h * 31 + d[k]) | 0; return h; }, i);
const settings = async p => { if (!await p.locator('[data-rk-act=settings]:visible').count()) await p.locator('[data-rk-act=more]:visible').first().click(); await p.locator('[data-rk-act=settings]:visible').first().click(); await p.waitForSelector('.rk-all[open] .rk-set-in > *'); await wait(p); };
try {
  const errors = [], p = await room(browser, 'rack:drone-lab', { errors, viewport: { width: 1440, height: 900 } });
  await p.waitForSelector('.dm-plate'); await wait(p, 1200); await shot(p, 'alone-1440'); const [s0] = await states(p), d0 = await depth(p); assert.equal(s0.preset, 'cab55');
  // ---- the hand: the weight that bends the wave, the weight of time, a hole, and each is one step
  await part(p, 'Wave, weight y', 0, -20); const [s1] = await states(p); assert.notEqual(s1.voices[0].y, s0.voices[0].y); assert.deepEqual({ ...s1.voices[0], y: 0 }, { ...s0.voices[0], y: 0 }); assert.equal(await depth(p), d0 + 1);
  await undo(p); assert.deepEqual((await states(p))[0], s0); await part(p, 'Weight', 0, 40); assert((await states(p))[0].weight > 0); await undo(p); assert.deepEqual((await states(p))[0], s0); assert.equal(await p.locator('.dm-still').count(), 0);
  // ---- a voice off by its switch, by tap; an effect from the list at its tube's plus; a program
  await part(p, 'Voice 1, on', 0, 0); await wait(p); assert.equal((await states(p))[0].voices[0].mute, 1); await undo(p); assert.equal((await states(p))[0].voices[0].mute, 0);
  await p.locator('.dm-add').nth(1).selectOption({ index: await p.locator('.dm-add').nth(1).evaluate(e => [...e.options].findIndex(o => o.value.startsWith('MODLAB:'))) }); await wait(p, 500); assert((await states(p))[0].inserts.some(x => x.type === 'MODLAB' && x.gear === 2), 'an effect for voice 2'); await shot(p, 'effect'); await undo(p); assert.deepEqual((await states(p))[0], s0);
  const other = await p.locator('.dm-top select').first().evaluate(e => [...e.options].map(o => o.value)[4]); await p.locator('.dm-top select').first().selectOption(other); await wait(p, 500); assert.equal((await states(p))[0].preset, other); assert.equal(await p.locator('.dm-top select').first().inputValue(), other); await undo(p);
  // ---- it stands still in silence, and turns by what the engine says while a key is down
  await wait(p, 1500); const rest = await ink(p); await wait(p, 400); assert.equal(await ink(p), rest, 'nothing sounds, nothing moves'); await p.evaluate(() => window.S88C.exec('transport.play', {})); await wait(p, 3000); assert.notEqual(await ink(p), rest); await shot(p, 'sounding'); await p.evaluate(() => window.S88C.exec('transport.stop', {}));
  // ---- what the machine has no place for is in its menu: an LFO onto a control, how far, and off it; a kind of feedback. Each is a step
  const d1 = await depth(p), sheet = k => p.locator(`.rk-all [data-k="${k}"]`), set = async (e, v) => { await e.selectOption(v); await wait(p, 400); }; await settings(p); await shot(p, 'settings');
  await set(sheet('r.lfo'), '5'); await set(sheet('r.to'), 'v2.y'); await sheet('r.add').click(); await wait(p, 500); const r5 = async () => (await states(p))[0].routes.find(r => r.lfo === 5 && r.to === 'v2.y'); assert.equal((await r5()).amt, 30); await shot(p, 'settings-route');
  await p.locator('.rk-all [data-k="5>v2.y"]').focus(); await p.keyboard.press('ArrowUp'); await wait(p, 900); assert((await r5()).amt > 30); await sheet('r.5v2.y').click(); await wait(p, 500); assert.equal(await r5(), undefined);
  await set(sheet('f2.kind'), 'FOLD'); assert.equal((await states(p))[0].modules[1].kind, 'FOLD'); assert.equal(await depth(p), d1 + 4); await p.locator('.rk-all summary').filter({ hasText: 'LFO 1' }).first().click(); await wait(p); assert(await sheet('lfo1.shape').isVisible()); await sheet('done').click(); await wait(p); assert.equal(await p.locator('.rk-all').count(), 0); for (let i = 0; i < 4; ++i) await undo(p); assert.deepEqual((await states(p))[0], s0);
  // ---- beside a module it is as it was; and a second one is another
  const face = () => p.evaluate(() => { const f = document.querySelector('.cl-dronelab'), a = f.getBoundingClientRect(), k = a.width / f.offsetWidth; return [...f.querySelectorAll('canvas, .dm-top select, .dm-key[data-part="Note"], .dm-key[data-part$=", on"], .dm-key[data-part="The room"]')].map(e => { const r = e.getBoundingClientRect(); return [(r.left - a.left) / k, (r.top - a.top) / k].map(q => Math.round(q / 4)); }); });
  const f0 = await face(); await add(p, 'EURO LFO'); await p.waitForSelector('.wh-unit .dm-plate'); await wait(p, 900); const f1 = await face(); assert.equal(f1.length, f0.length); f0.forEach((q, i) => q.forEach((v, k) => assert(Math.abs(v - f1[i][k]) <= 1, 'the ' + i + 'th thing on it has not moved'))); await shot(p, 'beside');
  await undo(p); await add(p, { whole: 'dronelab' }); await p.waitForFunction(() => document.querySelectorAll('.wh-unit .dm-plate').length === 2); await wait(p, 1200); await p.locator('.dm-plate').nth(1).scrollIntoViewIfNeeded(); await shot(p, 'two'); const two = await states(p); await part(p, 'Wave, weight y', 0, -20, 1); const now = await states(p); assert.deepEqual(now[0], two[0]); assert.notEqual(now[1].voices[0].y, two[1].voices[0].y);
  assert.deepEqual(errors, []); await p.close();
  // ---- on a phone: nothing goes past its sides, a tap on a part brings it as wide as the page, and there the hand has it
  const q = await room(await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), 'rack:drone-lab', { errors }); await q.waitForSelector('.dm-plate'); await wait(q, 1200); await shot(q, 'phone'); assert(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await add(q, 'EURO LFO'); await q.waitForSelector('.wh-unit .dm-plate'); await wait(q, 900); await shot(q, 'phone-case'); const far = await q.locator('.dm-plate').boundingBox(); assert(far.width < 500, 'the case is seen, ' + far.width);
  const [tx, ty] = await at(q, 540, 400); await q.touchscreen.tap(tx, ty); await wait(q, 700); const near = await q.locator('.dm-plate').boundingBox(); assert(near.width > 1.6 * far.width, 'it comes near: ' + near.width); await shot(q, 'phone-near'); assert(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await q.locator('.wh-name').first().tap(); await wait(q); await shot(q, 'phone-sel'); await settings(q); await shot(q, 'phone-settings'); assert(await q.evaluate(() => { const b = document.querySelector('.rk-all-body'); return b.scrollWidth <= b.clientWidth && document.documentElement.scrollWidth <= innerWidth; }), 'the settings wrap');
  assert.deepEqual(errors, []); console.log('rack drone whole ok');
} finally { await browser.close(); }
