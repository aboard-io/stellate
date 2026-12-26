// The song's Map, with the real catalog and the real Atlas renderer.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const top = ['This song', 'Sounds', 'Effects', 'Parts', 'Songs', 'Genres', 'Racks', 'Studios',
  'Pictures', 'Learn', 'Scripts', 'Commands', 'Manual'];
const id = 'lib/sounds/patches:flute-model';
const errors = [];
const graph = (p, cmd, args) => p.evaluate(([cmd, args]) =>
  window.S88C.exec(cmd, args || {}), [cmd, args]);
const rest = p => p.waitForFunction(() => {
  const m = window.S88Surface?.atlas;
  return m?.ready && !m.moving;
});
const heard = p => p.waitForFunction(() =>
  window.S88Audition.page.peak() > .003, null, { timeout: 20000 });
const locked = p => p.waitForFunction(id => {
  const m = window.S88Surface?.atlas;
  return m?.lock.state === 'locked' && m.lock.id === id;
}, id);

// Inspect the commands actually handed to the renderer, with its own font
// metrics. A name in the source or outline alone doesn't make it legible.
async function drawing(p, id) {
  const ops = await p.evaluate(async id => {
    const m = window.S88Surface.atlas, draw = m.draw.draw;
    if (id) await m.go(id, { now: true });
    let list;
    try {
      m.draw.draw = function (ops, ...args) {
        list = ops;
        return draw.call(this, ops, ...args);
      };
      m.wake();
      await m.settle();
      return list.filter(o => o.op === 'text' || o.op === 'rect');
    } finally {
      m.draw.draw = draw;
    }
  }, id);
  for (const o of ops) if (o.op === 'text') {
    assert.doesNotMatch(o.text, /PATCH:|KIT:|lib\/|\b(?:HOUSE|ARAB POP|INTRO B)\b/);
  }
  return ops;
}

async function pictures(p, viewport) {
  const first = await drawing(p);
  const cell = id => first.find(o => o.op === 'rect' && o.id === id);
  const { tracks, parts } = await p.evaluate(() => ({
    tracks: window.S88.song.tracks.length, parts: window.S88.song.sections.length
  }));
  for (const dim of ['w', 'h']) assert(Math.abs(cell('song')[dim] - cell('lib/sounds')[dim]) < 1);
  const boxes = first.filter(o => o.op === 'rect');
  assert.equal(boxes.filter(o => /^song\/t\d+$/.test(o.id)).length, tracks);
  assert.equal(boxes.filter(o => /^song\/p\d+$/.test(o.id)).length, parts);
  assert(boxes.some(o => /^song\/p\d+\/t/.test(o.id)));
  if (viewport.width < 500) {
    for (const name of top.slice(1, 10)) { // (the rest is a swipe away)
      const id = first.find(o => o.text === name).id;
      const notes = first.filter(o => o.id === id && o.role === 'note');
      assert(notes.length || cell(id).h < 60, name); // (a low box has room for its name only)
      const all = await p.evaluate(id => window.S88Surface.atlas.space.source.inside(id).length, id);
      if (cell(id).h > 100 && notes.length < all) assert.match(notes.at(-1).text, /\d+ more$/);
    }
  }
  const sounds = await drawing(p, 'lib/sounds');
  if (viewport.width > 500) {
    for (const id of ['models', 'neural', 'kits'])
      assert(sounds.some(o => o.id === 'lib/sounds/@' + id && o.role === 'note'), id);
  } else {
    const said = sounds.filter(o => o.op === 'text').map(o => o.text);
    assert(said.includes('Voices') && !said.some(t => /\p{L}-$/u.test(t)), 'names are whole: ' + said);
  }
  await drawing(p, 'lib/genres');
  const house = 'lib/genres/genre:house';
  const words = (await drawing(p, house)).filter(o => o.id === house && o.op === 'text');
  for (const word of ['House', '123 bpm', 'Chicago', 'Dorian', 'Club kit']) {
    assert.equal(words.filter(o => o.text.includes(word)).length, 1, word);
  }
  await drawing(p, 'lib');
  await rest(p);
}

