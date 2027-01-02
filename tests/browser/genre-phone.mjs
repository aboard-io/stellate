// Playground and Genre Studio on a phone: a way to them from the song's menu and the first page, a map that is large, two fingers on it,
// and nothing that goes sideways.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';
/** @typedef {Window & { S88App?: { field: { view(): { genre?: string, blend?: { from: string } }[] } }, S88Start?: { show(): void } }} PageWindow */
const b = await chromium.launch(), /** @type {string[]} */ errors = [];
try {
  const c = await b.newContext({ viewport: { width: 402, height: 778 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await c.newPage();
  p.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
  await p.goto(home('#song')); await whole(p);
  const shot = (/** @type {string} */ n) => process.env.SHOT && p.screenshot({ path: process.env.SHOT + n + '.png' });
  const room = async () => { const el = await p.waitForSelector('.room iframe'); const f = await el.contentFrame(); return f; };
  await p.locator('.bar [data-k=song]').tap(); await p.locator('.pl-pop').getByText('New', { exact: true }).tap(); await p.getByText('Playground', { exact: true }).tap();
  let f = await room(); await f.waitForSelector('.pf-surface canvas', { timeout: 40000 }); await p.waitForTimeout(1500); await shot('playground');
  const box = await f.locator('.pf-surface').boundingBox();
  assert(box.height >= 300, 'the map is large: ' + box.height);
  const at = () => f.evaluate(() => [...document.querySelectorAll('.pf-scale button, .pf-hint')].map(e => { const r = e.getBoundingClientRect(); const q = document.createRange(); q.selectNodeContents(e); const t = q.getBoundingClientRect(); return [r.left, Math.max(r.right, t.right), r.top, r.bottom]; }));
  /** @type {[number, number, number, number][]} */ const seen = await at();
  const [hint, ...zoom] = seen.sort((a, z) => a[0] - z[0]); assert(hint); assert(zoom.every(z => z[0] >= hint[1]), 'the zoom stands beside the hint');
  // two fingers, through the browser's own touches
  const cdp = await c.newCDPSession(p), x = box.x + box.width / 2, y = box.y + box.height / 2, touch = (/** @type {string} */ type, /** @type {number} */ d = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }] });
  const places = () => f.evaluate(() => {
    /** @type {PageWindow} */ const w = window; if (!w.S88App) throw new Error('no app'); return w.S88App.field.view().map(s => s.genre ?? s.blend?.from).join(); });
  const pic = () => f.evaluate(() => { const map = document.querySelector('.pf-surface canvas'); if (!(map instanceof HTMLCanvasElement)) throw new Error('no map'); return map.toDataURL().length; }), was = await pic(), seats = await places();
  await touch('touchStart', 30); for (let d = 40; d <= 130; d += 15) { await touch('touchMove', d); await p.waitForTimeout(30); } await touch('touchEnd');
  await p.waitForTimeout(500); await shot('pinched');
  assert.notEqual(await pic(), was, 'two fingers spread the map'); assert.equal(await places(), seats, 'and move nobody');
  const sideways = () => f.evaluate(() => [...document.querySelectorAll('.pf *, .gs-editor > *, .gs-banks, .gs-pages, .gs-monitor, .gs-landing *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 2 && !e.closest('.gs-pan,.gs-grid')); }).map(e => e.className));
  assert.deepEqual(await sideways(), []);
  await p.evaluate(() => {
    /** @type {PageWindow} */ const w = window; if (!w.S88Start) throw new Error('no start page'); w.S88Start.show(); }); await p.locator('.start-switch').getByText('Compose').tap(); await shot('start');
  await p.locator('.start-choice').getByText('Genre studio', { exact: true }).tap();
  await p.waitForFunction(() => location.hash.includes('genre-studio')); f = await room(); await f.getByText('Edit genre').waitFor({ timeout: 40000 }); await shot('studio');
  const play = await f.locator('.pg-entry button').evaluate((/** @type {Element} */ e) => e.scrollWidth - e.clientWidth); assert(play <= 1, 'the button shows its whole name');
  await f.getByText('Edit genre').tap(); await f.waitForSelector('.gs-banks button'); await p.waitForTimeout(800); await shot('editor');
  assert.deepEqual(await sideways(), []);
  assert.deepEqual(errors, []); console.log('the genre tools are at hand on a phone, with a large map');
} finally { await b.close(); }
