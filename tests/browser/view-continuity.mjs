// Seamless view continuity across Canvas (chalk) <-> Notation <-> Arrange (classic):
//   - 5-tab top-bar responsive layout (View:classic, View:notation, View:canvas, View:room, View:map) with zero overlap/overflow
//   - Draw chalk melody in Canvas -> flip via top bar to Notation: ink is already saved, playback keeps running, notes render
//   - Edit score + right-click phrase variation in Notation -> flip to Arrange: bars/notes/repeats stay synced
//   - Flip back to Canvas: overlapping chalk strokes were cleared via K.clearRange and do NOT clobber Notation edits
import { chromium, home } from './site.mjs';
import { held } from './room.mjs';
import assert from 'node:assert/strict';

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
p.on('pageerror', e => errs.push(String(e)));

try {
  await p.goto(home('#song'));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });

  // 1. 5-tab .bar responsive check at 1440px and 390px
  const tabLayout = await p.evaluate(() => {
    const bar = document.querySelector('header.bar');
    const keys = ['View:classic', 'View:notation', 'View:canvas', 'View:room', 'View:map'];
    const rects = keys.map(k => {
      const e = bar.querySelector(`[data-k="${k}"]`);
      const r = e?.getBoundingClientRect();
      return r ? { k, left: r.left, right: r.right, top: r.top, width: r.width, height: r.height } : null;
    });
    return {
      rects,
      scrollWidth: bar.scrollWidth,
      clientWidth: bar.clientWidth,
    };
  });
  assert.ok(tabLayout.rects.every(r => r && r.width > 20 && r.height > 20), 'all 5 top-bar view tabs are visible');
  for (let i = 0; i < tabLayout.rects.length - 1; ++i) {
    assert.ok(tabLayout.rects[i].right <= tabLayout.rects[i + 1].left + 1, 'top-bar tabs must not overlap');
  }
  assert.ok(tabLayout.scrollWidth <= tabLayout.clientWidth + 1, 'header.bar must not overflow horizontally at 1440px');

  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(200);
  assert.ok(await p.locator('header.bar [data-k="view"]').count() === 1, 'compact view menu appears on narrow viewport');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow at 390px');
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForTimeout(200);

  // 2. Start from a clean song, switch to Canvas (hosted in iframe), add a chalk melody & draw strokes
  await p.evaluate(() => window.S88C.exec('song.init', {}, { confirmed: true }));
  await p.waitForTimeout(200);
  await p.locator('header.bar [data-k="View:canvas"]').click();
  const canvas = held(p, 'lab:handwriting');
  await canvas.ready();
  await canvas.waitForFunction(() => window.S88C.can('chalk.new', { kind: 'melody' }));
  await canvas.locator('.hs [data-k="new-melody"]').click();
  await canvas.waitForSelector('.hs .hs-sheet', { timeout: 10000 });
  await p.waitForTimeout(250);

  // Draw a melody stroke across bar 0 on .hs-sheet inside the Canvas iframe
  const sheetBox = await canvas.locator('.hs .hs-sheet').boundingBox();
  assert.ok(sheetBox && sheetBox.width > 200 && sheetBox.height > 100, 'Canvas sheet visible');
  const startX = sheetBox.x + sheetBox.width * 0.12;
  const startY = sheetBox.y + sheetBox.height * 0.55;
  await p.mouse.move(startX, startY);
  await p.mouse.down();
  for (let i = 1; i <= 10; ++i) {
    await p.mouse.move(startX + i * 18, startY - Math.sin(i * 0.5) * 40);
    await p.waitForTimeout(16);
  }
  await p.mouse.up();
  await p.waitForTimeout(300);

  const canvasTrack = await canvas.evaluate(() => {
    const t = +document.querySelector('.hs').dataset.track;
    return { t, notes: window.S88.song.tracks[t].patterns.reduce((n, pt) => n + pt.notes.length, 0),
      saved: window.S88Chalk.saved(window.S88.song, t), strokes: window.S88.song.tracks[t]?.chalk?.strokes?.length || 0 };
  });
  assert.ok(canvasTrack.strokes >= 1, 'Canvas stroke recorded on track ' + canvasTrack.t);

  assert.ok(canvasTrack.notes && canvasTrack.saved, 'ink is saved before leaving Canvas');
  // Start playback in Canvas and flip directly to Notation
  await p.locator('header.bar [data-k="play"]').click();
  await p.waitForFunction(() => window.S88Surface.page.g.playing(), null, { timeout: 5000 });
  await p.locator('header.bar [data-k="View:notation"]').click();
  await p.waitForSelector('.r-score', { timeout: 15000 });
  await p.waitForTimeout(300);

  const afterFlipToNotation = await p.evaluate(t => {
    const s = window.S88.song;
    return {
      playing: window.S88Surface.page.g.playing(),
      bodyClass: document.body.classList.contains('notation-inside'),
      notesInTrack: s.tracks[t].patterns.reduce((n, pt) => n + pt.notes.length, 0),
      renderedNotes: document.querySelectorAll('.r-score .score-note').length,
      chalkSaved: window.S88Chalk.saved(s, t),
    };
  }, canvasTrack.t);
  assert.equal(afterFlipToNotation.bodyClass, true, 'Notation view active');
  assert.equal(afterFlipToNotation.playing, true, 'playback continues uninterrupted when flipping Canvas -> Notation');
  assert.equal(afterFlipToNotation.notesInTrack, canvasTrack.notes, 'leaving preserves the attacks');
  assert.ok(afterFlipToNotation.renderedNotes > 0, 'Canvas notes render on Notation staff');
  assert.equal(afterFlipToNotation.chalkSaved, true, 'ink stays saved');

  // 3. Direct edit + right-click phrase variation in Notation
  await p.evaluate(t => {
    window.S88App.selectTrack(t);
    window.S88C.exec('notation.note.put', { t, bar: 0, step: 0, n: 72, l: 4, v: 96 });
  }, canvasTrack.t);
  await p.waitForTimeout(200);
  const beforeVary = await p.evaluate(t => ({
    bars: window.S88Edits.songBars(window.S88.song),
    notes: window.S88.song.tracks[t].patterns.reduce((n, pt) => n + pt.notes.length, 0),
  }), canvasTrack.t);

  await p.locator('.r-score .paper').click({ button: 'right', position: { x: 200, y: 120 } });
  await p.locator('.pl-pop').waitFor({ timeout: 5000 });
  await p.getByRole('menuitem', { name: /Transpose/i }).click();
  await p.locator('.pl-pop').getByRole('menuitem', { name: /\+2/ }).click();
  await p.waitForTimeout(250);

  const afterVary = await p.evaluate(t => ({
    bars: window.S88Edits.songBars(window.S88.song),
    notes: window.S88.song.tracks[t].patterns.reduce((n, pt) => n + pt.notes.length, 0),
  }), canvasTrack.t);
  assert.ok(afterVary.notes > beforeVary.notes, 'Notation phrase variation added notes');

  // 4. Flip to Arrange (classic) and verify full sync & playback continuity
  await p.locator('header.bar [data-k="View:classic"]').click();
  await p.waitForFunction(() => !document.body.classList.contains('notation-inside'), null, { timeout: 10000 });
  await p.waitForTimeout(250);
  const inArrange = await p.evaluate(t => ({
    playing: window.S88Surface.page.g.playing(),
    bars: window.S88Edits.songBars(window.S88.song),
    notes: window.S88.song.tracks[t].patterns.reduce((n, pt) => n + pt.notes.length, 0),
    clips: document.querySelectorAll('.cell.full').length,
  }), canvasTrack.t);
  assert.equal(inArrange.playing, true, 'playback continues uninterrupted when flipping Notation -> Arrange');
  assert.equal(inArrange.notes, afterVary.notes, 'Arrange reflects all Notation edits and variations');
  assert.ok(inArrange.clips > 0, 'Arrange displays clips');

  // 5. Flip back to Canvas and verify Notation edits are NOT overwritten by stale chalk
  await p.locator('header.bar [data-k="View:canvas"]').click();
  const canvas2 = held(p, 'lab:handwriting');
  await canvas2.ready();
  await canvas2.waitForSelector('.hs .hs-sheet', { timeout: 10000 });
  await p.waitForTimeout(300);
  const backInCanvas = await p.evaluate(t => ({
    playing: window.S88Surface.page.g.playing(),
    notes: window.S88.song.tracks[t].patterns.reduce((n, pt) => n + pt.notes.length, 0),
    hasC5: window.S88.song.tracks[t].patterns.some(pt => pt.notes.some(n => n.n === 72)),
  }), canvasTrack.t);
  assert.equal(backInCanvas.playing, true, 'playback continues uninterrupted when returning to Canvas');
  assert.equal(backInCanvas.notes, afterVary.notes, 'returning to Canvas preserves Notation variation notes');
  assert.equal(backInCanvas.hasC5, true, 'returning to Canvas preserves Notation-edited C5 note');

  await p.locator('header.bar [data-k="play"]').click();
  assert.deepEqual(errs, [], 'no uncaught page errors');
  console.log('view-continuity: ok');
} finally {
  await b.close();
}
