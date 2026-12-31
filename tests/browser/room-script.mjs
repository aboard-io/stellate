// The Script room in the page itself (ui/room-script.js): a library script run on the open song is one step of undo, one that stops
// changes nothing, a declared slider runs it again in place, a copy is heard, and the console does what it is told.
//   node tests/browser/run.mjs room-script
import assert from 'node:assert';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(home('')); await page.waitForFunction(() => window.S88Surface && window.S88Surface.whole, null, { timeout: 60000 });
  const enter = id => page.evaluate(i => window.S88Surface.page.g.enter(i), id), run = async () => { await page.click('[data-k=script-run]'); await page.waitForFunction(() => { const b = document.querySelector('[data-k=script-run]'); return b && !b.disabled && document.querySelector('.r-script [role=status]'); }); }, side = () => page.locator('.r-script .beside').innerText();
  const state = () => page.evaluate(() => ({ bpm: window.S88.song.bpm, steps: window.S88Doc.history.length, fx: window.S88.song.tracks[4].inserts.length }));
  await page.evaluate(() => { window.S88Surface.page.g.U.t = 4; }); await enter('spl:effects/string'); await page.waitForSelector('.r-script [data-k=script-text] .cm-content');

  const was = await state(); await run(); let now = await state(); assert.equal(now.fx, was.fx + 1, 'the effect is on the chosen sound'); assert.equal(now.steps, was.steps + 1, 'one step of undo'); assert.match(await side(), /an effect put on it/);
  await page.keyboard.press('Meta+z'); if ((await state()).fx !== was.fx) await page.evaluate(() => window.S88C.exec('edit.undo', {})); assert.deepEqual(await state(), was, 'undone');

  await page.click('[data-k=script-hear]'); await page.waitForFunction(() => /Playing a copy/.test(document.querySelector('.r-script .beside').textContent), null, { timeout: 40000 }); assert.deepEqual(await state(), was, 'the song is as it was'); await page.click('[data-k=script-hear]');

  await page.evaluate(() => window.S88Surface.page.g.enter('room:script')); await page.waitForFunction(() => document.querySelectorAll('.room').length === 1 && document.querySelector('.r-script h2').textContent === 'New script');
  const write = async text => { await page.fill('.r-script [data-k=script-text] .cm-content', text); };
  // (a short script: every line of it is drawn)
  const written = () => page.evaluate(() => [...document.querySelectorAll('.r-script [data-k=script-text] .cm-line')].map(l => l.textContent).join('\n'));
  await write('use "controls"\nlet speed = slider("speed", "Speed", 60, 180, 99)\nsong.bpm value=speed.value\n'); await run(); assert.equal((await state()).bpm, 99);
  await page.focus('.r-script .beside [role=slider]'); await page.keyboard.press('ArrowRight'); await page.waitForFunction(() => window.S88.song.bpm > 99); assert.equal((await state()).steps, was.steps + 1, 'the slider\u2019s run takes the place of the last');
  await write('song.bpm value=70\nsong.bpm value=nowhere\n'); const before = await state(); await run(); assert.match(await side(), /stopped at line 2/); assert.deepEqual(await state(), before, 'a script that stops changes nothing');
  await page.fill('#spl-line', 'bpm 133'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.S88.song.bpm === 133); assert.match(await page.locator('.r-script .log').innerText(), /bpm 133/);
  // the words that reach further than the song's numbers: recordings (River's voice, its ninth sound), genres and files
  const line = async (text, want) => { await page.fill('#spl-line', text); await page.keyboard.press('Enter'); await page.waitForFunction(w => new RegExp(w).test([...document.querySelector('.r-script .log').children].slice(-6).map(e => e.textContent).join('\n')), want, { timeout: 40000 }).catch(async () => { throw new Error(text + ' said ' + (await page.locator('.r-script .log').innerText()).slice(-300)); }); };
  await page.evaluate(() => { window.S88Surface.page.g.U.t = 8; }); const clip = () => page.evaluate(() => window.S88.song.tracks[8].clips[0]), was0 = await clip();
  await line('clips list', '1 .*bar'); await line('clip 1 gain -9', 'Clip 1: gain -9'); assert.equal((await clip()).gain, -9); await line('clip 1 wobble', 'Usage'); await line('clip 1 gain 99', 'from -60 to 24'); await page.evaluate(() => window.S88C.exec('edit.undo', {})); assert.deepEqual(await clip(), was0);
  await line('clip 1 tempo find', 'BPM|no steady tempo'); await line('genre house', 'House|HOUSE'); await line('genre tempo', 'tempo: '); await line('export wibble', 'export|wibble');
  // tests: a button for the ones in the script, the console for one just written and for the machine's own by name
  const pressTest = async text => {
    await write(text);
    await page.click('[data-k=script-test]');
    await page.waitForFunction(() => /pass|fail|stop/i.test(document.querySelector('.r-script .beside').textContent), null, { timeout: 60000 });
    return side();
  };
  const kept = await state();
  const up = n => `def up(p)\n  return p + ${n}\nend\ntest "a fifth up"\n  expect up(60) is 67\nend\n`;
  assert.match(await pressTest(up(7)), /The test passed/);
  assert.match(await pressTest(up(6)), /1 of 1 test failed[\s\S]*67/);
  await line('test "sevenths" for a in [1, 2] expect a * 7 % 7 is 0 end', 'ok .*sevenths');
  await line('test', 'It passed');
  await line('test theory', 'All \\d+ passed');
  assert.deepEqual(await state(), kept, 'the song is as it was');
  // what is left over is said under the script before it runs, and Shift+Alt+F lays it out in one undo
  await write('use "euclid"\nlet  spare=[1,2]\nif true\nsay "hello"\nend\n');
  await page.waitForFunction(() => /is used|never used/.test(document.querySelector('.r-script .errs.note')?.textContent || ''));
  await page.focus('.r-script [data-k=script-text] .cm-content'); await page.keyboard.press('Shift+Alt+KeyF');
  assert.equal(await written(), 'use "euclid"\nlet spare = [1, 2]\nif true\n  say "hello"\nend\n');
  assert.deepEqual(errors, []); console.log('room-script: ok');
} finally { await browser.close(); }
