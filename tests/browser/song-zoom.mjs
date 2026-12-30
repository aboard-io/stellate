// How wide the bars of the song are (ui/surface-bars.js): the wheel with Ctrl, two fingers, the buttons, the keys and the
// command, each about where the hand is; and a track's Movement on the same bars, which either of them moves.
// PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch();
/** @type {string[]} */
const errors = [];
const near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why}: ${a}, not ${b}`);
const picture = (p, name) => process.env.PICTURES && p.screenshot({ path: join(process.env.PICTURES, name + '.png') });
const open = async (hash, options) => {
  const p = await (await browser.newContext(options)).newPage();
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  await p.goto(home(hash));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  return p;
};
/** the bar of the song that is at X of the window, and the zoom */
const bar = (p, x) => p.evaluate(x => {
  const lane = document.querySelector('.arr .lane'), g = S88Surface.page.g;
  return (x - lane.getBoundingClientRect().left) / g.barWide(lane.closest('.pane'));
}, x);
const zoom = p => p.evaluate(() => S88Surface.page.g.U.zoom);
try {
  const p = await open('#t1.lines', { viewport: { width: 1280, height: 800 } });
  const steps = () => p.evaluate(() => S88Doc.history.length), before = await steps();
  const x = 900, y = 200, was = await bar(p, x);
  await p.mouse.move(x, y);
  await p.keyboard.down('Control');
  for (let i = 0; i < 4; ++i) await p.mouse.wheel(0, -100);
  await p.keyboard.up('Control');
  // The wheel changes zoom immediately. The lane and scroll follow on the next frame.
  await p.waitForFunction(() => {
    /** @param {Window} w @returns {w is Window & { S88Surface: {page:{g:{U:{zoom:number, ppb:number}, barWide(pane:Element):number}}} }} */
    const ready = w => 'S88Surface' in w && !!w.S88Surface && typeof w.S88Surface === 'object' && 'page' in w.S88Surface;
    if (!ready(window)) return false;
    const g = window.S88Surface.page.g, pane = document.querySelector('.arr .lane')?.closest('.pane');
    return !!pane && g.U.zoom > 2.5 && g.U.ppb === g.barWide(pane);
  });
  near(await bar(p, x), was, 0.05, 'the bar under the pointer stays');
  assert.equal(await p.evaluate(() => devicePixelRatio), 1, 'the window itself is not zoomed');

  // Movement has them in the same places, as its picture shows
  const same = async why => {
    await p.waitForTimeout(150);
    const l = await p.evaluate(() => {
      const g = S88Surface.page.g, cv = document.querySelector('.mv > canvas'), d = cv.width / cv.clientWidth;
      const c = cv.getContext('2d'), left = cv.getBoundingClientRect().left, lane = document.querySelector('.arr .lane').getBoundingClientRect().left;
      const wide = g.barWide(document.querySelector('.arr').closest('.pane')), to = document.querySelector('.surface').getBoundingClientRect();
      // (a part begins with a white line over the lanes)
      const at = S88.song.sections.map((_, k) => lane + g.secStart(k) * wide).filter(x => x > to.left + 306 && x < to.right - 20);
      return at.map(x => {
        const row = c.getImageData(Math.round((x - left - 4) * d), 120 * d, 9 * d, 1).data;
        return Array.from({ length: 9 * d }, (_, i) => row[i * 4 + 3]).findIndex(a => a > 40) / d - 3;
      });
    });
    assert.ok(l.length > 1, why + ': parts are in view');
    for (const by of l) near(by, 0, 1.6, why + ': the parts line up');
  };
  await same('zoomed');
  await picture(p, 'song-zoom-1280');
  await p.locator('.surface').hover({ position: { x: 600, y: 120 } });
  await p.mouse.wheel(160, 0);
  await same('the song scrolled');
  const at = await bar(p, x);
  await p.locator('.mv').hover({ position: { x: 600, y: 160 } });
  await p.mouse.wheel(90, 0);
  await p.waitForTimeout(200);
  assert.ok(await bar(p, x) > at + 0.5, 'Movement moves the song');
  await same('Movement scrolled');

  // a part's name stays while any of the part is seen
  const held = await p.evaluate(async () => {
    const g = S88Surface.page.g, v = document.querySelector('.surface'), wide = g.barWide(v.closest('.pane')), out = [];
    const left = v.querySelector('.left').getBoundingClientRect().right;
    for (let bar = 0.5; bar < g.bars() - 12; bar += 2.5) {
      v.scrollLeft = bar * wide;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const real = v.scrollLeft / wide, k = S88.song.sections.findLastIndex((_, k) => g.secStart(k) <= real + 1.5 / wide);
      const name = [...v.querySelectorAll('.secheld:not([hidden]), .sec span')].map(e => ({ e, r: e.getBoundingClientRect() }))
        .find(x => x.r.right > left + 2 && x.r.left < left + 12);
      out.push({ bar: real, part: g.secName(k), said: name?.e.textContent });
    }
    return out;
  });
  assert.ok(held.length > 10);
  for (const x of held) assert.ok(x.said && x.part.startsWith(x.said.slice(0, 1)), `bar ${x.bar.toFixed(1)}: ${x.part} is named, not ${x.said}`);

  // the buttons, the keys and the command
  const mid = z => zoom(p).then(now => near(now, z, 0.01, 'the zoom'));
  await p.evaluate(() => S88C.exec('song.zoom', { by: 0 }));
  await mid(1);
  await p.locator('[data-k=wide]').click();
  await p.waitForTimeout(100);
  await mid(1.6);
  assert.equal(await p.evaluate(() => document.activeElement?.dataset.k), 'wide', 'the button is still the one that is chosen');
  await p.keyboard.press('+');
  await mid(2.56);
  await p.keyboard.press('-');
  await p.keyboard.press('0');
  await mid(1);
  assert.equal(await steps(), before, 'looking closer changes nothing');

  // a phone: 44 px each, and two fingers
  const q = await open('#song', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  for (const k of ['rows', 'narrow', 'wide']) {
    const b = await q.locator(`[data-k=${k}]`).boundingBox();
    assert.ok(b.width >= 44 && b.height >= 44 && b.x >= 0 && b.x + b.width <= 390, k + ' can be pressed');
  }
  const cdp = await q.context().newCDPSession(q), v = await q.locator('.surface').boundingBox(), cx = 250, cy = v.y + 300;
  const touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d ? [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }] : [] });
  const pinch = async list => {
    await touch('touchStart', list[0]);
    for (const d of list.slice(1)) { await touch('touchMove', d); await q.waitForTimeout(16); }
    await touch('touchEnd');
    await q.waitForTimeout(300);
  };
  await q.locator('[data-k=wide]').tap();
  await q.waitForTimeout(150);
  const z = await zoom(q), under = await bar(q, cx);
  await pinch([40, 50, 60, 70, 80]);
  assert.ok(await zoom(q) / z > 1.5, 'two fingers apart');
  near(await bar(q, cx), under, 0.1, 'what is between them stays');
  await picture(q, 'song-zoom-390');
  await pinch([80, 60, 40, 20, 12]);
  await pinch([80, 60, 40, 20, 12]);
  near(await zoom(q), await q.evaluate(() => { const g = S88Surface.page.g; return g.zoomFor(document.querySelector('.surface').closest('.pane'), g.bars()); }), 0.001, 'all of the song');
  assert.deepEqual(errors, []);
  console.log('how wide the bars of the song are: OK');
} finally { await browser.close(); }
