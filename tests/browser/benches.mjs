// The Radiophonic Bench and the Chord Harp: each hand on them is the song's, one gesture one step; a mix is
// kept and is the Film Lab's soundtrack; notes go where they are sent. Heard by commands where the page has them.
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const b = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']}), errors = [], p = await room(b, 'lab:radiophonic', {errors, viewport: {width: 1280, height: 930}}); p.setDefaultTimeout(20000);
const at = (f, a) => p.evaluate(f, a), st = id => at(q => JSON.parse(JSON.stringify(window.S88LabStore.state(q))), id), open = async id => { await p.enter('lab:' + id); await p.waitForSelector('.ws-' + id); await p.waitForTimeout(200); }, undo = () => at(() => window.S88Doc.undo());
const drag = async (el, from, to) => { await el.scrollIntoViewIfNeeded(); const r = await el.boundingBox(); await p.mouse.move(r.x + from[0] * r.width, r.y + from[1] * r.height); await p.mouse.down(); await p.mouse.move(r.x + to[0] * r.width, r.y + to[1] * r.height, {steps: 12}); await p.mouse.up(); };
try {
  await p.waitForSelector('.ws-radiophonic'); const wired = await at(() => !!(window.S88C && window.S88C.get('radiophonic.play')));
  const copies = p.getByRole('slider', {name: 'Copies', exact: true}).first(); await copies.focus(); await p.keyboard.type('4'); await p.keyboard.press('Enter'); assert.equal((await st('radiophonic')).decks[0].count, 4); await undo(); assert.equal((await st('radiophonic')).decks[0].count, 1); assert.equal(await copies.getAttribute('aria-valuenow'), '1', 'the page follows');
  await p.getByLabel('Deck 1 source').selectOption('NOISE PULSES'); assert.equal((await st('radiophonic')).decks[0].source, 'NOISE PULSES');
  await p.getByRole('button', {name: 'Play mix'}).click(); assert.equal(await at(() => window.S88LabBenches.player.playing()), true); await p.getByRole('button', {name: 'Stop', exact: true}).click(); assert.equal(await at(() => window.S88LabBenches.player.playing()), false);
  await p.getByLabel('Mix name').fill('Lift'); await p.getByRole('button', {name: 'Keep mix'}).click(); assert.equal(await at(() => window.S88LabTakes.list.length), 1); assert.match(await p.getByLabel('Deck 2 source').innerText(), /lift/i, 'any deck can have it');
  await open('film'); await p.getByLabel('Soundtrack').selectOption({index: 1}); assert.match((await st('filmLab')).soundtrack, /Lift/); await p.getByText('Pause', {exact: true}).click();
  await open('chord-harp'); await p.getByRole('button', {name: 'Am', exact: true}).click(); await drag(p.locator('.ws-strings'), [0.03, 0.5], [0.47, 0.5]); const take = (await st('chordHarp')).take; assert.equal(take.length, 8); assert.equal(take[0], 57);
  await p.getByRole('button', {name: 'Clear take'}).click(); assert.equal((await st('chordHarp')).take.length, 0); await undo(); assert.equal((await st('chordHarp')).take.length, 8); assert.match(await p.locator('.ws output').first().innerText(), /8 notes/);
  assert.deepEqual(errors, []); console.log('The two benches: every check passed' + (wired ? ', by commands' : ''));
} finally { await b.close(); }
