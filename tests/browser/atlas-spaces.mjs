// The spaces that are not this repository, on their pages (docs/ZUI-SPACES.md): religions on the map, and
// events on the page whose axis is time, at
// the size of a desk and of a phone. They are of a small made-up wiki. For pictures of the real ones, say
// where they are:
//   SHOTS=<folder> ZIM=<file.zim> FROM=<the folder of gather.mjs> node tests/browser/atlas-spaces.mjs
// MIT
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { gather } from '../../tools/atlas/spaces/gather.mjs';
import { SPACES, serveSpace } from '../../tools/atlas/spaces/serve.mjs';
import { chronicles, LEADS, PAGES, writeZim } from '../atlas/made-wiki.mjs';
import { chromium } from './site.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-spaces-')), real = !!process.env['ZIM'],
  zim = process.env['ZIM'] || path.join(dir, 'made.zim'), from = process.env['FROM'] || path.join(dir, 'gathered');
if (!real) {
  writeZim(zim, { ...PAGES, ...chronicles(60) }, LEADS);
  await gather(zim, from);
}
/** @type {Array<{ name: string, viewport: { width: number, height: number }, hasTouch?: boolean, deviceScaleFactor?: number }>} */
const SIZES = [{ name: 'desk', viewport: { width: 1440, height: 900 } },
 { name: 'phone', viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }];
const browser = await chromium.launch({ args: process.env['CI'] ? [] : ['--use-angle=metal', '--enable-gpu'] });
/** @type {string[]} */ const errors = [];
/** @type {Awaited<ReturnType<typeof serveSpace>>[]} */ const open = [];

/** @typedef {Awaited<ReturnType<typeof browser.newPage>>} Page */
/** @param {string} space @param {(p: Page, name: string, shot: (n: string) => Promise<void>, url: string) =>
 * Promise<void>} does */
