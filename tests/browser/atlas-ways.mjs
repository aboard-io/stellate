// The ways back on the map, as a person with a thumb and a bad connection meets them: a turn that does not load, a phone on its
// side, Back, a gesture the browser takes away, a text that does not come, and a thing found that a filter would hide.
//   node tests/browser/run.mjs atlas-ways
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
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
const wrong = [];
p.on('pageerror', e => wrong.push(String(e)));
const FILE = 'f:ui/surface.js';
const rest = () => p.waitForFunction(() => window.map && map.ready && !map.moving && !map.space.size.going, null, { timeout: 30000 });
const state = q => p.waitForFunction(s => map.lock.state === s, q);
const go = (id, q = {}) => p.evaluate(([i, o]) => map.go(i, o), [id, q]);
/** fingers, as the page hears them */
const touch = (type, id, x, y) => p.evaluate(([t, i, a, b]) => {
  const r = map.el.getBoundingClientRect();
  document.elementFromPoint(r.left + a, r.top + b).dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', clientX: r.left + a, clientY: r.top + b, bubbles: true, cancelable: true }));
}, [type, id, x, y]);
try {
  await p.goto(base);
  await rest();

  // ---- a turn that does not load leaves the map as it was, and can be tried again
  await p.route(/atlas\/chunk\/.*~kind/, r => r.abort());
  const before = await p.evaluate(() => map.scene.shown.length);
  await p.evaluate(() => map.run('see.turn'));
  await p.waitForFunction(() => /could not be turned/.test(document.querySelector('.atlas-say').textContent), null, { timeout: 15000 });
  await rest();
  assert.equal(await p.evaluate(() => map.model.set.turn), '');
  assert(await p.evaluate(() => map.scene.shown.length) >= before * 0.9, 'the map has gone');
  await p.unroute(/atlas\/chunk\/.*~kind/);
  await p.evaluate(() => map.run('see.turn'));
  await p.waitForFunction(() => map.model.set.turn === 'kind' && map.space.source.root.includes('kind'));
  await rest();

  // ---- what is only there one way about can be gone to from the other
  const role = await p.evaluate(() => map.scene.shown.find(s => s.id.startsWith('r:')).id);
  await go(role);
  assert.equal(await p.evaluate(() => map.chosen), role);
  await go('p:studio');
  await rest();
  assert.deepEqual(await p.evaluate(() => [map.model.set.turn, map.chosen]), ['', 'p:studio'], 'a product turns the map back');

  // ---- a filter does not hide what was asked for by name
  await p.evaluate(() => map.run('see.like', { like: 'docs' }));
  await go(FILE);
  await p.evaluate(id => map.find([id]), FILE);
  await rest();
  assert(await p.evaluate(id => map.scene.of(id).w > 100, FILE));
  await p.evaluate(() => { map.find(null); map.run('see.like', { like: '' }); });

  // ---- open, turn the phone, close: at the same file, in the layout of the new window
  await go(FILE, { lock: true });
  await state('locked');
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => map.lock.state), 'locked');
  await p.evaluate(() => map.run('lock.close'));
  await state('free');
  await p.waitForFunction(() => !map.space.source.root.includes('tall'));
  await rest();
  const s = await p.evaluate(id => map.scene.of(id), FILE);
  assert(s && s.y < 330 && s.y + s.h > 0 && s.x < 844 && s.x + s.w > 0, 'the file is not in sight: ' + JSON.stringify(s));
  await p.setViewportSize({ width: 390, height: 844 });
  await rest();

  // ---- a pinch too short to leave, and one that is taken away, change nothing; Back goes to the map once
  await go(FILE, { lock: true });
  await state('locked');
  await p.waitForFunction(() => location.hash.startsWith('#in'));
  const steps = await p.evaluate(() => history.length);
  for (const [to, end] of [[80, 'pointerup'], [47, 'pointercancel']]) {
    await touch('pointerdown', 1, 95, 400);
    await touch('pointerdown', 2, 295, 400);
    await touch('pointermove', 1, 195 - to, 400);
    await touch('pointermove', 2, 195 + to, 400);
    await touch(end, 1, 195 - to, 400);
    await touch(end, 2, 195 + to, 400);
    await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => map.lock.state), 'locked', end);
  }
  assert.equal(await p.evaluate(() => history.length), steps, 'steps were added');
  await p.goBack();
  await state('free');
  await rest();
  await p.waitForFunction(() => location.hash.startsWith('#at'));

  // ---- the tap that stops a flight opens nothing
  await p.evaluate(() => map.run('eye.home'));
  await rest();
  const seen = await p.evaluate(() => map.chosen);
  // (all in one go: on a busy machine the flight would be over before the finger is down)
  assert(await p.evaluate(() => {
    map.run('eye.closer');
    const flies = !!map.model.way, r = map.el.getBoundingClientRect(), at = { pointerId: 1, pointerType: 'touch', clientX: 200, clientY: r.top + 400, bubbles: true };
    const e = document.elementFromPoint(200, r.top + 400);
    e.dispatchEvent(new PointerEvent('pointerdown', at));
    e.dispatchEvent(new PointerEvent('pointerup', at));
    return flies;
  }));
  await p.waitForTimeout(500);
  assert.deepEqual(await p.evaluate(() => [map.lock.state, map.chosen]), ['free', seen]);

  // ---- a text that does not come is asked for again
  await p.route(/atlas\/content\//, r => r.abort());
  await go('f:docs/PRODUCTS.md', { lock: true });
  await p.waitForSelector('.again');
  await p.unroute(/atlas\/content\//);
  await p.locator('.again').click();
  await p.waitForFunction(() => document.querySelectorAll('.cv .ln').length > 3);
  await p.evaluate(() => map.run('lock.close'));
  await state('free');

  // ---- opened by name, at the largest type
  await p.evaluate(() => { map.run('type.size', { times: 4 }); map.run('eye.home'); });
  await rest();
  await go(FILE, { lock: true });
  await state('locked');
  assert.deepEqual(wrong, []);
  console.log('the ways back: a turn, a side, Back, a lost gesture, a lost text, a filter, large type');
} finally {
  if (wrong.length) console.log(wrong);
  await browser.close();
  server.close();
  setTimeout(() => process.exit(process.exitCode || 0), 100);
}