async function names(p, cdp) {
  const labels = await p.evaluate(async names => {
    const m = window.S88Surface.atlas, draw = m.draw.draw;
    let list;
    m.draw.draw = function (ops, ...args) {
      list = ops;
      return draw.call(this, ops, ...args);
    };
    m.wake();
    await m.settle();
    m.draw.draw = draw;
    const plane = m.el.getBoundingClientRect();
    return names.map(name => {
      const label = list.find(x => x.op === 'text' && x.text === name && x.a > .9);
      if (!label) return { name };
      const { size, weight, x, y, most } = label;
      const w = m.draw.measure(name, weight) * size;
      const inside = x >= 0 && y >= size && x + w <= plane.width &&
        w <= most + 1 && y + .25 * size <= plane.height;
      const clear = [1, w / 2, w - 1].every(dx =>
        document.elementFromPoint(plane.left + x + dx, plane.top + y - size / 2)
          ?.matches('.atlas-cv'));
      const covered = list.some((q, i) => {
        if (q === label || q.a < .5) return false;
        if (q.op === 'rect' && (i < list.indexOf(label) || q.r < 0)) return false;
        const text = q.op === 'text';
        const right = q.x + (text ? m.draw.measure(q.text, q.weight) * q.size : q.w);
        const bottom = q.y + (text ? .2 * q.size : q.h);
        return right > x && q.x < x + w && bottom > y - .8 * size &&
          (text ? q.y - .8 * q.size : q.y) < y + .2 * size;
      });
      return { name, inside, size, clear, covered, y };
    });
  }, (await p.evaluate(() => innerWidth)) < 500 ? top.slice(0, 10) : top); // (the rest is a swipe away)
  for (const q of labels) {
    assert(q.inside && q.size >= 13 && q.clear && !q.covered, JSON.stringify(q));
  }
  assert(labels[0].y < labels.at(-1).y);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const items = nodes.filter(n => !n.ignored && n.role.value === 'treeitem');
  for (const name of top) {
    assert(items.some(n => n.name.value.split(',')[0] === name), 'reader can reach ' + name);
  }
}

async function pinch(p, cdp) {
  const { x, y, width, height } = await p.locator('#library-plane').boundingBox();
  const touch = (type, radius) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: radius ? [-1, 1].map((side, id) => ({
      x: x + width / 2 + radius * side, y: y + height / 2, id
    })) : []
  });
  await touch('touchStart', 48);
  for (let radius = 54; radius <= 114; radius += 6) {
    await touch('touchMove', radius);
    await p.evaluate(() => new Promise(requestAnimationFrame));
  }
  await touch('touchEnd');
}

