// The room that the notes have: three rows of tools at the most on a phone, two on a desk, the whole width on a desk, and no note moves when one
// is chosen or a panel is opened. What moves a sound is over its lanes. node tests/browser/run.mjs notes-room
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

/** where the grid is, but for a rounded point @param {any} a @param {any} b @param {string} what */
const near = (a, b, what) => a.grid.forEach((n, i) => assert(Math.abs(n - b.grid[i]) < 2, `${what}: ${a.grid} and ${b.grid}`));
const b = await chromium.launch(), errors = [];
try {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const phone = width < 500, p = await b.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone });
    p.on('pageerror', e => errors.push(String(e.stack || e)));
    const open = async at => {
      await p.goto(home(at));
      await p.waitForFunction(() => window.S88Surface?.whole);
      await p.waitForTimeout(800);
    };
    await open('#t3.notes');
    const now = () => p.evaluate(async () => {
      for (let i = 0; i < 3; ++i) await new Promise(requestAnimationFrame); // (the grid is measured in the next frame)
      const box = q => document.querySelector(q).getBoundingClientRect(), grid = box('.neg'), roll = box('.roll');
      return { grid: [grid.left, grid.top, grid.width].map(Math.round), roll: Math.round(roll.width), high: Math.round(roll.height),
        tools: Math.round(box('.nebar').height), beside: box('.nemid').width - roll.width };
    });
    const was = await now();
    assert(was.beside < 1, 'the notes have the whole width');
    assert(was.tools < (phone ? 150 : 112), 'two rows of tools at the most, three on a phone: ' + was.tools);
    if (phone) assert(was.high > 480, 'the notes have the most of a phone: ' + was.high);

    // choose a note that is in sight, and let it go
    const choose = idxs => p.evaluate(l => {
      const { g } = window.S88Surface.page;
      g.U.sel = l;
      g.paint();
    }, idxs);
    const alone = () => p.locator('.nemid > :not(.roll)').count();
    await choose([0]);
    const chosen = await now(); near(chosen, was, 'no note moves when one is chosen');
    assert.equal(await alone(), 0, 'and nothing opens'); assert.deepEqual([chosen.roll, chosen.high], [was.roll, was.high], 'nor is any covered');

    // the lane under them shows one value of each: its heading says what the chosen one has, and a drag in it sets it
    const under = p.locator('[data-k="notes:under"]'), first = k => p.evaluate(k => { const { g } = window.S88Surface.page; return window.S88.song.tracks[g.U.t].patterns[g.patAt(g.U.k, g.U.t)].notes[0][k]; }, k);
    const press = q => (phone ? q.tap() : q.click()), at = await p.evaluate(() => { const { g } = window.S88Surface.page, n = window.S88.song.tracks[g.U.t].patterns[g.patAt(g.U.k, g.U.t)].notes[0]; return n.s; });
    for (const [row, k, low, high] of [[1, 'p', 1, 40], [2, 'r', 5, 8], [0, 'v', 1, 60]]) {
      await press(under); await press(p.locator('.pl-pop [role^=menuitem]').nth(row)); await p.waitForTimeout(250);
      const lane = await p.locator('[data-k=loud]').boundingBox(), step = lane.width / await p.evaluate(() => { const { g } = window.S88Surface.page; return window.S88.song.tracks[g.U.t].patterns[g.patAt(g.U.k, g.U.t)].len; });
      const y = lane.y + lane.height * (k === 'r' ? 0.2 : 0.8), x = lane.x + (at + 0.4) * step;
      if (phone) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); await p.waitForTimeout(250);
      const v = await first(k); assert(v >= low && v <= high, `the lane sets ${k}: ${v}`);
      assert((await under.innerText()).includes(String(v)), 'its heading says so: ' + await under.innerText());
      near(await now(), was, 'and nothing moves');
      await p.evaluate(() => window.S88C.exec('edit.undo')); await p.evaluate(() => window.S88Surface.page.g.paint());
    }
    await choose([]);
    near(await now(), was, 'and it is as it was');
    // (looked at in every frame: once the notes were gone for one each time the page was made again)
    await p.evaluate(() => {
      window.gone = [];
      const first = document.querySelector('.neg').getBoundingClientRect(), look = () => {
        const r = document.querySelector('.neg')?.getBoundingClientRect();
        if (!r || Math.abs(r.top - first.top) > 2 || Math.abs(r.width - first.width) > 2) window.gone.push(r ? [r.top, r.width] : null);
        window.looking = requestAnimationFrame(look);
      };
      look();
    });
    await choose([0]);
    await p.waitForTimeout(150);
    await choose([]);
    await p.waitForTimeout(150);
    assert.deepEqual(await p.evaluate(() => { cancelAnimationFrame(window.looking); return window.gone; }), [], 'nor for a single frame');
    // a panel that one opens: all of the notes are in the room that it leaves
    await p.locator('[data-k="notes:subs"]').click();
    await p.locator('.nemore').waitFor();
    const beside = await now(), seen = await p.evaluate(() => { const r = document.querySelector('.roll'), h = document.querySelector('.neh').offsetWidth; return [document.querySelector('.neg').offsetWidth, r.clientWidth - h]; });
    if (!phone) { assert(beside.roll < was.roll - 100); assert(Math.abs(seen[0] - seen[1]) < 2, 'the notes fit beside the panel: ' + seen); }
    for (const k of ['length', 'notes:time', 'notes:view']) assert.equal(await p.locator(`[data-k="${k}"]`).count(), 1, k);

    // what moves the choir besides a wave: over the lanes, with its settings in its menu
    await open('#t7.lines');
    const mover = p.locator('.mvall button').first(), box = await mover.boundingBox();
    assert(box.y < height * (phone ? 0.4 : 0.75), 'at the top');
    await mover.click();
    await p.locator('.pl-pop .mvpop').waitFor();
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log('the room of the notes: ok');
} finally { await b.close(); }
process.exit();
