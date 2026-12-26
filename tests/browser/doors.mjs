// Every room, studio and lab is reached from the song by a hand in two presses, Browser's Studios and its name, on a desk and on a
// phone; it is a window with its name at the left and one Close, the bar that plays stays where it is, and closing it is back where
// one was in the song. Perform has its doors, and a track's menu has the track's own rooms. node tests/browser/run.mjs doors
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';
/** what the page could open before there was a Song view (at a9303e00b): the rooms, by where g.enter was called, and Perform's doors */
const ROOMS = ['moves', 'video', ...['compose', 'decks', 'export', 'face', 'harmony', 'model', 'neuron', 'recording', 'reference', 'remix', 'score', 'script', 'theory', 'tuning'].map(k => 'room:' + k)];
const FAVOURITES = ['lab:tape-table', 'lab:table', 'lab:drone', 'lab:stoats', 'lab:fourth-hand'];
const b = await chromium.launch(), errors = [];
/** where one is in the song, and what the hand had chosen */
const song = p => p.evaluate(() => { const l = document.querySelector('.arr'), g = window.S88Surface.page.g; return { t: g.U.t, k: g.U.k, tab: g.U.tab, shut: g.U.shut, zoom: g.U.ppb,
  x: Math.round(l.scrollLeft), y: Math.round(l.scrollTop), bars: document.querySelector('.bar').getBoundingClientRect().height, name: window.S88.song.name }; });
const front = p => p.evaluate(() => { const f = [...document.querySelectorAll('.za-f[data-place]')].findLast(e => e.querySelector('.za-h')?.checkVisibility()), r = f?.getBoundingClientRect(), head = f?.querySelector('.za-h');
  return f && { id: f.dataset.place, name: head.querySelector('h2').textContent.trim(), closes: [...head.querySelectorAll('button[data-key=close]')].length,
    under: r.top >= document.querySelector('.bar').getBoundingClientRect().bottom - 1, right: Math.round(r.right), bar: document.querySelector('.bar').checkVisibility() }; });
