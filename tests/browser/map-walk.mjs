// node tests/browser/map-walk.mjs
// The whole program from the map, with a mouse alone: a genre written, a clip opened and a note drawn, another sound, an effect
// between Sound and Mix, a send, a studio entered and left, the manual read. After each the map is where it was.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [], shots = process.env.SHOTS;
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.goto(home('#map'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.evaluate(() => { window.map = () => [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map; });
  const still = () => p.waitForTimeout(1100), song = f => p.evaluate(f), front = () => p.evaluate(() => S88Surface.app.state.front);
  const eye = () => p.evaluate(() => { const v = map().view; return [v.x, v.y, v.z].map(n => +n.toFixed(3)).join(); });
  /** where a thing of the map is in the window, by its id or by a test of its name */
  const find = what => p.evaluate(what => {
    const r = document.querySelector('.za-map').getBoundingClientRect(), of = new RegExp(what);
    const q = map().scene.shown.find(q => q.id === what) || map().scene.shown.find(q => of.test(q.id) || of.test(q.name || ''));
    return q && { id: q.id, x: r.x + Math.max(0, q.x) + Math.min(q.w, 1440 - Math.max(0, q.x)) / 2, y: r.y + q.y + q.h / 2, top: r.y + q.y, w: q.w, h: q.h };
  }, what);
  const press = async what => { const q = await find(what); assert(q, 'on the map: ' + what); await p.mouse.click(q.x, Math.min(q.y, 880)); await still(); return q.id; };
  const nearer = async (what, n) => {
    for (let i = 0; i < n; ++i) { const q = await find(what); await p.mouse.move(q.x, Math.min(q.y, 880)); await p.keyboard.down('Control'); await p.mouse.wheel(0, -30); await p.keyboard.up('Control'); await p.waitForTimeout(60); }
    await still();
  };
  const all = async () => { await p.evaluate(() => document.querySelector('.za-map')?.focus()); await p.keyboard.press('0'); await still(); };
  const shot = async name => { if (shots) await p.screenshot({ path: `${shots}/walk-${name}.png` }); };
  /** out of what is open, by its cross: the map is as it was */
  const out = async (was, name) => {
    await p.locator('button[aria-label^="Close"]:visible').first().click();
    await still();
    assert.equal(await front(), null, name + ': closed');
    assert.equal(await eye(), was, name + ': the map is where it was');
  };
  await still();

  // ---- a genre is chosen in the library: it is a song, and the map shows that
  const first = await song(() => S88.song.name), whole = await eye();
  await press('world.genres');
  await press('lib/genres/[^/]+/?$');
  await shot('genres');
  const genre = await p.evaluate(() => map().scene.shown.find(q => /^lib\/genres\/genre:/.test(q.id) && q.w > 40 && q.h > 30 && q.x > 0 && q.y > 60)?.id);
  assert(genre, 'genres are there');
  await press(genre);
  await p.waitForFunction(name => S88.song.name !== name, first, { timeout: 10000 });
  await p.waitForTimeout(1500);
  assert.notEqual(await song(() => S88.song.name), first, 'a genre writes a song');
  await shot('written');
  await all();
  assert.equal(await eye(), whole, 'and all of it is as wide as it was');

  // ---- a clip, and a note in it
  const t = await song(() => S88.song.tracks.findIndex((tr, i) => tr.mode < 3 && S88Surface.page.g.TR.hand.clips(i).length));
  const clip = await p.evaluate(t => { const { g } = S88Surface.page, q = map().scene.shown.find(q => q.id === `t${t}.notes`), r = document.querySelector('.za-map').getBoundingClientRect(), c = g.TR.hand.clips(t)[0];
    return [r.x + q.x + (c.from + c.to) / 2 / g.bars() * q.w, r.y + q.y + q.h / 2]; }, t);
  await p.mouse.click(...clip);
  await still();
  assert.equal(await front(), `t${t}.notes`, 'a press on a clip opens its notes');
  const count = () => p.evaluate(t => S88.song.tracks[t].patterns.reduce((n, q) => n + q.notes.length, 0), t), had = await count();
  const roll = await p.locator('.roll.ne [data-k=roll]').boundingBox();
  for (let i = 0; i < 8 && await count() === had; ++i) { await p.mouse.click(Math.min(1300, roll.x + 90 + i * 57), Math.max(270 + i * 15, Math.min(700, roll.y + 60 + i * 23))); await p.waitForTimeout(250); }
  assert(await count() > had, 'a note is drawn');
  await shot('notes');
  await out(whole, 'the notes');

  // ---- its sound, and an effect after it
  await press(`t${t}.sound`);
  assert.equal(await front(), `t${t}.sound`);
  const sound = () => p.evaluate(t => JSON.stringify(S88.song.tracks[t].patch), t), was = await sound();
  await p.locator('[role=slider][data-k*=".patch.ops."][data-k$=".level"]:visible').first().focus();
  await p.keyboard.press('ArrowDown');
  await p.waitForTimeout(200);
  assert.notEqual(await sound(), was, 'the sound is changed');
  await out(whole, 'the sound');
  const f = await song(() => S88.song.tracks.findIndex(tr => (tr.inserts || []).filter(x => x.type !== 'OFF').length < 3));
  const effects = () => p.evaluate(f => (S88.song.tracks[f].inserts || []).filter(x => x.type !== 'OFF').length, f), many = await effects();
  const plus = p.locator(`[data-k="near.add${f}"]`);
  for (let i = 0; i < 12 && !await plus.count(); ++i) await nearer(`t${f}.effects`, 3);
  await shot('effects');
  await plus.click();
  await p.waitForTimeout(500);
  await shot('add');
  await p.locator('button:visible, [role=menuitem]:visible, [role=option]:visible', { hasText: /^Chorus|^Delay|^Echo|^Phaser/ }).first().click();
  await p.waitForTimeout(500);
  assert.equal(await effects(), many + 1, 'an effect is added');
  assert.equal(await front(), null, 'on the map itself');
  await shot('added');
  await all();

  // ---- a send, in the channel itself
  await p.evaluate(t => S88App.editBy([S88Ops.set(['tracks', t, 'sends', 0], 20)], 'a send'), t); // (one that is used is a row of the channel)
  const send = p.locator(`[data-k^="near.send${t}."]`).first(), sends = () => p.evaluate(t => JSON.stringify(S88.song.tracks[t].sends), t), sent = await sends();
  for (let i = 0; i < 12 && !await send.count(); ++i) await nearer(`t${t}.strip`, 3);
  await shot('channel');
  const q = await send.boundingBox();
  await p.mouse.move(q.x + q.width * .3, q.y + q.height / 2);
  await p.mouse.down();
  await p.mouse.move(q.x + q.width * .7, q.y + q.height / 2, { steps: 5 });
  await p.mouse.up();
  await p.waitForTimeout(200);
  assert.notEqual(await sends(), sent, 'a send is turned');
  await shot('send');
  await all();

  // ---- a studio
  await press('rooms.racks');
  await press('rooms.racks.classics');
  assert.deepEqual(await p.evaluate(() => map().scene.shown.filter(q => /^\d+\s*[-–]/.test(q.name || '')).map(q => q.name)), [], 'the racks stand in families, each with a name');
  const view = await eye(), rack = await p.evaluate(() => map().scene.shown.find(q => /^rack:/.test(q.id) && q.w > 40 && q.y > 30 && q.y + q.h < 800)?.id);
  assert(rack, 'the racks are there');
  await press(rack);
  await p.waitForTimeout(2500);
  assert.equal(await front(), rack, 'a studio is entered');
  const cross = await p.locator('button[aria-label^="Close"]:visible').first().boundingBox();
  assert(cross?.y < 120, 'its cross is at the top, whatever else is in its group');
  assert.equal(await p.locator('[role=tab]:visible').count(), 0, 'and the other racks are not a wall of tabs');
  await shot('rack');
  await p.keyboard.press('Escape');
  await still();
  assert.deepEqual([await front(), await eye()], [null, view], 'and left, to where one was');
  await all();

  // ---- the manual
  await press('manual:intro');
  const page = await eye(), chapter = await p.evaluate(() => map().scene.shown.find(q => /^manual\.|^chapter|^doc/.test(q.id) && q.w > 100 && q.h > 60 && q.y > 20 && q.x >= 0)?.id);
  assert(chapter, 'its chapters are there');
  await press(chapter);
  assert.equal(await front(), chapter);
  assert((await p.locator('.words.page').innerText()).length > 400, 'a chapter is read');
  await shot('manual');
  await p.keyboard.press('Escape');
  await still();
  assert.deepEqual([await front(), await eye()], [null, page], 'and the way back is to where one was');
  assert.deepEqual(errors, []);
  console.log('The whole program from the map, and always back to where one was');
} finally { await browser.close(); }
