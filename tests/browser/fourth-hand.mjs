// THE FOURTH HAND by hand (ui/fourth-hand.js): a gear from the tray meshes with what it is set against and turns; parts are moved,
// opened and taken off; the weight, the pins and the steps; a finger brakes a wheel and the train catches up; what is drawn is what the
// engine reports; the plain view. At both sizes.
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
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const phone = width === 390, p = await room(browser, 'lab:fourth-hand', { errors, viewport: { width, height }, deviceScaleFactor: 2, hasTouch: phone });
    const shot = name => p.page.screenshot({ path: join(shots, `fourth-${name}-${width}.png`) }), part = k => p.locator(`.fh [data-k="${k}"]`).first(), rest = (ms = 350) => p.page.waitForTimeout(ms), mouse = p.page.mouse;
    const state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88LabStore.state('fourth')))), undo = async () => { await p.evaluate(() => S88Doc.undo()); await rest(150); }, use = async v => { await p.evaluate(v => S88C.exec('fourth.use', { value: v }), v); await rest(); }, of = (s, kind, k = 0) => s.parts.filter(q => q.kind === kind)[k];
    const drag = async (a, b, hold = 60) => { await mouse.move(a[0], a[1]); await mouse.down(); await mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 5 }); await mouse.move(b[0], b[1], { steps: 6 }); await rest(hold); await mouse.up(); await rest(); };
    /** a place on the plate, in mm, in the window */
    const on = (x, y) => p.place(([x, y]) => { const c = document.querySelector('.fh-plate canvas'); c.scrollIntoView({ block: 'nearest' }); const r = c.getBoundingClientRect(), v = S88FourthHand.page.look().view; return [r.left + x * v, r.top + y * v]; }, [x, y]);
    const cap = id => p.evaluate(id => { const v = S88FourthHand.page.look().plate.parts.get(id); return [v.x, v.y]; }, id), middle = async k => { await part(k).scrollIntoViewIfNeeded(); const b = await part(k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const strip = fn => p.place(`(() => { const c = document.querySelector('.fh-strip canvas'); c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(), { S, state, chosen } = S88FourthHand.page.look(), w = state.parts.find(q => q.id === chosen), [x, y] = (${fn})(S, w); return [r.left + x, r.top + y]; })()`);
    await rest(700); await shot('first'); assert.equal((await state()).preset, 'lullaby');

    // ---- everything can be reached, nothing goes off the side, nothing is nameless
    const fits = () => p.evaluate(() => ({ wide: document.documentElement.scrollWidth <= innerWidth, small: [...document.querySelectorAll('.fh button')].filter(b => b.offsetWidth).map(b => [b.dataset.k || b.textContent, b.getBoundingClientRect().width, b.getBoundingClientRect().height]).filter(b => Math.min(b[1], b[2]) < (matchMedia('(pointer: coarse)').matches ? 43.9 : 35.9)), nameless: [...document.querySelectorAll('.fh button, .fh canvas[role], .fh select')].filter(b => !(b.getAttribute('aria-label') || b.textContent.trim())).length }));
    assert.deepEqual(await fits(), { wide: true, small: [], nameless: 0 });

    // ---- an empty plate: a gear drawn from the tray to the first wheel meshes with it, though the hand is a little off; a disc on that
    await use('empty'); let s = await state(); assert.equal(s.parts.length, 0);
    await drag(await middle('tray-gear'), await on(33, 38)); s = await state(); assert.equal(s.parts.length, 1); assert.equal(s.parts[0].by, 1, 'it is set against the first wheel'); const g = await cap(2); assert(Math.abs(Math.hypot(g[0] - 17, g[1] - 25) - 20) < 1e-6, 'as far off as the teeth say');
    await drag(await middle('tray-pins'), await on(g[0] + 10, g[1] + 16)); s = await state(); assert.equal(s.parts[1].kind, 'pins'); assert.equal(s.parts[1].by, 2); await undo(); assert.equal((await state()).parts.length, 1, 'one step'); await p.evaluate(() => S88Doc.redo()); await rest(150);
    await part('tray-cam').scrollIntoViewIfNeeded(); await (phone ? part('tray-cam').tap() : part('tray-cam').click()); await rest(); s = await state(); assert.equal(s.parts[2].kind, 'cam', 'a tap finds it a place'); assert(s.parts[2].by || s.parts[2].on, 'where it is driven');
    assert.equal(s.parts[1].pins.length, 4, 'a new disc has a chord on it'); await p.evaluate(() => S88C.exec('fourth.bare')); await rest();
    // ---- pins put in by a tap on the strip, moved, taken out
    let c = await cap(3), a = await on(...c); await mouse.click(...a); await rest(); assert.equal(await p.evaluate(() => S88FourthHand.page.look().chosen), 3, 'a tap on its cap opens it');
    a = await strip('(S, w) => [S.x(4 / 16), S.y({ tongue: 7 })]'); await mouse.click(...a); await rest(); s = await state(); assert.equal(s.parts[1].pins.length, 1); assert(Math.abs(s.parts[1].pins[0].turn - 0.25) < 1e-6); assert.equal(s.parts[1].pins[0].tongue, 7);
    a = await strip('(S, w) => [S.x(w.pins[0].turn), S.y(w.pins[0])]'); const b = await strip('(S, w) => [S.x(9 / 16), S.y({ tongue: 14 })]'); await drag(a, b); s = await state(); assert(Math.abs(s.parts[1].pins[0].turn - 9 / 16) < 0.002); assert.equal(s.parts[1].pins[0].tongue, 14); await undo(); assert.equal((await state()).parts[1].pins[0].tongue, 7, 'one drag, one undo');
    await part('high').focus(); await p.page.keyboard.press('End'); await rest(); assert.equal((await state()).parts[1].pins[0].high, 0.4); await shot('built'); await part('unpin').click(); await rest(); assert.equal((await state()).parts[1].pins.length, 0);
    // ---- the keys alone: a pin in, a part moved, more teeth, off
    await p.locator('.fh-strip canvas').focus(); await p.page.keyboard.press('Enter'); await rest(); assert.equal((await state()).parts[1].pins.length, 1); await p.locator('.fh-plate canvas').focus(); const x0 = (await cap(3))[0]; await p.page.keyboard.press('ArrowRight'); await rest(); assert((await cap(3))[0] > x0); await p.page.keyboard.press('+'); await rest(); assert.equal((await state()).parts[1].teeth, 17); await p.page.keyboard.press('Delete'); await rest(); assert(!(await state()).parts.some(q => q.id === 3));

    // ---- a part drawn off the plate is gone, and what it drove stands; the weight and the studs are drawn
    await use('tune'); s = await state(); const was = JSON.stringify(s); await drag(await on(...await cap(4)), await on(80, 92)); assert.notEqual(JSON.stringify(await state()), was); await undo(); assert.equal(JSON.stringify(await state()), was, 'a part moved is one step');
    a = await on(...await cap(4)); const edge = await p.evaluate(() => document.querySelector('.fh-plate').getBoundingClientRect().toJSON()), out = await p.at(edge.left + edge.width / 2, edge.bottom + 46); await drag(a, out); s = await state(); assert(!s.parts.some(q => q.id === 4), 'let go off the plate it is taken off'); assert(s.parts.some(q => q.id === 5)); await undo();
    for (const [k, at, dy] of [['fly', 'flyAt', 6], ['error', 'studAt', 7]]) { const xy = await p.evaluate(f => { const q = S88FourthArt[f](S88LabStore.state('fourth')); return [q.x, q.y]; }, at), v0 = (await state()).drive[k]; await drag(await on(...xy), await on(xy[0] - (k === 'fly' ? 9 : 0), xy[1] + dy)); assert.notEqual((await state()).drive[k], v0, k); await undo(); assert.equal((await state()).drive[k], v0, k + ', one undo'); }

    // ---- a gear lifted out stops what it drove, which stays where it was; set back, near where it stood, it drives all of it again. The weight drawn up winds it, let down stops it
    await use('lullaby'); const turning = () => p.evaluate(() => { const { plate: P } = S88FourthHand.page.look(); return [...P.parts.values()].map(v => [v.id, !!P.arbors[v.out].rate, Math.round(v.x), Math.round(v.y)]); }), whole_ = await turning(), g3 = await cap(3);
    await drag(await on(...g3), await on(40, 98)); let t = await turning(); assert.deepEqual(t.filter(q => !q[1]).map(q => q[0]).sort(), [3, 4, 6, 7, 8], 'what it drove stands'); for (const q of whole_) if (q[0] !== 3 && q[0] !== 7) assert.deepEqual(t.find(z => z[0] === q[0]).slice(2), q.slice(2), 'where it was');
    await drag(await on(...await cap(3)), await on(g3[0] + 1, g3[1] - 1)); t = await turning(); assert(t.every(q => q[1]), 'all of it turns again');
    const goes = () => p.evaluate(() => !!S88FourthPlayer.run); await drag(await on(8, 89), await on(8, 50)); await p.waitForFunction(() => S88FourthPlayer.run, null, { timeout: 40000 }); assert(await p.evaluate(() => S88FourthHand.page.look().now.wound > 0.8), 'wound'); await drag(await on(8, 50), await on(8, 92)); assert.equal(await goes(), false, 'let down, it stands');

    // ---- it plays: what is drawn is what the engine measured, at the song's pace; a finger brakes it, and it catches up
    await part('play').scrollIntoViewIfNeeded(); await part('play').click(); await p.waitForFunction(() => S88FourthPlayer.run && S88FourthHand.page.look().at > 8, null, { timeout: 40000 });
    const seen = ms => p.evaluate(async ms => { const look = () => S88FourthHand.page.look(), first = look(), t0 = performance.now(); let back = 0, was = first.at, frames = 0, flash = 0, off = 0; while (performance.now() - t0 < ms) { await new Promise(requestAnimationFrame); const l = look(); if (l.at < was - 1e-9) ++back; was = l.at; ++frames; for (const p of l.state.parts) for (const q of p.pins || []) flash = Math.max(flash, l.now.lit(p.id, q.id)); const e = S88FourthPlate.turns(l.plate, l.now.pos); off = Math.max(off, ...l.now.at.map((v, i) => Math.abs(v - e[i] - Math.round(v - e[i])))); } const l = look(); return { back, frames, flash, off, went: l.at - first.at, secs: (performance.now() - t0) / 1000, bpm: S88.song.bpm, owed: S88FourthPlayer.now().owed }; }, ms);
    const free = await seen(2300); console.log(width, JSON.stringify(free)); assert.equal(free.back, 0, 'time never runs back'); assert(Math.abs(free.went / (free.secs * free.bpm / 15) - 1) < 0.08, 'at the song\'s pace'); assert(free.flash > 0.5, 'the pins light as they sound'); assert(free.off < 0.05, 'every wheel is where its teeth say, to a hair: ' + free.off); await shot('playing');
    c = await cap(4); a = await on(c[0] + 13, c[1]); await mouse.move(...a); await mouse.down(); await rest(1100); const held = await p.evaluate(() => S88FourthPlayer.now().owed); await shot('braked'); await mouse.up(); assert(Math.abs(held) > 0.8, 'held, it falls behind: ' + held); await p.waitForFunction(() => Math.abs(S88FourthPlayer.now().owed) < 0.3, null, { timeout: 12000 });
    // too light a weight: it stalls, and says where
    await use('beat'); await p.evaluate(() => S88C.exec('fourth.set', { control: 'drive.weight', value: 0.2 })); await p.waitForFunction(() => S88FourthHand.page.look().stuck, null, { timeout: 15000 }); await rest(500); await shot('stalled'); assert(await p.evaluate(() => { const e = document.querySelector('.fh-line'); return e.classList.contains('hot') && /Hammer/.test(e.textContent); }), await p.evaluate(() => document.querySelector('.fh-line').textContent)); await undo(); await p.waitForFunction(() => !S88FourthHand.page.look().stuck, null, { timeout: 15000 });
    for (const id of ['apart', 'five', 'lullaby']) { await use(id); await rest(2500); await shot(id); }
    // ---- written down, kept, and stopped
    const tracks = () => p.evaluate(() => S88.song.tracks.length), had = await tracks(); await part('song').scrollIntoViewIfNeeded(); await part('song').click(); await rest(150); await p.locator('.pl-pop button').nth(1).click(); await p.waitForFunction(k => S88.song.tracks.length === k + 2, had, { timeout: 15000 }); await undo(); assert.equal(await tracks(), had, 'one step');
    await part('song').click(); await rest(150); await p.locator('.pl-pop button').nth(0).click(); await rest(); assert.equal(await tracks(), had + 1); await undo(); await part('play').click(); await rest(); assert.equal(await p.evaluate(() => !!S88FourthPlayer.run), false);

    // ---- the plain view does the same with no picture
    await part('plain').click(); await rest(); assert.deepEqual(await fits(), { wide: true, small: [], nameless: 0 }); s = await state(); assert.equal(await p.locator('.fh-pins li').count(), s.parts.reduce((n, q) => n + (q.pins || q.falls || []).length, 0)); await shot('plain');
    const d = of(s, 'pins'), k = d.id + '.' + d.pins[1].id; await part('at' + k).fill('7'); await part('at' + k).press('Enter'); await rest(); s = await state(); assert(Math.abs(of(s, 'pins').pins[1].turn * d.teeth - 6) < 0.01); await part('plain').click(); await rest();
    await p.page.close();
  }
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
