// The page's own hover: node tests/browser/hint.mjs
// What a thing is comes when the pointer rests on it, from its title, and the browser has none to show meanwhile. It goes at a
// press and a key, says a key and a value, and nothing that can be read already; in a dialog and a frame too; not for a finger.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [];
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.on('pageerror', e => errors.push(e.message));
await p.goto(home('#song'));
await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });

const hint = p.locator('.hint.on'), k = id => p.locator(`[data-k="${id}"]`).first();
const says = async (words, where = hint) => { await where.waitFor({ timeout: 4000 }); assert.match(await where.innerText(), words); };
const none = async (ms = 750) => { await p.waitForTimeout(ms); assert.equal(await hint.count(), 0); };
const away = async () => { await p.mouse.move(700, 440); await p.keyboard.press('Shift'); await p.waitForTimeout(450); };

// the first waits, the next one in the row does not, and each is clear of what it is about and of the pointer
await k('loop').hover();
await p.waitForTimeout(150);
assert.equal(await hint.count(), 0, 'it waits for the pointer to rest');
await says(/^Loop\s+L\s+Plays/);
await k('metro').hover();
await p.waitForTimeout(120);
await says(/^Metronome/);
const [it, on] = [await hint.boundingBox(), await k('metro').boundingBox()];
assert.ok(it.y >= on.y + on.height, 'it stands under the sign');

// the title is away while the pointer is there, and comes back; the name is the same all the time
assert.equal(await k('metro').getAttribute('title'), null);
assert.equal(await p.getByRole('button', { name: 'Metronome', exact: true }).count(), 1);
await k('undo').hover();
assert.equal(await k('metro').getAttribute('title'), 'Metronome');

// a press puts it away, and the thing is quiet then, also when the page has made it again
await k('metro').hover();
await says(/^Metronome/);
await k('metro').click();
await none();
await k('metro').click();

// what can be read is not said again; a key that is not written there is
await away();
await p.locator('[data-k="dock.devices"]').hover();
await none();
await k('dock.mixer').hover();
await says(/^Mixer\s+X$/);
await p.keyboard.press('Escape');
await none();

// the keyboard
await k('start').focus();
await p.keyboard.press('Tab');
await says(/^Stop/);
await p.keyboard.press('Tab');
await says(/^Play\s+Space/);
await away();

// things that come later: a drawing with a title, one with no other name, a dialog, a frame, a dark place, the window's edge
await p.evaluate(() => {
  const d = document.createElement('dialog');
  d.id = 'try';
  d.style = 'inset:0;margin:0;width:100vw;height:100vh;max-width:none;max-height:none;padding:0;border:0;background:#111';
  d.innerHTML = `<button id=only title="Only this" style="position:absolute;right:0;bottom:0;width:30px;height:30px"></button>
    <svg style="position:absolute;left:300px;top:300px" width=40 height=40><rect id=drawn width=40 height=40><title>A drawn thing</title></rect></svg>
    <button id=more title="It says a good deal more than its name" style="position:absolute;left:600px;top:300px">Name</button>
    <iframe style="position:absolute;left:700px;top:500px;width:200px;height:100px;border:0" srcdoc="<button title='In a frame'>x</button>"></iframe>`;
  document.body.append(d);
  d.showModal();
});
await p.locator('#only').hover();
await says(/^Only this$/);
assert.equal(await p.locator('#only').getAttribute('aria-label'), 'Only this');
const edge = await hint.boundingBox();
assert.ok(edge.x + edge.width <= 1440 && edge.y + edge.height <= 900, 'it is in the window');
assert.ok(await p.locator('.hint.light').count(), 'on the dark it is light');
assert.ok(await p.evaluate(() => document.querySelector('.hint').matches(':popover-open')), 'and it is over the dialog');
await p.locator('#drawn').hover();
await says(/^A drawn thing$/);
assert.equal(await p.locator('#drawn title').textContent(), '');
await p.locator('#more').hover();
await says(/^It says a good deal more than its name$/);
assert.equal(await p.locator('#drawn title').textContent(), 'A drawn thing');
assert.equal(await p.locator('#only').getAttribute('aria-label'), null);
await p.frameLocator('#try iframe').locator('button').hover();
await says(/^In a frame$/);
const framed = await hint.boundingBox();
assert.ok(framed.x > 650 && framed.y > 500, 'where the thing in the frame is');
await p.mouse.click(720, 512, { button: 'right' });
await none(300);

// a finger has none
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await phone.goto(home('#song'));
await phone.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
await phone.locator('[data-k=loop]').tap();
await phone.waitForTimeout(900);
assert.equal(await phone.locator('.hint.on').count(), 0);
assert.equal(await phone.locator('[data-k=loop]').getAttribute('title'), 'Loop');

assert.deepEqual(errors, []);
await browser.close();
console.log('ok   what a thing is comes when the pointer rests on it, and the browser shows nothing of its own');
