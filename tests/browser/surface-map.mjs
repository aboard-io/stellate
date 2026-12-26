// The library as part of the one Map: its shelves are entered where they are, a thing of it is found, heard, tried and put on a track,
// a genre and a chapter open there, and every way leads back to the place that one came from.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const id = 'lib/sounds/patches:flute-model', errors = [], browser = await chromium.launch();
async function check(viewport) {
  const phone = viewport.width < 500;
  const context = await browser.newContext({ viewport, hasTouch: phone, isMobile: phone }), p = await context.newPage();
  p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400)));
  const run = (cmd, args = {}) => p.evaluate(([cmd, args]) => window.S88C.exec(cmd, args), [cmd, args]);
  const until = (f, a) => p.waitForFunction(f, a, { timeout: 15000 });
  const front = id => until(id => (window.S88Surface.app.state.front || '') === id, id);
  const chosen = id => until(id => window.S88Surface.app.state.chosen === id && !window.S88Surface.app.state.front, id);
  const heard = () => until(() => window.S88Audition.page.peak() > .003);
  await p.goto(home('#map'));
  await until(() => window.S88Surface?.whole);
  assert(await p.evaluate(() => !window.S88LibrarySource), 'the library is read when somebody comes near it');
  await p.evaluate(() => { window.S88Surface.page.g.U.t = 3; });

  // ---- a shelf is entered on the map: its families have their names, and nothing covers it
  await run('go.to', { address: '#world.sounds' });
  await chosen('world.sounds');
  await until(() => {
    const map = [...window.S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map;
    return map.drawn.some(o => o.op === 'text' && o.a > .9 && /^FM$|Analogue/.test(o.text));
  });

  // ---- found by its words, by its address, and by the address that it had before
  const places = await run('go.places', { text: 'flute model' }), found = places.items.find(q => q.id === id);
  assert(found, 'the library is searched with the rest');
  assert.doesNotMatch(await p.locator('.say').innerText(), /lib\/|patches:/);
  await run('go.to', { address: found.address });
  await chosen(id);
  await until(() => /#map\/at\/lib\/sounds\/patches:flute-model/.test(decodeURIComponent(location.hash)));

  // ---- a press opens it where it is, and it is heard. The track is left alone
  const snapshot = () => p.evaluate(() => ({ song: window.S88.song, steps: window.S88Doc.history.length }));
  const original = await snapshot();
  await until(id => {
    const map = [...window.S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map, q = map.scene.of(id), was = window.lastX;
    window.lastX = q?.x;
    return q && q.x === was;
  }, id);
  const [x, y] = await p.evaluate(id => {
    const map = [...window.S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map, q = map.scene.of(id);
    return [q.x + q.w / 2, q.y + q.h / 2 + document.querySelector('.za-map').getBoundingClientRect().top];
  }, id);
  await (phone ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
  await front(id);
  await heard();
  assert.deepEqual(await snapshot(), original);
  const place = p.locator(`.za-f[data-place="${id}"]`);
  await place.locator('.mpic svg.mp').first().waitFor();
  const where = await run('go.where');
  assert.deepEqual([where.at, where.open], [id, true]);
  const opened = p.url();
  assert.match(opened, /#map\/in\//);

  // ---- a knob turns what is tried, and only the button puts it on the track, in one step
  const knob = place.locator('[data-k="preview.tracks.0.patch.cut"]'), value = async () => Number(await knob.getAttribute('aria-valuenow'));
  const start = await value();
  await knob.press('PageDown');
  const cut = await value();
  assert(cut < start);
  await until(cut => window.S88Audition.page.song?.tracks[0].patch.cut === cut, cut);
  assert.deepEqual(await snapshot(), original);
  for (const css of ['.map-actions', '.map-settings'])
    assert(await place.locator(css).first().evaluate(el => el.scrollWidth <= el.clientWidth + 1), css);
  await place.getByRole('button', { name: /^Use on / }).press('Enter');
  await until(was => window.S88Doc.history.length === was + 1, original.steps);
  const applied = await snapshot();
  assert.equal(applied.song.tracks[3].patch.cut, cut);
  await run('edit.undo');
  assert.deepEqual(await snapshot(), original);

  // ---- a kept address opens it and runs nothing; Escape is back at its place, and Back too
  await p.goto(opened);
  await p.reload();
  await until(() => window.S88Surface?.whole);
  await front(id);
  assert(!await p.evaluate(() => window.S88C.ran.some(q => q.id === 'library.hear')));
  await p.keyboard.press('Escape');
  await front('');
  await chosen(id);

  // ---- a genre says what is in it, and that writes nothing
  await run('go.to', { address: '#map/in/lib%2Fgenres%2Fgenre%3Ahouse' });
  await front('lib/genres/genre:house');
  const sheet = p.locator('.za-f[data-place="lib/genres/genre:house"]');
  await sheet.getByText('Club kit').first().waitFor();
  const words = await sheet.innerText();
  assert.doesNotMatch(words, /PATCH:|KIT:|\bDOR\b/);
  for (const word of ['Dorian', 'Sub bass', 'Open hat']) assert(words.includes(word), word);
  assert(!await p.evaluate(() => window.S88C.ran.some(q => q.id === 'library.use')));

  // ---- a chapter is a place of its own; so is a studio, by the address that the library had for it
  await run('go.to', { address: '#map/manual.first-song' });
  await p.locator('.words.page h2').first().waitFor();
  await run('go.to', { address: '#map/at/' + encodeURIComponent('lib/studios/studio:acid') });
  await chosen('studio:acid');
  await until(() => /^#studio:acid@/.test(location.hash));
  const before = await p.evaluate(() => location.hash);
  // (by touch no place has the keyboard)
  if (phone) await p.evaluate(() => window.S88Surface.app.run('place.open', { id: 'studio:acid' })); else await p.keyboard.press('Enter');
  await until(() => window.S88Surface.room?.id === 'studio:acid' && /\/in$/.test(location.hash));
  await p.goBack();
  await chosen('studio:acid');
  await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => location.hash), before);
  await context.close();
  assert.deepEqual(errors, []);
}
try {
  await check({ width: 390, height: 844 });
  await check({ width: 1280, height: 800 });
  console.log('the library on the map: ok');
} finally { await browser.close(); }
process.exit();