async function check(browser, viewport) {
  const context = await browser.newContext({ viewport, hasTouch: true,
    isMobile: viewport.width < 500, deviceScaleFactor: viewport.width < 500 ? 3 : 1 });
  const p = await context.newPage(), cdp = await context.newCDPSession(p);
  p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole);
  assert(await p.evaluate(() => !window.S88Atlas && !window.S88LibrarySource));
  await p.evaluate(() => { window.S88Surface.page.g.U.t = 3; });
  const songBar = p.locator('#daw .bar').first();
  const shape = button => button.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.height, style.borderRadius];
  });
  const toggle = songBar.getByRole('button', { name: 'Map', exact: true });
  const viewShape = await shape(toggle);
  const toolShape = await shape(songBar.locator('[data-k=find]'));
  await p.evaluate(() => { location.hash = '#map/at/lib'; });
  await rest(p);
  await names(p, cdp);
  const map = p.locator('#library-map'), plane = p.locator('#library-plane');
  const header = map.locator('header').first();
  const button = name => header.getByRole('button', { name, exact: true });
  assert.deepEqual(await shape(button('Map')), viewShape);
  assert.deepEqual(await shape(button('Find')), toolShape);
  const controls = async active => {
    for (const name of ['Map', 'Outline', 'Columns', 'Further', 'Nearer']) {
      const b = map.getByRole('button', { name, exact: true });
      assert.equal(await b.count(), 1, name);
      assert.equal(await b.locator('svg').count(), 1, name);
      assert(await b.locator('svg path').count(), name);
      assert.equal(await b.locator('.map-word').isVisible(), viewport.width > 500);
    }
    assert.equal(await button(active).getAttribute('aria-pressed'), 'true');
    assert.equal(await map.getByRole('button', {
      name: /^(One at a time|Browser|Zoom in|Zoom out)$/
    }).count(), 0);
    assert(await header.evaluate(el => el.scrollWidth <= el.clientWidth));
  };
  await controls('Map');
  assert(await p.locator('.za-f:has(#library-map) > .za-h').getByRole('button').first().isVisible(), 'the way out is in the heading');
  await pictures(p, viewport);
  await button('Outline').click();
  await controls('Outline');
  await map.getByRole('treeitem', { name: /^Sounds\b/ }).first().waitFor();
  assert(await map.locator('.access-bar[role=toolbar]').evaluate(el =>
    el.scrollWidth <= el.clientWidth && getComputedStyle(el).position === 'sticky'));
  assert(await map.locator('.atlas-access .dot').evaluateAll(dots =>
    dots.length && dots.every(dot => getComputedStyle(dot).backgroundColor === 'rgba(0, 0, 0, 0)')));
  const type = () => p.evaluate(() => window.S88Surface.atlas.model.set.type);
  const small = await type();
  await map.getByRole('button', { name: /^Type \+(?:,|$)/ }).click();
  assert(await type() > small);
  await button('Columns').click();
  await map.getByRole('listbox').first().waitFor();
  await controls('Columns');
  for (const id of ['song', 'lib/songs', 'lib/sounds']) {
    const n = await p.evaluate(async id => {
      const src = window.S88Surface.atlas.space.source;
      return (await src.chunk(id)).ids.length - 1;
    }, id);
    const row = map.locator(`[role=option][data-id="${id}"] small`);
    assert.equal(await row.innerText(), n + ' items');
  }
  await map.locator('.browser-preview .browser-map canvas').waitFor();
  assert.equal(await map.locator('.browser-preview > p').count(), 0);
  await button('Map').click();
  await graph(p, 'go.all');
  await rest(p);

  // Find by keyboard, fly there and press. Hearing leaves the track alone.
  await plane.focus();
  await p.keyboard.press('/');
  const input = map.getByRole('searchbox');
  await input.fill('flute model');
  const hit = map.locator('.map-results button').filter({ hasText: /Flute, model/i }).first();
  await hit.waitFor();
  await hit.focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction(id => window.S88Surface.atlas.chosen === id, id);
  await rest(p);
  const at = p.url();
  assert.match(decodeURIComponent(at), /#map\/at\/lib\/sounds\/patches:flute-model/);
  const before = await p.evaluate(() => window.S88.song.tracks[3].name);
  await p.keyboard.press('Enter');
  await locked(p);
  await heard(p);
  assert.equal(await p.evaluate(() => window.S88.song.tracks[3].name), before);
  const dialog = map.getByRole('dialog');
  await dialog.locator('.mpic svg.mp').first().waitFor();
  assert.equal((await graph(p, 'go.where')).at, id);
  const opened = p.url();
  assert.match(opened, /#map\/in\//);
  await p.goBack();
  await p.waitForURL(at);
  await rest(p);
  assert.equal((await graph(p, 'go.where')).open, false);

  // A kept address opens the preview without replaying its command.
  await p.goto(opened);
  await locked(p);
  await p.reload();
  await locked(p);
  assert(!await p.evaluate(() => window.S88C.ran.some(x => x.id === 'library.hear')));
  await graph(p, 'go.back');
  await rest(p);
  const places = await graph(p, 'go.places', { text: 'flute model' });
  const toast = await p.locator('.say').innerText();
  assert.match(toast, /Flute, model/i);
  assert.doesNotMatch(toast, /lib\/|patches:/);
  const address = places.items.find(x => x.id === id).address;
  await p.evaluate(() => { window.S88Surface.page.g.U.t = 3; });
  const old = await plane.elementHandle();
  await graph(p, 'go.to', { address });
  await old.waitForElementState('hidden');
  await p.waitForFunction(id => window.S88Surface.atlas?.chosen === id, id);
  await rest(p);
  await p.evaluate(id => window.S88Surface.atlas.go(id, { share: .55, now: true }), id);
  await rest(p);
  await pinch(p, cdp);
  await locked(p);
  assert.equal(await p.evaluate(() => window.S88Surface.atlas.lock.by), 'zoom');
  await dialog.getByRole('button', { name: 'Hear' }).click();
  await heard(p);
  // Turning the model edits the audition phrase. Only the button at its
  // head can put those settings on the track, in a single undo step.
  const snapshot = () => p.evaluate(() => ({
    song: window.S88.song, steps: window.S88Doc.history.length
  }));
  const original = await snapshot();
  async function turn(preview) {
    await preview.locator('.mpic svg.mp').first().waitFor();
    const knob = preview.locator('[data-k="preview.tracks.0.patch.cut"]');
    const value = async () => Number(await knob.getAttribute('aria-valuenow'));
    const start = await value();
    await knob.press('PageDown');
    const cut = await value();
    assert(cut < start);
    await p.waitForFunction(cut => window.S88Audition.page.song?.tracks[0].patch.cut === cut, cut);
    await heard(p);
    assert.deepEqual(await snapshot(), original);
    for (const css of ['.map-actions', '.map-content', '.map-settings']) {
      assert(await preview.locator(css).evaluate(el => el.scrollWidth <= el.clientWidth), css);
    }
    return { start, cut };
  }
  const changed = await turn(dialog);
  const put = dialog.getByRole('button', { name: /^Use on .+/ });
  await put.press('Enter');
  await map.waitFor({ state: 'detached' });
  const applied = await snapshot();
  assert.equal(applied.song.tracks[3].patch.cut, changed.cut);
  assert.equal(applied.steps, original.steps + 1);
  assert(!await p.evaluate(() => window.S88Audition.page.on));
  await graph(p, 'edit.undo');
  assert.deepEqual(await snapshot(), original);

  // The library copy is still intact. Add from Columns with the keyboard.
  await graph(p, 'go.to', { address });
  await p.waitForFunction(id => window.S88Surface.atlas?.chosen === id, id);
  await rest(p);
  await button('Columns').click();
  const below = map.locator('.browser-preview');
  await below.locator('.map-settings').waitFor();
  await below.focus();
  await p.keyboard.press('Enter');
  assert(await below.getByRole('button', { name: 'Hear' }).evaluate(el =>
    el === document.activeElement));
  const again = await turn(below);
  assert.deepEqual(again, changed);
  await below.getByRole('button', { name: 'Add it to the song' }).press('Space');
  await map.waitFor({ state: 'detached' });
  const added = await snapshot();
  assert.equal(added.song.tracks.length, original.song.tracks.length + 1);
  assert.equal(added.song.tracks.at(-1).patch.cut, again.cut);
  assert.equal(added.steps, original.steps + 1);
  await graph(p, 'edit.undo');
  assert.deepEqual(await snapshot(), original);

  await p.evaluate(() => { window.S88Surface.page.g.U.t = 3; });
  await graph(p, 'go.to', { address: new URL(opened).hash });
  await locked(p);
  await dialog.getByRole('button', { name: /^Use on / }).click();
  await p.waitForFunction(() => !window.S88Surface.mapped &&
    /flute/i.test(window.S88.song.tracks[3].name));
  assert(await p.evaluate(() => window.S88C.ran.some(x =>
    x.id === 'library.use' && x.args.id === 'patches:flute-model' && x.args.t === 3)));

  await graph(p, 'go.back');
  await locked(p);
  await graph(p, 'go.all');
  await rest(p);
  assert.equal((await graph(p, 'go.where')).at, 'lib');
  await graph(p, 'go.zoom', { by: 2 });
  await rest(p);
  const here = p.url();
  await graph(p, 'go.song');
  await map.waitFor({ state: 'detached' });
  await p.goBack();
  await p.waitForURL(here);
  await rest(p);
  await p.evaluate(() => window.S88Surface.atlas.go('song', { now: true, share: .55 }));
  await graph(p, 'go.zoom', { by: 2.3 });
  await p.waitForFunction(() => !window.S88Surface.mapped);
  await graph(p, 'go.to', { address: '#map/manual.first-song' });
  // (a chapter is a place of its own, with one heading, and Back is the map)
  await p.locator('.words.page h2').first().waitFor();
  assert.equal(await map.count(), 0);
  await graph(p, 'go.to', { address: '#map/in/lib%2Fgenres%2Fgenre%3Ahouse' });
  await map.locator('.sv').getByText('Beat', { exact: true }).first().waitFor();
  const sheet = await map.locator('.sv').innerText();
  assert.doesNotMatch(sheet, /PATCH:|KIT:|\bDOR\b/);
  for (const word of ['Dorian', 'Kit', 'Club kit', 'Sounds', 'Sub bass', 'Open hat'])
    assert(sheet.includes(word), word);
  assert(!await p.evaluate(() => window.S88C.ran.some(x =>
    x.id === 'library.use' && x.args.id === 'genre:house')));
  const studio = 'lib/studios/studio:acid';
  await graph(p, 'go.to', { address: '#map/at/' + encodeURIComponent(studio) });
  await p.waitForFunction(id => window.S88Surface.atlas?.chosen === id, studio);
  await rest(p);
  await plane.focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => window.S88Surface.room?.id === 'studio:acid');
  await map.waitFor({ state: 'detached' });
  await p.goBack();
  await rest(p);
  assert.equal((await graph(p, 'go.where')).at, studio);
  await context.close();
  assert.deepEqual(errors, []);
}

const browser = await chromium.launch();
try {
  await check(browser, { width: 390, height: 844 });
  await check(browser, { width: 1280, height: 800 });
  console.log('song map: ok');
} finally {
  await browser.close();
}
process.exit();
