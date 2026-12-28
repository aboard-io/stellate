// What moves a sound, dragged onto a control: node tests/browser/mod-drag.mjs
// The LFOs stand in the bar under the song in every view. One is put on a slider, a fader, a picture's handle, the wave cube and
// an effect's setting, by mouse, by finger and by keys; it makes one route, one step to undo, and the control is seen moving.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const SHOTS = process.env.SHOTS; // (a folder: pictures on the way, to be looked at)
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const T = 5; // (River's lead)
for (const phone of [false, true]) {
  const errors = [], p = await browser.newPage(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const touch = phone && await p.context().newCDPSession(p);
  const shot = name => SHOTS && p.screenshot({ path: `${SHOTS}/${phone ? 'phone' : 'desk'}-${name}.png` });
  const finger = (type, x, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const hand = { down: (x, y) => (phone ? finger('touchStart', x, y) : p.mouse.move(x, y).then(() => p.mouse.down())),
    move: (x, y) => (phone ? finger('touchMove', x, y) : p.mouse.move(x, y, { steps: 6 })), up: () => (phone ? finger('touchEnd') : p.mouse.up()) };
  const middle = async l => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const visit = async id => { await p.evaluate(id => window.S88Surface.visit(id, 0), id); await p.waitForTimeout(700); };
  const at = place => p.locator(`.draw :is([data-song="${place}"], [data-k="${place}"])[role=slider]:visible`).first();
  const routes = () => p.evaluate(t => S88.song.tracks[t].patch.mod.filter(r => r && r.amt).map(r => [S88.MOD_SRCS[r.src], S88.destId(r.dst), r.amt]), T);
  const undo = async () => { if (await p.locator('.pl-pop').count()) await p.keyboard.press('Escape'); await p.evaluate(() => document.activeElement?.blur()); await p.evaluate(() => S88Doc.undo()); await p.waitForTimeout(250); };
  const bubble = p.locator('.mvbubble'), amount = bubble.locator('[role=slider]');

  /** takes up the chip of an LFO: from the bar, or on a phone from the sheet that its one chip opens */
  const take = async n => {
    const src = [2, 3, 12, 13][n - 1];
    if (phone) await p.locator('.dockhead [data-k="movers.all"]:visible').tap();
    const chip = p.locator(`${phone ? '.mvsheet' : '.dockhead'} [data-k="mover.${src}"]:visible`).first(), from = await middle(chip);
    await hand.down(...from);
    if (phone) await p.waitForTimeout(350);
    return from;
  };
  /** drags LFO N to a point and lets go there */
  const drag = async (n, to, name) => {
    await take(n);
    await hand.move(to[0] - 40, to[1] - 30);
    await hand.move(...to);
    await p.waitForTimeout(80);
    if (name) await shot(name);
    const said = await p.locator('.mvtag b').textContent();
    await hand.up();
    await p.waitForTimeout(250);
    return said;
  };
  const ready = async place => { const e = at(place); await e.waitFor(); await p.waitForTimeout(400); await e.scrollIntoViewIfNeeded(); await p.waitForTimeout(250); return e; };
  /** the marks of a control over half a second: where its second mark is, each time */
  const seen = sel => p.evaluate(async sel => {
    const got = new Set();
    for (let i = 0; i < 12; i++) { await new Promise(go => setTimeout(go, 60)); const e = [...document.querySelectorAll(sel)].find(e => e.offsetWidth || e.getClientRects().length); got.add(e ? e.getAttribute('style') || e.getAttribute('d') : null); }
    return [...got];
  }, sel);

  // ---- the bar holds them in every view, and they are the same ones
  await visit(`t${T}.sound`);
  if (!phone) {
    const x = await p.evaluate(() => { const c = window.chip = document.querySelector('.dockhead [data-k="mover.2"]'); return c.getBoundingClientRect().x; });
    for (const tab of ['dk.mix', 'dk.notes', 'dk.sound']) {
      const t = p.locator(`.dktabs [data-k="${tab}"]`);
      if (!await t.count()) continue;
      await t.click();
      await p.waitForTimeout(300);
      assert.deepEqual(await p.evaluate(() => [window.chip.isConnected, window.chip.getBoundingClientRect().x]), [true, x], tab);
    }
    await visit(`t${T}.sound`);
  }

  // ---- a slider
  const none = await routes(), touching = `tracks.${T}.patch.ops.0.velTo`;
  let e = await ready(`tracks.${T}.patch.ops.0.fine`);
  const place = await e.evaluate(e => e.dataset.song || e.dataset.k), named = await e.getAttribute('aria-label');
  assert.equal(await drag(2, await middle(e), 'slider'), named);
  let now = await routes();
  assert.equal(now.length, none.length + 1, 'one route more');
  assert.equal(now.at(-1)[0], 'LFO 2');
  await bubble.waitFor();
  await shot('bubble');
  // (its amount, at once: the same step)
  await amount.focus();
  for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(200);
  assert.ok((await routes()).at(-1)[2] > now.at(-1)[2], 'more');
  await p.keyboard.press('Escape');
  assert.ok((await seen(`.draw [data-k="${place}"] .mv-now, .draw [data-song="${place}"] .mv-now`)).length > 3, 'it is seen moving');
  // (put there again, it opens what it has)
  await p.waitForTimeout(200);
  assert.match(await drag(2, await middle(at(place)), 'again'), /already/);
  await bubble.waitFor();
  assert.equal((await routes()).length, none.length + 1);
  await undo();
  assert.deepEqual(await routes(), none, 'all of it is one step');

  // ---- outside: nothing; and Escape is the hand's too
  await drag(1, phone ? [370, 20] : [700, 90]);
  assert.deepEqual(await routes(), none);
  assert.equal(await bubble.count(), 0);

  // ---- the handle of a picture, and which of its two ways
  e = p.locator('.draw .rg-strip i[data-song-y]:visible').first();
  await e.scrollIntoViewIfNeeded(); await p.waitForTimeout(250);
  const [hx, hy] = await middle(e), two = await e.evaluate(e => [e.dataset.k, e.dataset.songY]);
  await take(3); await hand.move(hx - 40, hy - 10); await hand.move(hx, hy); await hand.move(hx + 20, hy + 2); await p.waitForTimeout(80);
  await shot('handle');
  assert.equal(await p.locator('.mvways span.on').getAttribute('data-way'), 'x');
  await hand.move(hx + 2, hy + 20); await p.waitForTimeout(80);
  assert.equal(await p.locator('.mvways span.on').getAttribute('data-way'), 'y');
  await hand.up(); await bubble.waitFor();
  now = await routes();
  assert.equal(now.length, none.length + 1, two.join());
  await p.keyboard.press('Escape');
  assert.ok((await seen('.draw .rg-strip .now')).length > 3, 'the line moves');
  await undo();
  assert.deepEqual(await routes(), none);

  // ---- the wave cube: a way of it
  e = p.locator('.draw [role=slider][data-k$=".cube"]:visible').first();
  await e.scrollIntoViewIfNeeded(); await p.waitForTimeout(250);
  const box = await e.boundingBox();
  assert.equal(await drag(4, [box.x + box.width / 4, box.y + box.height / 2], 'cube'), 'Y');
  now = await routes();
  assert.match(now.at(-1)[1], /Y$/);
  await p.keyboard.press('Escape');
  const pictures = await p.evaluate(async () => { const got = new Set(); for (let i = 0; i < 8; i++) { await new Promise(go => setTimeout(go, 90)); got.add(document.querySelector('.draw canvas[data-k$=".cube"]').toDataURL()); } return got.size; });
  assert.ok(pictures > 3, 'its point moves');
  await shot('cube-moving');
  await undo();

  // ---- the fader of the mixer: of its own track it moves, of another it says so and offers that track's own
  await visit('mix');
  const mine = await ready(`tracks.${T}.level`);
  assert.ok(await drag(1, await middle(mine), 'fader'));
  assert.deepEqual((await routes()).at(-1).slice(0, 2), ['LFO 1', 'LEVEL']);
  await p.keyboard.press('Escape');
  assert.ok((await seen(`.draw [data-song="tracks.${T}.level"] .mv-now`)).length > 3);
  await shot('fader-moving');
  await undo();
  const theirs = await ready('tracks.1.level');
  await drag(1, await middle(theirs), 'theirs');
  const other = () => p.evaluate(() => S88.song.tracks[1].patch.mod.filter(r => r && r.amt).length), had = await other();
  assert.deepEqual(await routes(), none);
  assert.equal(await other(), had, 'nothing until it is said');
  await shot('offer');
  await p.locator('.pl-pop button').first().click();
  await bubble.waitFor();
  assert.equal(await other(), had + 1);
  await undo();
  assert.equal(await other(), had);

  // ---- over a tab it opens, and it is still held; there, the setting of an effect
  await p.evaluate(t => { S88C.exec('insert.add', { t, type: 'MODLAB' }); S88Surface.repaint?.(); }, T);
  await p.waitForTimeout(300);
  const from = await take(2), tab = await middle(p.locator('[data-k="dock.fx"]'));
  await hand.move(from[0] - 12, from[1]); await hand.move(...tab);
  await p.waitForTimeout(350); await shot('tab');
  await p.waitForTimeout(900);
  assert.ok(await p.locator('.mvtag').count(), 'still carried');
  assert.equal(await p.locator('.dktabs [role=tab][aria-selected=true]').textContent(), 'FX');
  await hand.up();
  const of = `tracks.${T}.inserts.0.p.`;
  e = p.locator(`.draw :is([data-song^="${of}"], [data-k^="${of}"])[role=slider]:visible`).first();
  await e.waitFor(); await e.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await drag(2, await middle(e), 'effect');
  assert.match((await routes()).at(-1)[1], /^INSERT 1 P/);
  await p.waitForTimeout(200); await shot('effect-put');
  await undo();
  assert.deepEqual(await routes(), none);

  // ---- by keys: Enter takes it up, Tab goes to what can take it, Enter puts it there, Escape lets go
  if (!phone) {
    await p.locator('[data-k="dock.devices"]').click();
    const chip = p.locator('.dockhead [data-k="mover.12"]');
    await chip.focus();
    await p.keyboard.press('Enter');
    assert.match(await p.locator('.mvtag[role=status] b').textContent(), /picked up/);
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.mvtag').count(), 0);
    assert.ok(await chip.evaluate(e => e === document.activeElement), 'back where it was');
    await p.keyboard.press('Enter');
    for (let i = 0; i < 60; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(t => document.activeElement?.dataset.k === `tracks.${t}.patch.ops.0.fine` || document.activeElement?.dataset.song === `tracks.${t}.patch.ops.0.fine`, T)) break; }
    await shot('keys');
    assert.equal(await p.locator('.mvtag b').textContent(), named);
    await p.keyboard.press('Enter');
    await bubble.waitFor();
    assert.equal((await routes()).at(-1)[0], 'LFO 3');
    await undo();
    assert.deepEqual(await routes(), none);
    // (a press: its settings)
    await chip.click();
    await p.waitForTimeout(400);
    assert.ok(await p.locator('.mvchip:is(.chosen, [aria-selected=true])', { hasText: '3' }).count(), 'LFO 3 is open');
  }
  assert.deepEqual(errors, []);
  await p.close();
}
await browser.close();
console.log('ok   an LFO is dragged onto a slider, a fader, a handle, the wave cube and an effect, by mouse, finger and keys');
