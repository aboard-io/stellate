// Open the routes directly so this check does not depend on the library layout.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { held, whole } from './room.mjs';

const links = ['video', 'room:harmony/in', 'room:remix', 'room:remix/in', 'room/in'];
const browser = await chromium.launch();
const errors = [];
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    page.on('pageerror', error => errors.push(error.message));
    for (const route of links) {
      const place = route.replace(/\/in$/, '');
      await page.goto('about:blank');
      await page.goto(home('#' + route));
      await whole(page);
      await page.waitForFunction(id => window.S88Surface.app.state.front === id, place, { timeout: 20000 });
      if (place === 'room') {
        // The Room draws into a frame and has no text in its outer panel.
        await held(page, place).ready();
        continue;
      }
      const panel = page.locator(`.za-f[data-place="${place}"]`);
      assert((await panel.innerText()).trim().length > 3, `#${route} is empty at ${viewport.width}px`);
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
console.log('room links open the requested places on desktop and phone');
