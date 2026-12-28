// The notes at a desk (ui/daw-notes.js): "Fit" shows all of them in the room there is, also in what a panel at the
// right leaves, and a zoom stays with the notes that are seen, wherever in the window they are.
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const browser = await chromium.launch(), errors = [], shots = process.env.SHOTS;
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  await p.goto(home('#t5.p4'));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const roll = p.locator('.draw .roll.ne');
  await roll.waitFor(); await p.waitForTimeout(700);
  const see = () => roll.evaluate(r => {
    const g = window.S88Surface.page.g, tr = window.S88.song.tracks[g.U.t], l = tr.patterns[g.patAt(g.U.k, g.U.t)].notes, grid = r.querySelector('[data-k=roll]');
    const head = r.querySelector('.neh')?.offsetWidth || 0, rh = parseFloat(getComputedStyle(r).getPropertyValue('--rh'));
    return { room: r.clientWidth - head, high: r.clientHeight, wide: grid.offsetWidth, tall: grid.offsetHeight, top: r.scrollTop, left: r.scrollLeft, rh, count: l.length, side: r.parentElement.children.length > 1 };
  });
  const fit = p.locator('.draw [data-k=zoomfit]'), shot = async n => { if (shots) await p.screenshot({ path: shots + '/' + n + '.png' }); };
  const press = async () => { assert.equal(await fit.getAttribute('aria-disabled'), 'false', 'Fit can be pressed'); await fit.click(); await p.waitForTimeout(400); };

  // a note is chosen: nothing opens. Transforms is opened by hand: the notes keep their own zoom until Fit is pressed
  const first = await see();
  await p.evaluate(() => window.S88C.exec('roll.zoom', { axis: 'x', to: 40 })); await p.evaluate(() => window.S88Surface.page.g.paint()); await p.waitForTimeout(300);
  await p.evaluate(() => { const g = window.S88Surface.page.g; window.S88C.exec('sel.all'); g.paint(); }); await p.waitForTimeout(400);
  const chosen = await see(); assert(!chosen.side && chosen.room === first.room, 'nothing opens by itself: ' + JSON.stringify(chosen));
  const panel = () => p.locator('.draw [data-k="notes:transforms"]').click(); await panel(); await p.waitForTimeout(400);
  const open = await see(); assert(open.side && open.room < first.room - 100, 'something stands at the right: ' + JSON.stringify([first, open]));
  await press(); const all = await see(); await shot('fit-side');
  assert(all.side && Math.abs(all.wide - all.room) < 2 && all.left === 0, 'Fit goes by the room that is left: ' + JSON.stringify(all));
  assert.equal(await fit.getAttribute('aria-disabled'), 'true', 'and it is all there');
  // it is shut: the notes have the whole width again
  await panel(); await p.waitForTimeout(400);
  const wide = await see(); assert(!wide.side && Math.abs(wide.wide - wide.room) < 2, 'without them the notes are as wide as the window: ' + JSON.stringify(wide));

  // the notes low in the window, and nothing in its middle: nearer keeps them in it, by the button and by a pinch over nothing
  const place = async () => { await p.evaluate(() => window.S88C.exec('roll.zoom', { axis: 'both', to: 0 })); await p.evaluate(() => window.S88Surface.page.g.paint()); await p.waitForTimeout(300);
    await roll.evaluate(r => { r.scrollTop -= r.clientHeight * 0.38; }); await p.waitForTimeout(200); };
  /** the notes that are seen, and how far from the middle of the window the nearest of them is, in parts of its height */
  const inView = () => roll.evaluate(r => {
    const g = window.S88Surface.page.g, q = window.S88.song.tracks[g.U.t].patterns[g.patAt(g.U.k, g.U.t)].notes, grid = r.querySelector('[data-k=roll]');
    const rh = parseFloat(getComputedStyle(r).getPropertyValue('--rh')), first = 96, high = r.clientHeight - 20 - 58;
    return { rh, high, first, mids: q.map(n => ((first - n.n + 0.5) * rh - r.scrollTop) / high), rows: grid.offsetHeight / rh };
  });
  await place(); await shot('low-before');
  const near = s => Math.min(...s.mids.map(m => Math.abs(m - 0.5))), before = await inView();
  assert(near(before) > 0.05 && before.mids.some(m => m > 0 && m < 1), 'the notes are low in the window at first: ' + JSON.stringify(before));
  for (let i = 0; i < 4; ++i) { await p.locator('.draw [data-k="Zoom in"]').click(); await p.waitForTimeout(150); }
  await shot('low-after'); const pressed = await inView();
  assert(pressed.rh > before.rh * 2 && near(pressed) < near(before) && near(pressed) < 0.3, 'nearer by the button: towards the notes: ' + JSON.stringify(pressed));
  await place(); const box = await roll.boundingBox(); await p.mouse.move(box.x + box.width / 2, box.y + box.height * .3);
  await p.keyboard.down('Control'); for (let i = 0; i < 8; ++i) { await p.mouse.wheel(0, -60); await p.waitForTimeout(40); } await p.keyboard.up('Control'); await p.waitForTimeout(400);
  await shot('low-pinch'); const pinched = await inView();
  assert(pinched.rh > before.rh * 1.5 && near(pinched) < 0.4, 'nearer by a pinch over nothing: to the notes all the same: ' + JSON.stringify(pinched));
  assert.deepEqual(errors, []);
  console.log('note-fit: ok');
} finally { await browser.close(); }
