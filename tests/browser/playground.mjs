// Playground opens on the page: the map draws its players, a press plays, a drag moves one, the mixer opens, and leaving gives the song back.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  /** @type {string[]} */ const errors = [];
  p.on('pageerror', (/** @type {Error} */ e) => errors.push(String(e.stack).slice(0, 300)));
  await p.goto(home('#lab:playground/in'));
  const lab = p.frameLocator('iframe').first(); // (a lab is a page of its own in the page)
  await lab.locator('.pf canvas[aria-label]').waitFor({ timeout: 30000 });
  assert.equal(await lab.locator('.pf-roles button').count(), 7, 'six players, and all of them');
  const portraits=lab.locator('.pf-role img');
  await portraits.nth(5).waitFor();
  assert.equal(await portraits.count(),6);
  await portraits.evaluateAll((/** @type {HTMLImageElement[]} */ images)=>Promise.all(images.map(img=>img.decode())));
  const row=lab.locator('.pf-roles');
  assert(await row.evaluate((/** @type {HTMLElement} */ el)=>el.scrollWidth<=el.clientWidth),'the band fits in one row');
  const toggle=lab.locator('.pf footer button',{hasText:'Ensemble'});
  const panel=lab.locator('.pf-inspector');
  await toggle.click();
  await panel.locator('select[data-key=mode]').waitFor();
  assert(await panel.evaluate((/** @type {HTMLElement} */ el)=>el.scrollWidth<=el.clientWidth),'desktop inspector fits');
  await p.setViewportSize({width:390,height:844});
  await p.frames()[1]?.waitForFunction(()=>innerWidth<=390);
  assert(await row.evaluate((/** @type {HTMLElement} */ el)=>el.scrollWidth>el.clientWidth),'the phone scrolls the same row');
  assert(await panel.evaluate((/** @type {HTMLElement} */ el)=>el.clientHeight>80&&el.scrollWidth<=el.clientWidth),'phone inspector fits');
  await toggle.click();
  await lab.locator('.pf-role[data-role="4"]').click();
  assert.equal(await lab.locator('.pf-role[aria-pressed=true]').getAttribute('data-role'),'4');
  await p.setViewportSize({width:1280,height:800});
  await p.frames()[1]?.waitForFunction(()=>innerWidth>750);
  await lab.locator('.pf-role[data-role="0"]').click();
  await lab.locator('[data-pg=play]').click();
  await lab.locator('[data-pg=stop]:not([hidden])').waitFor();
  await lab.locator('.pf input[type=search]').fill('JUNGLE');
  await lab.locator('.pf-results button').first().click();
  await lab.locator('.pf-roles', { hasText: 'JUNGLE' }).waitFor();
  await lab.locator('.pf header button').last().click();
  await lab.locator('.pg-node').first().waitFor({ timeout: 30000 });
  assert.equal(await lab.locator('.pg-node').count(), 6, 'the six sounds of the mixer');
  const box = await lab.locator('.pg-node').nth(1).boundingBox(); assert(box);
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.mouse.move(box.x - 60, box.y + 40, { steps: 6 }); await p.mouse.up();
  await lab.locator('[data-pg=stop]:not([hidden])').waitFor();
  assert.deepEqual(errors, []);
  console.log('playground: the map and the mixer open, play and answer a drag');
} finally { await browser.close(); }
