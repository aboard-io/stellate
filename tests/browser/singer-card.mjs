// THE SINGER's card on the page: when it does not come the page says that somebody else sings, and can fetch it again; and
// the engines that render apart from the playing one (film, decks, an effect's picture) are given the same card.
//   S88_ENGINE_DIR=build/wasm node tests/browser/run.mjs singer-card
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';
import { whole } from './room.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' }), errors = [];
  page.on('pageerror', e => errors.push(String(e.stack)));
  let gone = true;
  let his = 0;
  page.on('request', r => { his += r.url().endsWith('/singer-tenor.bin'); });
  await page.route('**/cards/singer-soprano.bin', r => gone ? r.fulfill({ status: 404, body: '' }) : r.continue());
  await page.goto(site); // (an empty song: in the demo she sings)
  await whole(page);
  assert.equal(await page.evaluate(async () => { await S88Web.banks(); return S88.singerCards[0]; }), undefined, 'no song has her: her card is not fetched');

  // a track of hers, its sound open
  await page.evaluate(async () => {
    const notes = [{ s: 0, n: 64, l: 16, v: 100, w: 'la' }];
    const op = S88.op({ type: 'VOICE', ...S88.SINGER_DEFAULTS });
    const track = S88.newTrack(0, { name: 'HER', mode: 1, patch: S88.patch({ name: 'HER', ops: [op] }), patterns: [{ name: 'A', len: 16, notes }] });
    const song = S88.initSong(1);
    song.tracks = [track];
    S88C.exec('song.load', { song, fresh: true });
    S88App.U.track = 0;
  });
  await page.evaluate(() => { const g = S88Surface.page.g; g.U.t = 0; g.U.tab = 'sound'; g.U.shut = false; g.paint(); });
  const line = page.locator('[data-k="vocal.her"]').first();
  await line.waitFor({ timeout: 30000 });
  await page.waitForFunction(() => S88.singerCards[0]?.state === 'missing', null, { timeout: 30000 }); // (the song asked for it just now)
  await line.filter({ hasText: /did not load/ }).waitFor({ timeout: 10000 });
  assert.equal((await page.evaluate(() => S88.call('singer'))).cards.length, 0);

  gone = false;
  await page.evaluate(() => document.querySelector('.s88-start')?.close()); // (what a first visit is asked)
  await page.locator('[data-k="vocal.load"]').first().click();
  await page.waitForFunction(() => S88.singerCards[0].state === 'in', null, { timeout: 30000 });
  await line.waitFor({ state: 'detached', timeout: 10000 });
  assert.deepEqual(await page.evaluate(async () => { const { cards, tracks } = await S88.call('singer'); return { cards, tracks }; }), { cards: [0], tracks: [0] });

  const apart = await page.evaluate(async () => {
    const e = await S88Web.offline(48000);
    e.call('setSong', S88.songForEngine());
    const { cards, tracks } = e.call('singer');
    return { cards, tracks };
  });
  assert.deepEqual(apart, { cards: [0], tracks: [0] }, 'a film and a deck have her too');

  // two of her are hers as well (docs/SINGER.md, Groups), and nothing is said
  await page.evaluate(() => S88C.exec('voice.singers', { value: 2 }));
  const two = await page.evaluate(async () => {
    const e = await S88Web.offline(48000);
    e.call('setSong', S88.songForEngine());
    return e.call('singer').tracks;
  });
  assert.deepEqual(two, [0], 'a group is sung by her card');
  assert.equal(await line.count(), 0);

  // the man's card is fetched when a song first has him, and once
  assert.equal(his, 0, 'nobody asked for him');
  await page.evaluate(() => { S88C.exec('voice.singers', { value: 1 }); S88C.exec('voice.singer', { value: 3 }); });
  await page.waitForFunction(() => S88.singerCards[3]?.state === 'in', null, { timeout: 30000 });
  await page.waitForFunction(async () => (await S88.call('singer')).cards.join() === '3');
  assert.deepEqual(await page.evaluate(async () => { const { cards, singers } = await S88.call('singer'); return { cards, singers }; }), { cards: [3], singers: [[3]] });
  await line.waitFor({ state: 'detached', timeout: 10000 });
  const both = await page.evaluate(async () => (await S88Web.exportRoms()).cards.map(c => c.name).filter(n => n.startsWith('singer')).sort());
  assert.deepEqual(both, ['singer-tenor'], 'an export only needs the current singer');
  assert.equal(his, 1, 'fetched once');
  assert.deepEqual(errors, []);
  console.log('Her card: missed, fetched again, and in every engine; his when he sings');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/singer-card.png` });
} finally { await browser.close(); }
