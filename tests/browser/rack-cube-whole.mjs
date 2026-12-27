// The wave cube in a rack (docs/RACKS.md, Whole instruments): it is the solid cube, alone and beside a module, and its point is
// pulled by hand there: across the sheet, past its edge with the sheet, and by the rail. One pull is one step back. Its knobs follow,
// it shows where the sound is, and other waves are chosen on it. SHOTS=dir keeps pictures.
//   node tests/browser/run.mjs rack-cube-whole
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const shot = (p, name) => DIR && p.screenshot({ path: join(DIR, name + '.png') }), wait = (p, ms = 300) => p.waitForTimeout(ms), depth = p => p.evaluate(() => window.S88Doc.history.length);
const add = (p, def) => p.evaluate(async d => { const RS = window.S88RackStudio; window.S88App.U.track = RS.state.track; await window.S88C.exec('rack.module', { def: typeof d === 'string' ? RS.state.data.modules.find(x => x.title === d) : d }); }, def);
const undo = async p => { await p.evaluate(() => { window.S88RackStudio.act('undo'); }); await wait(p); };
/** where the point of each cube of the rack is, in hundredths, and its waves */
const cubes = p => p.evaluate(() => { const s = window.S88.song, t = window.S88RackStudio.state.track, at = window.S88Racks.rackAt(s, t), l = window.S88Hosts.params(s, t); return window.S88Wholes.list(s.micro[at.design].graph).filter(x => x.whole.id === 'wavecube').map(x => [...['x', 'y', 'z'].map(k => Math.round(l.find(q => q.key === window.S88Wholes.headOf(x.node) + '.i_' + k + '.v').value)), x.node.config.set]); });
const CV = '.cl-cube canvas', pull = async (p, sel, way) => { const b = await p.locator(sel).first().boundingBox(), at = ([x, y]) => [b.x + b.width * x, b.y + b.height * y]; await p.mouse.move(...at(way[0])); await p.mouse.down(); for (const q of way.slice(1)) await p.mouse.move(...at(q), { steps: 6 }); await p.mouse.up(); await wait(p); };
try {
  const errors = [], p = await room(browser, 'rack:wave-cube', { errors, viewport: { width: 1440, height: 900 } });
  await p.waitForSelector(CV); await wait(p, 600); await shot(p, 'alone-1440');
  assert.equal(await p.evaluate(() => window.S88.song.tracks[window.S88RackStudio.state.track].mode), 0, 'chords can be played on it');
  // ---- alone: pulled across, then on past the near edge, which takes the sheet down; and by the rail
  const face = () => p.evaluate(() => { const f = document.querySelector('.cl-wavecube'), a = f.getBoundingClientRect(), k = a.width / f.offsetWidth; return [...f.querySelectorAll('[data-rk-node], canvas, select')].map(e => { const r = e.getBoundingClientRect(); return [(r.left - a.left) / k, (r.top - a.top) / k, r.width / k].map(Math.round); }); });
  const f0 = await face(), c0 = (await cubes(p))[0], d0 = await depth(p); await pull(p, CV, [[.45, .45], [.55, .4]]); const c1 = (await cubes(p))[0]; assert(c1[0] !== c0[0] || c1[1] !== c0[1], 'the point has moved'); assert.equal(c1[2], c0[2], 'and the sheet has not'); assert.equal(await depth(p), d0 + 1, 'one pull is one step');
  assert.equal(await p.evaluate(() => Math.round(document.querySelector('.cl-wavecube [data-rk-node$=".i_x"]').getAttribute('aria-valuenow'))), c1[0], 'its knob is where the point is');
  await pull(p, CV, [[.47, .45], [.47, .95]]); const c2 = (await cubes(p))[0]; assert(c2[2] < c1[2] - 5, 'past its edge the sheet comes too'); await pull(p, CV, [[.965, .5], [.965, .12]]); const c3 = (await cubes(p))[0]; assert(c3[2] > 85, 'the rail lifts it: ' + c3[2]); assert.deepEqual(c3.slice(0, 2), c2.slice(0, 2)); await shot(p, 'pulled');
  await undo(p); await undo(p); await undo(p); assert.deepEqual((await cubes(p))[0], c0); assert.equal(await p.evaluate(() => Math.round(+document.querySelector('.cl-cube canvas').getAttribute('aria-valuetext').match(/X (\d+)/)[1] / 1.27)), c0[0], 'the cube shows it');
  // another song comes in the middle of a pull: nothing of it is moved
  { const before = await p.evaluate(() => JSON.stringify(window.S88.song)), b = await p.locator(CV).first().boundingBox(), at = (x, y) => p.mouse.move(b.x + b.width * x, b.y + b.height * y, { steps: 4 }); await at(.45, .45); await p.mouse.down(); await at(.5, .43); assert.notDeepEqual((await cubes(p))[0], c0);
    await p.evaluate(text => { window.S88Doc.load(JSON.parse(text)); }, before);
    await at(.6, .4); await at(.62, .4); await wait(p); assert.deepEqual((await cubes(p))[0], c0, 'the other song is as it was'); await p.mouse.up(); await wait(p); assert.deepEqual((await cubes(p))[0], c0); assert.equal(await depth(p), 0); }
  // by key
  await p.locator(CV).focus(); await p.keyboard.press('Shift+ArrowRight'); await wait(p); assert((await cubes(p))[0][0] > c0[0]); await undo(p); assert.deepEqual((await cubes(p))[0], c0);
  // ---- the note that sounds: the ball is where the sound is, and goes back to its own place after it
  const seen = () => p.evaluate(() => (window.S88RackStudio.state.classic || window.S88RackStudio.state.wholes[0]).seen); await p.evaluate(() => { window.S88.start(); window.S88.noteOn(window.S88RackStudio.state.track, 60, 100); }); await p.waitForFunction(() => { const q = (window.S88RackStudio.state.classic || {}).seen; return q && q.every(v => v != null); }, null, { timeout: 8000 });
  const s0 = await seen(); await wait(p, 900); const s1 = await seen(); assert(Math.hypot(...s0.map((v, i) => v - s1[i])) > .01, 'it walks'); await shot(p, 'sounds'); await p.evaluate(() => window.S88.noteOff(window.S88RackStudio.state.track, 60)); await p.waitForFunction(() => window.S88RackStudio.state.classic.seen.every(v => v == null), null, { timeout: 8000 });
  // ---- other waves
  await p.locator('.cl-wavecube select').selectOption('FM CUBE'); await wait(p); assert.equal((await cubes(p))[0][3], 'FM CUBE'); assert.equal(await p.locator('.cl-wavecube select').inputValue(), 'FM CUBE'); await p.locator('[data-cl-waves="1"]').click(); await wait(p); assert.notEqual((await cubes(p))[0][3], 'FM CUBE'); await undo(p); await undo(p); assert.equal((await cubes(p))[0][3], c0[3]);
  // ---- beside a module it is the same, and a second one is another
  await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit .cl-cube canvas'); await wait(p, 500); await shot(p, 'beside'); const f1 = await face(); assert.equal(f1.length, f0.length); f1.forEach((v, i) => v.forEach((x, j) => assert(Math.abs(x - f0[i][j]) <= 1, 'where it was: ' + v + ' ' + f0[i]))); assert.deepEqual((await cubes(p))[0], c0);
  await add(p, { whole: 'wavecube' }); await p.waitForFunction(() => document.querySelectorAll('.wh-unit .cl-cube canvas').length === 2); await wait(p, 500); await p.locator('.wh-unit .cl-cube canvas').nth(1).scrollIntoViewIfNeeded(); const d1 = await depth(p), was = await cubes(p), two = p.locator('.wh-unit .cl-cube canvas').nth(1), b = await two.boundingBox();
  await p.mouse.move(b.x + b.width * .45, b.y + b.height * .45); await p.mouse.down(); await p.mouse.move(b.x + b.width * .3, b.y + b.height * .5, { steps: 6 }); await p.mouse.up(); await wait(p); const now = await cubes(p); assert.deepEqual(now[0], was[0]); assert.notDeepEqual(now[1], was[1]); assert.equal(await depth(p), d1 + 1); await shot(p, 'two'); await undo(p); assert.deepEqual(await cubes(p), was);
  // ---- a phone: nothing wider than it is, and the cube is pulled with a finger's pointer
  await p.setViewportSize({ width: 390, height: 844 }); await wait(p, 800); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'the page keeps still'); await p.locator(CV).first().scrollIntoViewIfNeeded(); await shot(p, 'phone-two');
  // (a touch on it comes near)
  const far = await p.locator(CV).first().boundingBox(); await p.mouse.click(far.x + far.width / 2, far.y + far.height / 2); await p.waitForFunction(() => !document.querySelector('.is-far')); await wait(p, 600); await shot(p, 'phone-near');
  const near = await p.locator(CV).first().boundingBox(); assert(near.width > 340 && near.x >= -1 && near.x + near.width <= 391, 'all of the cube is on the page: ' + JSON.stringify(near)); const c4 = await cubes(p); await pull(p, CV, [[.45, .45], [.6, .5]]); assert.notDeepEqual(await cubes(p), c4); await undo(p);
  if (!await p.locator('select[data-rk-unit=waves]').count()) await p.locator('.wh-name').first().click(); await p.waitForSelector('select[data-rk-unit=waves]'); await shot(p, 'phone-menu'); const h = await p.locator('select[data-rk-unit=waves]').boundingBox(); assert(h.height >= 42, /* --tap (docs/GRID.md): this page has no touch */ 'its waves are chosen with a finger: ' + h.height); await p.locator('select[data-rk-unit=waves]').selectOption('ORGAN CUBE'); await wait(p); assert((await cubes(p)).some(q => q[3] === 'ORGAN CUBE'));
  // and alone there, all of it is seen at once
  await p.enter('room:face'); await p.enter('rack:wave-cube-grand'); await p.waitForSelector('.cl-cube canvas'); await wait(p, 600); const lone = await p.locator(CV).first().boundingBox(); assert(lone.x >= 0 && lone.x + lone.width <= 390, JSON.stringify(lone)); await shot(p, 'phone-alone');
  assert.deepEqual(errors, []); console.log('rack cube: turned by hand alone and in a rack, one pull one step, its waves, its walk, and a phone');
} finally { await browser.close(); }
