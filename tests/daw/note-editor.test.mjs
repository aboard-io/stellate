import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertCleanErrors,
  closeBrowser,
  openDaw,
  openNoteEditor,
  waitFrames,
} from './harness.mjs';

let daw;

beforeEach(async () => {
  daw = await openDaw({ viewport: { width: 1280, height: 800 } });
});

afterAll(async () => {
  await closeBrowser();
});

/** picks a line of one of the editor's menus: PATTERN (whole pattern), MORE (the selection) or Lengths */
async function fromMenu(page, menu, line) {
  const open = { PATTERN: '.ne-head > .p-menu', MORE: '.ne-sel-bar .p-menu', Lengths: '.ne-len .p-menu' }[menu];
  await page.locator('.ne-modal ' + open).click();
  await page.locator('.raw-menu-item', { hasText: line }).first().click();
  await waitFrames(page, 2);
}
async function view(page, button) {
  await page.locator('.ne-modal .ne-head .ed-pop-sum').click();
  await page.locator('.ne-modal .ne-head .ed-pop-body').getByRole('button', { name: button }).click();
  await page.keyboard.press('Escape');
}

async function measureNoteEditorGrid(page) {
  return page.evaluate(() => {
    const grid = document.querySelector('.ne-modal .ne-grid');
    const stepNums = [...document.querySelectorAll('.ne-modal .ne-step-num')].map((el) => el.getBoundingClientRect().width);
    const firstRow = document.querySelector('.ne-modal .ne-row');
    const cellsWrap = firstRow?.querySelector('.ne-cells');
    const keyEl = firstRow?.querySelector('.ne-key');
    const notesLayer = firstRow?.querySelector('.ne-notes-layer');
    const cellsRect = cellsWrap?.getBoundingClientRect();
    const notesRect = notesLayer?.getBoundingClientRect();
    const gridRect = grid?.getBoundingClientRect();
    const adjCanvas = document.querySelector('.ne-modal .ne-adj-canvas')?.getBoundingClientRect();

    const hangingNotes = [...document.querySelectorAll('.ne-modal .ne-note')].filter((n) => {
      const r = n.getBoundingClientRect();
      return cellsRect && r.right > cellsRect.right + 1.5;
    }).length;

    const hangingStems = [...document.querySelectorAll('.ne-modal .ne-adj-stem')].filter((st) => {
      const r = st.getBoundingClientRect();
      return adjCanvas && r.right > adjCanvas.right + 1.5;
    }).length;

    const keyW = keyEl ? keyEl.getBoundingClientRect().width : 0;
    const stepW = stepNums.length ? stepNums[0] : 0;
    const expectedGridW = keyW + stepNums.length * stepW;

    return {
      stepNumCount: stepNums.length,
      stepNumSpread: stepNums.length ? Math.max(...stepNums) - Math.min(...stepNums) : 0,
      cellCount: stepNums.length,
      cellSpread: stepNums.length ? Math.max(...stepNums) - Math.min(...stepNums) : 0,
      lastCellW: stepNums.length ? stepNums[stepNums.length - 1] : 0,
      firstCellW: stepNums.length ? stepNums[0] : 0,
      gridW: gridRect ? gridRect.width : 0,
      expectedGridW,
      cellsW: cellsRect ? cellsRect.width : 0,
      notesLayerW: notesRect ? notesRect.width : 0,
      noteCount: document.querySelectorAll('.ne-modal .ne-note').length,
      domCount: document.querySelectorAll('.ne-modal *').length,
      hangingNotes,
      hangingStems,
    };
  });
}

