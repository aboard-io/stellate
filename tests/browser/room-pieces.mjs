// SHOTS=build/room-pieces node tests/browser/run.mjs room-pieces
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  await Promise.all([[1440, 900], [390, 844]].filter(([w]) => !process.env.ONLY || w === +process.env.ONLY).map(async ([width, height]) => {
    const phone = width === 390, page = await browser.newPage({ viewport: { width, height }, hasTouch: phone }), fetched = [];
    page.on('request', r => { if (r.url().includes('/spl/room/')) fetched.push(r.url()); });
    const p = await room(browser, 'room', { page, errors }), key = k => p.locator(`.tb [data-k="${k}"]`).first();
    const shot = async name => {
      assert(await (name === 'library' ? page : p).evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ': room fits');
      await page.screenshot({ path: join(shots, `room-pieces-${name}-${width}.png`) });
    };
    const opened = async (id, bpm) => {
      await page.waitForFunction(id => location.hash === '#room/' + id && S88Rooms.view() === id, id);
      assert.equal(await page.evaluate(() => S88App.playing()), false);
      assert.equal(await page.evaluate(() => S88.song.bpm), bpm);
    };
    const before = await page.evaluate(() => [S88.song.id, S88Doc.history.length]);
    await key('one-wheel').waitFor();
    assert.match(await key('one-wheel').innerText(), /♪/);
    assert.deepEqual(fetched, []);
    await shot('home');
    await key('one-wheel').click();
    await opened('one-wheel', 104);
    assert.equal(fetched.length, 1);
    assert.equal(await page.evaluate(() => S88Doc.history.length), before[1] + 1);
    await shot('wheel');
    await page.evaluate(() => S88C.exec('song.bpm', { value: 111 }));
    const menu = async () => {
      await key('start').click();
      await p.locator('.pl-pop').getByText('Bands in a room', { exact: true }).click();
      await p.locator('.pl-pop').getByText('♪ Duet in stone', { exact: true }).click();
    };
    const ask = async yes => {
      await menu();
      const question = page.locator('dialog.pl-ask');
      assert.match(await question.innerText(), /Replace.*One wheel.*Duet in stone/i);
      if (!yes) await shot('replace');
      await question.locator(yes ? '.pl-go' : 'button:not(.pl-go):not([data-k=feedback])').click();
      await question.waitFor({ state: 'detached' });
    };
    await ask(false);
    await opened('one-wheel', 111);
    await ask(true);
    await opened('duet-in-stone', 60);
    assert(await p.evaluate(() => S88.song.tracks.some(t => t.patterns.some(q => q.notes.length))));
    await shot('duet');
    await page.evaluate(() => S88Doc.undo());
    assert.equal(await page.evaluate(() => S88.song.bpm), 111);
    await page.evaluate(() => { S88Doc.undo(); S88Doc.undo(); });
    assert.equal(await page.evaluate(() => S88.song.id), before[0]);
    await p.out();
    if (phone) await page.locator('[data-k="dock.browser"]').click();
    const list = page.locator('.finder');
    await list.locator('[data-id="lib/room"]:visible').last().click();
    await list.getByText('Begin here').last().click();
    const row = list.locator('[data-item="room/water-in-the-gong"]:visible').last();
    await row.scrollIntoViewIfNeeded();
    assert.match(await row.innerText(), /♪/);
    await shot('library');
    await row.click();
    await p.ready();
    await opened('water-in-the-gong', 66);
    await page.evaluate(async () => { S88C.exec('song.bpm', { value: 90 }); await S88L.saveSong(); location.hash = '#room/duet-in-stone'; });
    await opened('duet-in-stone', 60);
    await p.out();
    await page.evaluate(() => S88C.exec('room.use', { preset: 'one-wheel' }));
    await p.ready();
    await opened('one-wheel', 104);
    await page.close();
  }));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
