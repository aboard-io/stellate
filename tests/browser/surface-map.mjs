// The song's Map, with the real catalog and the real Atlas renderer.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const top = ['This song', 'Songs', 'Sounds', 'Effects', 'Genres',
  'Films and pictures', 'Scripts', 'Studios and rooms', 'Manual'];
const id = 'lib/sounds/patches:flute-model';
const errors = [];
const graph = (p, cmd, args) => p.evaluate(([cmd, args]) =>
  window.S88C.exec(cmd, args || {}), [cmd, args]);
const rest = p => p.waitForFunction(() => {
  const m = window.S88Surface?.atlas;
  return m?.ready && !m.moving;
});
const heard = p => p.waitForFunction(() =>
  window.S88Audition.page.peak() > .003, null, { timeout: 20000 });
const locked = p => p.waitForFunction(id => {
  const m = window.S88Surface?.atlas;
  return m?.lock.state === 'locked' && m.lock.id === id;
}, id);

// Inspect the commands actually handed to the renderer, with its own font
// metrics. A name in the source or outline alone doesn't make it legible.
async function names(p, cdp) {
  const labels = await p.evaluate(async names => {
    const m = window.S88Surface.atlas, draw = m.draw.draw;
    let list;
    m.draw.draw = function (ops, ...args) {
      list = ops;
      return draw.call(this, ops, ...args);
    };
    m.wake();
    await m.settle();
    m.draw.draw = draw;
    const plane = m.el.getBoundingClientRect();
    return names.map(name => {
      const label = list.find(x => x.op === 'text' && x.text === name && x.a > .9);
      if (!label) return { name };
      const { size, weight, x, y, most } = label;
      const w = m.draw.measure(name, weight) * size;
      const inside = x >= 0 && y >= size && x + w <= plane.width &&
        w <= most + 1 && y + .25 * size <= plane.height;
      const clear = [1, w / 2, w - 1].every(dx =>
        document.elementFromPoint(plane.left + x + dx, plane.top + y - size / 2)
          ?.matches('.atlas-cv'));
      const covered = list.some((q, i) => {
        if (q === label || q.a < .5) return false;
        if (q.op === 'rect' && (i < list.indexOf(label) || q.r < 0)) return false;
        const text = q.op === 'text';
        const right = q.x + (text ? m.draw.measure(q.text, q.weight) * q.size : q.w);
        const bottom = q.y + (text ? .2 * q.size : q.h);
        return right > x && q.x < x + w && bottom > y - .8 * size &&
          (text ? q.y - .8 * q.size : q.y) < y + .2 * size;
      });
      return { name, inside, size, clear, covered, y };
    });
  }, top);
  for (const q of labels) {
    assert(q.inside && q.size >= 13 && q.clear && !q.covered, JSON.stringify(q));
  }
  assert(labels[0].y < labels[2].y || labels[0].y < labels[3].y);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const items = nodes.filter(n => !n.ignored && n.role.value === 'treeitem');
  for (const name of top) {
    assert(items.some(n => n.name.value.split(',')[0] === name), 'reader can reach ' + name);
  }
}

async function pinch(p, cdp) {
  const { x, y, width, height } = await p.locator('#library-plane').boundingBox();
  const touch = (type, radius) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: radius ? [-1, 1].map((side, id) => ({
      x: x + width / 2 + radius * side, y: y + height / 2, id
    })) : []
  });
  await touch('touchStart', 48);
  for (let radius = 54; radius <= 114; radius += 6) {
    await touch('touchMove', radius);
    await p.evaluate(() => new Promise(requestAnimationFrame));
  }
  await touch('touchEnd');
}

