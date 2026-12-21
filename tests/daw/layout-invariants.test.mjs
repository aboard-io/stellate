import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertCleanErrors,
  assertContained,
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

describe('Layer 1: Live-DOM Geometry & Layout Invariants', () => {
  it('boots cleanly with zero page/console errors and zero 404 requests', () => {
    assertCleanErrors(daw, 'initial boot');
  });

  it('aligns every timeline row body to the exact same left X coordinate (±1px)', async () => {
    const { page } = daw;
    const rows = await page.evaluate(() => {
      const sels = [
        '.row-ruler',
        '.row-scenes',
        '.row-chords',
        '.row-trans',
        '.row-genre-qual',
        '.row-track',
        '.raw-buses-row',
        '.raw-final-row',
        '.raw-repl-sys-row',
      ];
      const out = [];
      for (const s of sels) {
        for (const el of document.querySelectorAll(s)) {
          const body = el.querySelector('.lane-body');
          if (!body) continue;
          const r = body.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          out.push({ cls: el.className, left: r.left, width: r.width });
        }
      }
      return out;
    });

    expect(rows.length).toBeGreaterThanOrEqual(8);
    const refLeft = rows[0].left;
    for (const row of rows) {
      expect(
        Math.abs(row.left - refLeft),
        `row "${row.cls}" .lane-body left=${row.left} drifted from ${refLeft}`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('renders chord blocks without doubled interior vertical borders', async () => {
    const { page } = daw;
    const seams = await page.evaluate(() => {
      const blocks = [...document.querySelectorAll('.row-chords .chord-block')];
      if (!blocks.length) return { count: 0, firstLeft: 0, doubled: [] };
      const firstLeft = parseFloat(getComputedStyle(blocks[0]).borderLeftWidth) || 0;
      const doubled = [];
      for (let i = 0; i < blocks.length - 1; i++) {
        const a = blocks[i];
        const b = blocks[i + 1];
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        if (Math.abs(ra.right - rb.left) > 2) continue;
        const br = parseFloat(getComputedStyle(a).borderRightWidth) || 0;
        const bl = parseFloat(getComputedStyle(b).borderLeftWidth) || 0;
        if (br > 0 && bl > 0) {
          doubled.push({ idx: i, br, bl, x: rb.left });
        }
      }
      return { count: blocks.length, firstLeft, doubled };
    });

    expect(seams.count).toBeGreaterThan(0);
    expect(seams.firstLeft, 'first chord block should not double border with header').toBe(0);
    expect(seams.doubled, 'doubled borders between adjacent chord blocks').toEqual([]);
  });

  it('keeps Master EQ and Track EQ compact with minimal side margins', async () => {
    const { page } = daw;
    // Switch first melodic track (or track 1) to SND+MIX so a track EQ bay renders
    await page.locator('.row-track').nth(1).locator('button[title*="SND+MIX"], button[title*="Sound"], button[title*="sound"]').first().click();
    await waitFrames(page, 4);

    const eqMetrics = await page.evaluate(() => {
      const out = [];
      for (const bay of document.querySelectorAll('.raw-eq-bay')) {
        const svg = bay.querySelector('.raw-eq-svg');
        const br = bay.getBoundingClientRect();
        const sr = svg ? svg.getBoundingClientRect() : null;
        out.push({
          master: bay.classList.contains('master'),
          bayW: br.width,
          bayH: br.height,
          svgW: sr ? sr.width : 0,
          svgRatio: sr && br.width > 0 ? sr.width / br.width : 0,
        });
      }
      return out;
    });

    expect(eqMetrics.length).toBeGreaterThanOrEqual(1);
    for (const eq of eqMetrics) {
      const maxW = eq.master ? 260 : 250;
      expect(eq.bayW, `${eq.master ? 'Master' : 'Track'} EQ width`).toBeLessThanOrEqual(maxW);
      expect(eq.svgRatio, `${eq.master ? 'Master' : 'Track'} EQ SVG fill ratio`).toBeGreaterThanOrEqual(0.8);
    }

    // Restore track 1 back to Arrange
    await page.locator('.row-track').nth(1).locator('button[title*="ARR"], button[title*="Arrange"]').first().click();
    await waitFrames(page, 3);
  });

  it('renders interactive ADSR SVG (not 4 sliders), wave cube, and aligned OPS/LNE sub-lanes', async () => {
    const { page } = daw;
    const track = page.locator('.row-track').nth(1);
    await track.locator('button[title*="SND+MIX"], button[title*="Sound"]').first().click();
    await waitFrames(page, 4);

    const snd = await page.evaluate(() => {
      const r = document.querySelectorAll('.row-track')[1];
      const cubeBay = r?.querySelector('.raw-cube-bay')?.getBoundingClientRect();
      const cubeCvs = r?.querySelector('.p-cube-cvs')?.getBoundingClientRect();
      const adsr = r?.querySelector('.raw-adsr-svg');
      const adsrRect = adsr?.getBoundingClientRect();
      const vb = adsr ? (adsr.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number) : [];
      const adsrDistort = adsrRect && vb[2] && vb[3] && adsrRect.height > 0
        ? (adsrRect.width / adsrRect.height) / (vb[2] / vb[3])
        : 0;
      const cellW = r?.querySelector('.raw-inline-cell')?.getBoundingClientRect().width || 0;
      const slidersW = r?.querySelector('.raw-inline-sliders')?.getBoundingClientRect().width || 0;
      const envW = r?.querySelector('.raw-env-bay')?.getBoundingClientRect().width || 0;
      return {
        adsrSvg: r ? r.querySelectorAll('.raw-adsr-svg').length : 0,
        rangeInputs: r ? r.querySelectorAll('input[type="range"]').length : 0,
        cubeBay: r ? r.querySelectorAll('.raw-cube-bay').length : 0,
        lfoCanvases: r ? r.querySelectorAll('canvas').length : 0,
        cubeBayW: cubeBay ? cubeBay.width : 0,
        cubeRatio: cubeCvs && cubeCvs.height > 0 ? cubeCvs.width / cubeCvs.height : 0,
        adsrDistort,
        cellW,
        slidersW,
        envW,
      };
    });
    expect(snd.adsrSvg, 'ADSR should render as an SVG envelope').toBeGreaterThanOrEqual(1);
    expect(snd.rangeInputs, 'ADSR/controls should not use native range inputs').toBe(0);
    expect(snd.cubeBay, 'wave cube bay should render in SND+MIX').toBeGreaterThanOrEqual(1);
    expect(snd.lfoCanvases, 'track should render LFO canvases').toBeGreaterThanOrEqual(3);
    expect(snd.cubeBayW, 'wave cube bay must not be squeezed').toBeGreaterThanOrEqual(300);
    expect(snd.cubeRatio, 'wave cube canvas must stay roomy so 3D cube pane is square').toBeGreaterThanOrEqual(1.7);
    expect(snd.cubeRatio, 'wave cube canvas must not over-stretch horizontally').toBeLessThanOrEqual(2.5);
    expect(snd.adsrDistort, 'ADSR SVG must preserve viewBox aspect ratio (not stretched vertically)').toBeGreaterThanOrEqual(0.85);
    expect(snd.adsrDistort, 'ADSR SVG must preserve viewBox aspect ratio').toBeLessThanOrEqual(1.15);
    expect(snd.cellW, 'sound cell bay must not be squeezed').toBeGreaterThanOrEqual(170);
    expect(snd.slidersW, 'sound sliders bay must not be squeezed').toBeGreaterThanOrEqual(200);
    expect(snd.envW, 'envelope bay must not be squeezed').toBeGreaterThanOrEqual(235);

    // Switch track 1 to OPS and add a lane
    await track.locator('button[title*="OPS"], button[title*="Transform"]').first().click();
    await waitFrames(page, 3);
    const opsAddBtn = page.locator('.raw-sublane-add-row').first().locator('button').nth(1);
    if ((await opsAddBtn.count()) > 0) {
      await opsAddBtn.click();
      await waitFrames(page, 3);
    }

    // Switch track 1 to LNE and add CUTOFF lane
    await track.locator('button[title*="LNE"], button[title*="Automation"], button[title*="Lane"]').first().click();
    await waitFrames(page, 3);
    const lneAddBtn = page.locator('.raw-sublane-add-row button:has-text("CUTOFF")').first();
    if ((await lneAddBtn.count()) > 0) {
      await lneAddBtn.click();
      await waitFrames(page, 3);
    }

    const sublaneCheck = await page.evaluate(() => {
      const rulerBody = document.querySelector('.row-ruler .lane-body')?.getBoundingClientRect();
      const subs = [...document.querySelectorAll('.raw-sublane-row')].map((el) => {
        const b = el.querySelector('.lane-body')?.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        return { cls: el.className, height: r.height, left: b ? b.left : -1 };
      });
      return { rulerLeft: rulerBody ? rulerBody.left : -1, subs };
    });

    expect(sublaneCheck.subs.length).toBeGreaterThanOrEqual(1);
    for (const sl of sublaneCheck.subs) {
      expect(sl.height, `${sl.cls} height`).toBeGreaterThanOrEqual(40);
      expect(sl.height, `${sl.cls} height`).toBeLessThanOrEqual(96);
      expect(Math.abs(sl.left - sublaneCheck.rulerLeft), `${sl.cls} lane-body X`).toBeLessThanOrEqual(1);
    }

    // Restore track 1 to Arrange
    await track.locator('button[title*="ARR"], button[title*="Arrange"]').first().click();
    await waitFrames(page, 3);
  });

  it('keeps Circle of Fifths and Tonnetz strictly contained inside Chord Editor modal', async () => {
    const { page } = daw;
    await page.locator('.row-chords .chord-block').first().click();
    await page.waitForSelector('.cof-modal', { timeout: 8000 });
    await waitFrames(page, 4);

    // Check default view
    const checkContain = async (label) => {
      const res = await page.evaluate(() => {
        const modal = document.querySelector('.cof-modal')?.getBoundingClientRect();
        const items = [...document.querySelectorAll('#cof-wheel-mount svg, #cof-wheel-mount canvas, #cof-tonnetz-mount svg, #cof-tonnetz-mount canvas')]
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { id: el.parentElement?.id || el.tagName, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
          })
          .filter((x) => x.width > 0 && x.height > 0);
        return { modal, items };
      });
      expect(res.modal, `${label} modal`).toBeTruthy();
      expect(res.items.length, `${label} SVG/canvas count`).toBeGreaterThanOrEqual(1);
      for (const item of res.items) {
        assertContained(item, res.modal, `${label} ${item.id}`, 4);
      }
    };

    await checkContain('COF default');
    await page.locator('.cof-modal button:has-text("TONNETZ")').click();
    await waitFrames(page, 4);
    await checkContain('COF tonnetz');

    await page.keyboard.press('Escape');
    await waitFrames(page, 3);
  });

  it('opens Playable Piano Keyboard with proportional white/black keys', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="keyboard" i]').click();
    await page.waitForSelector('.raw-kbd-dock', { timeout: 6000 });
    await waitFrames(page, 3);

    const kbd = await page.evaluate(() => {
      const whites = [...document.querySelectorAll('.raw-kbd-dock .raw-kbd-key.w, .raw-kbd-dock button.white, .raw-kbd-dock .kbd-white, .raw-kbd-dock [data-key-type="w"]')];
      const blacks = [...document.querySelectorAll('.raw-kbd-dock .raw-kbd-key.b, .raw-kbd-dock button.black, .raw-kbd-dock .kbd-black, .raw-kbd-dock [data-key-type="b"]')];
      if (!whites.length || !blacks.length) {
        // Fallback: inspect all buttons inside piano bed
        const all = [...document.querySelectorAll('.raw-kbd-dock button[data-midi], .raw-kbd-dock .raw-kbd-keys button')];
        const ws = all.filter((el) => !el.className.includes('blk') && !el.className.includes('black'));
        const bs = all.filter((el) => el.className.includes('blk') || el.className.includes('black'));
        return {
          wCount: ws.length,
          bCount: bs.length,
          wW: ws[0]?.getBoundingClientRect().width || 0,
          bW: bs[0]?.getBoundingClientRect().width || 0,
        };
      }
      return {
        wCount: whites.length,
        bCount: blacks.length,
        wW: whites[0].getBoundingClientRect().width,
        bW: blacks[0].getBoundingClientRect().width,
      };
    });

    expect(kbd.wCount + kbd.bCount, 'piano should show at least 24 keys').toBeGreaterThanOrEqual(24);
    expect(kbd.wW).toBeGreaterThan(0);
    const ratio = kbd.bW / kbd.wW;
    expect(ratio, `black/white key ratio ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(0.45);
    expect(ratio, `black/white key ratio ${ratio.toFixed(2)}`).toBeLessThanOrEqual(0.78);

    await page.locator('header.raw-top button[title*="keyboard" i]').click();
    await waitFrames(page, 2);
  });

  it('keeps unused LFO canvases static when idle (zero unnecessary redraws)', async () => {
    const { page } = daw;
    const before = await page.evaluate(() => {
      const staticCanvases = [...document.querySelectorAll('canvas[data-lfo-static-sig]')];
      return {
        count: staticCanvases.length,
        sigs: staticCanvases.map((c, i) => ({ i, sig: c.getAttribute('data-lfo-static-sig'), data: c.toDataURL() })),
      };
    });

    expect(before.count, 'should have idle static LFO canvases').toBeGreaterThanOrEqual(1);
    await page.waitForTimeout(450);

    const after = await page.evaluate(() => {
      const staticCanvases = [...document.querySelectorAll('canvas[data-lfo-static-sig]')];
      return staticCanvases.map((c, i) => ({ i, sig: c.getAttribute('data-lfo-static-sig'), data: c.toDataURL() }));
    });

    expect(after.length).toBe(before.count);
    for (let i = 0; i < Math.min(before.sigs.length, 10); i++) {
      expect(after[i].data, `idle LFO canvas #${i} should not redraw`).toBe(before.sigs[i].data);
    }
  });

  it('maintains near-zero idle DOM mutations and pins sticky headers on horizontal scroll', async () => {
    const { page } = daw;
    await waitFrames(page, 4);
    const idleMutations = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let count = 0;
          const obs = new MutationObserver((ms) => {
            count += ms.length;
          });
          obs.observe(document.body, { attributes: true, childList: true, subtree: true });
          setTimeout(() => {
            obs.disconnect();
            resolve(count);
          }, 500);
        }),
    );
    expect(idleMutations, 'idle DOM mutations over 500ms should be near zero').toBeLessThanOrEqual(10);

    const scrollCheck = await page.evaluate(async () => {
      const wrap = document.querySelector('.arrange-wrap');
      if (!wrap) return null;
      wrap.scrollLeft = 2000;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const wr = wrap.getBoundingClientRect();
      const head = wrap.querySelector('.lane-head');
      const hr = head ? head.getBoundingClientRect() : null;
      wrap.scrollLeft = 0;
      await new Promise((r) => requestAnimationFrame(r));
      return { wrapLeft: wr.left, headLeft: hr ? hr.left : -999 };
    });
    expect(scrollCheck).toBeTruthy();
    expect(Math.abs(scrollCheck.headLeft - scrollCheck.wrapLeft), 'sticky lane-head stays pinned while scrolling right').toBeLessThanOrEqual(1.5);
    assertCleanErrors(daw, 'idle mutations & horizontal scroll');
  });

  it('keeps total DOM compact and patches refreshes in-place under 50ms', async () => {
    const { page } = daw;
    await waitFrames(page, 2);

    const domCount = await page.evaluate(() => document.querySelectorAll('*').length);
    expect(domCount, 'initial DOM node count should stay under 5,000').toBeLessThan(5000);

    const patchCheck = await page.evaluate(async () => {
      const wrap0 = document.querySelector('.arrange-wrap');
      const ruler0 = document.querySelector('.row-ruler');
      const btn = document.querySelector('.row-track[data-track="0"] .track-ms button');
      const t0 = performance.now();
      btn.click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const t1 = performance.now();
      const sameWrap = document.querySelector('.arrange-wrap') === wrap0;
      const sameRuler = document.querySelector('.row-ruler') === ruler0;
      // Restore mute state
      document.querySelector('.row-track[data-track="0"] .track-ms button').click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return { ms: +(t1 - t0).toFixed(1), sameWrap, sameRuler };
    });

    expect(patchCheck.sameWrap, '.arrange-wrap DOM node should be reused in-place').toBe(true);
    expect(patchCheck.sameRuler, '.row-ruler DOM node should be reused in-place').toBe(true);
    expect(patchCheck.ms, 'interactive refresh (mute toggle) should complete under 50ms').toBeLessThan(50);
    assertCleanErrors(daw, 'in-place DOM patch & perf gate');
  });

  it('aligns every cell, chord block, transition slot, clip preview, and sub-lane to ruler bars (<= 0.6px)', async () => {
    const { page } = daw;
    const assertAligned = async (label) => {
      const issues = await page.evaluate(() => {
        const rulerBars = [...document.querySelectorAll('.row-ruler .ruler-bar')].map((el) => {
          const r = el.getBoundingClientRect();
          return { l: r.left, r: r.right, w: r.width };
        });
        const barW = rulerBars[0]?.w || 112;
        const ref0 = rulerBars[0]?.l || 0;
        const totalRulerW = rulerBars.reduce((a, b) => a + b.w, 0);
        const bad = [];

        const checkSecList = (sel, name) => {
          let curBar = 0;
          document.querySelectorAll(sel).forEach((el, idx) => {
            const r = el.getBoundingClientRect();
            const expL = rulerBars[curBar]?.l;
            if (expL != null && Math.abs(r.left - expL) > 0.6) {
              bad.push(`${name}[${idx}] left=${r.left.toFixed(1)} vs bar[${curBar}]=${expL.toFixed(1)}`);
            }
            const span = Math.max(1, Math.round(r.width / barW));
            const expR = rulerBars[curBar + span - 1]?.r;
            if (expR != null && Math.abs(r.right - expR) > 0.6) {
              bad.push(`${name}[${idx}] right=${r.right.toFixed(1)} vs barEnd=${expR.toFixed(1)}`);
            }
            curBar += span;
          });
        };

        checkSecList('.row-scenes .scene-block', 'scene');
        checkSecList('.row-chords .chord-sec', 'chord-sec');
        checkSecList('.row-trans .raw-trans-sec', 'trans-sec');
        checkSecList('.row-track[data-track="0"] .track-cell', 'track0-cell');

        // Every chord block starting on a bar boundary must align to <= 0.6px
        document.querySelectorAll('.row-chords .chord-block.bar-start').forEach((el, i) => {
          const r = el.getBoundingClientRect();
          const bIdx = Math.round((r.left - ref0) / barW);
          const expL = rulerBars[bIdx]?.l;
          if (expL != null && Math.abs(r.left - expL) > 0.6) {
            bad.push(`chord-block.bar-start[${i}] left=${r.left.toFixed(1)} vs bar[${bIdx}]=${expL.toFixed(1)}`);
          }
        });

        // Every trans-bar and trans-slot must align cleanly to ruler bars
        document.querySelectorAll('.row-trans .raw-trans-bar, .row-trans .raw-trans-slot').forEach((el, i) => {
          const r = el.getBoundingClientRect();
          const bIdx = Math.round((r.left - ref0) / barW);
          const expL = rulerBars[bIdx]?.l;
          if (expL != null && Math.abs(r.left - expL) > 0.6) {
            bad.push(`trans-sub[${i}] left=${r.left.toFixed(1)} vs bar[${bIdx}]=${expL.toFixed(1)}`);
          }
          if (Math.abs(r.width - barW) > 0.6) {
            bad.push(`trans-sub[${i}] w=${r.width.toFixed(1)} vs barW=${barW.toFixed(1)}`);
          }
        });

        // Clip boxes & clip-roll SVGs must fill exact track-cell width (zero 2px shrink)
        document.querySelectorAll('.row-track .track-cell').forEach((tc, i) => {
          if (i >= 12) return;
          const tr = tc.getBoundingClientRect();
          const cb = tc.querySelector('.clip-box');
          if (cb) {
            const cr = cb.getBoundingClientRect();
            if (Math.abs(cr.width - tr.width) > 0.6) {
              bad.push(`clip-box[${i}] w=${cr.width.toFixed(1)} vs cell w=${tr.width.toFixed(1)}`);
            }
          }
          const svg = tc.querySelector('svg.raw-clip-roll-svg');
          if (svg) {
            const sr = svg.getBoundingClientRect();
            if (Math.abs(sr.width - tr.width) > 0.6) {
              bad.push(`clip-roll-svg[${i}] w=${sr.width.toFixed(1)} vs cell w=${tr.width.toFixed(1)}`);
            }
          }
        });

        // OPS lane segments and inner SVGs must match section block width exactly
        const sceneRects = [...document.querySelectorAll('.row-scenes .scene-block')].map((s) => s.getBoundingClientRect());
        document.querySelectorAll('.row-op-lane').forEach((row, ri) => {
          row.querySelectorAll('.op-lane-seg').forEach((seg, si) => {
            const sr = seg.getBoundingClientRect();
            const sc = sceneRects[si];
            if (sc && (Math.abs(sr.left - sc.left) > 0.6 || Math.abs(sr.width - sc.width) > 0.6)) {
              bad.push(`op-lane[${ri}].seg[${si}] [${sr.left.toFixed(1)}, w=${sr.width.toFixed(1)}] vs scene [${sc.left.toFixed(1)}, w=${sc.width.toFixed(1)}]`);
            }
            const svg = seg.querySelector('svg');
            if (svg && Math.abs(svg.getBoundingClientRect().width - sr.width) > 0.6) {
              bad.push(`op-lane[${ri}].svg[${si}] w=${svg.getBoundingClientRect().width.toFixed(1)} vs seg w=${sr.width.toFixed(1)}`);
            }
          });
        });

        // Genre-qual SVG & automation SVGs must span exact ruler width
        const gq = document.querySelector('#genre-qual-svg');
        if (gq) {
          const gr = gq.getBoundingClientRect();
          if (Math.abs(gr.left - ref0) > 0.6 || Math.abs(gr.width - totalRulerW) > 1.0) {
            bad.push(`genre-qual-svg [${gr.left.toFixed(1)}, w=${gr.width.toFixed(1)}] vs ruler [${ref0.toFixed(1)}, w=${totalRulerW.toFixed(1)}]`);
          }
        }
        document.querySelectorAll('.raw-auto-svg').forEach((svg, i) => {
          const ar = svg.getBoundingClientRect();
          if (Math.abs(ar.left - ref0) > 0.6 || Math.abs(ar.width - totalRulerW) > 1.0) {
            bad.push(`auto-svg[${i}] [${ar.left.toFixed(1)}, w=${ar.width.toFixed(1)}] vs ruler [${ref0.toFixed(1)}, w=${totalRulerW.toFixed(1)}]`);
          }
        });
        return bad;
      });
      expect(issues, `${label} alignment issues`).toEqual([]);
    };

    // Default mode with OPS & LNE sub-lanes visible
    await page.locator('.row-track').nth(1).locator('button[title*="OPS"], button[title*="Transform"]').first().click();
    await waitFrames(page, 3);
    const stepBtn = page.locator('.raw-sublane-add-row button:has-text("STEP")').first();
    if ((await stepBtn.count()) > 0) await stepBtn.click();
    await page.locator('.row-track').nth(2).locator('button[title*="LNE"], button[title*="Automation"]').first().click();
    await waitFrames(page, 3);
    const cutBtn = page.locator('.raw-sublane-add-row button:has-text("CUTOFF")').first();
    if ((await cutBtn.count()) > 0) await cutBtn.click();
    await waitFrames(page, 4);
    await assertAligned('default 112px + OPS + LNE');

    // STAFF mode (240px/bar)
    await page.locator('header.raw-top button:has-text("STAFF")').click();
    await waitFrames(page, 5);
    await assertAligned('STAFF 240px');
    await page.locator('header.raw-top button:has-text("STAFF")').click();
    await waitFrames(page, 4);

    // Resized Section 0 (3 bars)
    await page.evaluate(() => {
      window.S88Doc.dispatch([window.S88Ops.set(['sections', 0, 'bars'], 3)], { label: 'TEST ALIGN 3 BARS' });
    });
    await waitFrames(page, 4);
    await assertAligned('resized sec0 3 bars');

    // Restore section 0 & track views
    await page.evaluate(() => { window.S88Doc.undo(); });
    await page.locator('.row-track').nth(1).locator('button[title*="ARR"], button[title*="Arrange"]').first().click();
    await page.locator('.row-track').nth(2).locator('button[title*="ARR"], button[title*="Arrange"]').first().click();
    await waitFrames(page, 3);
    assertCleanErrors(daw, 'cell alignment invariant');
  });

  it('keeps icons colorful and default-view slider density restrained', async () => {
    const { page } = daw;
    const stats = await page.evaluate(() => {
      const app = document.querySelector('#app');
      const sliders = app ? app.querySelectorAll('.p-slider').length : 0;
      const icons = app ? app.querySelectorAll('svg.p-ico').length : 0;
      let coloredIcons = 0;
      if (app) {
        for (const svg of app.querySelectorAll('svg.p-ico')) {
          const colored = [...svg.querySelectorAll('[fill],[stroke]')].some((el) => {
            const f = el.getAttribute('fill');
            const st = el.getAttribute('stroke');
            return (f && f.startsWith('#') && f !== '#111111' && f !== '#FFFFFF')
              || (st && st.startsWith('#') && st !== '#111111' && st !== '#FFFFFF');
          });
          if (colored) coloredIcons += 1;
        }
      }
      return { sliders, icons, coloredIcons };
    });

    expect(stats.icons, 'default view should render icons').toBeGreaterThanOrEqual(80);
    expect(stats.coloredIcons, 'icons should use multi-tone flat colors').toBeGreaterThanOrEqual(80);
    expect(stats.sliders, 'default view should keep slider density under 55').toBeLessThan(55);
  });

  it('stacks non-arrangement rows above the playhead and arrangement rows below it', async () => {
    const { page } = daw;
    await page.locator('.row-ruler .ruler-bar').nth(1).click();
    await page.locator('.row-track').nth(1).locator('button[title*="SND+MIX"], button[title*="Sound"], button[title*="sound"]').first().click();
    await waitFrames(page, 4);

    const check = await page.evaluate(() => {
      const ph = document.querySelector('#playhead');
      const phZ = ph ? parseFloat(getComputedStyle(ph).zIndex) : NaN;
      const arrSels = [
        '.row-ruler',
        '.row-scenes',
        '.row-chords',
        '.row-trans',
        '.row-genre-qual',
        '.row-video',
        '.row-track.mode-arrange',
      ];
      const nonArrSels = [
        '.row-track.mode-sound',
        '.raw-buses-row',
        '.raw-fx-row',
        '.raw-final-row',
      ];
      const arrBad = [];
      for (const s of arrSels) {
        for (const el of document.querySelectorAll(s)) {
          const z = getComputedStyle(el).zIndex;
          if (z !== 'auto' && Number(z) >= phZ) {
            arrBad.push({ sel: s, cls: el.className, z });
          }
        }
      }
      const nonArr = [];
      for (const s of nonArrSels) {
        for (const el of document.querySelectorAll(s)) {
          const cs = getComputedStyle(el);
          nonArr.push({
            sel: s,
            position: cs.position,
            zIndex: cs.zIndex,
            bg: cs.backgroundColor,
          });
        }
      }
      return { phZ, phVisible: ph ? getComputedStyle(ph).display !== 'none' : false, arrBad, nonArr };
    });

    expect(check.phVisible, 'playhead should be visible after clicking ruler bar 2').toBe(true);
    expect(Number.isFinite(check.phZ), 'playhead should have numeric z-index').toBe(true);
    expect(check.arrBad, 'arrangement rows should not sit above playhead').toEqual([]);
    expect(check.nonArr.length, 'should inspect all non-arrangement row types').toBeGreaterThanOrEqual(4);
    for (const row of check.nonArr) {
      expect(row.position, `${row.sel} should be positioned`).not.toBe('static');
      expect(Number(row.zIndex), `${row.sel} z-index should exceed playhead z-index`).toBeGreaterThan(check.phZ);
      expect(row.bg, `${row.sel} background should be opaque`).not.toBe('rgba(0, 0, 0, 0)');
      expect(row.bg, `${row.sel} background should not be transparent`).not.toBe('transparent');
    }

    await page.locator('.row-track').nth(1).locator('button[title*="ARR"], button[title*="Arrange"]').first().click();
    await waitFrames(page, 3);
  });
});
