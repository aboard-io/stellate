// What stands over the 3D Room: the view that says it is loading, which is there at once, goes when the Room is drawn and says so
// when it will not come; and its buttons, which stand in two bars, clear of each other and as big as a finger on a phone.
//   SHOTS=folder   pictures of each
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { held, whole } from './room.mjs';

/** @typedef {Window & {
 *   S88Surface?: { visit(id: string, at: number): unknown },
 *   S88Table?: { page: { room: { state: { shown: boolean } }, choose(id: string, on: boolean): void, stand: { offersLock(slot: number): boolean } } },
 *   S88App?: { tabletop(): { things: { kind: string, slot: number }[] } },
 *   S88C?: { exec(id: string, args: object): unknown } }} PageWindow */
/** @typedef {{ k: string, x: number, y: number, r: number, b: number, style: string, w: number, h: number }} Button */
/** @typedef {{ abort(): Promise<void>, continue(): Promise<void> }} Route */
/** @type {[number, number][]} */
const SIZES = [[402, 874], [1440, 900]];

const browser = await chromium.launch({ args: process.platform === 'darwin' ? ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const /** @type {string[]} */ errors = [], shots = process.env.SHOTS;
try {
  for (const [width, height] of SIZES) {
    const phone = width < 700, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
    const shot = (/** @type {string} */ name) => shots && page.screenshot({ path: `${shots}/${name}-${width}.png` });
    page.on('pageerror', (/** @type {Error} */ e) => errors.push(String(e.stack || e.message).slice(0, 400)));
    await page.goto(home()); await whole(page);

    // ---- it will not come: it says so, and asks for it again
    const wait = page.locator('.coming-in');
    await page.route(/table\/page\.js/, (/** @type {Route} */ r) => r.abort());
    await page.evaluate(() => {
      /** @type {PageWindow} */ const w = window; if (!w.S88Surface) throw new Error('no surface'); w.S88Surface.visit('room/in', 0); });
    await page.waitForFunction(() => document.querySelector('.coming-in.failed'));
    assert.match(await wait.textContent(), /did not load/); assert.equal(await page.locator('.coming-in .string').isVisible(), false);
    await shot('failed');

    // ---- it is slow: the view is there before anything of it, and a part of the string is stopped as files come
    let go = () => {}; const gate = new Promise(r => { go = () => r(undefined); });
    await page.unroute(/table\/page\.js/); await page.route(/table\/page\.js/, async (/** @type {Route} */ r) => { await gate; await r.continue(); });
    await wait.getByRole('button').click();
    assert.equal(await wait.getAttribute('role'), 'status'); assert.match(await wait.textContent(), /Loading the Room/);
    await page.waitForFunction(() => Number(document.querySelector('.coming-in [role=progressbar]')?.getAttribute('aria-valuenow')) > 60);
    const over = await wait.evaluate((/** @type {Element} */ e) => { const a = e.getBoundingClientRect(), b = e.closest('.room')?.getBoundingClientRect(); if (!b) throw new Error('not in a room'); return a.width === b.width && a.height === b.height && e.contains(document.elementFromPoint(a.x + a.width / 2, a.y + 40)); });
    assert(over, 'it covers the Room'); await page.waitForTimeout(400); await shot('loading');
    go(); const p = held(page, 'room'); await p.ready();
    await wait.waitFor({ state: 'detached', timeout: 60000 });
    assert(await p.evaluate(() => {
      /** @type {PageWindow} */ const w = window; return w.S88Table?.page.room.state.shown; }), 'and goes when the Room is drawn');

    // ---- the buttons
    const clear = async (/** @type {string} */ name, least = phone ? 44 : 32) => {
      await p.waitForTimeout(500); await shot(name);
      /** @type {Button[]} */
      const l = await p.evaluate(() => [...document.querySelectorAll('.rh-root button, .rh-root .tb-pin')].filter(e => e.checkVisibility() && !e.closest('.rh-a11y, .rh-scribble')) // (the strip of a wide console goes sideways under the finger)
        .map(e => { const r = e.getBoundingClientRect(), sign = e.closest('.rh-sign, .tb-tray button'); if (!(e instanceof HTMLElement) || !sign) throw new Error('a button with no sign: ' + e.className); return { k: e.dataset.hud || e.dataset.k || e.className, x: r.left, y: r.top, r: r.right, b: r.bottom, style: getComputedStyle(sign).backgroundColor, w: innerWidth, h: innerHeight }; }));
      for (const [i, a] of l.entries()) {
        assert(a.r - a.x >= least - 0.5 && a.b - a.y >= least - 0.5, `${name} ${width}: ${a.k} is ${a.r - a.x} x ${a.b - a.y}`);
        assert(a.x >= 0 && a.y >= 0 && a.r <= a.w && a.b <= a.h, `${name} ${width}: ${a.k} is inside the window`);
        for (const b of l.slice(0, i)) assert(a.x >= b.r - 0.5 || b.x >= a.r - 0.5 || a.y >= b.b - 0.5 || b.y >= a.b - 0.5, `${name} ${width}: ${a.k} lies on ${b.k}`);
      }
      assert.equal(new Set(l.map(a => a.style)).size, 1, `${name} ${width}: one look`);
      return l;
    };
    await p.evaluate(() => {
      /** @type {PageWindow} */ const w = window; if (!w.S88Table) throw new Error('no Room'); w.S88Table.page.choose('', true); });
    const rows = (/** @type {Button[]} */ l) => new Set(l.map(a => Math.round(a.y))).size;
    assert.equal(rows(await clear('room')), 2, 'two bars');
    await p.evaluate(() => {
      /** @type {PageWindow} */ const w = window; if (!w.S88App || !w.S88C || !w.S88Table) throw new Error('no Room');
      if (!w.S88App.tabletop().things.some(t => t.kind === 'desk')) w.S88C.exec('room.add', { kind: 'desk' });
      const desk = w.S88App.tabletop().things.find(t => t.kind === 'desk'); if (!desk) throw new Error('no desk');
      w.S88Table.page.choose('g' + desk.slot, true);
    });
    const desk = await clear('desk');
    // (the name of any thing that is chosen, and a lock where it has one)
    assert(await p.locator('.rh-lock-chip').isVisible());
    assert(desk.some(a => a.k === 'room-lock-chip')); assert.equal(rows(desk), 2, 'what is chosen is in them');
    await p.evaluate(() => {
      /** @type {PageWindow} */ const w = window; if (!w.S88App || !w.S88Table) throw new Error('no Room'); const P = w.S88Table.page, plain = w.S88App.tabletop().things.find(t => !P.stand.offersLock(t.slot)); if (!plain) throw new Error('every thing has a lock'); P.choose('g' + plain.slot, true); });
    await clear('plain'); assert((await p.locator('.rh-lock-chip').innerText()).trim()); assert.equal(await p.locator('.rh-lock-chip button:visible').count(), 0);
    await p.evaluate(() => {
      /** @type {PageWindow} */ const w = window, desk = w.S88App?.tabletop().things.find(t => t.kind === 'desk'); if (!w.S88Table || !desk) throw new Error('no desk'); w.S88Table.page.choose('g' + desk.slot, true); });
    // what the Menu brings out stands over the bar below, and is put away
    await p.evaluate(() => {
      /** @type {PageWindow} */ const w = window; if (!w.S88C) throw new Error('no commands'); return w.S88C.exec('room.menu', { section: 'throw' }); });
    assert.equal((await clear('throw')).filter(a => /^throw/.test(a.k)).length, 7);
    await p.locator('[data-k=throw-close]').click(); await p.locator('.tb-tray').waitFor({ state: 'hidden' });
    await p.locator('[data-k=room-lock-chip]').click();
    assert((await clear('locked')).some(a => a.k === 'room-unlock')); await p.locator('[data-k=room-unlock]').click();
    await p.locator('[data-hud=menu]').click(); await p.waitForTimeout(700); await shot('menu');
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log('room-hud: ok');
} finally { await browser.close(); }
