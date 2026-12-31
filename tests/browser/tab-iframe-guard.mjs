// Regression: pressing Tab inside Room or Canvas iframe controls must keep focus inside the iframe
// instead of hijacking Tab to cycle the top-level view.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(10000);
  await page.goto(home(''));
  await page.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole, null, { timeout: 60000 });

  for (const targetView of ['room', 'canvas']) {
    await page.evaluate((/** @type {string} */ v) => Reflect.get(window, 'S88C').exec('go.shell', { name: v }), targetView);
    const frameEl = await page.waitForSelector('.room iframe', { timeout: 15000 });
    await page.waitForTimeout(700);
    const frame = await frameEl.contentFrame();
    assert.ok(frame, `expected iframe for ${targetView}`);

    const hasFocus = await frame.evaluate(() => {
      const el = Array.from(document.querySelectorAll('button, input[type=range], [role=slider], select, a[href]')).find(n => {
        const r = n.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !n.hasAttribute('disabled');
      });
      if (!(el instanceof HTMLElement)) return false;
      el.focus();
      return document.activeElement === el;
    });
    assert.ok(hasFocus, `expected visible focusable control inside ${targetView} iframe`);

    await page.keyboard.press('Tab');
    await page.waitForTimeout(300);

    const roomAfter = await page.evaluate(() => Reflect.get(window, 'S88Surface').room?.id || null);
    const expectedRoom = targetView === 'room' ? 'room' : 'lab:handwriting';
    assert.equal(roomAfter, expectedRoom, `Tab inside ${targetView} iframe control must not switch view (got ${roomAfter})`);
  }
  console.log('ok   tab-iframe-guard');
} finally {
  await browser.close();
}