for (const [of, width, height] of [['desk', 1440, 900], ['phone', 390, 844]]) {
  const phone = of === 'phone', page = await b.newPage({ viewport: { width, height } });
  page.on('pageerror', e => errors.push(of + ': ' + String(e.stack || e.message).slice(0, 400)));
  await page.goto(home('#song')); await whole(page);
  await page.evaluate(() => { window.S88Surface.page.g.TR.choose(2); });
  const studios = page.locator('.finder .found [data-id="lib/studios"]'), list = page.locator('.finder .found');
  const browser = async () => { if (phone) await page.locator('[data-k="dock.browser"]').click(); };
  await browser(); await studios.click();
  await list.locator('[role=option]').first().waitFor();
  const there = await list.locator('[role=option][data-id]').evaluateAll(l => l.map(e => e.dataset.id));
  for (const id of [...ROOMS, ...FAVOURITES]) assert(there.includes(id), `${of}: ${id} is not in Studios`);
  const labs = await page.evaluate(() => window.S88Surface.page.g.browse.shelves.find(s => s.id === 'studios').families.filter(f => f.items.length < 25).flatMap(f => f.items.map(e => e.id)));
  assert.deepEqual(labs.filter(id => !there.includes(id)), [], of + ': all studios are in the one list');
  if (phone) await page.locator('[data-k="dock.tracks"]').click();
  const before = await song(page);
  // (a rack, and a studio that is one, is put in the song when it is there: on a track of its own, which is then the chosen one, and
  // the next rack takes its place. Undone, the song is as it was)
  const count = () => page.evaluate(() => window.S88.song.tracks.length), many = await count(), steps = await page.evaluate(() => window.S88Doc.history.length);
  const back = async id => {
    if (await count() > many) {
      assert.equal((await song(page)).t, many, `${of}: the track that ${id} is on is chosen`);
      assert.equal(await count(), many + 1, `${of}: ${id} took one track`);
      await page.evaluate(n => { while (window.S88Doc.history.length > n) window.S88Doc.undo(); window.S88Surface.page.g.TR.choose(2); }, steps);
      assert.equal(await count(), many, `${of}: undo takes ${id} out of the song`);
    }
    for (let i = 0; i < 20 && JSON.stringify(await song(page)) !== JSON.stringify(before); ++i) await page.waitForTimeout(50);
    assert.deepEqual(await song(page), before, `${of}: back from ${id}, the song is where it was`);
  };
  // (on a phone the rooms and the best of the studios: the list is the same one)
  for (const id of phone ? [...ROOMS, ...FAVOURITES] : [...ROOMS, ...labs]) {
    await browser();
    const row = list.locator(`[data-id="${id}"]`), name = (await row.locator('b').textContent()).trim();
    await row.click();
    await page.waitForFunction(i => { const s = window.S88Surface.app.state; return s.front === i && document.querySelector(`.za-f[data-place="${i}"] .za-h`)?.checkVisibility(); }, id, { timeout: 30000 })
      .catch(() => { throw new Error(`${of}: a press on ${id} does not open it`); });
    // (it slides in from the side)
    await page.waitForFunction(i => document.querySelector(`.za-f[data-place="${i}"]`).getAnimations().every(a => a.playState !== 'running'), id);
    const at = await front(page);
    assert.equal(at.id, id); assert.equal(at.name, name, `${of}: ${id} is called what it was called in the list`);
    assert(at.closes === 1 && at.under && at.bar && at.right <= width, `${of}, ${id}: ${JSON.stringify(at)}`);
    await page.locator(`.za-f[data-place="${id}"] .za-h button[data-key=close]`).click();
    await page.waitForFunction(i => !window.S88Surface.app.state.open.some(o => o.id === i), id);
    if (phone) await page.locator('[data-k="dock.tracks"]').click();
    // (what is drawn closes a frame or two after the state says so, more on a busy machine)
    await back(id);
  }
  // ---- the racks are one list too, and a row opens its rack
  await browser();
  await page.locator('.finder .where-in > button').first().click();
  await page.locator('.finder .found [data-id="lib/racks"]').click();
  for (const id of ['rack:orrery', 'rack:model-d', 'sys:eurorack']) {
    if (id !== 'rack:orrery') await browser();
    const all = await page.evaluate(() => window.S88Surface.page.g.browse.shelves.find(s => s.id === 'racks').families.flatMap(f => f.items).length);
    assert.equal(await list.locator('[role=option][data-id]').count(), all, of + ': all racks are in the list');
    await list.locator(`[data-id="${id}"]`).click();
    await page.waitForFunction(i => window.S88Surface.app.state.front === i, id, { timeout: 30000 }).catch(() => { throw new Error(`${of}: a press on ${id} does not open it`); });
    await page.waitForFunction(i => document.querySelector(`.za-f[data-place="${i}"]`)?.getAnimations().every(a => a.playState !== 'running'), id);
    if (id.startsWith('rack:')) await page.waitForFunction(n => window.S88.song.tracks.length > n, many, { timeout: 30000 }).catch(() => { throw new Error(`${of}: ${id} is not in the song`); });
    await page.locator(`.za-f[data-place="${id}"] .za-h button[data-key=close]`).click();
    await page.waitForFunction(i => !window.S88Surface.app.state.open.some(o => o.id === i), id);
    if (phone) await page.locator('[data-k="dock.tracks"]').click();
    await back(id);
  }
  // ---- Perform, from the menu of the song, and its three doors
  for (const door of ['remix', 'decks', 'tape']) {
    await page.locator('.bar .song').click(); await page.getByRole('menuitem', { name: /^Perform/ }).click();
    await page.locator(`[data-k=door${door}]`).click(); await page.waitForFunction(() => document.querySelector('.room'));
    await page.locator('.za-f:has(.room) > .za-h button[data-key=close]').click(); await page.locator('.room').waitFor({ state: 'detached' });
    assert.equal((await front(page)).id, 'moves', of + ': a door of Perform closes to Perform');
    await page.locator('.za-f[data-place=moves] .za-h button[data-key=close]').click();
  }
  // ---- and from the track it plays on
  if (!phone) {
    await page.locator('.head').nth(2).locator('[data-k$=more], .more, [aria-haspopup=menu]').last().click();
    await page.getByRole('menuitem', { name: /^(Edit sound|Open)/ }).first().click(); await page.waitForFunction(() => document.querySelector('.room'));
    await page.keyboard.press('Escape'); await page.locator('.room').waitFor({ state: 'detached' });
    assert.equal((await song(page)).t, 2);
  }
  // ---- an address from before opens the thing itself
  for (const id of ['moves', 'video', 'room:harmony/in', 'room:remix', 'lab:tape-table/in']) {
    await page.goto('about:blank'); await page.goto(home('#' + id)); await whole(page);
    await page.waitForFunction(i => window.S88Surface.app.state.front === i, id.replace('/in', ''), { timeout: 20000 }).catch(() => { throw new Error(`${of}: #${id} opens something else`); });
    assert(await page.evaluate(i => document.querySelector(`.za-f[data-place="${i}"]`).innerText.trim().length > 3, id.replace('/in', '')), `${of}: #${id} is empty`);
  }
  await page.close();
}
assert.deepEqual(errors, []);
await b.close();
console.log('doors: every room and studio in two presses, and back');
