// The piano on the Table by hand: a key put down without a sound, its string plucked, the pedal, and all of it drawn. At both sizes.
//   S88_ENGINE_DIR=build/mine SHOTS=folder WIDTH=390 node tests/browser/run.mjs table-piano     (SHOTS and WIDTH may be left out)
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
    await page.goto(site + '#' + ID + '/in@piano-prepared'); await whole(page); const p = held(page, ID); await p.ready(); const rest = (ms = 400) => p.waitForTimeout(ms), shot = name => p.screenshot({ path: join(shots, `piano-${name}-${width}.png`) });
    await p.waitForFunction(() => S88App.tabletop()?.things.some(t => t.kind === 'piano')); await rest(1500);
    const still = async () => { await rest(300); await p.waitForFunction(() => !S88Table.page.room.state.goal, null, { timeout: 20000 }); await rest(300); };
    const at = k => p.place(k => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, q = P.room.at(P.stand.spot(0, P.stand.look('piano').spot('key', k))); return [r.left + q[0], r.top + q[1]]; }, k);
    const ACTION = 1 + 88 + 26 + 176, key = k => p.evaluate(i => { const m = S88.status?.tabletop?.more; return m ? [m[i[0]] & 15, m[i[0]] >> 4] : null; }, [ACTION + k - 21]), till = (k, down) => p.waitForFunction(([i, down]) => (S88.status?.tabletop?.more?.[i] & 15) === down, [ACTION + k - 21, down], { timeout: 15000 });
    await p.evaluate(wide => S88Table.page.stand.close(0, 'keys', S88Table.page.stand.look('piano').keyAt(50), wide), phone ? 21 : 46); await still();
    const quiet = p.locator('.tb-quiet'), box = await quiet.boundingBox(); assert(box && box.height >= 44 && box.width >= 44, JSON.stringify(box)); await quiet.click(); assert.equal(await quiet.getAttribute('aria-pressed'), 'true');
    const blows = () => p.evaluate(() => S88.status.tabletop.more.slice(104, 115).join()); const c = await at(48); await p.mouse.move(...c); await p.mouse.down(); await rest(60); await p.mouse.up(); await till(48, 15); const was = await blows();
    assert.deepEqual(await key(48), [15, 15], 'down, and its damper up, with nobody at it'); assert((await key(50))[0] === 0); await shot('silent');
    // (its string rings, and nothing struck it)
    await p.evaluate(() => S88C.exec('tabletop.pluck', { slot: 0, key: 48, along: 35, how: 70 })); await p.waitForFunction(() => (S88.status.tabletop.more[1 + 48 - 21] & 63) > 0, null, { timeout: 8000 }); assert.equal(await blows(), was); await shot('rings');
    await p.mouse.move(...await at(48)); await p.mouse.down(); await rest(60); await p.mouse.up(); await till(48, 0); await p.mouse.down(); await rest(60); await p.mouse.up(); await till(48, 15); await quiet.click(); await till(48, 0); assert.equal(await quiet.getAttribute('aria-pressed'), 'false');
    // ---- a key as ever, and the pedal
    await p.mouse.move(...await at(48)); await p.mouse.down(); await till(48, 15); assert.notEqual(await blows(), was, 'the hammer rose'); await p.mouse.up(); await till(48, 0);
    // (each pedal as wide as a finger, and a finger's tap puts it down and lets it up again: seen in the picture's own numbers)
    const feet = p.locator('.tb-pedal:not(.tb-quiet)'); assert.equal(await feet.count(), 3);
    for (let i = 0; i < 3; ++i) { const f = feet.nth(i), b = await f.boundingBox(), foot = want => p.waitForFunction(([i, want]) => (S88.status.tabletop.more[1 + 88 + 12 + i] > 200) === want, [i, want], { timeout: 8000 }); assert(b && b.height >= 44 && b.width >= 44 && b.x >= 0 && b.x + b.width <= width, `pedal ${i}: ${JSON.stringify(b)}`); const tap = () => (phone ? f.tap() : f.click()); await tap(); await foot(true); await tap(); await foot(false); }
    const pedal = p.locator('.tb-pedal').last(); await pedal.click(); await p.waitForFunction(i => S88.status.tabletop.more[i] >> 4 === 15, ACTION + 20, { timeout: 8000 }); assert.equal((await key(41))[0], 0);
    await p.evaluate(() => { const P = S88Table.page, L = P.stand.look('piano'), q = L.place(48, 0.12); P.stand.close(0, 'strings', [q[0], q[2]], 34); }); await still(); await shot('dampers-up'); await pedal.click(); await p.waitForFunction(i => S88.status.tabletop.more[i] >> 4 === 0, ACTION + 20, { timeout: 8000 }); await rest(500); await shot('dampers-down');
    await page.close(); console.log('ok  ', width);
  }));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
