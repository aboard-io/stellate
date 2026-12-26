// Orrery's glass by hand (ui/kit/classics/orrery.js), on a desk and a phone: a body taken in and out is its speed and round is its
// depth, a bead along its thread is how far it moves a thing, and the panel's own knobs go with each while it is held. One
// step of undo, nothing made again, the body under the finger as the song plays, all of it by key, and back to the start.
//   node tests/browser/orrery-glass.mjs      SHOTS=folder keeps pictures
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
for (const [size, width, height] of [['desk', 1280, 900], ['phone', 390, 844]]) {
  const errors = [], context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: shots ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 });
  const p = await room(context, 'rack:orrery', { errors }), page = p.page, near = (a, b, by, what) => assert(Math.abs(a - b) <= by, `${size}: ${what}: ${a}, not ${b}`);
  await p.waitForSelector('.or-grip'); await page.waitForTimeout(3200); await p.locator('.or-glass').scrollIntoViewIfNeeded(); await page.waitForTimeout(200);
  const val = k => p.evaluate(k => { const q = S88Hosts.params(S88.song, S88RackStudio.state.track).find(x => x.node === 'orrery.i_' + k); return q.value / q.scale; }, k);
  const knob = k => p.evaluate(k => +document.querySelector(`[data-rk-node="orrery.i_${k}"]`).getAttribute('aria-valuenow'), k);
  const depth = () => p.evaluate(() => S88Doc.history.length), undo = () => p.evaluate(() => S88Doc.undo()), at = async sel => { const b = await p.locator(sel + ' .or-ring').boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const shot = async n => { if (shots) await page.screenshot({ path: join(shots, `orrery-${n}-${width}.png`) }); };
  /** taken from where it is, by steps, with what was seen on every frame */
  const pull = async (sel, to, name) => {
    const a = await at(sel); await page.mouse.move(a.x, a.y); await page.mouse.down();
    await p.evaluate(() => { const box = document.querySelector('.cl-face'), W = window.seen = { made: 0, frames: 0, slow: 0, last: performance.now(), on: true }; W.eye = new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1) { ++W.made; W.what = m.target.className?.baseVal ?? m.target.className; } }); W.eye.observe(document.querySelector('.rk-page') || document.body, { childList: true, subtree: true }); W.box = box; (function f() { const t = performance.now(); if (W.on) { ++W.frames; W.slow = Math.max(W.slow, t - W.last); W.last = t; if (!box.isConnected || +getComputedStyle(box).opacity < 1 || !box.getBoundingClientRect().width) W.gone = 1; requestAnimationFrame(f); } })(); });
    for (let i = 1; i <= 16; ++i) { await page.mouse.move(a.x + (to.x - a.x) * i / 16, a.y + (to.y - a.y) * i / 16); await page.waitForTimeout(16); }
    await page.waitForTimeout(60); if (name) await shot(name); const seen = await p.evaluate(() => { const W = window.seen; W.on = false; W.eye.disconnect(); return { made: W.made, frames: W.frames, slow: Math.round(W.slow), gone: W.gone, what: W.what }; });
    return { seen, now: await at(sel) };
  };
  const glass = await p.locator('.or-glass').boundingBox(), sun = { x: glass.x + glass.width / 2, y: glass.y + glass.height / 2 }, unit = glass.width / 344;
  const lfo = '[data-or="planets"] [data-i="8"]', still = r => { assert.equal(r.seen.made, 0, size + ' nothing made again: ' + r.seen.what); assert(!r.seen.gone, size + ' the panel stayed'); };
  // a finger's reach, on a phone too
  const big = await p.locator(lfo + ' .or-reach').boundingBox(); assert(big.width >= 44, size + ' something to take hold of: ' + big.width);
  // ---- in to the sun along its own line: faster, and no deeper; its knob goes with it
  await page.mouse.click((await at(lfo)).x, (await at(lfo)).y); await page.waitForTimeout(100); assert.equal(await p.locator('[data-or-mover="8"]').getAttribute('aria-pressed'), 'true', size + ' in the hand');
  const rate = await val('lfo3_rate'), deep = await val('lfo3_depth'), d = await depth(), from = await at(lfo), k = 0.62, to = { x: sun.x + (from.x - sun.x) * k, y: sun.y + (from.y - sun.y) * k };
  let r = await pull(lfo, to, 'speed'); still(r); console.log(size, 'speed', r.seen);
  assert(await val('lfo3_rate') > rate * 4, size + ' faster'); near(await val('lfo3_depth'), deep, 0.001, 'as deep'); near(await knob('lfo3_rate'), await val('lfo3_rate'), 0.02 * await val('lfo3_rate'), 'the knob went too');
  assert(Math.hypot(r.now.x - to.x, r.now.y - to.y) < 4 * unit + 1, size + ' under the finger'); assert.match(await p.locator('.or-tag').textContent(), /Hz/); assert(await p.locator('.or-tag').isVisible());
  await page.mouse.up(); assert.equal(await depth(), d + 1, size + ' one step'); await undo(); await page.waitForTimeout(120); near(await val('lfo3_rate'), rate, rate * 0.001, 'undone'); near((await at(lfo)).x, from.x, 1, 'and back where it was');
  // ---- round its orbit: less deep, and no faster
  const v = { x: from.x - sun.x, y: from.y - sun.y }; r = await pull(lfo, { x: sun.x + v.x * Math.cos(-0.5) - v.y * Math.sin(-0.5), y: sun.y + v.x * Math.sin(-0.5) + v.y * Math.cos(-0.5) }, 'depth');
  still(r); assert(await val('lfo3_depth') < deep - 0.12, size + ' less deep: ' + await val('lfo3_depth')); assert(Math.abs(Math.log(await val('lfo3_rate') / rate)) < 0.25, size + ' as fast'); await page.mouse.up(); await undo(); await page.waitForTimeout(100);
  // ---- an envelope keeps its shape as it gets longer
  const env = '[data-or="planets"] [data-i="3"]', e0 = await at(env), times = async () => [await val('env3_attack'), await val('env3_decay'), await val('env3_release')], t0 = await times();
  r = await pull(env, { x: sun.x + (e0.x - sun.x) * 0.8, y: sun.y + (e0.y - sun.y) * 0.8 }, 'envelope'); still(r); const t1 = await times(); assert(t1[1] < t0[1] * 0.7, size + ' shorter'); near(t1[2] / t1[1], t0[2] / t0[1], 0.03 * t0[2] / t0[1], 'the same shape'); near(await knob('env3_decay'), t1[1], 0.02 * t1[1], 'its slider'); await page.mouse.up(); await undo(); await page.waitForTimeout(100);
  // ---- a bead on a thread, and the filter's own knob with the one for env 1
  const bead = '[data-or-thread="env_cut-1-10"]', b0 = await at(bead), env1 = await at('[data-or="planets"] [data-i="1"]'), was = await val('env_cut');
  r = await pull(bead, { x: b0.x + (env1.x - b0.x) * 0.5, y: b0.y + (env1.y - b0.y) * 0.5 }, 'thread'); still(r); assert(await val('env_cut') < was - 0.3, size + ' the other way'); near(await knob('env_cut'), 100 * await val('env_cut'), 1.01, 'its knob'); await page.mouse.up(); assert.equal(await depth(), d + 1); await undo(); await page.waitForTimeout(100);
  // ---- the other way: its knob turned brings the body, in place, while it is turned
  await page.mouse.click((await at(lfo)).x, (await at(lfo)).y); await page.waitForTimeout(100); const el = await p.locator(lfo).elementHandle(), hit = p.locator('[data-rk-node="orrery.i_lfo3_rate"] .pt-hit'); await hit.scrollIntoViewIfNeeded(); const h = await hit.boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(h.x + h.width / 2, h.y - 30, { steps: 8 }); await page.waitForTimeout(150);
  const says = Number((await el.evaluate(e => e.isConnected ? e.getAttribute('aria-valuetext') : '0')).split(' ')[0]); assert(says > rate * 1.2, size + ' it went with the knob: ' + says); await page.mouse.up(); await page.waitForTimeout(700); assert(await el.evaluate(e => e.isConnected), size + ' the same body'); await undo(); await page.waitForTimeout(200); await p.locator('.or-glass').scrollIntoViewIfNeeded(); await page.waitForTimeout(100);
  // ---- by key, finely, and home
  await p.locator(lfo).focus(); await page.keyboard.press('ArrowUp'); assert(await val('lfo3_rate') > rate * 1.05); const one = await val('lfo3_rate'); await page.keyboard.press('Shift+ArrowUp'); const two = await val('lfo3_rate'); assert(two > one && two < one * 1.02, size + ' finely'); await page.keyboard.press('ArrowLeft'); near(await val('lfo3_depth'), deep - 0.01, 0.0011, 'a little less deep');
  await page.keyboard.press('Home'); near(await val('lfo3_rate'), rate, rate * 0.01, 'home'); near(await val('lfo3_depth'), deep, 0.001, 'home'); await page.keyboard.press('ArrowUp'); const q = await at(lfo); await page.mouse.dblclick(q.x, q.y); near(await val('lfo3_rate'), rate, rate * 0.01, 'pressed twice');
  // ---- as it plays: under the finger all the way, and where it was put when let go
  await p.evaluate(() => S88SplHome.act({ do: 'toggle_play' })); await page.waitForTimeout(800); const lies = await p.locator('.or-glass').boundingBox(); to.x += lies.x - glass.x; to.y += lies.y - glass.y; /* (the page may have scrolled) */ r = await pull(lfo, to, 'plays'); still(r); console.log(size, 'as it plays', r.seen); assert(Math.hypot(r.now.x - to.x, r.now.y - to.y) < 4 * unit + 1, size + ' under the finger'); await page.mouse.up(); await page.waitForTimeout(400); const after = await at(lfo); near(after.x, r.now.x, 1, 'it stays'); near(after.y, r.now.y, 1, 'it stays'); await p.evaluate(() => S88.stop());
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.or-grip')].filter(e => !e.getAttribute('aria-label') || !e.getAttribute('aria-valuetext') || e.getAttribute('role') !== 'slider').length), 0); assert.deepEqual(await p.evaluate(() => [...window.S88L10n.missing.keys()].filter(k => /orrery/.test(k))), []);
  await p.locator('.or-glass').scrollIntoViewIfNeeded(); await shot('glass'); assert.deepEqual(errors, []); await context.close();
}
await browser.close(); console.log('orrery glass ok');
