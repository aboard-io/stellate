// The drummer and his shadow, with a thumb and with a mouse. SHOTS=folder node tests/browser/run.mjs advance-notice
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
  const p = await room(browser, 'lab:advance-notice', {
    errors, viewport: { width, height: 820 }, deviceScaleFactor: phone ? 3 : 1,
    isMobile: phone, hasTouch: phone, reducedMotion: phone ? 'reduce' : 'no-preference',
  });
  const part = key => p.locator('.an [data-k="' + key + '"]');
  const shot = name => p.screenshot({ path: join(shots, 'advance-notice-' + name + width + '.png') });
  const press = async key => phone ? part(key).tap() : part(key).click();
  const early = () => p.evaluate(() => S88App.notice.store.read(S88.song).early);
  await p.waitForFunction(() => S88App.notice.wall.wet && !S88App.notice.wall.busy);
  const fit = await p.evaluate(() => {
    const finger = matchMedia('(pointer: coarse)').matches, least = finger ? 44 : 36, broad = finger ? 44 : 42; // (a line of the grid and a button of it: docs/GRID.md)
    const seen = [...document.querySelectorAll('.an button, .an [role=slider]')].map(n => n.getBoundingClientRect()).filter(b => b.width);
    return { wide: document.documentElement.scrollWidth <= innerWidth, tall: document.documentElement.scrollHeight <= innerHeight,
      small: seen.filter(b => b.height < least || b.width < broad).length };
  });
  assert.deepEqual(fit, { wide: true, tall: true, small: 0 });
  await shot('');

  // A rimshot on the third beat, with all the room in front of it that a shadow can want.
  await p.evaluate(() => S88App.notice.rimshot());
  await p.waitForFunction(() => S88App.notice.wall.on.t < 0 && S88App.notice.wall.wet?.hits.length && !S88App.notice.wall.busy);
  const was = await early(), y = await part('yard').boundingBox();
  await p.mouse.move(y.x + y.width * .6, y.y + y.height * .8);
  await p.mouse.down();
  await p.mouse.move(y.x + y.width * .4, y.y + y.height * .8, { steps: 8 });
  await p.waitForFunction(v => S88App.notice.store.read(S88.song).early > v + .3, was);
  await p.waitForFunction(() => !S88App.notice.wall.busy);
  await p.waitForTimeout(120);
  await shot('held-');
  await p.mouse.up();
  // (let go of, it plays)
  await p.waitForFunction(() => S88App.notice.sounding());
  await p.waitForFunction(() => { const s = S88App.notice.sounding(), h = S88App.notice.wall.wet.hits.at(-1), n = S88App.notice.wall.wet.left.length;
    const at = s.secs / s.long * n; return at < h.at && at > h.at - h.long * .4; });
  await shot('before-');
  await press('hear-shadow');
  await p.waitForFunction(() => document.querySelector('.an-line').textContent.includes('Nobody is drumming'));
  await shot('alone-');
  await p.keyboard.press('ControlOrMeta+z');
  await p.waitForFunction(v => S88App.notice.store.read(S88.song).early === v, was);
  await part('yard').press('ArrowLeft');
  assert.equal(await early(), was + 1 / 16);
  await part('damage').press('Home');
  await press('play');
  await p.waitForFunction(() => !S88App.notice.sounding() && document.querySelector('.an-line').textContent.includes('No damage'));
  await part('presets').click();
  await p.getByRole('menuitem', { name: 'A long breath in', exact: true }).click();
  await p.waitForFunction(() => S88App.notice.store.read(S88.song).early >= 1);

  // Into the song: on a track of its own, with the drums untouched.
  await p.evaluate(() => S88C.exec('notice.listen', S88App.notice.struck(S88.song, 0)));
  await p.waitForFunction(() => S88App.notice.wall.on.t >= 0 && S88App.notice.wall.wet && !S88App.notice.wall.busy);
  const [tracks, drums] = await p.evaluate(() => [S88.song.tracks.length, JSON.stringify(S88.song.tracks[S88App.notice.wall.on.t])]);
  await press('print');
  await p.getByRole('menuitem', { name: 'This part of the song' }).click();
  await p.waitForFunction(() => document.querySelector('.an-line').textContent.startsWith('Printing'));
  await p.waitForFunction(n => S88.song.tracks.length === n + 1, tracks, { timeout: 60000 });
  assert.ok(await p.evaluate(d => S88.song.tracks.some(t => JSON.stringify(t) === d), drums));
  await shot('printed-');
  await p.close();
}
try {
  await Promise.all([390, 1280].map(look));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
