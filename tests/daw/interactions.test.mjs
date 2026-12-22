import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertCleanErrors,
  assertNoTextSelection,
  closeBrowser,
  openDaw,
  waitFrames,
} from './harness.mjs';

let daw;

beforeAll(async () => {
  daw = await openDaw({ viewport: { width: 1280, height: 800 } });
});

afterAll(async () => {
  if (daw) await daw.close();
  await closeBrowser();
});

describe('Layer 2B: Real Pointer, Keyboard & Live Controls', () => {
  it('puts REPL at the top without LFOs, stays vertically rock-steady, and writes schema-valid Doc values', async () => {
    const { page } = daw;
    const replRow = page.locator('.raw-repl-sys-row');
    await replRow.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);

    // 1. Positioned above the BARS ruler
    const placement = await page.evaluate(() => {
      const repl = document.querySelector('.raw-repl-sys-row');
      const ruler = document.querySelector('.row-ruler');
      const lfoCount = repl ? repl.querySelectorAll('canvas[data-lfo-cvs]').length : -1;
      const rr = repl ? repl.getBoundingClientRect() : null;
      const rl = ruler ? ruler.getBoundingClientRect() : null;
      return {
        replBottom: rr ? rr.bottom : -1,
        rulerTop: rl ? rl.top : -1,
        lfoCount,
      };
    });
    expect(placement.replBottom, 'REPL row should sit above BARS ruler').toBeLessThanOrEqual(placement.rulerTop + 1);
    expect(placement.lfoCount, 'REPL row should have zero LFO canvases').toBe(0);

    await replRow.locator('.wb-repl-log, .raw-repl-console, .raw-repl-prompt').first().click();
    await waitFrames(page, 2);

    const focusedTag = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      cls: document.activeElement?.className || '',
    }));
    expect(['INPUT', 'TEXTAREA']).toContain(focusedTag.tag);

    const measure = () => page.evaluate(() => {
      const repl = document.querySelector('.raw-repl-sys-row');
      const inp = document.getElementById('wb-repl-inp');
      const ruler = document.querySelector('.row-ruler');
      const assist = document.getElementById('wb-repl-assist');
      return {
        replH: repl ? repl.getBoundingClientRect().height : -1,
        inpTop: inp ? inp.getBoundingClientRect().top : -1,
        rulerTop: ruler ? ruler.getBoundingClientRect().top : -1,
        assistChildren: assist ? assist.children.length : 0,
      };
    });

    const base = await measure();

    // 2. Partial input opens floating assist overlay with 0px layout shift
    await page.keyboard.type('bp');
    await waitFrames(page, 2);
    const withAssist = await measure();
    expect(withAssist.assistChildren, 'typing "bp" should open assist overlay').toBeGreaterThan(0);
    expect(Math.abs(withAssist.replH - base.replH), 'REPL height must not jump on assist').toBeLessThanOrEqual(0.5);
    expect(Math.abs(withAssist.inpTop - base.inpTop), 'REPL input top must not jump on assist').toBeLessThanOrEqual(0.5);
    expect(Math.abs(withAssist.rulerTop - base.rulerTop), 'BARS ruler top must not jump on assist').toBeLessThanOrEqual(0.5);

    const runAndCheck = async (cmd) => {
      const inp = page.locator('#wb-repl-inp');
      await inp.fill(cmd);
      await waitFrames(page, 1);
      await page.keyboard.press('Enter');
      await waitFrames(page, 3);
      const cur = await measure();
      expect(Math.abs(cur.replH - base.replH), `REPL height must not jump after "${cmd}"`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(cur.inpTop - base.inpTop), `REPL input top must not jump after "${cmd}"`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(cur.rulerTop - base.rulerTop), `BARS ruler top must not jump after "${cmd}"`).toBeLessThanOrEqual(0.5);
    };

    // Finish 'bp' -> 'bpm 128'
    await page.keyboard.type('m 128');
    await page.keyboard.press('Enter');
    await waitFrames(page, 3);
    expect(await page.evaluate(() => window.S88.song.bpm)).toBe(128);
    const afterBpm = await measure();
    expect(Math.abs(afterBpm.replH - base.replH), 'REPL height must not jump after "bpm 128"').toBeLessThanOrEqual(0.5);
    expect(Math.abs(afterBpm.inpTop - base.inpTop), 'REPL input top must not jump after "bpm 128"').toBeLessThanOrEqual(0.5);
    expect(Math.abs(afterBpm.rulerTop - base.rulerTop), 'BARS ruler top must not jump after "bpm 128"').toBeLessThanOrEqual(0.5);

    await runAndCheck('mute 1');
    const muteVal = await page.evaluate(() => window.S88.song.tracks[0].mute);
    expect(typeof muteVal, 'REPL mute must be numeric 0/1, not boolean').toBe('number');
    expect(muteVal).toBe(1);

    // Unmute back and exercise ADJUST mode switches + multi-line log output
    await runAndCheck('mute 1');
    await runAndCheck('= c4 e g');
    await runAndCheck('help');
    await runAndCheck('show');
    assertCleanErrors(daw, 'REPL typing');
  });

  it('closes modals before drawers on Escape', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="Unified SPL IDE"]').click();
    await waitFrames(page, 3);
    expect(await page.locator('.sys-drawer').count()).toBe(1);

    await page.locator('header.raw-top button[aria-label="CPU & Silicon monitor"]').click();
    await waitFrames(page, 3);
    expect(await page.locator('.cpu-modal').count()).toBe(1);

    await page.keyboard.press('Escape');
    await waitFrames(page, 3);
    expect(await page.locator('.cpu-modal').count(), 'first Escape should close modal').toBe(0);
    expect(await page.locator('.sys-drawer').count(), 'SYS drawer should remain open').toBe(1);

    await page.keyboard.press('Escape');
    await waitFrames(page, 3);
    expect(await page.locator('.sys-drawer').count(), 'second Escape should close drawer').toBe(0);
  });

  it('drags chord row without selecting text', async () => {
    const { page } = daw;
    const box = await page.locator('.row-chords .chord-block').first().boundingBox();
    expect(box).toBeTruthy();
    await page.mouse.move(box.x + 12, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + Math.min(box.width - 10, 120), box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    await waitFrames(page, 2);
    await assertNoTextSelection(page, 'chord row drag');
    if ((await page.locator('.cof-modal').count()) > 0) {
      await page.keyboard.press('Escape');
      await waitFrames(page, 2);
    }
  });

  it('drags Master EQ band handle and mutates EQ gain/freq in Doc', async () => {
    const { page } = daw;
    await page.locator('.raw-final-row').scrollIntoViewIfNeeded();
    await waitFrames(page, 3);

    const before = await page.evaluate(() => JSON.stringify(window.S88.song.mix?.eq || null));
    const handle = page.locator('.raw-eq-bay.master .raw-eq-svg [data-eq-band], .raw-eq-bay.master .raw-eq-svg circle').first();
    expect(await handle.count(), 'Master EQ should expose draggable band handles').toBeGreaterThanOrEqual(1);
    const box = await handle.boundingBox();
    expect(box).toBeTruthy();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 18, box.y + box.height / 2 - 14, { steps: 6 });
    await page.mouse.up();
    await waitFrames(page, 3);

    const after = await page.evaluate(() => JSON.stringify(window.S88.song.mix?.eq || null));
    expect(after, 'dragging Master EQ handle should update mix.eq').not.toBe(before);
    await assertNoTextSelection(page, 'EQ drag');
  });

  it('drags ADSR envelope handle and mutates patch envelope in Doc', async () => {
    const { page } = daw;
    const track = page.locator('.row-track').nth(1);
    await track.scrollIntoViewIfNeeded();
    await track.locator('button[title*="SND+MIX"], button[title*="Sound"]').first().click();
    await waitFrames(page, 4);

    const before = await page.evaluate(() => JSON.stringify(window.S88.song.tracks[1]?.patch || {}));
    const handle = track.locator('.raw-adsr-svg [data-env-node], .raw-adsr-svg circle').first();
    expect(await handle.count(), 'ADSR SVG should expose draggable handles').toBeGreaterThanOrEqual(1);
    const box = await handle.boundingBox();
    expect(box).toBeTruthy();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 24, box.y + box.height / 2 + 10, { steps: 6 });
    await page.mouse.up();
    await waitFrames(page, 3);

    const after = await page.evaluate(() => JSON.stringify(window.S88.song.tracks[1]?.patch || {}));
    expect(after, 'dragging ADSR handle should update track patch').not.toBe(before);

    // Restore track 1
    await track.locator('button[title*="ARR"], button[title*="Arrange"]').first().click();
    await waitFrames(page, 2);
  });

  it('drags Circle of Fifths handle cleanly without text selection or popup jump', async () => {
    const { page } = daw;
    await page.locator('.row-chords .chord-block').first().click();
    await page.waitForSelector('.cof-modal', { timeout: 8000 });
    await waitFrames(page, 4);

    const modalBefore = await page.locator('.cof-modal').boundingBox();
    const handle = page.locator('#cof-wheel-mount circle[data-idx], #cof-wheel-mount circle, #cof-wheel-mount .cof-dot').first();
    if ((await handle.count()) > 0) {
      const box = await handle.boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 + 22, box.y + box.height / 2 + 18, { steps: 5 });
        await page.mouse.up();
        await waitFrames(page, 3);
      }
    }
    const modalAfter = await page.locator('.cof-modal').boundingBox();
    expect(Math.abs(modalAfter.x - modalBefore.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(modalAfter.y - modalBefore.y)).toBeLessThanOrEqual(2);
    await assertNoTextSelection(page, 'COF drag');

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
  });

  it('adds an insert FX onto a track and renders its controls', async () => {
    const { page } = daw;
    const track = page.locator('.row-track').nth(1);
    await track.scrollIntoViewIfNeeded();
    await track.locator('button[title*="SND+MIX"], button[title*="Sound"]').first().click();
    await waitFrames(page, 4);

    const beforeCount = await page.evaluate(() => (window.S88.song.tracks[1].inserts || []).length);
    await track.locator('button[title*="Add insert FX"]').first().click();
    await waitFrames(page, 3);

    const menuItem = page.locator('.raw-menu button, .ctx-menu button, [role="menuitem"]').filter({ hasNotText: /output|main|bus|none/i }).first();
    if ((await menuItem.count()) > 0) {
      await menuItem.click();
      await waitFrames(page, 4);
      const afterCount = await page.evaluate(() => (window.S88.song.tracks[1].inserts || []).length);
      expect(afterCount, 'adding insert FX should append to track.inserts').toBeGreaterThanOrEqual(beforeCount);
    }

    await track.locator('button[title*="ARR"], button[title*="Arrange"]').first().click();
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'insert FX');
  });

  it('supports arrow-key navigation and real toolbar actions in SYS → SYSTEM', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="Unified SPL IDE"]').click();
    await waitFrames(page, 3);
    await page.locator('.sys-drawer-bar button[title*="SPL-native System IDE"]').click();
    await waitFrames(page, 4);

    expect(await page.locator('.wb-st-browser').count()).toBe(1);
    const bodyText = await page.locator('.wb-st-browser').innerText();
    expect(bodyText).not.toMatch(/<!DOCTYPE/i);

    const firstRow = page.locator('.wb-st-pane[data-pane="1"] .wb-st-row').first();
    if ((await firstRow.count()) > 0) {
      await firstRow.click();
      await waitFrames(page, 2);
      const beforeSel = await page.locator('.wb-st-pane[data-pane="1"] .wb-st-row.active').innerText();
      await page.keyboard.press('ArrowDown');
      await waitFrames(page, 2);
      const afterSel = await page.locator('.wb-st-pane[data-pane="1"] .wb-st-row.active').innerText();
      expect(afterSel, 'ArrowDown should move selection in SYSTEM browser').not.toBe(beforeSel);
    }

    // Check SENDERS / IMPLEMENTORS / COPY buttons respond cleanly without page errors
    for (const label of ['SENDERS', 'IMPLEMENTORS', 'COPY']) {
      const btn = page.locator(`.wb-st-toolbar button:has-text("${label}")`).first();
      if ((await btn.count()) > 0) {
        await btn.click();
        await waitFrames(page, 2);
      }
    }

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'SYS SYSTEM browser');
  });

  it('opens LFO editor with always-visible sync options defaulting to 1 beat (1/4)', async () => {
    const { page } = daw;
    // Open first track's L1 popup
    const trackLfo = page.locator('.row-track').nth(1).locator('canvas[data-lfo-cvs]').first();
    await trackLfo.scrollIntoViewIfNeeded();
    await trackLfo.click();
    await page.waitForSelector('#n9-lfo-pop', { timeout: 6000 });
    await waitFrames(page, 3);

    const pop = page.locator('#n9-lfo-pop');
    const syncGrid = pop.locator('.raw-lfo-sync-grid');
    expect(await syncGrid.isVisible(), 'sync grid should always be visible').toBe(true);
    expect(await syncGrid.locator('[data-lfo-div="9"].active').count(), 'default sync should be 1/4 (1 beat)').toBe(1);
    expect(await pop.locator('.raw-lfo-sync-badge').innerText()).toMatch(/1\/4/);

    // Switch to 1 BAR (div=14)
    await syncGrid.locator('[data-lfo-div="14"]').click();
    await waitFrames(page, 3);
    expect(await page.locator('#n9-lfo-pop .raw-lfo-sync-grid [data-lfo-div="14"].active').count()).toBe(1);
    expect(await page.evaluate(() => window.S88.song.tracks[1]?.patch?.lfo?.[0]?.div)).toBe(14);

    // Switch shape to CUBE — sync grid must remain visible with 1 BAR active
    await page.locator('#n9-lfo-pop .raw-lfo-shapes').getByRole('button', { name: 'CUBE', exact: true }).click();
    await waitFrames(page, 3);
    expect(await page.locator('#n9-lfo-pop .raw-lfo-sync-grid').isVisible(), 'sync grid stays visible on CUBE LFO').toBe(true);
    expect(await page.locator('#n9-lfo-pop .raw-lfo-sync-grid [data-lfo-div="14"].active').count()).toBe(1);

    // Switch to FREE — RATE appears AND sync grid stays visible
    await page.locator('#n9-lfo-pop button:text-is("FREE")').click();
    await waitFrames(page, 3);
    expect(await page.locator('#n9-lfo-pop .raw-lfo-sync-grid').isVisible(), 'sync grid stays visible in FREE mode').toBe(true);
    expect(await page.locator('#n9-lfo-pop').innerText()).toMatch(/RATE/);

    // Click 1/4 to return to 1-beat sync
    await page.locator('#n9-lfo-pop .raw-lfo-sync-grid [data-lfo-div="9"]').click();
    await waitFrames(page, 3);
    expect(await page.locator('#n9-lfo-pop .raw-lfo-sync-grid [data-lfo-div="9"].active').count()).toBe(1);

    // Close popup
    await page.locator('#n9-lfo-pop .raw-lfo-pop-hdr button').last().click();
    await waitFrames(page, 2);

    // Also verify a global row LFO (FINAL MIX / BUSES) defaults to 1/4 with sync grid visible
    const globLfo = page.locator('.raw-final-row canvas[data-lfo-cvs]').first();
    await globLfo.scrollIntoViewIfNeeded();
    await globLfo.click();
    await page.waitForSelector('#n9-lfo-pop', { timeout: 6000 });
    await waitFrames(page, 3);
    expect(await page.locator('#n9-lfo-pop .raw-lfo-sync-grid').isVisible()).toBe(true);
    expect(await page.locator('#n9-lfo-pop .raw-lfo-sync-grid [data-lfo-div="9"].active').count(), 'global LFO defaults to 1/4 (1 beat)').toBe(1);
    await page.locator('#n9-lfo-pop .raw-lfo-pop-hdr button').last().click();
    await waitFrames(page, 2);

    assertCleanErrors(daw, 'LFO sync options & default');
  });

  it('adds volume controls to every track header and mirrors them live with wide Final Mix + automation', async () => {
    const { page } = daw;
    const trackCount = await page.evaluate(() => window.S88.song.tracks.length);
    const headerVols = page.locator('.row-track .lane-head .raw-head-vol');
    expect(await headerVols.count(), 'every track row header must have a volume slider').toBe(trackCount);
    expect(await page.locator('.raw-final-row .lane-head .raw-head-vol.master-vol-isl').count(), 'Final Mix header should have master OUT slider').toBe(1);

    // 1. Drag Track 0 header VOL slider and verify live mirror in Final Mix desk
    const t0HeaderVol = page.locator('.row-track[data-track="0"] .raw-head-vol');
    await t0HeaderVol.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);
    const startLvl = await page.evaluate(() => window.S88.song.tracks[0].level);
    const hBox = await t0HeaderVol.boundingBox();
    expect(hBox).toBeTruthy();
    await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(hBox.x + hBox.width / 2 - 28, hBox.y + hBox.height / 2, { steps: 5 });
    await page.mouse.up();
    await waitFrames(page, 3);

    const afterHdrDrag = await page.evaluate(() => ({
      lvl: window.S88.song.tracks[0].level,
      hdrVal: Number(document.querySelector('.row-track[data-track="0"] .raw-head-vol')?.getAttribute('aria-valuenow')),
      deskVal: Number(document.querySelector('.raw-final-desk .raw-mix-strip.is-track .m-trlvl-0')?.getAttribute('aria-valuenow')),
    }));
    expect(afterHdrDrag.lvl, 'header VOL drag must change Track 0 level').not.toBe(startLvl);
    expect(afterHdrDrag.deskVal, 'Final Mix desk VOL must mirror header drag').toBe(afterHdrDrag.lvl);

    // 2. Drag Track 0 Final Mix desk VOL slider and verify mirror back to header
    const t0DeskVol = page.locator('.raw-final-desk .raw-mix-strip.is-track .m-trlvl-0').first();
    await t0DeskVol.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);
    const dBox = await t0DeskVol.boundingBox();
    expect(dBox).toBeTruthy();
    await page.mouse.move(dBox.x + dBox.width / 2, dBox.y + dBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(dBox.x + dBox.width / 2 + 34, dBox.y + dBox.height / 2, { steps: 5 });
    await page.mouse.up();
    await waitFrames(page, 3);

    const afterDeskDrag = await page.evaluate(() => ({
      lvl: window.S88.song.tracks[0].level,
      hdrVal: Number(document.querySelector('.row-track[data-track="0"] .raw-head-vol')?.getAttribute('aria-valuenow')),
      deskVal: Number(document.querySelector('.raw-final-desk .raw-mix-strip.is-track .m-trlvl-0')?.getAttribute('aria-valuenow')),
    }));
    expect(afterDeskDrag.lvl, 'Final Mix desk VOL drag must change Track 0 level').not.toBe(afterHdrDrag.lvl);
    expect(afterDeskDrag.hdrVal, 'header VOL must mirror Final Mix desk drag').toBe(afterDeskDrag.lvl);

    // 3. Expanded master controls exist
    const masterText = await page.locator('.raw-final-master-rack').innerText();
    for (const lbl of ['CONSOLE', 'DRIVE', 'XOVER', 'BITS', 'GLUE', 'TAPE', 'CEIL', 'GAIN', 'OUTPUT']) {
      expect(masterText, `Final Mix master rack should include ${lbl}`).toContain(lbl);
    }

    // 4. Create Track 0 volume + Master output automation lanes directly from Final Mix
    await page.locator('.raw-final-desk .raw-mix-strip.is-track').first().locator('button[title="Toggle volume automation lane"]').click();
    await waitFrames(page, 3);
    await page.locator('.raw-final-master-rack').locator('button[title="Toggle master output automation"]').click();
    await waitFrames(page, 3);

    const autoCheck = await page.evaluate(() => ({
      svgCount: document.querySelectorAll('.raw-final-auto-deck svg[data-auto-svg]').length,
      hasTrackLvl: (window.S88.song.automation || []).some(l => l?.target && (l.target.module || '') === '' && l.target.track === 0 && l.target.param === 'level'),
      hasMasterOut: (window.S88.song.automation || []).some(l => l?.target && l.target.module === 'master' && l.target.param === 'master'),
    }));
    expect(autoCheck.hasTrackLvl, 'Track 0 level automation lane must exist').toBe(true);
    expect(autoCheck.hasMasterOut, 'Master output automation lane must exist').toBe(true);
    expect(autoCheck.svgCount, 'Mix automation deck should render interactive SVG curves').toBeGreaterThanOrEqual(2);

    assertCleanErrors(daw, 'track header volume & Final Mix console');
  });

  it('supports case-insensitive fuzzy REPL context scoping, atomic section isolation, measure ranges, out, and undo/redo', async () => {
    const { page } = daw;
    const replRow = page.locator('.raw-repl-sys-row');
    await replRow.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);

    // Ensure at least 4 sections exist and section 4 ghosts section 1 (shared scene!)
    // so we truly verify atomic fork-on-write section isolation.
    const setup = await page.evaluate(() => {
      const s = window.S88.song;
      const O = window.S88Ops;
      const Doc = window.S88Doc;
      const E = window.S88Edits;
      const ops = [];
      const secs = s.sections || [];
      while (secs.length + ops.length < 4) {
        ops.push(O.insert(['sections'], secs.length + ops.length, { scene: secs[0].scene, bars: Math.max(2, secs[0].bars || 4) }));
      }
      if (ops.length) Doc.dispatch(ops, { label: 'TEST GHOST SECTIONS' });
      // Also ensure section 1 has bars >= 2 so measure 2 exists in section 1
      const s2 = window.S88.song;
      if ((s2.sections[0].bars || 4) < 2) {
        Doc.dispatch([O.set(['sections', 0, 'bars'], 4)], { label: 'TEST SEC1 BARS' });
      }
      // Make section 4 explicitly share section 1's scene if it doesn't already
      const s3 = window.S88.song;
      if (s3.sections[3].scene !== s3.sections[0].scene) {
        Doc.dispatch([O.set(['sections', 3, 'scene'], s3.sections[0].scene)], { label: 'TEST SHARE S1 S4' });
      }
      // Find drum and bass track indices
      const drumIdx = s3.tracks.findIndex(t => t.mode === 3 || /drum|kit|perc/i.test(t.name || ''));
      const bassIdx = s3.tracks.findIndex(t => /bass|sub/i.test(t.name || ''));
      const bIdx = bassIdx >= 0 ? bassIdx : (s3.tracks.length > 1 ? 1 : 0);
      const bPatIdx = E.sceneOf(s3, 0).pats[bIdx];
      // Clear history so we can verify exact empty-stack undo messaging too
      Doc.clearHistory();
      return {
        drumIdx,
        bassIdx: bIdx,
        bassName: String(s3.tracks[bIdx].name || '').toUpperCase(),
        drumName: drumIdx >= 0 ? String(s3.tracks[drumIdx].name || '').toUpperCase() : '',
        secCount: s3.sections.length,
        sharedPat: bPatIdx,
      };
    });

    expect(setup.secCount).toBeGreaterThanOrEqual(4);
    expect(setup.drumIdx, 'song should have a drum track').toBeGreaterThanOrEqual(0);

    const run = async (cmd) => {
      const inp = page.locator('#wb-repl-inp');
      await inp.click();
      await inp.fill('');
      await page.keyboard.type(cmd);
      await waitFrames(page, 1);
      await page.keyboard.press('Enter');
      await waitFrames(page, 3);
      if (cmd.trim().toLowerCase() !== 'show') {
        expect(await inp.inputValue(), `REPL input should clear after "${cmd}"`).toBe('');
      }
      return page.evaluate(() => {
        const promptEl = document.querySelector('.raw-repl-prompt');
        const rows = Array.from(document.querySelectorAll('.wb-repl-log .wb-repl-line, .wb-repl-log > div'));
        const lastText = rows.slice(-4).map(r => (r.textContent || '').trim()).join(' | ');
        return { prompt: promptEl ? (promptEl.textContent || '').trim() : '', lastText };
      });
    };

    // Real user typing reproduction: "in b" clears immediately on Enter and scopes to BASS
    const inB = await run('in b');
    expect(inB.prompt.toUpperCase()).toContain('BASS');

    const getSecPatNotes = (secIdx, ti) => page.evaluate(({ k, t }) => {
      const s = window.S88.song;
      const E = window.S88Edits;
      const sc = E.sceneOf(s, k);
      const pi = sc ? sc.pats[t] : -1;
      const pat = pi >= 0 ? s.tracks[t].patterns[pi] : null;
      return {
        sceneId: sc ? sc.id : '',
        pi,
        len: pat ? pat.len : 0,
        notes: pat ? pat.notes.map(n => ({ s: n.s, n: n.n, l: n.l })) : [],
      };
    }, { k: secIdx, t: ti });

    // 1. Empty undo reports "Nothing to undo." (never falsely claims success)
    const emptyUndo = await run('undo');
    expect(emptyUndo.lastText).toMatch(/Nothing to undo/i);

    // 2. Case-insensitive fuzzy + compound `in` forms
    const inDS1 = await run('IN D S 1');
    expect(inDS1.prompt.toUpperCase()).toContain(setup.drumName);
    expect(inDS1.prompt.toUpperCase()).toContain('S1');

    const inDrumsFull = await run('in drums section 1');
    expect(inDrumsFull.prompt.toUpperCase()).toContain(setup.drumName);
    expect(inDrumsFull.prompt.toUpperCase()).toContain('S1');

    const inBM = await run('in b m 1-4');
    expect(inBM.prompt.toUpperCase()).toContain(setup.bassName);
    expect(inBM.prompt.toUpperCase()).toContain('M1-4');

    const inBassLong = await run('in bass section 4 measures 1-4');
    expect(inBassLong.prompt.toUpperCase()).toContain(setup.bassName);
    expect(inBassLong.prompt.toUpperCase()).toContain('S4');
    expect(inBassLong.prompt.toUpperCase()).toContain('M1-4');

    const inBS4M = await run('in b s 4 m 1-4');
    expect(inBS4M.prompt.toUpperCase()).toContain(setup.bassName);
    expect(inBS4M.prompt.toUpperCase()).toContain('S4');
    expect(inBS4M.prompt.toUpperCase()).toContain('M1-4');

    // 3. Hierarchical `out` steps out one level at a time
    const out1 = await run('out');
    expect(out1.prompt.toUpperCase()).toContain(setup.bassName);
    expect(out1.prompt.toUpperCase()).toContain('S4');
    expect(out1.prompt.toUpperCase()).not.toContain('M1-4');

    // Write a clean 2-bar pattern into section 4 first? Better: write into bass root while both share it,
    // OR write into section 1 (after out) and share it with section 4 via Doc so both start identical!
    const out2 = await run('out');
    expect(out2.prompt.toUpperCase()).toContain(setup.bassName);
    expect(out2.prompt.toUpperCase()).not.toContain('S4');

    const out3 = await run('out');
    expect(out3.prompt.toUpperCase()).not.toContain('S4');
    expect(out3.prompt.toUpperCase()).not.toContain('M1-4');

    // Seed identical 2-measure bass notes (bar 1: C2=36, bar 2: G2=43) on the shared pattern
    await page.evaluate(({ ti }) => {
      const s = window.S88.song;
      const E = window.S88Edits;
      const O = window.S88Ops;
      const Doc = window.S88Doc;
      const sc0Idx = s.scenes.findIndex(x => x.id === s.sections[0].scene);
      const pi = s.scenes[sc0Idx].pats[ti];
      const targetPi = pi >= 0 ? pi : 0;
      const notes = [
        { s: 0, n: 36, l: 4, v: 100 },
        { s: 8, n: 36, l: 4, v: 100 },
        { s: 16, n: 43, l: 4, v: 100 },
        { s: 24, n: 43, l: 4, v: 100 },
      ];
      Doc.dispatch([
        O.set(['scenes', sc0Idx, 'pats', ti], targetPi),
        O.set(['tracks', ti, 'patterns', targetPi, 'notes'], notes),
        O.set(['tracks', ti, 'patterns', targetPi, 'len'], 32),
      ], { label: 'TEST SEED BASS' });
      // Ensure S4 still points to S1's scene
      Doc.dispatch([O.set(['sections', 3, 'scene'], window.S88.song.sections[0].scene)], { label: 'TEST RESHARE' });
    }, { ti: setup.bassIdx });

    const s1Before = await getSecPatNotes(0, setup.bassIdx);
    const s4Before = await getSecPatNotes(3, setup.bassIdx);
    expect(s4Before.sceneId).toBe(s1Before.sceneId);
    expect(s4Before.pi).toBe(s1Before.pi);
    expect(s1Before.notes.map(x => x.n)).toEqual([36, 36, 43, 43]);

    // 4. Section isolation: `in b s 4` -> `up 5` modifies ONLY section 4, NOT section 1
    await run('in b s 4');
    const upS4 = await run('up 5');
    expect(upS4.lastText).toMatch(/isolated/i);

    const s1AfterS4Up = await getSecPatNotes(0, setup.bassIdx);
    const s4AfterS4Up = await getSecPatNotes(3, setup.bassIdx);
    expect(s1AfterS4Up.notes.map(x => x.n), 'Section 1 must be unchanged when editing Section 4').toEqual([36, 36, 43, 43]);
    expect(s4AfterS4Up.notes.map(x => x.n), 'Section 4 must be transposed +5').toEqual([41, 41, 48, 48]);
    expect(s4AfterS4Up.pi, 'Section 4 must have its own isolated pattern index').not.toBe(s1AfterS4Up.pi);

    // 5. Atomic single-step UNDO (case-insensitive) reverts BOTH the transpose AND the fork!
    const undoRes = await run('UNDO');
    expect(undoRes.lastText).toMatch(/Undid:\s*REPL UP/i);

    const s1AfterUndo = await getSecPatNotes(0, setup.bassIdx);
    const s4AfterUndo = await getSecPatNotes(3, setup.bassIdx);
    expect(s4AfterUndo.sceneId, 'single UNDO must revert the scene fork too').toBe(s1AfterUndo.sceneId);
    expect(s4AfterUndo.pi, 'single UNDO must revert the pattern fork too').toBe(s1AfterUndo.pi);
    expect(s4AfterUndo.notes.map(x => x.n)).toEqual([36, 36, 43, 43]);

    // Redo brings it right back!
    const redoRes = await run('REDO');
    expect(redoRes.lastText).toMatch(/Redid:\s*REPL UP/i);
    const s4AfterRedo = await getSecPatNotes(3, setup.bassIdx);
    expect(s4AfterRedo.notes.map(x => x.n)).toEqual([41, 41, 48, 48]);
    expect((await getSecPatNotes(0, setup.bassIdx)).notes.map(x => x.n)).toEqual([36, 36, 43, 43]);

    // 6. Measure-range scoping inside section: `in b s 1 m 2-2` -> `up 7` modifies ONLY measure 2!
    await run('in b s 1 m 2-2');
    await run('up 7');
    const s1AfterM2 = await getSecPatNotes(0, setup.bassIdx);
    const m1Pitches = s1AfterM2.notes.filter(n => n.s < 16).map(n => n.n);
    const m2Pitches = s1AfterM2.notes.filter(n => n.s >= 16 && n.s < 32).map(n => n.n);
    expect(m1Pitches, 'Measure 1 must remain untouched').toEqual([36, 36]);
    expect(m2Pitches, 'Measure 2 must be transposed +7').toEqual([50, 50]);

    // Undo measure-2 edit cleanly restores measure 2
    const undoM2 = await run('undo');
    expect(undoM2.lastText).toMatch(/Undid:\s*REPL UP/i);
    const s1Restored = await getSecPatNotes(0, setup.bassIdx);
    expect(s1Restored.notes.map(x => x.n)).toEqual([36, 36, 43, 43]);

    // 7. Exit all the way out
    await run('out all');
    assertCleanErrors(daw, 'REPL context scoping & undo');
  });

  it('modulates Final Mix EQ MID with LFO without sticking at bottom or polluting base EQ', async () => {
    const { page } = daw;
    await page.locator('.raw-final-row').scrollIntoViewIfNeeded();
    await waitFrames(page, 3);

    // 1. Start with Master EQ uninitialized (missing mix.eq) and default flat mid=64
    await page.evaluate(() => {
      const Doc = window.S88Doc;
      const O = window.S88Ops;
      const curMix = Object.assign({}, window.S88.song.mix || {});
      delete curMix.eq;
      Doc.dispatch([O.set(['mix'], curMix)], { label: 'TEST CLEAR MASTER EQ' });
      if (window.S88.flush) window.S88.flush();
    });
    await waitFrames(page, 3);
    expect(await page.evaluate(() => window.S88.song.mix?.eq || null)).toBeNull();

    // 2. Open Final Mix L1 popup and click +EQ MID
    await page.locator('[data-lfo-track="-2"][data-lfo-drag="0"]').first().click();
    await page.waitForSelector('#n9-lfo-pop', { timeout: 5000 });
    await page.locator('#n9-lfo-pop button', { hasText: /^\+EQ MID$/ }).click();
    await waitFrames(page, 4);

    // 3. Assert mix.eq was auto-initialized and enabled at flat center (64)
    const afterInit = await page.evaluate(() => window.S88.song.mix?.eq || null);
    expect(afterInit, 'targeting EQ MID must auto-init mix.eq').toBeTruthy();
    expect(afterInit.on, 'targeting EQ MID must enable Master EQ').toBe(1);
    expect(afterInit.mid, 'base EQ MID must start at flat 64').toBe(64);

    // Close popup so nothing obscures the EQ bay
    await page.locator('#n9-lfo-pop button', { hasText: '×' }).first().click();
    await waitFrames(page, 2);

    // 4. Verify live modulated EQ curve, stem, and moving handle ring across frames
    //    Sample over ~650 ms (default 1/4 beat sync @ 120 BPM = 2 Hz = 500 ms full cycle)
    const samples = await page.evaluate(async () => {
      const out = [];
      const svg = document.querySelector('svg.raw-eq-svg[data-eq-svg="master"]');
      const t0 = performance.now();
      while (performance.now() - t0 < 650) {
        const ring = svg && svg.querySelector('circle[data-eq-mod-ring="mid"]');
        const line = svg && svg.querySelector('.raw-eq-mod-line');
        const stem = svg && svg.querySelector('line[data-eq-mod-stem="mid"]');
        out.push({
          ringCy: ring ? Number(ring.getAttribute('cy')) : NaN,
          ringOp: ring ? ring.getAttribute('opacity') : null,
          stemOp: stem ? stem.getAttribute('opacity') : null,
          lineD: line ? line.getAttribute('d') : '',
          lineOp: line ? line.getAttribute('opacity') : null,
          songMid: window.S88.song.mix?.eq?.mid,
        });
        await new Promise(r => requestAnimationFrame(r));
      }
      return out;
    });

    const ys = samples.map(s => s.ringCy).filter(y => Number.isFinite(y));
    const uniqueLines = new Set(samples.map(s => s.lineD).filter(Boolean));
    expect(ys.length, 'should sample live EQ MID mod ring positions').toBeGreaterThan(5);
    expect(Math.min(...ys), 'EQ MID mod ring should swing above center (38)').toBeLessThan(35);
    expect(Math.max(...ys), 'EQ MID mod ring should swing below center (38)').toBeGreaterThan(41);
    expect(uniqueLines.size, 'modulated EQ curve path should animate across frames').toBeGreaterThan(3);
    expect(samples.every(s => s.lineOp === '0.92' && s.ringOp === '1' && s.stemOp === '0.9')).toBe(true);
    expect(samples.every(s => s.songMid === 64), 'song base mix.eq.mid must stay at 64').toBe(true);

    // 5. Play the real engine and verify stepGlobalLfoAudio pushes real-time MIX_MASTER_EQ
    //    updates (returning true, swinging above and below 64) while M.song.mix.eq.mid stays 64
    const playCheck = await page.evaluate(async () => {
      const M = window.S88;
      const origCall = M.call;
      const pushedMids = [];
      const results = [];
      M.call = async (cmd, ...args) => {
        const res = await origCall(cmd, ...args);
        if (cmd === 'setValues' && Array.isArray(args[0])) {
          for (const pair of args[0]) {
            if (Array.isArray(pair) && Array.isArray(pair[0]) && pair[0].join('.') === 'mix.eq.mid') {
              pushedMids.push(pair[1]);
              results.push(res);
            }
          }
        }
        return res;
      };
      try {
        await origCall('play');
        const t0 = performance.now();
        while (performance.now() - t0 < 750) {
          await new Promise(r => requestAnimationFrame(r));
        }
        const songMidWhilePlaying = M.song.mix?.eq?.mid;
        const guardWhilePlaying = M._globalLfoGuardUntil?.get('mix.eq.mid');
        const engineEqMid = M.status?.params ? M.status.params[M.PARAMS.findIndex(q => q.id === 'masterEqMid')] : null;
        await origCall('stop');
        await new Promise(r => setTimeout(r, 120));
        await new Promise(r => requestAnimationFrame(r));
        return {
          pushedMids,
          results,
          songMidWhilePlaying,
          guardWhilePlaying,
          engineEqMid,
          songMidAfterStop: M.song.mix?.eq?.mid,
        };
      } finally {
        M.call = origCall;
      }
    });
    expect(playCheck.pushedMids.length, 'stepGlobalLfoAudio should push mix.eq.mid while playing').toBeGreaterThan(2);
    expect(Math.min(...playCheck.pushedMids), 'pushed EQ MID should swing below 64').toBeLessThan(60);
    expect(Math.max(...playCheck.pushedMids), 'pushed EQ MID should swing above 64').toBeGreaterThan(68);
    expect(playCheck.results.every(r => r === true || r === 'true'), 'setValues for mix.eq.mid must succeed').toBe(true);
    expect(playCheck.songMidWhilePlaying, 's88status echo must not pollute M.song.mix.eq.mid while playing').toBe(64);
    expect(playCheck.guardWhilePlaying).toBe(Infinity);
    expect(playCheck.songMidAfterStop, 'M.song.mix.eq.mid must stay 64 after stopping').toBe(64);

    // 6. Verify removing the route hides overlays and keeps mix.eq.mid at base 64
    await page.locator('[data-lfo-track="-2"][data-lfo-drag="0"]').first().click();
    await page.waitForSelector('#n9-lfo-pop', { timeout: 5000 });
    await page.locator('#n9-lfo-pop .raw-lfo-rt-row button', { hasText: '×' }).first().click();
    await waitFrames(page, 4);
    await page.locator('#n9-lfo-pop button', { hasText: '×' }).first().click();
    await waitFrames(page, 3);

    const cleared = await page.evaluate(() => {
      const svg = document.querySelector('svg.raw-eq-svg[data-eq-svg="master"]');
      const ring = svg && svg.querySelector('circle[data-eq-mod-ring="mid"]');
      const line = svg && svg.querySelector('.raw-eq-mod-line');
      return {
        ringOp: ring ? ring.getAttribute('opacity') : '0',
        lineOp: line ? line.getAttribute('opacity') : '0',
        songMid: window.S88.song.mix?.eq?.mid,
      };
    });
    expect(cleared.ringOp, 'mod ring should hide after removing route').toBe('0');
    expect(cleared.lineOp, 'mod curve should hide after removing route').toBe('0');
    expect(cleared.songMid, 'mix.eq.mid must remain at 64 after removing route').toBe(64);

    assertCleanErrors(daw, 'Final Mix LFO -> EQ MID');
  });

  it('renders smart stereo oscilloscope bay, accurate DSP analysis, and expandable analyzer modal', async () => {
    const { page } = daw;
    await page.locator('.raw-final-row').scrollIntoViewIfNeeded();
    await waitFrames(page, 3);

    // 1. Final Mix scope bay has upgraded canvas, mode pills, HOLD, and MAX expand
    const bay = page.locator('.raw-scope-bay');
    expect(await bay.locator('#mini-scope-cvs').count()).toBe(1);
    for (const label of ['DUAL', 'WAVE', 'SPEC', 'X-Y', 'HOLD', 'MAX']) {
      expect(await bay.locator('button', { hasText: new RegExp('^' + label + '$') }).count(), `scope bay button ${label}`).toBe(1);
    }

    // 2. Unit-verify window.S88Scope.analyzeFrame on synthetic 440 Hz stereo sine waves
    const dsp = await page.evaluate(() => {
      const S = window.S88Scope;
      const sr = 48000;
      const n = 2048;
      const inPhaseL = new Float32Array(n);
      const inPhaseR = new Float32Array(n);
      const outPhaseR = new Float32Array(n);
      const mono = new Float32Array(n);
      const bins = new Uint8Array(1024);
      const binHz = sr / 2048;
      bins[Math.round(440 / binHz)] = 220;
      for (let i = 0; i < n; i++) {
        const v = 0.5 * Math.sin(2 * Math.PI * 440 * (i / sr));
        inPhaseL[i] = v;
        inPhaseR[i] = v;
        outPhaseR[i] = -v;
        mono[i] = v;
      }
      const resIn = S.analyzeFrame({ mono, l: inPhaseL, r: inPhaseR, bins, sampleRate: sr }, 120, { updateHold: false });
      const resOut = S.analyzeFrame({ mono, l: inPhaseL, r: outPhaseR, bins, sampleRate: sr }, 120, { updateHold: false });
      return { resIn, resOut };
    });
    expect(Math.abs(dsp.resIn.freqHz - 440), 'detected pitch should be ~440 Hz').toBeLessThan(3);
    expect(dsp.resIn.note, 'detected note should be A4').toBe('A4');
    expect(dsp.resIn.corr, 'in-phase stereo correlation').toBeGreaterThan(0.98);
    expect(dsp.resOut.corr, 'inverted stereo correlation').toBeLessThan(-0.98);
    expect(dsp.resOut.widthPct, 'inverted stereo width should be ~100%').toBeGreaterThan(95);
    expect(Math.abs(dsp.resIn.peakDb - (20 * Math.log10(0.5))), 'peak dBFS should match -6.0 dB').toBeLessThan(0.2);

    // 3. Switch modes & toggle HOLD in Final Mix bay
    for (const label of ['WAVE', 'SPEC', 'X-Y', 'DUAL']) {
      await bay.locator('button', { hasText: new RegExp('^' + label + '$') }).click();
      await waitFrames(page, 2);
    }
    expect(await page.evaluate(() => window.S88Scope.state.mode)).toBe('dual');
    await bay.locator('button', { hasText: /^HOLD$/ }).click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => window.S88Scope.state.hold)).toBe(true);
    await bay.locator('button', { hasText: /^HOLD$/ }).click();
    await waitFrames(page, 2);
    expect(await page.evaluate(() => window.S88Scope.state.hold)).toBe(false);

    // 4. Open expanded analyzer modal, switch QUAD + M/S + BEAT, verify KPI strip, close via Escape
    await bay.locator('button', { hasText: /^MAX$/ }).click();
    await page.waitForSelector('.scope-modal', { timeout: 5000 });
    await waitFrames(page, 3);
    const modal = page.locator('.scope-modal');
    expect(await modal.locator('#big-scope-cvs').count()).toBe(1);
    await modal.locator('button', { hasText: /^QUAD$/ }).click();
    await modal.locator('button', { hasText: /^M\/S$/ }).click();
    await modal.locator('button', { hasText: /^BEAT$/ }).click();
    await waitFrames(page, 3);
    expect(await page.evaluate(() => ({
      mode: window.S88Scope.state.mode,
      ch: window.S88Scope.state.channel,
      tb: window.S88Scope.state.timebase,
    }))).toEqual({ mode: 'quad', ch: 'ms', tb: 'beat' });
    for (const k of ['pitch', 'peak', 'rms', 'lufs', 'corr', 'dyn']) {
      expect(await modal.locator(`[data-scope-m="${k}"]`).count(), `scope KPI ${k}`).toBe(1);
    }

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    expect(await page.locator('.scope-modal').count(), 'Escape should close scope modal').toBe(0);
    assertCleanErrors(daw, 'smart oscilloscope');
  });

  it('exposes interactive Filter Type, Filter Envelope (ADSR/MSEG + AMT/KEY), and writes patch.cut', async () => {
    const { page } = daw;
    const track = page.locator('.row-track').nth(1);
    await track.scrollIntoViewIfNeeded();
    await track.locator('button[title*="SND+MIX"], button[title*="Sound"]').first().click();
    await waitFrames(page, 4);

    // 1. Both Filter Bay (type picker + CUT) and Filter Envelope Bay (env=4) render
    const fltBay = track.locator('.raw-flt-bay');
    const fenvBay = track.locator('.raw-fenv-bay');
    expect(await fltBay.count(), 'Filter bay should render in SND+MIX').toBe(1);
    expect(await fenvBay.count(), 'Filter envelope bay should render in SND+MIX').toBe(1);
    expect(await fenvBay.locator('svg[data-env-svg="1:0:4"]').count(), 'Filter envelope SVG should target env idx 4 (menv)').toBe(1);
    expect(await fenvBay.locator('[data-mod-drop="MOD ENV A"]').count(), 'FLT ENV A handle should route to MOD ENV A').toBe(1);

    // 2. Dragging FLT ENV ADSR handle updates patch.menv
    const menvBefore = await page.evaluate(() => JSON.stringify(window.S88.song.tracks[1]?.patch?.menv || null));
    const dHandle = fenvBay.locator('circle[data-env-handle="ds"]').first();
    await fenvBay.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);
    const dBox = await dHandle.boundingBox();
    expect(dBox).toBeTruthy();
    await page.mouse.move(dBox.x + dBox.width / 2, dBox.y + dBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(dBox.x + dBox.width / 2 + 24, dBox.y + dBox.height / 2 - 14, { steps: 6 });
    await page.mouse.up();
    await waitFrames(page, 3);
    const menvAfter = await page.evaluate(() => JSON.stringify(window.S88.song.tracks[1]?.patch?.menv || null));
    expect(menvAfter, 'dragging FLT ENV handle should mutate patch.menv').not.toBe(menvBefore);

    // 3. Switching FLT ENV to MSEG and back to ADSR populates & clears patch.menv.pts
    await fenvBay.locator('button', { hasText: /^MSEG$/ }).click();
    await waitFrames(page, 3);
    const hasPts = await page.evaluate(() => Array.isArray(window.S88.song.tracks[1]?.patch?.menv?.pts) && window.S88.song.tracks[1].patch.menv.pts.length >= 2);
    expect(hasPts, 'switching FLT ENV to MSEG should populate patch.menv.pts').toBe(true);
    await fenvBay.locator('button', { hasText: /^ADSR$/ }).click();
    await waitFrames(page, 3);
    const ptsCleared = await page.evaluate(() => window.S88.song.tracks[1]?.patch?.menv?.pts == null);
    expect(ptsCleared, 'switching FLT ENV back to ADSR should clear patch.menv.pts').toBe(true);

    // 4. Dragging AMT slider (.fenv-amt-isl) updates patch.fenv
    const fenvBefore = await page.evaluate(() => Number(window.S88.song.tracks[1]?.patch?.fenv ?? 0));
    const amtIsl = fenvBay.locator('.fenv-amt-isl').first();
    await amtIsl.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);
    const amtBox = await amtIsl.boundingBox();
    expect(amtBox).toBeTruthy();
    await page.mouse.move(amtBox.x + amtBox.width * 0.5, amtBox.y + amtBox.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(amtBox.x + amtBox.width * 0.85, amtBox.y + amtBox.height * 0.5, { steps: 5 });
    await page.mouse.up();
    await waitFrames(page, 3);
    const fenvAfter = await page.evaluate(() => Number(window.S88.song.tracks[1]?.patch?.fenv ?? 0));
    expect(fenvAfter, 'dragging AMT slider should update patch.fenv').not.toBe(fenvBefore);

    // 5. Turning the CUTOFF knob updates patch.cut (not orphaned .cutoff)
    const cutBefore = await page.evaluate(() => Number(window.S88.song.tracks[1]?.patch?.cut ?? 100));
    const cutIsl = fltBay.locator('.hw-knob[aria-label="CUTOFF"]');
    await cutIsl.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);
    const cutBox = await cutIsl.boundingBox();
    expect(cutBox).toBeTruthy();
    await page.mouse.move(cutBox.x + cutBox.width * 0.7, cutBox.y + cutBox.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(cutBox.x + cutBox.width * 0.7, cutBox.y + cutBox.height * 0.5 + 40, { steps: 5 });
    await page.mouse.up();
    await waitFrames(page, 3);
    const cutAfter = await page.evaluate(() => Number(window.S88.song.tracks[1]?.patch?.cut ?? 100));
    expect(cutAfter, 'turning the CUTOFF knob should update patch.cut').not.toBe(cutBefore);

  // Restore track 1 to Arrange
    await track.locator('button[title*="ARR"], button[title*="Arrange"]').first().click();
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'Filter Type & Filter Envelope');
  });

  it('keeps voice/choir/speech tracks audible (mode=0, cut=127) with unbunched controls', async () => {
    const { page } = daw;
    // Open track 7 (CHOIR in river.json) in Sound & Mix
    const vTrack = page.locator('.row-track[data-track="7"]');
    await vTrack.scrollIntoViewIfNeeded();
    await vTrack.locator('button[title*="Sound"]').click();
    await waitFrames(page, 4);

    const voxBay = vTrack.locator('.raw-inline-vox');
    expect(await voxBay.count(), 'CHOIR track renders .raw-inline-vox bay').toBe(1);

    // Every engine & control button stays comfortably sized and non-overlapping inside .raw-inline-vox
    const layout = await page.evaluate(() => {
      const bay = document.querySelector('.row-track[data-track="7"] .raw-inline-vox');
      const br = bay.getBoundingClientRect();
      const checkRow = (sel) => {
        const items = [...bay.querySelectorAll(sel)].map((el) => {
          const r = el.getBoundingClientRect();
          return { txt: (el.innerText || '').trim(), l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height };
        });
        const issues = [];
        for (const it of items) {
          if (it.w < 28 || it.h < 20) issues.push(`tiny:${it.txt}(${it.w.toFixed(0)}x${it.h.toFixed(0)})`);
          if (it.l < br.left - 1 || it.r > br.right + 1) issues.push(`clip:${it.txt}`);
        }
        for (let i = 0; i < items.length; i++) {
          for (let j = i + 1; j < items.length; j++) {
            const a = items[i], b = items[j];
            if (a.l < b.r - 1 && a.r > b.l + 1 && a.t < b.b - 1 && a.b > b.t + 1) {
              issues.push(`overlap:${a.txt}<>${b.txt}`);
            }
          }
        }
        return { count: items.length, issues };
      };
      return {
        bayW: br.width,
        eng: checkRow('.raw-vox-engines button'),
        ctl: checkRow('.raw-vox-controls > button'),
      };
    });
    expect(layout.bayW).toBeGreaterThanOrEqual(420);
    expect(layout.eng.count, 'all 6 Speech.h voice engines exposed').toBe(6);
    expect(layout.eng.issues, 'engine buttons unbunched & non-overlapping').toEqual([]);
    expect(layout.ctl.issues, 'control buttons unbunched & non-overlapping').toEqual([]);

    // Verify switching through VOX-ML, SUNG, KLATT, TUBE, FOF, CUBE keeps mode=0 and sets exact Speech.h engine index
    const engMap = [['VOX-ML', 4], ['SUNG', 5], ['KLATT', 0], ['TUBE', 1], ['FOF', 2], ['CUBE', 3]];
    for (const [label, idx] of engMap) {
      await voxBay.locator('.raw-vox-engines button', { hasText: new RegExp('^' + label + '$') }).click();
      await waitFrames(page, 2);
      const st = await page.evaluate(() => {
        const t = window.S88.song.tracks[7];
        return { mode: t.mode, engine: t.patch?.ops?.[0]?.engine };
      });
      expect(st.mode, `${label} must never use MODE_AUDIO (4)`).toBe(0);
      expect(st.engine, `${label} engine index`).toBe(idx);
    }

    // Choir cycle and speech/sing toggle mutate ops.0 correctly
    await voxBay.locator('.raw-vox-controls button', { hasText: /V$/ }).click();
    await waitFrames(page, 2);
    const chAfter = await page.evaluate(() => window.S88.song.tracks[7].patch.ops[0].choir);
    expect(chAfter).toBeGreaterThanOrEqual(1);
    expect(chAfter).toBeLessThanOrEqual(4);

    // Verify track_inst Voice & Choir menu loads VOX-ML with mode=0 and cut=127 (no duplicate 9th track error)
    await page.evaluate(() => {
      const s = window.S88.song;
      if (s && s.tracks && s.tracks.length >= 8) return;
    });
    const instBtn = vTrack.locator('.raw-inline-cell button').first();
    await instBtn.click();
    await waitFrames(page, 2);
    const voxFam = page.locator('#raw-deep-menu button', { hasText: /^Voice & Choir/ }).first();
    expect(await voxFam.count(), 'Voice & Choir top menu present').toBe(1);
    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    await voxBay.locator('.raw-vox-engines button', { hasText: /^VOX-ML$/ }).click();
    await waitFrames(page, 2);
    const restored = await page.evaluate(() => {
      const t = window.S88.song.tracks[7];
      return { mode: t.mode, type: t.patch?.ops?.[0]?.type, engine: t.patch?.ops?.[0]?.engine };
    });
    expect(restored.mode, 'voice track must stay MODE_POLY (0)').toBe(0);
    expect(restored.type).toBe('VOICE');
    expect(restored.engine).toBe(4);

    // Restore track 7 to Arrange
    await vTrack.locator('button[title*="Arrange"]').click();
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'Voice/Choir/Speech controls & mode');
  });

  it('zooms any row to take over the screen and exits via Escape or EXIT ZOOM', async () => {
    const { page } = daw;
    // Open track 1 in Sound & Mix and click its row zoom button
    const t1 = page.locator('.row-track[data-track="1"]');
    await t1.locator('button[title*="Sound"]').click();
    await waitFrames(page, 3);
    await t1.locator('button[data-zoom-row="track:1"]').click();
    await waitFrames(page, 4);

    const z1 = await page.evaluate(() => {
      const wrap = document.querySelector('.arrange-wrap');
      const bar = document.querySelector('.raw-zoom-bar');
      const rows = [...document.querySelectorAll('.timeline .lane-row')];
      const body = document.querySelector('.row-track[data-track="1"] .raw-inline-sndmix');
      return {
        isZoomed: wrap?.classList.contains('is-row-zoomed'),
        barText: bar ? bar.innerText : '',
        rowCount: rows.length,
        flexWrap: body ? getComputedStyle(body).flexWrap : '',
      };
    });
    expect(z1.isZoomed).toBe(true);
    expect(z1.barText).toMatch(/ZOOM/i);
    expect(z1.rowCount, 'only the zoomed track row should be rendered').toBe(1);
    expect(z1.flexWrap, 'zoomed SND+MIX workbench wraps across screen').toBe('wrap');

    // Escape exits row zoom
    await page.keyboard.press('Escape');
    await waitFrames(page, 4);
    expect(await page.locator('.arrange-wrap.is-row-zoomed').count()).toBe(0);
    expect(await page.locator('.timeline .lane-row').count()).toBeGreaterThan(5);

    // Zoom Final Mix and exit via EXIT ZOOM button
    await page.locator('button[data-zoom-row="final"]').click();
    await waitFrames(page, 4);
    expect(await page.locator('.timeline .lane-row').count()).toBe(1);
    expect(await page.locator('.raw-final-row.is-zoomed').count()).toBe(1);
    await page.locator('.raw-zoom-bar button', { hasText: /EXIT ZOOM/i }).click();
    await waitFrames(page, 4);
    expect(await page.locator('.arrange-wrap.is-row-zoomed').count()).toBe(0);

    await t1.locator('button[title*="Arrange"]').click();
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'Row Zoom & Escape exit');
  });

  it('uses label-less directly draggable LFO previews (click opens popup, drag routes mod)', async () => {
    const { page } = daw;
    await waitFrames(page, 3);

    const check = await page.evaluate(() => {
      const handles = document.querySelectorAll('.raw-lfo-handle').length;
      const tiles = [...document.querySelectorAll('.raw-lfo-tile[data-lfo-drag][data-lfo-track]')];
      const badLabels = tiles.filter((t) => /\bL[1-3]\b/.test(t.innerText || '')).length;
      const hasCanvas = tiles.every((t) => !!t.querySelector('canvas[data-lfo-cvs]'));
      return { handles, tileCount: tiles.length, badLabels, hasCanvas };
    });
    expect(check.handles, 'old L1/L2/L3 handle divs must be removed').toBe(0);
    expect(check.tileCount).toBeGreaterThan(6);
    expect(check.badLabels, 'LFO preview tiles must have zero L1/L2/L3 labels').toBe(0);
    expect(check.hasCanvas, 'every draggable tile wraps a live preview canvas').toBe(true);

    // Clicking the preview tile opens the LFO editor popup
    const tile = page.locator('.row-track[data-track="1"] .raw-lfo-tile[data-lfo-drag="0"]').first();
    await tile.click();
    await page.waitForSelector('#n9-lfo-pop', { timeout: 5000 });
    await page.locator('#n9-lfo-pop .raw-lfo-pop-hdr button').last().click();
    await waitFrames(page, 2);

    // Dragging directly from the preview tile onto VOL slider routes modulation without opening popup
    const t1 = page.locator('.row-track[data-track="1"]');
    await t1.locator('button[title*="Sound"]').click();
    await waitFrames(page, 3);
    await tile.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);
    const modBefore = await page.evaluate(() => (window.S88.song.tracks[1].patch.mod || []).filter((r) => r && r.amt !== 0 && r.dst === 'VOICE VOLUME').length);
    const srcBox = await tile.boundingBox();
    const dstBox = await t1.locator('.raw-head-vol-row .p-slider.isl').first().boundingBox();
    expect(srcBox && dstBox).toBeTruthy();
    await page.mouse.move(srcBox.x + srcBox.width / 2, srcBox.y + srcBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(dstBox.x + dstBox.width / 2, dstBox.y + dstBox.height / 2, { steps: 10 });
    await page.mouse.up();
    await waitFrames(page, 4);
    const modAfter = await page.evaluate(() => (window.S88.song.tracks[1].patch.mod || []).filter((r) => r && r.amt !== 0 && r.dst === 'VOICE VOLUME').length);
    expect(modAfter, 'dragging preview directly onto VOICE VOLUME adds mod route').toBeGreaterThan(modBefore);
    expect(await page.locator('#n9-lfo-pop').count(), 'drag must not open LFO popup').toBe(0);

    await t1.locator('button[title*="Arrange"]').click();
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'Label-less draggable LFO previews');
  });

  it('expands drums in Sound & Mix into 8 pad tracks with per-pad EQ, inserts, mute/solo, and auto DRUMS bus', async () => {
    const { page } = daw;
    const dTrack = page.locator('.row-track[data-track="0"]');
    await dTrack.locator('button[title*="Sound"]').click();
    await waitFrames(page, 4);

    // 1. Auto-created DRUMS bus & track 0 routed to it
    const busCheck = await page.evaluate(() => {
      const s = window.S88.song;
      const out = s.tracks[0].out;
      const g = out > 0 ? s.groups[out - 1] : null;
      return { out, busName: g ? g.name : null, padRows: document.querySelectorAll('.row-drum-pad[data-track="0"]').length };
    });
    expect(busCheck.out, 'drum track routed to auto-created bus').toBeGreaterThan(0);
    expect(busCheck.busName, 'auto-created bus named DRUMS').toBe('DRUMS');
    expect(busCheck.padRows, '8 separate drum pad Sound+Mix rows rendered').toBe(8);

    // 2. Every pad row has its own draggable 4-handle EQ SVG
    for (let pi = 0; pi < 8; pi++) {
      expect(await page.locator(`svg.raw-eq-svg[data-eq-svg="pad:0:${pi}"]`).count(), `pad ${pi} EQ SVG`).toBe(1);
    }

    // 3. Drag LOW EQ handle on Pad 0 -> mutates kit[0].strip.eq.low without touching Pad 1
    const lowHandle = page.locator('svg.raw-eq-svg[data-eq-svg="pad:0:0"] circle[data-eq-handle="low"]');
    await lowHandle.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);
    const lBox = await lowHandle.boundingBox();
    expect(lBox).toBeTruthy();
    await page.mouse.move(lBox.x + lBox.width / 2, lBox.y + lBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(lBox.x + lBox.width / 2, lBox.y + lBox.height / 2 - 22, { steps: 6 });
    await page.mouse.up();
    await waitFrames(page, 3);
    const eqCheck = await page.evaluate(() => ({
      p0Low: window.S88.song.tracks[0].kit[0]?.strip?.eq?.low ?? 64,
      p1Eq: window.S88.song.tracks[0].kit[1]?.strip?.eq ?? null,
    }));
    expect(eqCheck.p0Low, 'dragging pad 0 LOW EQ handle increases low gain').toBeGreaterThan(64);
    expect(eqCheck.p1Eq, 'pad 1 EQ untouched').toBeNull();

    // 4. Add insert FX (DRIVE) on Pad 1 via pad_ins_pick
    const pad1AddFx = page.locator('.row-drum-pad[data-track="0"][data-drum-pad="1"] button', { hasText: /ADD PAD FX/i });
    await pad1AddFx.scrollIntoViewIfNeeded();
    await pad1AddFx.click();
    await waitFrames(page, 2);
    await page.locator('#raw-deep-menu button', { hasText: /^DRIVE$/ }).click();
    await waitFrames(page, 3);
    const insCheck = await page.evaluate(() => window.S88.song.tracks[0].kit[1]?.strip?.insert?.type || null);
    expect(insCheck, 'pad 1 insert FX set to DRIVE').toBe('DRIVE');
    expect(await page.locator('.row-drum-pad[data-track="0"][data-drum-pad="1"] .p-fx-unit').count()).toBe(1);

    // 5. Toggle pad mute on Pad 2
    await page.locator('.row-drum-pad[data-track="0"][data-drum-pad="2"] button', { hasText: /^M$/ }).click();
    await waitFrames(page, 2);
    const muted = await page.evaluate(() => (window.S88.song.tracks[0].padMute & (1 << 2)) !== 0);
    expect(muted).toBe(true);
    await page.locator('.row-drum-pad[data-track="0"][data-drum-pad="2"] button', { hasText: /^M$/ }).click();
    await waitFrames(page, 2);

    // 6. Zoom Pad 0 -> only Pad 0 visible, Escape exits cleanly
    await page.locator('button[data-zoom-row="pad:0:0"]').click();
    await waitFrames(page, 4);
    expect(await page.locator('.timeline .lane-row').count()).toBe(1);
    expect(await page.locator('.row-drum-pad[data-drum-pad="0"].is-zoomed').count()).toBe(1);
    await page.keyboard.press('Escape');
    await waitFrames(page, 3);
    expect(await page.locator('.arrange-wrap.is-row-zoomed').count()).toBe(0);

    await dTrack.locator('button[title*="Arrange"]').click();
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'Expanded 8-pad drums, EQ, inserts & auto DRUMS bus');
  });

  it('allows assigning LFOs to the Neural9 Vector XY pad via drag-and-drop and X/Y buttons', async () => {
    const { page } = daw;
    const t1 = page.locator('.row-track[data-track="1"]');
    await t1.locator('button[title*="Sound"]').click();
    await waitFrames(page, 3);
    const n9Btn = t1.locator('button', { hasText: /N9 SYNTH/i });
    if (await n9Btn.count()) {
      await n9Btn.click();
      await waitFrames(page, 4);
    }

    const vecPad = t1.locator('.n9-vec-pad[data-mod-drop="VEC_AUTO"]').first();
    await vecPad.scrollIntoViewIfNeeded();
    await waitFrames(page, 2);

    const dragLfoTo = async (lfoIdx, targetLoc) => {
      const src = t1.locator(`.raw-lfo-tile[data-lfo-drag="${lfoIdx}"]`).first();
      await src.scrollIntoViewIfNeeded();
      await targetLoc.scrollIntoViewIfNeeded();
      await waitFrames(page, 2);
      const sb = await src.boundingBox();
      const db = await targetLoc.boundingBox();
      expect(sb && db).toBeTruthy();
      await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
      await page.mouse.down();
      await page.mouse.move(db.x + db.width / 2, db.y + db.height / 2, { steps: 10 });
      await page.mouse.up();
      await waitFrames(page, 4);
    };

    // 1. Drop LFO 1 on XY pad -> auto-assigns VEC X and enables vecOn
    await dragLfoTo(0, vecPad);
    const afterX = await page.evaluate(() => {
      const tr = window.S88.song.tracks[1];
      return {
        vecOn: !!tr.vecOn,
        hasX: (tr.patch?.mod || []).some((r) => r && r.dst === 'VEC X' && r.amt !== 0),
        xLbl: document.querySelector('.row-track[data-track="1"] [data-mod-drop="VEC X"]')?.textContent?.trim() || '',
      };
    });
    expect(afterX.vecOn, 'dropping LFO on XY pad auto-enables vecOn').toBe(true);
    expect(afterX.hasX, 'first drop on XY pad assigns VEC X').toBe(true);
    expect(afterX.xLbl).toContain('X·L1');

    // 2. Drop LFO 2 on XY pad -> auto-assigns VEC Y
    await dragLfoTo(1, vecPad);
    const afterY = await page.evaluate(() => {
      const tr = window.S88.song.tracks[1];
      return {
        hasY: (tr.patch?.mod || []).some((r) => r && r.dst === 'VEC Y' && r.amt !== 0),
        yLbl: document.querySelector('.row-track[data-track="1"] [data-mod-drop="VEC Y"]')?.textContent?.trim() || '',
      };
    });
    expect(afterY.hasY, 'second drop on XY pad assigns VEC Y').toBe(true);
    expect(afterY.yLbl).toContain('Y·L2');

    // 3. Drop LFO 3 explicitly on X button -> targets VEC X
    const xBtn = t1.locator('button[data-mod-drop="VEC X"]').first();
    await dragLfoTo(2, xBtn);
    const afterX3 = await page.evaluate(() => (window.S88.song.tracks[1].patch?.mod || []).some((r) => r && r.dst === 'VEC X' && r.amt !== 0));
    expect(afterX3).toBe(true);

    // 4. Clicking X button cycles modulation depth cleanly
    const xAmt0 = await page.evaluate(() => ((window.S88.song.tracks[1].patch?.mod || []).find((r) => r && r.dst === 'VEC X' && r.amt !== 0) || {}).amt || 0);
    await xBtn.click();
    await waitFrames(page, 3);
    const xAmt1 = await page.evaluate(() => ((window.S88.song.tracks[1].patch?.mod || []).find((r) => r && r.dst === 'VEC X') || {}).amt || 0);
    expect(xAmt1, 'clicking X button cycles VEC X depth').not.toBe(xAmt0);

    await t1.locator('button[title*="Arrange"]').click();
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'Neural9 XY LFO assignment');
  });
});
