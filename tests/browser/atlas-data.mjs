// A locked Atlas reader, using the production CSS and UMD script in Chromium. MIT
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Like site.mjs, but importing that helper also starts a server.
const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));

const browser = await chromium.launch({ timeout: 12000 }).catch(error => {
  const refused = /EPERM|EACCES|Permission denied|not permitted|deny|mach_port/i;
  if (!refused.test(error.message)) throw error;
  console.log('SKIPPED — Chromium refused by sandbox', error.message.slice(0, 220));
  process.exit(0);
});
const timeout = setTimeout(() => {
  console.error('Atlas data browser test timed out');
  process.exit(1);
}, 60000);
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = [];
  p.setDefaultTimeout(3200);
  p.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (process.env.SHOTS) await p.screenshot({ path: join(process.env.SHOTS, 'data-' + name + '.png') });
  };
  // No server needed. Both files are local and the viewer must never fetch links in the data.
  await p.setContent(`<!doctype html><style>body{margin:0}main{height:100vh}</style><main></main>`);
  const lib = join(root, 'ui/lib/atlas');
  await p.addStyleTag({ path: join(lib, 'data-view.css') });
  await p.addScriptTag({ path: join(lib, 'data-view.js') });
  await p.evaluate(() => {
    window.copied = [];
    window.start = options => {
      window.view?.close();
      const start = performance.now();
      window.view = S88AtlasData.mount(document.querySelector('main'), {
        name: 'Sounds', copy: text => copied.push(text), ...options
      });
      document.body.offsetHeight;
      return performance.now() - start;
    };
    window.escapes = 0;
    window.wheels = 0;
    document.onkeydown = e => {
      if (e.key === 'Escape') escapes++;
    };
    document.onwheel = e => {
      if (e.metaKey && !e.defaultPrevented) wheels++;
    };
    window.sample = {
      version: 2,
      instruments: {
        kick: { name: 'Kick', gain: 9, tint: '#d45500', live: true, file: 's/k.wav', layers: [3, 4] },
        hat: { name: 'Hat', gain: 10, tint: '#02c', live: true, file: 'https://test/', layers: [7] },
        clap: { name: 'Clap', gain: 1, tint: '#acb', live: false, layers: [1, 2] }
      }
    };
    start({ value: sample });
  });
  const key = k => p.keyboard.press(k);
  const read = selector => p.locator(selector).innerText();
  const act = name => p.getByRole('button', { name, exact: true }).click();
  const width = () => p.evaluate(() => document.documentElement.scrollWidth);
  assert.equal(await width(), 390);
  assert.match(await read('.dv-facts'), /version 2/);
  assert.equal(await p.locator('a').count(), 0);
  assert.equal(await p.locator('td i').count(), 3);
  assert.equal(await p.locator('caption').textContent(), 'Sounds / instruments');
  assert.equal(await p.locator('th').first().textContent(), 'Key');
  const targets = await p.evaluate(() => [...document.querySelectorAll('button, input')]
    .filter(e => e.offsetWidth).every(e => e.offsetWidth >= 44 && e.offsetHeight >= 44));
  assert(targets, 'small touch target');
  await shot('phone');
  const gain = p.locator('th').filter({ hasText: 'gain' });
  for (const [sort, first] of [['ascending', 'clap'], ['descending', 'hat'], ['none', 'kick']]) {
    await gain.locator('button').click();
    assert.equal(await gain.getAttribute('aria-sort'), sort);
    assert.match(await p.locator('td button').first().innerText(), new RegExp(first));
  }
  const numbers = await p.locator('.dv-number').first().evaluate(b => {
    const style = getComputedStyle(b);
    return [style.textAlign, style.fontVariantNumeric];
  });
  assert.deepEqual(numbers, ['right', 'tabular-nums']);
  const stick = await p.evaluate(() => {
    const pane = document.querySelector('.dv-pane');
    pane.scrollLeft = pane.scrollWidth;
    return document.querySelector('td button').getBoundingClientRect().x;
  });
  assert.equal(stick, 0);
  await p.locator('td button[aria-expanded]').first().tap();
  assert.equal(await p.getByRole('treeitem').count(), 3);
  await key('ArrowRight');
  await act('Copy path');
  await act('Copy value');
  assert.deepEqual(await p.evaluate(() => copied), ['/instruments/kick/layers/0', '3']);
  await shot('inside');
  await key('Escape');
  assert.equal(await p.getByRole('treeitem').count(), 0);
  await p.getByRole('searchbox').fill('hat');
  assert.equal(await p.locator('tr[aria-rowindex]').count(), 1);
  await key('Escape');
  assert.equal(await p.locator('tr[aria-rowindex]').count(), 3);
  await key('Escape');
  assert.equal(await p.evaluate(() => escapes), 1);
  await p.locator('.dv-pane').dispatchEvent('wheel', { metaKey: true, deltaY: 33 });
  assert.equal(await p.evaluate(() => wheels), 1);

  await p.evaluate(() => start({ value: sample, at: ['instruments', 'clap', 'layers', 1] }));
  const active = () => p.evaluate(() => document.activeElement.textContent);
  assert.match(await active(), /12$/);
  await key('ArrowLeft');
  assert.match(await active(), /layers/);
  await key('ArrowLeft');
  assert.equal(await p.locator(':focus').getAttribute('aria-expanded'), 'false');
  await key('ArrowRight');
  await key('ArrowRight');
  assert.equal(await p.locator(':focus').getAttribute('aria-posinset'), '1');
  assert.equal(await p.locator(':focus').getAttribute('aria-setsize'), '2');
  await key('ArrowDown');
  await key('ArrowUp');
  assert.equal(await p.locator(':focus').getAttribute('aria-level'), '5');
  await key('Meta+Alt+ArrowUp');
  assert.equal(await p.getByRole('treeitem').count(), 3);
  await key('Control+Alt+ArrowDown');
  await key('End');
  assert.match(await active(), /12$/);
  await key('Home');
  assert.match(await active(), /Sounds/);
  await key('v');
  assert.match(await active(), /version/);
  await shot('tree');
  await p.evaluate(() => view.find('clap'));
  assert.match(await read('[role=tree]'), /clap/);
  await act('Table');
  assert.equal(await p.locator('table').count(), 1);
  assert.deepEqual(errors, []);

  for (const ground of ['white', 'paper', 'black']) {
    const ratio = await p.evaluate(g => {
      function lum(rgb) {
        const [r, g, b] = rgb.match(/\d+/g).map(n => {
          const x = n / 255;
          return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
        });
        return .05 + .2126 * r + .7152 * g + .0722 * b;
      }
      const ratios = [];
      for (const mode of ['table', 'tree']) {
        start({ ground: g, value: sample });
        if (mode === 'tree') {
          view.show('tree');
          document.querySelector(':focus').dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowDown', ctrlKey: true, altKey: true
          }));
        }
        for (const el of document.querySelectorAll('.dv *')) {
          if (!el.offsetWidth || !el.textContent) continue;
          let bg = el;
          while (getComputedStyle(bg).backgroundColor.startsWith('rgba')) bg = bg.parentElement;
          const ratio = lum(getComputedStyle(el).color) / lum(getComputedStyle(bg).backgroundColor);
          ratios.push(Math.max(ratio, 1 / ratio));
        }
      }
      return Math.min(...ratios);
    }, ground);
    console.log(ground, ratio.toFixed(2));
    assert(ratio >= 4.5);
  }
  await p.evaluate(() => start({
    value: { 'a/b': { '~': '<img src="oops">' } }, at: ['a/b', '~']
  }));
  assert.equal(await p.locator('img').count(), 0);
  await act('Copy path');
  assert.equal(await p.evaluate(() => copied.at(-1)), '/a~1b/~0');
  await p.setViewportSize({ width: 1280, height: 860 });
  await p.evaluate(() => start({ ground: 'black', value: sample, u: 4 }));
  assert.equal(await width(), 1280);
  assert.equal(await p.locator('.dv-token').first().evaluate(e => getComputedStyle(e).fontSize), '56px');
  await shot('large');
  const timing = await p.evaluate(() => {
    window.big = Array.from({ length: 100000 }, (_, i) => ({
      name: 'Sound ' + i, gain: i / 100, live: !!(i % 2), layers: [i, i + 1]
    }));
    return start({ value: big });
  });
  console.log('100k table mount + layout', timing, 'ms');
  assert(timing < 150);
  await shot('large-table');
  const check = async selector => p.evaluate(async selector => {
    const pane = document.querySelector('.dv-pane');
    const table = !!pane.querySelector('table');
    const top = pane.getBoundingClientRect().top;
    const bottom = top + pane.clientHeight;
    const start = top + (table ? 44 : 0);
    let peak = 0;
    for (const f of [0.5, 0.99, 0.001, 0.31, 0, 0.76, 1]) {
      pane.scrollTop = pane.scrollHeight * f;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rows = [...pane.querySelectorAll(selector)];
      peak = Math.max(rows.length, peak);
      if (table && pane.querySelector('th').getBoundingClientRect().top !== top) return 'header moved';
      let covered = start;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        if (rect.top > covered + 1) return 'gap at ' + f;
        covered = Math.max(covered, rect.bottom);
      }
      if (covered < bottom - 1) return 'short at ' + f;
    }
    const last = [...pane.querySelectorAll(selector)].at(-1);
    return { peak, last: last.innerText };
  }, selector);
  const stats = await check('tr[aria-rowindex]');
  console.log('table', stats);
  assert(stats.peak < 45 && stats.last.includes('99999'));
  const treeTime = await p.evaluate(() => {
    const t = performance.now();
    view.show('tree');
    document.body.offsetHeight;
    return performance.now() - t;
  });
  console.log('100k tree switch + layout', treeTime, 'ms');
  assert(treeTime < 150);
  const tree = await check('[role=treeitem]');
  console.log('tree', tree);
  assert(tree.peak < 45 && tree.last.includes('99999'));
  await p.evaluate(() => start({ value: big, at: [88000, 'gain'] }));
  assert.match(await active(), /880/);
  assert(await p.locator(':focus').evaluate(b => {
    const rect = b.getBoundingClientRect();
    return rect.top >= document.querySelector('th').getBoundingClientRect().bottom
      && rect.bottom <= innerHeight && b.getAttribute('aria-current') === 'true';
  }));
  await p.evaluate(() => view.close());
  assert.equal(await p.locator('main > *').count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  clearTimeout(timeout);
}
