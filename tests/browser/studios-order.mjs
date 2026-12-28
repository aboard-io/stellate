import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
const b = await chromium.launch(), errors = [];
try {
  const p = await b.newPage({viewport:{width:1280,height:850}});
  p.setDefaultTimeout(15000);
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(site + '#map');
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.waitForFunction(() => [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map.scene?.of('rooms.experiments'));
  const order = await p.evaluate(() => {
    const map = [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map;
    return map.scene.shown.filter(e => ['room','rooms.racks','rooms.video','rooms.lessons','rooms.experiments'].includes(e.id)).map(e => e.id);
  });
  assert.deepEqual(order, ['room','rooms.racks','rooms.video','rooms.lessons','rooms.experiments']);
  await p.evaluate(() => S88App.nav.library('studios'));
  const hall = p.locator('[aria-labelledby^="hall-"]');
  await hall.first().waitFor();
  assert.equal(await hall.first().locator('[role=option]').first().getAttribute('data-id'), 'room');
  await hall.first().locator('[data-id="lib/racks"]').click();
  await hall.locator('[data-id="lab:drone"]').waitFor();
  assert.deepEqual(await hall.locator('h3').allTextContents(), ['Classics','Modular','Experimental']);
  await p.evaluate(() => localStorage.setItem('s88.drone-lab.view','panel'));
  await hall.locator('[data-id="lab:drone"]').click();
  await p.frameLocator('.room iframe').locator('.is-machine').waitFor();
  assert.deepEqual(errors, []);
} finally { await b.close(); }
