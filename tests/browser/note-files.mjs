// A MIDI file and a MusicXML file opened on the page (ui/note-files.js): the song they make is heard, its card says what came in, undo
// brings the old song back, and the parts go into the song that was open. Then the notes go out from Export, as both.
//   node tests/browser/run.mjs note-files
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, studio } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), k = id => page.locator(`[data-k=${id}]`);
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
try {
  await page.goto(new URL('surface.html', studio()).href); await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await page.evaluate(() => window.S88Rooms.need('note-files.js'));
  const now = () => page.evaluate(() => ({ name: window.S88.song.name, tracks: window.S88.song.tracks.length, song: JSON.stringify(window.S88.song.tracks) })), old = await now();
  const open = (kind, name) => page.evaluate(async ([kind, name]) => { const sc = window.S88Score.fromSong(window.S88Schema.migrate(await (await fetch('songs/fugue.json')).json())), f = new File([kind === 'mid' ? window.S88MidiFile.write(sc) : window.S88MusicXml.write(sc).text], name); if (!window.S88NoteFiles.is(f)) throw new Error('not known'); await window.S88NoteFiles.open(window.S88Surface.page.g, f); }, [kind, name]);
  const loud = () => page.waitForFunction(() => window.S88Surface.page.g.playing() && (window.S88.masterMeter || 0) > 0.01, null, { timeout: 15000 });
  for (const [kind, name] of [['mid', 'little.mid'], ['xml', 'little.musicxml']]) {
    await open(kind, name); await page.locator('.nf-card').waitFor(); assert.match(await page.locator('.nf-card').innerText(), /3 sounds, 233 notes/); assert.equal((await now()).tracks, 3); await k('nfok').click(); assert.equal(await page.locator('.nf-card').count(), 0);
    await page.evaluate(() => window.S88Surface.page.g.play()); await loud(); await page.waitForFunction(() => window.S88Surface.page.g.barNow() > 0.2, null, { timeout: 15000 }); await page.evaluate(() => window.S88Surface.page.g.play());
    await page.evaluate(() => window.S88C.exec('edit.undo')); const back = await now(); assert.equal(back.name, old.name); assert.equal(back.song, old.song, 'one undo brings the old song back');
  }
  await open('mid', 'little.mid'); await k('nfadd').click(); await page.waitForFunction(n => window.S88.song.tracks.length === n, old.tracks + 3); assert.match(await page.locator('.nf-card h2').innerText(), /^Added to/); assert.equal((await now()).name, old.name); await page.keyboard.press('Escape'); assert.equal(await page.locator('.nf-card').count(), 0);
  await page.evaluate(() => window.S88C.exec('edit.undo')); assert.equal((await now()).song, old.song);
  await page.evaluate(() => window.S88Surface.visit('room:export/in', 0)); await k('exgo').waitFor(); await k('ex-mix').click(); await k('ex-midi').click(); await page.getByRole('group', { name: 'Written as' }).or(page.getByRole('radiogroup', { name: 'Written as' })).getByText('Both').click(); await page.getByText('As they are written').click();
  const [file] = await Promise.all([page.waitForEvent('download'), k('exgo').click()]); assert.match(file.suggestedFilename(), /\.zip$/); const z = readFileSync(await file.path()).toString('latin1'); assert.match(z, /\.mid/); assert.match(z, /score-partwise version="4.0"/);
  assert.deepEqual(errors, []); console.log('note-files: ok');
} finally { await browser.close(); }
