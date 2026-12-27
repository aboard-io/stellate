// NEURON, the sound designer (ui/room-neuron.js): the blend is one step of undo, a voice is added and taken out, a recipe makes
// a whole sound, two things are joined, an envelope is pulled, and it sounds. No page errors.
//   node tests/browser/run.mjs room-neuron
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; p.on('pageerror', e => errors.push(String(e.stack || e)));
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const ev = (f, a) => p.evaluate(f, a), tr = () => ev(() => JSON.parse(JSON.stringify(window.S88.song.tracks[3]))), undo = () => p.getByRole('button', { name: 'Undo', exact: true }).click(), room = p.locator('.r-neuron'), k = n => room.locator(`[data-k="${n}"]`), kinds = t => t.patch.ops.map(o => o.type), press = n => room.locator('.nv-sheet').getByRole('button', { name: n, exact: true }).first();
  await ev(() => { window.S88Surface.page.g.U.t = 3; window.S88Surface.visit('room:neuron/in', 0); }); await k('blend').waitFor(); await p.waitForFunction(() => window.S88SplBridge?.meta); await p.waitForTimeout(600);

  // the blend: a drag holds a note, and is one step
  const was = await tr(), box = await room.locator('.nv-pad').boundingBox(), X = f => box.x + box.width * f, Y = f => box.y + box.height * f;
  await p.mouse.move(X(.5), Y(.5)); await p.mouse.down(); await p.mouse.move(X(.7), Y(.3)); await p.mouse.move(X(.85), Y(.2)); await p.waitForFunction(() => Math.max(...(window.S88.status?.meters || [0]).flat(9).map(Number).filter(Number.isFinite)) > 0, null, { timeout: 8000 }); await p.mouse.up();
  let now = await tr(); assert.equal(now.vecOn, 1); assert.ok(now.vecX > 80 && now.vecY < 20, 'the point is where it was let go: ' + now.vecX + ', ' + now.vecY);
  await undo(); assert.deepEqual(await tr(), was, 'one step of undo'); await p.waitForFunction(() => document.querySelector('.r-neuron [data-k=blend]')?.getAttribute('aria-valuenow') === '50'); // (the page is drawn again after the song is)
  await k('blend').focus(); await p.keyboard.press('ArrowRight'); assert.equal((await tr()).vecX, 52); await undo();
  await k('round').click(); now = await tr(); assert.equal(now.patch.mod.filter(r => /VEC/.test(r.dst) || r.src && ['VEC X', 'VEC Y'].includes(r.dst)).length, 2, 'two waves carry it'); await undo();

  // a voice added from a recipe, given a second sound's place, and taken out
  await k('v3').click(); await press('Shimmer grain cloud').click(); await p.waitForFunction(() => window.S88.song.tracks[3].patch.ops[3].type === 'BUILT', null, { timeout: 20000 });
  await p.keyboard.press('Escape'); assert.equal(await room.locator('.nv-sheet').count(), 0, 'Escape shuts the sheet, not the room'); assert.equal(await room.count(), 1);
  await k('drop').click(); assert.deepEqual(kinds(await tr()), kinds(was)); await undo(); await undo(); assert.deepEqual(await tr(), was);

  // a recording and a wave cube are voices like any other, called what they are
  for (const [name, core, says] of [['Choir Sample', 9, /^Choir aah/i], ['Vowel Cube Voice', 11, /^Vowel cube/i]]) {
    await k('v3').click(); await room.locator('.nv-sheet').getByRole('button', { name: 'Engines', exact: true }).or(room.locator('.nv-sheet').getByRole('radio', { name: 'Engines', exact: true })).first().click(); await press(name).click();
    await p.waitForFunction(c => { const o = window.S88.song.tracks[3].patch.ops[3]; return o.type === 'BUILT' && o.inst.parts.find(q => q.kind === 'ddsp').set.coreA === c; }, core, { timeout: 20000 }); await p.keyboard.press('Escape');
    assert.match(await k('v3').getAttribute('title'), says); await undo(); assert.deepEqual(await tr(), was);
  }

  // what moves what: two things chosen
  await k('addroute').click(); await press('How hard you play').click(); await press('Bright').click(); now = await tr();
  assert.ok(now.patch.mod.some(r => r.src === 5 && r.amt), 'joined'); assert.equal(await room.locator('.nv-sheet').count(), 0); await undo();
  await k('addroute').click(); await press('Voice 1').click(); await press('Bends').click(); assert.deepEqual((await tr()).patch.n9Mat, [[0, 1, 1, 40]]); await undo();

  // the envelope, by its attack
  await k('laneenv').click();
  const lane = await room.locator('.nv-lane.on canvas').boundingBox(), e = was.patch.ops[0].env, T = await ev(() => { const r = [...document.querySelectorAll('.nv-rule span')].pop().textContent; return parseFloat(r) * (/ms/.test(r) ? 1 : 1000); }), ax = lane.x + 9 + e.a / T * (lane.width - 18);
  await p.mouse.move(ax, lane.y + 9); await p.mouse.down(); await p.mouse.move(ax + 30, lane.y + 12); await p.mouse.move(ax + 60, lane.y + 12); await p.mouse.up(); assert.ok((await tr()).patch.ops[0].env.a > e.a, 'a slower attack'); await undo(); assert.deepEqual(await tr(), was);

  // a recipe makes the whole sound, with one voice
  await k('recipe').click(); await press('Drawbar organ').click(); await p.waitForFunction(() => window.S88.song.tracks[3].patch.ops[0].type === 'BUILT', null, { timeout: 20000 }); assert.deepEqual(kinds(await tr()), ['BUILT', 'OFF', 'OFF', 'OFF']); await k('done').click(); await undo(); assert.deepEqual(await tr(), was);

  // nothing hangs out of a module, here or on a phone
  const spill = () => ev(() => [...document.querySelectorAll('.r-neuron .g-el')].filter(m => { const r = m.getBoundingClientRect(); return [...m.querySelectorAll('button, canvas, h3')].some(x => { const q = x.getBoundingClientRect(); return q.width && (q.left < r.left - 1 || q.right > r.right + 1); }); }).map(m => m.textContent.slice(0, 40)));
  assert.deepEqual(await spill(), []); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); assert.deepEqual(await spill(), []); assert.ok(await ev(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []); console.log('room-neuron: ok');
} finally { await b.close(); }