async function on(space, does) {
  const made = SPACES[space];
  assert(made, space);
  const s = await serveSpace(await made.make({ zim, from }), { port: 0 });
  open.push(s);
  for (const { name, ...o } of SIZES) {
    const p = await browser.newPage(o);
    p.setDefaultTimeout(9000);
    p.on('response', (/** @type {{ status(): number, url(): string }} */ r) =>
      { if (r.status() >= 400) errors.push(r.status() + ' ' + decodeURIComponent(r.url())); });
    p.on('pageerror', (/** @type {Error} */ e) => errors.push(String(e.stack).slice(0, 400)));
    p.on('console', (/** @type {{ type(): string, text(): string }} */ m) =>
      { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
    await does(p, name, async n => {
      await p.waitForTimeout(300);
      if (process.env['SHOTS']) await p.screenshot({ path: `${process.env['SHOTS']}/${space}-${name}-${n}.png` });
    }, s.url);
    await p.close();
  }
}

try {
  await on('religions', async (p, name, shot, url) => {
    await p.goto(url + 'atlas.html');
    await p.waitForFunction(() => window.map && map.ready && !map.moving);
    await shot('home');
    const id = real ? 't:Buddhism' : 't:Sunism', article = real ? 'f:Diwali.md' : 'f:Day_of_Light.md';
    assert.ok(await p.evaluate(async (/** @type {string} */ i) => { const r = await map.go(i);
      await map.settle(); return r; }, id), `${name}: a tradition is found`);
    await shot('tradition');
    await p.evaluate((/** @type {string} */ i) => map.go(i, { lock: true }), article);
    await p.waitForFunction(() => map.lock.state === 'locked');
    await shot('article');
  });

  await on('time', async (p, name, shot, url) => {
    await p.goto(url + 'atlas-time.html');
    await p.waitForFunction(() => window.timeReady);
    await shot('all');
    const show = async (/** @type {number} */ a, /** @type {number} */ b) =>
      { await p.evaluate(async (/** @type {{ from: number, to: number }} */ q) => { await time.run('time.show', q);
      await time.ready(); }, { from: a, to: b }); await p.waitForTimeout(350); };
    /** what must hold wherever one is: every box is named, no name is stretched, and no two labels of the
     * axis or names are over each other */
    const holds = async (/** @type {string} */ where) => {
      const bad = await p.evaluate(() => {
        const el = document.querySelector('#time');
        if (!el) throw new Error('missing #time');
        /** @type {string[]} */ const out = [], main = el.getBoundingClientRect(),
          seen = (/** @type {DOMRect} */ r) => r.height > 1 && r.bottom > main.top && r.top < main.bottom;
        for (const b of document.querySelectorAll('.tb')) if (!b.textContent?.trim()) out.push(
          'a box with no name');
        // (the subjects are over their columns, or, on a narrow window, in each box)
        if (document.querySelector('.te') && !document.querySelector('.ths button, .tn')) out.push('events with no subject');
        for (const e of document.querySelectorAll('.te:not(.rest) > span')) if (e.scrollWidth > e.clientWidth + 1) out.push('a text is not wrapped: ' + e.textContent);
        for (const sel of ['.tx span:not(.held)', '.te:not([hidden])']) {
          const l = [...document.querySelectorAll('#time ' + sel)].map(
            e => ({ e, r: e.getBoundingClientRect() })).filter(q => seen(q.r))
            .sort((a, b) => a.r.left - b.r.left || a.r.top - b.r.top);
          l.forEach((q, i) => { const n = l[i + 1];
            if (n && Math.abs(n.r.left - q.r.left) < 2 && n.r.top < q.r.bottom - 1.5) out.push(
            `${q.e.textContent} is over ${n.e.textContent}`); });
          for (const q of l) if (q.r.right > main.right + 1) out.push(
            q.e.textContent + ' goes out of the window');
        }
        if (!document.querySelector('.tx span')) out.push('the axis has no labels');
        return out;
      });
      assert.deepEqual(bad, [], `${name}, ${where}`);
    };
    await holds('all of time');
    /** @type {Array<[number, number, string]>} */
    const spans = [[-3000, 2027, 'writing'], [1700, 1850, 'century'], [1789, 1790, 'year'],
      [1969.53, 1969.57, 'days']];
    for (const [a, b, n] of spans) {
      await show(a, b);
      await holds(n);
      await shot(n);
    }
    // ---- the wheel moves, with ctrl it zooms where it is, and the keys choose
    await show(1700, 1850);
    // through time in which nothing is known: nothing is in the way, and it goes in and out without end
    await p.evaluate(() => time.set({ from: 1789.53000, to: 1789.53002 }));
    await p.evaluate(() => time.ready());
    await p.waitForTimeout(300);
    assert.equal(await p.locator('#time .tb button:visible').count(), 0, 'blank time is blank');
    const long = () => p.evaluate(() => time.view.to - time.view.from), box = await p.locator('#time').boundingBox();
    assert(box);
    await p.mouse.move(box.x + box.width / 2, box.y + box.height * 0.45);
    for (const [turn, way] of /** @type {const} */ ([[60, 1], [-60, -1], [60, 1]])) for (let k = 0; k < 4; ++k) {
      const was = await long();
      await p.keyboard.down('Control');
      await p.mouse.wheel(0, turn);
      await p.keyboard.up('Control');
      await p.waitForFunction((/** @type {{ was: number, way: number }} */ { was, way }) => (time.view.to - time.view.from - was) * way > 0, { was, way });
      assert(await p.locator('#time .tx span').count() > 0, 'and there is always an axis');
    }
    await p.evaluate(() => time.run('time.home'));
    await p.waitForFunction(() => !time.moving);
    await show(1700, 1850);
    const at = await p.evaluate(() => time.at(300)), top = (await p.locator('#time').boundingBox())?.y || 0;
    await p.mouse.move(250, top + 300);
    await p.keyboard.down('Control');
    await p.mouse.wheel(0, -60);
    await p.keyboard.up('Control');
    await p.waitForTimeout(200);
    const after = await p.evaluate(() => ({ at: time.at(300), long: time.view.to - time.view.from }));
    assert.ok(Math.abs(after.at - at) < 40 && after.long < 149,
      `${name}: it zooms to what is near the finger, ${at} ${after.at} ${after.long}`);
    // from anywhere, going in comes to something that happened, and moving is left alone
    for (const y of [0.2, 0.5, 0.8]) {
      await p.evaluate(() => time.run('time.home'));
      await p.waitForFunction(() => !time.moving);
      await p.mouse.move(box.x + box.width / 2, box.y + box.height * y);
      // (to about a month: closer than a day there is only what is known to the hour)
      for (let n = 0; n < 17; ++n) {
        await p.keyboard.down('Control');
        await p.mouse.wheel(0, -60);
        await p.keyboard.up('Control');
        await p.waitForTimeout(25);
      }
      await p.evaluate(() => time.ready());
      await p.waitForTimeout(300);
      assert(await p.locator('#time .te:visible').count() > 0, `${name}: going in at ${y} comes to an event, ${await p.evaluate(() => { const q = time.picture(90); return JSON.stringify([time.view, q.whole, q.unit, q.boxes.map((/** @type {{ rows: unknown[], step: { some: unknown[] } }} */ b) => ({ ...b, rows: b.rows.length, step: { ...b.step, some: b.step.some.length } }))]); })}`);
    }
    await show(1700, 1850);
    await p.keyboard.press('j');
    await p.waitForSelector('.te.on');
    const said = await p.textContent('#say');
    assert.ok(/\d{4}\. \w/.test(said || ''), `${name}: what is chosen is said with its date: ${said}`);
    if (name === 'desk') await p.locator('.ths button', { hasText: 'States' }).click();
    else await p.selectOption('.tk select[aria-label=Subject]', 'states');
    assert.equal(await p.evaluate(() => time.liked), 'states');
    if (name === 'desk') await p.locator('.ths button', { hasText: 'States' }).click();
    else await p.selectOption('.tk select[aria-label=Subject]', '');
    assert.equal(await p.evaluate(() => time.liked), '', 'and all of them again');
    await p.waitForTimeout(400);
    assert.ok(/from=1/.test(p.url()), `${name}: the address keeps the place`);
    // ---- it is opened with its article
    await p.keyboard.press('Enter');
    await p.waitForURL(/atlas\.html#in/);
    await p.waitForFunction(() => window.map && map.lock.state === 'locked');
    await shot('article');
  });
  assert.deepEqual(errors, []);
  console.log('atlas spaces, on their pages: pass');
} finally {
  await browser.close();
  for (const s of open) await s.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
