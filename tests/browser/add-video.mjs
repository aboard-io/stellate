// A film is one song lane. Reopening it should never consume a sound track.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 850 } });
  await p.goto(home('#song'));
  await p.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
  const count = await p.evaluate(() => {
    Reflect.get(window, 'S88Surface').page.g.X.show('video', false);
    return Reflect.get(window, 'S88').song.tracks.length;
  });
  for (let i = 0; i < 2; i++) {
    await p.locator('.rowend [data-k=add]:visible').first().click();
    await p.getByRole('menuitem', { name: 'Video', exact: true }).click({timeout:5000});
    await p.locator('.stage:visible').first().waitFor({timeout:12000});
    await p.keyboard.press('Escape');
    await p.locator('.xrow.vid .vsc').first().waitFor();
    assert.equal(await p.locator('.xrow.vid').count(), 1);
    assert.equal(await p.evaluate(() => Reflect.get(window, 'S88').song.tracks.length), count);
  }
} finally { await browser.close(); }
