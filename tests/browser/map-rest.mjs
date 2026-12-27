// node tests/browser/map-rest.mjs
// What is done while the song plays, counted: a lane that moves a setting leaves the song alone and makes nothing on the page again, only the
// control of that setting follows it; and the map draws while it is seen, and not behind the Song view or under an open editor.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
try {
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.waitForTimeout(1500);
  /** so many frames of the page: how often all of it was made again, what of the song view was put in, and what the map drew */
  const count = frames => p.evaluate(async frames => {
    const { g } = S88Surface.page, was = g.tick, edits = [], drawn = window.map?.stats.frames;
    const hear = (why, ops, recorded, more) => edits.push(!!more?.played);
    S88Doc.listeners.push(hear);
    let made = 0;
    const watch = new MutationObserver(l => l.forEach(q => { made += [...q.addedNodes].filter(e => e.matches?.('.surface, .surface *')).length; }));
    watch.observe(document.querySelector('#daw'), { subtree: true, childList: true });
    for (let i = 0; i < frames; ++i) await new Promise(requestAnimationFrame);
    watch.disconnect();
    S88Doc.listeners.splice(S88Doc.listeners.indexOf(hear), 1);
    return { repaints: g.tick - was, made, edits: edits.filter(Boolean).length, playing: g.playing(), drew: window.map ? window.map.stats.frames - drawn : 0 };
  }, frames);

  // ---- the master's volume goes up and down over the song, which is a setting in the song itself
  await p.evaluate(() => {
    const points = Array.from({ length: 65 }, (_, i) => ({ bar: i / 4, val: i % 2 ? .9 : .3, curve: 'LINEAR' }));
    S88C.exec('auto.add', { module: 'master', param: 'master', label: 'Master', points });
    S88Surface.page.g.TR.openBus('master');
  });
  await p.waitForTimeout(800);
  const knob = () => p.evaluate(() => document.querySelector('[data-k="master"]')?.getAttribute('aria-valuenow'));
  await p.evaluate(() => S88Surface.page.g.play());
  await p.waitForFunction(() => S88Surface.page.g.barNow() > .1);
  await p.waitForTimeout(400);
  const song = await count(60), before = await knob();
  assert(song.playing && song.edits === 0, 'the engine moves it, and the song stays as it is: ' + JSON.stringify(song));
  assert(song.repaints <= 1 && song.made < 200, 'and nothing is made again for it: ' + JSON.stringify(song));
  await p.waitForTimeout(300);
  assert.notEqual(await knob(), before, 'the control of what is moved goes with it');

  // ---- the map
  await p.evaluate(() => S88App.nav.shell('map'));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { window.map = [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map; });
  const seen = await count(60);
  // (at every frame of 60 a second: every other one of a fast screen's)
  assert(seen.drew > 20, 'the map draws while the song plays: ' + JSON.stringify(seen));
  assert(seen.repaints <= 1, 'and is not made again: ' + JSON.stringify(seen));
  await p.evaluate(() => S88App.nav.open('t1.sound'));
  await p.waitForTimeout(1000);
  const under = await count(60);
  assert(under.drew <= 1, 'under an open editor it rests: ' + JSON.stringify(under));
  await p.evaluate(() => S88App.nav.shell('classic'));
  await p.waitForTimeout(1000);
  const behind = await count(60);
  assert(behind.drew <= 1, 'behind the Song view it rests: ' + JSON.stringify(behind));

  // ---- and it is there again, with what has changed meanwhile
  await p.evaluate(() => { S88C.exec('track.mute', { t: 1 }); S88App.nav.shell('map'); });
  await p.waitForTimeout(700);
  assert((await count(30)).drew > 10, 'it draws again when it is seen');

  // ---- stopped, all is as a hand had it, and painted once more
  const level = await p.evaluate(async () => {
    S88Surface.page.g.play();
    await new Promise(r => setTimeout(r, 400));
    return S88.song.master;
  });
  assert.equal(level, await p.evaluate(() => S88.song.master));
  assert.deepEqual(errors, []);
  console.log('Nothing is made again while the song plays, and a map that is not seen rests', JSON.stringify({ song, seen, under, behind }));
} finally {
  await browser.close();
}
