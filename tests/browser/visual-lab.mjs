// The Visual Lab: a picture and its steps go into the song's video and are opened again from there; every control does its
// command; the picture stays in view on a phone while a slider moves; and nothing is drawn while nothing changes.
import assert from 'node:assert/strict';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const b = await chromium.launch({ args: ['--disable-audio-output'] }), errors = [];

const context = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' }); context.setDefaultTimeout(8000);
const st = p => p.evaluate(() => window.S88LabStore.state('visualLab')), press = (p, k) => p.locator(`[data-k="${k}"]`).click(), choose = async (p, name) => p.locator('[role=menu]').getByText(name, { exact: true }).click();
const count = p => p.evaluate(() => { const V = window.S88VideoEngine; if (!V.counted) { V.counted = 1; window.drawn = 0; for (const n of ['renderFrame', 'exactFrame', 'still']) { const f = V[n]; V[n] = (...a) => { window.drawn++; return f(...a); }; } } const n = window.drawn; window.drawn = 0; return n; });
try {
  await context.route('**/the-moon.png*', () => {}); // (a photo that never comes)
  const p = await room(context, 'lab:visuals', { errors });
  // steps are added from the menu, moved, switched off and taken out
  await press(p, 'add'); await choose(p, 'Scratches'); await press(p, 'add'); await choose(p, 'Torn rows'); await press(p, 'step2.earlier');
  assert.deepEqual((await st(p)).thing.fx.map(f => f.type), ['TEAR', 'SCRATCH']); await press(p, 'step1.on'); assert((await st(p)).thing.fx[0].off); await press(p, 'step1.on');
  // what moves a setting
  await press(p, '1.amount.by'); await choose(p, 'The beat'); assert.equal((await st(p)).thing.fx[0].moves.amount.by, 'BEAT'); await p.locator('[data-k="1.amount.deep"]').waitFor();
  await press(p, '1.amount.by'); await choose(p, 'LFOs'); await p.locator('[role=menu] [role=menuitem], [role=menu] [role=menuitemradio]').first().click(); assert.equal((await st(p)).thing.fx[0].moves.amount.by, 'LFO');
  // a hand draws on the film, in one step of undo
  await press(p, 'step2'); const view = p.locator('.vis-view'), r = await view.boundingBox();
  await p.mouse.move(r.x + 60, r.y + 60); await p.mouse.down(); await p.mouse.move(r.x + 200, r.y + 120, { steps: 6 }); await p.mouse.up();
  let s = await st(p); assert.equal(s.thing.fx[1].marks.length, 1); assert(s.thing.fx[1].marks[0].x.length > 4); await p.evaluate(() => window.S88Doc.undo()); assert(!(await st(p)).thing.fx[1].marks);
  // the middle of a moving picture is dragged
  await press(p, 'step0'); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width * .8, r.y + r.height * .3, { steps: 4 }); await p.mouse.up(); s = await st(p); assert(Math.abs(s.thing.px - 80) < 3 && Math.abs(s.thing.py - 30) < 3, JSON.stringify(s.thing));
  // many photos: each tile keeps its height, and one becomes the picture
  await p.locator('[data-k=shelf]').selectOption('PHOTO'); const photo = p.locator('.vis-side .vis-tile').first(); assert((await photo.boundingBox()).height > 60, 'the tiles are squashed'); await photo.click(); assert.equal((await st(p)).thing.kind, 'PHOTO'); assert.equal((await st(p)).thing.fx.length, 2, 'the steps stay');
  // still, nothing is drawn; a change draws; playing draws
  await p.waitForTimeout(3000); await count(p); await p.waitForTimeout(700); assert.equal(await count(p), 0, 'drawn while nothing changed');
  await press(p, 'play'); await p.waitForTimeout(700); assert(await count(p) > 3); await press(p, 'play');
  // into the video, changed there from here, and back again
  await press(p, 'keep'); const h = (await st(p)).home; assert(h); await p.locator('[data-k="go"]').waitFor();
  await press(p, 'look:lamp'); await press(p, 'keep'); assert.equal((await p.evaluate(h => window.S88App.film.shotAt(window.S88.song, h.i).objects.find(o => o.id === h.id), h)).pic, 'lava');
  await press(p, 'go'); await p.moved('room:video'); await p.page.getByRole('button', { name: 'Effects', exact: true }).first().click().catch(() => {});
  await p.page.evaluate(() => window.S88C.exec('visualLab.look', { value: 'torn' })); await p.page.locator('.r-video [data-k$="visualLab"]').click(); await p.moved('lab:visuals'); assert.equal((await st(p)).thing.pic, 'lava', 'what the video has is open again');
  // the tempo changes: its seconds are those of the stage and the export
  await p.evaluate(() => { const V = window.S88VideoEngine; V.asked = []; for (const n of ['renderFrame', 'exactFrame']) { const f = V[n]; V[n] = (...a) => { V.asked.push(a[1]); return f(...a); }; } const O = window.S88Ops; window.S88Doc.dispatch([O.set(['tempo'], [{ bar: 0, bpm: 60, to: 'LINE' }, { bar: 3, bpm: 180, to: 'HOLD' }])], { label: 'x' }); V.asked = []; window.S88C.exec('visualLab.look', { value: 'flower' }); });
  await p.waitForFunction(() => window.S88VideoEngine.asked.length); const [has, wants, plain] = await p.evaluate(() => { const V = window.S88VideoEngine, m = window.S88.tempoMap(window.S88.song), l = [0, 1, 2.5, 4]; return [l.map(V.asked.at(-1).secs), l.map(x => m.at(x * 16)), l.map(x => x * 240 / window.S88.song.bpm)]; }); assert.deepEqual(has, wants); assert.notDeepEqual(has, plain);
  // marks from a file that are not whole are drawn where they can be, and break nothing
  assert.equal(await p.evaluate(() => { const V = window.S88VideoEngine, c = document.createElement('canvas'); c.width = V.W; c.height = V.H; const whole = { x: 50, y: 50, w: 100, h: 100, scale: 100, rot: 0, rx: 0, ry: 0, opacity: 100 }, x = marks => { V.still(c, { id: 'q', bars: 4, bg: '#000000', objects: [{ id: 'z', kind: 'MOVING', pic: 'plasma', layer: 3, visible: true, blend: 'NORMAL', react: 'OFF', start: whole, end: whole, fx: [{ type: 'SCRATCH', amount: 100, set: { lines: 0, dust: 0, hold: 100 }, marks }] }] }, .4, 2, null, { level: 0, bpm: 120 }); return c.toDataURL(); };
    const bare = x([]); if (bare !== x([])) return 'unsteady'; const good = [{ tool: 'INK', wide: 9, at: 0, x: [10, 90], y: [50, 50] }]; return [x([null, { x: 'abc', y: [1] }, { x: { a: 1 }, y: 3, tool: 'INK' }]) === bare, x(good) !== bare, x([{ ...good[0], x: [10, 'no', 90], y: [50, 3, 50] }]) === x(good)].join(); }), 'true,true,true');
  // the room is left while it waits for a photo that does not come: it stops waiting, and a film being made is not disturbed
  await p.waitForTimeout(600);
  await p.page.evaluate(() => { const V = window.S88VideoEngine, f = V.exactFrame, c = window.S88Footage?.close; window.waits = 'none'; V.exactFrame = (...a) => { window.waits = 'waiting'; const q = f(...a); q.then(v => { window.waits = v === null ? 'stopped' : 'drawn'; }); return q; }; if (window.S88Footage) window.S88Footage.close = (...a) => { window.shut = 1; return c(...a); }; window.S88C.exec('visualLab.source', { kind: 'PHOTO', of: 'the-moon.png' }); });
  await p.page.waitForFunction(() => window.waits === 'waiting'); await p.waitForTimeout(300); assert.equal(await p.page.evaluate(() => window.waits), 'waiting');
  await p.page.evaluate(() => window.S88Surface.page.enter('room:video')); await p.page.waitForFunction(() => window.waits === 'stopped'); assert(!await p.page.evaluate(() => window.shut), 'the films of an export are shut');
  await p.page.close();
  // a phone: the picture stays while a slider moves, everything is as wide as the glass, a finger has 45 px
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), q = await room(c2, 'lab:visuals', { errors });
  await q.evaluate(() => window.S88C.exec('visualLab.look', { value: 'exposure' })); await q.locator('[data-k="step2"]').tap(); await q.locator('[data-k="2.edge"]').waitFor();
  const under = await q.evaluate(() => document.querySelector('[data-k="step2"]').getBoundingClientRect().top - document.querySelector('.vis-view').getBoundingClientRect().bottom); assert(under >= 0, 'the step that was pressed is under the picture: ' + under);
  await q.evaluate(() => document.querySelector('[data-k="2.edge"]').scrollIntoView({ block: 'end' }));
  const see = await q.evaluate(() => { const v = document.querySelector('.vis-view').getBoundingClientRect(), e = document.querySelector('[data-k="2.edge"]').getBoundingClientRect(); return { top: v.top, bottom: v.bottom, slider: e.top, wide: document.documentElement.scrollWidth }; });
  assert(see.top >= -1 && see.slider >= see.bottom - 1, JSON.stringify(see)); assert(see.wide <= 390, 'it goes sideways');
  const low = await q.evaluate(() => [...document.querySelectorAll('.vis-side button, .vis-side select, .vis-under button')].map(e => [e.dataset.k, e.getBoundingClientRect()]).filter(([, r]) => r.height && r.height < 44).map(([k, r]) => k + ' ' + r.height)); assert.deepEqual(low, []);
  assert.deepEqual(errors, []); console.log('ok visual lab');
} finally { await b.close(); }
