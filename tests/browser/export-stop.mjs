// Stop, at any moment of making a film: the room is free again at once, nothing is saved, the stage has its clock back,
// and the next film can be made whole.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const errors = [], saved = [], k = id => page.locator(`[data-k=${id}]`);
page.on('pageerror', e => errors.push(e.message));
page.on('download', d => saved.push(d.suggestedFilename()));
try {
  await page.goto(home(''));
  await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  // two films, one with a grade and two glitches that look back, so that there is much to wait for
  await page.evaluate(async () => {
    await window.S88Surface.page.g.X.videoReady();
    const p = JSON.parse(JSON.stringify(window.S88Video.project()));
    const film = (id, clip, fx) => ({ id, name: id, kind: 'CLIP', clip, layer: 'BACK', at: 0, len: 0, keys: [], fx });
    p.scenes[0].objects = [
      film('a', 'goldengate', [{ type: 'GL', id: 'jpeg-crush', amount: 1 }, { type: 'GL', id: 'feedback', amount: 1 }]),
      film('b', 'marketst', []),
    ];
    window.S88C.exec('song.edit', { path: ['film'], value: p });
    window.S88Surface.visit('room:export/in', 0);
  });
  await k('exgo').waitFor();
  const box = await page.waitForFunction(() => {
    const r = document.querySelector('.ex-strip')?.getBoundingClientRect();
    return r?.width ? { x: r.x, y: r.y, width: r.width } : null;
  }).then(q => q.jsonValue());
  await page.mouse.click(box.x + box.width * 0.5 / 96, box.y + 50);
  await k('ex-mix').click();
  await k('ex-video').click();
  const busy = () => page.evaluate(() => window.S88Surface.page.g.X.film.on);
  // (early, in the sound, in the first pictures, and well into it)
  for (const after of [5, 400, 1500, 2600, 4200]) {
    await k('exgo').click();
    await page.waitForTimeout(after);
    if (await page.locator('.ex-ok').count()) { console.log('done before ' + after); continue; }
    assert.equal(await k('exgo').innerText(), 'Stop', 'it is being made');
    await k('exgo').click();
    const free = Date.now();
    await page.waitForFunction(() => /^Export/.test(document.querySelector('[data-k=exgo]')?.innerText || ''), null, { timeout: 5000 });
    console.log('stopped after ' + after + ' ms, free in ' + (Date.now() - free));
    await page.waitForTimeout(200);
    assert.equal(await busy(), false, 'the stage has its clock back');
    assert.deepEqual(saved, [], 'nothing is saved');
  }
  await k('exgo').click();
  await page.locator('.ex-ok').waitFor({ timeout: 90000 });
  assert.equal(saved.length, 1);
  assert.deepEqual(errors, []);
  console.log('PASS export-stop');
} catch (e) {
  console.log(await page.locator('.r-export, .ex-sum').first().innerText().catch(() => ''));
  throw e;
} finally {
  await browser.close();
}
