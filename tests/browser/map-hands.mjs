// node tests/browser/map-hands.mjs
// What can be turned on the map itself: mute, volume and a send in a channel, a setting of an effect, with a mouse and with a thumb.
// Each is one step to undo. A second finger beside it is a pinch: the map moves, and the control has not.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
/** @type {string[]} */
const errors = [];
/** @param {PlugBrowserPage} p @param {string} id */
const near = (p, id) => p.evaluate(async id => { /** @type {{ run(id: string, o: object): Promise<void> }} */ const m = Reflect.get(window, 'map')(); await m.go(id, { share: .8 }); }, id);
/** @type {<T>(p: PlugBrowserPage, of: () => T) => Promise<T>} */
const song = (p, of) => p.evaluate(of);
/** @param {PlugBrowserPage} p */
const undo = async p => { await p.evaluate(() => Reflect.get(window, 'S88C').exec('edit.undo')); await p.waitForTimeout(120); };
/** @param {object} [more] */
async function open(more) {
  const b = browser;
  const ctx = await Reflect.apply(Reflect.get(b, 'newContext'), b, [more]);
  /** @type {PlugBrowserPage} */
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.goto(home('#map'));
  await p.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
  await p.evaluate(() => { const surf = Reflect.get(window, 'S88Surface'); Reflect.set(window, 'map', () => [...surf.app.stage.frames.values()].find(f => f.view === 'map').body.map); });
  await p.waitForTimeout(2500);
  return p;
}
/** a control that is on the map, once it stays where it is: its middle, and how wide it is
 * @param {PlugBrowserPage} p @param {string} name */
async function control(p, name) {
  const e = p.locator(`.atlas-uses [data-k="${name}"]`);
  await e.waitFor({ timeout: 5000 });
  await p.waitForTimeout(500);
  const q = await e.boundingBox();
  assert.ok(q);
  return { e, ...q, cx: q.x + q.width / 2, cy: q.y + q.height / 2 };
}
/** @param {PlugBrowserPage} p */
const names = p => p.evaluate(() => [...document.querySelectorAll('.atlas-uses [data-k]')].map(e => e instanceof HTMLElement ? e.dataset.k : ''));

try {
  { // ---- with a mouse
    const p = await open({ viewport: { width: 1440, height: 900 } });
    assert.deepEqual((await names(p)).filter(k => !k.startsWith('map.')), [], 'from far off no near controls can be turned by mistake');
    // (a send that is used is a row of the channel)
    await p.evaluate(() => S88App.editBy([S88Ops.set(['tracks', 1, 'sends', 0], 20)], 'a send'));
    await near(p, 't1.strip');
    const all = await names(p);
    assert(all.includes('near.lv1') && all.includes('near.send1.0') && all.includes('near.pn1'), 'a channel near by: ' + all);
    const was = await song(p, () => S88.song.tracks.map(t => !!t.mute));
    await p.locator('.atlas-uses [data-k="tr1.mute"]').click();
    assert.equal((await song(p, () => S88.song.tracks.map(t => !!t.mute))).filter((m, t) => m !== was[t]).length, 1, 'one track is muted');
    assert.equal(await song(p, () => S88Surface.app.state.front), null, 'and nothing was opened');
    await undo(p);
    for (const [name, value] of [['near.lv1', () => S88.song.tracks[1].level], ['near.send1.0', () => S88.song.tracks[1].sends?.[0] || 0]]) {
      const c = await control(p, name), before = await song(p, value), view = await p.evaluate(() => JSON.stringify(window.map().view));
      await p.mouse.move(c.cx, c.cy);
      await p.mouse.down();
      await p.mouse.move(c.cx + c.width * .15, c.cy, { steps: 4 });
      await p.mouse.move(c.cx + c.width * .3, c.cy, { steps: 4 });
      await p.mouse.up();
      const after = await song(p, value);
      assert.notEqual(after, before, name + ' is turned');
      assert.equal(await p.evaluate(() => JSON.stringify(window.map().view)), view, 'and the map stays');
      await undo(p);
      assert.equal(await song(p, value), before, name + ': the whole drag is one step');
    }
    await near(p, 't0.effects');
    await p.evaluate(() => { const q = window.map().scene.of('t0.effects'); window.map().run('eye.zoom', { factor: 1.9, x: q.x + q.w * .12, y: q.y + q.h * .18 }); });
    await p.waitForTimeout(300);
    const fx = (await p.locator('.near-card.fx').first().locator('[role=slider]').all());
    assert.equal(fx.length, 2, 'an effect has its two chief settings');
    const settings = () => JSON.stringify(S88.song.tracks[0].inserts), before = await song(p, settings);
    await fx[0].focus();
    await p.keyboard.press('ArrowUp');
    await p.waitForTimeout(200);
    assert.notEqual(await song(p, settings), before, 'which a key turns');
    assert(await p.evaluate(() => !!document.activeElement.closest('.near-card')), 'and it keeps the focus');
    await undo(p);
    assert.equal(await song(p, settings), before);
    await p.context().close();
  }
  { // ---- with a thumb
    const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, ...l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
    await near(p, 't1.strip');
    const level = () => S88.song.tracks[1].level, before = await song(p, level), c = await control(p, 'near.lv1');
    const small = await p.evaluate(() => [...document.querySelectorAll('.near-card.strip button')].map(e => e.getBoundingClientRect()).filter(q => q.width < 40 || q.height < 40).map(q => [q.x, q.y, q.width, q.height].map(Math.round).join(' ')));
    assert.deepEqual(small, [], 'a thumb has room');
    await touch('touchStart', [c.cx, c.cy]);
    for (let i = 1; i < 9; ++i) { await touch('touchMove', [c.cx - i * 8, c.cy]); await p.waitForTimeout(16); }
    await touch('touchEnd');
    await p.waitForTimeout(200);
    assert.notEqual(await song(p, level), before, 'a thumb turns the volume');
    await undo(p);
    assert.equal(await song(p, level), before, 'in one step');
    // (one finger is on it, and then a second one comes beside it)
    const d = await control(p, 'near.lv1'), wide = await p.evaluate(() => window.map().scene.of('t1.strip').w);
    await touch('touchStart', [d.cx, d.cy]);
    await p.waitForTimeout(40);
    await touch('touchStart', [d.cx, d.cy], [d.cx, d.cy + 160]);
    for (let i = 1; i < 9; ++i) { await touch('touchMove', [d.cx, d.cy + i * 5], [d.cx, d.cy + 160 - i * 5]); await p.waitForTimeout(16); }
    await touch('touchEnd');
    await p.waitForTimeout(500);
    assert.equal(await song(p, level), before, 'with two fingers the volume stays');
    const now = await p.evaluate(() => window.map().scene.of('t1.strip')?.w || 0);
    assert(now < wide * .9, `and the map goes out: ${wide} to ${now}`);
    await p.context().close();
  }
  assert.deepEqual(errors, []);
  console.log('What is near enough on the map can be turned there, with a mouse and with a thumb');
} finally { await browser.close(); }
