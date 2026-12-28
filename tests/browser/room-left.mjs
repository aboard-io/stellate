// Each way out of a room, by ear: a room sounds only while it is seen. What stands beside it (the browser, Settings, a comment)
// leaves it seen, sounding and in the address. What is opened in its place, Close, Escape, and the Song and Map buttons end it.
import assert from 'node:assert/strict';
import path from 'node:path';
import { chromium, root } from './site.mjs';
import { room as opened } from './room.mjs';

const ROOM = 'studio:rhythm-pulse', errors = [];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const DESK = { viewport: { width: 1280, height: 860 } }, PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

/** a page in a room that is heard. All that any of its frames sends to the speakers goes by an ear first */
async function inRoom(how) {
  const context = await browser.newContext(how);
  await context.addInitScript(() => {
    const join = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (!(to instanceof AudioDestinationNode)) return join.call(this, to, ...rest);
      const c = to.context;
      if (!c.ear) { c.ear = new AnalyserNode(c, { fftSize: 8192 }); (window.top.EARS ||= []).push(c.ear); }
      join.call(this, c.ear);
      return join.call(this, to, ...rest);
    };
  });
  const p = await opened(context, ROOM, { errors });
  await start(p);
  return p;
}
async function start(p) {
  await p.waitForFunction(() => window.S88LessonRoom?.kernel?.S88.libraryLoaded, null, { timeout: 60000 });
  await p.page.waitForTimeout(600);
  const play = p.locator('.lr button:visible', { hasText: /^Play( it)?$/ });
  if (await play.count()) await play.click();
  await heard(p, 'a lesson that has begun');
}
/** the loudest there is in the next SECONDS. (A sound that has just been let go rings for a moment, so silence is waited for) */
const loud = (page, seconds = 0.8) => page.evaluate(async s => {
  let most = 0;
  const x = new Float32Array(8192), at = (window.EARS || []).map(e => e.context.currentTime);
  for (const end = performance.now() + s * 1000; performance.now() < end;) {
    await new Promise(go => setTimeout(go, 60));
    (window.EARS || []).forEach((e, i) => {
      if (e.context.state !== 'running' || e.context.currentTime === at[i]) return;
      e.getFloatTimeDomainData(x);
      for (const v of x) most = Math.max(most, Math.abs(v));
    });
  }
  return most;
}, seconds);
async function heard(p, when) {
  for (let i = 0; i < 12; ++i) if (await loud(p.page) > 0.01) return;
  assert.fail(when + ': nothing is heard');
}
async function silent(p, when) {
  let most = 0;
  for (let i = 0; i < 5; ++i) if ((most = await loud(p.page)) < 0.001) return;
  assert.fail(`${when}: it goes on sounding, at ${most}`);
}
const state = page => page.evaluate(() => {
  const room = document.querySelector('.room'), r = room?.getBoundingClientRect(), up = r && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return { rooms: document.querySelectorAll('.room').length, seen: !!room?.contains(up), hash: decodeURIComponent(location.hash) };
});
/** the room is there as it was */
async function stays(p, when) {
  await p.page.waitForTimeout(500);
  const now = await state(p.page);
  assert.deepEqual([now.rooms, now.seen, now.hash.split('@')[0]], [1, true, `#${ROOM}/in`], when);
  await heard(p, when);
}
/** it is gone, and nothing of it is heard */
async function gone(p, when) {
  await p.page.waitForFunction(id => !location.hash.includes(id) && !document.querySelector(`.room iframe[src$="${id}"]`), ROOM, { timeout: 8000 })
    .catch(async () => assert.fail(when + ': it is still there: ' + JSON.stringify(await state(p.page))));
  await silent(p, when);
}
async function again(p) { await p.enter(ROOM); await start(p); }