async function check(browser, viewport) {
  const context = await browser.newContext({ viewport, hasTouch: true,
    isMobile: viewport.width < 500, deviceScaleFactor: viewport.width < 500 ? 3 : 1 });
  const p = await context.newPage(), cdp = await context.newCDPSession(p);
  p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole);
  assert(await p.evaluate(() => !window.S88Atlas && !window.S88LibrarySource));
  await p.evaluate(() => { window.S88Surface.page.g.U.t = 3; });
  await p.locator('#daw .bar').getByRole('button', { name: 'Map', exact: true }).click();
  await rest(p);
  await names(p, cdp);
  const map = p.locator('#library-map'), plane = p.locator('#library-plane');
  const header = map.locator('header').first();
  const button = name => header.getByRole('button', { name, exact: true });
  await button('Outline').click();
  await map.getByRole('treeitem', { name: /^Sounds\b/ }).first().waitFor();
  const type = () => p.evaluate(() => window.S88Surface.atlas.model.set.type);
  const small = await type();
  await map.getByRole('button', { name: 'Type +', exact: true }).click();
  assert(await type() > small);
  await button('Columns').click();
  await map.getByRole('listbox').first().waitFor();
  await button('Map').click();
  await graph(p, 'go.all');
  await rest(p);

  // Find by keyboard, fly there and press. Hearing leaves the track alone.
  await plane.focus();
  await p.keyboard.press('/');
  const input = map.getByRole('searchbox');
  await input.fill('flute model');
  const hit = map.locator('.map-results button').filter({ hasText: /Flute, model/i }).first();
  await hit.waitFor();
  await hit.focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction(id => window.S88Surface.atlas.chosen === id, id);
  await rest(p);
  const at = p.url();
  assert.match(decodeURIComponent(at), /#map\/at\/lib\/sounds\/patches:flute-model/);
  const before = await p.evaluate(() => window.S88.song.tracks[3].name);
  await p.keyboard.press('Enter');
  await locked(p);
  await heard(p);
  assert.equal(await p.evaluate(() => window.S88.song.tracks[3].name), before);
  const dialog = map.getByRole('dialog');
  await dialog.locator('img').first().waitFor();
  assert.equal((await graph(p, 'go.where')).at, id);
  const opened = p.url();
  assert.match(opened, /#map\/in\//);
  await p.goBack();
  await p.waitForURL(at);
  await rest(p);
  assert.equal((await graph(p, 'go.where')).open, false);

  // A kept address opens the preview without replaying its command.
  await p.goto(opened);
  await locked(p);
  await p.reload();
  await locked(p);
  assert(!await p.evaluate(() => window.S88C.ran.some(x => x.id === 'library.hear')));
  await graph(p, 'go.back');
  await rest(p);
  const places = await graph(p, 'go.places', { text: 'flute model' });
  const address = places.items.find(x => x.id === id).address;
  await p.evaluate(() => { window.S88Surface.page.g.U.t = 3; });
  const old = await plane.elementHandle();
  await graph(p, 'go.to', { address });
  await old.waitForElementState('hidden');
  await p.waitForFunction(id => window.S88Surface.atlas?.chosen === id, id);
  await rest(p);
  await p.evaluate(id => window.S88Surface.atlas.go(id, { share: .55, now: true }), id);
  await rest(p);
  await pinch(p, cdp);
  await locked(p);
  assert.equal(await p.evaluate(() => window.S88Surface.atlas.lock.by), 'zoom');
  await dialog.getByRole('button', { name: 'Hear it' }).click();
  await heard(p);
  await dialog.getByRole('button', { name: /^Use on / }).click();
  await p.waitForFunction(() => !window.S88Surface.mapped &&
    /flute/i.test(window.S88.song.tracks[3].name));
  assert(await p.evaluate(() => window.S88C.ran.some(x =>
    x.id === 'library.use' && x.args.id === 'patches:flute-model' && x.args.t === 3)));

  await graph(p, 'go.back');
  await locked(p);
  await graph(p, 'go.all');
  await rest(p);
  assert.equal((await graph(p, 'go.where')).at, 'lib');
  await graph(p, 'go.zoom', { by: 2 });
  await rest(p);
  const here = p.url();
  await button('Song').click();
  await p.locator('#daw').waitFor();
  await p.goBack();
  await p.waitForURL(here);
  await rest(p);
  await p.evaluate(() => window.S88Surface.atlas.go('song', { now: true, share: .55 }));
  await graph(p, 'go.zoom', { by: 2.3 });
  await p.waitForFunction(() => !window.S88Surface.mapped);
  await graph(p, 'go.to', { address: '#map/manual.first-song' });
  await map.locator('.dp-page h1, .dp-page h2').first().waitFor();
  await graph(p, 'go.to', { address: '#map/in/lib%2Fgenres%2Fgenre%3Ahouse' });
  await map.locator('.sv').getByText('Beat', { exact: true }).first().waitFor();
  assert(!await p.evaluate(() => window.S88C.ran.some(x =>
    x.id === 'library.use' && x.args.id === 'genre:house')));
  const studio = 'lib/studios/studio:acid';
  await graph(p, 'go.to', { address: '#map/at/' + encodeURIComponent(studio) });
  await p.waitForFunction(id => window.S88Surface.atlas?.chosen === id, studio);
  await rest(p);
  await plane.focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => window.S88Surface.room?.id === 'studio:acid');
  await map.waitFor({ state: 'detached' });
  await p.goBack();
  await rest(p);
  assert.equal((await graph(p, 'go.where')).at, studio);
  await context.close();
  assert.deepEqual(errors, []);
}

const browser = await chromium.launch();
try {
  await check(browser, { width: 390, height: 844 });
  await check(browser, { width: 1280, height: 800 });
  console.log('song map: ok');
} finally {
  await browser.close();
}
process.exit();
