// SHOTS=folder node tests/browser/run.mjs handwriting
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots');
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
/** @type {string[]} */
const errors = [];
const LETTER = Array.from({ length: 34 }, (_, i) => {
  const a = i / 33 * Math.PI * 5;
  return [.2 + .5 * i / 33 + .07 * Math.cos(a), .45 - .14 * Math.sin(a)];
});

async function rail(width) {
  const phone = width === 390;
  const p = await room(browser, 'lab:handwriting', {
    errors, viewport: { width, height: 820 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2,
  });
  try {
    await p.waitForFunction(() => S88C.can('chalk.new', { kind: 'melody' }));
    const part = key => p.locator('[data-k="sticky-' + key + '"]');
    const tap = key => phone ? part(key).tap() : part(key).click();
    const notes = () => p.evaluate(() => S88.song.tracks[+document.querySelector('.hs').dataset.track]?.stickies || []);
    const height = async () => (await p.locator('.hs-note-rail').boundingBox()).height;
    const drag = async edge => {
      const b = await part('0').boundingBox();
      const x = b.x + b.width * (edge ? .97 : .35), y = b.y + b.height / 2;
      await p.mouse.move(x, y); await p.mouse.down();
      await p.mouse.move(x + b.width / 4, y, { steps: 6 }); await p.mouse.up();
    };
    async function checkMargin() {
      const target = await part('add').boundingBox(), rail = await p.locator('.hs-note-rail').boundingBox();
      const row = await p.locator('.hs-notes').boundingBox();
      assert(target.width >= 44 && target.height >= 44);
      assert(target.y >= rail.y && target.y + target.height <= rail.y + rail.height);
      assert(target.x >= rail.x && target.x + target.width <= row.x);
    }
    assert(await p.locator('.hs-note-rail').isHidden());
    const coverage=await p.evaluate(()=>{
      const canvas=document.querySelector('.hs-sheet'), ledge=document.querySelector('.hs-foot');
      if (!canvas || !canvas.parentElement || !ledge) throw new Error('missing sheet');
      return {height:canvas.clientHeight/canvas.parentElement.clientHeight,overflow:ledge.scrollWidth-ledge.clientWidth};
    });
    assert(coverage.height>=.85 && coverage.overflow<=1,JSON.stringify(coverage));
    await p.locator('[data-k=stickies]').click();
    await checkMargin();
    const history = () => p.evaluate(() => S88Doc.history.length);
    const start = await history();
    await p.locator('[data-k=in-hand]').click();
    await p.locator('.hs-pop [data-k=new-drums]').click();
    await tap('add');
    assert.equal(await part('riser').count(), 0);
    assert.match(await p.locator('.hs-note-pop').innerText(), /pitched instrument/);
    await p.keyboard.press('Escape');
    await p.locator('[data-k=in-hand]').click();
    await p.locator('.hs-pop [data-k=new-melody]').click();
    await tap('add');
    assert.equal(await p.locator('.hs-note-pop .mood').count(), 12);
    assert(await p.locator('.hs-note-pop button').evaluateAll(bs => bs.every(b => b.offsetHeight >= 44 && b.title)));
    await tap('pump');
    await p.keyboard.press('e');
    assert.equal(await p.locator('.hs').getAttribute('data-tool'), 'rubber');
    await p.keyboard.press('1');
    assert.equal(await history(), start + 1, 'the new chalk and its note undo together');
    const [pump] = await notes();
    assert.equal(pump.id, 'pump');
    assert(await height() >= 44);
    await checkMargin();
    const paper = await part('0').boundingBox(), picture = await part('0').locator('svg').boundingBox();
    assert(paper.height >= 44 && paper.width >= 44);
    assert(picture.width > 0 && picture.x + picture.width <= paper.x + paper.width && picture.height > 0);
    const curve = () => part('0').locator('path').getAttribute('d');
    const shape = await curve();
    await drag(false); assert.equal((await notes())[0].bar, pump.bar + .25);
    await drag(true); assert.equal((await notes())[0].beats, 5);
    assert.equal(await history(), start + 3);
    await p.evaluate(() => S88Doc.undo());
    assert.equal((await notes())[0].beats, 4);
    await tap('0'); await part('amount').press('ArrowLeft');
    assert.equal((await notes())[0].amount, pump.amount - 1);
    assert.notEqual(await curve(), shape);
    await p.page.keyboard.press('ArrowDown');
    assert.equal((await notes())[0].amount, pump.amount - 2);
    assert(await part('amount').evaluate(e => e === document.activeElement));
    await tap('filter-sweep');
    assert.equal((await notes())[0].id, 'filter-sweep');
    await tap('0'); await tap('copy');
    await p.keyboard.press('Control+v');
    assert.equal((await notes()).length, 2);
    await p.keyboard.press('Control+z');
    assert.equal((await notes()).length, 1);
    await tap('0'); await tap('duplicate');
    assert.equal((await notes()).length, 2);
    await p.locator('.hs-sheet').focus();
    await p.keyboard.press('Control+x'); assert.equal((await notes()).length, 1);
    await p.keyboard.press('Control+v'); assert.equal((await notes()).length, 2);
    await p.keyboard.press('Backspace'); assert.equal((await notes()).length, 1);
    await tap('0'); await tap('remove');
    assert.deepEqual(await notes(), []);
    await p.evaluate(() => S88Doc.undo());
    assert.match(await part('0').getAttribute('aria-label'), /beats.*%/);
    await part('0').press('Delete');
    assert.deepEqual(await notes(), []);
    await checkMargin();
  } finally { await p.close(); }
}

async function at(width) {
  const phone = width === 390;
  const p = await room(browser, 'lab:handwriting', {
    errors, viewport: { width, height: 820 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2,
  });
  await p.waitForFunction(() => S88C.can('hand.use', { preset: 'paper' }));
  await p.locator('[data-k=in-hand]').click();
  await (phone ? p.locator('.hs-pop [data-k=new-paper]').tap() : p.locator('.hs-pop [data-k=new-paper]').click());
  await p.locator('.hs-paper-card .hw-board').waitFor();
  await p.waitForTimeout(250);
  const shot = name => p.screenshot({ path: join(shots, `handwriting-${name}-${width}.png`) });
  const part = id => p.locator('.hs-paper-card [data-k="' + id + '"]').first();
  const data = key => p.locator('.hs-paper-card').getAttribute('data-' + key);
  async function draw(points, ms = 12) {
    const b = await p.locator('.hs-paper-card .hw-board').boundingBox();
    const X = x => b.x + x * b.width, Y = y => b.y + y * b.height;
    await p.mouse.move(X(points[0][0]), Y(points[0][1]));
    await p.mouse.down();
    for (const [x, y] of points.slice(1)) { await p.mouse.move(X(x), Y(y)); await p.waitForTimeout(ms); }
    if (points.length === 1) await p.waitForTimeout(ms);
    await p.mouse.up();
  }
  const fit = await p.evaluate(() => {
    const least = matchMedia('(pointer: coarse)').matches ? 44 : 36; // (a line of the grid: docs/GRID.md)
    const card = document.querySelector('.hs-paper-card');
    const board = card.querySelector('.hw-board').getBoundingClientRect();
    const all = [...card.querySelectorAll('button, select, .rg')].map(e => e.getBoundingClientRect()).filter(r => r.width);
    return { wide: document.documentElement.scrollWidth <= innerWidth, tall: document.documentElement.scrollHeight <= innerHeight,
      board: board.height / innerHeight, small: all.filter(r => r.width < least || r.height < least).length,
      off: all.filter(r => r.right > innerWidth || r.bottom > innerHeight + 1).length };
  });
  assert(fit.wide && fit.tall && fit.board > .55 && !fit.small && !fit.off, JSON.stringify(fit));
  await shot('blank');
  assert.equal(await p.evaluate(() => S88App.hand.boards(S88.song).length), 0, 'looking at it does not change the song');

  // ---- write: it is heard at once, and one lift later it plays again by itself
  const loudest = (ms = 700) => p.evaluate(ms => new Promise(done => {
    let top = 0;
    const from = performance.now(), look = () => {
      const b = S88App.hand.boards(S88.previewPattern(S88.song)).at(-1);
      top = Math.max(top, S88.meters[b] || 0);
      if (performance.now() - from < ms) setTimeout(look, 20); else done(top);
    };
    look();
  }), ms);
  const hears = loudest(400);
  const writing = draw(LETTER);
  await writing;
  assert(await hears > .01, 'the first stroke is not heard while it is made');
  await draw([[.4, .2]], 30);
  await p.waitForTimeout(150);
  await draw([[.6, .2]], 30);
  await p.waitForFunction(() => document.querySelector('.hs-paper-card').dataset.strokes === '3');
  await p.waitForFunction(() => document.querySelector('.hs-paper-card').dataset.going === 'true');
  const t = Number(await data('track'));
  const made = await p.evaluate(t => { const b = S88App.hand.board(S88.song, t); return { name: S88.song.tracks[t].name, beats: b.set.beats, n: b.strokes.map(q => q.length / 4), onward: b.set.onward }; }, t);
  assert.equal(made.name, 'PAPER');
  assert.equal(made.onward, 0);
  assert(made.n[0] > 20 && [1, 2, 4, 8].includes(made.beats), JSON.stringify(made));
  await p.waitForTimeout(500);
  await shot('again');
  const heard = await loudest();
  assert(heard > .01, 'it does not play again by itself');
  await part('play').click();
  await p.waitForTimeout(1600); // (a meter falls slowly)
  assert(await loudest(300) < .002, 'it does not rest');
  await part('play').click();
  assert(await loudest() > .01);

  // ---- the angle makes the line dotted, in the picture as in the sound
  await part('angle').focus();
  await part('angle').press('End');
  await p.waitForFunction(t => S88App.hand.board(S88.song, t).set.angle === 90, t);
  await p.waitForTimeout(700);
  await shot('dots');
  await part('more').click(); await p.waitForTimeout(80);
  if (phone) await shot('more');
  await part('dots').selectOption('3');
  assert(await p.evaluate(t => { const b = S88App.hand.board(S88.song, t); return b.set.dots === 3 && S88App.hand.marks(b.prog.tables[0], b.set, b.set.beats).hits.length > 4; }, t));
  await part('more').click();

  // ---- the hits on a drum track, and another board
  const drums = () => p.evaluate(() => JSON.stringify(S88.song.tracks.filter(tr => tr.mode === 3).map(tr => tr.patterns)));
  const before = await drums();
  await part('send').click();
  await shot('send');
  await p.getByRole('menuitem', { name: /^Hits to/ }).first().click();
  assert.notEqual(await drums(), before);
  await part('board').click();
  await p.getByRole('menuitem', { name: 'Another board' }).click();
  await part('tool2').click();
  await draw([[.2, .5], [.3, .3], [.45, .25], [.6, .35], [.75, .6]], 40);
  await p.waitForFunction(() => S88App.hand.boards(S88.song).length === 2, null, { timeout: 6000 });
  await p.waitForTimeout(700);
  await shot('glass');
  assert.deepEqual(await p.evaluate(() => { const [, b] = S88App.hand.boards(S88.song), s = S88App.hand.board(S88.song, b).set; return [s.tool, s.board]; }), [2, 2]);

  // ---- duplicate this piece of paper, then erase a stroke on the copy
  const source = await data('track');
  await part('duplicate').click();
  await p.waitForFunction(() => S88App.hand.boards(S88.song).length === 3, null, { timeout: 6000 });
  assert.match(await p.evaluate(() => S88.song.tracks[S88App.hand.boards(S88.song)[2]].name), /^PAPER/);
  const beforeErase = Number(await data('strokes'));
  await part('eraser').click();
  await draw([[.25, .4], [.5, .25], [.7, .5]], 12);
  await p.waitForTimeout(120);
  assert(Number(await data('strokes')) < beforeErase, 'eraser rubbed a stroke off paper');
  await part('eraser').click();
  // remove the extra copy before the rest of the test
  await p.evaluate(() => { S88Doc.undo(); S88Doc.undo(); });
  await p.waitForFunction(() => S88App.hand.boards(S88.song).length === 2);

  assert.equal(await data('track'), source, 'Undo returns to the open source Paper');

  // ---- presets, by the menu
  await part('presets').click();
  await p.getByRole('menuitem', { name: 'Pencil shaker' }).click();
  await part('wipe').click();
  await p.waitForFunction(() => document.querySelector('.hs-paper-card').dataset.strokes === '0');
  await part('presets').click();
  await p.getByRole('menuitem', { name: 'Pencil shaker' }).click();
  await p.waitForTimeout(900);
  await shot('shaker');

  // ---- by keyboard
  await part('wipe').click();
  await p.locator('.hs-paper-card .hw-board').focus();
  await p.keyboard.down('ArrowRight');
  await p.waitForTimeout(260);
  await p.keyboard.up('ArrowRight');
  await p.keyboard.press('Space');
  await p.waitForFunction(() => document.querySelector('.hs-paper-card').dataset.strokes === '2');

  // ---- shut, the room takes its hand away and leaves the writing
  await p.out();
  assert(await p.page.evaluate(() => S88App.hand.boards(S88.song).length === 2 && !S88.previewing('hand')));
  await p.page.waitForTimeout(1600);
  assert(await p.page.evaluate(() => S88App.hand.boards(S88.song).every(t => S88.meters[t] < .002)), 'it goes on after the room is shut');
  await p.close();
  return `${width}: it plays again, at ${heard.toFixed(2)}`;
}
try {
  for (const w of [390, 1280]) await rail(w);
  for (const w of [390, 1280]) console.log('ok   ' + await at(w));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
