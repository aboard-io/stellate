// Run after joining the room, drawing and engine. Use real fingers and keys
// through the frame, including the parent's own undo shortcut.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const part = (p, id) => p.locator(`[data-k="${id}"]`);
const where = (p, id) => p.place(id => {
  const r = document.querySelector('.gn canvas').getBoundingClientRect();
  const spot = window.S88Goodnight.page().art.where(id);
  if (!spot) throw Error('No place for ' + id);
  return [r.left + spot.x, r.top + spot.y];
}, id);
const history = p => p.evaluate(() => window.S88Doc.history.length);
const runs = (p, id) => p.evaluate(id => window.S88C.ran.filter(c => c.id === id).length, id);
const wait = (p, id, on) => p.waitForFunction(([id, on]) =>
  document.querySelector(`[data-k="${id}"]`)?.getAttribute('aria-pressed') === String(on), [id, on]);

async function fits(p, fraction = 0.7) {
  assert.deepEqual(await p.evaluate(fraction => {
    const stage = document.querySelector('.gn canvas').getBoundingClientRect();
    const root = document.documentElement;
    const bad = [...document.querySelectorAll('.gn .pl-b, .gn .pl-sl, .gn .pl-pop button')].filter(b => {
      const r = b.getBoundingClientRect();
      return r.width && (r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth
        || r.bottom > innerHeight || (b.closest('.rbar') && r.bottom > stage.top));
    });
    return [root.scrollWidth <= innerWidth, root.scrollHeight <= innerHeight,
      stage.height > innerHeight * fraction, bad.map(b => b.textContent)];
  }, fraction), [true, true, true, []]);
}

async function drag(p, id, cmd) {
  const [x, y] = await where(p, id);
  const before = await history(p), count = await runs(p, cmd);
  const original = await p.evaluate(() => JSON.stringify(window.S88.song.tapeTable));
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + (x > 195 ? -60 : 60), y, { steps: 12 });
  const live = await runs(p, cmd);
  assert.ok(live > count, id + ' sounds before release');
  await p.mouse.up();
  if (id === 'tape') {
    assert.equal(await runs(p, cmd), live + 1, 'let go of the tape');
    assert.equal(await history(p), before, 'a live pull leaves the song alone');
    return;
  }
  assert.equal(await runs(p, cmd), live, 'no duplicate edit on release');
  assert.equal(await history(p), before + 1, id + ' is one undo step');
  await p.keyboard.press('ControlOrMeta+z');
  await p.waitForFunction(s => JSON.stringify(window.S88.song.tapeTable) === s, original);
  await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve(true))));
}

try {
  const p = await room(browser, 'lab:tape-mountain', {
    viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, errors,
  });
  assert.ok(await p.evaluate(() => !!window.S88C.get('night.use')), 'Join the night commands first');
  await p.waitForFunction(() => !!window.S88Goodnight?.page()?.scene);
  await fits(p);
  assert.equal(await p.locator('.gn-sky').textContent(), '');
  assert.equal(await runs(p, 'night.use'), 1);
  await p.touchscreen.tap(...await where(p, 'knocker'));
  assert.equal(await runs(p, 'night.knock'), 1);
  await p.waitForFunction(() => document.querySelector('.gn-sky').textContent.includes('Goodnight, Bert.'));
  assert.equal(await p.locator('.gn-sky > div').count(), 1);
  await p.waitForFunction(() => document.querySelector('.gn-sky').textContent.includes('I saw you, Nell.'));
  assert.equal(await p.locator('.gn-sky > div').count(), 2);
  assert.ok(await p.evaluate(() => !!window.S88App.tapeNow()?.night?.on));

  await part(p, 'stay').tap();
  await wait(p, 'stay', true);
  await p.mouse.move(...await where(p, 'pram'));
  const moved = await history(p);
  await p.mouse.down();
  await p.locator('.gn-value').waitFor({ state: 'visible' });
  assert.match(await p.locator('.gn-value').textContent(), /Loudspeaker.*cm/);
  await p.mouse.up();
  assert.equal(await history(p), moved);

  for (const [id, cmd] of [
    ['nell', 'tapeTable.move'], ['bert', 'tapeTable.move'],
    ['pram', 'tapeAir.speakerMove'], ['stick', 'tapeAir.micMove'],
    ['bell', 'tapeAir.speakerTurn'], ['peg0', 'tapeTable.headAt'], ['tape', 'tapeTable.pull'],
  ]) await drag(p, id, cmd);

  await part(p, 'knocker').press('Enter');
  assert.equal(await runs(p, 'night.knock'), 2);
  const bell = p.getByRole('slider', { name: 'Aim the bell' });
  const was = await bell.getAttribute('aria-valuenow');
  await bell.press('ArrowRight');
  await p.waitForFunction(was =>
    document.querySelector('[data-k=bell]').getAttribute('aria-valuenow') !== was, was);
  assert.match(await bell.getAttribute('aria-valuetext'), /°/);

  await part(p, 'lap').tap();
  await fits(p);
  await p.getByRole('menuitemradio', { name: '3 bars', exact: true }).click();
  await p.waitForFunction(() => window.S88.song.tapeTable.bars === 3);
  await part(p, 'tricks').press('Space');
  await fits(p);
  assert.equal(await p.locator('.gn-trick').count(), 8);
  const ids = ['NEARER', 'AWAY', 'STEPS', 'AFTERYOU', 'WINDING', 'POLISH', 'MOTH', 'BASKET'];
  for (const id of ids) {
    await part(p, id).press('Space');
    await wait(p, id, false);
    await part(p, id).press('Space');
    await wait(p, id, true);
  }
  // Stay stops their own ideas, not a request.
  await part(p, 'do-POLISH').press('Enter');
  await p.waitForFunction(() =>
    document.querySelector('.gn [role=status]').textContent.includes('polishes'));
  assert.equal(await runs(p, 'night.do'), 1);
  await wait(p, 'stay', true);
  await part(p, 'stay').tap();
  await wait(p, 'stay', false);
  await part(p, 'echo').press('ArrowRight');
  await p.waitForFunction(() => window.S88.song.tapeTable.air.echo === 73);
  await part(p, 'feed').press('ArrowRight');
  await p.waitForFunction(() => window.S88.song.tapeTable.feed === 1);
  await part(p, 'dub').tap();
  await wait(p, 'dub', true);
  await part(p, 'dub').tap();
  await wait(p, 'dub', false);
  await part(p, 'clear').tap();
  await p.getByRole('menuitem', { name: 'Clear the tape' }).click();
  assert.equal(await runs(p, 'tapeTable.clear'), 1);
  await part(p, 'record').tap();
  assert.equal(await runs(p, 'tapeTable.record'), 1);

  await p.evaluate(() => { document.documentElement.style.fontSize = '24px'; });
  await fits(p, 0.5);
  await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.setViewportSize({ width: 1300, height: 800 });
  await p.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches
    && document.querySelector('.gn canvas').clientWidth > 1000);
  await fits(p);
  await p.out();
  assert.equal(await p.page.evaluate(() => window.S88.song.tapeTable.night.stay), 0);
  assert.deepEqual(errors, []);
  console.log('Goodnight passed on a phone and a wide screen');
} finally {
  await browser.close();
}
