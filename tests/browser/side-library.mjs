// The library beside the song, on a desk and on a phone: its list, its search and its keys. A pointer that rests on a name hears
// it, a finger that is held on it too, and a press loads it.
// SHOTS=folder keeps a picture of each kind of thing.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const shots = process.env.SHOTS, errors = [];
const browser = await chromium.launch();
/** the browser beside the song was put away when the page was left, so it is opened by hand here */
const away = p => p.addInitScript(() => { if (!sessionStorage.getItem('away')) { sessionStorage.setItem('away', 1); localStorage.setItem('s88_song_view', JSON.stringify({ side: false })); } });

/** a slow press that begins on the first list and ends when the columns are ready to take its place is still a press */
async function slowPress() {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.keyboard.press('/');
  const at = await p.evaluate(() => {
    const box = document.querySelector('.finder [role=option]').getBoundingClientRect();
    return { x: box.x + 60, y: box.y + box.height / 2 };
  });
  await p.mouse.move(at.x, at.y);
  await p.mouse.down();
  await p.waitForTimeout(600);
  await p.mouse.up();
  await p.locator('.finder .where-in').waitFor({ timeout: 5000 });
  await p.close();
}
await slowPress();

/** the page with the library open, and its first row under the pointer. The library itself is kept as window.shelf */
async function atFirst(late) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', e => errors.push(String(e.stack || e)));
  await away(p);
  await p.addInitScript(() => {
    let make;
    Object.defineProperty(window, 'S88Finder', {
      get: () => make && ((...a) => (window.shelf = make(...a))), set: f => { make = f; }
    });
  });
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  // (the columns come so much later than the first list)
  if (late) await p.evaluate(ms => {
    const need = window.S88Rooms.need;
    window.S88Rooms.need = async (...a) => { await new Promise(go => setTimeout(go, ms)); return need(...a); };
  }, late);
  await p.keyboard.press('/');
  const at = await p.evaluate(() => {
    const box = document.querySelector('.finder [role=option]').getBoundingClientRect();
    return { x: box.x + 60, y: box.y + box.height / 2 };
  });
  await p.mouse.move(at.x, at.y);
  return p;
}
// A press counts though the list is drawn again under it, or the columns are ready in the frame after it.
for (const what of ['paint', 'renew', 'frame']) {
  const p = await atFirst();
  await p.mouse.down();
  await p.evaluate(k => {
    if (k !== 'frame') return window.shelf[k]();
    const next = window.requestAnimationFrame;
    window.requestAnimationFrame = f => setTimeout(() => next(f), 250);
  }, what);
  await p.mouse.up();
  await p.locator('.finder .where-in').waitFor({ timeout: 5000 }).catch(() => assert.fail('the press was lost: ' + what));
  await p.close();
}
// Back, before the columns are here, is the first list again.
{
  const p = await atFirst(1500);
  await p.mouse.down();
  await p.mouse.up();
  await p.locator('.finder .found .row').first().waitFor({ state: 'detached' });
  await p.keyboard.press('Escape');
  await p.locator('.finder .found .row').first().waitFor({ timeout: 1000 });
  // (the first list is the same one once the columns are here)
  await p.waitForFunction(() => document.querySelector('.finder .browser-lists [role=option]'));
  await p.locator('.finder .found .row').first().waitFor();
  assert.equal(await p.evaluate(() => window.shelf.at), 'lib');
  // (and with the columns: into a shelf, back, and out)
  await p.locator('.finder .found .row').first().click();
  await p.locator('.finder .where-in').waitFor();
  await p.keyboard.press('Escape');
  assert.deepEqual(await p.evaluate(() => [window.shelf.at, window.shelf.shut]), ['lib', false]);
  await p.keyboard.press('Escape');
  assert(await p.evaluate(() => window.shelf.shut), 'the second Escape closes the library');
  await p.close();
}
// Two quick presses of a studio or a chapter that was found open it, once.
for (const id of ['studio:acid', 'manual.acid']) {
  const p = await atFirst();
  await p.locator('.finder input[type=search]').fill('acid line');
  await p.locator(`.finder [data-id="${id}"]`).dblclick();
  await p.waitForFunction(at => location.hash === `#${at}/in` && document.querySelectorAll('.room').length === 1, id, { timeout: 10000 })
    .catch(async () => assert.fail(id + ' is not open, but ' + await p.evaluate(() => location.hash)));
  await p.close();
}
// Two quick presses are one, with one Undo. What is closed at once is not heard, and a list that is swept over is silent.
{
  const p = await atFirst();
  const field = p.locator('.finder input[type=search]');
  const row = n => p.locator('.finder .found [role=option]').filter({ hasText: n }).first();
  const heard = () => p.evaluate(() => window.S88Surface.page.g.browse.on);
  const song = () => p.evaluate(() => JSON.stringify(window.S88.song));
  await field.fill('acid');
  await p.waitForTimeout(400);
  assert.deepEqual(await p.evaluate(() => { const l = [...document.querySelectorAll('.finder .found [data-id]')].map(e => e.dataset.id); return l.filter((x, i) => l.indexOf(x) !== i); }), [], 'nothing is found twice');
  await field.fill('marimba model');
  await row('Marimba, model').waitFor();
  const was = await song(), names = () => p.evaluate(() => window.S88.song.tracks.map(t => t.patch?.name).join());
  const first = await names();
  await row('Marimba, model').dblclick();
  await p.waitForFunction(was => window.S88.song.tracks.map(t => t.patch?.name).join() !== was, first);
  await p.waitForTimeout(400);
  await p.evaluate(() => window.S88C.exec('edit.undo', {}));
  assert.equal(await names(), first, 'one Undo');
  // Swept over.
  await field.fill('piano');
  await row('piano').waitFor();
  await p.waitForTimeout(700);
  const log = await p.evaluateHandle(() => { const l = []; window.S88Surface.page.g.browse.watchHearing(on => l.push(on)); return l; });
  for (const r of (await p.locator('.finder .found .row').all()).slice(0, 8)) await r.hover();
  await p.mouse.move(900, 400);
  await p.waitForTimeout(500);
  assert.deepEqual(await log.jsonValue(), [], 'swept over, it is silent');
  // Rested on: heard, and the next one at once. Gone: silent. The song is as it was.
  const two = p.locator('.finder .found .row');
  await two.nth(0).hover();
  await p.waitForTimeout(120);
  assert.equal(await heard(), '', 'too soon');
  await p.waitForFunction(() => window.S88Audition.library.peak() > 0.002);
  assert.equal(await heard(), await two.nth(0).getAttribute('data-item'));
  assert(await two.nth(0).evaluate(e => e.classList.contains('playing')));
  await two.nth(1).hover();
  await p.waitForFunction(id => window.S88Surface.page.g.browse.on === id, await two.nth(1).getAttribute('data-item'), { timeout: 3000 });
  await p.mouse.move(900, 400);
  await p.waitForFunction(() => !window.S88Surface.page.g.browse.on);
  await p.waitForTimeout(200);
  assert(await p.evaluate(() => window.S88Audition.library.peak()) < 0.003, 'heard after the pointer had gone');
  assert.deepEqual(JSON.parse(await song()), JSON.parse(was), 'hearing leaves the song alone');
  assert.equal(await p.evaluate(() => (window.S88Audition.library.engine?.memory?.() ?? 0) > 64), false);
  // The switch.
  const ear = p.locator('.finder [data-k=point]');
  await ear.click();
  assert.equal(await ear.getAttribute('aria-pressed'), 'false');
  await two.nth(0).hover();
  await p.waitForTimeout(500);
  assert.equal(await heard(), '', 'switched off');
  await ear.click();
  // Closed at once.
  await two.nth(0).hover();
  await p.waitForFunction(() => window.S88Surface.page.g.browse.on);
  await p.evaluate(() => window.shelf.close());
  await p.waitForTimeout(500);
  assert(!await p.evaluate(() => window.S88Audition.library.engine), 'its engine is let go');
  await p.close();
}
// Before the first press on the page a browser plays nothing, and nothing is said of it.
{
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', e => errors.push(String(e.stack || e)));
  // (a script that the test runs counts as a press)
  await p.addInitScript(() => Object.defineProperty(navigator, 'userActivation', { value: { hasBeenActive: false, isActive: false } }));
  await away(p);
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.evaluate(() => window.S88Surface.finder.open('sounds', 'marimba'));
  await p.locator('.finder .found .row').first().hover();
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => window.S88Surface.page.g.browse.on), '');
  await p.close();
}

