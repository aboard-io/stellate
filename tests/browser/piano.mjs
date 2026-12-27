// THE PIANO on the Table by hand (ui/table/piano-hand.js): its address, its keys, its strings, and what is carried onto them.
// At both sizes.
//   SHOTS=folder node tests/browser/run.mjs piano.mjs
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root, site } from './site.mjs';
import { held, whole } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [], ID = 'lab:table';
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--disable-audio-output', '--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const phone = width < 600, page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone }); page.on('pageerror', e => errors.push(String(e.stack || e.message).slice(0, 400)));
    await page.goto(site + '#' + ID + '/in@piano-prepared'); await whole(page); const p = held(page, ID); await p.ready();
    const shot = name => p.screenshot({ path: join(shots, `piano-${name}-${width}.png`) }), state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88App.tabletop()))), undo = () => p.evaluate(() => S88Doc.undo()), rest = (ms = 600) => p.waitForTimeout(ms);
    await p.waitForFunction(() => S88App.tabletop()?.things.some(t => t.kind === 'piano')); await rest(2500);
    let s = await state(); assert.deepEqual(s.things[0].lies, [['bolt', 48, 31], ['eraser', 60, 24]]); assert.equal(await p.evaluate(() => S88.song.tracks[S88App.tabletopTrack()].patterns[0].notes.length), 26, 'and a pattern to play'); await shot('first');
    const at = q => p.place(([what, a, b]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, L = P.stand.look('piano'), HEAD = -33, o = what === 'string' ? [HEAD + L.long(a) * b / 100, 21.4, L.across(a)] : what === 'tray' ? [L.bay(a)[0], 24.8, L.bay(a)[1]] : L.spot(what, a), q = P.room.at(P.stand.spot(0, o)); return [r.left + q[0], r.top + q[1]]; }, q);
    const more = () => p.evaluate(() => S88.status?.tabletop?.more || []), status = f => p.waitForFunction(f, null, { timeout: 8000 });
    // ---- a key goes down while it is held, and up again
    const key = await at(['key', 64]); await p.mouse.move(...key); await p.mouse.down(); await status(() => (S88.status?.tabletop?.more?.[1 + 28] & 64) > 0); await rest(200); await shot('key'); await p.mouse.up(); await status(() => !(S88.status.tabletop.more[1 + 28] & 64)); assert.deepEqual((await state()).things[0].lies, s.things[0].lies);
    // ---- a string plucked
    const pull = await at(['string', 55, 60]); await p.mouse.click(...pull); await status(() => (S88.status.tabletop.more[1 + 19] & 63) > 0);
    // ---- a coin from the tray onto a string: one undo. Carried on, and off again
    const coin = await at(['tray', 4]), there = await at(['string', 67, 45]), on = await at(['string', 53, 55]);
    const drag = async (a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 6 }); await p.mouse.move(...b, { steps: 8 }); await rest(150); await p.mouse.up(); await rest(); };
    await drag(coin, there); s = await state(); assert.equal(s.things[0].lies.length, 3); assert.equal(s.things[0].lies[2][0], 'coin'); assert(Math.abs(s.things[0].lies[2][1] - 67) <= 1, 'near G4: ' + s.things[0].lies[2]); await shot('coin');
    await undo(); assert.equal((await state()).things[0].lies.length, 2, 'one undo'); await p.evaluate(() => S88Doc.redo()); await rest(); assert.equal((await state()).things[0].lies.length, 3);
    await drag(there, on); s = await state(); assert(Math.abs(s.things[0].lies[2][1] - 53) <= 1, 'carried: ' + s.things[0].lies[2]); await drag(on, [on[0], on[1] + (phone ? 260 : 330)].map((v, i) => Math.min(v, i ? height - 8 : v))); void 0;
    // ---- it plays
    await p.evaluate(() => S88App.play ? S88App.play() : S88.play()); await rest(2600); assert((await more()).slice(1, 50).some(v => v & 63), 'it sounds'); await shot('plays'); await p.evaluate(() => S88.stop());
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    // ---- it is there again when the page is
    const before = JSON.stringify((await state()).things[0].lies); await rest(1500); await p.again(); await rest(1200); assert.equal(JSON.stringify((await state()).things[0].lies), before, 'after a reload');
    await page.close(); console.log('ok   ' + width);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
