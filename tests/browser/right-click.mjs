// The right button and a long press: node tests/browser/right-click.mjs
// Both are the program's own on every screen. On a control they offer what can move it, and one of those is put to work. Over the
// comment icon the browser keeps its menu.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const T = 5; // (River's lead)
const text = { movers: 'LFOs', mover: 'LFO 2', line: 'A line drawn over the song' };
for (const phone of [false, true]) {
  const errors = [], p = await browser.newPage(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const touch = phone && await p.context().newCDPSession(p);
  /** the right button, or a finger that rests */
  const ask = async (x, y) => {
    if (!phone) return p.mouse.click(x, y, { button: 'right' });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await p.waitForTimeout(650);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(150); // (what the finger pressed as it went up is not pressed)
  };
  const menu = p.locator('.pl-pop');
  const middle = async l => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

  // ---- a control: an LFO moves it, and a line is drawn for it
  await p.evaluate(t => window.S88Surface.visit(`t${t}.sound`, 0), T);
  const cut = p.locator(`.draw [role=slider][data-k="tracks.${T}.patch.cut"]:visible, .draw [role=slider][data-song="tracks.${T}.patch.cut"]:visible`).first();
  await cut.waitFor();
  // (the devices are drawn again while their parts come in)
  for (let i = 0; i < 8; ++i) { await p.waitForTimeout(500); if (await cut.scrollIntoViewIfNeeded({ timeout: 3000 }).then(() => true, () => false)) break; }
  await p.waitForTimeout(400);
  const song = () => p.evaluate(t => ({ cut: S88.song.tracks[t].patch.cut, routes: S88.song.tracks[t].patch.mod.filter(r => r && r.src === 3 && r.amt).length, lanes: (S88.song.automation || []).length }), T);
  // ---- a finger that has rested on what it can drag, and goes on: it drags, and no menu comes
  if (phone) {
    const [x, y] = await middle(cut), before = (await song()).cut, lanes = (await song()).lanes, go = (type, ...at) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: at });
    await go('touchStart', { x, y });
    await p.waitForTimeout(900);
    assert.equal(await menu.count(), 0, 'it waits for what the finger does next');
    for (let i = 1; i <= 8; ++i) { await go('touchMove', { x: x - i * 8, y }); await p.waitForTimeout(16); }
    await go('touchEnd');
    await p.waitForTimeout(200);
    assert.equal(await menu.count(), 0);
    assert.notEqual((await song()).cut, before, 'it was dragged');
    assert.equal((await song()).lanes, lanes);
  }
  const was = await song(), at = await middle(cut);
  await ask(...at);
  await menu.waitFor();
  if (!phone) assert.ok(Math.abs((await menu.boundingBox()).x - at[0]) < 260, 'at the pointer');
  assert.equal((await song()).cut, was.cut, 'asking changes nothing');
  await menu.getByText(text.movers, { exact: true }).click();
  await menu.getByText(text.mover, { exact: true }).click();
  assert.equal((await song()).routes, was.routes + 1);
  await ask(...await middle(cut));
  await menu.getByText(text.line, { exact: true }).click();
  assert.equal((await song()).lanes, was.lanes + 1);

  // ---- everywhere: no press goes to the browser
  await p.evaluate(() => { window.free = []; addEventListener('contextmenu', e => { if (!e.defaultPrevented) window.free.push(e.target.className || e.target.tagName); }); });
  const free = () => p.evaluate(() => { const f = window.free; window.free = []; return f; });
  for (const place of ['song', 'mix', `t${T}.sound`, `t${T}.notes`, 'room:harmony/in']) {
    await p.evaluate(id => window.S88Surface.visit(id, 0), place);
    await p.waitForTimeout(700);
    for (const [x, y] of [[.2, .3], [.5, .5], [.8, .7], [.35, .9], [.6, .2]]) {
      if (phone) await p.evaluate(([x, y]) => document.elementFromPoint(x, y).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y })), [x * 390, y * 844]);
      else await p.mouse.click(x * 1440, y * 900, { button: 'right' });
      await p.keyboard.press('Escape');
    }
    assert.deepEqual(await free(), [], place);
  }
  // ---- and one place where it does
  await p.evaluate(() => window.S88Surface.visit('song', 0));
  await p.waitForTimeout(500);
  await p.evaluate(() => { window.kept = null; document.addEventListener('contextmenu', () => { window.kept = 'heard'; }); });
  const kept = await p.evaluate(() => [...document.querySelectorAll('.fb button')].filter(b => b.offsetWidth).map(b => b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }))));
  assert.ok(kept.length && kept.every(Boolean), 'the browser may show its own over the comment icon');
  assert.equal(await p.evaluate(() => window.kept), null, 'and nobody else hears of it');
  assert.deepEqual(errors, []);
  await p.close();
}
await browser.close();
console.log('ok   the right button and a long press are ours, but over the comment icon; what moves a control is chosen from its menu');
