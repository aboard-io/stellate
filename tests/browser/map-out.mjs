// Out of whatever is open on the Map by zooming out: Cmd and the wheel, and two fingers. Counted, so that it is one firm gesture past
// what the editor can show, and never a turn or two by somebody who only makes the notes smaller.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch(), errors = [];
/** how many notches it may take: four past the end, and those that the editor's own scale has in it */
const PLAIN = 4, OWN = 9;
const open = async how => {
  const p = await (await browser.newContext(how)).newPage();
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  await p.goto(home('#map'));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  return p;
};
const front = p => p.evaluate(() => window.S88Surface.app.state.front);
const enter = async (p, id) => {
  await p.evaluate(() => window.S88C.exec('go.all'));
  await p.waitForTimeout(700);
  await p.evaluate(id => (/^(room|lab|studio|rack):/.test(id) ? window.S88Surface.page.enter(id)
    : window.S88Surface.app.run('place.open', { id })), id);
  await p.waitForTimeout(id.includes(':') ? 2500 : 1300);
  assert.equal(await front(p), id, id + ' opens');
};
const eye = p => p.evaluate(() => location.hash);
try {
  const p = await open({ viewport: { width: 1440, height: 900 } });
  const turn = async n => {
    await p.mouse.move(720, 520);
    await p.keyboard.down('Meta');
    let i = 0;
    while (i < n && await front(p)) {
      await p.mouse.wheel(0, 100);
      ++i;
      await p.waitForTimeout(50);
      // Count the input, allowing the last turn to finish fading the frame.
      if (i >= PLAIN) await p.evaluate(() => Promise.allSettled([...document.querySelectorAll('.za-f')]
        .flatMap(f => f.getAnimations().filter(a => a.effect?.getTiming().fill === 'forwards').map(a => a.finished))));
    }
    await p.keyboard.up('Meta');
    await p.waitForTimeout(700);
    return i;
  };
  for (const [id, most] of [['t2.notes', OWN], ['t2.sound', PLAIN], ['t2.effects', PLAIN], ['t2.strip', PLAIN], ['song', PLAIN],
    ['chords', PLAIN], ['manual.first-song', PLAIN], ['room:remix', PLAIN], ['studio:acid', PLAIN], ['rack:orrery', OWN]]) {
    await enter(p, id);
    // (two notches are not yet a wish to leave)
    assert.equal(await turn(2), 2);
    assert.equal(await front(p), id, id + ': two notches and it is still open');
    const n = await turn(20);
    assert(n >= PLAIN && n <= most, `${id}: ${n} notches, and no more than ${most}`);
    assert.equal(await front(p), null, id + ': out on the map');
    console.log(`${id}: ${n} notches`);
  }
  // much nearer first, and then out in one go: a long gesture leaves too, and one is back at the place that one came from
  await p.evaluate(() => { window.S88C.exec('go.all'); window.S88Surface.app.go('t2'); });
  await p.waitForTimeout(1500);
  const before = await eye(p);
  const at = await p.evaluate(() => {
    const map = [...window.S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map, q = map.scene.of('t2.notes');
    return [q.x + q.w / 3, q.y + q.h / 3 + document.querySelector('.za-map').getBoundingClientRect().top];
  });
  await p.mouse.click(...at);
  await p.waitForTimeout(1500);
  assert.equal(await front(p), 't2.notes', 'a press opens the notes');
  await p.mouse.move(720, 520);
  await p.keyboard.down('Meta');
  for (let i = 0; i < 6; ++i) { await p.mouse.wheel(0, -100); await p.waitForTimeout(50); }
  await p.keyboard.up('Meta');
  await p.waitForTimeout(500);
  const long = await turn(30);
  assert(long >= PLAIN && long <= 12, 'out from near in one go: ' + long);
  await p.waitForTimeout(600);
  assert.equal(await eye(p), before, 'back where one was');
  console.log(`from six notches nearer: ${long} notches`);

  const q = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const cdp = await q.context().newCDPSession(q);
  const touch = (type, r) => cdp.send('Input.dispatchTouchEvent', { type,
    touchPoints: r ? [[195 - r / 2, 1], [195 + r / 2, 2]].map(([x, id]) => ({ x, y: 520, id })) : [] });
  const pinch = async (from, to) => {
    await touch('touchStart', from);
    for (let i = 1; i <= 14; ++i) { await touch('touchMove', from + (to - from) * i / 14); await q.waitForTimeout(16); }
    await touch('touchEnd');
    await q.waitForTimeout(800);
  };
  for (const [id, most] of [['t0.notes', 1], ['t0.sound', 1], ['t0.strip', 1], ['song', 1], ['lab:drone', 1], ['rack:orrery', 2]]) {
    await enter(q, id);
    // (a little: it gives, and stays)
    await pinch(200, 170);
    assert.equal(await front(q), id, id + ': a small pinch and it is still open');
    let n = 0;
    while (n < 6 && await front(q)) { await pinch(200, 60); ++n; }
    assert(n >= 1 && n <= most, `${id}: ${n} pinches, and no more than ${most}`);
    console.log(`${id}: ${n} pinches`);
  }
  assert.equal(await eye(q).then(h => h.includes('/in')), false);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
console.log('Out of what is open on the map by zooming out');
