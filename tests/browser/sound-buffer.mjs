// The page's buffer (docs/SOUND-BUFFER.md): a song put on is rehearsed off the sound's thread, and a Play meanwhile waits a moment at
// most. Another buffer is another engine, prepared beside the first: the song, the mode, the place, the metronome, the clock and the
// recordings are in it. A Play while it is prepared, or a failure, and the first engine goes on.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] }), p = await browser.newPage(), errors = [];
p.on('pageerror', e => errors.push(e.message));
const until = (f, arg = null, ms = 20000) => p.waitForFunction(f, arg, { timeout: ms }), rest = () => until(() => !S88SoundCarry.atWork(S88.status));
/** the loudest sample there is, once something is heard: within two bars @returns {Promise<number>} */
const loud = () => p.evaluate(async () => { let top = 0; for (let i = 0; i < 200 && top < 0.02; ++i) { for (const x of S88Web.masterScope() || []) top = Math.max(top, Math.abs(x)); await new Promise(r => setTimeout(r, 20)); } return top; });
const state = () => p.evaluate(async () => { const s = await S88.call('settings'); return { song: await S88.call('getSong'), takes: await S88.call('audioList'), mode: s.mode, metro: s.metro, quant: s.quant }; });
try {
  await p.goto(home()); await until(() => window.S88Surface?.whole && window.S88Web?.soundBuffer?.(), null, 60000);
  await p.mouse.click(5, 5); await until(() => S88Web.context().state === 'running'); await p.evaluate(() => S88Web.banks());
  assert.equal(await p.evaluate(() => S88Web.soundBuffer().choice), 'AUTO');

  // a cello, eight bars: rehearsed, and heard at a Play that did not wait for the whole of it
  const played = await p.evaluate(async () => {
    const g = S88Surface.page.g, s = g.blankSong(), r = await fetch('presets/patches.json').then(r => r.json()), v = (r.patches || r).find(x => x.name.startsWith('Cello, model'));
    s.tracks[0].patch = v.patch || v; s.tracks[0].patterns[0].len = 16; s.tracks[0].patterns[0].notes = [{ s: 0, n: 48, l: 14, v: 100 }]; s.sections = [{ ...s.sections[0], bars: 8 }];
    S88.rehearsed = null; g.openSong(s); S88.flush();
    const from = performance.now(); await S88.call('play'); return performance.now() - from;
  });
  assert.ok(played < 1500, 'Play came after ' + played); await until(() => S88.status.transport.playing);
  assert.ok(await loud() > 0.01, 'the cello is heard'); await until(() => S88.rehearsed, null, 60000);
  assert.ok(await p.evaluate(() => S88.rehearsed.heard > 0), 'and it was rehearsed'); await p.evaluate(() => S88.call('stop')); await rest();

  // what a song does not hold: a recording, the place, the metronome, the clock
  await p.evaluate(async () => {
    const x = new Float32Array(150000); for (let i = 0; i < x.length; ++i) x[i] = Math.sin(i / 20) / 4;
    window.take = await S88Web.takePut(0, { name: 'HUM', rate: 48000 }, x); await S88.call('locate', { bar: 5 }); await S88.call('transport', { metro: 1, quant: 4 }); S88Web.midiSetup({ src: 1 }); window.was = S88Web.context(); window.node = S88Web.output();
    S88.watch({ master: true }, 'level', () => { window.levels = (window.levels || 0) + 1; });
  }).catch(e => { throw new Error('what is set up: ' + e.message); });
  const before = await state(), latency = await p.evaluate(() => was.baseLatency);

  // a failure while it is prepared: nothing changed, and it still plays
  await p.waitForTimeout(800); await p.evaluate(() => { window.fill = S88SoundCarry.fill; window.fails = 0; S88SoundCarry.fill = async () => { ++fails; throw new Error('no room'); }; S88Web.soundBuffer().choose('SONGS'); });
  await until(() => window.fails); await p.waitForTimeout(300); assert.ok(await p.evaluate(() => S88Web.context() === was && S88Web.output() === node && was.state === 'running'), 'the first engine goes on');
  // a Play while it is prepared: it plays, on the first engine
  await p.evaluate(async () => { S88SoundCarry.fill = async (...a) => { const r = await fill(...a); window.began = true; await S88.call('locate', { bar: 5 }); await S88.call('play'); return r; }; S88Web.soundBuffer().choose('SONGS'); });
  await until(() => window.began && S88.status.transport.playing); await p.waitForTimeout(500); assert.ok(await p.evaluate(() => S88Web.context() === was && S88.status.transport.playing), 'and is not taken from under a Play');
  await p.evaluate(() => { S88SoundCarry.fill = fill; return S88.call('stop'); }); await rest(); await p.waitForTimeout(800);

  await p.evaluate(() => S88Web.soundBuffer().choose('SONGS')); await until(() => S88Web.context() !== was && S88Web.context().state === 'running');
  const after = await p.evaluate(() => S88Web.context().baseLatency); assert.ok(after > latency, latency + ' then ' + after);
  assert.deepEqual(await state(), before, 'all of it is there'); assert.equal(before.metro, true); assert.ok(before.takes.some(t => t.name === 'HUM'));
  await until(() => was.state === 'closed'); await p.evaluate(() => { window.levels = 0; }); await until(() => window.levels > 3);
  await p.evaluate(() => { S88Web.midiSetup({ src: 0 }); return S88.call('play'); }); await until(() => S88.status.transport.playing);
  assert.ok(await p.evaluate(() => S88.status.transport.bar) >= 5, 'from the place it was put'); assert.ok(await loud() > 0.01, 'the cello is heard again');

  // the engine made again after a failure, as it plays
  await p.evaluate(() => S88Web.revive()); await until(() => S88.revived && S88.status.transport.playing); assert.ok(await loud() > 0.01); assert.equal(await p.evaluate(() => S88.call('settings').then(s => s.metro)), true);
  await p.evaluate(() => S88.call('stop')); await p.evaluate(() => S88Surface.page.g.enter('room:io'));
  const pick = p.locator('select', { has: p.locator('option[value=SONGS]') }).first();
  await pick.waitFor({ timeout: 20000 });
  if (process.env.PICTURES) await p.screenshot({ path: process.env.PICTURES + '/buffer.png' });
  assert.equal(await pick.inputValue(), 'SONGS'); await pick.selectOption('AUTO'); assert.equal(await p.evaluate(() => S88Web.soundBuffer().choice), 'AUTO');
  assert.deepEqual(errors, []); console.log('ok   the buffer went from ' + (latency * 1000).toFixed(0) + ' to ' + (after * 1000).toFixed(0) + ' ms, and all that was there is there');
} finally { await browser.close(); }
