// node tests/browser/fx-back.mjs: FX, pressed while an effect's own face is open, goes back to the grid of effects
import assert from 'node:assert/strict';
process.env.S88_ENGINE_DIR ||= 'ui';
const { chromium, home } = await import('./site.mjs');
const b = await chromium.launch({ args: ['--disable-audio-output'] });
try {
  for (const { width, height } of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 500 });
    p.setDefaultTimeout(10000);
    await p.goto(home());
    await p.waitForFunction('window.S88Surface?.whole && !!window.S88Web', null, { timeout: 45000 });
    /** @type {{ t: number, slot: number }} */
    const { t, slot } = await p.evaluate(`(() => {
      const t = S88.song.tracks.findIndex(x => x.mode === 0), g = S88Surface.page.g;
      S88C.exec('insert.add', { t, type: 'FILTERLAB' });
      Object.assign(g.U, { t, tab: 'effects', shut: false });
      g.paint();
      return { t, slot: S88.song.tracks[t].inserts.findIndex(x => x.type === 'FILTERLAB') };
    })()`);
    const cell = p.locator(`[data-k="tracks.${t}.inserts.${slot}.open"]`).first(), face = p.locator('.ff-lab');
    const fx = p.locator('[data-k="dock.fx"]:visible').first();
    for (let turn = 0; turn < 2; ++turn) {
      await cell.click();
      await face.waitFor();
      await fx.click();
      await face.waitFor({ state: 'detached' });
      await cell.waitFor();
      assert.equal(await fx.getAttribute('aria-selected'), 'true');
    }
    await p.close();
    console.log(width, 'FX goes back to the grid');
  }
} finally { await b.close(); }
