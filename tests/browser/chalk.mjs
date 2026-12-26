// The Sheet of the Handwriting room, as a hand uses it: SHOTS=folder node tests/browser/run.mjs chalk
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots');
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];

for (const [width, height] of [[390, 844], [1440, 900]]) {
  const phone = width === 390;
  const p = await room(browser, 'lab:handwriting', { errors, viewport: { width, height }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2 });
  await p.waitForFunction(() => S88C.can('chalk.new', { kind: 'melody' }));
  await p.waitForTimeout(300);
  const shot = name => p.screenshot({ path: join(shots, `sheet-${name}-${width}.png`) });
  const part = id => p.locator(`.hs [data-k="${id}"]`).first();
  const cdp = phone ? await p.page.context().newCDPSession(p.page) : null;
  let b = await p.locator('.hs-sheet').boundingBox();
  const X = x => b.x + x * b.width, Y = y => b.y + y * b.height;
  /** fingers, or the mouse, along a list of places */
  const touch = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x: X(x), y: Y(y), id })) });
  async function draw(l, ms = 10) {
    if (phone) { await touch('touchStart', [l[0]]); for (const q of l.slice(1)) { await touch('touchMove', [q]); await p.waitForTimeout(ms); } await touch('touchEnd', []); }
    else { await p.mouse.move(X(l[0][0]), Y(l[0][1])); await p.mouse.down(); for (const q of l.slice(1)) { await p.mouse.move(X(q[0]), Y(q[1])); await p.waitForTimeout(ms); } await p.mouse.up(); }
    await p.waitForTimeout(80);
  }
  const press = async id => { if (id === 'undo' && !phone) { await p.page.evaluate(() => S88Doc.undo()); return void await p.waitForTimeout(80); } await (phone ? part(id).tap() : part(id).click()); await p.waitForTimeout(80); };
  const state = () => p.evaluate(() => { const box = document.querySelector('.hs'), t = +box.dataset.track, s = S88.song; return { t, tracks: s.tracks.length, name: s.tracks[t]?.name, strokes: s.tracks[t]?.chalk?.strokes || [], notes: s.tracks[t] ? S88Chalk.notes(s, t) : [], saved: s.tracks[t] ? S88Chalk.saved(s, t) : null, chosen: +box.dataset.chosen }; });

  // ---- it fits, and looking changes nothing
  const fit = await p.evaluate(() => {
    const least = matchMedia('(pointer: coarse)').matches ? 44 : 36, all = [...document.querySelectorAll('.hs button, .hs select, .hs .rg')].map(e => [e.dataset.k || e.className, e.getBoundingClientRect()]).filter(q => q[1].width);
    return { wide: document.documentElement.scrollWidth <= innerWidth, paper: document.querySelector('.hs-sheet').getBoundingClientRect().height / innerHeight,
      small: all.filter(q => q[1].width < 36 || q[1].height < least).map(q => q[0]), off: all.filter(q => q[1].right > innerWidth + .5 || q[1].left < 0 || q[1].bottom > innerHeight + 1).map(q => q[0]) };
  });
  assert(fit.wide && fit.paper > .5 && !fit.small.length && !fit.off.length, JSON.stringify(fit));
  const before = await p.evaluate(() => JSON.stringify(S88.song));
  await shot('blank');

  // ---- a tune: heard while it is drawn, a track of its own, one Undo
  const meter = () => p.evaluate(ms => new Promise(done => { let top = 0; const from = performance.now(), look = () => { const n = S88.previewPattern(S88.song).tracks.length - 1; top = Math.max(top, S88.meters[n] || 0); performance.now() - from < ms ? setTimeout(look, 15) : done(top); }; look(); }), 900);
  const loud = meter();
  await draw(Array.from({ length: 60 }, (_, i) => [.15 + i * .008, .6 - .25 * Math.sin(i / 19)]), 14);
  assert(await loud > .005, 'the violin is not heard under the hand');
  let now = await state();
  assert.equal(now.name, 'Violin'); assert.equal(now.strokes.length, 1); assert.equal(now.notes.length, 1, 'a violin slides: one line, one note');
  assert(now.notes[0].bend.length > 4);
  await press('undo');
  assert.equal(await p.evaluate(() => JSON.stringify(S88.song)), before, 'the chalk and its first mark are one Undo');
  await draw(Array.from({ length: 60 }, (_, i) => [.15 + i * .008, .6 - .25 * Math.sin(i / 19)]), 6);

  // ---- the lines are the lock: the chords of the song
  await press('lock');
  await p.locator('.pl-pop button', { hasText: /^Chords/ }).first().click();
  await p.evaluate(() => S88C.exec('track.lock', { t: +document.querySelector('.hs').dataset.track, pull: 100 }));
  await p.waitForTimeout(350);
  const out = await p.evaluate(() => { const s = S88.song, t = +document.querySelector('.hs').dataset.track, [z] = S88Chalk.notes(s, t); return z.bend.filter((q, i, l) => i && i < l.length - 1 && Math.abs(q[1] - l[i - 1][1]) < 4).map(q => { const l = S88Lock.linesAt(s, s.tracks[t], { to: 'chord' }, z.at + q[0]); return Math.abs(l[S88Lock.nearest(l, q[1])].c - q[1]); }); });
  assert(out.length && out.every(d => d < 40), 'where the line rests it is on a note of the chord: ' + out);
  await shot('chords');

  // ---- drums on their own lines: ticks, and a scribble that is a roll
  await press('more-chalks');
  await p.locator('.pl-pop button', { hasText: 'a line for each drum' }).click();
  await p.waitForTimeout(120);
  for (const x of [.16, .4, .64]) await draw([[x, .92], [x, .9], [x, .88]]);
  await press('tool-scribble');
  await draw(Array.from({ length: 25 }, (_, i) => [.7 + i * .008, .67 + (i % 2) * .05]));
  now = await state();
  const kick = now.notes.filter(z => z.pad === 0), roll = now.notes.filter(z => z.pad !== 0);
  assert.equal(kick.length, 3, JSON.stringify(now.notes)); assert(roll.length > 10 && roll.every(z => z.pad === roll[0].pad), 'a roll stays on its drum');
  await shot('drums');

  // ---- both lie over each other, and it plays with what is drawn, though nothing is in the grid
  const drums = now.t;
  await p.evaluate(() => S88C.exec('transport.from', { bar: 0 }));
  const kit = await p.evaluate(t => new Promise(done => { let top = 0; const from = performance.now(), look = () => { top = Math.max(top, S88.meters[t] || 0); performance.now() - from < 1800 ? setTimeout(look, 15) : done(top); }; look(); }), drums);
  assert(kit > .005, 'the drawn drums do not play');
  await shot('play');
  await p.evaluate(() => S88C.exec('transport.stop'));

  // ---- a finger's worth of rubber; choose, copy, straighten
  await press('tool-rubber');
  await draw([[.16, .9], [.165, .93]]);
  assert.equal((await state()).notes.filter(z => z.pad === 0).length, 2);
  await press('chalk' + (drums - 1)); await press('tool-select');
  b = await p.locator('.hs-sheet').boundingBox();
  await draw([[.11, .16], [.3, .6], [.9, .97]]);
  assert.equal((await state()).chosen, 1);
  await press('copy');
  now = await state(); assert.equal(now.strokes.length, 2);
  const [x, y, w, h] = await part('straighten').evaluate(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), at = await p.at(x, y);
  await p.mouse.move(at[0] + w * .2, at[1] + h / 2); await p.mouse.down(); await p.mouse.move(at[0] + w * .6, at[1] + h / 2, { steps: 5 }); await p.mouse.up();
  now = await state(); assert(now.strokes[1].q > 20 && !now.strokes[0].q, 'only what is chosen is straightened');
  await shot('chosen');
  await press('undo'); assert(!(await state()).strokes[1].q, 'the whole drag is one Undo');

  // ---- two fingers, or the wheel, move the paper and draw nothing
  const bar = () => p.locator('.hs [data-k=loop]').textContent(), many = (await state()).strokes.length, was = await bar();
  await press('tool-line');
  if (phone) {
    await touch('touchStart', [[.4, .5]]); await touch('touchStart', [[.4, .5], [.7, .5]]);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', [[.4 - i * .012, .5], [.7 - i * .05, .5]]); await p.waitForTimeout(12); }
    await touch('touchEnd', []);
  } else { await p.mouse.move(X(.5), Y(.5)); await p.page.keyboard.down('Control'); for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -90); await p.page.keyboard.up('Control'); }
  await p.waitForTimeout(150);
  assert.notEqual(await bar(), was, 'the paper did not zoom'); assert.equal((await state()).strokes.length, many);

  // ---- to the grid: real clips, said where, and the drawing stays
  await press('save');
  const all = p.locator('.pl-pop button', { hasText: 'Whole sheet' }); if (await all.count()) await all.click();
  await p.waitForTimeout(150);
  assert.match(await p.locator('.hs-line').textContent(), /bars \d+ to \d+/);
  now = await state(); assert(now.saved && now.strokes.length === 2);
  assert(await p.evaluate(t => S88.song.tracks[t].patterns.some(q => q.notes.some(n => n.ink)), drums));
  await shot('saved');

  // ---- by keyboard
  await p.locator('.hs-sheet').focus();
  for (const k of ['ArrowRight', 'ArrowUp', ' ']) await p.page.keyboard.press(k);
  assert.equal((await state()).strokes.length, 3);

  // ---- how long a frame takes with a full sheet, while a hand draws
  const slow = await p.evaluate(async () => {
    const t = +document.querySelector('.hs').dataset.track;
    for (let k = 0; k < 5; k++) S88C.exec('chalk.draw', { t, strokes: Array.from({ length: 20 }, (_, i) => S88Chalk.stroke(0, Array.from({ length: 60 }, (_, j) => [i * 1.5 + j * .02, 5400 + i * 80 + 60 * Math.sin(j / 5), 80]))) });
    const e = document.querySelector('.hs-sheet'), r = e.getBoundingClientRect(), go = (type, x, y) => e.dispatchEvent(new PointerEvent(type, { pointerId: 77, isPrimary: true, bubbles: true, clientX: r.x + x, clientY: r.y + y, pointerType: 'mouse' }));
    await new Promise(f => setTimeout(f, 600));
    const times = []; go('pointerdown', 80, 200);
    let last = performance.now();
    for (let i = 0; i < 60; i++) { await new Promise(f => requestAnimationFrame(f)); const n = performance.now(); times.push(n - last); last = n; go('pointermove', 80 + i * 3, 200 + 30 * Math.sin(i / 6)); }
    go('pointerup', 260, 200);
    return times.sort((a, b) => a - b)[Math.floor(times.length * .9)];
  });
  console.log(`${width}: a frame while drawing over 100 marks, nine in ten under ${slow.toFixed(1)} ms`);
  assert(slow < 60, 'drawing is slow: ' + slow);

  // ---- the other half is there, and leaving says what is only drawn
  await p.evaluate(() => { while (S88Doc.canUndo()) S88Doc.undo(); });
  await p.locator('.hs-halves [data-half=board]').click();
  await p.locator('.hw-board').waitFor();
  await p.page.close();
}
await browser.close();
assert.deepEqual(errors, []);
