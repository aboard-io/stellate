// Another sound for a track: node tests/browser/replace.mjs
// A press on a name puts the sound on the track. Held, by a mouse or a finger, it is shown and heard, and the track keeps what it
// has. The LFOs stand beside the sound, one moves what is chosen for it, and an effect's signs are always there.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const T = 6; // (the singer of River: it has two effects)
for (const phone of [false, true]) {
  const errors = [], p = await browser.newPage(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const track = f => p.evaluate(([t, f]) => new Function('t', 'return ' + f)(window.S88.song.tracks[t]), [T, f]);
  const press = e => phone ? e.tap() : e.click();
  await p.evaluate(t => window.S88Surface.visit(`t${t}.sound`, 0), T);
  await p.locator('[data-k=lfoto]').first().waitFor();

  // an LFO moves the first thing it is offered, and it is let go again
  const routes = () => track('t.patch.mod.filter(r => r && r.src === 2 && r.amt).length'), had = await routes();
  await press(p.locator('[data-k=lfoto]').first());
  await p.getByRole('menuitem', { name: /^Filter/ }).first().click();
  await p.locator('.pl-pop button').first().click();
  assert.equal(await routes(), had + 1);

  // the order of the effects, by their signs
  const chain = () => track('t.inserts.map(x => x.type).join()'), was = await chain();
  assert.ok(await p.locator(`[data-k="fx${T}.0.earlier"]`).isDisabled());
  await press(p.locator(`[data-k="fx${T}.0.later"]`));
  assert.equal(await chain(), was.split(',').reverse().join());

  // held, then pressed
  const name = () => track('t.patch.name'), first = await name();
  if (phone) {
    await press(p.locator('.draw [data-k="instrument.menu"]'));
    await p.getByText('Replace instrument…').click();
  } else await press(p.locator('.draw [data-k=sound]'));
  await p.locator('.finder input[type=search]').first().fill('marimba');
  const row = () => p.locator('.finder .row:visible').filter({ hasText: 'Marimba, model' }).or(p.locator('.finder .row:visible').filter({ hasText: /^Marimba/ })).first();
  await row().waitFor();
  await p.waitForTimeout(400);
  const r = await row().boundingBox(), at = { x: r.x + 60, y: r.y + r.height / 2 };
  if (phone) {
    const c = await p.context().newCDPSession(p);
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await p.waitForTimeout(700);
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.mouse.move(at.x, at.y);
    await p.mouse.down();
    await p.waitForTimeout(700);
    await p.mouse.up();
  }
  await p.locator('.finder [data-k=use]').first().waitFor();
  assert.equal(await name(), first, 'held: the track keeps its sound');
  await press(row());
  await p.waitForFunction(([t, n]) => window.S88.song.tracks[t].patch.name !== n, [T, first]);
  assert.match(await name(), /marimba/i);
  assert.deepEqual(errors, []);
  await p.close();
}
await browser.close();
console.log('ok   a press replaces a sound, a hold lets it be heard; LFOs and the signs of an effect, at desk and phone');
