// node tests/browser/phone-shape.mjs
// A phone upright and on its side: the bar is as low as it can be and goes to its ends, the name of where a person is can be read
// whole, and each part of the song says its name, however narrow it is.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [];
for (const [width, height, bar] of [[402, 812, 108], [390, 844, 108], [874, 402, 60], [756, 402, 60], [667, 375, 60]]) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true }), of = `${width} by ${height}`;
  page.on('pageerror', e => errors.push(`${of}: ${e.message}`));
  await page.goto(home('#song'));
  await page.waitForFunction(() => window.S88Surface?.whole && document.querySelector('.ruler .sec'));
  await page.waitForTimeout(500);
  const shape = await page.evaluate(() => {
    const b = document.querySelector('header.bar'), r = b.getBoundingClientRect(), l = [...b.querySelectorAll('button')].filter(e => e.checkVisibility()).map(e => e.getBoundingClientRect());
    return { high: r.height, left: Math.min(...l.map(q => q.left)), right: innerWidth - Math.max(...l.map(q => q.right)), cut: l.some(q => q.top < r.top - 4 || q.bottom > r.bottom + 4), wide: document.documentElement.scrollWidth };
  });
  assert.equal(shape.high, bar, `${of}: the bar is ${shape.high} high`);
  assert(shape.left <= 14 && shape.right <= 14 && !shape.cut && shape.wide <= width, `${of}: ${JSON.stringify(shape)}`);
  for (const zoom of [1, 3]) {
    await page.evaluate(z => { S88Surface.page.g.U.zoom = z; S88Surface.page.g.paint(); }, zoom);
    await page.waitForTimeout(150);
    const parts = await page.evaluate(() => [...document.querySelectorAll('.ruler .sec')].map((e, k) => {
      const s = e.querySelector('span'), r = s?.getBoundingClientRect(), q = e.getBoundingClientRect();
      return { k, says: e.textContent.trim(), again: e.classList.contains('again'), out: s && !e.classList.contains('run') ? Math.round(r.right - q.right) : 0 };
    }));
    for (const q of parts) assert((q.says || q.again) && q.out <= 1, `${of}, ${zoom} times: part ${q.k + 1} says "${q.says}", ${q.out} px outside`);
  }
  for (const id of ['lab:drone', 'studio:acid', 'room:harmony']) {
    await page.evaluate(i => S88Surface.visit(i + '/in'), id);
    await page.waitForFunction(i => document.querySelector(`.za-f[data-place="${i}"] .za-h h2`)?.checkVisibility(), id);
    await page.waitForTimeout(700);
    const said = await page.evaluate(i => {
      const h = document.querySelector(`.za-f[data-place="${i}"] .za-h`), n = h.querySelector('h2'), r = document.createRange();
      r.selectNodeContents(n);
      const q = r.getBoundingClientRect(), over = [...h.querySelectorAll('button')].map(b => b.getBoundingClientRect()).some(b => b.left < q.right && b.right > q.left && b.top < q.bottom && b.bottom > q.top);
      return { name: n.textContent, lines: r.getClientRects().length, whole: q.left >= 0 && q.right <= innerWidth && !over && n.scrollWidth <= n.clientWidth + 1, high: h.offsetHeight, song: document.querySelector('header.bar .song span').scrollWidth <= document.querySelector('header.bar .song span').clientWidth + 1 };
    }, id);
    assert(said.name && said.whole && said.lines === 1 && said.high <= 52 && said.song, `${of}, ${id}: ${JSON.stringify(said)}`);
  }
  // (a phone that is turned shows the same room, and its sound goes on)
  await page.evaluate(() => { S88Surface.visit('lab:drone/in'); });
  await page.waitForFunction(() => document.querySelector('.za-f[data-place="lab:drone"] iframe'));
  await page.evaluate(() => { window.held = document.querySelector('.za-f[data-place="lab:drone"] iframe'); });
  for (const size of [{ width: height, height: width }, { width: 320, height: 568 }, { width, height }]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(250);
    assert(await page.evaluate(() => window.held.isConnected), `${of}: the room is made again at ${size.width} by ${size.height}`);
  }
  await page.close();
}
assert.deepEqual(errors, []);
console.log('ok   phone-shape');
await browser.close();
process.exit();
