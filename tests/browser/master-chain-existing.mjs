// Regression: enabling Final Mix -> Reverb -> Delay when master already has an effect (e.g. LIMITLAB)
// must preserve a signal path join into the displaced effect rather than disconnecting it.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(10000);
  await page.goto(home(''));
  await page.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole, null, { timeout: 60000 });

  await page.evaluate(() => {
    Reflect.get(window, 'S88C').exec('grid.put', { g: -1, cell: 0, type: 'LIMITLAB' });
  });
  await page.locator('[data-k="dock.mixer"]').click();
  await page.locator('[data-k="mxmaster.chain"]').click();
  await page.waitForFunction(() => {
    /** @type {Array<{ type?: string }>} */
    const ins = Reflect.get(window, 'S88').song.mix?.inserts || [];
    return ins.some(x => x.type === 'VERBLAB') && ins.some(x => x.type === 'DELAYLAB');
  });

  const grid = await page.evaluate(() => {
    const mix = Reflect.get(window, 'S88').song.mix;
    return {
      inserts: (mix.inserts || []).map((/** @type {{ type: string; cell: number }} */ x) => ({ type: x.type, cell: x.cell })),
      joins: mix.joins || [],
    };
  });
  const lim = grid.inserts.find((/** @type {{ type: string }} */ x) => x.type === 'LIMITLAB');
  assert.ok(lim, 'LIMITLAB remained in S.mix.inserts');
  const hasIncoming = grid.joins.some((/** @type {{ to: number; kind: string }} */ j) => j.to === lim.cell && j.kind !== 'none');
  assert.ok(hasIncoming, `displaced LIMITLAB at cell ${lim.cell} must remain connected in S.mix.joins: ${JSON.stringify(grid.joins)}`);
  console.log('ok   master-chain-existing');
} finally {
  await browser.close();
}