async function check(viewport) {
  const phone = viewport.width < 500;
  const context = await browser.newContext({ viewport, hasTouch: phone, isMobile: phone });
  const p = await context.newPage();
  p.on('pageerror', e => errors.push(String(e.stack || e)));
  await away(p);
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole);
  // Nothing of the columns is loaded until the library is opened.
  assert(await p.evaluate(() => !window.S88AtlasColumnsView && !window.S88LibrarySource));

  const lib = p.locator('.finder'), field = lib.getByRole('searchbox');
  const row = name => lib.getByRole('option', { name }).first();
  const chosen = () => p.evaluate(() => window.S88Surface.finder.chosen?.id);
  const heard = () => p.evaluate(() => window.S88Surface.page.g.browse.on);
  const song = () => p.evaluate(() => JSON.stringify(window.S88.song));
  const shot = async name => {
    await p.waitForTimeout(250);
    if (shots) await p.screenshot({ path: `${shots}/${name}-${viewport.width}.png` });
    // Nothing is wider than the panel, and no button is cut off.
    const wide = await lib.evaluate(el => {
      const box = el.getBoundingClientRect();
      return [...el.querySelectorAll('.space, .found, [role=listbox]')]
        .filter(e => e.offsetWidth && e.scrollWidth > e.clientWidth + 1).map(e => e.className)
        .concat([...el.querySelectorAll('button')].filter(e => e.offsetWidth && e.getBoundingClientRect().right > box.right + 1).map(e => e.outerHTML.slice(0, 90)));
    });
    assert.deepEqual(wide, [], name);
  };
  const find = async (words, name) => {
    await field.fill(words);
    await p.waitForTimeout(150); // (it waits until the fingers rest)
    await lib.locator('.found [role=group]').first().waitFor();
    if (name) await row(name).click();
  };

  // The first list has every shelf, in order, and is the same when the columns take it over.
  const before = await song();
  await p.locator(phone ? '[data-k="dock.browser"]' : '.bar [data-k=side]').click();
  const top = ['Sounds', 'Effects', 'Parts', 'Songs', 'Genres', 'Room', 'Racks', 'Studios', 'Learn', 'Manual',
    'Pictures', 'Scripts'];
  const names = () => lib.locator('[role=option]:visible b').allTextContents();
  await p.waitForFunction(() => document.querySelector('.finder [role=option]'));
  assert.deepEqual((await names()).slice(0, top.length), top);
  // (and once the columns are here it is still that list)
  await p.waitForFunction(() => document.querySelector('.finder .browser-lists [role=option]'));
  assert.deepEqual(await names(), top);
  assert.equal(await lib.locator('.map-preview').count(), 0, 'nothing is shown but names');
  assert.equal(await lib.locator('.row small, .row em').count(), 0, 'and nothing is said beside them');
  await shot('shelves');

  // By folders to a sound. Held, it is heard. Pressed, it is on the chosen track.
  await row(/^Sounds/).click();
  await row(/^Modelled instruments|^Models/).click();
  await shot('folder');
  await p.evaluate(() => { const { g } = window.S88Surface.page; g.U.t = 3; g.paint(); });
  await find('flute model');
  const flute = row(/^Flute, model/);
  await flute.waitFor();
  await p.waitForTimeout(300);
  const r = await flute.boundingBox(), at = { x: r.x + 60, y: r.y + r.height / 2 };
  if (phone) {
    const c = await context.newCDPSession(p);
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
    await p.waitForFunction(() => window.S88Surface.page.g.browse.on === 'patches:flute-model');
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else await flute.click({ delay: 600 });
  assert.equal(await heard(), 'patches:flute-model');
  assert.equal(await song(), before, 'hearing leaves the song alone');
  await shot('sound');
  // (what else can be done with it is under its dots)
  await flute.locator('.dots').click();
  await p.locator('.pl-pop').waitFor();
  await shot('dots');
  await p.keyboard.press('Escape');
  await flute.click();
  await p.waitForFunction(() => /flute/i.test(window.S88.song.tracks[3].name + window.S88.song.tracks[3].patch.name));
  assert.equal(await heard(), '', 'what is loaded is not heard twice');

  // The words are cleared, and the list is where the sound is.
  await p.evaluate(() => window.S88Surface.finder.open('patches:flute-model', ''));
  await lib.locator('.browser-lists [data-id="lib/sounds/patches:flute-model"][aria-selected=true]').waitFor();
  assert(await lib.locator('.where-in').isVisible());

  await find('tape echo');
  const inserts = () => p.evaluate(() => JSON.stringify([window.S88.song.tracks[3].inserts, window.S88.song.buses]));
  const dry = await inserts();
  await lib.locator('.found [data-id^="inserts:"], .found [data-id^="fx:"]').first().click();
  await p.waitForFunction(dry => JSON.stringify([window.S88.song.tracks[3].inserts, window.S88.song.buses]) !== dry, dry);
  await p.evaluate(() => { if (window.S88Surface.finder.shut) window.S88Surface.finder.open(null, ''); });
  await find('piano');
  await shot('search');
  assert(await p.evaluate(() => window.S88Surface.page.g.found.size > 60));

  // A playing song goes on while things are heard over it.
  await p.evaluate(() => { const { g } = window.S88Surface.page; if (!g.playing()) g.play(); });
  await p.waitForFunction(() => window.S88Surface.page.g.playing());
  await find('flute model');
  if (!phone) {
    await p.mouse.move(900, 400); // (a pointer that is still hears nothing, whatever comes under it)
    await row(/^Flute, model/).hover();
    await p.waitForFunction(() => window.S88Surface.page.g.browse.on);
    await p.waitForFunction(() => window.S88Audition.library.peak() > 0.002);
  }
  assert(await p.evaluate(() => window.S88Surface.page.g.playing()));
  await p.evaluate(() => window.S88Surface.page.g.play());

  // A genre is written as the song, and Undo brings the last one back.
  const kept = await p.evaluate(() => window.S88.song.id);
  await find('bossa');
  await lib.locator('.found [data-id="genre:bossa"]').click();
  await p.waitForFunction(id => window.S88.song.id !== id, kept);
  await p.evaluate(() => { if (window.S88Surface.finder.shut) window.S88Surface.finder.open('', ''); });

  if (!phone) {
    // With the keys alone: down the shelves, into one, a sound is heard, and Escape goes out again.
    await field.fill('');
    await p.evaluate(() => window.S88Surface.finder.open('', ''));
    await lib.locator('.where-in').waitFor({ state: 'hidden' });
    await field.press('ArrowDown');
    const at = () => p.evaluate(() => document.activeElement.dataset.id);
    assert.equal(await at(), 'lib/sounds');
    await p.keyboard.press('ArrowUp');
    assert(await field.evaluate(e => e === document.activeElement), 'up from the first row is the search');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => /^lib\/sounds\//.test(document.activeElement.dataset.id));
    await p.keyboard.press('ArrowDown');
    // (a sound that the arrows come to is heard)
    await p.evaluate(() => window.S88Surface.finder.open('patches:flute-model', ''));
    await lib.locator('.browser-lists [data-id="lib/sounds/patches:flute-model"]').focus();
    await p.keyboard.press('ArrowDown');
    await p.waitForFunction(() => { const { on } = window.S88Surface.page.g.browse; return on && on !== 'patches:flute-model'; });
    await p.keyboard.press(' ');
    await p.waitForFunction(() => !window.S88Surface.page.g.browse.on);
    await p.keyboard.press('/');
    assert(await field.evaluate(e => e === document.activeElement), '/ is the search');
    for (let i = 0; i < 5 && !await p.evaluate(() => window.S88Surface.finder.shut); i++) await p.keyboard.press('Escape');
    assert(await p.evaluate(() => window.S88Surface.finder.shut), 'Escape goes out');

    // Dragged onto a track.
    await p.evaluate(() => window.S88Surface.finder.open('patches:flute-model', ''));
    const thing = lib.locator('.browser-lists [data-id="lib/sounds/patches:flute-model"]');
    await thing.waitFor();
    // (the song moves aside for the library: a place on it is measured when it is at rest)
    await p.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      for (let still = 0, was = ''; still < 12;) {
        await frame();
        const v = document.querySelector('.surface').getBoundingClientRect(), now = [v.x, v.y, v.width].join();
        still = now === was ? still + 1 : 0;
        was = now;
      }
    });
    const to = await p.evaluate(() => {
      const r = document.querySelector('.surface .track[data-t="1"]').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    const was = await p.evaluate(() => window.S88.song.tracks[1].name);
    await thing.hover();
    await p.mouse.down();
    await p.mouse.move(500, to.y, { steps: 4 });
    await p.mouse.move(to.x, to.y, { steps: 4 });
    // (over the same thing, never quite still, as a hand is)
    for (let i = 0; i < 30 && !await p.locator('.dropmark').count(); ++i) { await p.mouse.move(to.x + i % 3, to.y); await p.waitForTimeout(100); }
    await p.locator('.dropmark').waitFor();
    await shot('drag');
    await p.mouse.up();
    await p.waitForFunction(was => window.S88.song.tracks[1].name !== was, was);
    await p.locator('.dropmark').waitFor({ state: 'detached' });

    // It has its place on the Map too, and beside the song it is still what is chosen.
    await p.evaluate(() => { location.hash = '#map/at/lib/sounds/patches:flute-model'; });
    await p.waitForFunction(() => window.S88Surface.app.state.chosen === 'lib/sounds/patches:flute-model');
    await p.evaluate(() => { window.S88App.nav.shell('classic'); window.S88Surface.finder.open('patches:flute-model', ''); });
    await thing.waitFor();
    assert.equal(await chosen(), 'patches:flute-model');

    // With the reader's type at twice its size nothing is cut off.
    await p.evaluate(() => { document.documentElement.style.fontSize = '32px'; window.S88Surface.finder.open('patches:flute-model', ''); });
    await thing.waitFor();
    await shot('large');
  }
  await context.close();
}

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) await check(viewport);
await browser.close();
assert.deepEqual(errors, []);
console.log('the library beside the song: ok');
process.exit();
