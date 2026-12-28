// Working in the notes on a phone (ui/daw-notes.js): a finger that moves scrolls and writes nothing, two fingers write nothing,
// a tap writes one note, and the size is by hand and is kept.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch(), errors = [];
try {
  for (const track of [2, 0]) {
    const why = track ? 'notes: ' : 'drums: ';
    const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 };
    const context = await browser.newContext(phone), p = await context.newPage(), cdp = await context.newCDPSession(p);
    p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
    await p.goto(home(`#t${track}.p3`));
    await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
    const roll = p.locator('.draw .roll.ne');
    await roll.waitFor();
    await p.waitForTimeout(700);

    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
    const move = async (from, to, steps = 8) => {
      await touch('touchStart', from);
      for (let i = 1; i <= steps; i++) {
        await touch('touchMove', from.map(([x, y], j) => [x + (to[j][0] - x) * i / steps, y + (to[j][1] - y) * i / steps]));
        await p.waitForTimeout(16);
      }
      await touch('touchEnd', []);
      await p.waitForTimeout(500);
    };
    const notes = () => p.evaluate(t => JSON.stringify(window.S88.song.tracks[t].patterns.map(q => q.notes)), track);
    const count = async () => JSON.parse(await notes()).flat().length;
    const see = () => roll.evaluate(r => {
      const q = r.querySelector('[data-k=roll]');
      return { left: r.scrollLeft, top: r.scrollTop, end: r.scrollWidth - r.clientWidth, size: [q.offsetWidth, q.offsetHeight] };
    });
    const box = await roll.boundingBox(), x = box.x + box.width * 0.6, y = box.y + box.height * 0.5;
    assert(box.height > 300, why + 'room to work in: ' + box.height);

    // at first one whole bar is seen, beside the keys or the names of the drums, which stay when the rest goes along
    const layout = () => roll.evaluate(r => {
      const heads = r.querySelector('.neh').getBoundingClientRect(), grid = r.querySelector('[data-k=roll]');
      return { heads: heads.left - r.getBoundingClientRect().left, room: r.clientWidth - heads.width, bar: grid.offsetWidth };
    });
    const bars = await p.evaluate(t => {
      const g = window.S88Surface.page.g;
      return window.S88.song.tracks[t].patterns[g.patAt(g.U.k, t)].len / 16;
    }, track);
    const first = await layout();
    assert(bars > 1 && Math.abs(first.bar / bars - first.room) < 2, why + 'one bar in the width there is: ' + JSON.stringify([first, bars]));

    // one finger goes along and down
    const was = await notes(), a = await see();
    await move([[x, y]], [[x - 190, y]], 12);
    const b = await see();
    assert.equal((await layout()).heads, first.heads, why + 'the names stay at the side');
    // (it goes as far as the finger, or to the end of what there is)
    assert(b.left >= Math.min(a.left + 100, a.end - 1) && b.left > a.left, why + 'one finger goes along: ' + [a.left, b.left, a.end]);
    if (track) {
      await move([[x, y]], [[x, y - 90]]);
      assert((await see()).top > b.top + 40, why + 'and down');
    }
    assert.equal(await notes(), was, why + 'and writes nothing');

    // two together go along too, and change no size. Apart, they bring the notes nearer. Neither writes anything
    await move([[x - 50, y], [x + 50, y]], [[x - 80, y - 60], [x + 24, y - 60]]);
    assert.deepEqual((await see()).size, a.size, why + 'two fingers that move together change no size');
    await move([[x - 40, y], [x + 40, y]], [[x - 80, y], [x + 80, y]]);
    assert((await see()).size[0] > a.size[0] * 1.3, why + 'two fingers apart bring them nearer');
    assert.equal(await notes(), was, why + 'and write nothing');
    await p.evaluate(() => window.S88C.exec('roll.zoom', { axis: 'both', to: 0 }));
    await p.waitForTimeout(300);
    await touch('touchStart', [[x, y]]);
    await p.waitForTimeout(320);
    await touch('touchStart', [[x, y], [x + 60, y]]);
    await touch('touchEnd', []);
    await p.waitForTimeout(300);
    assert.equal(await notes(), was, why + 'two fingers write nothing');
    assert.equal(await p.evaluate(() => window.S88Surface.app.state.open.length), 1, why + 'the editor is still there');

    // a tap in an empty place writes one
    const spot = await p.evaluate(t => {
      const g = window.S88Surface.page.g, r = document.querySelector('.draw .roll.ne'), q = r.querySelector('[data-k=roll]');
      const pat = window.S88.song.tracks[t].patterns[g.patAt(g.U.k, t)], drum = window.S88.song.tracks[t].mode === 3;
      const names = [...r.querySelectorAll('.neh > *')], R = r.getBoundingClientRect(), Q = q.getBoundingClientRect();
      const len = Math.max(pat.len, ...(pat.lens || [])), row = Q.height / names.length;
      const from = window.S88Edits.sectionStart(window.S88.song, g.U.k) * 16, heard = drum ? pat : window.S88Heard.view(window.S88.song, window.S88.song.tracks[t], from).pattern(pat); // (the rows are what is heard)
      const of = n => drum ? n.n : window.S88.noteName(n.n);
      for (let j = 0; j < names.length; j++) for (let i = 1; i < len; i++) {
        const X = Q.left + (i + 0.5) * Q.width / len, Y = Q.top + (j + 0.5) * row, n = drum ? j : names[j].getAttribute('aria-label');
        if (X < R.left + 140 || X > R.right - 20 || Y < R.top + 40 || Y > R.bottom - 90) continue;
        if (!heard.notes.some(z => of(z) === n && i >= z.s && i < z.s + (drum ? 1 : z.l))) return [X, Y];
      }
      return null;
    }, track);
    assert(spot, why + 'an empty place');
    const before = await count();
    await touch('touchStart', [spot]);
    await touch('touchEnd', []);
    await p.waitForTimeout(300);
    assert.equal(await count(), before + 1, why + 'a tap writes one');
    await p.evaluate(() => window.S88C.exec('edit.undo'));
    assert.equal(await notes(), was);

    // the size is by hand, and is kept
    await p.waitForTimeout(300);
    if (await p.locator('.draw [data-k="Zoom in"]').isVisible()) {
      await p.locator('.draw [data-k="Zoom in"]').tap();
      await p.waitForTimeout(300);
      const near = (await see()).size[0];
      assert(near > a.size[0] * 1.2, why + 'the buttons change the size');
      await p.evaluate(() => window.S88App.nav.open('mix'));
      await p.waitForTimeout(300);
      await p.evaluate(at => window.S88App.nav.open(at), `t${track}.p3`);
      await p.waitForTimeout(500);
      assert.equal((await see()).size[0], near, why + 'the size is as it was left');
      await p.locator('.draw [data-k=zoomfit]').tap();
      await p.waitForTimeout(300);
      // (Fit: the clip from end to end, which is less than a finger has at first, with its rows as high as they were)
      const fit = await see();
      assert.equal(fit.end, 0, why + 'Fit has the whole clip in the window');
      assert(fit.size[0] <= a.size[0] && fit.size[1] === a.size[1], why + JSON.stringify([fit.size, a.size]));
    }
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('note-zoom: fingers in the notes, on a phone');
} finally { if (errors.length) console.log(errors); await browser.close(); }
process.exit();
