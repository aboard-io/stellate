// A locked Atlas reader, using the production CSS and script in Chromium. MIT
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { BRIDGE, plain } from '../../tools/atlas/plain.mjs';
import { fileURLToPath } from 'node:url';

// Like site.mjs, but importing that helper also starts a server.
/** @type {{ chromium: typeof import('./site.mjs').chromium }} */
const pw = createRequire(import.meta.url)('playwright');
const { chromium } = pw;
const root = fileURLToPath(new URL('../../', import.meta.url));

const browser = await chromium.launch({ timeout: 12000 }).catch((/** @type {Error} */ error) => {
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
  /** @type {string[]} */ const errors = [];
  p.setDefaultTimeout(3200);
  p.on('pageerror', e => errors.push(e.message));
  const shot = async (/** @type {string} */ name) => {
    if (!process.env['SHOTS']) return;
    await p.screenshot({ path: join(process.env['SHOTS'], 'data-' + name + '.png') });
  };
  // No server needed. Both files are local and the viewer must never fetch links in the data.
  const style = '<style>body{margin:0}main{height:100vh}</style>';
  await p.setContent('<!doctype html>' + style + '<main></main>');
  const lib = join(root, 'ui/lib/atlas');
  for (const file of ['look.css', 'data-view.css']) await p.addStyleTag({ path: join(lib, file) });
  await p.addScriptTag({ content: plain(BRIDGE) });
  await p.evaluate(() => {
    window.copied = [];
    window.start = options => {
      window.view?.close();
      const start = performance.now();
      const main = document.querySelector('main');
      if (!(main instanceof HTMLElement)) throw Error('missing main');
      window.view = S88AtlasData.mount(main, {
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
        kick: { name: 'Kick', gain: 9, tint: '#d45500', live: true, file: 's/k.wav',
          layers: [3, 4] },
        hat: { name: 'Hat', gain: 10, tint: '#02c', live: true, file: 'https://test/',
          layers: [7] },
        clap: { name: 'Clap', gain: 1, tint: '#acb', live: false, layers: [1, 2] }
      }
    };
    start({ value: sample });
  });
  const key = (/** @type {string} */ k) => p.keyboard.press(k);
  const read = (/** @type {string} */ selector) => p.locator(selector).innerText();
  const act = (/** @type {string} */ name) => p.getByRole('button', { name, exact: true }).click();
  const width = () => p.evaluate(() => document.documentElement.scrollWidth);
  assert.equal(await width(), 390);
  assert.match(await read('.dv-facts'), /version\s+2/);
  assert.equal(await p.locator('a').count(), 0);
  assert.equal(await p.locator('td i').count(), 3);
  assert.equal(await p.locator('caption').textContent(), 'Sounds / instruments');
  assert.equal(await p.locator('th').first().textContent(), 'Key');
  const targets = await p.evaluate(() => [...document.querySelectorAll('button, input')]
    .filter(e => e instanceof HTMLElement && e.offsetWidth).every(e => e instanceof HTMLElement && e.offsetWidth >= 44 && e.offsetHeight >= 44));
  assert(targets, 'small touch target');
  await shot('phone');
  const settle = () => p.evaluate(() =>
    new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const fits = async () => {
    await settle();
    const problems = await p.evaluate(() => {
      const pane = document.querySelector('.dv-pane');
      if (!(pane instanceof HTMLElement)) throw Error('missing .dv-pane');
      const width = pane.getBoundingClientRect().width;
      /** @type {string[]} */ const bad = [];
      for (const el of document.querySelectorAll('.dv, .dv *')) {
        if (!(el instanceof HTMLElement) || !el.offsetWidth || el.closest('option')) continue;
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const label = el.tagName + '.' + el.className;
        if (box.width > width + 1) bad.push(label + ' too wide');
        if (style.textOverflow === 'ellipsis') bad.push(label + ' ellipsis');
        if (el.matches('caption, input, select')) continue;
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) bad.push(label + ' scroll');
      }
      return bad;
    });
    assert.deepEqual(problems, []);
  };
  const sortBy = p.getByRole('combobox', { name: 'Sort by' });
  const cards = p.locator('tr[role=row]');
  const titles = cards.locator('.dv-heading .dv-token');
  await fits();
  assert.equal(await p.getByRole('table').count(), 1);
  assert.equal(await p.getByRole('columnheader').count(), 0);
  assert.equal(await p.getByRole('row').count(), 3);
  assert.equal(await cards.first().getByRole('cell').first().getAttribute('aria-label'), 'name');
  assert.deepEqual(await titles.allTextContents(), ['Kick', 'Hat', 'Clap']);
  assert.equal(await cards.last().locator('.dv-empty').innerText(), '1 empty');
  const sorts = /** @type {const} */ ([['gain ↑', 'Clap'], ['gain ↓', 'Hat'], ['Original order', 'Kick']]);
  for (const [label, first] of sorts) {
    await sortBy.selectOption({ label });
    assert.equal(await titles.first().innerText(), first);
  }
  await cards.first().locator('button[aria-expanded]').tap();
  await key('ArrowRight');
  await act('Copy path');
  assert.equal(await p.evaluate(() => copied.pop()), '/instruments/kick/layers/0');
  await fits();
  await key('Escape');
  assert.equal(await p.getByRole('treeitem').count(), 0);

  // At the boundary the original sticky headers and horizontal scrolling remain.
  await p.setViewportSize({ width: 700, height: 844 });
  await settle();
  assert.equal(await sortBy.count(), 0);
  const gain = p.locator('th').filter({ hasText: 'gain' });
  for (const [sort, first] of /** @type {const} */ ([['ascending', 'clap'], ['descending', 'hat'], ['none', 'kick']])) {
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
    const btn = document.querySelector('td button');
    if (!(pane instanceof HTMLElement) || !btn) throw Error('missing table');
    pane.scrollLeft = pane.scrollWidth;
    return btn.getBoundingClientRect().x;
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

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => start({ value: sample, at: ['instruments', 'clap', 'layers', 1] }));
  const active = () => p.evaluate(() => document.activeElement?.textContent || '');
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
      function lum(/** @type {string} */ rgb) {
        const [r = 0, g = 0, b = 0] = (rgb.match(/\d+/g) || []).map(n => {
          const x = Number(n) / 255;
          return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
        });
        return .05 + .2126 * r + .7152 * g + .0722 * b;
      }
      /** @type {number[]} */ const ratios = [];
      for (const mode of ['table', 'tree']) {
        start({ ground: g, value: sample });
        if (mode === 'tree') {
          view.show('tree');
          document.querySelector(':focus')?.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'ArrowDown', ctrlKey: true, altKey: true
          }));
        }
        for (const el of document.querySelectorAll('.dv *')) {
          if (!(el instanceof HTMLElement) || !el.offsetWidth || !el.textContent) continue;
          /** @type {HTMLElement | null} */ let bg = el;
          while (bg && getComputedStyle(bg).backgroundColor.startsWith('rgba')) bg = bg.parentElement;
          if (!bg) continue;
          const fill = getComputedStyle(bg).backgroundColor;
          const ratio = lum(getComputedStyle(el).color) / lum(fill);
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
  const size = await p.locator('.dv-token').first().evaluate(e => getComputedStyle(e).fontSize);
  assert.equal(size, '56px');
  await shot('large');
  const timing = await p.evaluate(() => {
    window.big = Array.from({ length: 100000 }, (/** @type {undefined} */ _, i) => ({
      name: 'Sound ' + i, gain: i / 100, live: !!(i % 2), layers: [i, i + 1]
    }));
    return start({ value: big });
  });
  console.log('100k table mount + layout', timing, 'ms');
  assert(timing < 150);
  await shot('large-table');
  const check = async (/** @type {string} */ selector) => {
    const got = await p.evaluate(async selector => {
    const pane = document.querySelector('.dv-pane');
    if (!(pane instanceof HTMLElement)) return 'missing .dv-pane';
    const th = pane.querySelector('th');
    const table = !!(th instanceof HTMLElement && th.offsetWidth);
    const top = pane.getBoundingClientRect().top;
    const bottom = top + pane.clientHeight;
    const start = top + (table ? 44 : 0);
    let peak = 0;
    for (const f of [0.5, 0.99, 0.001, 0.31, 0, 0.76, 1]) {
      pane.scrollTop = pane.scrollHeight * f;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rows = pane.querySelectorAll(selector);
      peak = Math.max(rows.length, peak);
      if (table && pane.querySelector('th')?.getBoundingClientRect().top !== top) {
        return 'header moved';
      }
      let covered = start;
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        if (rect.top > covered + 1) return 'gap at ' + f;
        covered = Math.max(covered, rect.bottom);
      }
      if (covered < bottom - 1) return 'short at ' + f;
    }
    const last = [...pane.querySelectorAll(selector)].at(-1);
    if (!(last instanceof HTMLElement)) return 'missing last';
    return { peak, last: last.innerText };
  }, selector);
    if (typeof got === 'string') assert.fail(got);
    return got;
  };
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
    const th = document.querySelector('th');
    return !!th && rect.top >= th.getBoundingClientRect().bottom
      && rect.bottom <= innerHeight && b.getAttribute('aria-current') === 'true';
  }));
  // The window stays wide. Only the reader changes size.
  const resize = async (/** @type {number} */ width) => {
    await p.locator('main').evaluate((main, w) => { main.style.width = w + 'px'; }, width);
    await settle();
  };
  await resize(390);
  await p.evaluate(() => {
    const code = 'src/' + 'x'.repeat(650);
    const prose = 'These words should wrap under the start of the sentence. '.repeat(8);
    const label = 'long'.repeat(36);
    const value = [0, 1, 2].map(id => ({
      id, title: 'Row ' + id, available: false, missing: null, note: '', [label]: code, prose
    }));
    if (value[1]) Object.assign(value[1], { extra: 'optional' });
    start({ value });
  });
  await fits();
  const card = cards.first();
  assert.equal(await card.locator('.dv-empty').innerText(), '3 empty');
  assert.equal(await card.locator('[aria-label=id] .dv-token').innerText(), '0');
  assert.equal(await card.locator('[aria-label=available] .dv-token').innerText(), 'false');
  const code = card.locator('.dv-code', { hasText: 'src/' });
  assert.equal(await code.innerText(), 'src/' + 'x'.repeat(650));
  assert(await code.evaluate(e => {
    const after = getComputedStyle(e, '::after');
    const repeats = ['repeat-y', 'no-repeat repeat'].includes(after.maskRepeat);
    return after.maskImage.includes('svg') && repeats
      && parseFloat(after.top) === parseFloat(getComputedStyle(e).lineHeight);
  }));
  const prose = card.locator('[aria-label=prose] .dv-token');
  assert(await prose.evaluate(e => getComputedStyle(e, '::after').content === 'none'));
  await act('Tree');
  await fits();
  const more = p.getByRole('button', { name: 'Show all' }).first();
  assert(await more.evaluate(e => e instanceof HTMLElement && e.offsetHeight >= 44));
  const folded = more.locator('..');
  assert(await folded.locator('.dv-token').evaluate(e =>
    Math.abs(e.clientHeight - 6 * parseFloat(getComputedStyle(e).lineHeight)) <= 1));
  await more.click();
  assert(await p.locator('.dv-value .dv-token:not(.dv-folded)').first().evaluate(e =>
    e.clientHeight > 6 * parseFloat(getComputedStyle(e).lineHeight)));
  await fits();

  const ms = await p.evaluate(() => start({ value: big }));
  console.log('390px 100k mount + layout', ms, 'ms');
  assert(ms < 30);
  await fits();
  const mobile = await check('tbody[role=rowgroup]');
  assert(mobile.peak < 80 && mobile.last.includes('99999'));
  await sortBy.selectOption({ label: 'gain ↓' });
  assert.equal(await titles.first().innerText(), 'Sound 99999');
  await p.getByRole('searchbox').fill('Sound 9999');
  assert.equal(await read('[role=status]'), '11 rows');
  await cards.first().locator('.dv-heading button').focus();
  await key('ArrowRight');
  await key('ArrowDown');
  await act('Copy path');
  await act('Copy value');
  assert.deepEqual(await p.evaluate(() => copied.slice(-2)), ['/99998/gain', '999.98']);
  await cards.nth(1).locator('[aria-current]').focus();
  await key('End');
  assert.match(await active(), /Sound 9999$/);
  await key('Home');
  assert.match(await active(), /Sound 99999$/);
  await key('Escape');
  await sortBy.selectOption({ label: 'Original order' });
  await p.locator('.dv-pane').evaluate(e => { e.scrollTop = e.scrollHeight * .44; });
  await settle();
  const topRecord = () => p.evaluate(() => {
    const pane = document.querySelector('.dv-pane');
    const head = pane?.querySelector('th');
    if (!(pane instanceof HTMLElement) || !(head instanceof HTMLElement)) return undefined;
    const y = pane.getBoundingClientRect().top + head.offsetHeight + 1;
    const rows = [...pane.querySelectorAll('tbody:not([aria-hidden])')];
    const group = rows.find(e => e.getBoundingClientRect().bottom > y);
    return group?.querySelector('.dv-token')?.textContent;
  });
  const anchor = await topRecord();
  assert(anchor);
  await cards.first().evaluate(tr => { if (tr instanceof HTMLElement) tr.style.paddingTop = '120px'; });
  await settle();
  assert.equal(await topRecord(), anchor);
  await resize(580);
  assert.equal(await topRecord(), anchor);
  await p.locator('.dv').evaluate(e => { e.style.fontSize = '28px'; });
  await fits();
  assert.equal(await topRecord(), anchor);
  await resize(700);
  assert.equal(await topRecord(), anchor);
  await resize(390);
  assert.equal(await topRecord(), anchor);
  await p.evaluate(() => start({ value: big, u: 2, at: [88000, 'gain'] }));
  assert.match(await active(), /880/);
  await fits();
  await act('Tree');
  await fits();
  const narrowTree = await check('[role=treeitem]');
  assert(narrowTree.peak < 80 && narrowTree.last.includes('99999'));
  await p.evaluate(() => view.close());
  assert.equal(await p.locator('main > *').count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  clearTimeout(timeout);
}
