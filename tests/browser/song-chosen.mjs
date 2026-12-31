// node tests/browser/song-chosen.mjs: a song chosen in the library, from Arrange, Canvas or the Map is shown in Arrange, with the picker gone
import assert from 'node:assert/strict';
process.env.S88_ENGINE_DIR ||= 'ui';
const { chromium, home } = await import('./site.mjs');
const b = await chromium.launch({ args: ['--disable-audio-output'] });
try {
  for (const { width, height } of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    for (const from of ['arrange', 'canvas', 'map']) {
      const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 500 });
      p.setDefaultTimeout(12000);
      await p.goto(home());
      await p.waitForFunction('window.S88Surface?.whole && !!window.S88Web', null, { timeout: 45000 });
      const was = await p.evaluate('S88.song.name');
      if (from === 'canvas') await p.evaluate(`S88Surface.page.g.enter({ id: 'lab:handwriting' })`);
      if (from === 'map') await p.evaluate(`S88Surface.visit('#map')`);
      await p.waitForTimeout(800);
      await p.evaluate(`S88Surface.page.g.find('lib/songs')`);
      await p.locator('.finder:visible').first().waitFor();
      await p.getByText('Demo songs', { exact: true }).locator('visible=true').first().click();
      const row = p.getByText('Quarterly results', { exact: false }).locator('visible=true').first();
      await row.dblclick();
      await p.waitForFunction(`S88.song.name !== ${JSON.stringify(was)}`);
      await p.waitForTimeout(900);
      const now = await p.evaluate(`({ over: document.body.classList.contains('library-over'), roomed: document.body.classList.contains('roomed'), hash: location.hash, wide: document.querySelector('.finder')?.clientWidth || 0 })`);
      console.log(width, from, JSON.stringify(now));
      assert(!now.over && !now.roomed && !/map/.test(now.hash));
      await p.close();
    }
  }
} finally { await b.close(); }
