// A hint with a long value: node tests/browser/hint-long.mjs
// The name of a control is never squeezed to a letter on each line by what it stands at, and the box stays in the window and
// clear of the control, at every edge and on a phone's width.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
/** @type {string[]} */
const errors = [];
for (const width of [1440, 375]) {
  const p = await browser.newPage({ viewport: { width, height: 800 } });
  p.on('pageerror', (/** @type {Error} */ e) => errors.push(e.message));
  await p.goto(home('#song'));
  await p.waitForFunction(() => Boolean(Reflect.get(window, 'S88Surface')?.whole), null, { timeout: 60000 });
  await p.evaluate(() => {
    const plate = document.createElement('div');
    plate.id = 'plate';
    plate.style.cssText = 'position:fixed;inset:0;z-index:900;background:#fff';
    const W = innerWidth - 44, H = innerHeight - 44;
    /** @type {[string, number, number][]} */
    const places = [['tl', 0, 0], ['tr', W, 0], ['bl', 0, H], ['br', W, H], ['mid', W / 2, H / 2], ['left', 0, H / 2], ['right', W, H / 2]];
    for (const [id, x, y] of places) {
      const b = document.createElement('button');
      b.id = id;
      b.setAttribute('role', 'slider');
      b.setAttribute('aria-label', 'Throat length and voice quality');
      b.setAttribute('aria-valuetext', 'Vocal tract length 14.6 cm · Breath 50, and so on');
      b.title = 'Drag or use the arrow keys.';
      b.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:44px;height:44px`;
      plate.append(b);
    }
    const open = document.querySelector('dialog[open]');
    if (open instanceof HTMLDialogElement) open.close();
    document.body.append(plate);
  });
  for (const id of ['mid', 'left', 'right', 'tl', 'tr', 'bl', 'br']) {
    await p.mouse.move(width / 2, 200);
    await p.keyboard.press('Shift');
    await p.locator('#' + id).hover();
    await p.locator('.hint.on').waitFor({ timeout: 4000 });
    const q = await p.evaluate((/** @type {string} */ id) => {
      const box = document.querySelector('.hint.on'), key = document.getElementById(id);
      if (!box || !key) throw Error('no hint');
      const b = box.getBoundingClientRect(), on = key.getBoundingClientRect();
      const words = [...box.querySelectorAll('b, span, p, output')].map(e => {
        const r = document.createRange(), t = e.firstChild;
        if (!(t instanceof Text)) throw Error('no words');
        const tops = new Set();
        for (let i = 0; i < t.length; i++) { r.setStart(t, i); r.setEnd(t, i + 1); const c = r.getBoundingClientRect(); if (c.width) tops.add(Math.round(c.top)); }
        const q = e.getBoundingClientRect();
        return { text: t.data, perLine: t.length / tops.size, out: q.left < b.left || q.right > b.right + 1 };
      });
      return { words, high: b.height, inside: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight,
        clear: b.right <= on.left || b.left >= on.right || b.bottom <= on.top || b.top >= on.bottom };
    }, id);
    const at = `${width} ${id}: ${JSON.stringify(q)}`;
    for (const w of q.words) assert.ok(w.perLine >= 10 && !w.out, at);
    assert.ok(q.high < 160 && q.inside && q.clear, at);
  }
  await p.close();
}
assert.deepEqual(errors, []);
await browser.close();
console.log('ok: long hints keep their words whole, in the window and clear of the control');
process.exit(0);
