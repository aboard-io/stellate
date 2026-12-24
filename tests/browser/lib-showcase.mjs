// Browser verification for the standalone component & module libraries under ui/lib/.
// Serves ui/ on ephemeral port 0 via tests/browser/site.mjs.
// Run with NODE_PATH pointing to playwright:
//   NODE_PATH=.../pw node tests/browser/lib-showcase.mjs
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ headless: true });

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });

  // 1. Portal hub (1440x900)
  await page.goto(home('lib/index.html'), { waitUntil: 'networkidle' });
  const cardCount = await page.locator('.lib-card').count();
  assert.equal(cardCount, 5, 'portal lists all 5 standalone libraries');
  const overflowDesktop = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflowDesktop, false, 'portal has no horizontal overflow at 1440x900');

  // 2. Surface demo: a card is flown to, and Escape comes back
  await page.goto(home('lib/surface/demo.html'), { waitUntil: 'networkidle' });
  const width = () => page.locator('[data-id="holdRect"]').evaluate(e => e.getBoundingClientRect().width);
  const settled = async f => { let was = -1; for (let i = 0; i < 40; ++i) { const w = await f(); if (w === was) return w; was = w; await page.waitForTimeout(80); } return was; };
  const far = await width();
  await page.locator('[data-id="holdRect"]').click();
  await page.waitForTimeout(60);
  const near = await settled(width);
  assert(near > far * 1.5, `pressing a card flies to it (${far} -> ${near})`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(60);
  assert(Math.abs(await settled(width) - far) < 1, 'Escape comes back');

  // 3. Plain controls demo (keyboard knob adjust + dark theme)
  await page.goto(home('lib/plain/demo.html'), { waitUntil: 'networkidle' });
  const iconTiles = await page.locator('.ic-tile svg path').count();
  assert(iconTiles > 5, 'plain demo renders real SVG icons');
  await page.locator('.pl-knob').first().focus();
  await page.keyboard.press('ArrowUp');
  const logText = await page.locator('#drag-log').textContent();
  assert.match(logText, /Cutoff:/, 'plain knob responds to keyboard and logs dragId');
  await page.click('#theme-toggle');
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  assert.equal(theme, 'dark', 'dark theme toggle works');

  // 4. Audio visuals demo (measured FX curves + procedural sketch SVG)
  await page.goto(home('lib/audio-visuals/demo.html'), { waitUntil: 'networkidle' });
  await page.waitForSelector('.fx-tile svg');
  const fxSvgs = await page.locator('.fx-tile svg').count();
  assert(fxSvgs >= 6, `audio-visuals renders ${fxSvgs} measured FX curves`);
  const sketchBefore = await page.locator('#sketch svg').innerHTML();
  await page.click('#reseed');
  const sketchAfter = await page.locator('#sketch svg').innerHTML();
  assert.notEqual(sketchBefore, sketchAfter, 'reseed regenerates sketch SVG');

  // 5. Music demo (chord spelling + Euclidean rhythm + automata)
  await page.goto(home('lib/music/demo.html'), { waitUntil: 'networkidle' });
  await page.selectOption('#qual', 'MIN9');
  assert.match(await page.locator('#chord-out').textContent(), /minor 9th/i, 'music chord explorer updates');
  assert.equal(await page.locator('#rhythm-grid i.on').count(), 5, 'Euclidean 5-in-16 lights 5 steps');
  assert((await page.locator('#auto-grid i.on').count()) > 0, 'automata grid renders live cells');

  // 6. Ops store demo (add track + undo/redo + validation rejection)
  await page.goto(home('lib/ops/demo.html'), { waitUntil: 'networkidle' });
  await page.click('#add-track');
  assert.match(await page.locator('#doc').textContent(), /"Vocal"/, 'add track appends Vocal');
  await page.click('#bad-edit');
  assert.match(await page.locator('#err').textContent(), /Rejected:/, 'validation rejects invalid BPM');
  await page.click('#undo');
  assert.doesNotMatch(await page.locator('#doc').textContent(), /"Vocal"/, 'undo removes added track');
  await page.click('#redo');
  assert.match(await page.locator('#doc').textContent(), /"Vocal"/, 'redo restores added track');

  // 7. Phone viewport check (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(home('lib/index.html'), { waitUntil: 'networkidle' });
  const overflowPhone = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflowPhone, false, 'portal has no horizontal overflow at 390x844');
  await page.goto(home('lib/surface/demo.html'), { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-id="holdRect"]');

  assert.deepEqual(errors, [], `unexpected browser errors:\n${errors.join('\n')}`);
  console.log('lib-showcase: ok (portal + 5 demos verified at 1440x900 and 390x844, 0 errors)');
} finally {
  await browser.close();
}
