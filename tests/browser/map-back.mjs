// node tests/browser/map-back.mjs
// Whatever is opened on the map, and however, closed again it leaves the map as it was. And what was open is open there again when the page is loaded again, by its address and as the last thing that was open.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch();
try {
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), errors = [];
  // (each address that the page writes for itself)
  await p.addInitScript(() => {
    window.written = [];
    for (const how of ['pushState', 'replaceState']) {
      const real = history[how];
      history[how] = function (state, title, url) { if (url != null) window.written.push(decodeURIComponent(String(url))); return real.apply(this, arguments); };
    }
  });
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  const whole = async () => {
    await p.waitForFunction(() => window.S88Surface?.whole);
    await p.waitForTimeout(2500);
  };
  const where = () => p.evaluate(() => ({ ...S88App.nav.where(), hash: decodeURIComponent(location.hash), front: S88Surface.app.state.front, chosen: S88Surface.app.chosen }));
  await p.goto(home('#map').replace(/[?&]demo=river/, ''));
  await whole();
  const thing = await p.evaluate(async () => {
    const l = await S88Surface.page.data?.find?.('bass') || [];
    return l[0]?.id || '';
  });
  const entry = thing || await p.evaluate(async () => (await S88App.nav.places('bass')).find(q => /^lib\/sounds/.test(q.id))?.id);
  assert(entry, 'a sound of the library');

  // ---- a thing of the library, by its address, in a page that has not read the library yet
  for (const way of ['in', 'at']) {
    const hash = `#map/${way}/${encodeURIComponent(entry)}`;
    await p.goto('about:blank');
    await p.goto(home('#song').replace('#song', '').replace(/[?&]demo=river/, '') + hash);
    await whole();
    const now = await where();
    assert(now.hash.includes(entry), `${way}: the address stays: ${now.hash}`);
    const other = (await p.evaluate(() => window.written)).filter(u => !u.includes(entry));
    assert.deepEqual(other, [], `${way}: and no other is written while the library is read`);
    assert.equal(now.at, entry, `${way}: and it is gone to`);
    assert.equal(now.front === entry, way === 'in', `${way}: ${now.front}`);
  }

  // ---- opened by a command, by a key or as a room, and closed: the eye is where it was
  await p.goto('about:blank');
  await p.goto(home('#map').replace(/[?&]demo=river/, ''));
  await whole();
  const eye = () => p.evaluate(() => { const v = [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map.view; return [v.x, v.y, v.z]; });
  const ways = { 'by a command': () => p.evaluate(() => S88App.nav.open('t1.sound')), 'the whole mix': () => p.evaluate(() => S88App.nav.open('mix')),
    'by the key to find': () => p.keyboard.press('/'), 'a room': () => p.evaluate(() => { S88Surface.visit('room:recording/in'); }) };
  const before = await eye();
  for (const [way, open] of Object.entries(ways)) {
    await open();
    await p.waitForFunction(() => S88Surface.app.state.front);
    await p.waitForTimeout(900);
    await p.evaluate(() => S88C.exec('go.close'));
    await p.waitForFunction(() => !S88Surface.app.state.front);
    await p.waitForTimeout(1000);
    const after = await eye();
    assert(after.every((v, i) => Math.abs(v - before[i]) <= Math.abs(before[i]) * .001 + 1e-6), `${way}: ${before} and then ${after}`);
  }

  // ---- an editor that was opened on the map, and a folder of the map
  await p.evaluate(() => { S88App.nav.shell('map'); S88App.nav.open('t1.notes'); });
  await p.waitForTimeout(1500);
  const was = await where();
  assert.match(was.view, /map/);
  assert.equal(was.front, 't1.notes');
  await p.reload();
  await whole();
  const now = await where();
  assert.deepEqual([now.view, now.front, now.hash], [was.view, was.front, was.hash], 'the notes are open on the map again');
  await p.evaluate(() => S88App.nav.back());
  await p.waitForTimeout(900);
  assert.match((await where()).view, /map/, 'and the way back is to the map');
  await p.evaluate(() => S88App.nav.shell('classic'));
  await p.waitForTimeout(600);
  await p.reload();
  await whole();
  assert.doesNotMatch((await where()).view, /map/, 'who was on the Song view comes back to that');
  assert.deepEqual(errors, []);
  console.log('What was open on the map is open there again');
} finally {
  await browser.close();
}
