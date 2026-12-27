// node tests/browser/run.mjs surgical-eq     PICTURES=folder keeps what it looks like
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [];
const keep = async (page, name) => {
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/${name}.png` });
};
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home(''));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const t = await p.evaluate(() => {
    const t = window.S88.song.tracks.findIndex(x => x.mode === 0), C = window.S88C;
    while (window.S88.song.tracks[t].inserts?.length)
      if (C.exec('insert.remove', { t, slot: 0 }) === false) break;
    C.exec('insert.add', { t, type: 'SURGICAL EQ' });
    const g = window.S88Surface.page.g;
    Object.assign(g.U, { t, tab: 'effects', shut: false });
    g.paint();
    return t;
  });
  const key = k => p.locator('[data-k="tracks.' + t + '.inserts.0.' + k + '"]').first();
  const settings = () => p.evaluate(t => window.S88.song.tracks[t].inserts[0].p, t);
  const points = p.locator('.ff .eq-point'), band = p.locator('.ff .eq-tabs button');
  // Supply deterministic tap frames. Stand-ins must be labelled Test.
  await p.evaluate(() => {
    const M = window.S88;
    window.auditions = [];
    const call = M.call.bind(M);
    M.call = (name, ...args) => {
      if (name !== 'insertListen') return call(name, ...args);
      window.auditions.push(args[3]);
      return true;
    };
    M.watch = (place, kind, receive) => {
      const bins = kind === 'spectrum' ? 96 : 16;
      const data = { live: true, in: new Float32Array(bins).fill(-45),
        out: new Float32Array(bins).fill(place.slot == null ? -36 : -40) };
      const clock = setInterval(() => receive(data), 33);
      return () => clearInterval(clock);
    };
    M.watch.fake = true;
  });
  await key('open').tap();
  await points.first().waitFor();
  await p.waitForSelector('.ff .fs-surgical[data-word=test] .fs-came');
  await p.waitForSelector('.eq-point[aria-valuetext]');
  assert.equal(await points.count(), 24);
  assert.equal(await band.count(), 8);
  assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1));
  for (const locator of [band, points]) {
    assert(await locator.evaluateAll(es => es.every(e => {
      const r = e.getBoundingClientRect();
      return e.tabIndex === 0 && e.getAttribute('aria-label') && r.width >= 44 && r.height >= 44;
    })));
  }
  await band.nth(3).tap();
  const point = points.nth(9), was = await settings();
  await point.scrollIntoViewIfNeeded();
  const r = await point.boundingBox();
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.waitForFunction(() => window.auditions.at(-1) === 5);
  await p.mouse.up();
  assert.equal(await p.evaluate(() => window.auditions.at(-1)), 0);
  assert.deepEqual(await settings(), was);
  await p.mouse.down();
  await p.mouse.move(x + 15, y - 27, { steps: 5 });
  await p.locator('.ff-bubble').waitFor();
  assert((await p.locator('.ff-bubble').boundingBox()).y < y - 27);
  await p.mouse.up();
  const now = await settings();
  assert(now[30] > was[30] && now[31] > was[31]);
  await p.evaluate(() => window.S88Doc.undo());
  assert.deepEqual(await settings(), was);
  await point.hover();
  await p.mouse.wheel(0, -30);
  await p.waitForFunction(([t, q]) =>
    window.S88.song.tracks[t].inserts[0].p[32] > q, [t, was[32]]);
  for (let j = 0; j < 24; j++) {
    const e = points.nth(j), i = 10 * Math.floor(j / 3) + j % 3;
    await e.focus();
    assert(await e.getAttribute('aria-valuetext'));
    const v = (await settings())[i];
    await e.press('ArrowDown');
    assert((await settings())[i] < v);
  }
  await key('p.70').press('Enter');
  const input = p.locator('.rg input');
  await input.fill('7.325k');
  await input.press('Enter');
  assert(Math.abs(20 * 900 ** ((await settings())[70] / 100) - 7325) < .1);
  const last = points.nth(21);
  await last.tap();
  await last.tap();
  assert.equal((await settings())[71], 50);
  const beforeBypass = await settings();
  const top = p.locator('.ff .eq-toggle, .ff .eq-display button, .ff .eq-display select');
  assert(await top.evaluateAll(es => es.length >= 6 && es.every(e => {
    const box = e.getBoundingClientRect();
    return box.width >= 44 && box.height >= 44 && (e.getAttribute('aria-label') || e.textContent);
  })));
  await key('p.87').tap(); // (after a touch Space is the song's, until the keyboard moves)
  await last.scrollIntoViewIfNeeded();
  await p.waitForSelector('.ff .eq-point[data-bypass=true]');
  assert.equal(await last.getAttribute('data-bypass'), 'true');
  assert.match(await last.getAttribute('aria-valuetext'), /Bypassed/);
  await key('p.87').tap();
  assert.deepEqual(await settings(), beforeBypass);
  await key('p.88').press('Enter');
  await input.fill('-6 dB');
  await input.press('Enter');
  assert(Math.abs((await settings())[88] - (50 - 6 / .36)) < .001);
  await key('p.76').press('Enter');
  await input.fill('-9 dB');
  await input.press('Enter');
  await p.evaluate(t => {
    const M = window.S88;
    const params = M.song.tracks[t].inserts[0].p;
    const row = [t, 0, 100, ...params, ...Array(8).fill(-3), ...Array(8).fill(-24)];
    window.feedMeter = setInterval(() => { M.status.mix.insertNow = [row.slice()]; }, 30);
  }, t);
  await last.scrollIntoViewIfNeeded();
  await p.waitForSelector('.eq-level', { state: 'attached' });
  assert.match(await p.locator('.ff-say').innerText(), /Hearing -24 dBFS/);
  assert.match(await p.locator('.ff .fs-art').textContent(), /↓ 9 dB/);
  await keep(p, 'phone-moving');
  const tick = p.locator('.eq-threshold'), prior = await tick.getAttribute('d');
  await key('p.75').press('ArrowDown');
  await last.scrollIntoViewIfNeeded();
  await p.waitForFunction(d => document.querySelector('.eq-threshold')?.getAttribute('d') !== d, prior);
  assert.notEqual(await tick.getAttribute('d'), prior);
  await p.evaluate(() => clearInterval(window.feedMeter));
  await key('p.90').press('Space');
  await last.scrollIntoViewIfNeeded();
  await p.waitForSelector('.eq-peak', { state: 'attached' });
  await key('p.89').tap();
  assert.equal(await key('p.89').getAttribute('aria-pressed'), 'true');
  await last.scrollIntoViewIfNeeded();
  await p.waitForFunction(() => document.querySelector('.ff-say')?.innerText.includes('Frozen spectrum'));
  await keep(p, 'phone-frozen');
  await key('clear').tap();
  assert.equal(await p.locator('.eq-peak').count(), 0);
  await key('p.89').tap();
  await last.scrollIntoViewIfNeeded();
  await p.waitForSelector('.eq-peak', { state: 'attached' });
  const audioSettings = (await settings()).slice(0, 89);
  for (const [index, scale] of [3, 6, 12, 24].entries()) {
    await key('p.91').selectOption({ index });
    assert.deepEqual((await settings()).slice(0, 89), audioSettings);
    await last.scrollIntoViewIfNeeded();
    await p.waitForFunction(scale => [...document.querySelectorAll('.ff .fs-art text')]
      .some(e => e.textContent === String(-scale)), scale);
  }
  for (const label of ['Lo cut', 'Hi cut']) {
    await key('p.73').selectOption({ label });
    for (const value of [0, 50, 100]) {
      await key('p.99:' + value).tap();
      assert.equal((await settings())[99], value);
      assert(await p.locator('.ff-body').evaluate(e => e.scrollWidth <= e.clientWidth + 1));
    }
  }
  await key('p.73').selectOption({ label: 'Bell' });
  assert(await p.locator('.eq-slope').isHidden());
  await key('more').tap();
  await p.locator('.eq-overlay select').selectOption({ index: 1 });
  await point.scrollIntoViewIfNeeded();
  await p.waitForSelector('.ff .eq-overlap');
  await key('preset').click();
  await p.getByText('Widen only the top', { exact: true }).last().click();
  assert.equal((await settings())[74], 50);
  assert.match(await last.textContent(), /S8/);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await last.press('ArrowDown');
  await p.waitForSelector('.fs-surgical[data-word=settings]');
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.waitForTimeout(600);
  await last.scrollIntoViewIfNeeded();
  await keep(p, 'desk');
  assert.deepEqual(errors, []);
  console.log('ok   Surgical EQ at 390 px, touch, keyboard, wheel, typing, preset and undo');
} finally { await browser.close(); }
