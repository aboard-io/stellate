// node tests/browser/no-flicker.mjs [classic|phone|map]
// Nothing blinks while a person moves about. Every frame the browser shows is kept, while the song is scrolled, made wider, and
// played, and places are opened, changed and closed. In each region the detail of its picture is measured: a frame where it
// falls away, between two that have it, is a blink. And a move makes nothing again: the elements that were there still are.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium, home } from './site.mjs';

const only = /^https?:/.test(process.argv[2] || '') ? process.argv[3] : process.argv[2], keep = process.env.FRAMES;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [], bad = [];
const lens = await browser.newPage();
/** the detail of each box in each frame: how much neighbouring points differ, over the box */
const detail = (frames, boxes) => lens.evaluate(async ([frames, boxes]) => {
  const out = [], cv = new OffscreenCanvas(1, 1), c = cv.getContext('2d', { willReadFrequently: true });
  for (const { data, scale } of frames) {
    const b = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + data)).blob());
    cv.width = b.width;
    cv.height = b.height;
    c.drawImage(b, 0, 0);
    const k = b.width / scale;
    out.push(boxes.map(q => {
      const w = Math.floor(q.w * k), h = Math.floor(q.h * k), { data: d } = c.getImageData(Math.floor(q.x * k), Math.floor(q.y * k), w, h);
      let sum = 0;
      for (let y = 0; y < h; y += 2) for (let x = 1; x < w; ++x) { const i = (y * w + x) * 4; if (Math.abs(d[i] - d[i - 4]) + Math.abs(d[i + 1] - d[i - 3]) > 24) ++sum; }
      return Math.round(sum / (w * h / 2) * 10000);
    }));
  }
  return out;
}, [frames, boxes]);

