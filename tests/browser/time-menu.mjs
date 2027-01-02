// On a phone a press on the time opens the tempo, and what else sets the time (ui/daw.js, timeMenu).
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';
/** @typedef {Window & { S88?: { song: { bpm: number, meter?: { num: number } } }, S88C?: { exec(id: string, args: object): unknown } }} PageWindow */
const b = await chromium.launch(), /** @type {string[]} */ errors = [];
try {
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }), p = await c.newPage();
  p.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
  await p.goto(home('#song')); await whole(p);
  const time = p.locator('.bar [data-k=time-menu]'), box = await time.boundingBox();
  assert(box.width >= 44 && box.height >= 44, 'large enough for a finger');
  assert.equal(await time.locator('b').textContent(), await p.evaluate(() => {
    /** @type {PageWindow} */ const w = window; return String(w.S88?.song.bpm); }), 'the tempo is under the time');
  const at = (/** @type {string} */ k) => p.locator('.bar [data-k=' + k + ']').evaluate((/** @type {HTMLElement} */ e) => { const r = e.getBoundingClientRect(), i = e.firstElementChild?.getBoundingClientRect(); if (!i) throw new Error('an empty button'); return { l: r.left, r: r.right, il: i.left, ir: i.right, out: document.elementFromPoint(e.dataset.k === 'record' ? r.left - 8 : r.right + 8, r.top + 20) === e }; });
  const rec = await at('record'), loop = await at('loop');
  assert(loop.il - rec.ir < 24, 'Loop stands by Record: ' + (loop.il - rec.ir)); assert(rec.out && loop.out, 'and both are as wide for a finger as before');
  await p.evaluate(() => {
    /** @type {PageWindow} */ const w = window; if (!w.S88C) throw new Error('no commands'); return w.S88C.exec('transport.play', { on: true }); }); await p.waitForTimeout(700); // (also while it plays: the time moves)
  await time.tap();
  await p.locator('.pl-pop .tempos').waitFor();
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  const line = p.locator('.pl-pop [data-k=bpm], .pl-pop [data-song=bpm]').first(); await line.focus(); await p.keyboard.press('ArrowUp');
  const now = await p.evaluate(() => {
    /** @type {PageWindow} */ const w = window; return w.S88?.song.bpm; });
  await p.waitForFunction((/** @type {number | undefined} */ v) => document.querySelector('.bar [data-k=time-menu] b')?.textContent === String(v), now);
  const pop = await p.locator('.pl-pop').boundingBox(); assert(pop.x >= 0 && pop.x + pop.width <= 402, 'inside the window');
  for (const name of ['Time signature', 'Key and scale', 'Metronome', 'Back to start']) assert.equal(await p.locator('.pl-pop').getByText(name, { exact: true }).count(), 1, name);
  await p.locator('.pl-pop').getByText('Time signature', { exact: true }).tap();
  await p.locator('.pl-pop').getByText('3/4', { exact: false }).first().tap();
  await p.waitForFunction(() => {
    /** @type {PageWindow} */ const w = window; return w.S88?.song.meter?.num === 3; });
  assert.deepEqual(errors, []); console.log('the time opens the tempo, the time signature, the key and the metronome');
} finally { await b.close(); }
