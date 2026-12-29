// What is open on the map (ui/atlas-page.js): a document as a page, a list of like things as a table, anything as its text,
// and the filmstrip from one to the next. Over the real server and this repository. MIT
import { listeningPort } from '../../tools/listening-port.mjs';
import assert from 'node:assert/strict';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { atlas, upgrade } from '../../tools/atlas/server.mjs';
import { chromium, root } from './site.mjs';

const TYPES = /** @type {Record<string, string>} */ ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' });
const server = createServer((q, r) => {
  const { pathname } = new URL(q.url || '/', 'http://x');
  if (pathname.startsWith('/atlas/')) { atlas(q, r); return; }
  const f = join(root, 'ui', normalize(decodeURIComponent(pathname)));
  if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' });
  createReadStream(f).pipe(r);
});
server.on('upgrade', upgrade);
await new Promise(r => server.listen(0, '127.0.0.1', () => r(null)));
const base = `http://127.0.0.1:${listeningPort(server)}/atlas.html`;
const browser = await chromium.launch({ args: process.env.CI ? [] : ['--use-angle=metal', '--enable-gpu'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(25000);
/** @type {string[]} */ const errors = [];
p.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + decodeURIComponent(r.url())); });
p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 300)); });
const shot = async (/** @type {string} */ n) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
const open = async (/** @type {string} */ id) => {
  await p.evaluate(async i => { if (map.lock.state === 'locked') map.run('lock.close'); while (map.lock.state !== 'free') await new Promise(r => setTimeout(r, 20)); await map.go(i, { lock: true }); }, id);
  await p.waitForFunction(() => map.lock.state === 'locked').catch(() => { throw Error(id + ' did not open'); });
};
const name = () => p.evaluate(() => map.model.L.n.name);

