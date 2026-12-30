// ANY VIEW CAN BE KEPT: the address follows the eye, and leads back to the same place over the same thing, in the same window or in another,
// with the map shown as it was (docs/ZUI.md, "The address").
//   node tests/browser/run.mjs atlas-address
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
const browser = await chromium.launch(), p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
/** @type {string[]} */ const wrong = [];
p.on('pageerror', e => wrong.push(String(e)));
const rest = (/** @type {any} */ q = p) => q.waitForFunction(() => window.map && map.ready && !map.moving && !map.space.size.going, null, { timeout: 30000 });
/** what is at the middle, and how it lies there */
const seen = (/** @type {any} */ q = p) => q.evaluate(() => ({ ...map.model.spot(), z: map.view.z, turn: map.model.set.turn, like: map.model.set.like, lock: map.lock.state }));
try {
  await p.goto(base);
  await rest();
  assert.equal(new URL(p.url()).hash, '', 'at home there is nothing to say');
  for (const id of ['f:ui/surface.js', 'j:products/products.json#/products', 'f:docs/ZUI.md']) {
    await p.evaluate(async i => { await map.go(i); }, id);
    await rest();
    // a wheel, and then a drag, as a hand does them
    await p.mouse.move(700, 480);
    await p.keyboard.down('Control');
    for (let k = 0; k < 3; ++k) await p.mouse.wheel(0, -20);
    await p.keyboard.up('Control');
    await p.waitForTimeout(300);
    await p.mouse.down(); await p.mouse.move(640, 430, { steps: 4 }); await p.waitForTimeout(120); await p.mouse.up();
    await p.waitForTimeout(400);
    await rest();
    const was = await seen(), url = p.url();
    assert.match(new URL(url).hash, /^#at\/.+@[-\d.]+,[-\d.]+,[\d.]+$/, 'the address has the place: ' + url);
    for (const size of [{ width: 1200, height: 800 }, { width: 390, height: 844 }]) {
      const c = await browser.newContext({ viewport: size, hasTouch: size.width < 500 }), q = await c.newPage();
      await q.goto(url);
      await rest(q);
      await q.waitForTimeout(300);
      const now = await seen(q), same = size.width === 1200;
      if (same) {
        assert.equal(now.id, was.id, 'over the same thing');
        assert(Math.abs(now.z / was.z - 1) < 0.005, `as near: ${was.z} ${now.z}`);
        assert(Math.abs(now.eye[0] - was.eye[0]) < 0.01 && Math.abs(now.eye[1] - was.eye[1]) < 0.01, `at the same spot: ${was.eye} ${now.eye}`);
        assert.equal(q.url(), url, 'and the address does not wander');
      } else { // (a phone lays the first level another way, so a box has another shape there, and a small part may be gathered. What is at the middle is still in the same file)
        const file = (/** @type {string} */ i) => i.replace(/^[a-z]:/, '').split('#')[0];
        assert.equal(file(now.id), file(was.id), `on a phone it is the same place: ${was.id} ${now.id}`);
      }
      await c.close();
    }
  }
  // how it is shown goes with it
  await p.evaluate(() => { map.run('eye.home'); });
  await rest();
  await p.evaluate(() => { map.run('see.turn', { turn: 'kind' }); });
  await rest();
  const like = await p.evaluate(() => map.model.likes[0].id);
  await p.evaluate(l => { map.run('see.like', { like: l }); }, like);
  await rest();
  await p.waitForTimeout(200);
  const url = p.url();
  assert.match(url, /by=kind/);
  await p.goto('about:blank');
  await p.goto(url);
  await rest();
  await p.waitForTimeout(400);
  const now = await seen();
  assert.deepEqual([now.turn, now.like], ['kind', like], 'turned about, and one kind lit');
  // what is not an address does no harm
  for (const bad of ['#at/%E0%A4%A', '#at/@1,2', '#at/f:no@0.5,0.5,900', '#at/f:no@1e999,0,1', '#at/@0.5,0.5,-1', '#in/', '#at/@0.4,0.4,2000&scope=%7B', '#at/&by=__proto__&like=x&calm=only']) {
    await p.goto('about:blank');
    await p.goto(base + bad);
    await rest();
    assert(await p.evaluate(() => map.scene.shown.length > 3 && Number.isFinite(map.view.z)), bad);
  }
  assert.deepEqual(wrong, []);
  console.log('atlas address: pass');
} finally { await browser.close(); server.close(); server.closeAllConnections(); }
process.exit(0);
