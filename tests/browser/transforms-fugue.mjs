// Browser test of the Transformation Toolkit fugue workflow at desktop (1360x860) and phone (390x844):
//   - Empty bar says "No notes chosen" and disables Apply (no phantom fugue)
//   - 2-bar C minor subject (G C Eb. D | C D Eb F G C) in a C major song
//   - Distinct drawn SVG icons on every tile in grid and tray
//   - 2D grid with followable SVG branch lines, no sideways scroll, whole fugue in sight at 1360x860
//   - Single compact top row (name, Live/Write out, Play, Apply), bypass/mute icon-only on chosen tile
//   - 4 SATB staves in order (Soprano, Alto, Tenor, Bass) during trial preview AND after Apply
//   - Exact subject pitch & Eb spelling preserved; Alto tonal answer in G minor (Bb flat)
//   - 1-step Undo reverts all created voices cleanly
import assert from 'node:assert/strict';
import { chromium, site } from './site.mjs';

/** @typedef {{ s: number; n: number; l?: number; v?: number; sp?: number }} ScoreNote */
/** @typedef {{ steps?: number; vals?: number[] }} ScoreLane */
/** @typedef {{ notes: ScoreNote[]; lanes?: ScoreLane[] }} ScorePattern */
/** @typedef {{ name: string; mode: number; patterns: ScorePattern[] }} ScoreTrack */
/** @typedef {{ tracks: ScoreTrack[]; transformLinks?: { targetTracks: number[] }[] }} ScoreSong */
/** @typedef {{
 *   S88: { song: ScoreSong };
 *   S88Doc: { dispatch(ops: unknown[], opts?: { label?: string }): boolean };
 *   S88Ops: { set(path: (string | number)[], value: unknown): unknown };
 *   S88Daw: { ui: { t: number } };
 *   S88Surface?: { whole?: unknown; visit(to: string, opts?: number): void };
 *   S88C: { exec(id: string, args?: object): unknown };
 * }} PageGlobals */

/** @type {readonly (readonly [number, number, number])[]} */
const SUBJECT_CM = [
  [0, 67, 4], [4, 60, 4], [8, 63, 6], [14, 62, 2],
  [16, 60, 2], [18, 62, 2], [20, 63, 2], [22, 65, 2], [24, 67, 4], [28, 60, 4],
];

const b = await chromium.launch({ args: ['--use-angle=metal'] });
/** @type {string[]} */
const errs = [];

/** @type {readonly (readonly [string, { viewport: { width: number; height: number }; isMobile?: boolean; hasTouch?: boolean; deviceScaleFactor?: number }])[]} */
const viewports = [
  ['desk', { viewport: { width: 1360, height: 860 } }],
  ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
];

