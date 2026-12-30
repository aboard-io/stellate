// Run against the assembled target, with the audio device disabled by site.mjs.
import { chromium, serve, root } from './site.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const url = await serve(root + 'dist/apps');
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url().slice(0, 100));
  });
  await p.goto(url + 'apps/');
  await p.locator('.listing').first().waitFor();
  const links = await p.locator('.listing').evaluateAll((rows) => rows.map((a) => a.href));
  assert.equal(links.length, 5);
  for (const link of links) {
    await p.goto(link);
    await p.click('#play');
    await p.getByText('Playing', { exact: true }).waitFor();
    await p.click('#play');
    await p.click('summary');
    await p.locator('#score svg').first().waitFor();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), link);
    const [download] = await Promise.all([p.waitForEvent('download'), p.click('#wav')]);
    const bytes = await readFile(await download.path());
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.ok(
      bytes.subarray(128).some((b) => b !== 0),
      link + ' silent',
    );
    if (link.includes('instrument-factory')) {
      await p.click('[data-value="plectrum"]');
      await p.click('#undo');
      assert.equal(await p.getAttribute('[data-value="mallet"]', 'aria-pressed'), 'true');
      await p.click('#redo');
      await p.click('[data-key="4"]');
      await p.click('[data-step="1"]');
      await p.reload();
      assert.equal(await p.innerText('[data-step="1"]'), 'D');
      const select = (key, value) => p.selectOption('[data-edit="' + key + '"]', value);
      await select('recipe', 'Glass orchestra');
      await p.click('#play');
      await p.getByText('Playing', { exact: true }).waitFor();
      await p.click('#play');
      await select('recipe', 'Singing cello');
      await p.locator('[data-edit=dial0]').press('ArrowRight');
      await p.reload();
      assert.equal(await p.inputValue('[data-edit=dial0]'), '51');
      assert.equal(await p.inputValue('[data-edit=b]'), 'Soprano, sung');
      assert.equal(await p.inputValue('[data-edit=resonator]'), 'String');
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.click('#daw');
      await p.waitForURL('**/daw/**');
      for (const name of ['Cello, model', 'Soprano, sung'])
        await p.getByText(name, { exact: true }).first().waitFor({ state: 'attached' });
      const body = await p.evaluate(() => window.S88.song.tracks[0].inserts[0].net);
      assert.equal(JSON.parse(body).slots[0].unit, 'body');
    } else if (link.includes('trading-fours')) {
      await p.fill('#tempo', '180');
      await p.press('#tempo', 'Enter');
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
          value: { writeText: (text) => sessionStorage.setItem('link', text) },
        }),
      );
      await p.click('#share');
      await p.getByText('Link copied').waitFor();
      const copy = await p.evaluate(() => sessionStorage.getItem('link'));
      assert.ok(copy.startsWith(link + '#record='));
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
