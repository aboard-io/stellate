// SHOTS=folder node tests/browser/run.mjs weather
// The picture and commands also run before the browser engine has been rebuilt.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots');
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
try {
  for (const width of [390, 1280]) {
    const phone = width === 390;
    const p = await room(browser, 'lab:weather', {
      errors, viewport: { width, height: 820 },
      isMobile: phone, hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    const part = id => p.locator('.wx [data-k="' + id + '"]');
    await p.waitForFunction(() => document.querySelector('.wx-words')?.textContent);
    const size = await p.evaluate(() => {
      const least = matchMedia('(pointer: coarse)').matches ? 44 : 36; // (a line of the grid: docs/GRID.md)
      const stage = document.querySelector('.wx canvas').getBoundingClientRect();
      const items = [...document.querySelectorAll('.wx [data-k]')]
        .map(el => el.getBoundingClientRect()).filter(r => r.width);
      return [document.documentElement.scrollWidth <= innerWidth,
        document.documentElement.scrollHeight <= innerHeight,
        stage.height > innerHeight*0.7, items.length,
        items.every(r => r.width >= 44 && r.height >= least && r.bottom <= stage.top)];
    });
    assert.deepEqual(size, [true, true, true, phone ? 4 : 10, true]);
    assert.match(await p.locator('.wx-stage [role=status]').textContent(), /Ida/);
    await p.screenshot({ path: join(shots, 'weather-' + width + '.png') });
    const boot = side => p.getByRole('button', { name: new RegExp(side + ' boot') });
    const covered = side => p.waitForFunction(side => {
      const button = document.querySelector('.wx-boot[aria-pressed=true]');
      return side ? button?.getAttribute('aria-label').includes(side) : !button;
    }, side);
    const right = boot('right'), left = boot('left');
    for (const b of [right, left]) {
      const rect = await b.boundingBox();
      assert.ok(rect.width >= 44 && rect.height >= 44);
    }
    if (phone) await right.tap();
    else await right.click();
    await covered('right');
    assert.match(await p.locator('.wx-stage [role=status]').textContent(), /lands on the left/);
    const canopy = p.locator('.wx-handle');
    assert.ok((await canopy.boundingBox()).x > (await left.boundingBox()).x);
    await canopy.dragTo(left);
    await covered('left');
    await p.keyboard.press('ControlOrMeta+z');
    await covered('right');
    await left.press('Enter');
    await covered('left');
    await left.press('Space');
    await covered(null);
    // (it opens on the chosen track, the recorded voice, which no note is heard on)
    const folded = !await part('track').isVisible();
    if (folded) await part('more').tap();
    await part('track').click();
    await p.getByRole('menuitemradio', { name: 'KEYS' }).or(p.getByRole('menuitem', { name: 'KEYS' })).first().click();
    if (folded) await part('more').tap();
    await part('rain').press('End');
    const t = Number(await p.locator('.wx').getAttribute('data-track'));
    await p.waitForFunction(t => S88App.inserts(S88.song.tracks[t])
      .some(x => x.type === 'WEATHER' && x.p[1] === 100), t);
    await p.keyboard.press('ControlOrMeta+z');
    await p.waitForFunction(() => document.querySelector('[data-k=rain]')
      .getAttribute('aria-valuenow') === '60');
    if (phone) await part('more').tap();
    await part('distance').press('Home');
    assert.equal(await part('distance').getAttribute('aria-valuenow'), '1');
    await part('presets').click();
    await p.getByRole('menuitem', { name: 'Cancel the ferry' }).click();
    await p.waitForFunction(() => document.querySelector('[data-k=thunder]')
      .getAttribute('aria-valuenow') === '88');
    if (phone) {
      await p.screenshot({ path: join(shots, 'weather-more.png') });
      await part('more').tap();
    }
    await right.press('Enter');
    await covered('right');
    await p.evaluate(() => { S88.start(); S88.flush(); });
    await p.waitForFunction(() => !!S88.status);
    if (await p.evaluate(() => Array.isArray(S88.status.weather))) {
      const note = await p.evaluate(t => S88.song.tracks[t].mode === 3 ? 36 : 60, t);
      await p.evaluate(([t, note]) => S88.noteOn(t, note, 120), [t, note]);
      const falling = await p.waitForFunction(t => {
        const s = S88.status.weather[t];
        return s?.drop > 0 && s;
      }, t);
      const report = await falling.jsonValue();
      if ('target' in report) {
        assert.equal(report.forecast, 1);
        assert.equal(report.target, -1);
      } else console.log('Rebuild the web engine for the umbrella pan check.');
      await p.screenshot({ path: join(shots, 'weather-live-' + width + '.png') });
      await p.evaluate(([t, note]) => S88.noteOff(t, note), [t, note]);
    } else console.log('Rebuild the web engine for the live drop check.');
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
