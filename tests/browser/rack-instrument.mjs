// A pointer on a panel chooses a control without sounding or turning it.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const browser = await chromium.launch();
try {
  for (const width of [390, 1280]) {
    const errors = [];
    const picture = async (name, page) => {
      const to = process.env.SHOTS;
      if (to) await page.screenshot({ path: `${to}/${name}-${width}.png` });
    };
    const ctx = await browser.newContext({ viewport: { width, height: 844 },
      hasTouch: width === 390 });
    const p = await room(ctx, 'rack:silverfish', { errors });
    const name = 'Bright bass';
    const action = key => p.click('[data-make="' + key + '"]');
    const depth = () => p.evaluate(() => S88Doc.history.length);
    await p.click('[data-rk-act=instrument]');
    const track = await p.evaluate(() => S88RackStudio.state.track);
    const before = await depth();
    await p.fill('[data-mk=name]', name);
    await p.fill('[data-mk=family]', 'Bass');
    assert.equal(await p.locator('.mk-tabs button').count(), 8);
    const cap = p.locator('[data-rk-node$="i_wild"] .pt-hit').first();
    if (width === 390) await cap.tap();
    else await cap.click();
    assert.equal(await p.locator('.mk-range').count(), 2);
    await action('flip1');
    await p.fill('[data-mk=label]', 'Bite');
    assert.equal(await depth(), before);
    assert(await p.locator('.rk-make').evaluate(e => e.scrollWidth <= e.clientWidth + 1));
    await picture('make', p.page);
    await action('save');
    await p.waitForSelector('.rk-make', { state: 'detached' });
    assert.equal(await depth(), before + 1);
    await p.page.waitForFunction(n =>
      S88Surface.page.g.browse.search(n).some(e => e.name === n && e.family === 'Bass'), name);
    // (it leaves the rack's page, and this call with it)
    await p.evaluate(track => { setTimeout(() => S88SplHome.act({ do: 'open_instrument', track })); }, track);
    const page = p.page;
    const bank = page.locator('.fc-bank');
    await bank.waitFor();
    assert.equal(await bank.locator('[role=slider]').count(), 8);
    assert(await bank.evaluate(e => e.scrollWidth <= e.clientWidth + 1));
    await picture('play', page);
    await bank.getByRole('slider', { name: 'Bite' }).press('End');
    assert.equal(await page.evaluate(t => S88Hosts.main(S88.song, t)[0].value, track), 100);
    await page.click('[data-k=racktext]');
    assert.match(await page.locator('.fc-main textarea').inputValue(), /Bite/);
    await page.click('[data-k=rackback]');
    await page.click('[data-k=openrack]');
    await page.waitForSelector('.fc-panel [data-rk-node$="i_cutoff"]');
    assert.deepEqual(errors, []);
    await ctx.close();
  }
} finally {
  await browser.close();
}
