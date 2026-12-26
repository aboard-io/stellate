// node tests/browser/looks.mjs
// A room that needs a track to be seen (a rack, a case, a cabinet, an effect with a glass) is looked at and closed, and the song
// is as it was: the same tracks, no step of undo, nothing kept. A key played in it is no change. A control turned is: then the
// track stays, and one undo takes it away.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [], bad = [];
const open = async hash => {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 400)));
  await p.goto(home(hash));
  await p.waitForFunction(() => window.S88Surface?.whole);
  await p.waitForTimeout(700);
  return p;
};
/** all that must be as it was: the song, the steps, the track that is chosen, and the song that is kept for the next visit */
const seen = p => p.evaluate(async () => {
  await new Promise(done => setTimeout(done, 700));
  const D = S88Doc, kept = await S88KeptSong.get();
  return { song: JSON.stringify(S88.song), undo: D.history.length, redo: D.future.length, can: D.canUndo(), t: S88Surface.page.g.U.t,
    // (it is kept every half minute, whatever has been done)
    kept: !kept || kept.tracks.length === D.own().tracks.length };
});
const names = p => p.evaluate(() => S88.song.tracks.map(t => t.name));
/** the room is there, with what it took: its frame */
const inside = async (p, id) => {
  await p.waitForFunction(id => S88Surface.app.state.front === id, id, { timeout: 20000 });
  const frame = await (await p.waitForSelector('.room iframe')).contentFrame();
  await frame.waitForSelector('.rk-case, #room > .pl:not(.wait)', { timeout: 30000 });
  await p.waitForTimeout(400);
  return frame;
};
const close = async p => {
  await p.locator('button[aria-label^="Close"]:visible').first().click();
  await p.locator('.room').waitFor({ state: 'detached' });
  await p.waitForTimeout(300);
};
const same = (was, now, what) => {
  const l = Object.keys(was).filter(k => was[k] !== now[k]);
  if (l.length) bad.push(what + ': ' + l.map(k => k === 'song' ? k : `${k} ${was[k]} > ${now[k]}`).join(', '));
};

try {
  // ---- one of each kind, by its address, from the map and from the song
  const KINDS = ['rack:west-208', 'rack:model-d', 'rack:orrery', 'rack:eurorack', 'rack:matrix-cabinet', 'rack:cabinet-15', 'lab:buchla-100', 'lab:aquarium', 'lab:moth', 'lab:weather', 'lab:post-office'];
  for (const from of ['#map', '#song']) {
    const p = await open(from);
    for (const id of KINDS) {
      const was = await seen(p);
      await p.evaluate(id => { location.hash = `#${id}/in`; }, id);
      const room = await inside(p, id);
      if (id.startsWith('rack:')) assert((await names(p)).length > JSON.parse(was.song).tracks.length, id + ' has a track to be heard on');
      assert.equal(await p.evaluate(() => S88Doc.canUndo()), was.can, id + ': there is nothing more to undo');
      const key = room.locator('[data-rk-key]').first();
      if (await key.count()) await key.press('Enter', { delay: 80 });
      await close(p);
      same(was, await seen(p), `${from}, ${id}`);
    }
    await p.close();
  }

  // ---- by a press on the map, by the key that finds, and by a command
  const p = await open('#map'), id = 'rack:model-d', was = await seen(p);
  await p.evaluate(id => { [...S88Surface.app.stage.frames.values()].find(f => f.view === 'map').body.map.go(id, { share: 0.4 }); }, id);
  await p.waitForTimeout(1500);
  await p.mouse.click(720, 470);
  await inside(p, id); await close(p);
  same(was, await seen(p), 'by a press');

  await p.keyboard.press('/');
  await p.keyboard.type('model d');
  await p.locator(`.finder [data-id="${id}"]`).first().click();
  await p.waitForTimeout(600);
  if (!await p.locator('.room').count()) await p.locator('.finder').getByRole('button', { name: /^Open/ }).first().click();
  await inside(p, id); await close(p);
  same(was, await seen(p), 'by the key that finds');

  await p.evaluate(id => S88C.exec('go.to', { address: `#${id}/in` }), id);
  await inside(p, id); await close(p);
  same(was, await seen(p), 'by a command');

  // ---- one control turned: the track stays, and one undo takes it away
  const turn = async (id, knob) => {
    await p.evaluate(id => { location.hash = `#${id}/in`; }, id);
    const room = await inside(p, id);
    await room.locator(knob).first().focus();
    await p.keyboard.press('ArrowUp');
    await close(p);
    const now = await seen(p);
    assert.equal(now.undo, was.undo + 1, id + ': turned, it is one step');
    assert.notEqual(now.song, was.song, id + ': turned, it stays');
    await p.evaluate(() => S88C.exec('edit.undo'));
    assert.equal(await p.evaluate(() => JSON.stringify(S88.song)), was.song, id + ': one undo takes it away');
  };
  await turn('rack:cabinet-15', '[data-rk-node][data-rk-param]');
  await turn('rack:west-208', '[data-rk-node][data-rk-param]');
  await turn('lab:aquarium', '.aq [data-k=sink]');

  // ---- and Use, beside the name of the room
  await p.evaluate(id => { location.hash = `#${id}/in`; }, id);
  await inside(p, id);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/looks-use.png` });
  await p.locator('[data-k=uselook]').click();
  // (used, there is nothing more to press)
  await p.locator('[data-k=uselook]').waitFor({ state: 'detached', timeout: 3000 });
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/looks-used.png` });
  await close(p);
  assert.equal((await seen(p)).undo, was.undo + 1, 'used, it stays');
  assert.deepEqual(bad, []);
  assert.deepEqual(errors, []);
  console.log('looks: a room looked at leaves the song as it was, and a change in it keeps its track');
} finally { await browser.close(); }
