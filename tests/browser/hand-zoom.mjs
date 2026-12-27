// Nearer and further by hand (ui/kit/pinch.js): the song and the notes, with a trackpad's pinch, Cmd and the wheel, two fingers,
// and the events that only Safari sends. What is under the hand stays there.
import assert from 'node:assert/strict';
import { chromium, webkit, home } from './site.mjs';
import { silent } from './silent.mjs';
const browser = await chromium.launch(), errors = [];
const open = async (hash, how = {}, before, engine = browser) => {
  const context = await engine.newContext({ viewport: { width: 1280, height: 900 }, ...how }), p = await context.newPage();
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  if (engine !== browser) await silent(p); // (it cannot be told to leave the sound card alone)
  if (before) await p.addInitScript(before);
  await p.goto(home(hash));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  return p;
};
const pinch = async (p, key, by, x, y, n = 6) => {
  await p.mouse.move(x, y);
  await p.keyboard.down(key);
  for (let i = 0; i < n; ++i) { await p.mouse.wheel(0, by); await p.waitForTimeout(30); }
  await p.keyboard.up(key);
  await p.waitForTimeout(400);
};
const song = p => p.evaluate(() => {
  const v = document.querySelector('.surface'), l = v.querySelector('.lane').getBoundingClientRect();
  return { wide: l.width, left: l.left, x: v.scrollLeft };
});
const notes = p => p.evaluate(() => {
  const r = document.querySelector('.roll.ne');
  return { wide: r.querySelector('[data-k=roll]').offsetWidth, high: parseFloat(r.style.getPropertyValue('--rh')) };
});
try {
  const p = await open('#t2.p3');
  const a = await song(p), box = await p.locator('.surface').boundingBox(), x = box.x + 500, y = box.y + 120;
  const share = s => (x - s.left) / (s.wide - 52);
  await pinch(p, 'Control', -30, x, y);
  const b = await song(p);
  assert(b.wide > a.wide * 2, 'the song: a pinch brings it nearer');
  assert(Math.abs(share(a) - share(b)) < 0.01, 'the song: what is under the hand stays there');
  await pinch(p, 'Meta', 30, x, y);
  assert((await song(p)).wide < b.wide / 2, 'the song: Cmd and the wheel, further');
  await pinch(p, 'Control', 30, x, y, 12);
  assert.equal((await song(p)).wide, a.wide, 'the song: no further than all of it');

  const roll = await p.locator('.roll.ne').boundingBox(), n0 = await notes(p);
  await pinch(p, 'Control', -20, roll.x + 400, roll.y + 80);
  const n1 = await notes(p);
  assert(n1.wide > n0.wide * 1.5 && n1.high > n0.high, 'the notes: nearer');
  await pinch(p, 'Control', 30, roll.x + 400, roll.y + 80, 14);
  assert((await notes(p)).wide < n1.wide, 'the notes: further');

  // the song as a place on the map: out to all of it, and then out to the map
  for (const key of ['Control', 'Meta']) {
    const m = await open('#song');
    await m.evaluate(() => window.S88C.exec('go.shell', { name: 'map' }));
    await m.waitForTimeout(900);
    // (on the map a click goes nearer to a clip: the whole song is opened by its place)
    await m.evaluate(() => { window.S88Surface.app.run('place.open', { id: 'song' }); });
    await m.locator('.surface').waitFor();
    await m.waitForTimeout(700);
    await pinch(m, key, -30, 500, 300, 4);
    await pinch(m, key, 30, 500, 300, 3);
    assert.equal(await m.locator('.surface').count(), 1, key + ': all of the song, and still in it');
    await pinch(m, key, 30, 500, 300, 8);
    await m.waitForTimeout(900);
    assert.equal(await m.locator('.surface').count(), 0, key + ': once more, and out to the map');
    await m.close();
  }

  // two fingers, on a phone
  const q = await open('#song', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const cdp = await q.context().newCDPSession(q), s0 = await song(q), r = await q.locator('.surface').boundingBox();
  const Y = r.y + 150, touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
  await touch('touchStart', [[200, Y], [260, Y]]);
  for (let i = 1; i <= 10; ++i) { await touch('touchMove', [[200 - i * 4, Y], [260 + i * 8, Y]]); await q.waitForTimeout(16); }
  await touch('touchEnd', []);
  await q.waitForTimeout(300);
  assert((await song(q)).wide > s0.wide * 1.6, 'the song: two fingers apart');

  // the score: larger about the note under the hand, never out at the side; and the lines of the video
  const v = await open('#room:score/in');
  await v.evaluate(() => {
    const g = window.S88Surface.page.g, s = window.S88.song;
    g.U.t = 1;
    g.U.k = s.sections.findIndex((_, k) => g.patAt(k, 1) >= 0);
    g.paint();
  });
  await v.waitForSelector('.r-score .score-note');
  const score = () => v.evaluate(() => {
    const p = document.querySelector('.r-score .paper');
    return { high: document.querySelector('.score-note').getBoundingClientRect().height, out: p.scrollWidth - p.clientWidth };
  });
  const s1 = await score(), sheet = await v.locator('.r-score .paper').boundingBox();
  await pinch(v, 'Control', -10, sheet.x + 300, sheet.y + 80, 4);
  const s2 = await score();
  assert(s2.high > s1.high * 1.2, 'the score: larger');
  assert(s2.out < 2, 'the score: nothing out at the side');
  await pinch(v, 'Meta', 20, sheet.x + 300, sheet.y + 80, 4);
  assert((await score()).high < s1.high, 'the score: smaller');

  const f = await open('#room:video/in');
  await f.waitForSelector('.v-time .v-rows');
  const film = x => f.evaluate(x => {
    const l = document.querySelector('.v-rows').getBoundingClientRect(), wide = parseFloat(document.querySelector('.v-rows').style.getPropertyValue('--bar'));
    return { wide, bar: (x - l.left - document.querySelector('.v-name').offsetWidth) / wide };
  }, x);
  const time = await f.locator('.v-time').boundingBox(), fx = time.x + 500, f1 = await film(fx);
  await pinch(f, 'Control', -20, fx, time.y + 80, 4);
  const f2 = await film(fx);
  assert(f2.wide > f1.wide * 2, 'the video: its bars wider');
  assert(Math.abs(f2.bar - f1.bar) < 0.4, 'the video: what is under the hand stays there');

  // Safari, with events named as those that only it sends (no page can make a real one): each on what is under the pointer then, since the song is drawn again between
  const safari = await webkit.launch();
  try {
    const z = await open('#t2.p3', {}, null, safari), g0 = await song(z), r = await z.locator('.surface').boundingBox();
    const gesture = (type, scale) => z.evaluate(([type, scale, x, y]) => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      for (const [k, v] of Object.entries({ scale, clientX: x, clientY: y })) Object.defineProperty(e, k, { value: v });
      document.elementFromPoint(x, y).dispatchEvent(e);
      return e.defaultPrevented;
    }, [type, scale, r.x + 500, r.y + 100]);
    const under = s => (r.x + 500 - s.left) / (s.wide - 52);
    assert(await gesture('gesturestart', 1), 'Safari: the page itself is not zoomed');
    const wide = [];
    for (const scale of [1.2, 1.4, 1.7, 2]) {
      assert(await gesture('gesturechange', scale), 'Safari: nor as it goes on');
      await z.waitForTimeout(80);
      wide.push(((await song(z)).wide - 52) / (g0.wide - 52));
    }
    await gesture('gestureend', 2);
    for (const [i, scale] of [1.2, 1.4, 1.7, 2].entries()) assert(Math.abs(wide[i] - scale) < 0.05, `Safari: ${scale} times, not ${wide[i]}`);
    assert(Math.abs(under(await song(z)) - under(g0)) < 0.01, 'Safari: what is under the hand stays there');
    assert.equal(await z.evaluate(() => visualViewport.scale), 1);
    // (the next gesture begins again from 1)
    await gesture('gesturestart', 1);
    for (const scale of [0.7, 0.5]) await gesture('gesturechange', scale);
    await z.waitForTimeout(80);
    assert(Math.abs((await song(z)).wide / g0.wide - 1) < 0.05, 'Safari: and back');
  } finally { await safari.close(); }
  assert.deepEqual(errors, []);
  console.log('hand-zoom: ok');
} finally { await browser.close(); }
