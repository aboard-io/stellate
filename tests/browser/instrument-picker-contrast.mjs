// The shared light button skin used to cover the dark picker's background.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
try {
  const p = await browser.newPage({ colorScheme: 'dark' });
  await p.goto(home('#song'));
  await p.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
  await p.evaluate(() => Reflect.get(window, 'S88InstrumentName').open(0, null, 'instruments@q=piano'));
  await p.locator('.ip-play').first().waitFor();
  for (const selector of ['.ip-up', '.ip-play']) {
    const button = p.locator(selector).first();
    for (const hover of [false, true]) {
      if (hover) await button.hover();
      const visible = await button.evaluate((/** @type {HTMLElement} */ el) => {
        const style = getComputedStyle(el);
        const luminance = (/** @type {string} */ color) => {
          const [r=0, g=0, b=0] = (color.match(/[\d.]+/g)||[]).map(n => Number(n) / 255)
            .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
          return .2126 * r + .7152 * g + .0722 * b;
        };
        const a = luminance(style.color), b = luminance(style.backgroundColor);
        return style.backgroundImage === 'none' && (Math.max(a,b)+.05)/(Math.min(a,b)+.05) >= 4.5;
      });
      assert.ok(visible, selector + (hover ? ' hover' : ' idle'));
    }
  }
} finally { await browser.close(); }
