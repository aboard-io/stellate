// A dropdown of more than twelve opens as a menu with a field to find in (ui/kit/plain.js, unfold), its groups as smaller menus. What is
// chosen is the select's, as if it had been chosen there. By a mouse, a finger and the keyboard, on a page and in a room of its own.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch(), /** @type {string[]} */ errors = [];
/** @param {string} place @param {boolean} phone */
async function open(place, phone) {
  const c = await b.newContext(phone ? { viewport: { width: 402, height: 874 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } }), p = await c.newPage();
  p.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
  await p.goto(home(place));
  return p;
}
const LONG = 'select:has(option:nth-of-type(13)), select:has(optgroup)';
try {
  await Promise.all([(async () => {
    const p = await open('#lab:tide/in', false), f = p.frameLocator('iframe'), s = f.locator(LONG).first(), menu = f.locator('.pl-pop'), named = menu.locator('> button');
    await s.click({ timeout: 30000 }); await menu.waitFor();
    assert.equal(await menu.locator('> .pl-find').count(), 1, 'a field to find in');
    assert((await named.count()) < 60, 'the 1,269 places are under their names');
    await menu.locator('> .pl-find').fill('reson'); const hit = named.first(), name = await hit.locator('span').first().textContent(); await hit.click();
    assert.equal(await menu.count(), 0); assert.equal(await s.evaluate((/** @type {HTMLSelectElement} */ e) => e.selectedOptions[0]?.label), name, 'the select has what was chosen');
    await s.focus(); await p.keyboard.press('Enter'); await menu.waitFor(); await p.keyboard.press('Escape'); assert.equal(await menu.count(), 0);
    const short = f.locator('select:not(:has(option:nth-of-type(13)), :has(optgroup))').first(); await short.focus(); await p.keyboard.press('Enter'); assert.equal(await menu.count(), 0, 'a short one is the system\'s');
  })(), (async () => {
    const p = await open('#room:compose/in', true), s = p.locator(LONG).first(), menu = p.locator('.pl-pop');
    await s.tap({ timeout: 30000 }); await menu.waitFor();
    const r = await menu.boundingBox(); assert(r && r.x >= 0 && r.x + r.width <= 402, 'inside the window');
    const other = menu.locator('> button[aria-checked=false]').first(), name = await other.locator('span').first().textContent(); await other.tap();
    await p.waitForFunction((/** @type {string} */ n) => [...document.querySelectorAll('select')].some(e => e.selectedOptions[0]?.label === n), name || '');
  })()]);
  assert.deepEqual(errors, []);
  console.log('ok   a long dropdown is a menu to find in');
} finally { await b.close(); }
