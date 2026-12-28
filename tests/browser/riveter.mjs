// S88_ENGINE_DIR=build/mine node tests/browser/riveter.mjs
// The same app as site.mjs, with requests served from disk in Playwright. No listener.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--disable-audio-output'] }), errors = [];
const origin = 'https://riveter.test', ui = resolve('ui'), engine = resolve(process.env.S88_ENGINE_DIR || 'ui');
async function exercise(phone) {
  const p = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: phone, serviceWorkers: 'block' });
  p.setDefaultTimeout(8000);
  p.on('pageerror', err => errors.push(err.message));
  await p.addInitScript(() => { window.S88_FROZEN = true; });
  await p.route('**/*', route => {
    const url = new URL(route.request().url());
    const name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
    const dir = /^s88engine\.(js|wasm)$/.test(name) ? engine : ui, path = resolve(dir, name);
    if (url.origin !== origin || !path.startsWith(dir + sep) || !existsSync(path)) return route.fulfill({ status: 404 });
    return route.fulfill({ path, headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } });
  });
  await p.goto(origin + '/?demo=river');
  await p.waitForFunction(() => window.S88Surface?.whole);
  const t = await p.evaluate(() => {
    const M = window.S88, C = window.S88C, t = M.song.tracks.findIndex(x => x.mode === 0);
    while (M.song.tracks[t].inserts?.length) if (C.exec('insert.remove', { t, slot: 0 }) === false) break;
    C.exec('insert.add', { t, type: 'RIVETER' });
    M.watch = (place, kind, receive) => {
      const timer = setInterval(() => receive({ live: true, in: [-18], out: [-18] }), 33);
      return () => clearInterval(timer);
    };
    const g = window.S88Surface.page.g;
    Object.assign(g.U, { t, tab: 'effects', shut: false }); g.paint();
    return t;
  });
  const slot = () => p.evaluate(t => window.S88.song.tracks[t].inserts[0].p, t);
  const undo = () => p.evaluate(() => window.S88Doc.undo());
  const id = 'tracks.' + t + '.inserts.0.';
  await p.locator('[data-k="' + id + 'open"]').first().click();
  const face = p.locator('.ff:has(.rv-board)'), lanes = face.locator('.rv-lane');
  await lanes.first().waitFor();
  const point = async (l, x, y) => {
    const r = await lanes.nth(l).boundingBox();
    return [r.x + x * r.width, r.y + 12 + (r.height - 24) * (1 - y)];
  };
  const start = await slot();
  assert.equal(start.length, 108);
  assert.equal(await face.locator('.rv-tap').count(), 9);
  assert(await face.locator('.rv-board .rg').count() >= 12);
  assert(await face.evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.querySelector('.ff-body').scrollWidth <= e.clientWidth + 1));
  if (!phone) assert(await face.locator('.ff-body').evaluate(e => e.scrollHeight <= e.clientHeight + 1), 'whole board fits');
  else assert.deepEqual(await face.locator('.rv-board button:visible,.rv-board select,.rv-board .rg,.rv-lane').evaluateAll(es =>
    es.map(e => e.getBoundingClientRect()).filter(r => r.width < 43.5 || r.height < 43.5).map(r => [r.width, r.height])), []);
  const a = await point(0, .75, .64), b = await point(0, .875, .32);
  if (phone) await p.touchscreen.tap(...a); else await p.mouse.click(...a);
  const drawn = await slot();
  assert(Math.abs(drawn[30] - 75) < 1 && Math.abs(drawn[31] - 64) < 3);
  await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...b, { steps: 6 });
  assert(Math.abs((await slot())[30] - 87.5) < 1);
  await p.keyboard.press('Escape'); await p.mouse.up(); assert.deepEqual(await slot(), drawn);
  for (const [l, k] of [[1, 32], [2, 34]]) {
    await p.mouse.move(...await point(l, .75, .5)); await p.mouse.down();
    await p.mouse.move(...await point(l, .75, .8), { steps: 4 }); await p.mouse.up();
    assert((await slot())[k] > 70); await undo(); assert.deepEqual(await slot(), drawn);
  }
  await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(a[0], a[1] + 160); await p.mouse.up();
  assert.equal((await slot())[31], 0);
  await undo(); assert.deepEqual(await slot(), drawn); await undo(); assert.deepEqual(await slot(), start);
  await face.locator('.ff-preset').click();
  await p.locator('[role=menu] :text("Glass arpeggio")').first().click();
  const arp = await slot();
  assert.equal(arp[28], 100);
  const count = v => v.filter((x, i) => i >= 12 && (i - 12) % 6 === 1 && x).length;
  for (const [name, n] of [['Thin', 2], ['Fill', 8]]) {
    await face.getByRole('button', { name, exact: true }).click();
    assert.equal(count(await slot()), n); await undo(); assert.deepEqual(await slot(), arp);
  }
  await face.locator('.rv-tools select').selectOption({ index: 15 });
  await lanes.nth(2).press('ArrowUp'); assert((await slot())[106] > 50);
  await face.locator('[data-k="' + id + 'p.107:100"]').click(); assert.equal((await slot())[107], 100);
  await face.locator('[data-k="' + id + 'p.4:100"]').click(); assert.equal((await slot())[4], 100);
  await lanes.first().scrollIntoViewIfNeeded();
  await p.evaluate(t => {
    const m = window.S88, x = m.song.tracks[t].inserts[0];
    const feed = () => { m.status.mix ||= {}; m.status.mix.insertNow = [[t, 0, 100, ...x.p, 0, 30, ...Array(14).fill(0)]]; };
    feed(); window.timer = setInterval(feed, 30);
  }, t);
  await p.waitForFunction(() => +document.querySelectorAll('.ff .rv-lit')[1].style.opacity > .5);
  assert.equal(await face.locator('.rv-lit').first().evaluate(e => +e.style.opacity), 0);
  await p.evaluate(() => clearInterval(window.timer));
  await p.waitForFunction(() => document.querySelectorAll('.ff .rv-lit')[1].style.opacity === '0');
  await p.close();
}
try { await exercise(false); await exercise(true); assert.deepEqual(errors, []); }
finally { await browser.close(); }
