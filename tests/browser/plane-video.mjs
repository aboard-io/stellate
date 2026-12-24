// The drawer's video, past its picture: a scene is moved in the order, a thing is moved, sized and turned by hand on the picture and
// goes from one place to another, layers are left out, words are changed, a loop of the library and a picture from elsewhere are
// put in. Each is one step of undo, and the song has no film again once all are undone.
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errors = []; p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(new URL('surface.html', studio()).href); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(async () => { if (!window.S88DawVideo) await window.S88Rooms.need('daw-video.js'); window.S88Surface.visit('song', 0); const g = window.S88Surface.page.g; g.U.tab = 'video'; g.U.shut = false; g.U.docked = true; g.paint(); });
  await p.waitForSelector('[data-k="vid.sc0"]', { timeout: 30000 }); const key = k => p.locator(`[data-k="vid.${k}"]`), steps = () => p.evaluate(() => window.S88Doc.history.length), film = () => p.evaluate(() => JSON.parse(JSON.stringify(window.S88Video.project()))), start = await steps(), was = await film();
  assert.equal(await p.evaluate(() => !!window.S88.song.film), false, 'the song starts with no film');
  const one = async (what, go) => { const n = await steps(); await go(); assert.equal(await steps(), n + 1, what + ' is one step'); return film(); };
  // the order
  await key('sc1').click(); let f = await one('a scene moved', () => key('Earlier').click()); assert.equal(f.scenes[0].name, was.scenes[1].name, 'the second scene is first'); assert.equal(f.scenes[1].name, was.scenes[0].name);
  // by hand on the picture: a thing with room round it
  const at = f.scenes[1].objects.findIndex(o => o.kind === 'SOLID3D'), id = f.scenes[1].objects[at].id, thing = async () => (await film()).scenes[1].objects.find(o => o.id === id); assert.ok(at >= 0);
  await key('sc1').click(); await key('on' + id).click(); const pad = key('pad'), drag = async (x0, y0, x1, y1) => { const b = await pad.boundingBox(), X = v => b.x + v / 100 * b.width, Y = v => b.y + v / 100 * b.height; await p.mouse.move(X(x0), Y(y0)); await p.mouse.down(); await p.mouse.move(X((x0 + x1) / 2), Y((y0 + y1) / 2), { steps: 3 }); await p.mouse.move(X(x1), Y(y1), { steps: 3 }); await p.mouse.up(); };
  await pad.scrollIntoViewIfNeeded(); let o = await thing(), s0 = o.start; await one('a drag', () => drag(s0.x, s0.y, s0.x - 20, s0.y - 10)); o = await thing(); assert.ok(Math.abs(o.start.x - (s0.x - 20)) < 1 && Math.abs(o.start.y - (s0.y - 10)) < 1, 'it is where it was put'); assert.equal(o.end.x, was.scenes[0].objects[at].end.x, 'its end has not moved');
  const half = o => [o.start.w * o.start.scale / 200, o.start.h * o.start.scale / 200]; let [w, h] = half(o); await one('a corner', () => drag(o.start.x + w, o.start.y + h, o.start.x + w * 1.4, o.start.y + h * 1.4)); const big = await thing(); assert.ok(big.start.scale > o.start.scale * 1.2, 'its corner makes it larger');
  await key('Hold still').click(); o = await thing(); assert.deepEqual(o.end, o.start, 'held still'); await p.getByRole('button', { name: 'At the end', exact: true }).click(); await pad.focus(); await p.keyboard.press('Shift+ArrowRight'); assert.equal((await thing()).end.x, Math.min(100, o.end.x + 10), 'the arrows move its other end');
  // the layers, and what is in front
  f = await one('a layer', () => key('layer1').click()); assert.equal(f.scenes[1].layers[1].mute, true); f = await one('forward', () => key('Forward').click()); assert.ok(f.scenes[1].objects.find(q => q.id === id).layer < o.layer || f.scenes[1].objects.findIndex(q => q.id === id) > at, 'brought forward');
  // words
  const text = f.scenes[1].objects.find(q => q.kind === 'LYRICS' || q.kind === 'TEXT'); await key('on' + text.id).click(); await p.locator('[data-card="vid.place"] .g-more').click(); const says = key(text.kind === 'TEXT' ? 'It says' : 'If nothing is sung'); f = await one('the words', async () => { await says.fill('HELLO'); await says.press('Tab'); }); assert.equal(f.scenes[1].objects.find(q => q.id === text.id).text, 'HELLO');
  // a loop of the library, drawn here, and a picture from elsewhere
  await key('sc2').click(); const n = (await film()).scenes[2].objects.length, lone = key('pic' + await p.evaluate(() => document.querySelector('[data-k^="vid.pic"]').dataset.k.slice(7))); f = await one('a loop', async () => { await lone.click(); await p.waitForFunction(n => window.S88Video.project().scenes[2].objects.length > n, n, { timeout: 60000 }); }); let last = f.scenes[2].objects.at(-1); assert.equal(last.kind, 'CLIP'); assert.ok(last.tapePrint.length > 20000 && last.clipBeat, 'sixty-four pictures, in time');
  await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').fillRect(8, 8, 40, 40); window.S88Video.act({ do: 'video_scene_add' }); return window.S88DawVideo.photo(window.S88Surface.page.g, c.toDataURL(), 'Square', 0); }); f = await film(); assert.ok(f.scenes.some(x => x.objects.some(q => q.kind === 'PHOTO' && /square/i.test(q.name))), 'the picture is in the video');
  // all of it undone
  await p.evaluate(n => { const g = window.S88Surface.page.g; for (let i = 0; window.S88Doc.history.length > n && i < 99; i++) g.act('edit.undo'); }, start); assert.equal(await p.evaluate(() => !!window.S88.song.film), false, 'no film again'); f = await film(); assert.deepEqual(f.scenes.map(x => x.name), was.scenes.map(x => x.name), 'and the video first shown'); assert.deepEqual(f.scenes[0].objects.map(q => q.start), was.scenes[0].objects.map(q => q.start));
  assert.deepEqual(errors, []); console.log('PASS plane-video');
} finally { await browser.close(); }
