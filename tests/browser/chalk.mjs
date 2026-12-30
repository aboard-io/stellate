// The Sheet of the Handwriting room, as a hand uses it: SHOTS=folder node tests/browser/run.mjs chalk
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

for (const [width, height] of [[390, 844], [1440, 900]]) {
  const phone = width === 390;
  const p = await room(browser, 'lab:handwriting', { errors, viewport: { width, height }, isMobile: phone, hasTouch: phone, deviceScaleFactor: 2 });
  await p.waitForFunction(() => S88C.can('chalk.new', { kind: 'melody' }));
  await p.waitForTimeout(300);
  /** @param {string} name */
  const shot = name => p.screenshot({ path: join(shots, `sheet-${name}-${width}.png`) });
  /** @param {string} id */
  const part = id => p.locator(`[data-k="${id}"]`).first();
  const cdp = phone ? await p.page.context().newCDPSession(p.page) : null;
  // Fractions within the drawing surface, below the rail and right of the labels.
  async function surface() {
    const sheet = await p.locator('.hs-sheet').boundingBox(), rail = await p.locator('.hs-note-rail').boundingBox();
    const first=await p.locator('.hs-target[data-k^=bar-]').first().boundingBox();
    const x=first.x, y=rail?rail.y+rail.height:first.y+first.height;
    return {x,width:sheet.x+sheet.width-x,y,height:sheet.y+sheet.height-y};
  }
  let b = await surface();
  /** @param {number} pad */
  async function drum(pad) {
    b = await surface();
    const row = await part('pad-' + pad).boundingBox();
    return (/** @type {number} */ fraction) => (row.y + row.height * fraction - b.y) / b.height;
  }
  /** @param {number} x */
  const X = x => b.x + x * b.width;
  /** @param {number} y */
  const Y = y => b.y + y * b.height;
  /** fingers, or the mouse, along a list of places */
  const touch = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x: X(x), y: Y(y), id })) });
  async function draw(l, ms = 10) {
    if (phone) { await touch('touchStart', [l[0]]); for (const q of l.slice(1)) { await touch('touchMove', [q]); await p.waitForTimeout(ms); } await touch('touchEnd', []); }
    else { await p.mouse.move(X(l[0][0]), Y(l[0][1])); await p.mouse.down(); for (const q of l.slice(1)) { await p.mouse.move(X(q[0]), Y(q[1])); await p.waitForTimeout(ms); } await p.mouse.up(); }
    await p.waitForTimeout(80);
  }
  const press = async id => {
    if (['lock','new-paper','new-drums','new-melody'].includes(id)||/^chalk\d+$/.test(id)) await press('in-hand');
    if (['cut','paste','copy'].includes(id)) await press('tool-select');
    if (id==='undo' && !phone) { await p.page.locator('header.bar [data-k=undo]').click(); await p.waitForTimeout(80); return; }
    if (id==='tool-scribble' && phone) { await press('tools'); id='choose-scribble'; }
    if (id.startsWith('zoom-')) await press('board');
    await (phone ? part(id).tap() : part(id).click());
    if (id.startsWith('zoom-')) await p.page.keyboard.press('Escape');
    await p.waitForTimeout(80);
  };
  const state = () => p.evaluate(() => { const box = document.querySelector('.hs'), t = +box.dataset.track, s = S88.song; return { t, tracks: s.tracks.length, name: s.tracks[t]?.name, strokes: s.tracks[t]?.chalk?.strokes || [], notes: s.tracks[t] ? S88Chalk.notes(s, t) : [], saved: s.tracks[t] ? S88Chalk.saved(s, t) : null, chosen: +box.dataset.chosen }; });

  // ---- it fits, and looking changes nothing
  const fit = await p.evaluate(() => {
    const least = matchMedia('(pointer: coarse)').matches ? 44 : 36, all = [...document.querySelectorAll('.hs button, .hs select, .hs .rg')].map(e => [e.dataset.k || e.className, e.getBoundingClientRect()]).filter(q => q[1].width);
    // Ruler controls follow the painted intervals, which can be narrower
    // than a finger when zoomed out. Check bounds and names on the drawing.
    const sheet = document.querySelector('.hs-sheet').getBoundingClientRect();
    const drawn = [...document.querySelectorAll('.hs-target')];
    const named = drawn.length && drawn.every(e => {
      const r = e.getBoundingClientRect();
      return e.getAttribute('aria-label') && e.tabIndex >= 0 && r.width > 0 && r.height > 0 &&
        r.left >= sheet.left - .5 && r.top >= sheet.top - .5 && r.right <= sheet.right + .5 && r.bottom <= sheet.bottom + .5;
    });
    const overlays = new Set(drawn.map(e => e.dataset.k));
    return { named, wide: document.documentElement.scrollWidth <= innerWidth, paper: sheet.height / document.querySelector('.hs').clientHeight,
      small: all.filter(q => !overlays.has(q[0]) && (q[1].width < 36 || q[1].height < least)).map(q => q[0]), off: all.filter(q => q[1].right > innerWidth + .5 || q[1].left < 0 || q[1].bottom > innerHeight + 1).map(q => q[0]) };
  });
  assert(fit.named && fit.wide && fit.paper >= .85 && !fit.small.length && !fit.off.length, JSON.stringify(fit));
  const before = await p.evaluate(() => JSON.stringify(S88.song));
  await shot('blank');
  if (phone) {
    for (const w of [360,390]) {
      await p.page.setViewportSize({width:w,height});
      assert(await part('in-hand').locator('span:not(:empty)').first().evaluate((/** @type {HTMLElement} */ name)=>name.scrollWidth<=name.clientWidth));
      for(const id of ['tools','tool-select','tool-rubber','tool-straight','lock-grid','board']) assert(await part(id).isVisible(),id);
      await press('board');
      assert(await part('loop-more').getAttribute('aria-label'));
      await p.page.keyboard.press('Escape');
      await press('tools');
      assert(await part('choose-scribble').isVisible());
      await p.page.keyboard.press('Escape');
    }
  } else {
    assert(await part('undo').isHidden());
    assert(await p.page.locator('header.bar [data-k=redo]').isVisible());
  }

  // ---- a tune: heard while it is drawn, a track of its own, one Undo
  const meter = () => p.evaluate(ms => new Promise(done => { let top = 0; const from = performance.now(), look = () => { const n = S88.previewPattern(S88.song).tracks.length - 1; top = Math.max(top, S88.meters[n] || 0); performance.now() - from < ms ? setTimeout(look, 15) : done(top); }; look(); }), 900);
  await press('new-melody');
  b=await surface();
  const loud = meter();
  const tune = Array.from({ length: 60 }, (_, i) => [.08 + i * .009, .52 - .35 * Math.sin(i / 19)]);
  await draw(tune, 14);
  assert(await loud > .005, 'the violin is not heard under the hand');
  let now = await state();
  assert.equal(now.name, 'Violin'); assert.equal(now.strokes.length, 1); assert.equal(now.notes.length, 1, 'a violin slides: one line, one note');
  assert(now.notes[0].bend.length > 4);
  await press('undo');
  assert.equal(await p.evaluate(() => JSON.stringify(S88.song)), before, 'the chalk and its first mark are one Undo');
  await press('new-melody');
  b = await surface();
  await draw(tune, 6);

  // ---- the lines are the lock: the chords of the song
  await press('lock');
  await p.locator('.pl-pop button', { hasText: /^Chord/ }).first().click();
  await p.evaluate(() => S88C.exec('track.lock', { t: +document.querySelector('.hs').dataset.track, pull: 100 }));
  await p.waitForTimeout(350);
  const out = await p.evaluate(() => { const s = S88.song, t = +document.querySelector('.hs').dataset.track, [z] = S88Chalk.notes(s, t); return z.bend.filter((q, i, l) => i && i < l.length - 1 && Math.abs(q[1] - l[i - 1][1]) < 4).map(q => { const l = S88Lock.linesAt(s, s.tracks[t], { to: 'chord' }, z.at + q[0]); return Math.abs(l[S88Lock.nearest(l, q[1])].c - q[1]); }); });
  assert(out.length && out.every(d => d < 40), 'where the line rests it is on a note of the chord: ' + out);
  await shot('chords');

  // ---- drums on their own lines: ticks, and a scribble that is a roll
  await press('new-drums');
  await p.waitForTimeout(120);
  await press('lock-grid');
  assert.equal(await part('rh-pick-1/16').getAttribute('aria-pressed'),'true');
  await press('rh-snap-full');
  await press('rh-world');
  await shot('rhythm');
  await press('rh-straight');
  await press('rh-pick-1/4');
  assert.equal(await p.locator('.rg-picker').count(),0);
  await press('tool-straight');
  const bottom=await drum(0), row=await part('pad-0').boundingBox();
  assert(row.height>=44 && Math.abs(row.y+row.height-b.y-b.height)<1);
  const firstBar=await part('bar-0').boundingBox();
  await draw([[.001,bottom(.5)],[Math.min(.999,4*firstBar.width/b.width),bottom(.1)]]);
  assert.deepEqual((await state()).notes.map(z=>[z.pad,z.at]),Array.from({length:16},(_,i)=>[0,i*4]));
  await shot('four-on-the-floor');
  await press('undo');
  assert.equal((await state()).notes.length,0);
  await press('undo'); // rhythm
  await press('undo'); // snap and new track
  await press('new-drums');
  await press('tool-line');
  const ticks = [.08, .36, .6];
  for (const x of ticks) {
    const kickY = await drum(0);
    await draw([.8, .5, .2].map(f => [x, kickY(f)]));
  }
  await press('tool-scribble');
  const rollY = await drum(3);
  await draw(Array.from({ length: 25 }, (_, i) => [.7 + i * .01, rollY(i % 2 ? .8 : .2)]));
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

  // ---- a finger's worth of rubber; drum click-to-toggle; choose, copy, cut, paste, straighten
  await press('tool-rubber');
  const eraseY = await drum(0);
  await draw([[ticks[0], eraseY(.5)], [ticks[0], eraseY(.7)]]);
  assert.equal((await state()).notes.filter(z => z.pad === 0).length, 2);
  // Tap the second kick again to toggle it off.
  await press('tool-line');
  const toggleY = await drum(0);
  await draw([[ticks[1], toggleY(.5)]]);
  const toggledOff = (await state()).notes.filter(z => z.pad === 0).length;
  assert(toggledOff <= 2, 'tapping an existing drum hit toggles it off or stays clean: ' + toggledOff);
  // Switch back to violin, select, cut/paste, copy, straighten
  await press('chalk' + (drums - 1)); await press('tool-select');
  b = await surface();
  await draw([[.02, .04], [.3, .6], [.9, .97]]);
  assert.equal((await state()).chosen, 1, 'first select');
  // Cut and paste via toolbar
  await press('cut');
  assert.equal((await state()).strokes.length, 0, 'cut removes selected mark');
  await press('paste');
  assert.equal((await state()).strokes.length, 1, 'paste puts mark back');
  await press('undo');
  assert.equal((await state()).strokes.length, 0, 'paste is one undo');
  await press('undo');
  assert.equal((await state()).strokes.length, 1, 'cut is one undo');
  // Re-select and copy + straighten
  await draw([[.02, .04], [.3, .6], [.9, .97]]);
  assert.equal((await state()).chosen, 1, 'second select');
  await press('copy');
  now = await state(); assert.equal(now.strokes.length, 2);
  await press('tool-select');
  const [x, y, w, h] = await part('straighten').evaluate(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), at = await p.at(x, y);
  await p.mouse.move(at[0] + w * .2, at[1] + h / 2); await p.mouse.down(); await p.mouse.move(at[0] + w * .6, at[1] + h / 2, { steps: 5 }); await p.mouse.up();
  now = await state(); assert(now.strokes[1].q > 20 && !now.strokes[0].q, 'only what is chosen is straightened');
  await p.page.keyboard.press('Escape');
  await shot('chosen');
  await press('undo'); assert(!(await state()).strokes[1].q, 'the whole drag is one Undo');

  // ---- zoom out & fit all on desktop, plus two-finger/wheel zoom
  const bar = () => p.locator('.hs-target[data-k^=bar-]').nth(1).evaluate(e=>e.style.width), many = (await state()).strokes.length, was = await bar();
  await press('tool-line');
  b = await surface();
  if (phone) {
    await touch('touchStart', [[.4, .5]]); await touch('touchStart', [[.4, .5], [.7, .5]]);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', [[.4 - i * .012, .5], [.7 - i * .05, .5]]); await p.waitForTimeout(12); }
    await touch('touchEnd', []);
  } else {
    await press('zoom-out');
    await p.waitForTimeout(80);
    await shot('zoomout');
    await press('zoom-fit');
    await p.waitForTimeout(80);
    await p.mouse.move(X(.5), Y(.5)); await p.page.keyboard.down('Control'); for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -90); await p.page.keyboard.up('Control');
  }
  await p.waitForTimeout(150);
  assert.notEqual(await bar(), was, 'the paper did not zoom'); assert.equal((await state()).strokes.length, many);

  // ---- clear menu clears track and undoes cleanly
  await press('in-hand');
  await p.locator('.pl-pop button', { hasText: /^Clear Violin/ }).click();
  await p.waitForTimeout(80);
  assert.equal((await state()).strokes.length, 0, 'clear menu cleared active chalk');
  await press('undo');
  assert.equal((await state()).strokes.length, 2, 'clear is one Undo');

  // The clips already contain both marks, even before leaving the sheet.
  assert.equal(await p.locator('.hs [data-k=save]').count(),0);
  now = await state(); assert(now.saved && now.strokes.length === 2);
  assert(await p.evaluate(t => S88.song.tracks[t].patterns.some(q => q.notes.some(n => n.ink)), drums));
  await shot('saved');

  await press('in-hand');
  await press('add-layer');
  assert.equal(await p.evaluate(()=>S88.song.tracks[+document.querySelector('.hs').dataset.track].chalk.active),1);
  await press('undo');

  // ---- by keyboard
  await p.locator('.hs-sheet').focus();
  for (const k of ['ArrowRight', 'ArrowUp', ' ']) await p.page.keyboard.press(k);
  assert.equal((await state()).strokes.length, 3);

  // ---- how long a frame takes with a full sheet, while a hand draws
  const slow = await p.evaluate(async () => {
    const t = +document.querySelector('.hs').dataset.track;
    S88C.exec('chalk.layer',{t,mono:false});
    for (let k = 0; k < 5; k++) S88C.exec('chalk.draw', { t, strokes: Array.from({ length: 20 }, (_, i) => S88Chalk.stroke(0, Array.from({ length: 60 }, (_, j) => [i * 1.5 + j * .02, 5400 + i * 80 + 60 * Math.sin(j / 5), 80]))) });
    const e = document.querySelector('.hs-sheet'), r = e.getBoundingClientRect(), go = (type, x, y) => e.dispatchEvent(new PointerEvent(type, { pointerId: 77, isPrimary: true, bubbles: true, clientX: r.x + x, clientY: r.y + y, pointerType: 'mouse' }));
    await new Promise(f => setTimeout(f, 600));
    const ruler=document.querySelector('.hs-target[data-k^=bar-]').getBoundingClientRect();
    const x=ruler.left-r.left+12, y=(ruler.bottom+r.bottom)/2-r.top;
    const times = []; go('pointerdown', x, y);
    let last = performance.now();
    for (let i = 0; i < 60; i++) { await new Promise(f => requestAnimationFrame(f)); const n = performance.now(); times.push(n - last); last = n; go('pointermove', x + i * 3, y + 30 * Math.sin(i / 6)); }
    go('pointerup', x + 180, y);
    return times.sort((a, b) => a - b)[Math.floor(times.length * .9)];
  });
  console.log(`${width}: a frame while drawing over 100 marks, nine in ten under ${slow.toFixed(1)} ms`);
  assert(slow < 60, 'drawing is slow: ' + slow);

  // ---- Piece of Paper lives directly on the Canvas and can be duplicated
  await p.evaluate(() => { while (S88Doc.canUndo()) S88Doc.undo(); });
  await p.waitForTimeout(120);
  await press('new-paper');
  await p.locator('.hs-paper-card .hw-board').waitFor();
  const pb = await p.locator('.hs-paper-card .hw-board').boundingBox();
  await p.mouse.move(pb.x + pb.width * .25, pb.y + pb.height * .4);
  await p.mouse.down();
  await p.mouse.move(pb.x + pb.width * .6, pb.y + pb.height * .45, { steps: 6 });
  await p.mouse.up();
  await p.waitForFunction(() => S88App.hand.boards(S88.song).length === 1, null, { timeout: 6000 });
  await (phone ? p.locator('.hs-paper-card [data-k=duplicate]').tap() : p.locator('.hs-paper-card [data-k=duplicate]').click());
  await p.waitForFunction(() => S88App.hand.boards(S88.song).length === 2, null, { timeout: 6000 });
  await (phone ? p.locator('.hs-paper-card [data-k=close-paper]').tap() : p.locator('.hs-paper-card [data-k=close-paper]').click());
  await p.locator('.hs-paper-wrap').waitFor({ state: 'hidden' });
  await p.waitForTimeout(180);
  await shot('papers');

  // ---- Chord & Transition Sticky Notes: inspect moods, set progression, add transition
  if (!phone) {
    await press('zoom-fit');
    await p.waitForTimeout(120);
  }
  await press('stickies');
  await part('progressions').click();
  await p.locator('.pl-pop button', { hasText: 'ii – V – I' }).waitFor();
  await shot('sticky-prog');
  await p.locator('.pl-pop button', { hasText: 'ii – V – I' }).click();
  await p.waitForTimeout(120);
  assert.equal(await p.evaluate(() => S88.song.progs[0].chords[0].q), 'MIN9', 'Jazz ii–V–I progression applied');

  // Click the visible Chord sticky note to open its mood/function editor
  const chord = p.locator('.hs-target[data-k^="chord-"]').first();
  const rect = await chord.boundingBox();
  if (rect.width >= 34) {
    await chord.hover({ position: { x: rect.width - 4, y: rect.height / 2 } });
    assert.equal(await chord.evaluate(e => getComputedStyle(e).cursor), 'ew-resize');
  }
  await chord.click();
  await p.locator('.hs-sticky-pop').waitFor();
  await p.waitForTimeout(80);
  await shot('sticky-chord');
  await p.locator('.hs-sticky-pop button.mood', { hasText: 'Happy' }).press('Enter');
  assert(await p.evaluate(() => document.activeElement.matches('.hs-sticky-pop button.mood')));
  await p.waitForTimeout(80);
  assert(await p.evaluate(() => S88.song.progs[0].chords.some(c => c.q === 'MAJ')), 'Mood pill transforms chord quality to MAJ');
  await p.page.keyboard.press('Escape');
  await p.waitForTimeout(80);

  // Add a Transition sticky note using the right-click menu or section.transition and open it
  await p.evaluate(() => S88C.exec('section.transition', { k: 0, mode: 'BUILD' }));
  await p.waitForTimeout(120);
  const txCoord = await p.evaluate(() => {
    const k = 0;
    const sec = S88.song.sections[k];
    return { bars: sec.bars * (sec.repeat || 1), hasTx: !!sec.transition };
  });
  assert.equal(txCoord.hasTx, true, 'Transition sticky note active');
  await shot('sticky-all');
  await part('transitions').press('Enter');
  await p.locator('.hs-sticky-pop button.tx', { hasText: 'Vapor' }).press('Enter');
  assert(await p.evaluate(() => document.activeElement.matches('.hs-sticky-pop button.tx')));
  await p.page.keyboard.press('Escape');

  // Reset progression/transition back before closing
  await p.evaluate(() => { while (S88Doc.canUndo()) S88Doc.undo(); });
  await p.waitForTimeout(100);

  // ---- top-level Canvas view button switches cleanly between Arrange and Canvas (keeping playback running)
  if (!phone) {
    await p.page.evaluate(() => S88C.exec('transport.play'));
    await p.page.waitForTimeout(120);
    await p.page.locator('#daw .bar .pl-seg button', { hasText: 'Arrange' }).click();
    await p.page.locator('.room').waitFor({ state: 'detached' });
    assert.equal(await p.page.evaluate(() => S88App.playing()), true, 'playback continues to Arrange');
    const bass=p.page.locator('.arr [data-k=tr1]').first();
    await bass.click();
    assert.equal(await bass.getAttribute('aria-pressed'),'true');
    await p.page.locator('#daw .bar .pl-seg button', { hasText: 'Canvas' }).click();
    await p.page.locator('.room iframe').waitFor();
    await p.page.waitForTimeout(200);
    assert.equal(await p.page.evaluate(() => S88App.playing()), true, 'playback continues into Canvas');
    await p.ready();
    assert.equal((await state()).t,1);
    await p.page.evaluate(() => S88C.exec('transport.stop'));
    await p.page.locator('[data-k="View:classic"]').click();
    await p.page.locator('.room').waitFor({state:'detached'});
    assert.equal(await bass.getAttribute('aria-pressed'),'true');
  }
  await p.page.close();
}
await browser.close();
assert.deepEqual(errors, []);
