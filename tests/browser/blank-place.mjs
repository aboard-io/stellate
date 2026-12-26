// A press on an empty place of the song (ui/daw-tracks.js): a new clip there, and the track's other clips to put there instead.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch(), errors = [], shots = process.env.SHOTS;
try {
  for (const [name, o] of [['desk', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
    const p = await (await browser.newContext({ ...o, serviceWorkers: 'block' })).newPage(), why = name + ': ';
    p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
    await p.goto(home('#song')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 }); await p.waitForTimeout(600);
    const state = () => p.evaluate(() => ({ song: JSON.stringify([S88.song.scenes, S88.song.sections, S88.song.tracks[1].patterns.map(q => [q.name, q.notes.length])]), n: S88.song.tracks[1].patterns.length, at: S88Surface.page.g.patAt(0, 1), other: S88.song.sections.map((_, k) => S88Surface.page.g.patAt(k, 1)) }));
    const place = p.locator('[data-k="c0.1"]'), press = async () => { await place[name === 'phone' ? 'tap' : 'click'](); await p.waitForTimeout(600); };
    const was = await state(), list = p.locator('.pl-pop').last(); assert.equal(was.at, -1, why + 'the bass rests at first');
    const undo = async () => { await p.evaluate(() => S88C.exec('edit.undo')); await p.waitForTimeout(300); };
    await press(); const now = await state();
    if (shots) await p.screenshot({ path: `${shots}/blank-${name}.png` });
    assert.equal(now.n, was.n + 1, why + 'a new clip'); assert(now.at >= was.n, why + 'is there'); assert.deepEqual(now.other.slice(1), was.other.slice(1), why + 'and nowhere else');
    // another one of the track's own instead: the new one is gone again, and all of it is one step
    await list.getByText('Riff', { exact: true }).first().click(); await p.waitForTimeout(400);
    const put = await state(); assert.equal(put.n, was.n, why + 'no empty clip is left'); assert(put.at >= 0 && put.at < was.n, why + 'the one that was chosen is there');
    assert.deepEqual(put.other.slice(1), was.other.slice(1), why + 'and there alone');
    await undo(); assert.equal((await state()).song, was.song, why + 'one step back');
    // the list closed: the new one stays, and one step takes it away
    await press(); await p.keyboard.press('Escape'); await p.waitForTimeout(200); assert.equal((await state()).n, was.n + 1, why + 'it stays when the list is closed');
    await undo(); assert.equal((await state()).song, was.song, why + 'and goes in one step');
    // two presses: the notes, and no list
    if (name === 'desk') {
      await place.dblclick(); await p.waitForTimeout(600);
      assert.equal(await p.locator('.pl-pop').count(), 0, 'no list after a double click'); assert.equal(await p.evaluate(() => S88Surface.page.g.U.tab), 'notes', 'its notes are open');
      await undo(); assert.equal((await state()).song, was.song, 'one step back from there too');
    }
    await p.context().close();
  }
  assert.deepEqual(errors, []); console.log('blank-place: ok');
} finally { await browser.close(); }
