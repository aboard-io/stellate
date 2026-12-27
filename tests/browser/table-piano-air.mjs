// The start "Trombone into the piano": the horn beside the open lid, the pedal seen down, and the trombone played at once from the keys. At both sizes.
//   S88_ENGINE_DIR=build/mine SHOTS=folder WIDTH=390 node tests/browser/run.mjs table-piano-air     (SHOTS and WIDTH may be left out)
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { held, whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [], ID = 'lab:table'; await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  await Promise.all([[1440, 900], [390, 844]].filter(q => !process.env.WIDTH || q[0] === +process.env.WIDTH).map(async ([width, height]) => {
    const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(String(e.stack || e.message).slice(0, 400)));
    await page.goto(site + '#' + ID + '/in@trombone-piano'); await whole(page); const p = held(page, ID); await p.ready();
    await p.waitForFunction(() => S88App.tabletop()?.things.some(t => t.kind === 'trombone')); await p.waitForTimeout(3000);
    const key = p.locator('.tb-key').first(), box = await key.boundingBox(); assert(box && box.height >= 44 && box.width >= 36 && box.y + box.height <= height, JSON.stringify(box));
    await p.screenshot({ path: join(shots, `piano-air-${phone ? 'phone' : 'desk'}.png`) });
    // (the engine says of key 41 that its damper is up and nobody holds it; and once the horn has been played, that its strings ring)
    const more = i => p.evaluate(i => S88.status?.tabletop?.more?.[i] ?? 0, i), ACTION = 1 + 88 + 26 + 176, note = +(await key.getAttribute('data-k')).slice(1); assert.equal(note, 51);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
    await p.waitForFunction(i => S88.status?.tabletop?.more?.[i] >> 4 === 15, ACTION + 20, { timeout: 20000 }); await p.waitForFunction(i => (S88.status.tabletop.more[i] & 63) > 0, 1 + note - 21, { timeout: 20000 });
    assert.equal(await more(ACTION + note - 21) & 15, 0, 'and the piano\'s own key is up'); await page.mouse.up();
    // a hand at the piano's own keys: now they are the piano's, and so is the bar
    await p.evaluate(() => S88C.exec('tabletop.choose', { slot: 0 })); await p.locator('.tb-strip').waitFor(); await p.evaluate(() => S88C.exec('tabletop.choose', { slot: 1 })); await key.waitFor();
    await page.close(); console.log('ok  ', width);
  }));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
