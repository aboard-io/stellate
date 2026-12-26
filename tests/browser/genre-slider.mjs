// node tests/browser/run.mjs genre-slider
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

/** two songs are the same; if not, say where */
const same = (was, is) => {
  const found = [];
  const walk = (a, b, at) => {
    if (a === b) return;
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], at + '.' + k);
    } else found.push(`${at}: ${JSON.stringify(a)} is now ${JSON.stringify(b)}`);
  };
  walk(JSON.parse(was), JSON.parse(is), 'song');
  assert.deepEqual(found.slice(0, 8), []);
};

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const key = k => page.locator('[data-k="' + k + '"]');
    const state = () => page.evaluate(() => S88App.slider.state());
    const history = () => page.evaluate(() => S88Doc.history.length);
    // (cur is the pattern a track is playing at this moment: playback moves it, not the slider)
    const song = () => page.evaluate(() => JSON.stringify(S88.song, (k, v) => k === 'cur' ? undefined : v));
    const drag = async (k, fraction) => {
      const bar = key(k).locator('.rg-way');
      const { x, y, width: length, height } = await bar.boundingBox();
      const start = Number(await key(k).getAttribute('aria-valuenow')) / 100;
      const at = p => x + p * length;
      await page.mouse.move(at(start), y + height / 2);
      await page.mouse.down();
      await page.mouse.move(at((start + fraction) / 2), y + height / 2, { steps: 4 });
      await page.waitForTimeout(180); // a rest within the same drag
      await page.mouse.move(at(fraction), y + height / 2, { steps: 5 });
      await page.mouse.up();
    };
    await page.goto(home());
    await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    await page.evaluate(() => S88Surface.visit('room:compose?slider=1/in', 0));
    await key('sl-pos').waitFor();
    const original = await song();
    const layout = () => page.evaluate(() => {
      const board = document.querySelector('.w-slider');
      const rows = [...board.querySelectorAll('.w-sl-row')];
      const rect = node => node.getBoundingClientRect();
      const rail = rect(board.querySelector('[data-k=sl-pos] .rg-way'));
      return {
        count: rows.length,
        aligned: rows.every(row => {
          const r = rect(row.querySelector('.rg-way')), top = rect(rows[0].querySelector('.rg-way'));
          return r.left === top.left && r.right === rail.right;
        }),
        visible: rows.filter(row => rect(row).bottom <= innerHeight).length,
        overflow: [board, board.parentElement, document.documentElement]
          .some(e => e.scrollWidth > e.clientWidth + 1),
        width: rail.width,
        // (the room may stand beside the list of places)
        share: rail.width / board.closest('.za-f').getBoundingClientRect().width,
      };
    });
    const first = await layout();
    assert.equal(first.count, 8);
    assert.ok(first.visible >= 5 && first.aligned && first.share > 0.83);
    assert.equal(first.overflow, false);
    assert.equal(await page.locator('.w-sl-why').count(), 0);
    await key('sl-genre').click();
    await page.locator('input[data-k=find]').fill('jazz');
    await key('gJAZZ').click();
    assert.match(await key('sl-pos').getAttribute('aria-valuetext'), /percent.*Jazz/);
    await key('play').click();
    await page.waitForFunction(() => S88Surface.page.g.playing() && S88.heardSteps() > 4);
    const before = await history();
    await drag('sl-pos', 0.7);
    assert.equal((await state()).position, 70);
    assert.equal(await history(), before + 1);
    assert.notEqual(await song(), original);
    await page.evaluate(() => S88C.exec('edit.undo'));
    same(original, await song());
    await page.waitForFunction(() => document.querySelector('[data-k=sl-pos]').getAttribute('aria-valuenow') === '0');
    await key('sl-pos').press('PageUp');
    assert.equal((await state()).position, 10);
    await drag('sl-cross-feel', 0.6);
    assert.equal((await state()).crossings.feel, 60);
    await key('sl-pos').press('End');
    await key('sl-hold-feel').click();
    assert.equal((await state()).held.feel, 100);
    const altered = await song();
    await page.waitForFunction(() => S88.heardSteps() >= 16);
    for (const originalOn of [true, false]) {
      const step = await page.evaluate(() => S88.heardSteps());
      await key('sl-compare').click();
      assert.equal((await state()).comparing, originalOn);
      await page.waitForFunction(s => S88.heardSteps() >= s + 17, step);
      same(altered, await song());
      assert.ok(await page.evaluate(() => S88Surface.page.g.playing()));
    }
    await key('play').click();
    await key('sl-pos').press('Home');
    same(original, await song());
    await key('sl-blend').click();
    await page.locator('input[data-k=find]').fill('dastgah');
    await key('gDASTGAH').click();
    await key('sl-mix').press('ArrowRight');
    assert.equal((await state()).blendAmount, 51);
    assert.equal((await layout()).overflow, false);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/slider-${width}.png` });
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
