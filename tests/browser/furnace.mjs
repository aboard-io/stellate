// node tests/browser/run.mjs furnace     PICTURES=folder keeps what it looks like
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [];
const near = (a, b, d) => assert(Math.abs(a - b) <= d, `${a} is not ${b}`);
async function page(name, viewport, touch) {
  const p = await browser.newPage({ viewport, hasTouch: touch, deviceScaleFactor: process.env.PICTURES ? 2 : 1 });
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(home(''));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const t = await p.evaluate(() => {
    const t = window.S88.song.tracks.findIndex(x => x.mode === 0), C = window.S88C;
    while (window.S88.song.tracks[t].inserts?.length) if (C.exec('insert.remove', { t, slot: 0 }) === false) break;
    C.exec('insert.add', { t, type: 'FURNACE' });
    const g = window.S88Surface.page.g, M = window.S88, call = M.call.bind(M);
    M.call = (n, ...a) => (n === 'insertListen' ? true : call(n, ...a));
    M.watch = (place, kind, receive) => { const d = { live: true, in: new Float32Array(16).fill(-20), out: new Float32Array(16).fill(-18) }, c = setInterval(() => receive(d), 33); return () => clearInterval(c); };
    Object.assign(g.U, { t, tab: 'effects', shut: false });
    g.paint();
    return t;
  });
  const key = k => p.locator('[data-k="tracks.' + t + '.inserts.0.' + k + '"]').first(), pic = k => p.locator('.ff [data-k="pic.tracks.' + t + '.inserts.0.' + k + '"]').first();
  const settings = () => p.evaluate(t => window.S88.song.tracks[t].inserts[0].p.slice(), t), undo = () => p.evaluate(() => window.S88Doc.undo());
  const set = (k, value) => p.evaluate(([t, k, value]) => { window.S88C.exec('insert.param', { t, slot: 0, k, value }); window.S88Surface.page.g.paint(); }, [t, k, value]);
  const keep = async what => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${name}-${what}.jpg`, quality: 60, type: 'jpeg' }); };
  await key('open').click(); await pic('curve1').waitFor();
  return { p, t, key, pic, settings, undo, set, keep };
}
async function drag(p, e, dx, dy) {
  await e.scrollIntoViewIfNeeded(); const r = await e.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps: 6 }); await p.mouse.up();
}
try {
  await Promise.all([['desk', { width: 1440, height: 900 }, false], ['phone', { width: 390, height: 844 }, true]].map(async ([name, size, touch]) => {
    const { p, t, key, pic, settings, undo, set, keep } = await page(name, size, touch), start = await settings();
    // a stage's dot is on its curve, and the parts are right under the picture, on the screen
    const dot = await pic('curve1').evaluate(e => { const F = window.S88Furnace, r = e.getBoundingClientRect(), i = e.firstChild.getBoundingClientRect(), z = r.width / e.offsetWidth; return [(i.top + i.height / 2 - r.top) / z, e.offsetHeight * (0.5 - F.curve(1, 48 * .17, 0, 0.3) / 2.1)]; });
    near(dot[0], dot[1], 3); if (touch) { const r = await p.locator('.ff .fn-tabs').boundingBox(); assert(r.y + r.height < size.height, 'the parts are on the screen'); }
    // the curve is held anywhere on it: up is how hard, sideways how lopsided; one gesture, one Undo
    await drag(p, pic('curve1'), 30, -40);
    let now = await settings(); assert(now[11] > start[11] + 5 && now[12] > start[12] + 3); assert.deepEqual(now.map((v, k) => (k === 11 || k === 12 ? 0 : v)), start.map((v, k) => (k === 11 || k === 12 ? 0 : v)));
    await undo(); assert.deepEqual(await settings(), start);
    // the loop: up is how much, sideways how long
    await drag(p, pic('loop'), 20, -14); now = await settings(); assert(now[42] > 5 && now[44] > start[44]); await undo(); assert.deepEqual(await settings(), start);
    // every handle by the keys, each a slider with a name and a value
    await set(4, 50); await set(14, 11); await set(25, 78); await pic('high').waitFor();
    for (const [k, i] of [['curve1', 11], ['curve1.across', 12], ['curve3', 33], ['filter1', 17], ['filter1.across', 16], ['loop', 42], ['loop.across', 44], ['low', 7], ['high', 8]]) {
      const e = pic(k), was = (await settings())[i]; await e.focus(); assert(await e.getAttribute('aria-label') && await e.getAttribute('aria-valuetext'), k); await e.press('ArrowUp'); near((await settings())[i], was + 1, 1e-6);
    }
    // the stages change places, dragged or by the keys
    const x2 = await pic('stage2').boundingBox(), x1 = await pic('stage1').boundingBox();
    await drag(p, pic('stage1'), x2.x - x1.x, 0); assert.equal((await settings())[5], 40);
    await undo(); await pic('stage1').focus(); await p.keyboard.press('ArrowRight'); assert.equal((await settings())[5], 40); await set(5, 0);
    // what is under the finger, and what fits
    const small = await p.locator('.ff .fn-grip:not(.second):visible, .ff .fn-head:visible, .ff .fn-tabs button:visible' + (touch ? ', .ff .pl-pick:visible, .ff .ff-seg button:visible' : '')).evaluateAll((es, least) => es.map(e => [e.dataset.k, e.getBoundingClientRect()]).filter(([, r]) => r.width < least || r.height < least).map(([k, r]) => k + ' ' + r.width + ' ' + r.height), touch ? 43.5 : 35.5);
    assert.deepEqual(small, []); assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1));
    // one part's settings at a time, and none that does nothing
    await key('part.loop').click(); await key('p.44').waitFor(); assert.equal(await key('p.46').isVisible(), false); await set(43, 67); await key('p.46').waitFor();
    assert.match(await p.locator('.ff [data-k$=".p.46"]').first().getAttribute('aria-valuetext') || '', /^[A-G]#?\d$/);
    await key('part.0').click(); await key('p.10').waitFor(); assert.equal(await key('p.27').count(), 0);
    // the sound on the curves, while the engine says what it is
    const reading = await p.evaluate(t => { const M = window.S88, x = M.song.tracks[t].inserts[0]; window.feed = setInterval(() => { M.status.mix ||= {}; M.status.mix.insertNow = [[t, 0, 100, ...x.p, ...Array(100 - x.p.length).fill(0), -.3, .42, -.5, .6, -.35, .3, -.6, .5, -.2, .25, -.4, .4, .2, 1, -3, .7]]; }, 30); return x.p.length; }, t); assert.equal(reading, 68);
    await p.locator('.ff .fn-now').nth(2).waitFor({ state: 'attached' }); await keep('bands');
    // the page enlarged to twice its size: laid out again
    if (touch) { await p.setViewportSize({ width: 320, height: 640 }); await p.waitForTimeout(200); assert(await p.locator('.ff').evaluate(e => e.scrollWidth <= e.clientWidth + 1)); }
  }));
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
