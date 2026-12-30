// The Notation view (ui/room-score.js):
//   - Direct SVG engraving (zero ABC / abc2svg), click-select, arrow/octave nudge, undo/redo
//   - Direct note/rest input, ghost preview, dynamics/markings, repeats, multi-staff toggle, meter edit
//   - Right-click phrase variation menu (S88Plain.menu) + single-step undo
//   - MusicXML source view & import, .svg / .musicxml / .mxl downloads
//   - Top-bar View:notation & bare Escape closing parity, 390x844 mobile fit
//   - Long-score virtualized windowing (chopin-fantaisie-impromptu.spl, drawn < 12) & playhead tracking
import { chromium, home } from './site.mjs';
import assert from 'node:assert/strict';

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
p.on('pageerror', e => errs.push(String(e)));

try {
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });

  // Open via top-bar View:notation tab and verify bare Escape parity (closes room:score cleanly)
  await p.locator('header.bar [data-k="View:notation"]').click();
  await p.waitForSelector('.r-score', { timeout: 15000 });
  assert.equal(await p.evaluate(() => document.body.classList.contains('notation-inside')), true, 'body has notation-inside class');
  assert.equal(await p.evaluate(() => !!window.abc2svg), false, 'abc2svg must NOT be loaded in Notation view');
  await p.keyboard.press('Escape');
  await p.locator('.r-score').waitFor({ state: 'detached', timeout: 10000 });
  assert.equal(await p.evaluate(() => document.body.classList.contains('notation-inside')), false, 'bare Escape exits notation-inside');

  // Re-open on a pitched track with notes
  await p.evaluate(() => {
    const g = window.S88Surface.page.g, s = window.S88.song, t = s.tracks.findIndex(x => x.mode === 0);
    g.U.t = t;
    g.U.k = s.sections.findIndex((q, k) => {
      const i = g.patAt(k, t);
      return i >= 0 && s.tracks[t].patterns[i].notes.length > 2;
    });
    window.S88Surface.visit('room:score/in', 0);
  });
  await p.waitForSelector('.r-score .sc-bars .score-note', { timeout: 20000 });

  const state = () => p.evaluate(() => {
    const S = window.S88App.U.roll, s = window.S88.song, U = window.S88Daw.ui, c = S.editCell;
    return {
      t: U.t,
      sel: S.sel,
      note: c && S.sel[0] != null ? s.tracks[U.t].patterns[c.p].notes[S.sel[0]] : null,
      notes: c ? s.tracks[U.t].patterns[c.p].notes.length : 0,
      meter: s.meter,
      len: c && s.tracks[U.t].patterns[c.p].len,
      bars: window.S88Edits.songBars(s),
      score: s.score,
      hist: window.S88Doc.history.length,
    };
  });

  // 0. Arrow keys move every chosen note, in both bars, and one undo takes a move back
  const all = () => p.evaluate(() => JSON.stringify(window.S88.song.tracks.map(t => t.patterns.map(q => q.notes))));
  const wide = await p.evaluate(() => {
    const seen = new Map();
    for (const n of document.querySelectorAll('.r-score .sc-bars .score-note')) {
      const r = n.getBoundingClientRect();
      if (!r.width || r.right > innerWidth || r.bottom > innerHeight) continue;
      if (!seen.has(n.dataset.bar)) seen.set(n.dataset.bar, [r.x + r.width / 2, r.y + r.height / 2]);
    }
    return [...seen.values()].slice(0, 2);
  });
  if (wide.length === 2) {
    await p.mouse.click(...wide[0]);
    await p.keyboard.down('Shift'); await p.mouse.click(...wide[1]); await p.keyboard.up('Shift');
    const picked = () => p.evaluate(() => S88Notation.getSelection().notes.map(x => window.S88.song.tracks[x.t].patterns[x.p].notes[x.i].n));
    const was = await picked(), song = await all();
    assert(was.length > 1, 'two bars are chosen');
    await p.keyboard.press('Shift+ArrowUp');
    assert.deepEqual((await picked()).sort((a, b) => a - b), was.map(n => n + 12).sort((a, b) => a - b), 'all go up an octave');
    await p.keyboard.press('ControlOrMeta+z');
    assert.equal(await all(), song, 'one undo');
    await p.keyboard.press('Escape');
  } else assert.fail('no two bars in sight');

  // 1. Click a notehead (including hollow half/whole noteheads), arrow nudge, octave shift, undo
  await p.locator('.r-score .sc-bars .score-note').first().click({ force: true });
  const a = await state();
  assert.equal(a.sel.length, 1, 'a press chooses a note');
  assert.equal(await p.locator('.r-score .ring').count(), 1, 'and it is ringed');
  await p.keyboard.press('ArrowUp');
  const u = await state();
  assert.ok(u.note.n > a.note.n && u.note.n <= a.note.n + 3, 'up is the next pitch of the key');
  await p.keyboard.press('Shift+ArrowDown');
  assert.equal((await state()).note.n, u.note.n - 12, 'with Shift, an octave');
  await p.evaluate(() => { window.S88Doc.undo(); window.S88Doc.undo(); });
  await p.waitForTimeout(200);
  assert.equal(await p.locator('.r-score .sc-bars .score-note').count() > 0, true, 'still drawn after undo');

  // 2. Multi-staff toggle & meter change
  const systems = p.locator('.r-score .sc-bars');
  const staves = () => systems.first().locator('.slW').count();
  const one = await staves();
  assert.equal(await p.locator('[data-place="room:score"] > .za-h:visible').count(), 0);
  await p.locator('[data-k=staff-all]').click();
  assert.ok(await staves() > one, 'All shows the full score');
  await p.locator('[data-k=player]').selectOption(String(a.t));
  assert.equal(await staves(), one);
  const fits = () => p.locator('.r-score .paper').evaluate(e =>
    e.scrollWidth <= e.clientWidth && [...e.querySelectorAll('.sc-bars')].every(sys =>
      sys.querySelectorAll('.bn').length === 1 && sys.querySelector('.slW') &&
      sys.querySelector('svg').getBoundingClientRect().width <= e.clientWidth + 1));
  assert.ok(await fits(), 'numbered systems fit the page');
  await p.locator('[data-k=attr-menu]').click();
  await p.locator('[data-k=beats]').selectOption({ index: 2 });
  assert.equal((await state()).meter.num, 3, 'the metre is the song\u2019s');

  await p.keyboard.press('Escape');

  // 3. Direct Note & Rest input on staff + Markings + Repeat wrapping
  await p.locator('[data-k=tool-note]').click();
  const staffSpot = await p.evaluate(() => {
    const paper = document.querySelector('.r-score .paper').getBoundingClientRect();
    const sl = [...document.querySelectorAll('.r-score .sc-bars .slW')].find(e => {
      const r = e.getBoundingClientRect();
      return r.right > paper.left + 140 && r.left < paper.right - 140 && r.top > paper.top + 10 && r.bottom < paper.bottom - 10;
    }) || document.querySelector('.r-score .sc-bars .slW');
    const r = sl.getBoundingClientRect();
    const notes = [...document.querySelectorAll('.r-score .sc-bars .score-note')].map(e => e.getBoundingClientRect());
    const x = Math.max(paper.left + 100, Math.min(paper.right - 100, Math.max(r.left + 60, (r.left + r.right) * 0.5)));
    let y = r.top + r.height * 0.15;
    for (let f = 0.1; f <= 0.9; f += 0.1) {
      const cy = r.top + r.height * f;
      if (!notes.some(nr => x >= nr.left - 14 && x <= nr.right + 14 && cy >= nr.top - 10 && cy <= nr.bottom + 10)) { y = cy; break; }
    }
    return [x, y];
  });
  await p.mouse.move(staffSpot[0], staffSpot[1]);
  await p.waitForSelector('.r-score .sc-ghost svg', { timeout: 5000 });
  const beforePut = await p.evaluate(t => window.S88.song.tracks[t].patterns.reduce((n, pt) => n + pt.notes.length, 0), a.t);
  await p.mouse.click(staffSpot[0], staffSpot[1]);
  await p.waitForTimeout(150);
  const afterPut = await p.evaluate(t => window.S88.song.tracks[t].patterns.reduce((n, pt) => n + pt.notes.length, 0), a.t);
  assert.ok(afterPut > beforePut, 'note tool inserts note on staff');

  await p.locator('[data-k=tool-rest]').click();
  await p.mouse.click(staffSpot[0] + 24, staffSpot[1]);
  await p.waitForTimeout(150);
  await p.locator('[data-k=tool-select]').click();

  // (in 3/4 one bar may reach into the next part, and then it cannot be repeated by itself)
  await p.evaluate(() => window.S88C.exec('song.meter', { num: 4, den: 4 }));
  await p.waitForTimeout(200);
  // Select a visible note & apply dynamic + repeat via menus
  const visPt = await p.evaluate(() => {
    const paper = document.querySelector('.r-score .paper').getBoundingClientRect();
    const n = [...document.querySelectorAll('.r-score .sc-bars .score-note')].find(e => {
      const r = e.getBoundingClientRect();
      return r.left >= paper.left + 80 && r.right <= paper.right - 80;
    }) || document.querySelector('.r-score .sc-bars .score-note');
    const r = n.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  });
  await p.mouse.click(visPt[0], visPt[1]);
  await p.locator('[data-k=mark-menu]').click();
  await p.getByRole('menuitem', { name: 'p', exact: true }).click();
  await p.waitForTimeout(120);
  assert.ok((await state()).score?.marks?.some(m => m.kind === 'dy' && m.value === 'p'), 'dynamic p applied via markings menu');

  // Verify dynamic + articulation mark-menu on bar >= 4 in multi-section song renders in that bar
  const lateNotePt = await p.evaluate(async () => {
    const paper = document.querySelector('.r-score .paper');
    const g = window.S88Surface.page.g;
    if (window.S88Edits.songBars(window.S88.song) < 6 && window.S88.song.sections.length) {
      await window.S88C.exec('section.add', { at: window.S88.song.sections.length, bars: 4 });
    }
    for (let sx = 0; sx <= paper.scrollHeight; sx += Math.max(120, paper.clientHeight * 0.5)) {
      paper.scrollTop = sx;
      await new Promise(r => setTimeout(r, 80));
      const pr = paper.getBoundingClientRect();
      const cand = [...document.querySelectorAll('.r-score .sc-bars .score-note')].find(e => {
        const b = Number(e.dataset.bar);
        const r = e.getBoundingClientRect();
        if (r.top < pr.top || r.bottom > pr.bottom || b < 4 || r.left < pr.left + 60 || r.right > pr.right - 60) return false;
        const ti = e.dataset.track != null ? Number(e.dataset.track) : window.S88Daw.ui.t;
        const ni = e.dataset.note != null ? Number(e.dataset.note) : -1;
        const rawNote = ni >= 0 ? window.S88.song.tracks[ti]?.patterns?.find(pt => pt.notes?.[ni])?.notes?.[ni] : null;
        return !rawNote || !(rawNote.j & 3);
      });
      if (cand) {
        const r = cand.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, bar: Number(cand.dataset.bar) };
      }
    }
    return null;
  });
  assert.ok(lateNotePt && lateNotePt.bar >= 4, 'found a rendered note on bar >= 4');
  const beforeBarStacc = await p.evaluate(bar => {
    const chunk = document.querySelector(`.r-score .sc-bars:has(.score-note[data-bar="${bar}"])`);
    return chunk ? chunk.querySelectorAll('.score-art[data-art="staccato"]').length : 0;
  }, lateNotePt.bar);
  await p.mouse.click(lateNotePt.x, lateNotePt.y);
  await p.locator('[data-k=mark-menu]').click();
  await p.getByRole('menuitem', { name: 'sfz', exact: true }).click();
  await p.waitForTimeout(120);
  await p.locator('[data-k=mark-menu]').click();
  await p.getByRole('menuitem', { name: 'staccato', exact: true }).click();
  await p.waitForTimeout(150);
  const lateMarkCheck = await p.evaluate(bar => {
    const marks = window.S88.song.score?.marks || [];
    const chunk = document.querySelector(`.r-score .sc-bars:has(.score-note[data-bar="${bar}"])`);
    const dynTexts = chunk ? [...chunk.querySelectorAll('.score-dyn')].map(e => e.textContent.trim()) : [];
    const staccDots = chunk ? chunk.querySelectorAll('.score-art[data-art="staccato"]').length : 0;
    return {
      hasDy: marks.some(m => m.bar === bar && m.kind === 'dy' && m.value === 'sfz'),
      hasArt: marks.some(m => m.bar === bar && m.kind === 'art' && m.value === 'staccato'),
      dynTexts,
      staccDots,
    };
  }, lateNotePt.bar);
  assert.equal(lateMarkCheck.hasDy, true, `bar ${lateNotePt.bar} dynamic sfz saved on song.score.marks`);
  assert.equal(lateMarkCheck.hasArt, true, `bar ${lateNotePt.bar} articulation staccato saved on song.score.marks`);
  assert.ok(lateMarkCheck.dynTexts.includes('sfz'), `bar ${lateNotePt.bar} renders .score-dyn "sfz" in SVG`);
  assert.ok(lateMarkCheck.staccDots > beforeBarStacc, `bar ${lateNotePt.bar} renders staccato dot in SVG`);

  await p.locator('[data-k=repeat-menu]').click();
  await p.getByRole('menuitem', { name: /×2/ }).click();
  await p.waitForTimeout(200);
  assert.ok((await state()).score?.repeats?.length >= 1, 'repeat wrapped via repeats menu');
  await p.evaluate(() => {
    const r = window.S88.song.score.repeats[0];
    const pb = window.S88.song.score.playMap.barToPlayed[r.toBar][0];
    const m = window.S88.song.meter;
    window.S88C.exec('transport.locate', { bar: pb * m.num / m.den });
  });
  await p.waitForTimeout(200);
  assert.ok(await p.locator('.r-score .score-repeat').count() >= 1, 'repeat count rendered on staff');

  // 4. Right-click phrase variation menu (S88Plain.menu) + single-step undo
  const beforeVary = await state();
  await p.locator('.r-score .paper').click({ button: 'right', position: { x: 220, y: 120 } });
  await p.locator('.pl-pop').waitFor({ timeout: 5000 });
  await p.getByRole('menuitem', { name: /Exact repeat/i }).click();
  await p.waitForTimeout(200);
  const afterVary = await state();
  assert.equal(afterVary.hist, beforeVary.hist + 1, 'right-click variation executes in one command-graph undo step');
  assert.ok(afterVary.bars >= beforeVary.bars, 'variation preserves or extends song bars');
  await p.keyboard.press('ControlOrMeta+z');
  await p.waitForTimeout(150);
  assert.equal((await state()).bars, beforeVary.bars, 'undo reverts phrase variation');

  // 5. MusicXML inspector & direct XML apply (zero ABC!)
  const openFile = async () => { // (beside the XML the page is narrower, and File is under More)
    await p.waitForTimeout(400);
    if (await p.locator('[data-k=file]').count()) return p.locator('[data-k=file]').click();
    await p.locator('[data-k=more]').click();
    await p.getByRole('menuitem', { name: 'File', exact: true }).click();
  };
  const source = async () => {
    await openFile();
    await p.getByRole('menuitemcheckbox', { name: 'MusicXML', exact: true }).click();
  };
  await source();
  const xmlText = await p.locator('[data-k=musicxml]').inputValue();
  assert.match(xmlText, /<score-partwise/, 'MusicXML view displays score-partwise XML');
  const fourBar = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="4.0">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1"><measure number="1">
    <attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
    <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note>
    <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note>
    <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note>
    <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note>
  </measure></part>
