// THE TABLE by hand (ui/table/page.js): things moved by the foot and played above it, a string drawn, a thing turned, the
// list, the keys. At both sizes.
//   SHOTS=folder node tests/browser/run.mjs table
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
try {
  for (const width of [390, 1280]) {
    const phone = width === 390, p = await room(browser, 'lab:table', { errors, viewport: { width, height: phone ? 844 : 800 }, deviceScaleFactor: 1, hasTouch: phone });
    const shot = name => p.screenshot({ path: join(shots, `table-${name}-${width}.png`) }), part = k => p.locator(`.tb [data-k="${k}"]`).first();
    const state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88App.tabletop()))), undo = () => p.evaluate(() => S88Doc.undo()), settled = () => p.waitForTimeout(900);
    /** a place on the picture, in the window: up a thing by so much of its height */
    const spot = (slot, high) => p.place(([slot, high]) => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), R = S88Table.page.room, t = S88App.tabletop().things.find(x => x.slot === slot), h = S88Tabletop.kind(t.kind).size[2], q = R.at([t.x, h * high, t.y]); return [r.left + q[0], r.top + q[1]]; }, [slot, high]);
    const drag = async (a, b) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 5 }); await p.mouse.move(...b, { steps: 5 }); await p.waitForTimeout(80); await p.mouse.up(); await settled(); };
    const by = (a, x, y) => [a[0] + x, a[1] + y];

    // ---- a table with nothing on it asks what to begin with
    await part('first').click(); await settled(); await settled(); let s = await state(); assert.equal(s.things.length, 3); await shot('first');
    // ---- everything can be reached, and nothing goes off the side
    const fit = await p.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.tb button')].filter(b => b.offsetWidth).every(b => b.getBoundingClientRect().width >= 44 && b.getBoundingClientRect().height >= 44), [...document.querySelectorAll('.tb button')].every(b => (b.getAttribute('aria-label') || b.textContent).trim())]); assert.deepEqual(fit, [true, true, true]);
    // ---- by the foot it is moved, one undo; above that it is played
    const foot = await spot(1, 0.08), was = s.things[1]; await drag(foot, by(foot, 40, 24)); s = await state(); assert(Math.hypot(s.things[1].x - was.x, s.things[1].y - was.y) > 3, 'it was moved'); await undo(); s = await state(); assert.deepEqual([s.things[1].x, s.things[1].y], [was.x, was.y], 'one undo'); await settled();
    const top = await spot(1, 0.75), speed = q => q.things[1].set?.SPEED ?? 64; const v0 = speed(s); await drag(top, by(top, 0, -60)); s = await state(); assert(speed(s) > v0 + 10, `pulled up it is faster: ${v0} to ${speed(s)}`); assert.deepEqual([s.things[1].x, s.things[1].y], [was.x, was.y]); await undo(); assert.equal(speed(await state()), v0); await settled();
    // ---- its handles: turned, and a string drawn
    const mid = async k => { const b = await part(k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    await part('turn0').waitFor(); const h = await mid('turn0'); await drag(h, by(h, 50, -50)); s = await state(); assert.notEqual(s.things[1].turn, was.turn); await undo(); await settled();
    await p.evaluate(() => S88C.exec('tabletop.untie', { string: S88App.tabletop().strings.findIndex(q => q[0] === 1) })); await settled(); assert.equal((await state()).strings.length, 1);
    await part('out0').waitFor(); await drag(await mid('out0'), await spot(2, 0.5)); s = await state(); assert.equal(s.strings.length, 2, 'a string was drawn'); assert(s.strings.some(q => q[0] === 1 && q[2] === 2));
    // ---- what is held shoves what is in its way, all of it one undo, and nothing ends in anything else
    await p.waitForFunction(() => S88TableHands.ready()); const before = (await state()).things.map(t => [t.x, t.y]); await p.evaluate(() => { const c = document.querySelector('.tb canvas'); c.focus(); S88Table.page.choose('g1'); }); for (let i = 0; i < 4; ++i) await p.keyboard.press('Shift+ArrowRight');
    const shoved = await state(); assert(shoved.things[1].x > 35 && shoved.things[2].x > 48, 'the fan pushed the box before it: ' + JSON.stringify(shoved.things.map(t => [t.kind, t.x, t.y])));
    assert(await p.evaluate(() => { const l = S88Tabletop.bodies(S88App.tabletop()); return l.every((a, i) => l.slice(i + 1).every(b => S88TableSolid.gap(a, b) > -0.05)); })); await undo(); assert.deepEqual((await state()).things.map(t => [t.x, t.y]), before, 'one undo'); await settled();
    // ---- nothing is drawn while nothing moves, and what is changed is seen at once
    await p.evaluate(() => S88C.exec('tabletop.set', { slot: 1, key: 'SPEED', value: 0 })); const at = () => p.evaluate(() => S88Table.page.room.state.at), rests = async () => { const a = await at(); await p.waitForTimeout(500); return await at() === a; };
    let still = false; for (let i = 0; i < 40 && !still; ++i) still = await rests(); assert(still, 'it rests'); await p.evaluate(() => S88C.exec('tabletop.move', { slot: 1, x: 6, y: 4 })); assert(!await rests(), 'and wakes'); await undo(); await undo(); await settled();
    // ---- the keys
    await p.locator('.tb canvas').focus(); await p.keyboard.press('ArrowRight'); s = await state(); assert(s.things[1].x > was.x); await p.keyboard.press('PageUp'); assert(speed(await state()) > v0); await p.keyboard.press('Escape'); await p.keyboard.press('0');
    // ---- the list: all of it, with nothing to look at
    await part('plain').click(); await p.waitForTimeout(300); assert.equal(await p.locator('.tb-one').count(), 3); assert(await p.locator('.tb-stage').isHidden()); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await shot('list'); await part('plain').click();
    // ---- the tape machine: taken by one of its posts the whole loop moves, in one step; and it is recorded and turns
    await p.evaluate(() => { S88C.exec('tabletop.use', { t: S88App.tabletopTrack(), preset: 'tape' }); S88Table.page.room.state.shown = false; S88Table.page.room.all(true); }); await settled(); await shot('tape'); s = await state();
    const post = () => p.place(() => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), R = S88Table.page.room, k = R.state.table.things.findIndex((t, i) => { const [x, y] = R.at(R.middle('t' + i)); const got = t.kind === 'POST' && R.pick(x, y, 8); return got && got.id === 't' + i && x > 60 && x < r.width - 60; }), [x, y] = R.at(R.middle('t' + k)); return [r.left + x, r.top + y]; });
    const held = await post(), tape = s.things.find(t => t.kind === 'tape'); await drag(held, by(held, 0, 46)); s = await state(); const gone = s.things.find(t => t.kind === 'tape'); assert(Math.hypot(gone.x - tape.x, gone.y - tape.y) > 3, 'the loop was moved by its post'); await undo(); s = await state(); assert.deepEqual(s.things.find(t => t.kind === 'tape'), tape, 'one step');
    await p.evaluate(() => { S88Table.page.choose('g1'); }); await part('record').click(); await p.waitForFunction(() => S88App.tapeNow()?.state === 'PLAY', null, { timeout: 60000 }); await p.waitForTimeout(600); await shot('tape-turning');
    // ---- the clockwork drum machine: a peg put in and taken out on the wheel itself and on its row, raised, slid; the drive moves all of it
    await p.evaluate(() => { S88C.exec('tabletop.use', { t: S88App.tabletopTrack(), preset: 'drums' }); S88C.exec('tabletop.pins', { slot: 1, list: [[0, 80], [8, 80]] }); S88Table.page.room.state.shown = false; S88Table.page.room.all(true); }); await settled(); await shot('drums');
    const pins = async () => (await state()).things.find(t => t.slot === 1).pins, look = () => p.evaluate(() => { S88Table.page.choose('g1', true); document.querySelector('.tb').scrollIntoView(); S88Table.page.room.turn(0, 1.1); S88Table.page.room.go(['g1']); }); await look(); await settled(); await settled(); await settled(); await shot('wheel');
    const hole = step => p.place(step => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, [x, y] = P.room.at(P.stand.holes(1).spot(step)); return [r.left + x, r.top + y]; }, step);
    await p.mouse.click(...await hole(5)); assert.deepEqual((await pins()).map(q => q[0]), [0, 5, 8], 'a peg in the hole that was tapped'); await settled(); await p.mouse.click(...await hole(5)); assert.deepEqual((await pins()).map(q => q[0]), [0, 8], 'and out again'); await settled();
    { const a = await hole(8), b = await hole(9.5); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await p.mouse.move(...b, { steps: 4 }); await p.mouse.up(); await settled(); const l = await pins(); assert(Math.abs(l[1][0] - 9.5) < 0.6, 'slid round: ' + l[1][0]); await undo(); await settled(); assert.equal((await pins())[1][0], 8); }
    const cell = part('p1.4'); await cell.scrollIntoViewIfNeeded(); await cell.click(); assert.deepEqual((await pins()).map(q => q[0]), [0, 4, 8]); await settled(); await part("p1.4").waitFor(); { const b = await part('p1.4').boundingBox(); assert(b.width >= 44 && b.height >= 44); await drag([b.x + b.width / 2, b.y + 30], [b.x + b.width / 2, b.y - 40]); } assert((await pins())[1][1] > 90, 'dragged up it strikes harder'); await shot('pegs');
    await p.evaluate(() => { S88Table.page.choose('', true); document.querySelector('.tb-stage').scrollIntoView(); S88Table.page.room.all(true); }); await settled(); await settled(); await settled(); await shot('drive'); { const was = (await state()).things.map(t => [t.x, t.y]), f = await spot(0, 0.02); await drag(f, by(f, 30, 20)); await settled(); const now = (await state()).things.map(t => [t.x, t.y]), d = now[0][0] - was[0][0]; assert(d > 2, 'the drive was moved'); assert(now.every((q, i) => Math.abs(q[0] - was[i][0] - d) < 0.15), 'and all that turns with it'); }
    // ---- six things standing, played: how long a frame takes, and how much there is to draw
    await p.evaluate(() => { const run = (id, a) => S88C.exec('tabletop.' + id, a); run('use', { preset: 'ball' }); for (const [x, y] of [[-50, 0], [60, -10], [0, -50]]) run('add', { kind: 'fan', x, y }); run('add', { kind: 'ball', x: 40, y: 50 }); S88.start(); S88Table.page.room.all(true); }); await settled();
    await p.evaluate(() => S88.liveNoteOn(S88App.tabletopTrack(), 48, 110)); await p.waitForTimeout(1500);
    const frames = async what => { const pace = await p.evaluate(() => new Promise(done => { const at = []; const go = t => { at.push(t); if (at.length < 61) requestAnimationFrame(go); else { const d = at.slice(1).map((v, i) => v - at[i]).sort((a, b) => a - b); done({ middle: d[30], worst: d[57] }); } }; requestAnimationFrame(go); })), calls = await p.evaluate(() => S88Table.page.room.state.calls); console.log(width, what + ', ms a frame', JSON.stringify(pace), 'drawn', calls); assert(pace.middle < 34, `${what}: a frame takes ${pace.middle} ms`); return calls; };
    const six = await frames('six things'); await shot('six'); assert(six <= 60, 'one draw for all the parts of a kind');
    // ---- and the tables with the most on them: the drum machine's bass wheel, and the gong, the pipes, the chimes and the vanes
    for (const preset of ['bass-wheel', 'water-and-glass']) { await p.evaluate(preset => { S88C.exec('tabletop.use', { t: S88App.tabletopTrack(), preset }); S88Table.page.room.all(true); }, preset); await settled(); await p.waitForTimeout(2500); const calls = await frames(preset); await shot(preset); assert(calls <= 100, `${preset}: ${calls} draws`); }
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
