// THE TABLE's wheels by hand (ui/table/page.js): the pegs under a finger that scrolls, by keys and in the list; the holes at
// the sides of a large wheel; a wheel taken by its far rim; one gesture is one undo; what was drawn once is given back.
//   node tests/browser/run.mjs table-wheels
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const errors = [], browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const faults = [], check = (ok, what) => { if (!ok) faults.push(what); };
try {
  for (const width of [360, 1280]) {
    const phone = width < 640, p = await room(browser, 'lab:table', { errors, viewport: { width, height: 800 }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
    const state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88App.tabletop()))), settled = () => p.waitForTimeout(700), pins = async slot => (await state()).things.find(t => t.slot === slot).pins, undo = () => p.evaluate(() => S88Doc.undo());
    const use = async preset => { await p.evaluate(preset => { S88C.exec('tabletop.use', { t: S88App.tabletopTrack(), preset }); S88Table.page.choose('', true); S88Table.page.room.all(true); }, preset); await settled(); await settled(); };
    await p.locator('.tb [data-k="first"]').first().click(); await p.waitForFunction(() => S88App.tabletop()); await settled(); await use('drums');

    // ---- the page fits, and a finger that goes up over the pegs scrolls it and changes none
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.tb-pegs')].every(e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth + 1)), `${width}: the pegs go off the side`);
    if (phone) {
      const was = JSON.stringify((await state()).things.map(t => t.pins)), cell = p.locator('.tb-pegs button').nth(9); await cell.evaluate(e => e.scrollIntoView({ block: 'center' })); await settled();
      const b = await cell.boundingBox(), cdp = await p.page.context().newCDPSession(p.page), top = await cell.evaluate(e => e.getBoundingClientRect().top);
      const x = b.x + 20, y = b.y + 20, touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y]) => ({ x, y })) });
      await touch('touchStart', [[x, y]]); for (let i = 1; i <= 12; ++i) { await touch('touchMove', [[x + i / 4, y - i * 12]]); await p.waitForTimeout(16); } await touch('touchEnd', []); await settled();
      check(JSON.stringify((await state()).things.map(t => t.pins)) === was, 'a scroll changed a peg'); const moved = top - await p.locator('.tb-pegs button').nth(9).evaluate(e => e.getBoundingClientRect().top); check(Math.abs(moved) > 60, `the page did not scroll: ${moved}`);
      const n = (await state()).things.map(t => (t.pins || []).length).join(), c = await p.locator('.tb-pegs button').nth(9).boundingBox(); await p.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2); await settled(); check((await state()).things.map(t => (t.pins || []).length).join() !== n, 'a tap still sets a peg');
    }

    // ---- the keys: along the row, up and down, and slid
    await p.evaluate(() => { S88C.exec('tabletop.pins', { slot: 1, list: [[0, 80], [8, 60]] }); S88Table.page.choose('g1', true); }); await settled(); const at = () => p.evaluate(() => document.activeElement.dataset.k);
    await p.locator('.tb [data-k="p1.7"]').first().focus(); await p.keyboard.press('ArrowRight'); check(await at() === 'p1.8', `the arrow went to ${await at()}`); await p.keyboard.press('ArrowUp'); check((await pins(1)).find(q => q[0] === 8)?.[1] === 65, 'the peg is not higher'); check(await at() === 'p1.8', 'the focus was lost');
    await p.keyboard.press('Shift+ArrowRight'); check((await pins(1)).some(q => q[0] === 8.25), 'the peg was not slid ' + JSON.stringify(await pins(1))); check(await p.evaluate(() => [...document.querySelectorAll('.tb-pegs')].every(r => r.querySelectorAll('[tabindex="0"]').length === 1)), 'one stop for the Tab key in each row');

    // ---- the list: each wheel's pegs once
    await p.evaluate(() => S88Table.page.choose('', true)); await p.locator('.tb [data-k="plain"]').first().click(); await settled(); const once = await p.evaluate(() => { const l = [...document.querySelectorAll('.tb-pegs button')].map(e => e.dataset.k); return [l.length, new Set(l).size]; }); check(once[0] > 0 && once[0] === once[1], `${once[0]} pegs in the list where there are ${once[1]}`); await p.locator('.tb [data-k="plain"]').first().click(); await settled();

    // ---- a large wheel: its holes at the sides and at the back, and it is moved by its far rim
    await p.evaluate(() => { const run = (id, a) => S88C.exec('tabletop.' + id, a); run('use', { t: S88App.tabletopTrack(), preset: 'drums' }); for (const t of S88App.tabletop().things.filter(t => t.slot > 1 && S88Tabletop.kind(t.kind).gear && !S88Tabletop.kind(t.kind).gear.drives)) run('take', { slot: t.slot }); run('set', { slot: 1, key: 'COUNT', value: 100 }); run('pins', { slot: 1, list: [] }); }); await settled();
    await p.evaluate(() => { document.querySelector('.tb').scrollIntoView(); const R = S88Table.page.room; S88Table.page.choose('g1', true); R.turn(0, 1.1); R.go(['g1']); }); await settled(); await settled(); await settled();
    const out = async l => { const o = await p.at(0, 0); return l.map(([x, y, ...more]) => [x + o[0], y + o[1], ...more]); }, holes = () => p.evaluate(() => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), P = S88Table.page, o = P.stand.holes(1); return Array.from({ length: o.n }, (_, i) => { const [x, y] = P.room.at(o.spot(i)); return [r.left + x, r.top + y, x > 6 && x < r.width - 6 && y > 6 && y < r.height - 6, document.elementFromPoint(r.left + x, r.top + y)?.tagName === 'CANVAS']; }); }).then(out);
    const l = await holes(), missed = []; assert(l.length > 24, String(l.length));
    if (!phone) for (let i = 1; i < l.length; i += 5) { if (!l[i][2] || !l[i][3]) continue; const h = (await holes())[i]; await p.mouse.click(h[0], h[1]); await p.waitForTimeout(420); if (!(await pins(1)).some(q => Math.abs(q[0] - i) < 0.6)) missed.push(i); }
    check(!missed.length, `${width}: the holes at ${missed.join(', ')} were not to be had`);
    if (!phone) { // (one gesture, one undo, also when something else was chosen before it)
      await p.evaluate(() => { S88C.exec('tabletop.pins', { slot: 1, list: [] }); const o = S88App.tabletop().things.find(t => t.slot !== 1 && S88Tabletop.kind(t.kind).dials.length); S88Table.page.choose('g' + o.slot, true); }); await settled(); const was = JSON.stringify(await state()), h = (await holes())[6]; await p.mouse.click(h[0], h[1]); await settled(); check((await pins(1)).length === 1, 'a peg was set'); await undo(); check(JSON.stringify(await state()) === was, 'one undo takes all of it back');
      const [rim] = await p.evaluate(() => { const r = document.querySelector('.tb canvas').getBoundingClientRect(), t = S88App.tabletop().things.find(x => x.slot === 1), T = S88Tabletop, R = S88Table.page.room; const best = [...Array(48)].map((_, i) => { const w = i / 48 * Math.PI * 2, d = T.rim(t) * 0.86; return R.at([t.x + Math.cos(w) * d, 0, t.y + Math.sin(w) * d]); }).sort((p, q) => p[1] - q[1])[0]; return [[r.left + best[0], r.top + best[1]]]; }).then(out);
      const t0 = (await state()).things.find(t => t.slot === 1); await p.mouse.move(rim[0], rim[1]); await p.mouse.down(); await p.mouse.move(rim[0] + 30, rim[1] + 4, { steps: 4 }); await p.mouse.move(rim[0] + 60, rim[1] + 8, { steps: 4 }); await p.mouse.up(); await settled(); const t1 = (await state()).things.find(t => t.slot === 1); check(JSON.stringify(t1.set) === JSON.stringify(t0.set), 'by its far rim a dial was turned'); check(Math.hypot(t1.x - t0.x, t1.y - t0.y) > 1, `by its far rim it was not moved (${JSON.stringify([t0.x, t0.y, t1.x, t1.y])})`);
    }

    // ---- a dial drawn over its whole way leaves nothing behind
    await use('drone-clock'); await p.evaluate(() => { S88.start(); S88.play(); }); const slot = (await state()).things.find(t => t.kind === 'singwheel').slot, parts = () => p.evaluate(() => S88Table.page.stand.parts()), before = await parts();
    await p.evaluate(async slot => { document.querySelector('.tb-stage').scrollIntoView(); for (let v = 0; v <= 100; v += 2) { S88C.exec('tabletop.set', { slot, key: 'LEATHER', value: v }, { merge: 'x' }); await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); } }, slot); const most = await parts(); await p.waitForFunction(n => S88Table.page.stand.parts() <= n, before + 6, { timeout: 150000 }).catch(() => {}); const after = await parts(); /* (what is asked for no more goes after 240 frames, however slow they are) */ check(after <= before + 6, `${before} parts, ${most} while it was drawn, ${after} after`);
    await p.close();
  }
  assert.deepEqual(faults, []); assert.deepEqual(errors, []);
} finally { await browser.close(); }
