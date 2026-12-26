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

  if (!phone) {
    const handle = p.locator('.lfos .mine .rg-shape [role=slider]').first();
    const depth = p.locator('.lfos > [data-k$=".depth"]').first();
    const amount = async () => Number(await depth.getAttribute('aria-valuenow'));
    const v = await amount();
    await handle.press(v ? 'ArrowDown' : 'ArrowUp');
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
    assert.equal(await amount(), v ? v - 1 : 1);
    assert(await handle.evaluate(e => document.activeElement === e), 'wave retains focus');
  }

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
  const field = p.locator('.finder input[type=search]').first();
  const hint = p.locator('.finder .swap');
  assert.equal(await field.getAttribute('aria-describedby'), await hint.getAttribute('id'));
  await field.fill('marimba');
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
  // The track selected while listening is not the one being replaced.
  const other = await p.evaluate(([t, small]) => {
    const { page, finder } = window.S88Surface;
    const tracks = window.S88.song.tracks;
    const audio = tracks.findIndex(tr => tr.mode === 4);
    const i = audio >= 0 ? audio : tracks.findIndex((tr, i) => i !== t && tr.mode !== 3);
    // (at the desk another track can be chosen beside the library; a phone's screen is all library)
    if (!small) page.g.U.t = i;
    finder.refresh();
    return [i, tracks[i].name];
  }, [T, phone]);
  await press(row());
  await p.waitForFunction(([t, n]) => window.S88.song.tracks[t].patch.name !== n, [T, first]);
  assert.match(await name(), /marimba/i);
  await hint.waitFor(); // (it goes on: the next press replaces too)
  assert.equal(await p.evaluate(i => window.S88.song.tracks[i].name, other[0]), other[1]);

  if (!phone) {
    const start = async (shelf = 'sounds') => {
      await p.evaluate(([t, shelf]) => {
        const { finder, page } = window.S88Surface;
        page.g.U.t = t;
        finder.replace(shelf);
      }, [T, shelf]);
      await hint.waitFor();
    };
    const poly = p.locator('.finder .found [data-item="patches:poly-synth"]');
    const before = await name();
    await field.fill('poly synth');
    await poly.waitFor();
    assert.match(await hint.textContent(), /Shift \+ Enter/);
    await field.press('Enter', { delay: 550 });
    await p.waitForFunction(() => window.S88Surface.finder.chosen?.id === 'patches:poly-synth');
    assert.equal(await name(), before, 'held Return previews');
    await poly.press('Shift+Enter');
    assert.equal(await name(), before, 'the key in the hint previews');
    await field.press('Enter');
    const named = re => p.waitForFunction(([t, s]) => new RegExp(s, 'i').test(window.S88.song.tracks[t].patch.name), [T, re.source]);
    await named(/poly synth/);
    // The library goes on replacing: another sound is tried with one press.
    await field.fill('marimba');
    await p.locator('.finder .found [data-item^="patches:marimba"]').first().click();
    await named(/marimba/);
    assert(await hint.isVisible());

    // Hold just the first request at the real preset boundary. Release it
    // after the next choice or after closing, then wait for its result.
    async function slowChoice() {
      await start();
      await field.fill('marimba');
      const rows = p.locator('.finder .found [data-item^="patches:marimba"]');
      await rows.nth(1).waitFor();
      await p.evaluate(() => {
        const L = window.S88L, ready = L.presetsReady;
        const B = window.S88Surface.page.g.browse, use = B.use;
        B.use = (...args) => {
          B.use = use;
          L.presetsReady = kind => {
            if (kind !== 'patches') return ready(kind);
            L.presetsReady = ready;
            return new Promise(resolve => {
              window.releaseLoad = () => resolve(ready(kind));
            });
          };
          return window.pendingUse = use(...args);
        };
      });
      await rows.first().click();
      await p.waitForFunction(() => !!window.releaseLoad);
      return rows.nth(1);
    }
    const finish = () => p.evaluate(() => {
      window.releaseLoad();
      delete window.releaseLoad;
      return window.pendingUse;
    });
    const later = await slowChoice();
    const wanted = await later.locator('b').textContent();
    await later.evaluate(e => e.click()); // activation without a pointer
    await named(new RegExp('^' + wanted.replace(/[^\w ]/g, '.') + '$'));
    assert.equal(await finish(), false);
    assert.equal((await name()).toLowerCase(), wanted.toLowerCase());
    await slowChoice();
    await p.evaluate(() => window.S88Surface.finder.close());
    assert.equal(await finish(), false);
    assert.equal((await name()).toLowerCase(), wanted.toLowerCase());

    await start('racks');
    const rack = await p.evaluate(() => window.S88Surface.page.g.browse.shelves
      .find(s => s.id === 'racks').families.flatMap(f => f.items)
      .find(e => e.use && e.item?.kind === 'racks').id);
    await p.locator(`.finder .found [data-item="${rack}"]`).click({ delay: 600 });
    await p.waitForFunction(id => window.S88Surface.finder.chosen?.id === id, rack);
    await p.locator('.finder [data-k=use]').first().waitFor();
    assert.equal(await p.evaluate(() => window.S88Surface.room), null);
    assert.equal((await name()).toLowerCase(), wanted.toLowerCase());
    await p.evaluate(() => window.S88Surface.finder.follow('lib'));
    assert(await hint.isHidden());
  }
  assert.deepEqual(errors, []);
  await p.close();
}
await browser.close();
console.log('ok   a press replaces a sound, a hold lets it be heard; LFOs and the signs of an effect, at desk and phone');
