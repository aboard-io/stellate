// Studios and rack labs open in a window, and Score over the whole screen. Closing one, or Escape, returns to the same
// song and selection. Rack instruments load on the selected track instead.
// Run with node tests/browser/run.mjs doors.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';
const ROOMS = ['video', ...['compose', 'decks', 'export', 'face', 'harmony', 'io', 'looplab', 'model', 'recording', 'reference', 'remix', 'score', 'script', 'theory', 'tuning'].map(k => 'room:' + k)];
const STUDIOS = [...ROOMS, 'lab:stoats'], VIEWS = ['room:score']; // (a view of the song has no head of its own)
const RACK_LABS = ['lab:drone', 'lab:machine-builder', 'sys:eurorack'];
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
  // Score opens at the first section with notes if the selected one is empty.
  await page.evaluate(() => {
    const g = window.S88Surface.page.g;
    g.TR.choose(2);
    g.U.k = window.S88.song.sections.findIndex((_, k) => window.S88.song.tracks[2].patterns[g.patAt(k, 2)]?.notes.length);
  });
  const studios = page.locator('.finder .found [data-id="lib/studios"]'), list = page.locator('.finder .found');
  const browser = async () => { if (phone) await page.locator('[data-k="dock.browser"]').click(); };
  await browser(); await studios.click();
  await list.locator('[role=option]').first().waitFor();
  const there = await list.locator('[role=option][data-id]').evaluateAll(l => l.map(e => e.dataset.id));
  for (const id of STUDIOS) assert(there.includes(id), `${of}: ${id} is not in Studios`);
  const labs = await page.evaluate(() => window.S88Surface.page.g.browse.shelves.find(s => s.id === 'studios').families.filter(f => f.items.length < 25).flatMap(f => f.items.map(e => e.id)));
  assert.deepEqual(labs.filter(id => !there.includes(id)), [], of + ': all studios are in the one list');
  if (phone) await page.locator('[data-k="dock.tracks"]').click();
  const before = await song(page);
  const kept = () => page.evaluate(() => JSON.stringify([window.S88.song, window.S88Doc.history.length])), was = await kept(), many = await page.evaluate(() => window.S88.song.tracks.length);
  const back = async id => {
    for (let i = 0; i < 20 && JSON.stringify(await song(page)) !== JSON.stringify(before); ++i) await page.waitForTimeout(50);
    assert.deepEqual(await song(page), before, `${of}: back from ${id}, the song is where it was`);
    assert(await kept() === was, `${of}: ${id}, opened and closed, has changed nothing in the song`);
  };
  const checkWindow = async id => {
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
  };
  const checkView = async (/** @type {string} */ id) => {
    await list.locator(`[data-id="${id}"]`).click();
    await page.waitForFunction((/** @type {string} */ i) => Reflect.get(window, 'S88Surface').app.state.front === i && document.querySelector(`.za-f[data-place="${i}"] .room`)?.checkVisibility(), id);
    assert.equal(await page.locator(`.za-f[data-place="${id}"] > .za-h:visible`).count(), 0, `${of}: ${id} has the whole screen`);
    await page.keyboard.press('Escape');
    await page.waitForFunction((/** @type {string} */ i) => !Reflect.get(window, 'S88Surface').app.state.open.some((/** @type {{ id: string }} */ o) => o.id === i), id);
    if (phone) await page.locator('[data-k="dock.tracks"]').click();
    await back(id);
  };
  for (const id of phone ? STUDIOS : [...STUDIOS, ...labs]) {
    await browser();
    await (VIEWS.includes(id) ? checkView : checkWindow)(id);
  }

  await browser();
  await list.locator('[data-id="lib/racks"]').click();
  await list.locator('[data-id="lab:drone"]').waitFor();
  // A single instrument represents its whole family of presets in Racks.
  const instruments = await page.evaluate(() => {
    const shelf = window.S88Surface.page.g.browse.shelves.find(s => s.id === 'racks');
    return shelf.families.flatMap(f => f.items.map(e => {
      const key = window.S88RackPresets.keyOf(e.src?.id);
      return e.src?.kind === 'rack' && key && !e.src.kit ? 'rack:' + key : e.id;
    }));
  });
  const displayed = await list.locator('[role=option][data-id]').evaluateAll(rows => rows.map(r => r.dataset.id));
  assert.deepEqual(new Set(displayed), new Set(instruments), of + ': every rack has an entry');
  assert.equal(displayed.length, new Set(displayed).size, of + ': one row per rack');
  for (const id of RACK_LABS) {
    if (id !== RACK_LABS[0]) await browser();
    await checkWindow(id);
  }

  // ---- and from the track it plays on
  if (!phone) {
    await page.locator('[data-k="dock.devices"]').click();
    await page.waitForFunction(() => !Reflect.get(window, 'S88Surface').page.g.U.shut);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => Reflect.get(window, 'S88Surface').page.g.U.shut);
    assert.equal((await song(page)).t, 2);
  }
  for (const id of ['rack:orrery', 'rack:mono3']) {
    await browser();
    await list.locator(`[data-id="${id}"]`).click();
    await page.waitForFunction(({ t, id }) => window.S88.song.tracks[t].preset?.id === id, { t: before.t, id });
    assert.equal(await page.evaluate(() => window.S88.song.tracks.length), many);
    await page.evaluate(() => window.S88Doc.undo());
    assert.equal(await kept(), was, of + ': one undo restores the song after choosing ' + id);
  }
  await page.close();
}
assert.deepEqual(errors, []);
await b.close();
console.log('doors: studios and rack labs close cleanly, rack instruments undo in one step');
