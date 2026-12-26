// node tests/browser/map-walk-phone.mjs [upright | side]
// The whole program from the map on a phone, with fingers alone, upright and on its side: a genre written, a clip opened and a note
// drawn, another sound, an effect, a send, a studio and a rack entered and left, a chapter read. After each the map is where it was.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [], shots = process.env.SHOTS, only = process.argv[2] || '';
const WINDOWS = { upright: { width: 390, height: 844 }, side: { width: 844, height: 390 } };
try {
  for (const [name, viewport] of Object.entries(WINDOWS)) if (name.includes(only)) await walk(name, viewport);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }

async function walk(way, viewport) {
  const p = await (await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage(), { width: W, height: H } = viewport;
  p.on('pageerror', e => errors.push(way + ': ' + String(e.stack).slice(0, 400)));
  await p.goto(home('#map'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.evaluate(() => { window.map = () => [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map; });
  const front = () => p.evaluate(() => S88Surface.app.state.front), step = q => console.log(`${way}: ${q}`);
  const eye = () => p.evaluate(() => { const v = map().view; return [v.x, v.y, v.z].map(n => +n.toFixed(2)).join(); });
  /** the map stands still */
  const still = async () => { await p.waitForTimeout(350); for (let was = '', now; (now = await eye()) !== was; was = now) await p.waitForTimeout(250); };
  const shot = async q => { if (shots) await p.screenshot({ path: `${shots}/phone-${way}-${q}.png` }); };

  // ---- fingers
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, ...l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
  const tap = async (x, y) => { await touch('touchStart', [x, y]); await p.waitForTimeout(40); await touch('touchEnd'); };
  const drag = async (from, to, steps = 12) => {
    await touch('touchStart', from);
    for (let i = 1; i <= steps; ++i) { await touch('touchMove', from.map((v, k) => v + (to[k] - v) * i / steps)); await p.waitForTimeout(16); }
    await p.waitForTimeout(120);
    await touch('touchEnd');
  };
  /** two fingers about a point, from so far apart to so far */
  const pinch = async ([x, y], a, b) => {
    const l = d => [[x - d / 2, y], [x + d / 2, y]];
    await touch('touchStart', ...l(a));
    for (let i = 1; i <= 12; ++i) { await touch('touchMove', ...l(a + (b - a) * i / 12)); await p.waitForTimeout(16); }
    await p.waitForTimeout(80);
    await touch('touchEnd');
  };

  // ---- the map
  /** a thing of the map in the window, by its id or by a test of that */
  const find = what => p.evaluate(what => {
    const r = document.querySelector('.za-map').getBoundingClientRect(), of = new RegExp(what), { shown: l, bars } = map().scene;
    // (the names of rows are held at the left, and headings at the top: they lie over what is under them)
    const seen = q => {
      const l = bars.filter(b => b.id !== q.id && b.x < q.x + q.w && b.x + b.w > q.x && b.y < q.y + q.h && b.y + b.h > q.y), [side, over] = [l.filter(b => b.h > b.w || b.h > 60), l.filter(b => b.h <= 60 && b.h <= b.w)];
      const left = Math.max(0, q.x, ...side.map(b => b.x + b.w)), top = Math.max(0, q.y, ...over.map(b => b.y + b.h));
      return { left: r.x + left, top: r.y + top, right: r.x + Math.min(r.width, q.x + q.w), foot: r.y + Math.min(r.height, q.y + q.h) };
    };
    const good = q => { const c = seen(q); return c.right - c.left > Math.min(30, q.w * .8) && c.foot - c.top > Math.min(24, q.h * .8); };
    const fits = l.filter(q => of.test(q.id) && q.w > 36 && q.h > 24), q = l.find(q => q.id === what) || fits.find(good) || fits[0];
    return q && { id: q.id, x: r.x + q.x, y: r.y + q.y, w: q.w, h: q.h, top: r.y, good: good(q), seen: seen(q) };
  }, what);
  /** the middle of what is seen of it: a finger brings it into the window first */
  const reach = async what => {
    for (let i = 0; i < 12; ++i) {
      const q = await find(what);
      // (what is not in the window yet is further down)
      if (!q) { const was = await eye(); await drag([W / 2, H * .8], [W / 2, H * .8 - H * .45]); await still(); assert.notEqual(await eye(), was, `${way}: not on the map: ${what}`); continue; }
      if (q.good) return { ...q, cx: (q.seen.left + q.seen.right) / 2, cy: (q.seen.top + q.seen.foot) / 2 };
      const dx = Math.max(-W * .5, Math.min(W * .5, W / 2 - q.x - q.w / 2)), dy = Math.max(-H * .5, Math.min(H * .5, (H + q.top) / 2 - q.y - q.h / 2)), my = (H + q.top) / 2;
      await drag([W / 2 - dx / 2, my - dy / 2], [W / 2 + dx / 2, my + dy / 2]);
      await still();
    }
    assert.fail(`${way}: a finger does not get to ${what}`);
  };
  const press = async what => { const q = await reach(what); await tap(q.cx, q.cy); await still(); return q.id; };
  const nearer = async what => { const q = await reach(what); await pinch([Math.max(90, Math.min(W - 90, q.cx)), q.cy], 60, 110); await still(); };
  /** out again with two fingers, to all of it */
  const all = async () => {
    for (let i = 0; i < 12; ++i) {
      const was = await eye();
      await pinch([W / 2, H * .6], 260, 60);
      await still();
      if (await eye() === was) return was;
    }
    return eye();
  };
  /** out of what is open, by the arrow or the cross at its top: the map is as it was */
  const out = async (was, what) => {
    const e = p.locator('button[data-key="close"]:visible, button[aria-label^="Close"]:visible').first(), q = await e.boundingBox();
    assert(q && q.x >= 0 && q.x + q.width <= W && q.y >= 0 && q.y + q.height <= H, `${way}, ${what}: the way out is in the window: ${JSON.stringify(q)}`);
    await tap(q.x + q.width / 2, q.y + q.height / 2);
    await p.waitForFunction(() => S88Surface.app.state.front == null, null, { timeout: 5000 }).catch(() => assert.fail(`${way}, ${what}: not closed`));
    await still();
    assert.equal(await eye(), was, `${way}, ${what}: the map is where it was`);
    step(what);
  };
  const opens = async (id, what) => p.waitForFunction(id => S88Surface.app.state.front === id, id, { timeout: 5000 })
    .catch(async () => { await shot('stuck'); assert.fail(`${way}, ${what}: ${id} is not open, but ${await front()}`); });
  const inWindow = async (e, what, out = 1) => {
    const q = await e.boundingBox();
    assert(q && q.x >= -out && q.x + q.width <= W + out && q.y >= 0 && q.y < H, `${way}, ${what} is in the window: ${JSON.stringify(q)}`);
    return { ...q, cx: q.x + q.width / 2, cy: q.y + q.height / 2 };
  };
  await still();

  // ---- a genre is chosen in the library: it is a song, and the map shows that
  const first = await p.evaluate(() => S88.song.name);
  await press('world.genres');
  await shot('genres');
  for (let i = 0; i < 4 && !await find('^lib/genres/genre:'); ++i) await press('^lib/genres/[^/]+/?$');
  await shot('family');
  await press('^lib/genres/genre:');
  await p.waitForFunction(name => S88.song.name !== name, first, { timeout: 10000 }).catch(() => assert.fail(way + ': a genre writes no song'));
  await p.waitForTimeout(800);
  await still();
  await shot('written');
  assert((await reach('t0.notes')).w > 20, way + ': the song is what one sees');
  step('a genre');
  await all();

  // ---- a clip, and a note in it
  const t = await p.evaluate(() => S88.song.tracks.findIndex((tr, i) => tr.mode < 3 && S88Surface.page.g.TR.hand.clips(i).length));
  const lane = await reach(`t${t}.notes`), at = await p.evaluate(t => { const { g } = S88Surface.page, c = g.TR.hand.clips(t)[0]; return (c.from + c.to) / 2 / g.bars(); }, t);
  let view = await eye();
  await tap(lane.x + at * lane.w, lane.y + lane.h / 2);
  await opens(`t${t}.notes`, 'a clip');
  await p.waitForTimeout(600);
  const count = () => p.evaluate(t => S88.song.tracks[t].patterns.reduce((n, q) => n + q.notes.length, 0), t), had = await count();
  // (what one sees of the roll, which is higher than the window)
  const roll = await p.locator('.roll.ne [data-k=roll]').evaluate(e => {
    let { left, top, right, bottom } = e.getBoundingClientRect();
    for (let q = e.parentElement; q; q = q.parentElement) if (getComputedStyle(q).overflow !== 'visible') {
      const r = q.getBoundingClientRect();
      [left, top, right, bottom] = [Math.max(left, r.left), Math.max(top, r.top), Math.min(right, r.right), Math.min(bottom, r.bottom)];
    }
    return { x: left, y: top, w: Math.min(right, innerWidth) - left, h: Math.min(bottom, innerHeight) - top };
  });
  assert(roll.w > 150 && roll.h > 100, `${way}: there is room for the notes: ${JSON.stringify(roll)}`);
  await shot('notes');
  const tapped = [];
  for (let i = 0; i < 12 && await count() === had; ++i) {
    const x = roll.x + roll.w * (.25 + i % 5 * .14), y = roll.y + roll.h * (.25 + i % 4 * .15);
    tapped.push(await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return `${Math.round(x)},${Math.round(y)} ${e?.className?.baseVal ?? e?.className}`; }, [x, y]));
    await tap(x, y); // (the pencil is in hand)
    await p.waitForTimeout(350);
  }
  assert(await count() !== had, `${way}: a note is drawn by one of: ${JSON.stringify(roll)} ${tapped}`);
  // (one that is chosen has its settings beside the notes or over them, and the notes are still there)
  const left = await p.locator('.roll.ne').evaluate(e => Math.min(innerHeight, e.getBoundingClientRect().bottom) - Math.max(0, e.getBoundingClientRect().top));
  assert(await p.locator('.nemid .side').isVisible() && left > 150, `${way}: with a note chosen the notes are seen, ${left} px of them`);
  await out(view, 'a clip and a note');

  // ---- its sound, and an effect after it
  await reach(`t${t}.sound`);
  view = await eye();
  await press(`t${t}.sound`);
  await opens(`t${t}.sound`, 'the sound');
  await p.waitForTimeout(500);
  await shot('sound');
  const sound = () => p.evaluate(t => JSON.stringify(S88.song.tracks[t].patch), t), was = await sound();
  const turned = [], sliders = p.locator('[role=slider]:visible');
  for (let page = 0; page < 8 && await sound() === was; ++page) {
    // (further down there are more)
    if (page) { await (W > H ? drag([W * .8, H - 8], [W * .4, H - 8]) : drag([W * .985, H * .85], [W * .985, H * .4])); await p.waitForTimeout(400); }
    for (const e of await sliders.all()) {
      const q = await e.boundingBox();
      if (!q || q.y < 150 || q.y + q.height > H - 20 || q.x < 0 || q.x + q.width > W) continue;
      // (across the way in which the page scrolls: that is down on a phone that stands, and along on one that lies)
      const x = q.x + q.width / 2, y = q.y + q.height / 2, tall = W > H || q.height > q.width * 1.5;
      await drag([x, y], tall ? [x, y - 40] : [x + (x > W / 2 ? -40 : 40), y]);
      turned.push(await e.getAttribute('aria-label'));
      if (await sound() !== was) break;
    }
  }
  assert(await sound() !== was, `${way}: the sound is changed by one of: ${turned}`);
  await out(view, 'its sound');

  const f = await p.evaluate(() => S88.song.tracks.findIndex(tr => (tr.inserts || []).filter(x => x.type !== 'OFF').length < S88.MAX_INSERTS));
  const effects = () => p.evaluate(f => (S88.song.tracks[f].inserts || []).filter(x => x.type !== 'OFF').length, f), many = await effects();
  const plus = p.locator(`[data-k="near.add${f}"]`);
  for (let i = 0; i < 12 && !await plus.count(); ++i) await nearer(`t${f}.effects`);
  await shot('effects');
  view = await eye();
  const add = await inWindow(plus, 'the button that adds an effect');
  await tap(add.cx, add.cy);
  await p.waitForTimeout(500);
  await shot('add');
  const choice = p.locator('button:visible, [role=menuitem]:visible, [role=option]:visible', { hasText: /^Chorus|^Delay|^Echo|^Phaser/ }).first();
  await choice.scrollIntoViewIfNeeded();
  const pick = await inWindow(choice, 'an effect to choose');
  await tap(pick.cx, pick.cy);
  await p.waitForTimeout(500);
  assert.equal(await effects(), many + 1, way + ': an effect is added');
  assert.deepEqual([await front(), await eye()], [null, view], way + ': on the map itself');
  step('an effect');
  await all();

  // ---- a send: in the channel, or in the mixer's own page where the channel has no room for it
  const send = p.locator(`[data-k^="near.send${t}."]`).first(), sends = () => p.evaluate(t => JSON.stringify(S88.song.tracks[t].sends), t), sent = await sends();
  for (let i = 0; i < 14 && !await send.count(); ++i) await nearer(`t${t}.strip`);
  await shot('channel');
  // (at the edge of the channel it may stand a little out)
  const q = await inWindow(send, 'a send', 16);
  view = await eye();
  await drag([q.x + q.width * .3, q.cy], [q.x + q.width * .7, q.cy]);
  await p.waitForTimeout(200);
  assert.notEqual(await sends(), sent, way + ': a send is turned');
  assert.equal(await eye(), view, way + ': and the map stays');
  step('a send');
  await all();

  // ---- a studio, and a rack
  for (const [what, family, one] of [['a studio', 'rooms.experiments', '^(room|studio|lab):'], ['a rack', 'rooms.racks', '^rack:']]) {
    const tracks = () => p.evaluate(() => S88.song.tracks.length), n = await tracks();
    await press(family);
    // (a rack is in a group of its kind)
    if (!await find(one)) await press(`^${family.replace('.', '\\.')}\\.eurorack$`);
    await reach(one);
    view = await eye();
    const id = await press(one);
    await opens(id, what);
    await p.waitForTimeout(2500);
    await shot(what.replace(' ', '-'));
    await out(view, what);
    assert.equal(await tracks(), n, way + ': to look changes nothing');
    await all();
  }

  // ---- the manual
  await press('manual:intro');
  await reach('^manual\\.');
  view = await eye();
  const chapter = await press('^manual\\.');
  await opens(chapter, 'a chapter');
  assert((await p.locator('.words.page').innerText()).length > 400, way + ': a chapter is read');
  await shot('manual');
  await out(view, 'a chapter');
  await p.close();
}
console.log('The whole program from the map on a phone, and always back to where one was');
