// SHOTS=folder node tests/browser/run.mjs aquarium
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
    const p = await room(browser, 'lab:aquarium', {
      errors, viewport: { width, height: 820 }, deviceScaleFactor: phone ? 3 : 1,
      isMobile: phone, hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    const part = id => p.locator('.aq [data-k="' + id + '"]');
    const glass = p.getByRole('button', { name: 'Tap the glass' });
    const shot = name => p.screenshot({ path: join(shots, 'aquarium-' + name + width + '.png') });
    await p.waitForFunction(() => document.querySelector('.aq-line')?.textContent);
    const t = Number(await p.locator('.aq').getAttribute('data-track'));
    assert.match(await part('track').textContent(), /On: ./);
    const fit = await p.evaluate(() => {
      const least = matchMedia('(pointer: coarse)').matches ? 44 : 36; // (a line of the grid: docs/GRID.md)
      const c = document.querySelector('.aq canvas'), r = c.getBoundingClientRect();
      const controls = [...document.querySelectorAll('.aq [data-k]')]
        .map(node => node.getBoundingClientRect()).filter(box => box.width);
      return [controls.length, document.documentElement.scrollWidth <= innerWidth,
        document.documentElement.scrollHeight <= innerHeight, r.height > .7 * innerHeight,
        c.width <= 2 * r.width + 1,
        controls.every(b => b.height >= least && b.width >= 44 && b.bottom <= r.top)];
    });
    assert.deepEqual(fit, [phone ? 4 : 8, true, true, true, true, true]);
    await shot('');
    if (phone) await glass.tap();
    else await glass.press('Enter');
    await p.waitForFunction(() => document.querySelector('.aq-line').textContent.includes('closed'));
    assert.match(await p.locator('.aq-read[role=status]').textContent(), /glass rings/);
    await shot('tap-');
    await glass.press('Space');
    await p.waitForFunction(() => document.querySelector('.aq-line').textContent.includes('read it'));
    await part('sink').press('End');
    await p.waitForFunction(t => S88App.inserts(S88.song.tracks[t])
      .some(x => x.type === 'AQUARIUM' && x.p[0] === 100), t);
    await p.keyboard.press('ControlOrMeta+z');
    await p.waitForFunction(() => document.querySelector('[data-k=sink]')
      .getAttribute('aria-valuenow') === '28');
    if (phone) await part('more').tap();
    await part('presets').click();
    await p.getByRole('menuitem', { name: 'Feeding time' }).click();
    await p.waitForFunction(() => document.querySelector('[data-k=hunger]')
      .getAttribute('aria-valuenow') === '100');
    await part('bypass').click();
    await p.waitForFunction(() => document.querySelector('.aq-glass').disabled);
    await part('bypass').click();
    await p.waitForFunction(() => !document.querySelector('.aq-glass').disabled);
    if (phone) {
      await shot('more-');
      await part('more').tap();
    }
    await p.evaluate(() => { S88.start(); S88.flush(); });
    await p.waitForFunction(() => !!S88.status);
    if (await p.evaluate(() => Array.isArray(S88.status.aquarium))) {
      // (the room opens on River's VOICE, a recording: no key plays it, so the tank goes to a track that has keys)
      const keyed = await p.evaluate(() => S88.song.tracks.findIndex(x => x.mode < 3)), named = await p.evaluate(k => S88.song.tracks[k].name, keyed);
      if (phone && !await part('track').isVisible()) await part('more').tap();
      await part('track').click();
      await p.getByRole('menuitemradio', { name: named, exact: true }).click();
      await p.waitForFunction(k => document.querySelector('.aq').dataset.track === String(k), keyed);
      await p.evaluate(([t]) => S88.noteOn(t, 60, 112), [keyed]);
      await p.waitForFunction(t => S88.status.aquarium[t]?.fish.some(f => f.rise > 0), keyed);
      await shot('live-');
      await p.evaluate(([t]) => S88.noteOff(t, 60), [keyed]);
      await glass.press('Enter');
      await p.waitForFunction(t => S88.status.aquarium[t]?.shut > 0, keyed);
    } else console.log('Rebuild the web engine for the live aquarium checks.');
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
