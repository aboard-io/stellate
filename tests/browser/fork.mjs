// SHOTS=folder node tests/browser/run.mjs fork
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots');
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];

async function at(width) {
  const phone = width === 390;
  const p = await room(browser, 'lab:fork', {
    errors, viewport: { width, height: 820 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2,
  });
  const shot = name => p.screenshot({ path: join(shots, `fork-${name}-${width}.png`) });
  const part = id => p.locator('.fk [data-k="' + id + '"]').first();
  const data = key => p.locator('.fk').getAttribute('data-' + key);
  const until = (key, value) => p.waitForFunction(([k, v]) => document.querySelector('.fk').dataset[k] === v, [key, value], { timeout: 12000 });
  const sounds = () => p.evaluate(() => S88Fork.sounds);
  const was = await p.evaluate(() => JSON.stringify(S88.song));
  const fit = await p.evaluate(() => {
    const least = matchMedia('(pointer: coarse)').matches ? 44 : 36; // (a line of the grid: docs/GRID.md)
    const stage = document.querySelector('.fk-stage').getBoundingClientRect();
    const all = [...document.querySelectorAll('.fk button, .fk select, .fk .rg')].map(e => [e.dataset.k, e.getBoundingClientRect()]).filter(([, r]) => r.width);
    return { wide: document.documentElement.scrollWidth <= innerWidth, tall: document.documentElement.scrollHeight <= innerHeight, stage: stage.height / innerHeight,
      small: all.filter(([, r]) => r.width < 43.9 || r.height < least).map(q => q[0]), off: all.filter(([, r]) => r.right > innerWidth || r.bottom > innerHeight + 1).map(q => q[0]) };
  });
  await shot('open');
  assert(fit.wide && fit.tall && fit.stage > .48 && !fit.small.length && !fit.off.length, JSON.stringify(fit));

  // ---- one tap, one slide
  const b = await p.locator('.fk-stage').boundingBox(), X = x => b.x + x * b.width, Y = y => b.y + y * b.height;
  if (phone) await p.page.touchscreen.tap(X(.25), Y(.6)); else await p.mouse.click(X(.25), Y(.6));
  await until('step', '1');
  assert(await sounds() > 0, 'a tap is heard');
  await shot('tapped');
  await p.mouse.move(X(.3), Y(.6));
  await p.mouse.down();
  let rough = 0;
  for (let i = 1; i <= 20; i++) { await p.mouse.move(X(.3 + i * .008), Y(.6)); await p.waitForTimeout(15); rough = Math.max(rough, +await data('rubs')); if (i === 8) await shot('rub'); }
  assert(rough > .8, 'beside itself it rubs: ' + rough);
  assert.equal(await sounds() >= 2, true, 'both are held');
  const [first] = (await data('notes')).split(',').map(Number);
  // (to the first clear place, by hand)
  for (let x = .46; x < .95 && Math.abs(+await data('cents') - first) > 4; x += .004) { await p.mouse.move(X(x), Y(.6)); await p.waitForTimeout(8); }
  assert(Math.abs(+await data('cents') - first) <= 4, 'the hand finds ' + first + ', and is at ' + await data('cents'));
  assert(+await data('rubs') < .5);
  await p.waitForTimeout(160);
  await shot('clear');
  await p.mouse.up();
  await p.waitForFunction(() => S88Fork.sounds === 0, null, { timeout: 8000 });
  assert.equal(await p.evaluate(() => JSON.stringify(S88.song)), was, 'trying it does not change the song');

  // ---- a tine pulled out is lower, and the notes move
  const notes = await data('notes');
  const tip = await p.evaluate(() => {
    const svg = document.querySelector('.fk-fork svg').getBoundingClientRect(), s = svg.width / (S88ForkArt.WIDTH + 12), [mm] = [S88App.fork.start().tine3];
    return [svg.left + (6 + S88ForkArt.xOf(2) + 6) * s, svg.top + (S88ForkArt.NECK - mm * S88ForkArt.PX + 8) * s];
  });
  const f = await p.locator('.fk').boundingBox(), dx = f.x, dy = f.y;
  await p.mouse.move(dx + tip[0], dy + tip[1]);
  await p.mouse.down();
  for (let i = 1; i <= 10; i++) { await p.mouse.move(dx + tip[0], dy + tip[1] + i * 1.5); await p.waitForTimeout(12); }
  await p.mouse.up();
  assert.notEqual(await data('notes'), notes, 'the notes follow the tines');

  // ---- the notes under a thumb, the weak ones, the two chords in turn
  await part('weak').click();
  await p.waitForTimeout(100);
  const pads = await p.locator('.fk-pad').count();
  assert(pads >= 4);
  const [l, r] = [await p.locator('.fk-pad').first().boundingBox(), await p.locator('.fk-pad').last().boundingBox()];
  const row = { x: l.x, y: l.y, width: r.x + r.width - l.x };
  await p.mouse.move(row.x + 20, row.y + 20);
  await p.mouse.down();
  for (let i = 0; i <= 12; i++) await p.mouse.move(row.x + 20 + (row.width - 40) * i / 12, row.y + 20);
  await p.mouse.up();
  assert(await sounds() >= 3, 'a thumb along the keys plays them: ' + await sounds());
  await shot('weak');
  await part('turns').click();
  await until('held', 'true');
  const [one] = [await part('tap').getAttribute('aria-pressed')];
  await p.waitForFunction(was => document.querySelector('.fk [data-k=tap]').getAttribute('aria-pressed') !== was, one, { timeout: 5000 });
  await part('turns').click();

  // ---- kept: an ordinary track with an ordinary tuning
  await part('send').click();
  await shot('send');
  await p.getByRole('menuitem', { name: 'Put this fork on a track' }).click();
  const kept = await p.evaluate(() => { const tr = S88.song.tracks.at(-1); return { name: tr.name, scale: tr.tuning?.scale.slice(0, -1) || [], tine: S88App.fork.settings(tr.patch).tine3 }; });
  assert(kept.name === 'FORK' && kept.tine !== 44, JSON.stringify(kept));
  assert.deepEqual(kept.scale, (await data('notes')).split(',').filter(Boolean).map(Number).filter(c => c < 1175));

  // ---- any sound: one of the song's, one of the library's, and what two share
  const other = await p.evaluate(() => S88.song.tracks.findIndex(tr => tr.name === 'KEYS'));
  assert(other >= 0);
  await part('sound').focus();
  await part('sound').selectOption('track:' + other);
  await until('sound', 'track:' + other);
  await p.waitForTimeout(150);
  await shot('track');
  await part('send').click();
  await p.getByRole('menuitem', { name: 'Tune the whole song to these notes' }).click();
  const tuned = await p.evaluate(() => S88.song.tuning), found = (await data('notes')).split(',').map(Number);
  assert(tuned && tuned.scale.length > 1 && tuned.scale.slice(0, -1).some(c => found.includes(c)), JSON.stringify([tuned, found]));
  await part('second').focus();
  const lib = await part('second').evaluate(s => [...s.options].find(o => o.value.startsWith('lib:') && /organ|pad/i.test(o.textContent))?.value);
  assert(lib, 'the library is in the list');
  await part('second').selectOption(lib);
  await p.waitForFunction(() => document.querySelector('.fk').dataset.busy === 'false', null, { timeout: 12000 });
  assert(await data('shared'), 'no chord for KEYS and ' + lib + ': ' + await p.locator('.fk-read').textContent());
  await part('shared').click();
  await p.waitForTimeout(200);
  await shot('pair');

  // a recording, straight from its own sound
  await part('second').selectOption('');
  await part('sound').focus();
  const take = await part('sound').evaluate(s => [...s.options].find(o => o.value.startsWith('take:'))?.value);
  assert(take, 'the recordings are in the list');
  await part('sound').selectOption(take);
  await until('sound', take);
  const took = await data('notes') || 'nothing';
  await p.locator('.fk-stage').focus();
  await p.keyboard.press('n');
  await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => S88Fork.sounds === 0, null, { timeout: 12000 });
  await p.out();
  await p.close();
  return `${width}: ${notes} at first, KEYS rests at ${found}, a recording at ${took}`;
}
try {
  for (const text of await Promise.all([390, 1280].map(at))) console.log('ok   ' + text);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
