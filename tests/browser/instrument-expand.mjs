// The DAW's button reset used to erase the naturals only inside the expanded face.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
try {
  /** @type {[string,number][]} */
  const cases = [['Field Case', 1440], ['Chandelier', 1440], ['Chandelier', 390]];
  for (const [name,width] of cases) {
    const p = await browser.newPage({ viewport: { width, height: 940 }, hasTouch: width < 500 });
    await p.goto(home('#song'));
    await p.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
    await p.evaluate(async () => {
      await Reflect.get(window, 'S88Instruments').ready();
      await Reflect.get(window, 'S88C').run('track.add', { mode: 0 });
      const g = Reflect.get(window, 'S88Surface').page.g;
      Object.assign(g.U, { t: Reflect.get(window, 'S88').song.tracks.length - 1, tab: 'sound', shut: false });
      g.paint();
    });
    const header = p.locator('.draw .inst header').first();
    await header.locator('.instrument-label').waitFor();
    assert(await header.evaluate((/** @type {HTMLElement} */ h) => h.scrollWidth <= h.clientWidth + 1 &&
      (h.querySelector('.instrument-label')?.getBoundingClientRect().height ?? Infinity) <= 20), 'Init title stays on one line');
    await p.evaluate(() => Reflect.get(window, 'S88Surface').finder.open('racks'));
    await p.locator('.finder .row:visible', { hasText: new RegExp('^' + name + '$', 'i') }).first().click();
    await p.evaluate(() => {
      Reflect.get(window, 'S88Surface').finder.close();
      const g = Reflect.get(window, 'S88Surface').page.g;
      Object.assign(g.U, { tab: 'sound', shut: false });
      g.paint();
    });
    const expand = p.locator('.draw [data-k="preset.big"]');
    await header.locator('.instrument-label').filter({ hasText: new RegExp(name, 'i') }).waitFor();
    await expand.click();
    if (width < 500) {
      // Small screens use the rack's shared keyboard below the panel.
      await p.locator('.r-face .rk-w').first().waitFor();
      await p.close();
      continue;
    }
    const key = p.locator('.r-face .cl-key[data-rk-key="60"]').first();
    await key.waitFor();
    assert(await key.evaluate((/** @type {HTMLElement} */ e) => getComputedStyle(e).backgroundImage !== 'none'), name);
    await p.close();
  }
} finally {
  await browser.close();
}
