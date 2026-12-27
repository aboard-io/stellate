import assert from 'node:assert/strict';
// The film that follows the music's sections: a scene for each, worked out from the song, with what a hand changed over it, a New School patch on a
// picture kept by its track wherever the track goes, and all of it there after a reload. By the video's own actions (ui/kit/video.js).
import { chromium, home } from './site.mjs';
import { whole } from './room.mjs';
const browser = await chromium.launch();
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const ready = () => page.evaluate(async () => { const g = window.S88Surface.page.g; g.U.tab = 'video'; g.paint(); await g.X.videoReady(); });
  await page.goto(home()); await whole(page); await ready();
  const state = () => page.evaluate(() => {
    const s = window.S88.song, p = window.S88Video.project();
    return { linked: window.S88App.film.linked(s), count: s.sections.length, scenes: p.scenes.map(x => [x.name, x.bars, x.bg, x.objects[0]?.patch]), errors: window.S88Doc.errors };
  });
  const edit = (op, opts = {}) => page.evaluate(([op, opts]) => window.S88Video.act({ do: 'video_' + op, ...opts }), [op, opts]);
  const a = await state();
  assert.equal(a.linked, true, JSON.stringify(a.errors));
  assert.equal(a.scenes.length, a.count);
  await edit('scene_set', { field: 'bg', value: '#fe1234' });
  await edit('repeat');
  let b = await state();
  assert.equal(b.count, a.count + 1);
  assert.equal(b.scenes[0][2], '#fe1234');
  assert.equal(b.scenes[1][2], '#fe1234', 'the copy has what was changed');
  await edit('scene_set', { field: 'bg', value: '#ffffff' });
  await edit('scene_bars', { bars: 7 });
  b = await state();
  assert.equal(b.scenes[1][1], 7);
  assert.equal(b.scenes[1][2], '#ffffff');
  assert.equal(b.scenes[0][2], '#fe1234');
  await page.evaluate(() => { const o = window.S88Video.project().scenes[1].objects[0]; window.S88Video.act({ do: 'video_thing_set', id: o.id, field: 'patch', value: [{ track: 0, signal: 'FALL', port: 'SCAN', amount: 55 }, { track: 0, signal: 'PITCH', port: 'TURN', amount: 50 }], label: 'NEW SCHOOL' }); });
  const track = await page.evaluate(() => {
    const {S88Doc:D,S88Edits:E,S88:M} = window;
    const routes = () => window.S88Video.project().scenes[1].objects.find(x=>x.patch?.length)?.patch;
    const initial = routes()[1];
    D.dispatch(E.moveTrack(M.song,0,1), {label:'MOVE'});
    const moved = routes()[1].track;
    D.undo();
    return [initial.signal,initial.port,moved,routes()[1].track];
  });
  assert.deepEqual(track,['PITCH','TURN',1,0]);
  const saved = await page.evaluate(() => JSON.stringify(window.S88.song));
  assert.ok(saved.includes('"port":"SCAN"'));
  await page.evaluate(data => window.S88Doc.load(JSON.parse(data)), saved);
  assert.deepEqual((await state()).scenes, (await page.evaluate(() => window.S88VideoEngine.filmProject(window.S88.song).scenes.map(x => [x.name,x.bars,x.bg,x.objects[0]?.patch]))));
  const beforeReload = await state();
  await page.waitForTimeout(2000); // (the draft is written a moment after an edit)
  await page.reload(); await whole(page); await ready();
  assert.deepEqual((await state()).scenes, beforeReload.scenes);
  assert.deepEqual((await state()).errors, []);
  assert.deepEqual(errors, []);
  console.log('Music scenes, private pictures and New School patch recall OK');
} finally { await browser.close(); }