for (const [shell, width, height] of [['classic', 1280, 800], ['phone', 390, 844], ['map', 1280, 800]].filter(q => !only || q[0] === only)) {
  const phone = shell === 'phone', context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 1 });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  page.on('pageerror', e => errors.push(shell + ': ' + e.message));
  await page.goto(home('#song'));
  await page.waitForFunction(() => window.S88Surface?.whole);
  if (shell === 'map') await page.evaluate(() => S88App.nav.shell('map'));
  await page.waitForTimeout(1200);
  let frames = null;
  cdp.on('Page.screencastFrame', e => {
    frames?.push({ data: e.data, scale: e.metadata.deviceWidth, at: e.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, everyNthFrame: 1 });
  /** what is done, in frames. same: the elements that have to be the very same after it */
  const watch = async (name, act, { same = '' } = {}) => {
    const boxes = await page.evaluate(() => {
      const el = document.querySelector('#daw'), r = el.getBoundingClientRect(), bar = document.querySelector('header.bar').getBoundingClientRect().bottom;
      const all = [...document.querySelectorAll('#daw .za-f')].filter(f => !f.classList.contains('rest') && f.dataset.in !== 'bar').map(f => f.getBoundingClientRect())
        .filter(q => q.width > 100 && q.height > 100).map(q => ({ x: Math.max(0, q.x), y: Math.max(bar, q.y), w: Math.min(q.right, innerWidth) - Math.max(0, q.x), h: Math.min(q.bottom, innerHeight) - Math.max(bar, q.y) }));
      return [{ x: r.x, y: bar, w: r.width, h: r.height - bar }, { x: 0, y: 0, w: innerWidth, h: bar }, ...all].filter(q => q.w > 60 && q.h > 40);
    });
    if (same) await page.evaluate(q => { window.were = [...document.querySelectorAll(q)]; }, same);
    frames = [];
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await act();
    await page.waitForTimeout(500);
    const l = frames;
    frames = null;
    if (same) {
      const gone = await page.evaluate(() => window.were.filter(e => !e.isConnected).length + ' of ' + window.were.length);
      if (!gone.startsWith('0 ')) bad.push(`${shell}, ${name}: made again: ${gone}`);
    }
    const d = l.length > 2 ? await detail(l, boxes) : [];
    boxes.forEach((q, b) => {
      const v = d.map(f => f[b]);
      const blinks = v.map((x, i) => i && i < v.length - 1 && x < .45 * Math.min(Math.max(...v.slice(0, i)), Math.max(...v.slice(i + 1))) ? i : 0).filter(Boolean);
      if (!blinks.length || Math.max(...v) < 60) return;
      bad.push(`${shell}, ${name}: region ${b} (${Math.round(q.w)} by ${Math.round(q.h)}) blinks in ${blinks.length} of ${v.length} frames: ${v.join(' ')}`);
      if (keep) for (const i of [blinks[0] - 1, blinks[0], blinks.at(-1) + 1]) writeFileSync(`${keep}/${shell}-${name.replace(/\W+/g, '-')}-${b}-${i}.jpg`, Buffer.from(l[i].data, 'base64'));
    });
    console.log(`     ${shell}, ${name}: ${l.length} frames`);
  };
  const visit = at => () => page.evaluate(a => { S88Surface.visit(a); }, at);
  const scroll = async (sel, dx, dy) => {
    const r = await page.locator(sel).first().boundingBox();
    if (!phone) await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    // (down the page from its edge: a finger on a cube or a knob turns it)
    if (phone) return cdp.send('Input.synthesizeScrollGesture', { x: Math.round(dy && sel !== '.surface' ? r.x + 5 : r.x + r.width / 2), y: Math.round(r.y + r.height / 2), xDistance: -dx, yDistance: -dy, speed: 1200, gestureSourceType: 'touch' });
    for (let i = 0; i < 16; ++i) { await page.mouse.wheel(dx / 16, dy / 16); await page.waitForTimeout(16); }
  };
  if (shell === 'map') {
    const at = async () => { const r = await page.locator('.za-map').boundingBox(); return [r.x + r.width * .4, r.y + r.height * .45]; };
    const wheel = async (dy, n) => { await page.mouse.move(...await at()); for (let i = 0; i < n; ++i) { await page.mouse.wheel(0, dy); await page.waitForTimeout(24); } };
    await watch('near', () => wheel(-60, 8));
    await watch('far', () => wheel(60, 10));
    await watch('open mix', visit('mix'));
    await watch('close mix', () => page.evaluate(() => S88Surface.app.run('place.close', { id: 'mix' })));
    await watch('open notes', visit('t3.notes'));
    await watch('to sound', visit('t3.sound'));
    await watch('play', async () => { await page.keyboard.press('Space'); await page.waitForTimeout(1500); await page.keyboard.press('Space'); });
    await watch('close sound', () => page.evaluate(() => S88Surface.app.run('place.close', { id: 't3.sound' })));
  } else {
    await watch('wider', () => page.evaluate(() => { S88Surface.page.g.U.zoom = 3; S88Surface.page.g.paint(); }));
    await watch('scroll the song', () => scroll('.surface', 700, 0), { same: '.surface, .track, .cell, .surface canvas' });
    await watch('scroll it down', () => scroll('.surface', 0, 160), { same: '.surface, .track, .cell, .surface canvas' });
    for (const at of ['t3.notes', 't3.sound', 'mix', 't3.effects', 't3.lines', 'chords', 't5.sound']) await watch('open ' + at, visit(at));
    if (!phone) await watch('scroll the cards', () => scroll('.draw .body', 900, 0), { same: '.draw .card, .draw canvas' });
    else await watch('scroll the cards', () => scroll('.draw .body', 0, 900), { same: '.draw .card, .draw canvas' });
    await watch('play', async () => { await page.evaluate(() => S88Surface.page.g.play()); await page.waitForFunction(() => S88Surface.page.g.playing()); });
    await watch('playing', () => page.waitForTimeout(1800), { same: '.surface, .track, .draw .card' });
    await watch('stop', () => page.evaluate(() => S88Surface.page.g.play()));
    await watch('close', () => page.evaluate(() => { S88Surface.page.g.U.shut = true; S88Surface.page.g.paint(); }));
    await watch('the library', () => page.evaluate(() => S88Surface.finder.open('', '')));
    await watch('the library shut', () => page.evaluate(() => S88Surface.finder.close()));
    // (its files are fetched the first time it is opened, and the page is empty for as long as that takes)
    await page.evaluate(() => S88Rooms.need('room-harmony.js', 'room-harmony.css'));
    await watch('a room', () => page.evaluate(() => S88Surface.page.enter('room:harmony')));
    await watch('out of the room', () => page.evaluate(() => S88Surface.page.leave()));
  }
  await context.close();
}
assert.deepEqual(errors, []);
assert.equal(bad.length, 0, '\n' + bad.join('\n'));
console.log('ok   no-flicker');
await browser.close();
process.exit();
