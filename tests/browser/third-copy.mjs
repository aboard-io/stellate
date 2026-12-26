// The copier, with a thumb and with a mouse. SHOTS=folder node tests/browser/run.mjs third-copy
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots');
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function look(width) {
  const phone = width === 390;
  const p = await room(browser, 'lab:third-copy', {
    errors, viewport: { width, height: 820 }, deviceScaleFactor: phone ? 3 : 1,
    isMobile: phone, hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference',
  });
  const part = key => p.locator('.tc [data-k="' + key + '"]');
  const shot = name => p.screenshot({ path: join(shots, 'third-copy-' + name + width + '.png') });
  const sheets = n => p.waitForFunction(n => S88App.copier.desk.list.length === n && !S88App.copier.desk.busy, n);
  const says = words => p.waitForFunction(w => document.querySelector('.tc-line').textContent.includes(w), words);
  const press = async key => phone ? part(key).tap() : part(key).click();

  // The first ten seconds: a bar is on the glass, and there is one green button.
  await sheets(1);
  await says('green button');
  const fit = await p.evaluate(() => {
    const least = matchMedia('(pointer: coarse)').matches ? 44 : 36; // (a line of the grid: docs/GRID.md)
    const seen = [...document.querySelectorAll('.tc button, .tc [role=slider]')].map(n => n.getBoundingClientRect()).filter(b => b.width);
    return { wide: document.documentElement.scrollWidth <= innerWidth, small: seen.filter(b => b.height < least || b.width < (least === 44 ? 44 : 42)).length,
      below: document.querySelector('.tc-go').getBoundingClientRect().bottom <= innerHeight };
  });
  assert.deepEqual(fit, { wide: true, small: 0, below: true });
  await shot('');
  await press('copy');
  await sheets(2);
  await p.waitForFunction(() => S88App.copier.heard()?.id === S88App.copier.desk.on);
  await press('copy');
  await sheets(3);
  await press('copy');
  await sheets(4);
  await says('third copy');
  await shot('third-');

  // A4 to A3.
  await press('size141');
  await press('copy');
  await sheets(5);
  await says('tritone');
  const long = await p.evaluate(() => { const l = S88App.copier.desk.list; return l[4].sheet.left.length / l[3].sheet.left.length; });
  assert.ok(Math.abs(long - Math.SQRT2) < .001, String(long));
  await shot('large-');

  // Turned by hand, and one undo puts it straight.
  const turned = () => p.evaluate(() => S88App.copier.store.read(S88.song).crooked);
  const before = await turned(), b = await part('glass').boundingBox();
  await p.mouse.move(b.x + b.width * .75, b.y + b.height * .4);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width * .74, b.y + b.height * .6, { steps: 8 });
  await p.mouse.up();
  assert.ok(await turned() > before + 2, String(await turned()));
  await shot('crooked-');
  await p.keyboard.press('ControlOrMeta+z');
  await p.waitForFunction(v => S88App.copier.store.read(S88.song).crooked === v, before);

  // An older sheet is one tap away, and the space bar on the glass plays it.
  await p.locator('.tc-slip').first().click();
  await part('size100').click();
  await p.waitForFunction(() => S88App.copier.find().gen === 0);
  await press('play');
  await p.waitForFunction(() => !S88App.copier.heard());
  await part('glass').press('Enter');
  await p.waitForFunction(() => S88App.copier.heard());
  if (phone) await press('more');
  await part('crooked').press('End');
  assert.equal(await turned(), 12);
  await part('presets').click();
  await p.getByRole('menuitem', { name: 'Tray two', exact: true }).click();
  await p.waitForFunction(() => S88App.copier.store.read(S88.song).jam > 0);
  await shot('machine-');
  await press('copy');
  await sheets(6);
  await shot('jam-');
  await press('lamp');
  await sheets(7);
  await shot('canon-');

  // Kept: a clip on a track beside, and the song has it.
  const tracks = await p.evaluate(() => S88.song.tracks.length);
  await press('keep');
  await p.waitForFunction(n => S88.song.tracks.length === n + 1, tracks);
  await part('bin').click();
  await sheets(6);
  await p.close();
}
try {
  await Promise.all([390, 1280].map(look));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
