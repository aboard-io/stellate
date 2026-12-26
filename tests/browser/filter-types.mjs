// The type of a filter is on its line, always in sight, and is chosen in a window with a picture of each: on a track, as a second
// filter, on a drum and in the effect Multimode, with the mouse, by a finger and by keys. All that is tried is one Undo.
//   node tests/browser/run.mjs filter-types
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const b = await chromium.launch(), errors = [];
const open = async phone => {
  const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home('#song')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => window.S88Surface.visit('t3.sound', 0)); await p.waitForSelector('[data-k="tracks.3.patch.filter"]');
  return p;
};
const patch = (p, k) => p.evaluate(k => window.S88.song.tracks[3].patch[k], k), settle = p => p.waitForTimeout(80);
/** what is wider than its place, or stands out of the window */
const cut = p => p.evaluate(() => [...document.querySelectorAll('.sb-tile b, .sb-tile small, .sb-tile, .sb-side .rg b, .sb-side .rg output, .sb-chain b')].filter(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || r.right > innerWidth + 1 || r.left < -1; }).map(e => e.textContent));

for (const phone of [false, true]) {
  const p = await open(phone), press = s => (phone ? p.tap(s) : p.click(s)), was = await patch(p, 'filter');
  assert.equal((await p.textContent('[data-k="tracks.3.patch.filter"]')).trim(), 'Low 12', 'the type is said on the line');
  await press('[data-k="tracks.3.patch.filter"]');
  const kinds = await p.evaluate(() => window.S88.FILTERS.length); assert.equal(await p.locator('.sb-tile').count(), kinds);
  assert.deepEqual(await cut(p), [], 'nothing is cut');
  for (let n = kinds - 1; n >= 0; --n) {
    await press(`[data-k="filtertype:${n}"]`); await settle(p);
    assert.equal(await patch(p, 'filter'), n);
    const seen = await p.evaluate(() => ({ sent: JSON.parse(window.S88.songForEngine()).tracks[3].patch.filter, on: document.querySelector('.sb-tile[aria-checked=true]').dataset.k, line: document.querySelector('[data-k="tracks.3.patch.filter"]').textContent.trim(), name: document.querySelector('.sb-say b').textContent, shape: [...document.querySelectorAll('.sb-side [data-k$=fshape]')].length }));
    assert.equal(seen.sent, n, 'the engine is told'); assert.equal(seen.on, 'filtertype:' + n); assert.equal(seen.line, seen.name, 'the line follows');
    assert.equal(seen.shape, await p.evaluate(n => window.S88.filterUses(n, 'shape') ? 1 : 0, n), 'its own setting, where it has one');
    if (n % 9 === 0) assert.deepEqual(await cut(p), [], 'nothing is cut with ' + seen.name);
  }
  await p.evaluate(() => window.S88C.exec('edit.undo')); await settle(p);
  assert.equal(await patch(p, 'filter'), was, 'all that was tried is one step');
  await press('[data-k="filterbox.1"]'); await settle(p); await press('[data-k="filtertype:5"]'); await settle(p); assert.equal(await patch(p, 'filter2'), 5, 'a second filter');
  if (!phone) {
    await p.focus('[data-k="filtertype:5"]'); await p.keyboard.press('ArrowRight'); await settle(p); assert.equal(await patch(p, 'filter2'), 10, 'an arrow goes to the next one');
    const dot = await p.locator('.sb-big i').boundingBox(), cutoff = await patch(p, 'cut2'); await p.mouse.move(dot.x + 5, dot.y + 5); await p.mouse.down(); await p.mouse.move(dot.x + 65, dot.y - 25, { steps: 4 }); await p.mouse.up(); await settle(p);
    assert.ok(await patch(p, 'cut2') > cutoff + 10, 'the point on the picture is dragged');
    await p.keyboard.press('Escape'); assert.equal(await p.locator('.sb').count(), 0);
    // a drum
    await p.evaluate(() => { window.S88Daw.ui.pad = 1; window.S88Surface.visit('t0.sound', 0); }); await p.click('[data-k="tracks.0.kit.1.filter"]'); await p.click('[data-k="filtertype:4"]'); await settle(p);
    assert.equal(await p.evaluate(() => window.S88.song.tracks[0].kit[1].filter), 4); assert.notEqual(await p.evaluate(() => window.S88.song.tracks[0].kit[0].filter), 4, 'that drum alone');
    await p.click('[data-k="filtertype:12"]'); await settle(p); assert.equal(await p.locator('.sb-side [data-k="tracks.0.kit.1.fshape"]').count(), 1, 'its own setting'); await p.keyboard.press('Escape');
    // the effect
    await p.evaluate(() => { window.S88C.exec('insert.add', { t: 3, type: 'MULTIMODE' }); window.S88Surface.visit('t3.sound', 0); }); await p.click('.sb-card .sb-kind'); assert.equal(await p.locator('.sb-tile').count(), kinds - 1, 'an effect is not Off: it has its own switch');
    await p.click('[data-k="filtertype:24"]'); await settle(p); assert.equal(await p.evaluate(() => window.S88.song.tracks[3].inserts.at(-1).mode), 23);
  }
  await p.close();
}
assert.deepEqual(errors, []);
await b.close();
console.log('filter types: every type, on a track, a drum and an effect, wide and on a phone');
