// Run with node tests/browser/atlas-access.mjs. Mount on the unmodified demo.
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
/** @typedef {import('../../ui/lib/atlas/index.js').Note} Note */
const browser = await chromium.launch(), /** @type {string[]} */ errors = [];
try {
  const p = await browser.newPage({ viewport: { width:1280, height:800 }, reducedMotion:'reduce' });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(site + 'lib/atlas/demo.html?canvas');
  await p.waitForFunction(() => window.map?.ready && !map.moving);
  await p.addStyleTag({ url:site + 'lib/atlas/access.css' });
  await p.evaluate(() => {
    const at = document.querySelector('#map');
    if (!(at instanceof HTMLElement)) throw Error('there is no map');
    window.access = S88AtlasAccess.mount(at, map, { columns: false });
    window.words = [];
    const live = document.querySelector('.access-live');
    if (!live) throw Error('nothing is said');
    new MutationObserver(records => {
      for (const _ of records) words.push({ text: live.textContent, moving: map.moving });
    }).observe(live, { childList:true });
  });
  const key = (/** @type {string} */ k) => p.keyboard.press(k);
  const rest = () => p.waitForFunction(() => !map.moving && !map.space.size.going && !document.querySelector('[aria-busy=true]'));
  const level = (/** @type {number} */ n) => p.waitForFunction(n => document.activeElement?.getAttribute('aria-level') === String(n), n);
  const spoken = (/** @type {string} */ text) => p.waitForFunction(text => words.at(-1)?.text === text, text);
  const current = () => p.evaluate(() => { const e = document.activeElement; if (!(e instanceof HTMLElement)) throw Error('nothing has the keyboard'); return e.dataset['id']; });
  assert.equal(await p.getByRole('status').count(), 1);
  assert.equal(await p.getByRole('tree').count(), 1);
  // Tab onto the map and the mode controls before entering the tree.
  await key('Tab'); await key('Tab'); await key('Tab'); await key('Enter'); await level(1);
  for (let i = 2; i <= 5; ++i) {
    if (i > 2) {
      await key('ArrowRight');
      await p.waitForFunction(() => document.activeElement?.getAttribute('aria-expanded') === 'true');
    }
    await key('ArrowRight'); await level(i); await rest();
    assert.equal(await current(), 'r' + '.0'.repeat(i-1));
    assert(await p.evaluate(() => {
      const e = document.activeElement;
      return e instanceof HTMLElement && e.getAttribute('aria-posinset') === '1' && Number(e.getAttribute('aria-setsize')) >= 12 &&
        e.dataset['id'] === map.chosen && e.getAttribute('aria-selected') === 'true';
    }));
  }
  const file = await current(), name = await p.evaluate(() => { const s = map.chosen && map.scene.of(map.chosen); if (!s) throw Error('nothing is chosen'); return s.name; });
  await key('Enter'); await spoken('Opened ' + name + '.');
  await key('Shift+Tab');
  assert(await p.evaluate(() => !!document.activeElement?.closest('[role=dialog]')));
  await key('Tab');
  assert(await p.locator('.atlas-x').evaluate(e => e === document.activeElement && e instanceof HTMLElement && e.offsetHeight >= 44));
  await key('Escape'); await spoken('Back to ' + name + '.'); await level(5);
  assert.equal(await current(), file);
  await p.emulateMedia({ reducedMotion:'no-preference' });
  await p.evaluate(() => {
    map.home();
    if (!map.moving) throw Error('No flight');
    access.announce({ type:'find', total:3, space:'Studio' });
  });
  await rest(); await spoken('3 matches in Studio.');
  const log = await p.evaluate(() => words);
  assert.equal(log.filter(e => e.moving).length, 0);
  for (const text of ['Opened ' + name + '.', 'Back to ' + name + '.', '3 matches in Studio.'])
    assert.equal(log.filter(e => e.text === text).length, 1);
  console.log('5 levels, lock and return by key,', log.length, 'status writes, 0 moving');
  await p.emulateMedia({ reducedMotion:'reduce' });
  await p.getByRole('button', { name:'One at a time' }).click();
  await key(']'); await rest();
  assert.equal(await p.evaluate(() => map.chosen), 'r.0');
  await key('['); await rest();
  assert.equal(await p.evaluate(() => document.activeElement?.textContent), 'Everything');
  await p.getByRole('button', { name:'Outline', exact:true }).click();
  await level(1);
  const stats = await p.evaluate(async () => {
    let seed = 47, lost = 0, max = 0, moved = 0;
    const keys = ['ArrowUp','ArrowDown','ArrowDown','ArrowRight','ArrowLeft','Home','End',']','['];
    for (let i = 0; i < 2000; ++i) {
      seed = seed * 16807 % 2147483647;
      const before = document.activeElement, key = keys[seed % keys.length];
      if (!before || !key) throw Error('nothing to press');
      before.dispatchEvent(new KeyboardEvent('keydown', { bubbles:true, cancelable:true, key }));
      if (i % 10 === 9) await new Promise(requestAnimationFrame);
      const active = document.activeElement;
      if (!active) throw Error('nothing has the keyboard');
      if (active !== before) ++moved;
      const stops = document.querySelectorAll('[role=treeitem][tabindex="0"]');
      if (stops.length !== 1 || stops[0] !== active || !active.isConnected) ++lost;
      max = Math.max(max, Number(active.getAttribute('aria-level')));
    }
    return { lost, max, moved };
  });
  console.log('2000 random tree keys', stats);
  assert.equal(stats.lost, 0); assert(stats.max >= 3 && stats.moved > 500);
  await rest();
  await key('Home'); await rest();
  const signs = await p.evaluate(() => {
    let drawn = 0, checks = 0, overlaps = 0;
    const { space, draw, size, view } = map;
    for (const u of [1,2,3,4]) {
      const scene = S88AtlasScene.create({ space, unit:u, measure:draw.measure });
      const { list } = scene.build(view, size, 16, { still:true });
      const notes = scene.shown.map(s => ({ on:s.id }));
      const result = S88AtlasMarks.build(scene.shown, size, { list, notes, u, measure:draw.measure });
      drawn += result.marks.length;
      for (const m of result.marks) for (const b of m.boxes) for (const q of list) {
        if (q.op !== 'text') continue;
        ++checks;
        if (b.x < q.x + draw.measure(q.text, q.weight) * q.size && b.x+b.w > q.x &&
            b.y < q.y + .35*q.size && b.y+b.h > q.y-q.size) ++overlaps;
      }
    }
    return { drawn, checks, overlaps };
  });
  console.log('demo with renderer font metrics', signs);
  assert(signs.checks > 0 && signs.drawn > 0); assert.equal(signs.overlaps, 0);
  // Browser reflow at 400% on 1280 x 800 has 320 x 200 CSS pixels.
  // Changing device scale or pinch-zoom alone would leave layout width unchanged.
  let min = Infinity, over = 0, overlaps = 0, samples = 0;
  for (const width of [1280,320]) {
    await p.setViewportSize({ width, height:width*5/8 });
    for (const forcedColors of /** @type {const} */ (['none','active'])) {
      await p.emulateMedia({ reducedMotion:'reduce', forcedColors, contrast:forcedColors === 'active' ? 'more' : 'no-preference' });
      for (const u of [1,2,3,4]) for (const ground of ['paper','white','black']) for (const mode of /** @type {const} */ (['tree','card','map'])) {
        const result = await p.evaluate(({ u, ground, mode }) => {
          /** @type {Note} */ const note = { id:'n', on:'r', by:'Guest', text:'x'.repeat(180), created_at:'' };
          access.update({ u, ground, notes:[note] });
          access.show(mode);
          const nav = document.querySelector('.atlas-access');
          if (!(nav instanceof HTMLElement)) throw Error('there is no outline');
          const targets = [...nav.querySelectorAll('button, [role=treeitem]')].filter(e =>
            (mode === 'tree' || !e.closest('[role=tree]')) && e.getClientRects().length);
          const boxes = targets.map(e => e.getBoundingClientRect());
          let collisions = 0;
          for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i+1)) {
            if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) ++collisions;
          }
          return { min:Math.min(...boxes.flatMap(b => [b.width,b.height])), collisions,
            overflow:Math.max(nav.scrollWidth-nav.clientWidth, document.documentElement.scrollWidth-innerWidth),
            forced:matchMedia('(forced-colors: active)').matches, color:getComputedStyle(nav).color,
            paper:getComputedStyle(nav).backgroundColor, font:parseFloat(getComputedStyle(nav).fontSize) };
        }, { u, ground, mode });
        ++samples; min = Math.min(min,result.min); over = Math.max(over,result.overflow); overlaps += result.collisions;
        assert.equal(result.forced, forcedColors === 'active'); assert.notEqual(result.color, result.paper);
        assert.equal(result.font, u*16);
      }
    }
  }
  console.log(samples, 'layouts, minimum target', min, 'px, horizontal overflow', over, 'px, overlaps', overlaps);
  assert(min >= 44); assert.equal(over, 0); assert.equal(overlaps, 0);
  // Also exercise magnified glyph layout, beyond the narrow CSS viewport.
  await p.setViewportSize({ width:1280, height:800 });
  const zoom = await p.evaluate(() => {
    document.documentElement.style.zoom = '400%';
    access.update({ u:1 });
    access.show('tree');
    const nav = document.querySelector('.atlas-access'), row = document.activeElement;
    if (!(nav instanceof HTMLElement && row instanceof HTMLElement)) throw Error('there is no outline');
    return { width:nav.clientWidth, overflow:nav.scrollWidth - nav.clientWidth,
      scale:row.getBoundingClientRect().width / row.offsetWidth };
  });
  console.log('CSS zoom', zoom);
  assert(zoom.width <= 320 && zoom.width > 0); assert.equal(zoom.overflow, 0);
  assert(Math.abs(zoom.scale - 4) < .05);
  await p.evaluate(() => { access.close(); map.close(); });
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