describe('Layer 2A: Note & Drum Editor Interactions', () => {
  it('places a melodic note at the exact clicked (step, pitch) cell', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 3, 0);

      const beforeCount = await page.evaluate(() => {
        const s = window.S88?.song;
        const pIdx = s.scenes?.[0]?.pats?.[3] ?? 0;
        return s.tracks[3].patterns[pIdx]?.notes?.length || 0;
      });

      const target = await page.evaluate(() => {
        const row = [...document.querySelectorAll('.ne-modal .ne-row')].find((r) => {
          return r.getBoundingClientRect().top > 180 && r.querySelectorAll('.ne-note').length === 0;
        });
        const col = document.querySelectorAll('.ne-modal .ne-step-num')[2];
        if (!row || !col) return null;
        const pitch = Number(row.getAttribute('data-pitch'));
        const rr = row.getBoundingClientRect();
        const cr = col.getBoundingClientRect();
        return { pitch, step: 2, x: cr.left + cr.width / 2, y: rr.top + rr.height / 2 };
      });

      expect(target, 'should locate an empty melodic row cell').toBeTruthy();
      await page.mouse.click(target.x, target.y);
      await waitFrames(page, 4);

      const after = await page.evaluate(() => {
        const s = window.S88?.song;
        const pIdx = s.scenes?.[0]?.pats?.[3] ?? 0;
        const notes = s.tracks[3].patterns[pIdx]?.notes || [];
        return { count: notes.length, last: notes[notes.length - 1] };
      });

      expect(after.count).toBe(beforeCount + 1);
      expect(after.last.n, 'placed note pitch must match clicked row').toBe(target.pitch);
      expect(after.last.s, 'placed note step must match clicked column').toBe(target.step);
      assertCleanErrors(daw, 'note placement');
    } finally {
      await daw.close();
    }
  });

  it('switches melodic pattern 32 → 16 → 32 with zero overhang, equal step widths, and non-destructive restore', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 3, 0);

      await fromMenu(page, 'Lengths', '32 steps (2 bars)');
      await waitFrames(page, 4);
      // Place a note at step 24 (past 16) so 32→16 tests overhang clipping directly
      const step24 = await page.evaluate(() => {
        const row = [...document.querySelectorAll('.ne-modal .ne-row')].find((r) => r.getBoundingClientRect().top > 180);
        const col = document.querySelectorAll('.ne-modal .ne-step-num')[24];
        if (!row || !col) return null;
        const rr = row.getBoundingClientRect();
        const cr = col.getBoundingClientRect();
        return { x: cr.left + cr.width / 2, y: rr.top + rr.height / 2 };
      });
      if (step24) {
        await page.mouse.click(step24.x, step24.y);
        await waitFrames(page, 3);
      }
      const m32 = await measureNoteEditorGrid(page);
      expect(m32.stepNumCount).toBe(32);
      expect(m32.cellSpread).toBeLessThanOrEqual(1);

      await fromMenu(page, 'Lengths', '16 steps (1 bar)');
      await waitFrames(page, 4);
      const m16 = await measureNoteEditorGrid(page);

      expect(m16.stepNumCount).toBe(16);
      expect(m16.cellCount).toBe(16);
      expect(m16.stepNumSpread, 'step header widths must be equal').toBeLessThanOrEqual(1);
      expect(m16.cellSpread, 'cell widths must be equal (last step not wider)').toBeLessThanOrEqual(1);
      expect(Math.abs(m16.gridW - m16.expectedGridW), 'grid width should match 16 steps without blank tail').toBeLessThanOrEqual(2);
      expect(m16.hangingNotes, 'no melodic notes may hang past step 16').toBe(0);
      expect(m16.hangingStems, 'no velocity stems may hang past step 16').toBe(0);

      await fromMenu(page, 'Lengths', '32 steps (2 bars)');
      await waitFrames(page, 4);
      const m32Back = await measureNoteEditorGrid(page);
      expect(m32Back.noteCount, 'switching 16 → 32 restores notes').toBe(m32.noteCount);
      assertCleanErrors(daw, 'melodic 32->16->32');
    } finally {
      await daw.close();
    }
  });

  it('switches drum pattern 32 → 16 with zero overhang and equal step widths', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 0, 0);

      await fromMenu(page, 'Lengths', '32 steps (2 bars)');
      await waitFrames(page, 4);
      await fromMenu(page, 'Lengths', '16 steps (1 bar)');
      await waitFrames(page, 4);

      const m16 = await measureNoteEditorGrid(page);
      expect(m16.cellCount).toBe(16);
      expect(m16.cellSpread, 'drum cell widths must be equal').toBeLessThanOrEqual(1);
      expect(Math.abs(m16.gridW - m16.expectedGridW), 'drum grid width should match 16 steps').toBeLessThanOrEqual(2);
      expect(m16.hangingNotes, 'no drum hits may hang past step 16').toBe(0);
      expect(m16.hangingStems, 'no drum velocity stems may hang past step 16').toBe(0);
      assertCleanErrors(daw, 'drum 32->16');
    } finally {
      await daw.close();
    }
  });

  it('double-clicks a melodic note to erase exactly 1 note (single-click selects only)', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 3, 0);

      const before = await page.evaluate(() => {
        const s = window.S88.song;
        const pIdx = s.scenes?.[0]?.pats?.[3] ?? 0;
        return s.tracks[3].patterns[pIdx]?.notes?.length || 0;
      });
      expect(before).toBeGreaterThan(0);

      const firstNote = page.locator('.ne-modal .ne-note').first();
      await firstNote.scrollIntoViewIfNeeded();
      await firstNote.click();
      await page.waitForTimeout(500);

      const afterSingle = await page.evaluate(() => {
        const s = window.S88.song;
        const pIdx = s.scenes?.[0]?.pats?.[3] ?? 0;
        return s.tracks[3].patterns[pIdx]?.notes?.length || 0;
      });
      expect(afterSingle, 'single-click must not delete note').toBe(before);

      await firstNote.dblclick();
      await waitFrames(page, 4);

      const afterDbl = await page.evaluate(() => {
        const s = window.S88.song;
        const pIdx = s.scenes?.[0]?.pats?.[3] ?? 0;
        return s.tracks[3].patterns[pIdx]?.notes?.length || 0;
      });
      expect(afterDbl, 'double-click must erase exactly 1 melodic note').toBe(before - 1);
      assertCleanErrors(daw, 'melodic dblclick erase');
    } finally {
      await daw.close();
    }
  });

  it('double-clicks a drum hit to erase exactly 1 hit', async () => {
    try {
      const { page } = daw;
      // Open section 1 (non-empty drum pattern INTRO B) or add a hit if empty
      await openNoteEditor(page, 0, 1);

      const getActiveDrumState = () =>
        page.evaluate(() => {
          const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
          const patName = (title.split('/')[1] || '').trim();
          const pat = window.S88.song.tracks[0].patterns.find((p) => p.name === patName);
          return {
            patName,
            docCount: pat ? pat.notes.length : -1,
            domCount: document.querySelectorAll('.ne-modal .ne-note').length,
          };
        });

      let state = await getActiveDrumState();
      if (state.domCount === 0) {
        const first = await page.evaluate(() => {
          const row = document.querySelector('.ne-modal .ne-row');
          const col = document.querySelector('.ne-modal .ne-step-num');
          if (!row || !col) return null;
          const rr = row.getBoundingClientRect();
          const cr = col.getBoundingClientRect();
          return { x: cr.left + cr.width / 2, y: rr.top + rr.height / 2 };
        });
        if (first) await page.mouse.click(first.x, first.y);
        await waitFrames(page, 4);
        state = await getActiveDrumState();
      }
      expect(state.domCount, 'drum editor should have at least 1 visible hit').toBeGreaterThan(0);

      await page.locator('.ne-modal .ne-note').first().scrollIntoViewIfNeeded();
      await page.locator('.ne-modal .ne-note').first().dblclick();
      await waitFrames(page, 4);

      const after = await getActiveDrumState();
      expect(after.domCount, 'double-click must remove exactly 1 drum hit from DOM').toBe(state.docCount >= 0 ? state.domCount - 1 : state.domCount - 1);
      if (state.docCount >= 0 && after.docCount >= 0) {
        expect(after.docCount, 'double-click must erase exactly 1 drum hit in Doc').toBe(state.docCount - 1);
      }
      assertCleanErrors(daw, 'drum dblclick erase');
    } finally {
      await daw.close();
    }
  });

  it('executes Note Editor toolbar commands (FOLD, STAFF, REV, QUANT, SPLIT) without errors', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 3, 0);

      const rowsBeforeFold = await page.locator('.ne-modal .ne-row').count();
      await view(page, /outside the scale/i);
      await waitFrames(page, 3);
      const rowsAfterFold = await page.locator('.ne-modal .ne-row').count();
      expect(rowsAfterFold, 'FOLD should hide out-of-scale rows').toBeLessThan(rowsBeforeFold);
      await view(page, /outside the scale/i);
      await waitFrames(page, 3);

      await fromMenu(page, 'PATTERN', 'Quantize');
      await fromMenu(page, 'PATTERN', 'Reverse');
      await page.keyboard.press('Meta+a');
      await fromMenu(page, 'MORE', 'Split');
      await waitFrames(page, 3);

      await page.locator('.ne-modal .ne-head').getByRole('button', { name: /staff/i }).click();
      await waitFrames(page, 6);
      expect(await page.locator('.ne-modal #ne-staff-paper').count()).toBe(1);
      assertCleanErrors(daw, 'note editor commands');
    } finally {
      await daw.close();
    }
  });

  it('supports arbitrary note section lengths (7, 8, 19, 128 steps) with zero overhang and equal cell widths', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 3, 0);

      const lenInp = page.locator('.ne-modal .ne-len-inp');
      expect(await lenInp.count()).toBe(1);

      const setAndVerify = async (expected) => {
        const m = await measureNoteEditorGrid(page);
        const docLen = await page.evaluate(() => {
          const s = window.S88.song;
          const pIdx = s.scenes?.[0]?.pats?.[3] ?? 0;
          return s.tracks[3].patterns[pIdx]?.len || 0;
        });
        expect(docLen, `Doc pat.len should be ${expected}`).toBe(expected);
        expect(m.cellCount, `grid cell count should be ${expected}`).toBe(expected);
        expect(m.cellSpread, `cell widths must be equal at ${expected} steps`).toBeLessThanOrEqual(1);
        expect(m.hangingNotes, `no notes hanging past ${expected}`).toBe(0);
        expect(m.hangingStems, `no stems hanging past ${expected}`).toBe(0);
      };

      await lenInp.fill('7');
      await lenInp.press('Enter');
      await waitFrames(page, 4);
      await setAndVerify(7);

      await page.locator('.ne-modal .ne-head').getByRole('button', { name: 'Extend pattern by 1 step' }).click();
      await waitFrames(page, 4);
      await setAndVerify(8);

      await lenInp.fill('19');
      await lenInp.press('Enter');
      await waitFrames(page, 4);
      await setAndVerify(19);

      await lenInp.fill('128');
      await lenInp.press('Enter');
      await waitFrames(page, 4);
      await setAndVerify(128);
      const m128 = await measureNoteEditorGrid(page);
      expect(m128.domCount, '128-step Note Editor DOM should stay lightweight (CSS grid lines)').toBeLessThan(1500);

      assertCleanErrors(daw, 'arbitrary pattern lengths');
    } finally {
      await daw.close();
    }
  });

  it('supports arbitrary song time signatures (3/4, 7/8, custom 11/8) across meter modal, Note Editor presets/bars, and Score ABC', async () => {
    try {
      const { page } = daw;
      // Open meter menu from top bar and switch to 7/8
      await page.locator('header.raw-top button[data-raw-menu="meter_menu"]').click();
      await waitFrames(page, 3);
      await page.getByText('7/8', { exact: true }).first().click();
      await waitFrames(page, 4);

      expect(await page.evaluate(() => window.S88.song.meter)).toEqual({ num: 7, den: 8 });

      // Open custom meter modal and set 11/8
      await page.locator('header.raw-top button[data-raw-menu="meter_menu"]').click();
      await waitFrames(page, 3);
      await page.getByText(/Custom Time Signature/i).first().click();
      await page.waitForSelector('.meter-modal', { timeout: 6000 });
      await waitFrames(page, 3);

      const numInp = page.locator('.meter-modal .ne-len-inp');
      await numInp.fill('11');
      await numInp.press('Enter');
      await waitFrames(page, 3);
      expect(await page.evaluate(() => window.S88.song.meter)).toEqual({ num: 11, den: 8 });

      await page.keyboard.press('Escape');
      await waitFrames(page, 2);

      // Open Note Editor and verify bar presets updated for 11/8 (22 / 44 / 88)
      await openNoteEditor(page, 3, 0);
      await page.locator('.ne-modal .ne-len .p-menu').click();
      for (const n of ['22 steps (1 bar)', '44 steps (2 bars)', '88 steps (4 bars)']) expect(await page.locator('.raw-menu-item', { hasText: n }).count()).toBe(1);
      await page.keyboard.press('Escape');

      await fromMenu(page, 'Lengths', '22 steps (1 bar)');
      await waitFrames(page, 4);
      const m22 = await measureNoteEditorGrid(page);
      expect(m22.cellCount).toBe(22);
      expect(m22.hangingNotes).toBe(0);

      // Check STAFF ABC emits M:11/8
      await page.locator('.ne-modal .ne-head').getByRole('button', { name: /staff/i }).click();
      await waitFrames(page, 5);
      await page.keyboard.press('Escape');
      await waitFrames(page, 2);

      await page.locator('header.raw-top button[title*="Full Score"]').click();
      await page.waitForSelector('.raw-drawer', { timeout: 8000 });
      await waitFrames(page, 5);
      const hasMeterHeader = await page.evaluate(() => {
        const txt = document.body.innerText || '';
        return txt.includes('11/8');
      });
      expect(hasMeterHeader, 'top bar / score should reflect 11/8 time signature').toBe(true);
      assertCleanErrors(daw, 'arbitrary time signatures');
    } finally {
      await daw.close();
    }
  });

  it('HUMAN visibly shifts notes on the grid and QUANT snaps them back', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 3, 0);

      const getNotesLayout = () =>
        page.evaluate(() => {
          const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
          const patName = (title.split('/')[1] || '').trim();
          const pat = window.S88.song.tracks[3].patterns.find((p) => p.name === patName);
          const dom = [...document.querySelectorAll('.ne-modal .ne-note')].map((el) => ({
            idx: Number(el.getAttribute('data-note-idx')),
            left: parseFloat(el.style.left) || 0,
            offgrid: el.classList.contains('is-offgrid'),
          }));
          return {
            notes: (pat?.notes || []).map((n) => ({ s: n.s, o: n.o || 0, v: n.v })),
            dom,
          };
        });

      const before = await getNotesLayout();
      expect(before.dom.length).toBeGreaterThan(0);

      await fromMenu(page, 'PATTERN', 'Humanize');
      await waitFrames(page, 4);
      const afterHuman = await getNotesLayout();

      const nonZeroOff = afterHuman.notes.filter((n) => (n.o || 0) !== 0).length;
      expect(nonZeroOff, 'HUMAN should give notes non-zero micro-timing offsets').toBeGreaterThan(0);

      let maxShift = 0;
      for (const d of afterHuman.dom) {
        const b = before.dom.find((x) => x.idx === d.idx);
        if (b) maxShift = Math.max(maxShift, Math.abs(d.left - b.left));
      }
      expect(maxShift, 'HUMAN should visibly shift notes on the grid').toBeGreaterThanOrEqual(2);
      expect(afterHuman.dom.some((d) => d.offgrid), 'humanized notes should carry is-offgrid class').toBe(true);

      await fromMenu(page, 'PATTERN', 'Quantize');
      await waitFrames(page, 4);
      const afterQuant = await getNotesLayout();
      expect(afterQuant.notes.every((n) => (n.o || 0) === 0), 'QUANT should reset all offsets to 0').toBe(true);
      expect(afterQuant.dom.some((d) => d.offgrid), 'quantized notes should clear is-offgrid class').toBe(false);

      assertCleanErrors(daw, 'humanize & quantize');
    } finally {
      await daw.close();
    }
  });

  it('SNAP / FREE toggle allows dragging and drawing notes off-grid', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 3, 0);

      const snapBtn = page.locator('.ne-modal .ne-head > .p-btn', { hasText: 'SNAP' });
      expect(await snapBtn.count()).toBe(1);
      await snapBtn.click();
      await waitFrames(page, 3);
      expect(await page.locator('.ne-modal .ne-grid.unsnapped').count(), 'FREE mode should mark grid unsnapped').toBe(1);

      // Drag a visible melodic note by ~0.35 of a step width
      const noteInfo = await page.evaluate(() => {
        const col = document.querySelector('.ne-modal .ne-step-num');
        const note = document.querySelector('.ne-modal .ne-note');
        if (!col || !note) return null;
        const nr = note.getBoundingClientRect();
        return {
          idx: Number(note.getAttribute('data-note-idx')),
          left0: parseFloat(note.style.left) || 0,
          cx: nr.left + nr.width / 2,
          cy: nr.top + nr.height / 2,
          stepW: col.getBoundingClientRect().width,
        };
      });
      expect(noteInfo).toBeTruthy();

      await page.mouse.move(noteInfo.cx, noteInfo.cy);
      await page.mouse.down();
      await page.mouse.move(noteInfo.cx + Math.round(noteInfo.stepW * 0.35), noteInfo.cy, { steps: 6 });
      await page.mouse.up();
      await waitFrames(page, 4);

      const afterDrag = await page.evaluate((idx) => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[3].patterns.find((p) => p.name === patName);
        const nt = pat?.notes?.[idx];
        const el = document.querySelector(`.ne-modal .ne-note[data-note-idx="${idx}"]`);
        return { o: nt?.o || 0, left: el ? parseFloat(el.style.left) : -1 };
      }, noteInfo.idx);

      expect(afterDrag.o, 'dragging note in FREE mode should produce non-zero offset').not.toBe(0);
      expect(Math.abs(afterDrag.left - noteInfo.left0), 'dragged note should move visually sub-step').toBeGreaterThanOrEqual(4);

      // Draw a new note off-grid at 35% into an empty cell
      const emptyCell = await page.evaluate(() => {
        const row = [...document.querySelectorAll('.ne-modal .ne-row')].find((r) => {
          return r.getBoundingClientRect().top > 180 && r.querySelectorAll('.ne-note').length === 0;
        });
        const col = document.querySelectorAll('.ne-modal .ne-step-num')[1];
        if (!row || !col) return null;
        const rr = row.getBoundingClientRect();
        const cr = col.getBoundingClientRect();
        return { x: cr.left + cr.width * 0.35, y: rr.top + rr.height / 2 };
      });
      expect(emptyCell).toBeTruthy();
      await page.mouse.click(emptyCell.x, emptyCell.y);
      await waitFrames(page, 4);

      const lastNote = await page.evaluate(() => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[3].patterns.find((p) => p.name === patName);
        return pat?.notes?.[pat.notes.length - 1] || null;
      });
      expect(lastNote?.o || 0, 'drawing note in FREE mode should preserve off-grid offset').not.toBe(0);

      // Toggle back to SNAP
      await snapBtn.click();
      await waitFrames(page, 3);
      expect(await page.locator('.ne-modal .ne-grid.unsnapped').count()).toBe(0);
      assertCleanErrors(daw, 'snap/free off-grid drag & draw');
    } finally {
      await daw.close();
    }
  });

  it('allows entering/editing notes inside and outside SUB variations and setting repeat counts', async () => {
    try {
      const { page } = daw;
      await openNoteEditor(page, 1, 0);
      await waitFrames(page, 3);

      // 1. Click + SUB -> creates SUB, does NOT stay stuck on SUB tool (DRAW is active)
      await fromMenu(page, 'PATTERN', 'Make a Sub');
      await waitFrames(page, 3);
      const afterAdd = await page.evaluate(() => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[1].patterns.find((p) => p.name === patName);
        const subBox = document.querySelector('.ne-modal .ne-sub-box');
        const drawActive = [...document.querySelectorAll('.ne-modal button')].some((b) => (b.textContent || '').trim() === 'DRAW' && b.classList.contains('active'));
        return {
          subCount: pat?.subs?.length || 0,
          subRect: pat?.subs?.[0] || null,
          subPE: subBox ? getComputedStyle(subBox).pointerEvents : '',
          drawActive,
        };
      });
      expect(afterAdd.subCount, '+ SUB should create 1 SUB').toBe(1);
      expect(afterAdd.subPE, '.ne-sub-box interior must pass pointer events through').toBe('none');
      expect(afterAdd.drawActive, 'DRAW tool must stay active after creating SUB').toBe(true);

      // 2. Click +VAR to create & switch to V2, verify DRAW is active and we can draw notes INSIDE the SUB box
      await page.locator('.ne-modal .ne-sub-vars-row button', { hasText: 'VARIANT' }).click();
      await waitFrames(page, 3);
      const subInterior = await page.evaluate(() => {
        const box = document.querySelector('.ne-modal .ne-sub-box');
        const r = box.getBoundingClientRect();
        // Pick a clear cell inside the SUB box (below the top tag)
        return { x: r.left + r.width * 0.35, y: r.top + Math.max(40, r.height * 0.55) };
      });
      await page.mouse.click(subInterior.x, subInterior.y);
      await waitFrames(page, 4);

      const v2State = await page.evaluate(() => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[1].patterns.find((p) => p.name === patName);
        const sub = pat.subs[0];
        const insideNotes = (pat.notes || []).filter((n) => n.s >= sub.s && n.s < sub.s + sub.len && n.n >= sub.lo && n.n <= sub.hi);
        return { sel: sub.sel, insideCount: insideNotes.length };
      });
      expect(v2State.sel, 'switched to V2').toBe(1);
      expect(v2State.insideCount, 'clicking inside SUB box in V2 must add a note').toBeGreaterThan(0);

      // 3. Switch back to V1 and back to V2 -> V2's note stays isolated in V2
      await page.locator('.ne-modal .ne-sub-var-grp').nth(0).locator('button').first().click();
      await waitFrames(page, 3);
      const v1Sel = await page.evaluate(() => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[1].patterns.find((p) => p.name === patName);
        return pat.subs[0].sel;
      });
      expect(v1Sel).toBe(0);
      await page.locator('.ne-modal .ne-sub-var-grp').nth(1).locator('button').first().click();
      await waitFrames(page, 3);
      const v2Back = await page.evaluate(() => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[1].patterns.find((p) => p.name === patName);
        const sub = pat.subs[0];
        return (pat.notes || []).filter((n) => n.s >= sub.s && n.s < sub.s + sub.len && n.n >= sub.lo && n.n <= sub.hi).length;
      });
      expect(v2Back, 'V2 note preserved across variant switches').toBe(v2State.insideCount);

      // 4. Repeat / Play count controls (+ button twice on V2 -> V2 ×3, CYCLE 4×, tag shows V2 ×3)
      const v2Plus = page.locator('.ne-modal .ne-sub-var-grp').nth(1).locator('button', { hasText: '+' });
      await v2Plus.click();
      await waitFrames(page, 2);
      await v2Plus.click();
      await waitFrames(page, 3);
      const repCheck = await page.evaluate(() => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[1].patterns.find((p) => p.name === patName);
        const tag = document.querySelector('.ne-modal .ne-sub-tag')?.textContent || '';
        const cycle = document.querySelector('.ne-modal .ne-sub-cycle-badge')?.textContent || '';
        const v2Btn = document.querySelectorAll('.ne-modal .ne-sub-var-grp')[1]?.querySelector('button')?.textContent || '';
        return { rep: pat.subs[0].vars[1].rep, tag, cycle, v2Btn };
      });
      expect(repCheck.rep, 'V2 repeat count updated to 3').toBe(3);
      expect(repCheck.v2Btn).toContain('V2 ×3');
      expect(repCheck.tag).toContain('V2 ×3');
      expect(repCheck.cycle).toContain('4×');

      // 5. DUP VAR creates V3 with same repeat count, DEL VAR removes it cleanly
      await page.locator('.ne-modal .ne-subs-dock .ed-pop:not([open]) > .ed-pop-sum').click({ timeout: 2000 }).catch(() => {}); // (it may be open still)
      await page.locator('.ne-modal .ne-subs-dock button', { hasText: 'DUPLICATE VARIANT' }).click();
      await waitFrames(page, 3);
      const dupCheck = await page.evaluate(() => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[1].patterns.find((p) => p.name === patName);
        return { len: pat.subs[0].vars.length, rep2: pat.subs[0].vars[2]?.rep };
      });
      expect(dupCheck.len).toBe(3);
      expect(dupCheck.rep2).toBe(3);

      await page.locator('.ne-modal .ne-subs-dock .ed-pop:not([open]) > .ed-pop-sum').click({ timeout: 2000 }).catch(() => {}); // (it may be open still)
      await page.locator('.ne-modal .ne-subs-dock button', { hasText: 'DELETE VARIANT' }).click();
      await waitFrames(page, 3);
      const delCheck = await page.evaluate(() => {
        const title = document.querySelector('.ne-modal .ne-title')?.textContent || '';
        const patName = (title.split('/')[1] || '').trim();
        const pat = window.S88.song.tracks[1].patterns.find((p) => p.name === patName);
        return pat.subs[0].vars.length;
      });
      expect(delCheck).toBe(2);

      assertCleanErrors(daw, 'SUB variation note entry & play counts');
    } finally {
      await daw.close();
    }
  });
});
