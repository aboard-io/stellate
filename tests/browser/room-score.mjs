// The score, as a room: staves for the sounds chosen, a note chosen by pressing it and moved by the arrows, the metre, and a tune written as text.
import { chromium, home } from './site.mjs';
import assert from 'node:assert/strict';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('pageerror', e => errs.push(String(e)));
try {
  await p.goto(home()); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => { const g = window.S88Surface.page.g, s = window.S88.song, t = s.tracks.findIndex(x => x.mode === 0); g.U.t = t; g.U.k = s.sections.findIndex((q, k) => { const i = g.patAt(k, t); return i >= 0 && s.tracks[t].patterns[i].notes.length > 2; }); window.S88Surface.visit('room:score/in', 0); });
  await p.waitForSelector('.r-score .sc-bars .score-note', { timeout: 20000 });
  const state = () => p.evaluate(() => { const S = window.S88App.U.roll, s = window.S88.song, U = window.S88Daw.ui, c = S.editCell; return { t: U.t, sel: S.sel, note: c && S.sel[0] != null ? s.tracks[U.t].patterns[c.p].notes[S.sel[0]] : null, notes: c ? s.tracks[U.t].patterns[c.p].notes.length : 0, meter: s.meter, len: c && s.tracks[U.t].patterns[c.p].len }; });

  await p.locator('.r-score .sc-bars .score-note').first().click({ force: true }); const a = await state(); assert.equal(a.sel.length, 1, 'a press chooses a note'); assert.equal(await p.locator('.r-score .ring').count(), 1, 'and it is ringed');
  await p.keyboard.press('ArrowUp'); const u = await state(); assert.ok(u.note.n > a.note.n && u.note.n <= a.note.n + 3, 'up is the next pitch of the key'); await p.keyboard.press('Shift+ArrowDown'); assert.equal((await state()).note.n, u.note.n - 12, 'with Shift, an octave');
  await p.evaluate(() => { window.S88Doc.undo(); window.S88Doc.undo(); }); await p.waitForTimeout(200); assert.equal(await p.locator('.r-score .sc-bars .score-note').count() > 0, true, 'still drawn after undo');

  const staves = () => p.locator('.r-score .sc-metre').count(), one = await staves(), other = await p.evaluate(t => window.S88.song.tracks.findIndex((x, i) => i !== t && x.mode !== 4), a.t); await p.locator(`[data-k=staff${other}]`).click(); assert.equal(await staves(), one + 1, 'a staff for each sound chosen');
  await p.locator('[data-k=beats]').selectOption({ index: 2 }); assert.equal((await state()).meter.num, 3, 'the metre is the song\u2019s');
  await p.locator('[data-k=text]').click(); await p.locator('[data-k=whose]').selectOption({ index: a.t < other ? 0 : 1 }); await p.locator('[data-k=abc]').fill('X:1\nM:4/4\nL:1/4\nK:C\nC D E F |'); await p.locator('[data-k=write]').click(); await p.waitForTimeout(250); const w = await state(); assert.equal(w.notes, 4, 'the tune is written in'); assert.equal(await p.locator('.r-score .rbar').innerText().then(x => /false|undefined/.test(x)), false);
  const saves = async name => { await p.locator('[data-k=save]').click(); return (await Promise.all([p.waitForEvent('download'), p.getByRole('menuitem', { name }).click()]))[0].suggestedFilename(); }; assert.match(await saves(/Score as SVG/), /score\.svg$/); assert.match(await saves(/MusicXML/), /\.musicxml$/);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(500); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'fits a phone');
  // a long piece: only what is near is engraved, the line goes by as it plays, and the bar that sounds is the one that is lit
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.evaluate(async () => { await window.S88Rooms.need('kernel.js', 'song-runner.js'); const r = await window.S88Songs.run(await (await fetch('spl/scores/chopin-fantaisie-impromptu.spl')).text()); window.S88Daw.ui.t = 0; window.S88Daw.ui.k = 0; window.S88C.exec('song.load', { song: r.song, fresh: true }); });
  await p.waitForFunction(() => document.querySelectorAll('.r-score .sc-metre').length === 2 && document.querySelector('.r-score .score-finger') && document.querySelector('.r-score .chord'));
  const seen = () => p.evaluate(() => { const e = document.querySelector('.r-score .paper'); return { x: e.scrollLeft, wide: e.scrollWidth, drawn: e.querySelectorAll('.sc-bars').length, bar: +e.querySelector('.sc-now').dataset.bar, at: Math.floor(window.S88Surface.page.g.barNow()) + 1 }; });
  const still = await seen(); assert.ok(still.wide > 60000 && still.drawn < 9, `a window of the song is drawn (${still.drawn})`);
  await p.evaluate(() => window.S88C.exec('transport.from', { bar: 60 })); await p.waitForTimeout(2500); const on = await seen(); assert.ok(on.x > still.x + 5000 && on.drawn < 12, 'the line has gone on, and what is far off is let go'); assert.ok(Math.abs(on.bar - on.at) <= 1, 'the bar that sounds is lit'); await p.waitForTimeout(1200); assert.ok((await seen()).x > on.x, 'and it goes on');
  await p.evaluate(() => window.S88C.exec('transport.play', { on: false }));
  await p.evaluate(() => window.S88C.exec('transport.locate', { bar: 30 })); await p.waitForTimeout(1200);
  assert.ok(await p.evaluate(() => { const a = document.querySelector('.r-score .sc-now').getBoundingClientRect(), b = [...document.querySelectorAll('.r-score .bn')].find(e => e.textContent === document.querySelector('.r-score .sc-now').dataset.bar)?.getBoundingClientRect(); return b && Math.abs(a.left - b.left) < 45; }), 'stopped, the light is on its own bar');
  await p.locator('[data-k=fingers]').click(); assert.equal(await p.locator('.r-score .score-finger').count(), 0, 'fingers can be put away');
  // a song may have no parts yet
  await p.evaluate(() => { const s = structuredClone(window.S88.song); s.sections = []; window.S88C.exec('song.load', { song: s, fresh: true }); });
  await p.locator('.r-score .rnone').waitFor({ timeout: 10000 });
  assert.deepEqual(errs, []); console.log('room-score: ok');
} finally { await b.close(); }
