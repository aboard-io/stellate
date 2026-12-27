// A control turned while notes are recorded: its Undo has the control back and leaves the notes, and the next one takes the notes.
//   node tests/browser/run.mjs fader-record
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch(), errors = [], bad = [];
const check = async (what, work) => { try { await work(); console.log('ok   ' + what); } catch (e) { bad.push(what); console.log('FAIL ' + what + ': ' + String(e.message).split('\n').slice(0, 8).join(' ')); } };
/** what the engine sends when it has written a note (on a step of its own: the same note twice is one note), as ui/bridge.js puts it in the song */
const record = (p, s) => p.evaluate(s => { const M = window.S88, song = JSON.parse(JSON.stringify(M.song)); song.tracks[0].patterns[0].notes.push(M.note({ s, n: 64, l: 1, v: 90 })); window.S88Doc.engineSong(song, 'RECORDED'); }, s);
const undo = p => p.evaluate(() => window.S88C.exec('edit.undo'));
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errors.push(e.message));
  await p.goto(home('#mix')); await p.waitForFunction(() => window.S88Surface?.whole && document.querySelector('.draw .mxall')?.children.length); await p.waitForTimeout(500);
  await p.evaluate(() => { const M = window.S88, s = JSON.parse(JSON.stringify(M.song)); s.tracks = [M.newTrack(0, { name: 'ONE', mode: 0 }), M.newTrack(1, { name: 'TWO', mode: 0 })]; s.scenes = s.scenes.slice(0, 1).map(x => ({ ...x, pats: [0, 0] })); delete s.sections; window.S88Doc.load(s); }); await p.waitForTimeout(300);
  const now = path => p.evaluate(path => { const s = window.S88.song; return { v: path.reduce((o, k) => o?.[k], s), notes: s.tracks[0].patterns[0].notes.length, steps: window.S88Doc.history.length }; }, path);

  for (const [name, sel, path, dy] of [['a fader of the mixer', '[data-strip=t1] .rg.up', ['tracks', 1, 'level'], 1], ['the master', '[data-strip=master] .rg.up', ['master'], 1]]) await check(name, async () => {
    const was = await now(path); await p.waitForTimeout(400); const b = await p.locator(sel).first().boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + 12 * dy, { steps: 3 }); await record(p, was.notes + 1); await p.mouse.move(x, y + 24 * dy, { steps: 3 }); await record(p, was.notes + 2); await p.mouse.move(x, y + 36 * dy, { steps: 3 });
    assert.notEqual((await now(path)).v, was.v, 'heard as it turns'); await p.mouse.up(); await p.waitForTimeout(100); const end = await now(path); assert.equal(end.notes, was.notes + 2);
    await undo(p); let is = await now(path); assert.equal(is.v, was.v, 'the control is back at once'); assert.equal(is.notes, was.notes + 2, 'the notes stay');
    await undo(p); is = await now(path); assert.equal(is.notes, was.notes + 1); assert.equal(is.v, was.v); await undo(p); assert.equal((await now(path)).notes, was.notes, 'the notes go after it');
    for (let i = 0; i < 3; ++i) await p.evaluate(() => window.S88C.exec('edit.redo')); assert.deepEqual(await now(path), end, 'and all of it can be done again');
  });
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
if (bad.length) { console.error(bad.length + ' failed'); process.exit(1); }
console.log('a control turned while notes are recorded: OK');
