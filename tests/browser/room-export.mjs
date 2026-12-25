// Export and Decks, the two rooms (ui/room-export.js, ui/room-decks.js): a few bars chosen on the drawn song and made into a file and
// its notes, and into a video whose pictures are given the sound and have the clock to themselves; the master changed from here and undone; two songs on the decks, matched, faded across, and quiet once left.
//   node tests/browser/run.mjs room-export
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); const k = id => page.locator(`[data-k=${id}]`);
try {
  await page.goto(home('')); await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await page.evaluate(() => window.S88Surface.visit('room:export/in', 0)); await k('exgo').waitFor();
  assert.match(await page.locator('.ex-sum').innerText(), /^3:42 .*The song\. About \d+ MB/);
  /* (measured in one go: the strip may be drawn anew at any moment) */ const s = await page.waitForFunction(() => { const r = document.querySelector('.ex-strip')?.getBoundingClientRect(); return r?.width ? { x: r.x, y: r.y, width: r.width } : null; }).then(q => q.jsonValue()), bar = b => s.x + (b + .5) / 96 * s.width; await page.mouse.move(bar(28), s.y + 50); await page.mouse.down(); await page.mouse.move(bar(29), s.y + 50, { steps: 4 }); await page.mouse.up(); assert.equal(await page.locator('.ex-said').innerText(), 'Bars 29 to 30');
  await k('ex-midi').click(); const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), k('exgo').click()]); assert.equal(file.suggestedFilename(), 'RIVER bars 29-30.zip'); await page.locator('.ex-ok').waitFor(); assert.match(await page.locator('.ex-ok').innerText(), /Saved RIVER bars 29-30\.zip/);
  const zip = readFileSync(await file.path()).toString('latin1'); assert(/PK\x01\x02[^]*\.mid/.test(zip) && /PK\x01\x02[^]*\.wav/.test(zip), 'the notes and the mix are in it');
  await k('ex-midi').click(); await k('ex-mix').click(); assert.equal(await k('exgo').isDisabled(), true); await k('ex-mix').click();
  // the mix alone: two bars of music in a WAV
  const [one] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), k('exgo').click()]), w = readFileSync(await one.path()); assert.match(one.suggestedFilename(), /\.wav$/); await page.locator('.ex-ok').waitFor();
  const secs = await page.evaluate(() => { const m = window.S88.tempoMap(window.S88.song); return m ? m.at(480) - m.at(448) : 32 * 15 / window.S88.song.bpm; }), rate = w.readUInt32LE(24), frame = w.readUInt16LE(32), data = w.indexOf('data') + 8, wide = frame / w.readUInt16LE(22);
  assert.equal(w.toString('latin1', 0, 4) + w.toString('latin1', 8, 12), 'RIFFWAVE'); assert((w.length - data) / frame >= Math.floor(secs * rate) - 1, 'all of the two bars'); let loud = 0; for (let i = data; i + wide <= w.length; i += wide) loud = Math.max(loud, Math.abs(w.readInt16LE(i + wide - 2))); assert(loud > 1000, 'there is music in it: ' + loud);
  const era = () => page.evaluate(() => window.S88App.eraNow()?.name || ''); await k('exera').selectOption({ index: 1 }); await page.waitForFunction(() => window.S88App.eraNow(), null, { timeout: 30000 }); await page.evaluate(() => window.S88C.exec('edit.undo')); assert.equal(await era(), '');

  // the video, with the drawer's stage asking to be drawn all the while
  await page.evaluate(async () => { const g = window.S88Surface.page.g, VE = window.S88VideoEngine, was = VE.renderFrame, q = window.seen = { film: 0, during: 0, other: 0, heard: 0, back: 0 }; await g.X.videoReady(); let last = 0; const st = document.createElement('canvas'); st.className = 'stage'; document.body.append(st);
    VE.renderFrame = (p, o, c, m) => { if (c === st) q[g.X.film.on ? 'during' : 'other']++; else { q.film++; if (o.audio.scope.length === 1600 && o.audio.bins.length === 24 && Math.max(...o.audio.bins) > 60) q.heard++; } if (o.nowMs < last) q.back++; last = o.nowMs; return was(p, o, c, m); };
    // (a film that is made waits for each of its pictures: that way is its own)
    const exact = VE.exactFrame; VE.exactFrame = (p, o, c) => { q.film++; if (o.audio.scope.length === 1600 && o.audio.bins.length === 24 && Math.max(...o.audio.bins) > 60) q.heard++; if (o.nowMs < last) q.back++; last = o.nowMs; return exact(p, o, c); }; window.poke = setInterval(() => { const U = g.U, k = [U.tab, U.shut]; U.tab = 'video'; U.shut = false; g.X.drawFrame(0); [U.tab, U.shut] = k; }, 15); });
  await k('ex-mix').click(); await k('ex-video').click(); const [clip] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), k('exgo').click()]); assert.match(clip.suggestedFilename(), /^RIVER bars 29-30\.(webm|mkv)$/); await page.locator('.ex-ok').waitFor(); await page.waitForTimeout(300);
  const seen = await page.evaluate(() => { clearInterval(window.poke); document.querySelector('body > .stage').remove(); return window.seen; }); assert.ok(seen.film > 130 && seen.heard > 100, 'the pictures are given the sound ' + JSON.stringify(seen)); assert.ok(seen.other > 0); assert.equal(seen.during, 0, 'the stage waits'); assert.equal(seen.back, 0, 'the clock never goes back'); await k('ex-video').click(); await k('ex-mix').click();

  // the decks. Two short songs, so the sound is ready soon
  const before = await page.evaluate(() => JSON.stringify(window.S88.song)); await page.evaluate(() => { window.S88C.exec('dj.song', { deck: 0, file: 'necklaces.json' }); window.S88C.exec('dj.song', { deck: 1, file: 'euclid.json' }); window.S88Surface.visit('room:decks/in', 0); }); await page.waitForFunction(() => window.S88App.dj.ready(), null, { timeout: 120000 }); await page.waitForTimeout(200);
  const deck = n => page.evaluate(n => { const d = window.S88App.dj.deck(n); return { name: d.name, playing: d.playing, pos: d.pos, tempo: d.tempo, loud: Math.max(...d.peaks) }; }, n); assert.ok((await deck(0)).loud > .05 && (await deck(1)).loud > .05);
  await k('deck1match').click(); assert.ok(Math.abs((await deck(1)).tempo - (await deck(0)).tempo) < .1); await k('deck0play').click(); await page.keyboard.press('b'); await page.waitForTimeout(300); const a = await deck(0); assert.ok(a.playing && a.pos > 0 && (await deck(1)).playing);
  await k('xf').focus(); await page.keyboard.press('End'); assert.equal(await page.evaluate(() => window.S88App.dj.xf()), 100); await page.keyboard.press('Escape'); await page.waitForTimeout(300); assert.equal((await deck(0)).playing || (await deck(1)).playing, false);
  // the sets for other programs, by the command alone, and a track through the master
  const other = await page.evaluate(async () => { const r = await window.S88C.exec('song.export', { als: true, abl: true, dawproject: true }); return r.error || r.made.map(x => [x.name.replace(/^.*\./, ''), x.blob.size > 1000]); }); assert.deepEqual(other, [['als', true], ['dawproject', true], ['abl', true]]);
  const thru = await page.evaluate(async () => { const r = await window.S88C.exec('song.export', { stems: true, stemsThroughMaster: true, bext: true, range: 'bars', from: 1, to: 1, tail: 0 }); return r.error || r.files; }); assert(Array.isArray(thru) && thru.some(n => /^Stems\//.test(n)), JSON.stringify(thru));
  assert.equal(await page.evaluate(() => JSON.stringify(window.S88.song)), before); assert.deepEqual(errors, []); console.log('room-export: ok');
} finally { await browser.close(); }
