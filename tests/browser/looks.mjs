// node tests/browser/looks.mjs
// A room that needs a track to be seen (a rack, a case, a cabinet, an effect with a glass) is looked at and closed, and the song
// is as it was: the same tracks, no step of undo, nothing kept. A key played in it is no change. A control turned is: then the
// track stays, and one undo takes it away. Undo, another track and notes that are recorded, with a room open: the rule is in
// ui/os/doc/store.js.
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
  const KINDS = ['rack:west-208', 'rack:model-d', 'rack:orrery', 'rack:eurorack', 'rack:matrix-cabinet', 'rack:cabinet-15', 'rack:boom', 'rack:wave-cube', 'rack:drone-lab', 'rack:fourth-hand', 'rack:sextant', 'rack:stellate-85', 'lab:buchla-100', 'lab:aquarium', 'lab:moth', 'lab:weather', 'lab:post-office'];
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
  await turn('rack:boom', '[data-rk-node="KICK"][data-rk-param="DECAY"] [tabindex="0"], [data-rk-node="KICK"][data-rk-param="DECAY"][tabindex="0"]');
  await turn('rack:drone-lab', '.dm-key[data-part="The room"]');
  await turn('lab:aquarium', '.aq [data-k=sink]');

  // ---- undo with a rack open is done to the song without it, and the rack is still there
  await p.evaluate(() => { const g = S88Surface.page.g; window.sent = []; const { select } = S88; S88.select = t => { sent.push(t); return select(t); };
    g.U.t = 2; S88App.selectTrack(2); S88C.exec('track.level', { t: 1, value: 0.31 }); });
  const louder = await seen(p);
  await p.evaluate(() => { location.hash = '#rack:cabinet-15/in'; });
  await inside(p, 'rack:cabinet-15');
  await p.evaluate(() => S88C.exec('edit.undo'));
  await p.waitForTimeout(500);
  const under = await p.evaluate(() => ({ own: JSON.stringify(S88Doc.own()), looked: S88Doc.looked(), more: S88.song.tracks.length - S88Doc.own().tracks.length }));
  assert(under.own === was.song && under.looked && under.more === 1, 'undone under a rack');
  await p.evaluate(() => S88C.exec('edit.redo'));
  await close(p);
  same(louder, await seen(p), 'undo and redo with a rack open');
  assert.deepEqual(await p.evaluate(() => [S88State.U.track, S88Surface.page.g.U.t, sent.at(-1)]), [2, 2, 2], 'the track that was chosen is chosen, for the engine too');

  // ---- a room that turns to another track takes nothing of the last one along
  await p.evaluate(() => { S88C.exec('aquarium.use', { t: 1 }); });
  const glass = () => p.evaluate(() => S88.song.tracks.flatMap((t, i) => S88App.inserts(t).some(x => /AQUA/i.test(JSON.stringify(x))) ? [i] : []));
  const has = await glass();
  assert.equal(has.length, 1);
  await p.evaluate(() => { location.hash = '#lab:aquarium/in'; });
  const tank = await inside(p, 'lab:aquarium');
  const more = tank.locator('[data-k=more]:visible');
  if (await more.count()) await more.click();
  for (const name of [(await names(p))[0], (await names(p))[has[0]]]) {
    await tank.locator('[data-k=track]').click();
    await tank.locator('.pl-pop').getByText(name, { exact: true }).first().click();
  }
  assert.deepEqual(await glass(), has, 'only the track it is on has one');
  // (there is nothing to keep, once the page is drawn again)
  await p.locator('[data-k=uselook]').waitFor({ state: 'detached', timeout: 3000 });
  await close(p);
  assert.deepEqual(await glass(), has);
  await p.evaluate(() => { S88C.exec('edit.undo'); S88C.exec('edit.undo'); });

  // ---- a rack is heard with the song, and that is no change
  await p.evaluate(() => { location.hash = '#rack:cabinet-15/in'; });
  await inside(p, 'rack:cabinet-15');
  await p.evaluate(async () => { await S88.start(); S88C.exec('transport.loop'); });
  await p.waitForTimeout(1500);
  await p.locator('.bar [data-k=play]').click(); await p.waitForTimeout(400);
  await p.locator('.bar [data-k=play]').click(); await p.waitForTimeout(400);
  await p.evaluate(() => S88C.exec('transport.stop'));
  assert(await p.evaluate(() => S88Doc.looked()), 'played, it is still only looked at');
  await close(p);
  assert.deepEqual([await names(p), await p.evaluate(() => S88Doc.history.length)], [JSON.parse(was.song).tracks.map(t => t.name), was.undo]);

  // ---- notes just recorded into a rack are waited for, and keep it
  await p.evaluate(() => { location.hash = '#rack:cabinet-15/in'; });
  await inside(p, 'rack:cabinet-15');
  const taken = await p.evaluate(async () => {
    const wait = ms => new Promise(done => setTimeout(done, ms)), t = S88.song.tracks.length - 1;
    await S88.start(); S88C.exec('transport.loop'); S88C.exec('transport.rec');
    for (let i = 0; i < 60 && !(S88.transport.rec && S88.transport.playing); ++i) await wait(50);
    await wait(600);
    const rec = S88.transport.rec, looked = S88Doc.looked();
    S88.liveNoteOn(t, 50, 100); await wait(240); S88.liveNoteOff(t, 50); await wait(20);
    S88Surface.app.run('place.close', { id: 'rack:cabinet-15' });
    await wait(1500); S88C.exec('transport.stop');
    return { notes: S88.song.tracks[t]?.patterns.flatMap(q => q.notes || []).filter(n => n.n === 50).length || 0, undo: S88Doc.history.map(e => e.label), rec, looked };
  });
  assert(taken.rec && taken.looked, 'it records, and is only looked at: ' + JSON.stringify(taken));
  assert(taken.notes > 0, 'the notes and their rack are in the song: ' + JSON.stringify(taken));
  await p.evaluate(() => { if (S88.transport.rec) S88C.exec('transport.rec'); while (S88Doc.canUndo()) S88C.exec('edit.undo'); });
  assert.equal(await p.evaluate(() => S88.song.tracks.length), JSON.parse(was.song).tracks.length);

  // ---- recorded with nothing played: what the engine is not told of (a learned control) is no change
  await p.evaluate(() => { S88C.exec('midi.learn', { at: 'tracks.1.level', cc: 21 }); });
  const learned = await seen(p);
  assert(/midiKnobs/.test(learned.song), 'a control is learned');
  await p.evaluate(() => { location.hash = '#rack:cabinet-15/in'; });
  await inside(p, 'rack:cabinet-15');
  assert(await p.evaluate(async () => {
    const wait = ms => new Promise(done => setTimeout(done, ms));
    S88C.exec('transport.loop'); S88C.exec('transport.rec'); await wait(1500);
    const rec = S88.transport.rec;
    S88Surface.app.run('place.close', { id: 'rack:cabinet-15' }); await wait(800);
    S88C.exec('transport.rec'); S88C.exec('transport.stop'); await wait(300);
    return rec;
  }), 'it records');
  const same2 = await seen(p);
  assert.deepEqual([await names(p), same2.undo], [JSON.parse(learned.song).tracks.map(t => t.name), learned.undo], 'the rack is gone, with no step');
  assert.deepEqual(await p.evaluate(() => S88.song.tracks[1].midiKnobs), JSON.parse(learned.song).tracks[1].midiKnobs, 'and the control is still learned');
  await p.evaluate(() => S88C.exec('edit.undo'));

  // ---- a stage of the Hundred held in: it is heard, and it is in nothing that is saved, undone or done again
  await p.evaluate(() => { S88C.exec('track.level', { t: 1, value: 0.31 }); S88C.exec('edit.undo'); });
  const quiet = await seen(p);
  await p.evaluate(() => { location.hash = '#rack:hundred/in'; });
  const hundred = await inside(p, 'rack:hundred');
  const stage = hundred.locator('[data-rk-stage]').nth(2);
  await stage.scrollIntoViewIfNeeded();
  const spot = await stage.boundingBox();
  await p.mouse.move(spot.x + spot.width / 2, spot.y + spot.height / 2);
  await p.mouse.down();
  await p.waitForTimeout(200);
  const held = () => p.evaluate(() => ({ own: JSON.stringify(S88Doc.own()), looked: S88Doc.looked() }));
  assert(await stage.evaluate(e => e.classList.contains('is-in')), 'the stage is in');
  const one = await held();
  assert(one.own === quiet.song && one.looked, 'the song to save is without the rack while a stage is held');
  assert.equal(await p.evaluate(() => { S88C.exec('edit.redo'); return S88.song.tracks[1].level; }), 0.31, 'done again under it');
  await p.waitForTimeout(300);
  assert((await held()).looked, 'and the rack is still only looked at');
  await p.mouse.up();
  await p.waitForTimeout(200);
  await p.evaluate(() => S88C.exec('edit.undo'));
  await close(p);
  same(quiet, await seen(p), 'a stage held in');
  await p.evaluate(() => { S88C.exec('edit.redo'); S88C.exec('edit.undo'); S88Doc.clearHistory(); });
  was.undo = 0;

  // ---- a module moved while a stage is held in: only the move is in the song
  await p.evaluate(() => { location.hash = '#rack:hundred/in'; });
  const again = await inside(p, 'rack:hundred');
  // (looked at, it is on the last track)
  const design = () => p.evaluate(() => { const d = S88Doc.own().micro.at(-1); return JSON.stringify([d.graph, d.wave]); });
  const shift = () => p.evaluate(() => {
    const t = S88.song.tracks.length - 1, { mod } = S88.song.micro.at(-1).graph.nodes.find(n => n.mod);
    return S88C.exec('rack.move', { name: mod, row: 2 }, { at: { track: t } });
  });
  assert.notEqual(await shift(), false, 'it moves');
  const plain = await design();
  await p.evaluate(() => S88C.exec('edit.undo'));
  const plunger = again.locator('[data-rk-stage]').nth(2);
  await plunger.scrollIntoViewIfNeeded();
  const at = await plunger.boundingBox();
  await p.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await p.mouse.down();
  await p.waitForTimeout(200);
  const heard = () => p.evaluate(() => JSON.stringify(S88.song.micro.at(-1).graph));
  await shift();
  assert.equal(await design(), plain, 'moved with a stage held in, the design is as if none were');
  assert.notEqual(await heard(), JSON.stringify(JSON.parse(plain)[0]), 'and the stage is still held');
  await p.mouse.up();
  await p.waitForTimeout(200);
  assert.equal(await heard(), JSON.stringify(JSON.parse(plain)[0]), 'let go, only the move is there');
  await close(p);
  await p.evaluate(() => { S88C.exec('edit.undo'); S88Doc.clearHistory(); });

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
