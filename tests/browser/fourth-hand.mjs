// THE FOURTH HAND by hand (ui/fourth-hand.js): a pin put in, moved in either picture, made taller, taken out; the grips; the comb
// clamped; what is drawn while it runs is what the engine measured; the plain view. At both sizes.
//   SHOTS=folder node tests/browser/run.mjs fourth-hand
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  for (const width of [375, 1280]) {
    const phone = width === 375, p = await room(browser, 'lab:fourth-hand', { errors, viewport: { width, height: phone ? 812 : 800 }, deviceScaleFactor: 2, hasTouch: phone });
    const shot = name => p.page.screenshot({ path: join(shots, `fourth-${name}-${width}.png`) }), part = k => p.locator(`.fh [data-k="${k}"]`).first();
    const state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88LabStore.state('fourth')))), undo = () => p.evaluate(() => S88Doc.undo()), rest = (ms = 350) => p.page.waitForTimeout(ms);
    const mouse = p.page.mouse, drag = async (a, b) => { await mouse.move(a[0], a[1]); await mouse.down(); await mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await mouse.move(b[0], b[1], { steps: 4 }); await rest(60); await mouse.up(); await rest(); };
    const by = (a, x, y) => [a[0] + x, a[1] + y], middle = async k => { const b = await part(k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    /** a pin of a wheel on the strip, or on the wheel, in the window */
    const onStrip = i => p.place(k => { document.querySelectorAll('.fh canvas')[1].scrollIntoView({ block: 'center' }); const { S, state, hand } = S88FourthHand.page.look(), w = state.wheels[hand], r = document.querySelectorAll('.fh canvas')[1].getBoundingClientRect(), q = w.pins[k]; return [r.left + S.x(S88FourthArt.speaks(w, q), w.teeth), r.top + S.y(q)]; }, i);
    const onWheel = (q, i) => p.place(([k, n]) => { document.querySelector('.fh canvas').scrollIntoView({ block: 'center' }); const { L, state, here } = S88FourthHand.page.look(), w = state.wheels[k], pin = w.pins[n], c = document.querySelector('.fh canvas').getBoundingClientRect(), a = S88FourthArt.angle(L, w, pin, here[k]), r = L.R + 5; return [c.left + L.x[k] + L.way[k] * Math.cos(a) * r, c.top + L.cy - Math.sin(a) * r]; }, [q, i]);
    await rest(700); await shot('first');

    // ---- everything can be reached, nothing goes off the side, nothing is nameless
    const fit = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth <= innerWidth, small: [...document.querySelectorAll('.fh button, .fh .fh-grip')].filter(b => b.offsetWidth).map(b => [b.dataset.k || b.textContent, b.getBoundingClientRect().width, b.getBoundingClientRect().height]).filter(b => Math.min(b[1], b[2]) < (matchMedia('(pointer: coarse)').matches ? 43.9 : 41.9)), nameless: [...document.querySelectorAll('.fh button, .fh .fh-grip')].filter(b => !(b.getAttribute('aria-label') || b.textContent.trim())).length }));
    assert.deepEqual(fit, { wide: true, small: [], nameless: 0 });

    const bar = await p.page.evaluate(() => { const b = document.querySelector('.za-f:has(.room) > .za-h h2'); return [b.innerText.replace(/\s+/g, ' ').trim(), b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight + 1]; }); assert(/Fourth Hand$/.test(bar[0]) && bar[1], 'the name is whole: ' + bar);
    if (!phone) assert(await p.evaluate(() => [...document.querySelectorAll('.fh canvas')].every(c => { const r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })), 'the wheels and the strip are both on the screen');

    // ---- a pin on the strip: along the rim and to another tongue, one undo; a tap puts one in; its height; out
    let s = await state(); const was = s.wheels[0].pins[4], n = s.wheels[0].pins.length; let a = await onStrip(4); await drag(a, by(a, phone ? 26 : 60, 30)); s = await state(); assert.notEqual(s.wheels[0].pins[4].turn, was.turn); assert(s.wheels[0].pins[4].tongue < was.tongue); await undo(); s = await state(); assert.deepEqual(s.wheels[0].pins[4], was, 'one drag, one undo');
    const free = await p.place(() => { const { S } = S88FourthHand.page.look(), r = document.querySelectorAll('.fh canvas')[1].getBoundingClientRect(); return [r.left + S.x(5, 32), r.top + S.y({ tongue: 3 })]; }); await mouse.click(free[0], free[1]); await rest(); s = await state(); assert.equal(s.wheels[0].pins.length, n + 1); const put = s.wheels[0].pins.at(-1); assert.equal(put.tongue, 3); assert(Math.abs(put.turn * 32 - 5) < 0.01);
    a = await middle('high'); await drag(a, by(a, 0, -14)); s = await state(); assert(s.wheels[0].pins.at(-1).high > put.high + 0.05); await shot('pin'); await part('unpin').click(); await rest(); s = await state(); assert.equal(s.wheels[0].pins.length, n);

    // ---- a pin on the wheel itself; each grip
    // it stays under the hand, whichever way it is taken: within the sixteenth it may be drawn to
    for (const [q, i, k] of [[0, 9, 1], [0, 9, -1], [1, 6, 1], [1, 6, -1], [0, 14, 1], [0, 1, 1]]) {
      const was = s.wheels[q].pins[i]; a = await onWheel(q, i); const c = await p.place(n => { const { L } = S88FourthHand.page.look(), r = document.querySelector('.fh canvas').getBoundingClientRect(); return [r.left + L.x[n], r.top + L.cy, L.R]; }, q), at = Math.atan2(a[1] - c[1], a[0] - c[0]) + k * 0.6, r = Math.hypot(a[0] - c[0], a[1] - c[1]), to = [c[0] + Math.cos(at) * r, c[1] + Math.sin(at) * r];
      await drag(a, to); const is = await onWheel(q, i), off = Math.hypot(is[0] - to[0], is[1] - to[1]); s = await state(); assert.notEqual(s.wheels[q].pins[i].turn, was.turn); assert(off < 0.3 * 2 * Math.PI * c[2] / s.wheels[q].teeth + 6, `wheel ${q} pin ${i} was left ${off.toFixed(0)} px from the hand`); await undo(); s = await state(); assert.deepEqual(s.wheels[q].pins[i], was);
    }
    // a wheel turned on its arbor goes with the hand, though the first move is a long one
    for (const q of [0, 1]) {
      const look = () => p.place(q => { const { L, state, here } = S88FourthHand.page.look(), r = document.querySelector('.fh canvas').getBoundingClientRect(), w = state.wheels[q], a = S88FourthArt.angle(L, w, w.pins[4], here[q]); return [r.left + L.x[q], r.top + L.cy, Math.atan2(-Math.sin(a), L.way[q] * Math.cos(a))]; }, q), [x, y, was] = await look();
      await mouse.move(x, y); await mouse.down(); await mouse.move(x + 40, y); await mouse.move(x + 40 * Math.cos(0.8), y + 40 * Math.sin(0.8), { steps: 6 }); await mouse.up(); await rest(); const by_ = (await look())[2] - was; assert(Math.abs(by_ - Math.round(by_ / 2 / Math.PI) * 2 * Math.PI - 0.8) < 0.1, 'arbor ' + (q + 1) + ' went ' + by_); await undo();
    }
    // ---- with the keys alone: one in where there is none, its height, out, and the strip still has the focus
    const focus = () => p.evaluate(() => { const e = document.activeElement; return e.dataset.k || e.tagName; }), press = k => p.page.keyboard.press(k);
    await p.evaluate(() => { S88C.exec('fourth.bare'); document.querySelectorAll('.fh canvas')[1].focus(); }); await rest(); await press('Enter'); await rest(); s = await state(); assert.equal(s.wheels[0].pins.length, 1, 'Enter puts one in'); await press('Enter'); await rest(); s = await state(); assert.equal(s.wheels[0].pins.length, 2); assert.notEqual(s.wheels[0].pins[0].turn, s.wheels[0].pins[1].turn);
    await part('high').focus(); await press('End'); await rest(); assert.equal((await state()).wheels[0].pins[1].high, 0.4); await part('unpin').click(); await rest(); assert.equal(await focus(), 'CANVAS', 'the focus stays'); s = await state(); assert.equal(s.wheels[0].pins.length, 1);
    await p.evaluate(() => S88C.exec('fourth.use', { value: 'tune' })); await rest(); s = await state();
    // ---- a finger 20 px off a pin has it
    const wide = await p.evaluate(() => { const c = document.querySelectorAll('.fh canvas')[1], { S, state } = S88FourthHand.page.look(), w = state.wheels[0], q = w.pins.reduce((a, b) => ((b.tongue ?? -1) > (a.tongue ?? -1) ? b : a)), r = c.getBoundingClientRect(), at = { bubbles: true, pointerId: 1, button: 0, clientX: r.left + S.x(S88FourthArt.speaks(w, q), w.teeth), clientY: r.top + S.y(q) - 20 }; const got = t => { c.setPointerCapture = () => {}; c.dispatchEvent(new PointerEvent('pointerdown', { ...at, pointerType: t })); const held = !document.querySelector('.fh-value').hidden; c.dispatchEvent(new PointerEvent('pointerup', { ...at, pointerType: t })); return held; }; const both = [got('mouse'), got('touch')]; delete c.setPointerCapture; return both; }); assert.deepEqual(wide, [false, true]);
    for (const [k, get, x, y] of [['comb.gap', q => q.comb.gap, 0, -18], ['comb.stiff', q => q.comb.stiff, 0, -30], ['wheel2.teeth', q => q.wheels[1].teeth, 0, 9], ['drive.fly', q => q.drive.fly, 18, 0], ['drive.error', q => q.drive.error, -40, 0], ['hammer.spring', q => q.hammer.spring, 0, -30]]) {
      const before = get(await state()); a = await middle(k); await drag(a, by(a, x, y)); const now = get(await state()); assert.notEqual(now, before, k); if (k === 'wheel2.teeth') assert.equal(now, 15); await undo(); assert.equal(get(await state()), before, k + ', one undo');
    }

    // ---- it plays: what is drawn is what the engine measured, the comb rises, and clamped it does not
    await part('play').click(); await p.waitForFunction(() => S88FourthPlayer.run && S88FourthHand.page.look().at > 8, null, { timeout: 30000 });
    const seen = async () => p.evaluate(async () => { let most = 0, frames = 0, first = S88FourthHand.page.look(), t0 = performance.now(), back = 0, was = first.at; while (performance.now() - t0 < 2300) { await new Promise(requestAnimationFrame); const l = S88FourthHand.page.look(); most = Math.max(most, Math.abs(l.scene.comb)); if (l.at < was - 1e-9) ++back; was = l.at; ++frames; } const l = S88FourthHand.page.look(); return { most, back, went: l.at - first.at, secs: (performance.now() - t0) / 1000, frames, reports: l.reports - first.reports, bpm: S88.song.bpm, how: l.missing }; });
    const free_ = await seen(); console.log(width, JSON.stringify(free_)); assert(free_.most > 0.05, 'the comb gives'); assert.equal(free_.back, 0, 'time never runs back'); assert(Math.abs(free_.went / (free_.secs * free_.bpm / 15) - 1) < 0.06, 'at the song\'s pace');
    assert(free_.how[0] > 0, 'and some miss'); await shot('playing'); await part('held').click(); await rest(900); const tight = await seen(); assert(tight.most < 1e-6); assert.equal(tight.how[0], 0); await shot('clamped'); await part('held').click();
    await part('use').click(); await rest(150); await p.locator('.pl-pop button').nth(1).click(); await rest(2600); await shot('beat'); await part('use').click(); await rest(150); await p.locator('.pl-pop button').nth(2).click(); await rest(2600); await shot('three'); if (phone) { await p.evaluate(() => { document.scrollingElement.scrollTop = 1e6; for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 40) e.scrollTop = 1e6; }); await rest(); await shot('three-lower'); }

    // ---- written down, kept, and stopped
    const tracks = () => p.evaluate(() => S88.song.tracks.length), had = await tracks(); await part('song').click(); await rest(150); await p.locator('.pl-pop button').nth(1).click(); await p.waitForFunction(k => S88.song.tracks.length === k + 2, had, { timeout: 15000 }); await undo(); assert.equal(await tracks(), had, 'the notes and the drum are one step');
    await part('song').click(); await rest(150); await p.locator('.pl-pop button').nth(0).click(); await rest(); assert.equal(await tracks(), had + 1); await undo(); await part('play').click(); await rest(); assert.equal(await p.evaluate(() => !!S88FourthPlayer.run), false);

    // ---- the plain view does the same with no picture
    await part('plain').click(); await rest(); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); s = await state(); const pins = s.wheels[0].pins.length + s.wheels[1].pins.length; assert.equal(await p.locator('.fh-pins li').count(), pins); await shot('plain');
    const id = '0.' + s.wheels[0].pins[1].id; await part('at' + id).fill('7'); await part('at' + id).press('Enter'); await rest(); s = await state(); assert(Math.abs(s.wheels[0].pins[1].turn * s.wheels[0].teeth - 6) < 0.01); await part('plain').click(); await rest();
    await p.page.close();
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
