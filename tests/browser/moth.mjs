// SHOTS=folder node tests/browser/run.mjs moth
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
  for (const width of [390, 1440]) {
    const phone = width === 390;
    const p = await room(browser, 'lab:moth', {
      errors, viewport: { width, height: 820 }, deviceScaleFactor: phone ? 3 : 1,
      isMobile: phone, hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    const part = key => p.locator('.mt [data-k="' + key + '"]');
    const lamp = p.getByRole('slider', { name: 'Hold the lamp' });
    const shot = name => p.screenshot({ path: join(shots, 'moth-' + name + width + '.png') });
    await p.waitForFunction(() => document.querySelector('.mt-line')?.textContent);
    // (it opens on the chosen track, the recorded voice, which no note is heard on)
    const folded = !await part('track').isVisible();
    if (folded) await part('more').tap();
    await part('track').click();
    await p.getByRole('menuitemradio', { name: 'KEYS' }).or(p.getByRole('menuitem', { name: 'KEYS' })).first().click();
    if (folded) await part('more').tap();
    const t = Number(await p.locator('.mt').getAttribute('data-track'));
    assert.match(await part('track').textContent(), /On: ./);
    const fit = await p.evaluate(() => {
      const least = matchMedia('(pointer: coarse)').matches ? 44 : 36; // (a line of the grid: docs/GRID.md)
      const c = document.querySelector('.mt canvas'), r = c.getBoundingClientRect();
      const controls = [...document.querySelectorAll('.mt [data-k]')]
        .map(node => node.getBoundingClientRect()).filter(b => b.width);
      return [controls.length, document.documentElement.scrollWidth <= innerWidth,
        document.documentElement.scrollHeight <= innerHeight, r.height > .7 * innerHeight,
        c.width <= 2 * r.width + 1,
        controls.every(b => b.height >= least && b.width >= 44 && b.bottom <= r.top)];
    });
    assert.deepEqual(fit, [phone ? 4 : 8, true, true, true, true, true]);
    await shot('');
    await lamp.focus();
    await p.keyboard.down('Home');
    await p.waitForFunction(() => document.querySelector('.mt-hz').textContent.includes('63'));
    assert.match(await p.locator('.mt-read[role=status]').textContent(), /holding/);
    await p.keyboard.up('Home');
    await p.waitForFunction(() => document.querySelector('.mt-read[role=status]')
      .textContent.includes('follows'));
    const b = await lamp.boundingBox();
    await p.mouse.move(b.x + b.width*.6, b.y + b.height*.14);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width*.5, b.y + b.height*.14, { steps: 10 });
    await p.waitForFunction(() => Math.abs(Number(document.querySelector('.mt-lamp')
      .getAttribute('aria-valuenow')) - 1000) < 25);
    await shot('held-');
    await p.mouse.up();
    await part('appetite').press('End');
    await p.waitForFunction(t => S88App.inserts(S88.song.tracks[t])
      .some(x => x.type === 'MOTH' && x.p[1] === 100), t);
    await p.keyboard.press('ControlOrMeta+z');
    await p.waitForFunction(() => document.querySelector('[data-k=appetite]')
      .getAttribute('aria-valuenow') === '62');
    if (phone) await part('more').tap();
    await part('presets').click();
    await p.getByRole('menuitem', { name: 'Lace', exact: true }).click();
    await p.waitForFunction(() => document.querySelector('[data-k=fray]')
      .getAttribute('aria-valuenow') === '98');
    await part('bypass').click();
    await p.waitForFunction(() => document.querySelector('.mt-lamp')
      .getAttribute('aria-disabled') === 'true');
    await part('bypass').click();
    if (phone) {
      await shot('more-');
      await part('more').tap();
    }
    await p.evaluate(() => { S88.start(); S88.flush(); });
    await p.waitForFunction(() => !!S88.status);
    if (await p.evaluate(() => Array.isArray(S88.status.moth))) {
      const note = await p.evaluate(t => S88.song.tracks[t].mode === 3 ? 38 : 88, t);
      await lamp.focus();
      await p.keyboard.down('End');
      try {
        await p.evaluate(([t, note]) => S88.noteOn(t, note, 112), [t, note]);
        await p.waitForFunction(t => S88.status.moth[t]?.lamp === 16000
          && S88.status.moth[t].holes.length, t);
        await p.keyboard.up('End');
        await p.waitForFunction(t => S88.status.moth[t]?.lamp !== 16000, t);
        await shot('live-');
      } finally {
        await p.keyboard.up('End');
        await p.evaluate(([t, note]) => S88.noteOff(t, note), [t, note]);
      }
    } else console.log('Rebuild the web engine for the live moth checks.');
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
