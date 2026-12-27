// The Sextant in a rack (docs/SEXTANT.md): a new sound at one press, a disc laid on others, a slider that says what it did, an envelope by
// its handles, each one step back; and all its settings, as wide as a phone. SHOTS=dir keeps pictures.
//   node tests/browser/run.mjs sextant
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
const shot = (p, n) => DIR && p.screenshot({ path: join(DIR, 'sextant-' + n + '.png') }), wait = (p, ms = 350) => p.waitForTimeout(ms), depth = p => p.evaluate(() => window.S88Doc.history.length), line = p => p.locator('.sx-line').first().textContent();
const state = p => p.evaluate(() => { const R = window.S88RackStudio, d = window.S88Racks.rackAt(window.S88.song, R.state.track).design, x = window.S88Wholes.list(window.S88.song.micro[d].graph).find(x => x.whole.id === 'sextant'); return JSON.parse(JSON.stringify(window.S88RackLabs.sextant.state(x))); });
const undo = async p => { await p.evaluate(() => { window.S88RackStudio.act('undo'); }); await wait(p); };
async function wide() {
  const p = await room(browser, 'rack:sextant', { errors, viewport: { width: 1440, height: 900 } }); await p.waitForSelector('.cl-sextant canvas'); await wait(p, 1200); await shot(p, 'wide'); const s0 = await state(p), d0 = await depth(p); assert.equal(await p.locator('.sx-still').count(), 0);
  await p.locator('.cl-sextant [data-k=new]').click(); await wait(p); const s1 = await state(p); assert.equal(s1.from.family, 'keys'); assert.notDeepEqual(s1.fm, s0.fm); assert.equal(await depth(p), d0 + 1); await undo(p); assert.deepEqual(await state(p), s0);
  // ---- disc 4, taken off 3 and laid on 1 and 2: it bends both, and the algorithm is one's own
  const box = await p.locator('.sx-plate').boundingBox(), P = await p.evaluate(() => { const c = document.querySelector('.sx-plate'); return window.S88SextantFace.stand(window.S88Sextant.PRESETS[0].make(), c.offsetWidth, c.offsetHeight).p; }), k = box.width / await p.locator('.sx-plate').evaluate(e => e.offsetWidth), at = i => [box.x + P[i].x * k, box.y + P[i].y * k];
  await p.mouse.move(...at(3)); await p.mouse.down(); await p.mouse.move(at(0)[0] + 40, at(0)[1] - 60, { steps: 6 }); await wait(p, 150); await p.mouse.up(); await wait(p); const s2 = await state(p); assert(s2.alg.mods[0] & 8 && s2.alg.mods[1] & 8 && !(s2.alg.mods[2] & 8)); assert.equal(await depth(p), d0 + 1); await shot(p, 'laid');
  // ---- a slider is one step however far it goes, says what it did, and stands in its middle again
  const m = await p.locator('[data-k=move-metal]').boundingBox(); await p.mouse.move(m.x + m.width / 2, m.y + m.height / 2); await p.mouse.down(); await p.mouse.move(m.x + m.width * .8, m.y + m.height / 2, { steps: 8 }); await wait(p, 200); await p.mouse.up(); await wait(p); assert.match(await line(p), /ratio .* to /); assert.equal(await depth(p), d0 + 2); assert.equal(await p.locator('[data-k=move-metal]').inputValue(), '0');
  // ---- one operator's envelope, by a handle and by keys
  await p.locator('[data-k=view-2]').click(); await p.locator('.sx-env').focus(); await p.keyboard.press('2'); await p.keyboard.press('ArrowRight'); await wait(p); assert.match(await line(p), /decay|rate/); assert.equal(await depth(p), d0 + 3); await p.locator('[data-k=ratio-up]').click(); await wait(p); assert.equal(await depth(p), d0 + 4);
  for (let i = 0; i < 4; ++i) await undo(p); assert.deepEqual(await state(p), s0); await p.close();
}
async function phone() {
  const q = await room(await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), 'rack:sextant', { errors }); await q.waitForSelector('.cl-sextant canvas'); await wait(q, 1000); assert(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await shot(q, 'phone');
  if (!await q.locator('[data-rk-act=settings]:visible').count()) await q.locator('[data-rk-act=more]:visible').first().click(); await q.locator('[data-rk-act=settings]:visible').first().click(); await q.waitForSelector('.rk-all[open] .sx canvas'); await wait(q, 600); await shot(q, 'phone-settings'); const s0 = await state(q); await q.locator('.sx-page [data-k=kind-bells]').tap(); await wait(q, 500); assert.equal((await state(q)).from.family, 'bells'); assert.notDeepEqual(await state(q), s0);
  const small = await q.evaluate(() => { const b = document.querySelector('.rk-all-body'); return b.scrollWidth > b.clientWidth ? ['it does not wrap'] : [...b.querySelectorAll('button, select, input')].filter(e => e.offsetParent && e.offsetHeight < 44).map(e => e.dataset.k + ' ' + e.offsetHeight); }); assert.deepEqual(small, []); await q.close();
}
try { await Promise.all([wide(), phone()]); assert.deepEqual(errors, []); console.log('sextant ok'); } finally { await browser.close(); }
