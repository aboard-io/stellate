// The video editor (ui/room-video.js): footage put in at the line, moved, trimmed, split, taken out and closed up by hand; its
// settings; how a scene comes in; a person's own film; on a phone, a finger that scrolls and one that holds. Each edit is one
// step of undo. SHOTS=folder keeps pictures of it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, home } from './site.mjs';
import { room, whole } from './room.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const shot = async (p, name) => {
  if (process.env.SHOTS) await p.page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
};
const film = p => p.evaluate(() => JSON.parse(JSON.stringify(window.S88Video.project())));
const steps = p => p.evaluate(() => window.S88Doc.history.length);
try {
  const p = await room(browser, 'room:video', { errors, viewport: { width: 1440, height: 900 } });
  await p.waitForSelector('.v-clip', { timeout: 30000 });
  await p.waitForSelector('.v-card');
  await p.page.waitForTimeout(1500);
  await shot(p, 'editor-open');
  const key = k => p.locator('[data-k="ed.' + k + '"]');
  const one = async (says, go) => {
    const n = await steps(p);
    await go();
    assert.equal(await steps(p), n + 1, says + ' is one step');
    return film(p);
  };
  const start = await steps(p);

  // a clip from the shelf, at the line, on a layer that is free
  await key('scene1').click();
  const had = (await film(p)).scenes[1].objects.length;
  let f = await one('a clip put in', () => p.locator('.v-card', { hasText: 'Splash' }).click());
  let o = f.scenes[1].objects.at(-1);
  assert.equal(f.scenes[1].objects.length, had + 1);
  assert.deepEqual([o.kind, o.clip, o.at || 0], ['CLIP', 'splash', 0]);
  assert.ok(o.len > 0 && o.len < 16, 'as long as the film is');
  const id = o.id,
    get = async () => (await film(p)).scenes.flatMap(s => s.objects).find(x => x.id === id);
  await p.page.waitForTimeout(700);
  await shot(p, 'editor-cut');

  // by hand: its end, then all of it, to the beat (a beat is 16 pixels here)
  const beat = 16,
    clip = p.locator('.v-clip.on'),
    drag = async (what, dx, dy = 0) => {
      const b = await what.boundingBox(),
        x = b.x + b.width / 2,
        y = b.y + b.height / 2;
      await p.page.mouse.move(x, y);
      await p.page.mouse.down();
      await p.page.mouse.move(x + dx / 2, y + dy / 2);
      await p.page.mouse.move(x + dx, y + dy, { steps: 3 });
      await p.page.mouse.up();
    };
  const was = o.len;
  await one('an end dragged', () => drag(clip.locator('.v-grip.out'), -2 * beat + 3));
  assert.equal((await get()).len, Math.round(was - 2), 'to the nearest beat');
  await one('a clip dragged', () => drag(clip.locator('span'), 3 * beat + 4));
  assert.equal((await get()).at, 3);

  // cut in two at the line, and the second taken out
  const ruler = await p.locator('.v-ruler').boundingBox(),
    at = b => ruler.x + 76 + b * 64;
  const first = (await film(p)).scenes[0].bars;
  await p.page.mouse.click(at(first + 5 / 4), ruler.y + 14);
  f = await one('a split', () => key('Split').click());
  assert.equal(f.scenes[1].objects.length, had + 2);
  assert.deepEqual([(await get()).at, (await get()).len], [3, 2]);
  await one('taken out', () => key('Take out').click());

  // its settings: each group opens, and what is changed is kept
  await p.locator('.v-clip[data-id="' + id + '"]').click();
  await p.locator('[data-k="Settings:effects"]').click();
  await key('Add an effect').click();
  await one('an effect', () => p.locator('.pl-pop button', { hasText: 'Bit rot' }).click());
  assert.equal((await get()).fx[0].type, 'JPEG');
  await p.page.waitForTimeout(700);
  await shot(p, 'editor-effects');
  for (const tab of ['motion', 'blend', 'colour', 'sound', 'cut']) {
    await p.locator('[data-k="Settings:' + tab + '"]').click();
    assert.ok((await p.locator('.v-row > *').count()) > 0, tab + ' has something in it');
    await shot(p, 'editor-' + tab);
  }
  await p.locator('[data-k="Settings:cut"]').click();
  await one('backwards', () => key('Backwards').click());
  assert.equal((await get()).rev, true);

  // how a scene comes in
  await key('seam1').click();
  await key('change').click();
  f = await one('a change', () => p.locator('.pl-pop button', { hasText: 'Bit rot' }).first().click());
  assert.equal(f.scenes[1].trans.mode, 'JPEG');
  const seam = (await film(p)).scenes[1].trans.beats / 8;
  await p.page.mouse.click(at(first + seam), ruler.y + 14);
  await p.page.waitForTimeout(900);
  await shot(p, 'editor-seam');

  // a person's own film
  f = await one('a film brought in', async () => {
    await p
      .locator('input[type=file]')
      .setInputFiles({
        name: 'My holiday.mp4',
        mimeType: 'video/mp4',
        buffer: readFileSync(new URL('../../ui/clips/openroad.mp4', import.meta.url)),
      });
    await p.waitForFunction(() => /own:/.test(JSON.stringify(window.S88Video.project())), null, {
      timeout: 20000,
    });
    await p.page.waitForTimeout(300);
  });
  assert.equal(await p.locator('.v-what').textContent(), 'My holiday');
  await p.page.waitForTimeout(900);
  await shot(p, 'editor-own');
  // and its sound, on a row of the song
  const rows = await p.evaluate(() => window.S88.song.tracks.length);
  await p.locator('[data-k="Settings:sound"]').click();
  await one('its sound', async () => {
    await key('Put its sound in the song').click();
    await p.waitForFunction(n => window.S88.song.tracks.length > n, rows, { timeout: 20000 });
    await p.page.waitForTimeout(300);
  });
  assert.equal(await p.evaluate(() => (window.S88.song.tracks.at(-1).clips || []).length), 1);

  // the picture goes with the song
  await p.page.locator('[data-k="play"]').first().click();
  await p.page.waitForTimeout(1500);
  const clock = await p.locator('.v-clock').textContent();
  await p.page.waitForTimeout(900);
  assert.notEqual(await p.locator('.v-clock').textContent(), clock, 'the line moves');
  await p.page.locator('[data-k="play"]').first().click();
  // all of it undone
  await p.evaluate(n => {
    while (window.S88Doc.history.length > n) window.S88C.exec('edit.undo');
  }, start);
  assert.equal(await steps(p), start);
  await p.page.close();

  // a film dropped on the song opens the editor with it
  const d = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  d.on('pageerror', e => errors.push(String(e.stack || e)));
  await d.goto(home(''));
  await whole(d);
  {
    const film64 = readFileSync(new URL('../../ui/clips/splash.mp4', import.meta.url)).toString('base64');
    await d.evaluate(b64 => {
      const dt = new DataTransfer(),
        bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      dt.items.add(new File([bytes], 'Dropped.mp4', { type: 'video/mp4' }));
      document.body.dispatchEvent(
        new DragEvent('drop', {
          bubbles: true,
          cancelable: true,
          dataTransfer: dt,
          clientX: 600,
          clientY: 400,
        })
      );
    }, film64);
    await d.waitForFunction(() => /own:/.test(JSON.stringify(window.S88.song.film || {})), null, {
      timeout: 30000,
    });
    assert.equal(await d.locator('.v-what').textContent(), 'Dropped');
    await d.close();
  }

  // a phone: a finger moved at once scrolls; one held first moves the clip
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  const q = await room(phone, 'room:video', { errors });
  await q.waitForSelector('.v-clip');
  await q.page.waitForTimeout(1200);
  await shot(q, 'phone-open');
  await q.locator('[data-k="ed.Add"]').tap();
  await q.page.waitForTimeout(500);
  await shot(q, 'phone-add');
  await q.locator('.v-card').nth(3).tap();
  await q.page.waitForTimeout(800);
  await shot(q, 'phone-clip');
  const wide = await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.ok(wide, 'the page is no wider than the phone');
  const sideways = await q.evaluate(() =>
    [...document.querySelectorAll('.r-video, .r-video *')]
      .filter(
        e =>
          !e.closest('.v-time') &&
          !e.closest('select') &&
          e.scrollWidth > e.clientWidth + 1 &&
          /auto|scroll/.test(getComputedStyle(e).overflowX)
      )
      .map(e => e.className)
  );
  assert.deepEqual(sideways, [], 'only the bars go sideways');
  const out = await q.evaluate(() =>
    [...document.querySelectorAll('.v-top *, .v-tools *')]
      .filter(e => e.offsetWidth && e.getBoundingClientRect().right > innerWidth + 1)
      .map(e => e.dataset.k || e.className)
  );
  assert.deepEqual(out, [], 'nothing hangs over the edge');
  for (const tab of [1, 3, 4]) {
    await q.locator('.v-tabs').selectOption({ index: tab });
    await shot(q, 'phone-tab' + tab);
  }
  const small = await q.evaluate(() =>
    [...document.querySelectorAll('.v-top button')]
      .filter(b => b.offsetWidth && b.offsetHeight < 44)
      .map(b => b.dataset.k)
  );
  assert.deepEqual(small, [], 'the buttons at the top are as large as a thumb');
  const cdp = await phone.newCDPSession(q.page),
    b = await q.locator('.v-clip.on').boundingBox(),
    n = await steps(q);
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const x = Math.min(b.x + b.width / 2, 300),
    y = b.y + b.height / 2;
  await touch('touchStart', x, y);
  await q.page.waitForTimeout(450);
  for (let k = 1; k <= 4; k++) await touch('touchMove', x + k * 9, y);
  await touch('touchEnd');
  await q.page.waitForTimeout(200);
  assert.equal(await steps(q), n + 1, 'held, it is moved');
  assert.deepEqual(errors, []);
  console.log('PASS room-video');
} finally {
  await browser.close();
}
