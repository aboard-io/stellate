// The page by its commands alone (ui/os/app/shelves.js): something found, heard, put on a track and undone; a place found, gone to and come back
// from; a studio opened and closed. And the page's own buttons run the same commands.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300))); await p.goto(home()); await whole(p);
  const x = (id, a) => p.evaluate(([id, a]) => window.S88C.exec(id, a), [id, a]), song = () => p.evaluate(() => JSON.stringify(window.S88.song)), rest = ms => p.waitForTimeout(ms), was = await song();
  const r = await x('library.find', { text: 'marimba', shelf: 'sounds' }), one = r.items.find(i => i.name === 'Marimba'); assert(one && one.use && one.hear, JSON.stringify(r)); assert((await x('library.find', { text: 'bossa', shelf: 'genres' })).n >= 1, 'genres too');
  assert.equal(await x('library.hear', { id: one.id }), true); await p.waitForFunction(() => window.S88Audition.page.peak() > 0.003, null, { timeout: 20000 }); await x('library.hush'); assert.equal(await p.evaluate(() => window.S88App.shelves.on), ''); assert.equal(await song(), was, 'heard, and the song left alone');
  assert.equal(await x('library.use', { id: one.id, t: 3 }), true); assert.match(await p.evaluate(() => window.S88.song.tracks[3].patch.name), /marimba/i); await x('edit.undo'); assert.equal(await song(), was); assert.equal(await x('library.use', { id: 'nothing at all' }), false);
  // every place a command can name is somewhere on this page
  const places = await p.evaluate(() => window.S88App.pages.map(q => q.key)), tabs = { vid: 'video', notes: 'notes', sound: 'sound', chords: 'chords', mod: 'lines', mix: 'effects', design: 'sound', table: 'sound' };
  for (const key of places) {
    await p.evaluate(() => { const U = window.S88Daw.ui; U.tab = 'none'; U.shut = true; });
    if (await p.evaluate(k => window.S88C.can('go.' + k, {}), key) === false) { assert.equal(key, 'table'); continue; }
    await x('go.' + key);
    const at = await p.evaluate(() => [window.S88Daw.ui.tab]);
    if (tabs[key]) assert.equal(at[0], tabs[key], key); else if (key !== 'arrange') {
      await p.waitForFunction(() => document.querySelector('[data-k=side]').getAttribute('aria-expanded') === 'true');
      const shelf = await p.evaluate(() => document.querySelector('.way')?.textContent || ''); assert.match(shelf, key === 'studios' ? /Studios/ : /Songs/, key);
    }
  }
  // from inside a room too, and the decks' tile opens the decks
  await x('studio.open', { name: 'dj-decks' }); await p.waitForFunction(() => /decks/.test(document.querySelector('.room')?.textContent + location.hash) && document.body.classList.contains('roomed'));
  await x('go.arrange'); await p.waitForFunction(() => !document.body.classList.contains('roomed'));
  await p.evaluate(() => { window.S88Daw.ui.tab = 'notes'; window.S88Daw.ui.shut = false; window.S88Daw.paint(); });
  const arrive = async (address, at) => {
    await x('go.to', { address });
    for (let i = 0; i < 60 && (await x('go.where')).at !== at; i++) await rest(100);
    assert.equal((await x('go.where')).at, at, address);
  };
  const f = (await x('go.places', { text: 'pad sound' })).items[0];
  assert.equal(f.id, 't3.sound');
  await arrive(f.address, 't3.sound');
  // (an address kept from before, of a box or of a clip, leads to what it is in)
  await arrive('#t2.notes', 't2.notes');
  await arrive('#t3.filter', 't3.sound');
  await arrive('#t2.p3', 't2.notes');
  let w = await x('go.where');
  assert.deepEqual([w.open, w.view], [false, 'classic']);
  const s = (await x('library.find', { text: 'acid', shelf: 'studios' })).items.find(i => i.id === 'studio:acid'); await x('go.to', { address: s.address }); await p.frameLocator('.room iframe').getByText('Bass filter').waitFor({ timeout: 30000 }); const logged = () => p.evaluate(() => JSON.stringify(window.S88Surface.app.log)), before = await logged(); await p.getByRole('button', { name: 'Close Acid', exact: true }).click(); await rest(600); assert.equal((await x('go.where')).open, false); assert.match(JSON.stringify(JSON.parse(await logged()).slice(JSON.parse(before).length)), /place\.close/, 'its button runs the command');
  await x('go.map'); await rest(900); await x('go.all'); await rest(900); w = await x('go.where'); assert.equal(w.view, 'map'); await x('go.zoom', { by: 2 }); await rest(500); assert((await x('go.where')).zoom > w.zoom * 1.5); await x('go.song'); await rest(500); assert.equal((await x('go.where')).view, 'classic'); assert.equal(await song(), was);
  // a press in the library plays the same sound, with the settings that its preview has, and leaves the song alone
  await p.keyboard.press('/');
  const lib = p.getByRole('complementary', { name: 'Library' });
  await lib.getByRole('searchbox').fill('marimba');
  await lib.locator('[data-id="lib/sounds/' + one.id + '"], [data-id="' + one.id + '"]').first().click();
  await p.waitForFunction(id => window.S88App.shelves.on === id && window.S88Audition.page.peak() > 0.003, one.id, { timeout: 20000 });
  await x('library.hush');
  assert.equal(await song(), was);
  assert.deepEqual(errors, []); console.log('ways: ok');
} finally { if (errors.length) console.log(errors); await b.close(); }
