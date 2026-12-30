// Shared actions and InfoSliders in the arranger, with and without room for view icons.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
/** @type {string[]} */
const errors = [];
try {
  for (const phone of [false, true]) {
    const page = await browser.newPage({ viewport: { width: phone ? 390 : 1360, height: 850 }, hasTouch: phone, isMobile: phone });
    page.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
    await page.goto(home('#song'));
    await page.waitForFunction(() => 'S88Surface' in window && window.S88Surface &&
      typeof window.S88Surface === 'object' && 'whole' in window.S88Surface && window.S88Surface.whole &&
      document.querySelector('.dktabs button .pl-sign svg'));
    await page.evaluate(() => document.fonts.ready);
    for (const width of phone ? [430, 390, 375, 360] : [1360, 1280, 980, 1500]) {
      await page.setViewportSize({ width, height: 850 });
      await page.waitForFunction(() => {
        const bar = document.querySelector('header.bar');
        return !!bar && bar.scrollWidth <= bar.clientWidth + 1 && bar.getBoundingClientRect().right <= innerWidth + 1;
      }, null, { timeout: 5000 });
      const position = await page.evaluate(() => {
        const el = document.querySelector('header.bar .pos');
        if (!el) throw Error('Missing transport position');
        const previous = el.textContent;
        el.textContent = '128.4.1';
        const style = getComputedStyle(el);
        const fits = parseFloat(style.fontSize) >= 12 && style.whiteSpace === 'nowrap' &&
          el.scrollWidth <= el.clientWidth && el.clientWidth > 0;
        el.textContent = previous;
        return [fits, el.clientWidth];
      });
      assert.ok(position[0], width + ' counter ' + position);
      const wrapped = await page.locator('header.bar .lcd > *').evaluateAll((/** @type {HTMLElement[]} */ items) =>
        items.filter(e => e.offsetWidth && (getComputedStyle(e).whiteSpace !== 'nowrap' || e.scrollWidth > e.clientWidth + 1))
          .map(e => e.textContent));
      assert.deepEqual(wrapped, [], width + ' transport');
      const dock = await page.locator('.dktabs').evaluate((/** @type {HTMLElement} */ tabs) => ({
        cut: tabs.scrollWidth > tabs.clientWidth + 1,
        small: Math.min(...Array.from(tabs.children).map(b => b instanceof HTMLElement ? Math.min(b.offsetWidth, b.offsetHeight) : 0)),
        names: Array.from(tabs.children).every(b => b.textContent?.trim() && b.querySelector('.pl-sign[aria-hidden=true]')),
      }));
      assert.ok((!dock.cut || width === 360) && dock.names && dock.small >= (phone ? 44 : 24), width + ' ' + JSON.stringify(dock));
    }
    const look = await page.evaluate(() => {
      /** @param {Window} w @returns {w is Window & { S88Plain: {
       * h(tag:string, attrs:{class:string}): HTMLElement,
       * grid(style:CSSStyleDeclaration): {mod:number, unit:number, cell:number, six:number},
       * action(label:string, attrs:{'aria-pressed'?:string}, opts:{variant?:'toggle', compact?:boolean, command?:string}): HTMLButtonElement
       * } }} */
      const hasPlain = w => 'S88Plain' in w && !!w.S88Plain && typeof w.S88Plain === 'object' &&
        'h' in w.S88Plain && 'grid' in w.S88Plain && 'action' in w.S88Plain;
      if (!hasPlain(window)) throw Error('Missing plain controls');
      const P = window.S88Plain, host = P.h('div', { class: 'pl' });
      const grid = P.grid(getComputedStyle(document.documentElement));
      if (grid.mod !== 6 || grid.cell !== grid.unit + 6 || grid.six !== grid.cell * 6 - 6) throw Error('Grid mismatch');
      const toggle = P.action('Reverse', { 'aria-pressed': 'false' }, { variant: 'toggle', command: 'clip.reverse' });
      const compact = P.action('Edit', {}, { compact: true });
      host.append(toggle, compact);
      document.body.append(host);
      const pile = P.h('div', { class: 'rg-pile' });
      pile.style.setProperty('--rows', '2');
      const row = () => P.h('div', { class: 'rg' });
      pile.append(row(), row());
      host.append(pile);
      const a = pile.firstElementChild?.getBoundingClientRect(), b = pile.lastElementChild?.getBoundingClientRect();
      if (!a || !b) throw Error("Missing slider rows");
      if (a.height !== grid.unit || b.top - a.top !== grid.cell) throw Error('Slider row mismatch ' + [a.height, b.top - a.top]);
      const off = getComputedStyle(toggle).backgroundColor;
      toggle.setAttribute('aria-pressed', 'true');
      const result = [toggle.offsetHeight, compact.offsetHeight, !!toggle.querySelector('svg'), off !== getComputedStyle(toggle).backgroundColor];
      host.remove();
      return result;
    });
    assert.deepEqual(look, phone ? [45, 45, true, true] : [30, 24, true, true]);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
