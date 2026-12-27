// The drawer's modules for mixing and for playing live (ui/daw-mixing.js, ui/daw-playing.js): a sound dragged into a new group,
// the group as a channel, the order of effects, what ducks one, the keys, recording into a part and a loop of sound.
//   node tests/browser/run.mjs plane-mixing
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/\/feedback$/.test(m.location().url)) errors.push(m.text()); }); // (the box of notes is not on the tests' server)
const song = (f, a) => page.evaluate(`(${f})(window.S88.song, ${JSON.stringify(a)})`), undo = () => page.evaluate(() => window.S88C.exec('edit.undo')), card = id => page.locator(`[data-card="${id}"]`);
const tab = async (t, tr) => { await page.evaluate(([t, tr]) => { const U = window.S88Daw.ui; U.tab = t; U.t = tr; U.shut = false; window.S88Daw.paint(); }, [t, tr]); await page.waitForTimeout(300); };
const drag = async (a, b) => { const p = page.locator(a), q = page.locator(b); await p.scrollIntoViewIfNeeded(); const x = await p.boundingBox(), y = await q.boundingBox(); await page.mouse.move(x.x + x.width / 2, x.y + x.height / 2); await page.mouse.down(); await page.mouse.move(x.x + x.width / 2 + 12, x.y + x.height / 2, { steps: 2 }); await page.mouse.move(y.x + y.width / 2, y.y + y.height / 2, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(250); };
try {
  await page.goto(home()); await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await page.evaluate(() => window.S88Surface.visit('song', 0)); await page.waitForTimeout(500);

  // where it goes: one drag, one step of undo. It is in the Console, which the mixer's own menu opens
  await tab('mix', 0); await page.locator('[data-k="mx.menu"]').click(); await page.getByRole('menuitem', { name: 'Console', exact: true }).click(); await page.waitForTimeout(300); const outs = () => song(s => s.tracks.map(t => t.out || 0).join('')); assert.match(await outs(), /^0+$/);
  await drag('[data-drop=t2]', '[data-drop=new]'); assert.equal((await outs()).slice(0, 8), '00100000'); await drag('[data-drop=t3]', '[data-drop=g0]'); assert.equal((await outs()).slice(0, 8), '00110000');
  await undo(); assert.equal((await outs()).slice(0, 8), '00100000'); await page.waitForTimeout(200);
  // the group is a channel of the mixer, a sound's own channel says that it goes there, and the group's fader is a drag's one step
  await page.locator('[data-k="mx.console"]').click(); await page.waitForTimeout(300);
  assert.match(await card('group0').innerText(), /Group 1/); assert.match(await page.locator('[data-k="mxt2.out"]').innerText(), /Group 1/);
  const f = await page.locator('[data-k=group0]').boundingBox();
  await page.mouse.move(f.x + f.width / 2, f.y + f.height * .3); await page.mouse.down(); await page.mouse.move(f.x + f.width / 2, f.y + f.height * .6, { steps: 6 }); await page.mouse.up();
  const level = () => song(s => s.groups[0].level); assert.ok(await level() < 70); await undo(); assert.equal(await level(), 80); await page.waitForTimeout(200);
  // the same by the keyboard: the menu over a channel
  await page.locator('[data-k="mxt5.out"]').focus(); await page.keyboard.press('Enter'); await page.getByRole('menuitemradio', { name: 'Group 1' }).click(); assert.equal((await outs()).slice(0, 8), '00100100');

  // the order of effects: by the signs on one, by its name taken to the other side of the next, and a step of undo for each
  await tab('effects', 6); const chain = () => song(s => s.tracks[6].inserts.map(x => x.type).join()); assert.equal(await chain(), 'TRANCE GATE,COMPRESSOR');
  assert.ok(await page.locator('[data-k="fx6.0.earlier"]').isDisabled()); await page.locator('[data-k="fx6.0.later"]').click(); assert.equal(await chain(), 'COMPRESSOR,TRANCE GATE'); await page.waitForTimeout(300);
  await page.locator('.draw [data-slot] :is(header, .fst-top)').first().scrollIntoViewIfNeeded();
  const boxes = await page.locator('.draw [data-slot]').evaluateAll(l => l.map(e => e.getBoundingClientRect()).map(r => ({ x: r.x, y: r.y, middle: r.x + r.width / 2 }))), [one, two] = boxes, far = two.middle - one.middle + 20;
  await page.mouse.move(one.x + 40, one.y + 20); await page.mouse.down(); await page.mouse.move(one.x + 60, one.y + 20, { steps: 3 }); await page.mouse.move(one.x + 40 + far, one.y + 20, { steps: 8 });
  await page.mouse.up(); await page.waitForTimeout(300);
  assert.equal(await chain(), 'TRANCE GATE,COMPRESSOR'); await undo(); assert.equal(await chain(), 'COMPRESSOR,TRANCE GATE'); await undo(); assert.equal(await chain(), 'TRANCE GATE,COMPRESSOR'); await page.waitForTimeout(200);
  // what ducks one: on its face
  await page.locator('[data-k="tracks.6.inserts.1.open"]').click(); await page.locator('[data-k="tracks.6.inserts.1.key"]').selectOption({ label: 'Drums' }); assert.equal(await song(s => s.tracks[6].inserts[1].key), 0); await undo();

  // the letters play only while the lamp is lit, and what they play is written into the part
  await tab('sound', 5); const notes = () => song(s => { const p = s.scenes.find(x => x.id === s.sections[0].scene).pats[5]; return p >= 0 ? s.tracks[5].patterns[p].notes.length : -1; }); assert.equal(await notes(), -1);
  await page.keyboard.press('a'); assert.equal(await page.locator('.py-keys .on').count(), 0); await page.locator('[data-k=playkeys]').click(); await page.locator('[data-k=recgo]').click(); await page.waitForFunction(() => window.S88.transport.rec && window.S88App.playing()); /* (a bar is counted first) */ await page.waitForTimeout(300);
  await page.keyboard.down('a'); await page.waitForTimeout(150); assert.equal(await page.locator('.py-keys .on').count(), 1); await page.keyboard.up('a'); assert.equal(await page.locator('.py-keys .on').count(), 0); await page.keyboard.press('g', { delay: 100 }); await page.waitForTimeout(500);
  for (let i = 0; i < 40 && await notes() < 2; ++i) await page.waitForTimeout(250); assert.equal(await notes(), 2); await page.locator('[data-k=recgo]').click(); assert.equal(await page.evaluate(() => window.S88.transport.rec), false);
  // a loop of what is played: it records, then goes round
  await page.locator('[data-k=loop0]').click(); const loop = () => page.evaluate(() => window.S88.looper.loops[0].state); await page.waitForFunction(() => window.S88.looper.loops[0].state === 'REC', null, { timeout: 8000 }); await page.waitForFunction(() => window.S88.looper.loops[0].state === 'PLAY', null, { timeout: 8000 });
  await page.waitForTimeout(200); await card('loops').getByRole('button', { name: 'Clear' }).click(); await page.waitForTimeout(400); assert.equal(await loop(), 'EMPTY');
  assert.deepEqual(errors, []); console.log('plane-mixing: ok');
} finally { await browser.close(); }
