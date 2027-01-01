// THE STAGE IN THE MIXER (ui/daw-stage.js): a drag places a sound and is its pan and its depth, and one step of undo; the pan of
// the strip moves it on the stage; taken under the floor it is off; what an LFO moves is seen moving; a phone has nothing past its edge.
//   node tests/browser/run.mjs stage            PICTURES=1: also the pictures of docs/bandstand/
import assert from 'node:assert/strict';
import { chromium, home, root } from './site.mjs';

const browser = await chromium.launch(), errors = [];
async function open(width, height, touch) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: process.env.PICTURES ? 2 : 1 }), page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(home()); await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await page.evaluate(() => window.S88Surface.visit('song', 0)); await page.waitForTimeout(400);
  await page.evaluate(() => { const U = window.S88Daw.ui; U.tab = 'mix'; U.t = 2; U.shut = false; window.S88Daw.paint(); });
  await page.locator('[data-k="mx.stage"]').click(); await page.waitForSelector('.sg-floor');
  return page;
}
const place = (page, t) => page.evaluate(t => { const q = window.S88.song.tracks[t]; return [q.pan || 0, q.depth ?? null]; }, t), undo = page => page.evaluate(() => { window.S88C.exec('edit.undo'); window.S88Daw.paint(); });
const picture = async (page, name, clip) => { if (process.env.PICTURES) await page.screenshot({ path: `${root}docs/bandstand/${name}.jpg`, type: 'jpeg', quality: 50, clip }); };
const settle = page => page.waitForTimeout(150); // (the page is drawn again in the next frame)
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
/** where a thing is. A page that is just being drawn again has no box for it */
async function boxOf(page, at) {
  for (let i = 0; i < 40; ++i) { const b = await page.locator(at).boundingBox(); if (b) return b; await settle(page); }
  throw Error('not there: ' + at);
}
/** the hand takes one and lets go of it at a place on the floor, 0 to 1 */
async function carry(page, from, x, y, held) {
  await page.evaluate(() => { const e = document.querySelector('.mxwrap'); if (e) e.scrollTop = 0; }); // (the box is above the strips)
  await settle(page);
  const a = await boxOf(page, from), f = await boxOf(page, '.sg-floor');
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move(f.x + f.width * x, f.y + f.height * (1 - y), { steps: 8 }); await held?.(); await page.mouse.up(); await page.waitForTimeout(150);
}
try {
  let page = await open(1440, 900, false);
  await page.evaluate(() => { window.S88C.exec('stage.preset', { id: 'orchestra' }); window.S88Daw.paint(); });
  const was = await place(page, 2);

  // a drag is a place: left and right is the pan of the strip, and both are one step
  let live = ''; const strip = page.locator('[data-k="mxpant2"]');
  await carry(page, '[data-k="stage.t2"]', 0.8, 0.8, async () => { live = await strip.getAttribute('aria-valuenow'); });
  const now = await place(page, 2); near(now[0], 60, 8, 'pan'); near(now[1], 80, 8, 'depth');
  assert.equal(await strip.getAttribute('aria-valuenow'), String(now[0]), 'the strip says the same'); assert.equal(live, String(now[0]), 'and while it is held');
  assert.equal(await page.locator('.mxst .panr .rg-pic').count() > 0, true, 'the strip says that its pan is a place on the stage');
  await undo(page); assert.deepEqual(await place(page, 2), was);

  // the pan that is turned elsewhere moves it here
  await page.evaluate(() => { window.S88C.exec('track.pan', { t: 2, value: -70 }); window.S88Daw.paint(); });
  await settle(page);
  assert.equal(await page.locator('[data-k="stage.t2"]').getAttribute('aria-valuenow'), '-70');
  { await strip.scrollIntoViewIfNeeded(); const b = await strip.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 20, b.y + b.height / 2, { steps: 4 });
    const both = [await strip.getAttribute('aria-valuenow'), await page.locator('[data-k="stage.t2"]').getAttribute('aria-valuenow')]; await page.mouse.up(); await undo(page); await settle(page);
    assert.notEqual(both[0], '-70'); assert.equal(both[0], both[1], 'the place goes with the pan that is held'); }
  // the arrow keys, and off the stage and on again
  await page.locator('[data-k="stage.t2"]').focus(); await page.keyboard.press('ArrowRight'); await settle(page); await page.keyboard.press('ArrowUp'); await settle(page);
  assert.deepEqual(await place(page, 2), [-65, was[1] + 5]); await undo(page); await settle(page);
  { const f = await boxOf(page, '.sg-floor'), w = await boxOf(page, '.sg-wings'); await carry(page, '[data-k="stage.t2"]', 0.5, (f.y + f.height - (w.y + w.height / 2)) / f.height); } assert.equal((await place(page, 2))[1], null, 'off the stage');
  await carry(page, '[data-k="stage.wing.t2"]', 0.3, 0.5); near((await place(page, 2))[0], -40, 6, 'pan from the wings'); near((await place(page, 2))[1], 50, 6, 'depth from the wings');

  // an LFO on both: its reach stays and it goes
  await page.evaluate(() => { const V = window.S88Movers; for (const [k, i] of [['pan', 0], ['depth', 1]]) V.wire(V.at('tracks.2.' + k, { t: 2, pad: 0 }), V.LFOS[i]); window.S88Daw.paint(); });
  await page.waitForTimeout(300);
  const at = () => page.locator('.sg-now').evaluate(e => e.style.transform), far = () => page.locator('.sg-far').getAttribute('style');
  const one = [await at(), await far()]; await page.waitForTimeout(400); const two = [await at(), await far()];
  assert.notEqual(one[0], two[0], 'it goes'); assert.equal(one[1], two[1], 'its reach stays');
  assert.ok(await page.locator('.sg-far').evaluate(e => e.clientWidth > 30 && e.clientHeight > 30), 'a reach both ways');
  assert.ok(await page.locator('[data-k="mx.stage"] svg').evaluate(e => { const a = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return a.width > 10 && a.left >= b.left && a.right <= b.right; }), 'the switch shows its sign');
  await picture(page, 'mixer-1440', { x: 252, y: 462, width: 1188, height: 438 });
  // one hand on an LFO's chip can put it on a setting of the stage: it is a control like the others
  assert.ok(await page.evaluate(() => !!window.S88Movers.at('stage.size', { t: 2, pad: 0 })));
  // a drum of the chosen kit has a place of its own
  await page.evaluate(() => { window.S88Daw.ui.t = 0; window.S88Daw.paint(); }); await page.waitForTimeout(200);
  await carry(page, '[data-k="stage.wing.t0.4"]', 0.2, 0.7);
  assert.equal(await page.evaluate(() => window.S88.song.tracks[0].kit.filter(p => p?.strip?.depth != null).length), 1); assert.equal(await page.locator('.sg-m.drum').count(), 1);
  await page.close();

  page = await open(390, 844, true);
  await page.evaluate(() => { window.S88C.exec('stage.preset', { id: 'quartet' }); window.S88Daw.paint(); }); await page.waitForTimeout(200);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.sg *')].every(e => e.getBoundingClientRect().right <= innerWidth + 1)), 'nothing past the edge');
  const least = await page.locator('.sg :is(button, [role=slider])').evaluateAll(l => Math.min(...l.map(e => e.getBoundingClientRect().height))); assert.ok(least >= 44.5, 'under a finger: ' + least);
  await picture(page, 'phone-390');
  assert.deepEqual(errors, []); console.log('stage: ok');
} finally { await browser.close(); }
