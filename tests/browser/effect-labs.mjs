// S88_ENGINE_DIR=build/mine node tests/browser/effect-labs.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
// Give site.mjs an origin and fulfil every request locally, without opening a socket.
process.argv[2] = 'http://localhost/';
const { chromium, home } = await import('./site.mjs');
const b = await chromium.launch(), errors = [];
async function shoot(type, width, height) {
  const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 500 });
  p.setDefaultTimeout(8000);
  p.on('pageerror', err => { errors.push(err.message); console.error(String(err.stack).slice(0,420)); });
  await p.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'http://localhost') return route.abort();
    const name = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
    const root = resolve(/^s88engine\.(js|wasm)$/.test(name) ? process.env.S88_ENGINE_DIR || 'ui' : 'ui');
    const path = resolve(root, name);
    if (!path.startsWith(root + sep) || !existsSync(path)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ path, headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } });
  });
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 45000 });
  const t = await p.evaluate(type => {
    const t = S88.song.tracks.findIndex(x => x.mode === 0), g = S88Surface.page.g;
    while (S88.song.tracks[t].inserts?.length && S88C.exec('insert.remove',{t,slot:0}) !== false);
    S88C.exec('insert.add',{ t, type });
    Object.assign(g.U,{t,tab:'effects',shut:false});
    g.paint();
    return t;
  }, type);
  const shot = async name => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: 'build/shots/' + type.toLowerCase() + '-' + width + '-' + name + '.png' });
  };
  try {
    await p.locator('[data-k="tracks.' + t + '.inserts.0.open"]').first().click();
    await p.locator('.lab .rg').first().waitFor();
    await shot('preset');
    await p.locator('.ff-wider').click();
    await p.locator('.lab-pane.matrix').waitFor();
    await p.locator('.lab-pane.matrix button').filter({ hasText: 'Add route' }).click();
    await p.locator('.lab-wire').first().waitFor();
    await shot('matrix');
    assert.equal(await p.locator('.ff-body').evaluate(e => e.scrollWidth>e.clientWidth+1),false);
    await p.locator('.lab-wire button').filter({ hasText: 'Remove' }).first().click();
    assert.equal(await p.locator('.lab-wire').count(),0);
    console.log('ok   '+type+' '+width);
  } catch (e) { await shot('error'); throw e; }
  finally { await p.close(); }
}
try {
  for (const type of ['FUZZLAB','FILTERLAB']) for (const [w,h] of [[1440,900],[390,844]]) await shoot(type,w,h);
  assert.deepEqual(errors,[]);
} finally { await b.close(); }