let p = await inRoom(DESK), { page } = p;
await stays(p, 'open');
// ---- beside it
await page.mouse.click(5, 855);
await stays(p, 'an empty part of the browser is pressed');
await page.locator('.finder input').first().click();
await page.keyboard.type('bass');
await stays(p, 'a word is written in the browser');
await page.locator('#daw [data-in=bar] [data-k=song]').click();
await page.getByRole('menuitem', { name: 'Settings' }).click();
await page.getByRole('menu', { name: 'Settings' }).waitFor();
await stays(p, 'Settings are open');
await page.keyboard.press('Escape');
await stays(p, 'Settings are put away');
await page.locator('.fb [data-k=feedback]').last().click();
await page.locator('.fb-strip [data-k=feedback-whole]').click();
await page.locator('.fb-sheet textarea').fill('A comment');
await stays(p, 'a comment is written');
await page.keyboard.press('Escape');
await stays(p, 'the comment is put away');
await page.evaluate(() => window.S88C.exec('go.side'));
await stays(p, 'the browser is put away');
await page.evaluate(() => window.S88C.exec('go.side'));
await stays(p, 'the browser comes back');
await page.mouse.click(5, 855);
await page.setViewportSize({ width: 700, height: 860 });
await stays(p, 'the window is made narrow');
await page.setViewportSize(DESK.viewport);
await stays(p, 'and wide again');
console.log('ok beside');

// ---- away from it
await page.mouse.click(5, 855);
await p.out();
await gone(p, 'Close, with the hand in the browser');
await again(p);
await page.locator('.room iframe').focus();
await page.keyboard.press('Escape');
await gone(p, 'Escape');
for (const view of ['classic', 'map']) {
  if (view === 'classic') await again(p); else { await page.evaluate(() => window.S88C.exec('go.shell', { name: 'classic' })); await again(p); }
  await page.mouse.click(5, 855);
  await page.locator(`#daw [data-in=bar] [data-k$=":${view}"]`).click();
  await gone(p, 'the button ' + view);
}
await page.evaluate(() => window.S88C.exec('go.shell', { name: 'classic' }));
for (const [id, name] of [['manual.acid', 'a chapter'], ['song:acid-line', 'a song']]) {
  await again(p);
  await page.locator('.finder input').first().fill('acid line');
  await page.locator(`.finder [data-id="${id}"]`).click();
  await page.locator('.finder').getByRole('button', { name: 'Open', exact: true }).click();
  await gone(p, name + ' is opened from the browser');
  if (await page.locator('.room').count()) await page.keyboard.press('Escape');
}
/** what the menu of the song has */
const ofMenu = async name => {
  await page.locator('#daw [data-in=bar] [data-k=song]').click();
  await page.getByRole('menuitem', { name }).click();
};
const FILES = [path.join(root, 'ui/songs/river.json'), path.join(root, 'ui/notebook/midi/BWV-827.mid')];
for (const file of ['', ...FILES]) {
  await again(p);
  const was = await page.evaluate(() => window.S88.song.id), what = file ? 'the file ' + path.basename(file) : 'a new song';
  if (file) {
    const chooser = page.waitForEvent('filechooser');
    await ofMenu(/^Open a file/);
    await (await chooser).setFiles(file);
  } else await ofMenu(/^New song/);
  await page.waitForFunction(id => window.S88.song.id !== id, was);
  await gone(p, what + ' is opened');
  assert(!(await state(page)).rooms && await page.locator('#daw [data-in=main] .arr').isVisible(), what + ' is seen');
  if (/mid$/.test(file)) await page.locator('[data-k=nfok]').click();
}
assert(await page.locator('#daw [data-in=main] .arr').isVisible(), 'the song that was opened is seen');
for (const other of ['manual.first-song', 'room:score']) {
  await again(p);
  await page.evaluate(id => window.S88Surface.visit(id), other);
  await gone(p, other + ' is opened');
}
console.log('ok away');

// ---- on the map, and on a phone, the browser takes the whole window
await page.evaluate(() => window.S88C.exec('go.shell', { name: 'map' }));
await again(p);
await stays(p, 'on the map');
await page.evaluate(() => window.S88App.nav.library('sounds'));
await gone(p, 'the browser is opened on the map');
await page.context().close();
p = await inRoom(PHONE);
await stays(p, 'on a phone');
await p.page.evaluate(() => window.S88App.nav.library('sounds'));
await gone(p, 'the browser is opened on a phone');
await again(p);
await p.out();
await gone(p, 'Close, on a phone');
assert.deepEqual(errors, []);
await browser.close();
console.log('ok map and phone');
