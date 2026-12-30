import {ids} from '../../apps/gallery.mjs';
// Run against the assembled target, with the audio device disabled by site.mjs.
import { chromium, serve, root } from './site.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const url = await serve(root + 'dist/apps');
const browser = await chromium.launch();
try {
  /** @type {import("playwright-core").Page} */
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(12000);
  /** @type {string[]} */
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url().slice(0, 100));
  });
  await p.goto(url + 'apps/');
  await p.locator('.listing').first().waitFor();
  const links = await p.locator('.listing').evaluateAll((rows) => rows.map((a) => a instanceof HTMLAnchorElement ? a.href : ''));
  assert.deepEqual(links, ids.map(id => url + 'apps/' + id + '/'));
  assert.equal(links[0], url + 'apps/app-builder/');
  await p.goto(url + 'apps/app-builder/');
  await p.locator('#app .s88-ab').waitFor();
  const examples = links.slice(1);
  assert.equal(examples.length, 5);
  for (const link of examples) {
    await p.goto(link);
    await p.locator('.ak-shell #play.pl-b svg').first().waitFor();
    await p.press('#tempo', 'ArrowRight');
    await p.click('#undo');
    await p.click('#play');
    await p.getByText('Playing', { exact: true }).waitFor();
    if (link.includes('instrument-factory')) {
      const level = p.getByRole('slider', { name: 'Monitor' });
      await p.waitForFunction(
        () => {
          const el = document.querySelector('[aria-label=Monitor]');
          return el instanceof HTMLElement && +el.style.getPropertyValue('--m') > 0;
        },
      );
      await level.press('Home');
      await p.waitForFunction(
        () => {
          const el = document.querySelector('[aria-label=Monitor]');
          return el instanceof HTMLElement && el.style.getPropertyValue('--m') === '0';
        },
      );
      assert.equal(await p.innerText('[role=status]'), 'Playing');
      await level.press('End');
    }
    await p.click('#play');
    await p.click('#sheet summary');
    await p.locator('#score svg.score-line use').first().waitFor({ state: 'attached' });
    if (link.includes('instrument-factory')) {
      for (const name of ['Leipzig', 'Leland', 'Sebastian', 'Petaluma']) {
        await p.click('#score-font');
        await p.getByRole('menuitemradio', { name, exact: true }).click();
        await p.waitForSelector('#score[data-font=' + name.toLowerCase() + '] .score-line');
      }
    } else await p.locator('#score[data-font=petaluma] .score-line').first().waitFor();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), link);
    const [download] = await Promise.all([p.waitForEvent('download'), p.click('#wav')]);
    const bytes = await readFile(await download.path());
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.ok(
      bytes.subarray(128).some((b) => b !== 0),
      link + ' silent',
    );
    if (link.includes('instrument-factory')) {
      assert.equal(await p.locator('.py-keys [data-pn]').count(), 13);
      const tempo = p.locator('#tempo');
      const value = () => tempo.getAttribute('aria-valuenow');
      const initial = await value();
      await tempo.scrollIntoViewIfNeeded();
      const rect = await tempo.boundingBox();
      assert.ok(rect);
      await p.mouse.move(rect.x + 14, rect.y + 15);
      await p.mouse.down();
      await p.mouse.move(rect.x + 72, rect.y + 15, { steps: 8 });
      await p.mouse.up();
      assert.notEqual(await value(), initial);
      await p.click('#undo');
      assert.equal(await value(), initial);
      await tempo.press('Enter');
      await p.fill('#tempo input', '127');
      await p.press('#tempo input', 'Enter');
      assert.equal(await value(), '127');
      await p.click('#undo');
      await p.click('[data-value="plectrum"]');
      await p.click('#undo');
      assert.equal(await p.getAttribute('[data-value="mallet"]', 'aria-pressed'), 'true');
      await p.click('#redo');
      await p.click('[data-key="4"]');
      await p.click('[data-step="1"]');
      await p.reload();
      assert.equal(await p.innerText('[data-step="1"]'), 'D');
      /** @param {string} key @param {string} value */
      const select = async (key, value) => {
        await p.click('[data-edit="' + key + '"]');
        await p.getByRole('menuitemradio', { name: value, exact: true }).click();
      };
      await select('familya', 'Strings');
      await p.locator('.mpic svg').first().waitFor();
      await select('recipe', 'Glass orchestra');
      await p.click('#play');
      await p.getByText('Playing', { exact: true }).waitFor();
      await p.click('#play');
      await select('recipe', 'Singing cello');
      await p.locator('[data-edit=dial0]').press('ArrowRight');
      await p.reload();
      assert.equal(await p.getAttribute('[data-edit=dial0]', 'aria-valuenow'), '51');
      assert.equal(await p.innerText('[data-edit=b]'), 'Soprano, sung');
      assert.equal(await p.innerText('[data-edit=resonator]'), 'String');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.click('#daw');
      await p.waitForURL('**/daw/**');
      for (const name of ['Cello, model', 'Soprano, sung'])
        await p.getByText(name, { exact: true }).first().waitFor({ state: 'attached' });
      const body = await p.evaluate(() => {
        /** @type {{song:{tracks:{inserts:{net:string}[]}[]}}} */
        const studio = Reflect.get(window, 'S88');
        return studio.song.tracks[0]?.inserts[0]?.net;
      });
      assert.ok(body);
      assert.equal(JSON.parse(body).slots[0].unit, 'body');
    } else if (link.includes('trading-fours')) {
      await p.press('#tempo', 'End');
      await p.click('#record');
      await p.getByText('Recording bar 1').waitFor();
      await p.keyboard.press('a');
      await p.getByText('Playing', { exact: true }).waitFor();
    } else if (link.includes('tiny-opera')) {
      await p.fill('input[data-edit=line1]', 'A new song');
      await p.press('input[data-edit=line1]', 'Tab');
      await p.reload();
      assert.equal(await p.inputValue('input[data-edit=line1]'), 'A new song');
    } else if (link.includes('foley-department')) {
      await p.click('[data-value=skin]');
      await p.click('#play');
      await p.getByText('Playing', { exact: true }).waitFor();
    } else {
      await p.evaluate(() =>
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: (/** @type {string} */ text) => sessionStorage.setItem('link', text) },
        }),
      );
      await p.click('#share');
      await p.getByText('Link copied').waitFor();
      const copy = await p.evaluate(() => sessionStorage.getItem('link'));
      assert.ok(copy && copy.startsWith(link + '#record='));
      await p.goto('about:blank');
      await p.goto(copy);
      await p.locator('#play').waitFor();
    }
    console.log('OK', link);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
