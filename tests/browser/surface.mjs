// The studio's page (ui/surface.js, ui/surface-places.js): its three shells over one tree of places. An editor opens under the song, over it
// or out of the map; the editors and the shell agree on what is open; the sound goes on whatever moves; the address, Back and the keys.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
const page = async (width, height, at = '#song', more = {}) => {
  const p = await b.newPage({ viewport: { width, height }, ...more });
  // (said at once, with the page and where it was: what comes only now and then is not to be looked for twice)
  const wrong = what => { const said = `${width}x${height} ${p.url().split('/').pop()}: ${what}`; errors.push(said); console.error(said); };
  p.on('pageerror', e => wrong(String(e.stack).slice(0, 1200)));
  p.on('console', m => /^atlas/.test(m.text()) && wrong(m.text()));
  await p.goto(home() + at);
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  return p;
};
const state = p => p.evaluate(() => {
  const { app, page: { g } } = window.S88Surface;
  return { shell: app.shell.effective.split(':')[1], open: app.state.open.map(o => o.id).filter(id => id !== 'library'), side: !!document.querySelector('.finder')?.checkVisibility(), tab: g.U.tab, t: g.U.t, shut: g.U.shut, hash: location.hash };
});
const until = (p, f, a) => p.waitForFunction(f, a, { timeout: 8000 });
const isOpen = (p, id) => until(p, id => window.S88Surface.app.state.open.map(o => o.id).filter(q => q !== 'library' || id === q).at(-1) === id, id);
const command = (p, id, args = {}) => p.evaluate(([id, args]) => window.S88C.exec(id, args), [id, args]);
/** nothing is wider than the page, and nothing that is pressed is smaller than a finger */
const fits = async (p, why) => assert.deepEqual(await p.evaluate(() => {
  const wide = document.documentElement.scrollWidth > innerWidth ? ['the page'] : [];
  for (const e of document.querySelectorAll('#daw .bar *, #daw .za-h *')) {
    const r = e.getBoundingClientRect();
    if (r.width && !e.closest('.za-out, .rest') && r.right > innerWidth + 1) wide.push(e.outerHTML.slice(0, 80));
  }
  return wide;
}), [], why);
try {
  // ---- Classic: the song, the editor under it, the places at the side
  const p = await page(1280, 800, '#t2.notes');
  assert.deepEqual(await state(p), { shell: 'classic', open: ['t2.notes'], side: true, tab: 'notes', t: 2, shut: false, hash: '#t2.notes' });
  const boxes = await p.evaluate(() => ['.surface', '.draw'].map(q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.top, r.bottom, r.left]; }));
  assert(boxes[0][1] <= boxes[1][0] && boxes[0][2] === boxes[1][2], 'the editor is under the song');
  await p.getByRole('tab', { name: 'Devices' }).click();
  await isOpen(p, 't2.sound');
  assert.equal((await state(p)).tab, 'sound');
  // an editor that says what is open is followed, and so is a click in the song
  await p.evaluate(() => { const { g } = window.S88Surface.page; g.U.tab = 'mix'; g.paint(); });
  await isOpen(p, 'mix');
  await p.locator('.head[data-t="1"] .name').click();
  await until(p, () => window.S88Surface.page.g.U.t === 1);
  // closed: the song has the room, over the three tabs
  await p.getByRole('button', { name: 'Close', exact: true }).click();
  await until(p, () => window.S88Surface.page.g.U.shut);
  await p.waitForTimeout(200);
  assert.deepEqual((await state(p)).open, []);
  assert.equal((await state(p)).shut, true);
  assert(await p.evaluate(() => document.querySelector('.surface').getBoundingClientRect().bottom > innerHeight - 48), 'the song has the room');

  // ---- the sound goes on through every change of what is seen
  await p.getByRole('button', { name: 'Play', exact: true }).click();
  await until(p, () => window.S88Surface.page.g.playing() && window.S88Surface.page.g.barNow() > 0);
  const from = await p.evaluate(() => {
    const { g } = window.S88Surface.page;
    window.stops = 0;
    window.marks = [];
    window.look = setInterval(() => { if (!g.playing()) ++window.stops; window.marks.push(g.barNow()); }, 40);
    return window.S88C.exec('go.place', { id: 't2.notes' });
  });
  assert.notEqual(from, false);
  await isOpen(p, 't2.notes');
  await command(p, 'go.shell', { name: 'map' });
  await until(p, () => /map/.test(window.S88Surface.app.shell.effective));
  await command(p, 'go.place', { id: 'mix' });
  await isOpen(p, 'mix');
  await command(p, 'go.shell', { name: 'classic' });
  await p.setViewportSize({ width: 390, height: 844 });
  await until(p, () => /phone/.test(window.S88Surface.app.shell.effective));
  await p.setViewportSize({ width: 1280, height: 800 });
  await until(p, () => /classic/.test(window.S88Surface.app.shell.effective));
  await p.waitForTimeout(1500);
  const heard = await p.evaluate(() => { clearInterval(window.look); const m = window.marks; return { stops: window.stops, back: m.filter((x, i) => i && x < m[i - 1]).length, went: m.at(-1) - m[0] }; });
  assert.equal(heard.stops, 0);
  assert.equal(heard.back, 0, 'it never went back');
  assert(heard.went > 0.5, 'it went on: ' + heard.went);
  await p.getByRole('button', { name: 'Stop', exact: true }).click();

  // ---- an editor is the same one in another shell: what is chosen, what is written and how far it was scrolled stay
  await command(p, 'go.place', { id: 't2.p3' });
  await isOpen(p, 't2.notes');
  await until(p, () => document.querySelector('.draw .ne'));
  const mark = await p.evaluate(() => {
    const e = document.querySelector('.draw');
    e.mine = true;
    const roll = e.querySelector('.ne');
    roll.scrollTop = 60;
    document.querySelector('.draw select').focus();
    return document.activeElement.dataset.k;
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await until(p, () => /phone/.test(window.S88Surface.app.shell.effective));
  await p.waitForTimeout(500);
  const after = await p.evaluate(() => ({ same: document.querySelector('.draw').mine, k: document.activeElement.dataset.k }));
  assert.deepEqual(after, { same: true, k: mark });
  await fits(p, 'at 390 px');
  await p.setViewportSize({ width: 1280, height: 800 });
  await until(p, () => /classic/.test(window.S88Surface.app.shell.effective));

  // ---- a room is a step of the history, and Back leaves it
  await command(p, 'go.place', { id: 'room:score/in' });
  await isOpen(p, 'room:score');
  await until(p, () => location.hash === '#room:score/in' && document.querySelector('.room .r-score'));
  // (the browser says that it has gone back a moment before it says to where. What is painted in between must not undo it)
  await p.evaluate(() => addEventListener('popstate', () => window.S88Surface.finder.open(window.S88Surface.finder.at), { once: true }));
  await p.goBack();
  await until(p, () => !window.S88Surface.room);
  assert.deepEqual((await state(p)).open, ['t2.notes']);
  // the browser is put away and comes back at the side, and the editor stays
  await p.getByRole('button', { name: 'Hide the browser', exact: true }).click();
  await until(p, () => !document.querySelector('.finder')?.checkVisibility());
  assert((await state(p)).open.includes('t2.notes'));
  await p.getByRole('button', { name: 'Show the browser', exact: true }).click();
  await until(p, () => document.querySelector('.finder input')?.checkVisibility());
  assert((await state(p)).open.includes('t2.notes'));
  await p.locator('.finder input').first().focus();
  await p.keyboard.press('Escape');
  await until(p, () => !document.querySelector('.finder')?.checkVisibility());
  // the library on the Map, and out of it
  await p.evaluate(() => { location.hash = '#map/at/lib'; });
  await until(p, () => /map/.test(window.S88Surface.app.shell.effective));
  await command(p, 'go.song');
  await until(p, () => !/map/.test(window.S88Surface.app.shell.effective));
  await p.close();

  // ---- the map: a track is walked into, and what is opened has the page
  const m = await page(1280, 800);
  await m.locator('.bar').getByRole('button', { name: 'Map', exact: true }).click();
  await until(m, () => /:map$/.test(window.S88Surface.app.shell.effective));
  assert.deepEqual((await state(m)).open, []);
  assert.equal(await m.locator('.draw').count(), 0);
  await m.evaluate(() => window.S88Surface.app.run('place.open', { id: 't0.notes' }));
  await isOpen(m, 't0.notes');
  assert.equal((await state(m)).tab, 'notes');
  await command(m, 'go.back');
  await until(m, () => !window.S88Surface.app.state.open.length);
  await m.close();

  // ---- a phone: the song first, one place at a time, and nothing sideways, at two and four times the type too
  const q = await page(390, 844, '#song', { hasTouch: true, isMobile: true });
  assert.deepEqual((await state(q)).open, []);
  await fits(q, 'the song');
  for (const id of ['t2.notes', 't2.sound', 't0.notes', 't2.effects', 't2.lines', 'chords', 'mix', 'video']) {
    await command(q, 'go.place', { id });
    await q.waitForTimeout(250);
    await fits(q, id);
    const small = await q.evaluate(() => [...document.querySelectorAll('#daw .za-h button, #daw .bar button, #daw .dockhead button')].filter(e => e.offsetWidth && !e.closest('.rest'))
      .filter(e => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map(e => e.outerHTML.slice(0, 90)));
    assert.deepEqual(small, [], id);
  }
  await q.getByRole('button', { name: /^Back/ }).first().click();
  await q.getByRole('tab', { name: 'Tracks' }).click();
  await until(q, () => !window.S88Surface.app.state.open.length && document.querySelector('.surface').checkVisibility());
  await q.close();

  // ---- type at 200%: the editor is larger whole, a press still lands on the note that is under it, and nothing goes sideways
  const w = await page(1280, 800, '#t2.p3');
  const roll = () => w.locator('.draw .roll.ne').boundingBox(), count = () => w.evaluate(() =>
    window.S88.song.tracks[2].patterns.reduce((n, x) => n + x.notes.length, 0));
  await w.locator('.draw .roll.ne').waitFor();
  await w.waitForTimeout(800); // (the page is made again once as it opens)
  const plain = (await roll()).height > 0 && await count();
  await w.evaluate(() => { document.documentElement.style.fontSize = '32px'; dispatchEvent(new Event('resize')); });
  await w.waitForTimeout(900);
  await w.locator('.draw .roll.ne').scrollIntoViewIfNeeded(); // (its tools fill the window at this size: the notes are under them)
  await w.waitForTimeout(300);
  const r = await roll();
  await w.mouse.click(r.x + 300, r.y + 120); // (a row with nothing in it)
  await w.waitForTimeout(400);
  assert.equal(await count(), plain + 1, 'a note was written');
  assert.equal(await w.evaluate(() => document.documentElement.scrollWidth), 1280);
  await w.close();

  // ---- Space presses what the keyboard is on, and plays from anywhere else
  const keyed = await page(1280, 800, '#mix');
  const plays = () => keyed.evaluate(() => window.S88Surface.page.g.playing());
  await keyed.locator('.bar .song').focus();
  await keyed.keyboard.press('Space');
  assert(await keyed.locator('.pl-pop').isVisible(), 'the menu opened');
  assert.equal(await plays(), false, 'and nothing plays');
  await keyed.keyboard.press('Escape');
  await keyed.evaluate(() => document.activeElement?.blur());
  await keyed.keyboard.press('Space');
  await until(keyed, () => window.S88Surface.page.g.playing());
  await keyed.close();

  // ---- the page comes back in the shell it was left in
  const again = await page(1280, 800);
  await again.goto(home('').split('?')[0]);
  await until(again, () => window.S88Surface?.whole);
  await again.evaluate(() => document.querySelector('dialog[open]')?.close());
  await again.locator('.bar').getByRole('button', { name: 'Map', exact: true }).click();
  await again.waitForTimeout(400);
  await again.reload();
  await until(again, () => /map/.test(window.S88Surface?.app?.shell?.name || ''));
  await again.close();
  assert.deepEqual(errors, []);
  console.log('surface: three shells, one tree of places; the sound went on');
} finally { await b.close(); }
process.exit();
