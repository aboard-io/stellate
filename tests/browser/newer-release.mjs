// A page that is open while a newer release comes to its site runs nothing of it (ui/later.js): Chords is opened, there is a notice with
// Reload and no fault, the song goes on, and after Reload the new release has the same song and place. From ui/, and from the built version
// (dist/web, or BUILT=DIR), where a room and what a script asks for are held to it too.   node tests/browser/newer-release.mjs   ONLY=ui or built
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, root, serve } from './site.mjs';
import { hash } from '../../tools/later.mjs';

const { ONLY = '', BUILT = join(root, 'dist/web'), S88_ENGINE_DIR: ENGINE = '' } = process.env, FILE = 'room-harmony.js', MORE = '\nwindow.S88Newer = true;\n', NEXT = '2222222222222222';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
async function one(name, dir) {
  const txt = join(dir, 'build.txt'), was = existsSync(txt) ? readFileSync(txt, 'utf8').split('\n')[0] : '';
  // now: the release that came. edited: a file somebody is at work on. parts: whether the parts that wait can be had (when they
  // cannot, each is asked for by itself as it is used, long after the start)
  let now = false, edited = false, parts = !was;
  const site = await serve(dir, (path, data) => {
    if (ENGINE && /^[\\/]s88engine\.(js|wasm)$/.test(path)) return readFileSync(join(root, ENGINE, path));
    if (/parts-\w+\.js$/.test(path)) return parts ? data : Buffer.from('');
    if ((now || edited) && path.endsWith(FILE)) return Buffer.from(data + MORE);
    if (now && !was && path.endsWith('later-index.js')) return Buffer.from(data.toString().replace(new RegExp(`(\\["${FILE}",")\\w+`), (_, a) => a + hash(readFileSync(join(dir, FILE), 'utf8') + MORE)));
    return now && was && /\.html$|[\\/]$|build\.txt$/.test(path) ? Buffer.from(data.toString().replaceAll(was, NEXT)) : data;
  });
  const start = async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'block' }), errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(site + '?demo=river#song'); await page.waitForFunction(() => window.S88Surface?.whole); return { page, errors };
  };
  // (that the parts did not come is told, and is not what this is about)
  const seen = page => page.evaluate(() => ({ ran: !!window.S88Newer, faults: S88Faults.list.filter(f => !/the parts of the page that wait/.test(f)), notice: document.querySelectorAll('.say.newer').length, playing: S88App.playing() }));
  if (!was) { // somebody at work in ui/, who has not written the index again
    edited = true; const { page } = await start(); await page.evaluate(() => { location.hash = '#chords'; }); await page.waitForFunction(() => window.S88Newer); assert.deepEqual(await seen(page), { ran: true, faults: [], notice: 0, playing: false }); await page.close(); edited = false;
  }
  const { page, errors } = await start();
  await page.evaluate(async () => { await S88C.exec('song.name', { value: 'BEFORE IT CAME' }); history.replaceState(null, '', location.pathname); await S88C.exec('transport.play'); });
  now = true; await page.evaluate(() => { location.hash = '#chords'; });
  await page.locator('.say.newer').waitFor(); await page.waitForTimeout(500);
  assert.deepEqual(await seen(page), { ran: false, faults: [], notice: 1, playing: true }, 'a notice, no fault, and it plays on'); assert.deepEqual(errors, []);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + name + '.png' });
  if (was) {
    // (put away, it is there again when something is wanted that cannot be had)
    await page.locator('.say.newer span').click(); assert.equal(await page.locator('.say.newer').count(), 0); await page.waitForTimeout(3100);
    await page.evaluate(() => { location.hash = '#lab:weather/in'; }); await page.locator('.say.newer').waitFor(); await page.waitForTimeout(500);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('iframe')].filter(f => f.contentWindow.S88RoomHost).length), 0, 'the room is not half there');
    for (const what of ["fetch('spl/scores/schubert-impromptu-gb.spl?again')", 'new AudioContext().audioWorklet.addModule("clockin.js?again")', "S88Rooms.need('kit/kit.css?again')"]) assert.equal(await page.evaluate(js => (0, eval)(js).then(() => 'it came', e => e.newer), what), true, what);
    assert.deepEqual((await seen(page)).faults, []); await page.evaluate(() => { location.hash = '#chords'; });
  }
  parts = true; const place = await page.evaluate(() => location.hash);
  await Promise.all([page.waitForNavigation(), page.locator('.say.newer button').click()]); await page.waitForFunction(() => window.S88Surface?.whole); await page.waitForFunction(() => document.querySelector('.r-harmony')?.children.length > 1);
  const after = await page.evaluate(() => [S88.song.name, location.hash, document.querySelectorAll('.say.newer').length, S88Faults.list.filter(f => !/the parts of the page that wait/.test(f)).length, document.documentElement.dataset.build]);
  assert.deepEqual(after, ['BEFORE IT CAME', place, 0, 0, was ? NEXT : 'dev'], 'the same song and place, in the new release'); if (!was) assert.equal((await seen(page)).ran, true);
  await page.close(); console.log(name + ': a newer release behind an open page');
}
try { if (ONLY !== 'built') await one('ui', join(root, 'ui')); if (ONLY !== 'ui') await one('built', BUILT); } finally { await browser.close(); }
