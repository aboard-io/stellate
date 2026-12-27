// THE PIANO on the Table by hand (ui/table/piano-hand.js): its address, its keys, pedals, lid and strings, and what is carried onto
// them. A mouse at 1440 px, fingers at 390.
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
    await p.waitForFunction(() => S88App.tabletop()?.things.some(t => t.kind === 'piano') && !S88Table.page.stand.waits); await rest(2500);
    let s = await state(); assert.deepEqual(s.things[0].lies, [['bolt', 48, 31], ['eraser', 60, 24]]); assert.equal(await p.evaluate(() => S88.song.tracks[S88App.tabletopTrack()].patterns[0].notes.length), 26, 'and a pattern to play'); await shot('whole');
    /** where a finger goes, by the look's own word */
    const at = (what, k, set) => p.place(([what, k, set]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, L = P.stand.look('piano'), q = P.room.at(P.stand.spot(0, what === 'tray' ? [L.bay(k)[0], 94, L.bay(k)[1]] : L.spot(what, k, set))); return [r.left + q[0], r.top + q[1]]; }, [what, k, set]);
    const more = () => p.evaluate(() => Array.from(S88.status?.tabletop?.more || [])), key = async k => (await more())[1 + k - 21], until = async (f, what) => { for (let i = 0; i < 60; ++i) { if (await f()) return; await rest(50); } assert.fail(what); };
    const cdp = phone ? await page.context().newCDPSession(page) : null, touch = (type, ...l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
    const down = q => (phone ? touch('touchStart', q) : p.mouse.move(...q).then(() => p.mouse.down())), to = q => (phone ? touch('touchMove', q) : p.mouse.move(...q)), up = () => (phone ? touch('touchEnd') : p.mouse.up());
    const tap = async q => { await down(q); await rest(60); await up(); }, drag = async (a, b, n = 14) => { await down(a); for (let i = 1; i <= n; ++i) { await to([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); await rest(16); } await rest(150); await up(); await rest(300); }, all = async () => { await p.evaluate(() => S88Table.page.room.all(true)); await rest(1300); };
    const white = async () => { const a = await at('key', 60), b = await at('key', 62); return b[0] - a[0]; };

    // ---- a first touch on the keyboard sounds, and brings it close: keys as wide as a finger. A key goes down and comes up
    await tap(await at('key', 64)); await until(async () => (await key(64)) || (await more()).slice(1, 89).some(v => v & 63), 'the first touch sounds'); await rest(900); assert(await white() >= 34, `a white key is ${await white()} px`); await shot('keys');
    await down(await at('key', 64)); await until(async () => (await key(64)) & 64, 'the key is down'); await rest(150); await shot('key'); await up(); await until(async () => !((await key(64)) & 64), 'and up');
    if (phone) { // (a chord with three fingers; and on the wood two of them pinch)
      const l = [await at('key', 64), await at('key', 67), await at('key', 72)]; await touch('touchStart', l[0]); await rest(40); await touch('touchStart', l[0], l[1]); await rest(40); await touch('touchStart', ...l); await rest(250); for (const k of [64, 67, 72]) assert((await key(k)) & 64, k + ' is down'); await shot('chord'); await touch('touchEnd'); await until(async () => !(await more()).slice(1, 89).some(v => v & 64), 'all up');
    }
    // ---- along the keyboard by its small picture, and back
    { const b = await p.place(() => { const r = document.querySelector('.tb-strip').getBoundingClientRect(); return [r.left + r.width * 0.12, r.top + r.height / 2]; }); await tap(b); await rest(900); const x = await at('key', 31); assert(x[0] > 0 && x[0] < width, 'the bass is there'); }
    // ---- a pedal: a tap keeps it down, the next lets it up; held, it is down for so long. Each is one step of undo
    await all(); await tap(await at('pedal', 'PEDAL')); await rest(900); assert.equal((await state()).things[0].set.PEDAL, 100); { const a = await at('pedal', 'SOFT'), b = await at('pedal', 'SOSTENUTO'); assert(b[0] - a[0] >= 44, `a pedal has ${b[0] - a[0]} px`); } await shot('pedals');
    await tap(await at('pedal', 'PEDAL')); await rest(200); assert(!(await state()).things[0].set.PEDAL); await down(await at('pedal', 'SOFT')); await rest(500); assert.equal((await state()).things[0].set.SOFT, 100); await up(); await rest(200); assert(!(await state()).things[0].set.SOFT);
    { const e = p.locator('.tb-pedal').nth(2); await e.click(); await rest(200); assert.equal((await state()).things[0].set.PEDAL, 100); assert.equal(await e.getAttribute('aria-pressed'), 'true'); await undo(); await rest(200); assert(!(await state()).things[0].set.PEDAL, 'one undo'); }
    // ---- a string from far off, then close
    await all(); await tap(await at('string', 57, { along: 0.45 })); await until(async () => (await more()).slice(1, 89).some(v => v & 63), 'a string plucked'); await rest(900); const q = await at('string', 57, { along: 0.45 }); await tap(q); await until(async () => (await key(57)) & 63, 'and the very one, close by'); await shot('strings');
    // ---- a coin from the tray onto a string: one undo. Carried on
    await all(); await drag(await at('tray', 4), await at('string', 67, { along: 0.45 })); s = await state(); assert.equal(s.things[0].lies.length, 3); assert.equal(s.things[0].lies[2][0], 'coin'); assert(Math.abs(s.things[0].lies[2][1] - 67) <= 2, 'near G4: ' + s.things[0].lies[2]); await shot('coin');
    await undo(); assert.equal((await state()).things[0].lies.length, 2, 'one undo'); await p.evaluate(() => S88Doc.redo()); await rest();
    // ---- the lid: a tap shuts it, taps open it, and up it comes off
    await all(); for (const [now, then] of [[66.7, 0], [0, 33.3], [33.3, 66.7]]) { await tap(await at('lid', 0, { LID: now })); await rest(900); assert.equal((await state()).things[0].set.LID, then); if (then < 40) await shot(then ? 'half' : 'shut'); } { const a = await at('lid', 0, { LID: 66.7 }); await drag(a, [a[0], Math.max(a[1] - 70, 20)]); assert((await state()).things[0].set.LID >= 66.7); }
    // ---- it plays
    await p.evaluate(() => (S88App.play ? S88App.play() : S88.play())); await rest(2600); assert((await more()).slice(1, 89).some(v => v & 63), 'it sounds'); await shot('plays'); await p.evaluate(() => S88.stop());
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    // ---- it is there again when the page is
    const before = JSON.stringify((await state()).things[0].lies); await rest(1500); await p.again(); await rest(1200); assert.equal(JSON.stringify((await state()).things[0].lies), before, 'after a reload');
    await page.close(); console.log('ok   ' + width);
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