</score-partwise>`;
  await p.locator('[data-k=musicxml]').fill(fourBar);
  await p.locator('[data-k=apply-xml]').click();
  await p.waitForTimeout(300);
  const w = await p.evaluate(() => window.S88.song.tracks[0].patterns[0].notes.length);
  assert.equal(w, 4, 'MusicXML is imported into the song');
  assert.equal(await p.locator('.r-score .rbar').innerText().then(x => /false|undefined/.test(x)), false);

  await source();

  // 6. File menu: .svg, .musicxml, .mxl downloads
  const saves = async name => {
    await openFile();
    return (await Promise.all([
      p.waitForEvent('download'),
      p.getByRole('menuitem', { name }).click(),
    ]))[0].suggestedFilename();
  };
  assert.match(await saves(/Score as SVG/), /score\.svg$/);
  assert.match(await saves(/MusicXML \(.musicxml\)/), /\.musicxml$/);
  assert.match(await saves(/Compressed MusicXML/), /\.mxl$/);

  // 7. Mobile fit
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'fits a phone');

  assert.ok(await fits());
  // two rows on the shared grid (docs/GRID.md): 45, a gap of 6, and the tools' 51 with their frame
  assert.ok(await p.locator('.r-score .rbar').evaluate(bar =>
    bar.offsetHeight <= 102 && [...bar.querySelectorAll('button, select')].every(e =>
      e.offsetHeight >= 44 && e.offsetWidth >= 44 &&
      (e.tagName === 'SELECT' || e.scrollWidth <= e.clientWidth + 1))),
    'two rows, complete tool labels, and 44 px targets');

  // 8. Long score virtualized windowing & playhead tracking
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.evaluate(async () => {
    await window.S88Rooms.need('kernel.js', 'song-runner.js');
    const r = await window.S88Songs.run(await (await fetch('spl/scores/chopin-fantaisie-impromptu.spl')).text());
    window.S88Daw.ui.t = 0;
    window.S88Daw.ui.k = 0;
    window.S88C.exec('song.load', { song: r.song, fresh: true });
  });
  await p.waitForFunction(() => document.querySelector('.r-score .sc-bars')?.querySelectorAll('.slW').length === 2 && document.querySelector('.r-score .score-finger') && document.querySelector('.r-score .chord'));
  const seen = () => p.evaluate(() => {
    const e = document.querySelector('.r-score .paper');
    return {
      y: e.scrollTop,
      height: e.scrollHeight,
      drawn: e.querySelectorAll('.sc-bars').length,
      bar: +e.querySelector('.sc-now').dataset.bar,
      at: Math.floor(window.S88Surface.page.g.barNow()) + 1,
    };
  });
  const still = await seen();
  assert.ok(still.height > 5000 && still.drawn < 9, `a window of the song is drawn (${still.drawn})`);
  await p.evaluate(() => window.S88C.exec('transport.from', { bar: 60 }));
  await p.waitForTimeout(2500);
  const on = await seen();
  assert.ok(on.y > still.y + 1000 && on.drawn < 12, 'the line has gone on, and what is far off is let go');
  assert.ok(Math.abs(on.bar - on.at) <= 1, 'the bar that sounds is lit');
  assert.ok((await seen()).y >= on.y, 'follows the system');
  await p.evaluate(() => window.S88C.exec('transport.play', { on: false }));
  await p.evaluate(() => window.S88C.exec('transport.locate', { bar: 30 }));
  await p.waitForTimeout(1200);
  assert.ok(await p.evaluate(() => {
    const e = document.querySelector('.r-score .sc-now');
    const paper = e.closest('.paper').getBoundingClientRect();
    const box = e.getBoundingClientRect();
    return !e.hidden && +e.dataset.bar === 31 && box.top >= paper.top - 1 &&
      box.bottom <= paper.bottom + 1;
  }), 'stopped, the light is on its own bar');
  await p.locator('[data-k=fingers]').click();
  assert.equal(await p.locator('.r-score .score-finger').count(), 0, 'fingers can be put away');

  // 9. Empty sections notice
  await p.evaluate(() => {
    const s = structuredClone(window.S88.song);
    s.sections = [];
    window.S88C.exec('song.load', { song: s, fresh: true });
  });
  await p.locator('.r-score .rnone').waitFor({ timeout: 10000 });
  await p.locator('[data-k=tool-note]').click();
  const line = await systems.first().locator('.slW').first().boundingBox();
  await p.mouse.click(line.x + line.width / 2, line.y + line.height / 2);
  await p.locator('.r-score .score-note').first().waitFor();
  await p.keyboard.press('ControlOrMeta+z');
  await p.locator('.r-score .rnone').waitFor();
  assert.deepEqual(errs, []);
  console.log('room-score: ok');
} finally {
  await b.close();
}
