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
  const tab = name => p.locator('[data-k="Settings:' + name + '"]').click();
  const undo = async () => {
    await p.evaluate(() => window.S88C.exec('edit.undo'));
    await p.page.waitForTimeout(60);
  };
  const reversible = async (name, go) => {
    const before = await film(p);
    const after = await one(name, go);
    await undo();
    assert.deepEqual(await film(p), before, name + ' undone');
    await p.evaluate(() => window.S88C.exec('edit.redo'));
    await p.page.waitForTimeout(60);
    assert.deepEqual(await film(p), after, name + ' redone');
  };
  const fits = async page => {
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll('.v-row, .v-tools, .v-top, .r-video')]
        .filter(el => el.scrollWidth > el.clientWidth + 1 ||
          (el.matches('.v-row, .v-tools') && el.scrollHeight > el.clientHeight + 1))
        .map(el => el.className)
    );
    assert.deepEqual(clipped, [], 'settings fit in whole rows');
  };
  const files = p.locator('.v-top input[type=file]');
  const [picker] = await Promise.all([
    p.page.waitForEvent('filechooser'),
    key('Add footage').click(),
  ]);
  await picker.setFiles({ name: 'Broken.mp4', mimeType: 'video/mp4', buffer: Buffer.from('bad') });
  await p.page.locator('.say', { hasText: 'Try an MP4' }).waitFor({ timeout: 20000 });
  assert.equal(await steps(p), start, 'a broken file leaves the film alone');

  // A quarter beat at the very end must never wrap back to beat one.
  await key('snap').selectOption({ index: 3 });
  await key('ruler').press('End');
  const last = await one('last quarter beat', () =>
    p.locator('.v-card', { hasText: 'Splash' }).click());
  const tail = last.scenes.at(-1);
  assert.equal(tail.objects.at(-1).at, tail.bars * 4 - 0.25);
  await undo();
  await key('snap').selectOption({ index: 1 });

  // A clip from the shelf, at the line
  await p.locator('.v-time').evaluate(el => { el.scrollLeft = 0; });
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
  await fits(p);
  assert.ok(await key('Clip list').locator('option').count() >= 2);
  await key('Clip list').selectOption({ index: 0 });
  assert.notEqual(await p.locator('.v-clip.on').getAttribute('data-id'), id);
  await key('Clip list').selectOption({ index: 1 });
  assert.equal(await p.locator('.v-clip.on').getAttribute('data-id'), id);
  await reversible('slip', () => key('slip').press('ArrowRight'));
  assert.ok((await get()).skip > 0);
  assert.equal((await get()).len, o.len);
  await reversible('speed', () => key('rate').press('ArrowUp'));
  assert.ok((await get()).rate > 1);
  await reversible('fit', () => key('In time').selectOption({ index: 2 }));
  assert.equal(await key('rate').count(), 0);
  await reversible('slip in beats', () => key('slip').press('ArrowRight'));
  assert.ok((await get()).skipB > 0);
  await key('In time').selectOption({ index: 0 });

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
  const beforeCancel = await steps(p);
  await clip.evaluate(el => {
    const send = (type, clientX) => el.dispatchEvent(new PointerEvent(type, {
      bubbles: true, isPrimary: true, pointerId: 19, clientX, clientY: 30,
    }));
    send('pointerdown', 50);
    send('pointermove', 90);
    send('pointercancel', 90);
  });
  assert.equal(await steps(p), beforeCancel, 'cancelled drag leaves the clip in place');
  assert.equal(await p.locator('.v-clip.held').count(), 0);
  await key('ruler').press('ArrowRight');
  await one('trim start at the line', () => key('Trim start').click());
  assert.equal((await get()).at, 1);
  await undo();
  await one('move to the line', () => key('Move to line').click());
  assert.equal((await get()).at, 1);
  await undo();
  await one('trim end at the line', () => key('Trim end').click());
  assert.equal((await get()).len, 1);
  await undo();
  await one('dragged past the end', () => drag(clip, 20 * beat));
  assert.deepEqual([(await get()).at, (await get()).len], [16 - was, was]);
  await undo();
  await one('dragged to another layer', () => drag(clip, 0, -46));
  assert.equal((await get()).layer, o.layer - 1);
  await undo();
  await one('trimmed at the start', () => drag(clip.locator('.v-grip.in'), beat));
  assert.deepEqual([(await get()).at, (await get()).len], [1, was - 1]);
  await undo();
  await one('an end dragged', () => drag(clip.locator('.v-grip.out'), -2 * beat + 3));
  assert.equal((await get()).len, Math.round(was - 2), 'to the nearest beat');
  await one('a clip dragged', () => drag(clip, 3 * beat + 4));
  assert.equal((await get()).at, 3);
  await key('ruler').press('ArrowRight');
  const beforeSplit = await steps(p);
  await key('Split').click();
  assert.equal(await steps(p), beforeSplit, 'a split before the clip changes nothing');

  // cut in two at the line, and the second taken out
  const ruler = await p.locator('.v-ruler').boundingBox(),
    at = b => ruler.x + 76 + b * 64;
  const first = (await film(p)).scenes[0].bars;
  await p.page.mouse.click(at(first + 5 / 4) + 3, ruler.y + 14);
  assert.equal(await key('ruler').getAttribute('aria-valuetext'), 'Bar ' + (first + 2) + ', beat 2');
  f = await one('a split', () => key('Split').click());
  assert.equal(f.scenes[1].objects.length, had + 2);
  assert.deepEqual([(await get()).at, (await get()).len], [3, 2]);
  const secondId = await clip.getAttribute('data-id');
  await p.locator('.v-clip[data-id="' + id + '"]').press('Enter');
  const beforeRipple = await steps(p);
  await key('Lasts').selectOption({ label: 'To the end' });
  assert.equal(await steps(p), beforeRipple, 'a ripple cannot push the second half out');
  await p.locator('.v-clip[data-id="' + secondId + '"]').press('Enter');
  await one('taken out', () => key('Take out').click());

  // its settings: each group opens, and what is changed is kept
  await p.locator('.v-clip[data-id="' + id + '"]').press('Enter');
  await p.locator('[data-k="Settings:effects"]').click();
  await key('Add an effect').click();
  await one('an effect', () => p.locator('.pl-pop button', { hasText: 'Bit rot' }).click());
  assert.equal((await get()).fx[0].type, 'JPEG');
  await p.page.waitForTimeout(700);
  await shot(p, 'editor-effects');
  await key('Add an effect').click();
  await reversible('JPEG crush', () =>
    p.locator('.pl-pop button', { hasText: 'JPEG crush' }).click());
  // Undo selected the remaining slot. Pick the restored one again.
  await p.locator('[data-k="Effect:1"]').click();
  await reversible('JPEG preset', () => key('Preset').selectOption({ label: 'Deep fried' }));
  assert.deepEqual((await get()).fx[1].set, { quality: 2, passes: 7, chroma: '420' });
  await fits(p);
  await reversible('custom JPEG', () => key('xquality').press('ArrowRight'));
  assert.equal(await key('Preset').inputValue(), 'Custom');
  await reversible('default JPEG', () => key('Preset').selectOption({ label: 'Default' }));
  await tab('blend');
  await reversible('clip wipe', () => key('Wipe in').selectOption({ label: 'Iris' }));
  assert.equal((await get()).wipeIn, 'IRIS');
  await tab('colour');
  await reversible('warmth', () => key('gwarm').press('ArrowUp'));
  assert.ok((await get()).grade.warm > 0);
  await tab('motion');
  const marks = await p.locator('.v-row .pl-knob svg svg path').evaluateAll(
    paths => paths.map(x => x.getAttribute('d'))
  );
  assert.equal(new Set(marks).size, 5, 'each Motion dial has its own icon');
  await p.getByRole('slider', { name: 'Playhead in beats' }).press('ArrowLeft');
  await reversible('key at the new beat', () => key('Key here').click());
  assert.ok((await get()).keys.some(k => k.at === 1));
  await reversible('move that key', () => key('x').press('ArrowRight'));
  await key('Earlier key').click();
  assert.equal(await key('Earlier key').isDisabled(), true);
  await key('Later key').click();
  assert.equal(await key('Take key away').count(), 1);
  await reversible('remove this key', () => key('Take key away').click());
  assert.ok(!(await get()).keys.some(k => k.at === 1));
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
  await key('change').click();
  await reversible('JPEG collapse', () =>
    p.locator('.pl-pop button', { hasText: 'JPEG collapse' }).click());
  await reversible('wipe quality', () => key('tfloor').press('ArrowUp'));
  assert.equal((await film(p)).scenes[1].trans.set.floor, 8);
  await key('ruler').press('ArrowRight');
  await p.page.waitForTimeout(900);
  await shot(p, 'editor-seam');

  // a person's own film
  f = await one('a film brought in', async () => {
    await files.setInputFiles([
      {
        name: 'My holiday.mp4',
        mimeType: 'video/mp4',
        buffer: readFileSync(new URL('../../ui/clips/openroad.mp4', import.meta.url)),
      },
      {
        name: 'Second.mp4',
        mimeType: 'video/mp4',
        buffer: readFileSync(new URL('../../ui/clips/splash.mp4', import.meta.url)),
      },
    ]);
    await p.waitForFunction(() => /own:/.test(JSON.stringify(window.S88Video.project())), null, {
      timeout: 20000,
    });
    await p.page.waitForTimeout(300);
  });
  assert.equal(await p.locator('.v-what').textContent(), 'My holiday');
  assert.equal(await key('shelf').inputValue(), 'Yours');
  assert.equal(await p.locator('.v-card').count(), 2);
  // one that is in the song stays; another goes, on the second press
  const own = p.locator('.v-own'), forget = name => own.filter({ hasText: name }).locator('.v-forget');
  await forget('My holiday').click();
  assert.match(await p.locator('.say').textContent(), /is in this song/);
  await forget('Second').click();
  assert.equal(await own.count(), 2);
  await forget('Second').click();
  await p.waitForFunction(() => document.querySelectorAll('.v-own').length === 1);
  assert.equal(f.scenes[1].objects.filter(x => x.clip?.startsWith('own:')).length, 1);
  await reversible('source end', () => key('to').press('PageDown'));
  await reversible('reverse sound with picture', () => key('Backwards').click());
  const end = (await film(p)).scenes[1].objects.at(-1).to;
  assert.ok(end > 0);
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

  const sound = await p.evaluate(() => window.S88.song.tracks.at(-1).clips[0]);
  const rate = await p.evaluate(id => window.S88Takes.info(id).rate, sound.media);
  assert.equal(sound.rev, 1);
  assert.ok(Math.abs((sound.from + sound.len) / rate - end) < 0.01);
  await undo();
  assert.equal(await p.evaluate(() => window.S88.song.tracks.length), rows);

  // A typed shortcut belongs to the title, even when an edit is pending.
  await key('shelf').selectOption({ label: 'Titles and lyrics' });
  await one('title', () => p.locator('.v-card').first().click());
  const title = key('It says');
  await title.focus();
  await p.evaluate(() => window.S88Surface.page.g.paint());
  await p.page.waitForTimeout(80);
  assert.ok(await title.evaluate(e => e === document.activeElement));
  await one('type title', async () => {
    await title.fill('Star');
    await title.press('End');
    await title.press('s');
    await title.press('Backspace');
    await title.press('s');
    await title.press('Tab');
  });
  assert.equal((await film(p)).scenes[1].objects.at(-1).text, 'Stars');
  const beforeTyping = await steps(p);
  await p.evaluate(() => {
    const field = document.createElement('textarea');
    document.querySelector('.r-video').append(field);
    field.focus();
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
    field.remove();
  });
  assert.equal(await steps(p), beforeTyping, 'typing in a text area cannot remove a title');
  await p.out();
  await p.enter('room:video');
  assert.equal(await title.inputValue(), 'Stars');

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
  assert.equal(await p.evaluate(() => !!window.S88.song.film), false);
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
    // Follow Export all the way to a one-bar movie on disk.
    await d.locator('[data-k="ed.Export"]').click();
    const ex = id => d.locator('[data-k="ex' + id + '"]');
    await ex('-mix').click();
    await ex('-video').click();
    await ex('to').fill('1');
    await ex('to').press('Tab');
    await d.locator('[data-k="The end:0"]').click();
    const [download] = await Promise.all([
      d.waitForEvent('download', { timeout: 90000 }),
      ex('go').click(),
    ]);
    assert.match(download.suggestedFilename(), /\.(mp4|webm|mkv)$/i);
    assert.ok(readFileSync(await download.path()).length > 1000);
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
  await fits(q);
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
    await fits(q);
    await shot(q, 'phone-tab' + tab);
  }
  const small = await q.evaluate(() =>
    [...document.querySelectorAll('.v-top button')]
      .filter(b => b.offsetWidth && b.offsetHeight < 44)
      .map(b => b.dataset.k)
  );
  assert.deepEqual(small, [], 'the buttons at the top are as large as a thumb');
  await q.locator('.v-tabs').selectOption({ index: 1 });
  await q.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
    window.dispatchEvent(new Event('resize'));
  });
  await q.page.waitForTimeout(100);
  await fits(q);
  await shot(q, 'phone-large-type');
  await q.evaluate(() => {
    document.documentElement.style.fontSize = '';
    window.dispatchEvent(new Event('resize'));
  });
  await q.locator('.v-tabs').selectOption({ index: 4 });
  // (the page is drawn again for the tab, and once more for the size)
  await q.page.waitForTimeout(500);
  await q.locator('.v-clip.on').evaluate(e => e.scrollIntoView({ block: 'center' }));
  await q.page.waitForTimeout(200);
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
  await q.locator('[data-k="ed.Add"]').tap();
  const [mobilePicker] = await Promise.all([
    q.page.waitForEvent('filechooser'),
    q.locator('.v-add').tap(),
  ]);
  await mobilePicker.setFiles({
    name: 'Phone.mp4', mimeType: 'video/mp4',
    buffer: readFileSync(new URL('../../ui/clips/splash.mp4', import.meta.url)),
  });
  await q.locator('.v-what', { hasText: 'Phone' }).waitFor();
  assert.equal(await q.locator('.v-bin').isVisible(), false);
  assert.deepEqual(errors, []);
  console.log('PASS room-video');
} finally {
  await browser.close();
}
