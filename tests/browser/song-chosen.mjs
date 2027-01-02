// node tests/browser/song-chosen.mjs: a song chosen in the library, from Arrange, Canvas or the Map is shown in Arrange, with the picker gone.
// So is a new song, made over whatever is open: the sound of a track, an effect, a room, the library of a phone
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
      const row = p.getByText('Light Wheel', { exact: false }).locator('visible=true').first();
      await row.dblclick();
      await p.waitForFunction(`S88.song.name !== ${JSON.stringify(was)}`);
      await p.waitForTimeout(900);
      const now = await p.evaluate(`({ over: document.body.classList.contains('library-over'), roomed: document.body.classList.contains('roomed'), hash: location.hash, wide: document.querySelector('.finder')?.clientWidth || 0 })`);
      console.log(width, from, JSON.stringify(now));
      assert(!now.over && !now.roomed && !/map/.test(now.hash));
      await p.close();
    }
    const p = await b.newPage({ viewport: { width, height }, hasTouch: width < 500 });
    /** @type {string[]} */ const threw = [];
    p.on('pageerror', (/** @type {Error} */ e) => threw.push(e.message));
    p.setDefaultTimeout(12000);
    await p.goto(home());
    await p.waitForFunction('window.S88Surface?.whole && !!window.S88Web', null, { timeout: 45000 });
    for (const [over, open] of Object.entries({ sound: `S88Surface.page.g.TR.openAt('sound', 1)`, mix: `S88Surface.page.g.TR.openAt('mix', 1)`, room: `S88Surface.visit('room:compose')`, library: `S88Surface.page.g.find('lib/songs')` })) {
      await p.evaluate(open);
      await p.waitForTimeout(900);
      const was = await p.evaluate('S88.song.id');
      await p.evaluate(`S88C.exec('page.blank')`);
      await p.waitForTimeout(700);
      const now = await p.evaluate(`({ other: S88.song.id !== ${JSON.stringify(was)}, arrange: S88Surface.page.g.U.shut, room: S88Surface.room?.id || '', over: document.body.classList.contains('library-over') })`);
      console.log(width, 'new song over', over, JSON.stringify(now));
      assert.deepEqual(now, { other: true, arrange: true, room: '', over: false }, over);
    }
    assert.deepEqual(threw, []);
    await p.close();
  }
} finally { await b.close(); }