try {
  for (const [label, opts] of viewports) {
    const ctx = await b.newContext(opts);
    const p = await ctx.newPage();
    p.on('pageerror', (/** @type {Error} */ e) => errs.push(label + ': ' + e.message));

    await p.goto(site + '#arrange', { waitUntil: 'load' });
    await p.waitForFunction(() => {
      /** @param {unknown} w @returns {w is PageGlobals} */
      const ready = w => typeof w === 'object' && w !== null && 'S88Surface' in w;
      return ready(window) && Boolean(window.S88Surface?.whole);
    }, null, { timeout: 60000 });
    await p.waitForTimeout(800);

    // 1. Empty bar -> open Notation -> Transform -> must say "No notes chosen" and disable Apply
    await p.evaluate(() => {
      /** @param {unknown} w @returns {w is PageGlobals} */
      const isPage = w => typeof w === 'object' && w !== null && 'S88' in w && 'S88Doc' in w && 'S88Ops' in w && 'S88Daw' in w;
      if (!isPage(window)) throw new Error('Stellate globals missing');
      const s = window.S88.song;
      const k = s.tracks.findIndex(x => x.mode === 0 && x.name === 'KEYS');
      const ti = k >= 0 ? k : s.tracks.findIndex(x => x.mode === 0);
      window.S88Doc.dispatch([
        window.S88Ops.set(['tracks', ti, 'patterns', 0, 'len'], 32),
        window.S88Ops.set(['tracks', ti, 'patterns', 0, 'notes'], []),
      ], { label: 'Clear subject' });
      window.S88Daw.ui.t = ti;
      window.S88Surface?.visit('room:score/in', 0);
    });
    await p.waitForSelector('.r-score', { timeout: 20000 });
    await p.locator('.r-score button:visible').filter({ hasText: /^Transform/ }).first().click({ timeout: 10000 });
    await p.waitForSelector('[data-k="transform-toolkit"]', { timeout: 15000 });

    const emptyState = await p.evaluate(() => {
      const applyEl = document.querySelector('[data-k="tx-apply"]');
      const playEl = document.querySelector('[data-k="tx-play"]');
      return {
        status: document.querySelector('.txg-status')?.textContent?.trim() || '',
        applyDisabled: applyEl instanceof HTMLButtonElement && applyEl.disabled,
        playDisabled: playEl instanceof HTMLButtonElement && playEl.disabled,
      };
    });
    assert.ok(/No notes/i.test(emptyState.status), label + ': empty bar must report no notes chosen, got: ' + emptyState.status);
    assert.equal(emptyState.applyDisabled, true, label + ': Apply disabled on empty bar');
    assert.equal(emptyState.playDisabled, true, label + ': Play disabled on empty bar');

    // Close empty dialog
    await p.locator('[data-k="tx-close"]:visible').click();
    await p.waitForTimeout(250);

    // 2. Write the 2-bar C minor subject into the C major song, then open Transform
    await p.evaluate((/** @type {readonly (readonly [number, number, number])[]} */ subj) => {
      /** @param {unknown} w @returns {w is PageGlobals} */
      const isPage = w => typeof w === 'object' && w !== null && 'S88' in w && 'S88Doc' in w && 'S88Ops' in w && 'S88Daw' in w;
      if (!isPage(window)) throw new Error('Stellate globals missing');
      const s = window.S88.song;
      const ti = window.S88Daw.ui.t;
      const pat = s.tracks[ti]?.patterns[0];
      if (!pat) throw new Error('Track pattern missing');
      const lanes = (pat.lanes || []).map(l => l.steps ? l : { ...l, vals: Array(32).fill(-1) });
      window.S88Doc.dispatch([
        window.S88Ops.set(['tracks', ti, 'follow'], 'OFF'),
        window.S88Ops.set(['key'], 0),
        window.S88Ops.set(['scale'], 'MAJOR'),
        window.S88Ops.set(['tracks', ti, 'patterns', 0, 'len'], 32),
        window.S88Ops.set(['tracks', ti, 'patterns', 0, 'lanes'], lanes),
        window.S88Ops.set(['tracks', ti, 'patterns', 0, 'notes'], subj.map(([s0, n, l]) => ({ s: s0, n, l, v: 96 }))),
      ], { label: 'Write C minor subject' });
    }, SUBJECT_CM);
    await p.waitForTimeout(400);

    await p.locator('.r-score button:visible').filter({ hasText: /^Transform/ }).first().click({ timeout: 10000 });
    await p.waitForSelector('[data-k="transform-toolkit"] .txg-cell.has-tile', { timeout: 15000 });
    await p.waitForTimeout(500);

    // 3. Verify icons, 2D layout, branches, no scrolling, and trial SATB staves
    const trial = await p.evaluate(() => {
      const card = document.querySelector('.sc-tx-card');
      const wrap = document.querySelector('.txg-grid-wrap');
      const head = document.querySelector('.txg-head');
      const tileSvgs = [...document.querySelectorAll('.txg-cell.has-tile .txg-ico svg')].map(s => s.innerHTML);
      const traySvgs = [...document.querySelectorAll('.txg-tile-btn .txg-ico svg')].map(s => s.innerHTML);
      const wires = document.querySelectorAll('.txg-wires line').length;
      const firstSys = document.querySelectorAll('.r-score .sc-bars')[0];
      const trialStaffNames = firstSys
        ? [...firstSys.querySelectorAll('.score-part-name')].map(e => (e.textContent || '').trim())
        : [];
      const rowTops = new Set([...document.querySelectorAll('.txg-cell.has-tile')].map(e => Math.round(e.getBoundingClientRect().top)));
      const colLefts = new Set([...document.querySelectorAll('.txg-cell.has-tile')].map(e => Math.round(e.getBoundingClientRect().left)));
      const bmLetters = [...document.querySelectorAll('.txg-cell button')].filter(b => /^[BM]$/.test((b.textContent || '').trim())).length;
      return {
        wide: Math.max(0, document.documentElement.scrollWidth - innerWidth),
        gridScrollX: wrap ? Math.max(0, wrap.scrollWidth - wrap.clientWidth) : -1,
        cardScroll: card ? Math.max(0, card.scrollHeight - card.clientHeight) : -1,
        headHeight: head ? Math.round(head.getBoundingClientRect().height) : 0,
        uniqueTileIcons: new Set(tileSvgs).size,
        uniqueTrayIcons: new Set(traySvgs).size,
        trayCount: traySvgs.length,
        wires,
        rows: rowTops.size,
        cols: colLefts.size,
        bmLetters,
        trialStaffNames,
        status: document.querySelector('.txg-status')?.textContent?.trim() || '',
      };
    });

    assert.equal(trial.wide, 0, label + ': no horizontal page overflow');
    assert.equal(trial.gridScrollX, 0, label + ': 2D grid fits without horizontal scroll');
    if (label === 'desk') {
      assert.ok(trial.cardScroll <= 0, 'desk: whole fugue toolkit fits without vertical scroll at 1360x860');
    }
    assert.ok(trial.headHeight > 0 && trial.headHeight <= 52, label + ': single-row header (' + trial.headHeight + 'px)');
    assert.ok(trial.uniqueTileIcons >= 4, label + ': distinct icons drawn on grid tiles (' + trial.uniqueTileIcons + ')');
    assert.equal(trial.uniqueTrayIcons, trial.trayCount, label + ': every tray tile has a distinct icon');
    assert.ok(trial.rows === 4 && trial.cols >= 5, label + ': true 2D grid (4 voice rows x >=5 cols, got ' + trial.rows + 'x' + trial.cols + ')');
    assert.ok(trial.wires >= 8, label + ': SVG branch and flow lines drawn (' + trial.wires + ')');
    assert.equal(trial.bmLetters, 0, label + ': no bare B/M letter buttons on tiles');
    if (label === 'desk') {
      assert.deepEqual(trial.trialStaffNames, ['Soprano', 'Alto', 'Tenor', 'Bass'], 'desk: trial preview shows 4 SATB staves in order');
    }
    assert.ok(/C minor/i.test(trial.status), label + ': status reports inferred key C minor (' + trial.status + ')');

    // 4. Click Apply and verify 4 named SATB staves, exact subject + Eb, G minor tonal answer, and 1-step Undo
    await p.locator('[data-k="tx-apply"]:visible').click();
    await p.waitForTimeout(700);

    const applied = await p.evaluate(() => {
      /** @param {unknown} w @returns {w is PageGlobals} */
      const isPage = w => typeof w === 'object' && w !== null && 'S88' in w;
      if (!isPage(window)) throw new Error('Stellate globals missing');
      const s = window.S88.song;
      const sys0 = document.querySelector('.r-score .sc-bars');
      const staffNames = sys0 ? [...sys0.querySelectorAll('.score-part-name')].map(e => (e.textContent || '').trim()) : [];
      const lk = s.transformLinks?.[0];
      const tracks = lk ? lk.targetTracks.map(i => s.tracks[i]).filter((t) => Boolean(t)) : [];
      const sopHead = tracks[0]?.patterns?.[0]?.notes?.filter(n => n.s < 32) || [];
      const altoHead = tracks[1]?.patterns?.[0]?.notes?.filter(n => n.s >= 32 && n.s < 64) || [];
      return {
        wide: Math.max(0, document.documentElement.scrollWidth - innerWidth),
        staffNames,
        trackNames: tracks.map(t => t?.name || ''),
        sopPitches: sopHead.map(n => n.n),
        ebSp: sopHead.find(n => n.n === 63)?.sp,
        altoPitches: altoHead.slice(0, 4).map(n => n.n),
        bbSp: altoHead.find(n => n.n === 58)?.sp,
        trackCount: s.tracks.length,
      };
    });

    assert.equal(applied.wide, 0, label + ': no horizontal overflow after Apply');
    assert.deepEqual(applied.staffNames, ['Soprano', 'Alto', 'Tenor', 'Bass'], label + ': 4 SATB staves engraved in order after Apply');
    assert.deepEqual(applied.trackNames, ['Soprano', 'Alto', 'Tenor', 'Bass'], label + ': 4 SATB tracks created');
    assert.deepEqual(applied.sopPitches, SUBJECT_CM.map(x => x[1]), label + ': subject pitch stays exact (no octave shift)');
    assert.equal(applied.ebSp, -1, label + ': Eb stays flat (never D#)');
    assert.deepEqual(applied.altoPitches, [60, 55, 58, 57], label + ': Alto tonal answer C4-G3-Bb3-A3');
    assert.equal(applied.bbSp, -1, label + ': Bb spelled flat in G minor');

    // 1-step Undo removes the 3 created voice tracks
    await p.evaluate(() => {
      /** @param {unknown} w @returns {w is PageGlobals} */
      const isPage = w => typeof w === 'object' && w !== null && 'S88C' in w;
      if (isPage(window)) window.S88C.exec('edit.undo');
    });
    await p.waitForTimeout(300);
    const afterUndo = await p.evaluate(() => {
      /** @param {unknown} w @returns {w is PageGlobals} */
      const isPage = w => typeof w === 'object' && w !== null && 'S88' in w;
      if (!isPage(window)) throw new Error('Stellate globals missing');
      return window.S88.song.tracks.length;
    });
    assert.equal(afterUndo, applied.trackCount - 3, label + ': 1-step Undo removes all 3 created voice staves');

    await ctx.close();
    console.log('ok   transforms-fugue ' + label);
  }
  assert.deepEqual(errs, [], 'zero page errors');
} finally {
  await b.close();
}