try {
  await p.goto(base);
  await p.waitForFunction(() => window.map && map.ready && !map.moving);

  // ---- Markdown is a page
  await open('f:docs/ZUI.md');
  await p.waitForSelector('.dp-page h1');
  assert.equal(await p.locator('.dp-page h1').first().innerText(), 'The zoomable interface');
  assert.ok(await p.locator('.dp-page table').count() > 0, 'no table');
  await p.waitForFunction(() => document.querySelectorAll('.strip-face canvas').length > 3);
  await shot('open-page');

  // ---- the filmstrip: names and pictures, the open one marked and in sight; a press changes it with no way out
  const strip = await p.evaluate(() => {
    const c = /** @type {any} */ (document.querySelector('.strip [aria-current]')), r = c.getBoundingClientRect();
    return { n: document.querySelectorAll('.strip-card').length, now: c.textContent, left: r.left, right: r.right, top: r.top, body: document.querySelector('.dp')?.getBoundingClientRect().top };
  });
  assert.equal(strip.now, 'ZUI.md');
  assert.ok(strip.n > 8 && strip.left >= 0 && strip.right <= 1440, 'the open one is not in sight ' + JSON.stringify(strip));
  assert.ok(strip.top < /** @type {number} */ (strip.body), 'the strip is not over the document ' + JSON.stringify(strip));
  /** @type {any} */ (await p.evaluate(() => { /** @type {any} */ (window).states = []; const w = setInterval(() => /** @type {any} */ (window).states.push(map.lock.state), 5); setTimeout(() => clearInterval(w), 1500); }));
  await p.locator('.strip-card', { hasText: 'ZUI-DESIGN.md' }).click();
  await p.waitForFunction(() => map.model.L.n.name === 'ZUI-DESIGN.md' && document.querySelector('.dp-page h1'));
  assert.ok(await p.evaluate(() => /** @type {any} */ (window).states.every((/** @type {string} */ s) => s === 'locked')), 'it went out to the map and back');
  // (the bar is painted with the next frame)
  await p.waitForFunction(() => /ZUI-DESIGN\.md/.test(document.querySelector('.where')?.textContent || ''));
  // (and the address a moment after the bar)
  await p.waitForFunction(() => /ZUI-DESIGN\.md/.test(decodeURIComponent(location.hash)));
  const was = await name();
  await p.keyboard.press('Alt+ArrowRight');
  await p.waitForFunction(q => map.model.L.n.name !== q, was);
  await p.keyboard.press('Alt+ArrowLeft');
  await p.waitForFunction(q => map.model.L.n.name === q, was);
  await p.locator('.strip-go').last().click();
  await p.waitForFunction(q => map.model.L.n.name !== q, was);
  // (it goes along with a wheel, whichever end it is at)
  await p.locator('.strip-row').hover();
  await p.mouse.wheel(0, -2000);
  await p.waitForFunction(() => document.querySelector('.strip-row')?.scrollLeft === 0);
  await p.mouse.wheel(0, 2000);
  await p.waitForFunction(() => (document.querySelector('.strip-row')?.scrollLeft || 0) > 20);

  // ---- a section opens the whole document, there; a link goes to what it names
  await open('s:docs/ZUI.md#4. Lock and unlock');
  await p.waitForSelector('.dp-page .hot');
  await p.waitForTimeout(300);
  const hot = await p.evaluate(() => { const e = /** @type {any} */ (document.querySelector('.hot')); return { t: e.textContent, y: e.getBoundingClientRect().top - /** @type {any} */ (document.querySelector('.dp')).getBoundingClientRect().top }; });
  assert.ok(hot.t.startsWith('4. Lock') && hot.y >= 0 && hot.y < 200, JSON.stringify(hot));
  assert.equal(await p.locator('.strip [aria-current]').innerText(), 'ZUI.md');
  const link = p.locator('.dp-page a[data-id]').first();
  if (await link.count()) {
    const id = await link.getAttribute('data-id');
    await link.click();
    await p.waitForFunction(i => map.lock.state === 'locked' && map.lock.id === i, id, { timeout: 12000 });
  }

  // ---- as it is written, and back
  await open('f:docs/ZUI.md');
  await p.waitForSelector('.dp-page h1');
  await p.getByRole('button', { name: 'Source' }).click();
  await p.waitForSelector('.cv .ln');
  await p.keyboard.press('v');
  await p.waitForSelector('.dp-page h1');

  // ---- like things are a table: a TSV, and a JSON file; other JSON is a tree
  await open('f:docs/GENRES.tsv');
  await p.waitForSelector('.vw-in table');
  await shot('open-tsv');
  await open('f:products/products.json');
  await p.waitForFunction(() => document.querySelector('.vw-in [role=tree], .vw-in table'));
  await shot('open-json');

  // ---- code has the strip too
  await open('f:ui/lib/atlas/strip.js');
  await p.waitForSelector('.cv .ln');
  await p.waitForFunction(() => document.querySelectorAll('.strip-face canvas').length > 3);
  await shot('open-code');

  // ---- Command and scroll still leaves, over the page and over the strip
  await open('f:docs/ZUI.md');
  await p.waitForSelector('.dp-page h1');
  await p.locator('.dp-page h1').hover();
  await p.keyboard.down('Meta');
  for (let i = 0; i < 12; ++i) await p.mouse.wheel(0, 60);
  await p.keyboard.up('Meta');
  await p.waitForFunction(() => map.lock.state === 'free', null, { timeout: 5000 });

  // ---- a phone
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(500);
  await open('f:docs/ZUI.md');
  await p.waitForSelector('.dp-page h1');
  await p.waitForTimeout(500);
  await shot('open-phone');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 390 && /** @type {any} */ (document.querySelector('.dp')).scrollWidth <= 390), 'the page goes sideways');
  // code: wrapped, with a sign before what goes on, and the line at the top is still there after a turn of the phone
  await open('f:ui/lib/atlas/marks.js');
  await p.waitForSelector('.cv.wrap .ln');
  const code = await p.evaluate(() => {
    const c = /** @type {any} */ (document.querySelector('.cv')), row = parseFloat(c.style.getPropertyValue('--row'));
    const tall = [...c.querySelectorAll('.ln')].filter(e => e.offsetHeight > row * 1.5);
    return { over: c.scrollWidth - c.clientWidth, tall: tall.length, sign: getComputedStyle(tall[0], '::after').maskImage.slice(0, 8), left: parseFloat(getComputedStyle(tall[0]).paddingLeft) };
  });
  assert(code.over <= 0 && code.tall > 0 && code.left > 30, JSON.stringify(code));
  assert.equal(code.sign, 'url("dat', 'a wrapped line has its sign');
  await open('f:docs/GENRES.tsv');
  await p.waitForSelector('.vw-in table, .vw-in [role=table], .vw-in [role=grid]');
  await shot('open-phone-tsv');
  assert.deepEqual(errors, []);
  console.log('what is open: a page, a table, a tree, its text, and the way from one to the next');
} catch (e) {
  console.log('errors on the page:', errors, await p.evaluate(() => JSON.stringify({ ready: window.map?.ready, moving: window.map?.moving, size: window.map?.space?.size, lock: window.map?.lock?.state, id: window.map?.lock?.id, main: document.querySelector('.vw-in')?.innerHTML.slice(0, 200) })).catch(String));
  throw e;
} finally {
  await browser.close();
  server.close();
}
process.exit(0);
