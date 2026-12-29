// node tests/browser/run.mjs atlas-columns
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { serveSpace } from '../../tools/atlas/spaces/serve.mjs';
import { indexTree } from '../../tools/atlas/spaces/tree.mjs';
/** @typedef {import('../../tools/atlas/spaces/tree.mjs').Thing} Thing */

// A known order and depth, independent of what is in this checkout.
const documentId = 'f:lake.md';
/** @param {string} id @param {string} name @param {Thing[]} [kids] */
const place = (id, name, kids) => ({
  id, name, ...(kids ? { kids } : {}), ordered: true, kind: 'place', size: 3, note: 'Near the coast'
});
/** @type {Thing[]} */ let things = [
  { ...place(documentId, 'Lake'), words: true },
  { ...place('delta & bay', 'Delta'), words: true },
  { ...place('f:places.json', 'Names'), words: true }
];
for (let i = 5; i > 0; --i) {
  things = [place('in' + i, 'Region ' + i, things), place('other' + i, 'Bay ' + i)];
}
const index = indexTree({
  title: 'Places', unit: 'words', likes: [], ordered: true, things,
  read: id => id === 'f:places.json' ? { text: '{"name":"Lake"}', end: 'json' }
    : { text: id === documentId ? '# Water\n\nA lake' : 'A delta' }
});
// The fixture already returns the text as written.
const content = index.readContent;
index.readContent = (/** @type {string} */ id, /** @type {number | undefined} */ from) => content(id.replace(/~written$/, ''), from);
/** @type {string[]} */ const errors = [];
const browser = await chromium.launch();
const server = await serveSpace(index, { port: 0 });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', hasTouch: true
  });
  page.on('pageerror', e => errors.push(e.message));
  const rest = () => page.waitForFunction(() => window.map?.ready && !map.moving &&
    !map.space.size.going && !document.querySelector('.browser-lists[aria-busy=true]'));
  const button = (/** @type {string} */ name) => page.getByRole('button', { name, exact: true });
  const key = (/** @type {string} */ k) => page.keyboard.press(k);
  const boxes = page.locator('.browser-lists [role=listbox]');
  const current = page.locator('.browser-lists [role=option][tabindex="0"]');
  const preview = page.locator('.browser-preview');
  const grip = page.getByRole('separator', { name: 'Preview height' });
  const chosen = () => page.evaluate(() => map.chosen);
  await page.goto(server.url + 'atlas.html');
  await rest();
  await button('More').click();
  await page.getByRole('menuitem', { name: 'Browser' }).click();
  await rest();
  assert.match(page.url(), /&view=browser/);
  await key('Home');
  await rest();
  assert.equal(await chosen(), 'in1');
  assert.equal(await boxes.count(), 2);
  // The same bar, key and colors as the map's, and what holds things is shown as on the map
  assert(await page.locator('#bar').isVisible() && await page.locator('#key').isVisible());
  assert(!await page.locator('.access-bar').first().isVisible());
  assert.equal(await page.locator('.browser-map canvas').count(), 1);
  for (let i = 2; i <= 5; ++i) {
    await key('ArrowRight');
    await rest();
    assert.equal(await chosen(), 'in' + i);
  }
  assert.equal(await boxes.count(), 4);
  await key('ArrowRight');
  await rest();
  await preview.locator('.dp h1').waitFor();
  assert.equal(await chosen(), documentId);
  assert.equal(await current.count(), 1);
  assert(await current.evaluate(e => e === document.activeElement));
  assert.match(await page.locator('#bar .where').innerText(), /Region 1/);
  await key('Tab');
  assert(await grip.evaluate(e => e === document.activeElement));
  const before = await preview.boundingBox();
  await key('ArrowUp');
  const after = await preview.boundingBox();
  assert(after && before && after.height > before.height);
  await key('Tab');
  assert(await preview.evaluate(e => e === document.activeElement));
  await key('Escape');
  await key('d');
  await rest();
  assert.equal(await chosen(), 'delta & bay');
  await preview.locator('.cv .ln').first().waitFor();
  const url = page.url();
  assert.match(url, /#at\/delta%20%26%20bay&view=browser$/);
  await page.reload();
  await rest();
  assert.equal(await chosen(), 'delta & bay');
  assert.equal(await grip.getAttribute('aria-valuenow'), '55');
  assert.equal(page.url(), url);
  const handle = await grip.boundingBox();
  assert(handle);
  const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 60, { steps: 3 });
  await page.mouse.up();
  assert(Number(await grip.getAttribute('aria-valuenow')) < 55);
  await current.focus();
  await key('Enter');
  await page.waitForFunction(() => map.lock.state === 'locked');
  assert.equal(await page.locator('#map').getAttribute('data-view'), 'map');
  await key('Escape');
  await page.waitForFunction(() => map.lock.state === 'free' &&
    /** @type {HTMLElement} */ (document.querySelector('#map')).dataset['view'] === 'browser');
  await rest();
  await page.evaluate(() => map.go('f:places.json', { now: true }));
  const tree = preview.locator('.dv [role=tree]');
  await tree.waitFor();
  assert(await tree.evaluate(e => e.clientWidth > 100 && e.clientHeight > 44));
  await page.evaluate(id => map.go(id, { now: true }), documentId);
  await rest();
  // (the columns follow the map a frame later)
  await page.waitForFunction(id =>
    /** @type {HTMLElement | null} */ (document.querySelector('.browser-lists [tabindex="0"]'))?.dataset['id'] === id, documentId);
  await page.setViewportSize({ width: 320, height: 720 });
  await rest();
  await page.waitForFunction(() => document.querySelectorAll('[role=listbox]').length === 1);
  await page.locator('#bar [data-k=up]').tap();
  await rest();
  assert.equal(await chosen(), 'in5');
  await current.tap();
  await rest();
  assert.equal(await boxes.count(), 1);
  await page.getByRole('option', { name: /Lake/ }).tap();
  await rest();
  assert.equal(await chosen(), documentId);
  await page.evaluate(() => map.run('type.size', { times: 4 }));
  await rest();
  assert.equal(await page.evaluate(() => map.model.set.type), 4);
  assert(await page.locator('.atlas-access').evaluate(e => e.scrollWidth <= e.clientWidth));
  // (found and measured at once: the list may be drawn anew between the two)
  assert(await page.evaluate(() => { const e = /** @type {HTMLElement} */ (document.querySelector('.browser-lists [role=option][tabindex="0"]')); return e.offsetHeight >= 44 && e.scrollWidth <= e.clientWidth; }));
  assert.deepEqual(errors, []);
  console.log('Browser passed navigation, preview, address, touch and large type');
} finally {
  await browser.close();
  await server.close();
}
