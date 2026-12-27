// A knob taught to follow a MIDI controller; a studio as a track's instrument, with what was made in it; a song you kept on a deck.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
p.on('pageerror', e => errors.push((e.name + ' ' + e.message + ' ' + e.stack).slice(0, 400))); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errors.push(m.text().slice(0, 300) + ' @' + m.location().url); });
const ev = (f, a) => p.evaluate(f, a), settle = (ms = 400) => p.waitForTimeout(ms), cc = (n, v) => ev(([n, v]) => window.S88.onMidiIn(0xb0, n, v), [n, v]);
const track = () => ev(() => { const t = window.S88.song.tracks[window.S88Surface.page.g.U.t]; return { knobs: t.midiKnobs || {}, cut: t.patch && t.patch.cut, level: t.level, host: t.host }; });
try {
  await p.goto(home('')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await settle(900);
  await ev(() => { const g = window.S88Surface.page.g; g.U.t = window.S88.song.tracks.findIndex(t => t.mode < 2); g.U.tab = 'sound'; g.paint(); }); await settle(700);
  // taught from its own menu, moved, and taken off again
  const t = await ev(() => window.S88Surface.page.g.U.t), knob = p.locator(`.rg-strip i[data-song="tracks.${t}.patch.cut"]`).first(); await knob.waitFor();
  await knob.click({ button: 'right' }); await p.getByRole('menuitem', { name: /Follow a controller/ }).click(); await settle(); assert(await p.locator('.teaching').count(), 'the knob waits');
  await cc(21, 64); await settle(); assert.deepEqual((await track()).knobs, { 21: 'patch.cut' }); await cc(21, 127); await settle(); const hi = (await track()).cut; await cc(21, 0); await settle(); const lo = (await track()).cut; assert(hi > lo + 60, 'it moves: ' + [lo, hi]);
  assert.equal(await knob.getAttribute('aria-valuenow'), String(lo), 'and the knob on the page moves with it');
  // it goes with its sound, one controller moves one thing, and it can be left
  await ev(t => window.S88C.exec('midi.learn', { at: 'tracks.' + t + '.level', cc: 21 }), t); assert.deepEqual((await track()).knobs, { 21: 'level' }); await cc(21, 0); await settle(); assert.equal((await track()).level, 0); await cc(21, 100); await settle();
  await ev(t => window.S88C.exec('midi.learn', { at: 'tracks.' + t + '.level', cc: -1 }), t); assert.deepEqual((await track()).knobs, {}); assert.equal(await cc(21, 5), false, 'nothing follows it now');
  // a studio put on the track, from the library, is there on its own face
  const heard = await ev(async t => { const g = window.S88Surface.page.g; g.U.t = t; return g.browse.use(g.browse.get('lab:drone'), t); }, t); assert.equal(heard, true); await p.waitForSelector('.room iframe.fc-studio'); await settle(2500); assert.equal((await track()).host.id, 'drone');
  assert(await p.frameLocator('.fc-studio').locator('#room').innerText().then(x => x.length > 40), 'the lab is drawn');
  await p.getByRole('button', { name: 'All its knobs' }).click(); await settle(); const level = p.locator(`[data-song="tracks.${t}.host:level"]`).first(); await level.waitFor({ state: 'attached' });
  await ev(t => window.S88C.exec('midi.learn', { at: 'tracks.' + t + '.host:level', cc: 30 }), t); await cc(30, 10); await settle(700); const q = (await track()).host; assert.equal(q.cc[30], 'level'); const l1 = JSON.stringify(q.state); await cc(30, 120); await settle(700); assert.notEqual(JSON.stringify((await track()).host.state), l1, 'its knob is moved');
  await p.locator('[data-k=preset]').selectOption('1'); await settle(700); assert.notEqual(JSON.stringify((await track()).host.state), l1);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/drone.png' });
  // a studio that is open goes on the track with what is in it
  await ev(() => { const g = window.S88Surface.page.g; g.enter('studio:acid'); }); const f = p.frameLocator('.room iframe'); await p.waitForFunction(() => document.querySelector('.room iframe')?.contentWindow.S88LoopStudio?.kernel?.S88?.song, null, { timeout: 20000 }); await settle(1200);
  await ev(() => document.querySelector('.room iframe').contentWindow.S88LoopStudio.kernel.S88C.exec('song.edit', { ops: [{ op: 'set', path: ['bpm'], value: 97 }] })); void f; await p.locator('[data-k=putstudio]').click(); await p.waitForSelector('.fc-studio'); await settle(3000);
  const ac = (await track()).host; assert.equal(ac.id, 'acid'); assert.equal(ac.state.song.bpm, 97, 'as it was left'); assert(ac.state.song.tracks.length > 1);
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/acid.png' });
  const loud = await ev(async t => { const s = JSON.parse(JSON.stringify(window.S88.song)); s.tracks.forEach((x, i) => { x.solo = i === t ? 1 : 0; }); return window.S88Audition ? true : !!s; }, t); assert(loud);
  await ev(() => { document.querySelector('.fc-studio').contentWindow.S88LoopStudio.kernel.S88C.exec('song.edit', { ops: [{ op: 'set', path: ['bpm'], value: 101 }] }); }); await settle(900); assert.equal((await track()).host.state.song.bpm, 101, 'what is changed in it is an edit of the song');
  // a song that was kept is on the decks' list
  await ev(async () => { window.S88Doc.dispatch([window.S88Ops.set(['name'], 'MY OWN ONE')], { history: false }); await window.S88L.saveSongCopy(); }); await ev(() => window.S88Surface.page.g.enter('room:decks')); await p.locator('[data-k=deck1song]').click(); const mine = p.getByRole('menuitem', { name: /My own one/i }); assert((await mine.count()) >= 2, 'the open song, and the one that was kept'); await mine.last().click();
  await p.waitForFunction(() => ['READY', 'LOADING'].includes(window.S88App.dj.deck(1).state)); await p.waitForFunction(() => window.S88App.dj.deck(1).state === 'READY', null, { timeout: 60000 }); assert(await ev(() => /MY OWN ONE/i.test(window.S88App.dj.deck(1).name)));
  assert.deepEqual(errors, []); console.log('ok: a knob follows a controller, a studio is a track\'s instrument, a kept song is on a deck');
} finally { await b.close(); }
