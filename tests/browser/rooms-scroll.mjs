// A long room goes by under one finger, wherever it is put down (ui/room.html, ui/kit/hold.js): from what is no control, and up or
// down over a slider or a dial, which it then leaves as it was. A finger that goes sideways first, or rests, has the control.
// Real touches, in three rooms at the size of a phone.
//   node tests/browser/run.mjs rooms-scroll
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const errors = [], faults = [], browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] });
const VALUE = e => (e.matches('[aria-valuenow]') ? e : e.querySelector('[aria-valuenow]'))?.getAttribute('aria-valuenow') ?? e.querySelector('input')?.value;
// what is taken hold of in each: [css, how the finger goes]
const ROOMS = {
  'lab:drone': { slider: '.hw-slider', dial: '.hw-knob', more: ['.dl-cube-3d', '.dl-amt', '.dl-lfo-face', '.dl-out', '.dl-node', '.dl-tint-x', '.dl-ruler'] },
  'lab:table': { dial: '.pl-knob', async open(p) { await p.locator('.tb [data-k="first"]').first().click(); await p.waitForTimeout(700); await p.evaluate(() => { S88C.exec('tabletop.use', { t: S88App.tabletopTrack(), preset: 'drums' }); S88Table.page.choose('g1', true); }); await p.waitForTimeout(700); } },
  'room:compose': { slider: '.pc-sl' },
};
try {
  for (const [id, { slider, dial, more = [], open }] of Object.entries(ROOMS)) {
    const p = await room(browser, id, { errors, viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    if (open) await open(p);
    const cdp = await p.page.context().newCDPSession(p.page), touch = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y]) => ({ x, y })) });
    const main = await p.evaluateHandle(() => [document.body, ...document.querySelectorAll('body *')].filter(e => e.scrollHeight > e.clientHeight + 30 && e.clientHeight > 300 && /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a, b) => b.scrollHeight - a.scrollHeight)[0]);
    const top = () => main.evaluate(e => e.scrollTop), long = await main.evaluate(e => [e.scrollHeight, e.clientHeight]); assert(long[0] > long[1] + 100, `${id} is long`);
    /** a finger that goes along these steps */
    const finger = async (at, ways, rests = 0) => { let [x, y] = at; await touch('touchStart', [[x, y]]); if (rests) await p.waitForTimeout(rests); for (const [dx, dy, n = 6] of ways) for (let i = 0; i < n; ++i) { x += dx / n; y += dy / n; await touch('touchMove', [[x, y]]); await p.waitForTimeout(12); } await touch('touchEnd', []); await p.waitForTimeout(180); };

    // ---- from what is no control: some places down the whole of it
    const places = await main.evaluate(e => { const out = [], H = e.scrollHeight - e.clientHeight - 160; for (let i = 0; i < 6; ++i) { e.scrollTop = H * i / 5; const r = e === document.body ? { top: 0, bottom: innerHeight } : e.getBoundingClientRect(); found: for (let y = r.top + 200; y < r.bottom - 40; y += 26) for (const x of [20, 120, 220, 320]) { if ([[0, 0], [0, -9], [0, 9], [-9, 0], [9, 0]].every(([a, b]) => { const q = document.elementFromPoint(x + a, y + b); return q && !q.closest('button, input, select, a, canvas, [role=slider], [role=button], [tabindex="0"], .hw-ctl, .w-list, .w-scroll'); })) { out.push([e.scrollTop, x, y]); break found; } } } return out; });
    assert(places.length > 2, `${id}: places that are no control (${places.length})`);
    for (const [from, x, y] of places) { await main.evaluate((e, v) => { e.scrollTop = v; }, from); await p.waitForTimeout(60); const was = await top(); await finger(await p.at(x, y), [[0, -120]]); await p.waitForTimeout(300); if (await top() - was < 40) faults.push(`${id}: from ${x}, ${y} at ${Math.round(from)} it does not scroll`); }

    // ---- over a control: up or down goes by; sideways first, or after a rest, turns it
    for (const css of [slider, dial, ...more].filter(Boolean)) {
      const e = p.locator(css).locator('visible=true').first(); if (!await e.count()) { faults.push(`${id}: no ${css}`); continue; }
      const middle = async () => { await e.evaluate(x => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); const b = await e.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      const song = () => p.page.evaluate(() => JSON.stringify(S88.song)), value = () => e.evaluate(VALUE);
      const at = await middle(), was = [await top(), await value(), await song()]; await finger(at, [[0, await top() + 200 < long[0] - long[1] ? -120 : 120]]);
      if (Math.abs(await top() - was[0]) < 40) faults.push(`${id}: ${css} holds the page`); if (await value() !== was[1] || await song() !== was[2]) faults.push(`${id}: ${css} was changed by a finger that went by`); await p.waitForTimeout(900); // (the page has come to rest)
      if (css !== slider && css !== dial) continue;
      for (const [how, ways, rests] of [['sideways first', [[14, 0, 3], [30, -26]], 0], ['after a rest', [[0, -34]], 420]]) {
        if (css === '.pc-sl' && rests) ways[0] = [34, -4]; const c = await middle(), before = [await top(), await value()]; await finger(c, ways, rests);
        if (await value() === before[1]) faults.push(`${id}: ${css} is not turned, ${how}`); if (Math.abs(await top() - before[0]) > 2) faults.push(`${id}: the page went away under ${css}, ${how}`);
      }
    }
    await p.close();
  }
  assert.deepEqual(faults, []); assert.deepEqual(errors, []);
} finally { await browser.close(); }
