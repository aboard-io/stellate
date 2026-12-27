// The lessons, the tutorials' card and the manual's cells in the page itself (ui/room-learn.js, ui/tutorials/card.js, ui/doc-cells-plane.js):
// a lesson is written, passed and put in the song as one step of undo; a key from the circle; a question is answered; a tutorial's first
// steps are done with the pointer, seen, and stay done after an undo; every tutorial reads; an example of the manual runs beside the song.
//   node tests/browser/run.mjs room-learn
import assert from 'node:assert';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(home('')); await page.waitForFunction(() => window.S88Surface && window.S88Surface.whole, null, { timeout: 60000 });
  await page.evaluate(() => { const l = window.S88Rooms.LIST.learn.for; for (const x of ['learn:', 'tut:']) if (!l.includes(x)) l.push(x); });
  const enter = id => page.evaluate(i => window.S88Surface.page.g.enter(i), id), K = k => page.locator('.r-learn [data-k="' + k + '"]'), undo = () => page.evaluate(() => window.S88C.exec('edit.undo', {}));

  // a chord lesson: written, passed, and in the song with one step of undo
  await enter('course:bass'); await page.waitForSelector('.r-learn .gpad svg'); const steps = () => page.evaluate(() => [window.S88Doc.history.length, window.S88.song.tracks.reduce((a, t) => a + t.patterns.length, 0)]), was = await steps();
  await page.focus('.r-learn .gpad'); await page.keyboard.press('Enter'); assert.equal(await page.locator('.r-learn .n').count(), 1, 'Enter writes a note'); await K('lundo').click(); assert.equal(await page.locator('.r-learn .n').count(), 0, 'Take back');
  const more = async name => { await K('lmore').click(); await page.locator('.pl-pop').getByText(name).first().click(); };
  await more('Show the answer'); await page.getByText('Model answer.',{exact:false}).first().waitFor(); assert.ok(!await page.evaluate(()=>S88Learn.state.progress.done['bass:0'])); await K('mine').click(); await page.waitForFunction(() => !document.querySelector('.r-learn .now').hidden); await K('mine').click();
  await more('Put it in the song'); assert.deepEqual(await steps(), [was[0] + 1, was[1] + 2], 'one step: the chords and the bass'); await undo(); assert.equal((await steps())[1], was[1], 'undone');

  await enter('learn:cof'); await K('cf0.7').click(); const key = () => page.evaluate(() => window.S88.song.key), k0 = await key(); await K('setkey').click(); assert.equal(await key(), 7); await undo(); assert.equal(await key(), k0);
  await enter('learn:ear'); await K('hear').click(); await K('an0').click(); assert.match(await page.locator('.r-learn .said').innerText(), /^(Yes|That was not)/);

  // a tutorial: the room is left, the card stays, and the song says when a step is done
  await enter('tut:rock');
  await page.locator('.tcard [data-k=tskip]').click();
  await page.waitForSelector('.tcard [data-k=tstart]'); assert.equal(await page.locator('.room .tcard').count(), 0); await page.click('[data-k=tstart]');
  const at = i => page.waitForFunction(n => window.S88TutorialCard.now.at === n && !document.querySelector('.r-learn'), i, { timeout: 30000 }), won = () => page.waitForFunction(() => window.S88TutorialCard.now.won && document.querySelector('.tcard h3 svg'), null, { timeout: 15000 }); await at(0);
  await page.click('.bar [data-k=tempo-menu]'); await page.locator('.pl-pop [role=slider]').first().focus(); for (let i = 0; i < 60 && await page.evaluate(() => Math.round(window.S88.song.bpm)) !== 132; i++) await page.keyboard.press(await page.evaluate(() => window.S88.song.bpm < 132) ? 'ArrowRight' : 'ArrowLeft'); await page.keyboard.press('Escape'); await won();
  while (await page.evaluate(() => Math.round(window.S88.song.bpm)) === 132) await undo(); await page.waitForTimeout(400); assert(await page.evaluate(() => window.S88TutorialCard.now.at === 0 && window.S88TutorialCard.now.won), 'done stays done after an undo, and nothing jumps'); await page.evaluate(() => window.S88C.exec('edit.redo', {})); await at(1);
  await page.click('[data-k=tnext]'); await page.click('[data-k=tshow]'); await page.waitForFunction(() => { const r = document.querySelector('.tring'); return document.querySelector('.draw [data-k=row0]') && r && !r.hidden; }, null, { timeout: 8000 });
  await page.evaluate(() => window.S88C.exec('note.add', { notes: [0, 8, 10].map(s => ({ s, n: 0, l: 1, v: 100 })) })); await at(3); await page.click('[data-k=tclose]'); assert.equal(await page.locator('.tcard, .tring').count(), 0);
  const bad = await page.evaluate(async () => { const out = []; for (const n of ['return', 'drop', 'bigger', 'acid', 'rock', 'minuet', 'mirror']) try { await window.S88TutorialCard.read(await (await fetch('tutorials/' + n + '.spl')).text()); } catch (e) { out.push(n + ': ' + e.message); } return out; }); assert.deepEqual(bad, []);

  // a cell of the manual
  const song = await page.evaluate(() => window.S88.song.id); await page.evaluate(async () => { await window.S88Rooms.need('doc-cells-plane.js'); const el = document.createElement('div'); el.id = 'chapter'; el.style.cssText = 'position:fixed;left:0;top:70px;width:400px;z-index:60;background:#fff'; el.innerHTML = '<pre></pre>'; document.body.append(el); window.S88PlaneCells.dress(el, { name: 'a-test', md: '```spl\nsong.init\nphrase.put track=1 bar=1 bars=1 text="c3@4 e3@4 g3@4 c4@4"\n```\n' }, window.S88Surface.page.g); });
  await page.click('#chapter .pcell button'); await page.waitForSelector('#chapter .pcell.on', { timeout: 40000 }); assert.equal(await page.evaluate(() => window.S88.song.id), song, 'the song is not touched'); await page.locator('#chapter button', { hasText: 'Use as the song' }).click(); assert.notEqual(await page.evaluate(() => window.S88.song.id + window.S88.song.name), song); await undo(); assert.equal(await page.evaluate(() => window.S88.song.id), song);
  assert.equal(await page.evaluate(() => window.S88PlaneCells.address('#/open/course/bass/9')), 'course:bass/in');
  assert.deepEqual(errors, []); console.log('room-learn: ok');
} finally { await browser.close(); }
