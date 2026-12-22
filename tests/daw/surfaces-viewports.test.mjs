import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  assertCleanErrors,
  closeBrowser,
  openDaw,
  waitFrames,
} from './harness.mjs';

describe('Layer 3: Surface Contracts & Multi-Viewport Sweep', () => {
  let daw;

  beforeAll(async () => {
    daw = await openDaw({ viewport: { width: 1280, height: 800 } });
  });

  afterAll(async () => {
    if (daw) await daw.close();
    await closeBrowser();
  });

  it('renders real interactive UI (no HTML dumps, no raw JSON) across SYS → MODULES', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="Unified SPL IDE"]').click();
    await page.waitForSelector('#sys-modules-stage', { timeout: 8000 });
    await waitFrames(page, 5);

    const stage = page.locator('#sys-modules-stage');
    const txt = await stage.innerText();
    expect(txt.length).toBeGreaterThan(20);
    expect(txt).not.toMatch(/<!DOCTYPE|<html/i);

    const tabs = ['STUDIOS', 'LEARN', 'MANUAL', 'GENRES'];
    for (const name of tabs) {
      const btn = stage.locator(`button:has-text("${name}")`).first();
      if ((await btn.count()) === 0) continue;
      await btn.click();
      await waitFrames(page, 5);
      const inner = await stage.innerText();
      expect(inner, `${name} tab should not show raw HTML`).not.toMatch(/<!DOCTYPE|<html/i);
      const braceRatio = (inner.match(/[{}"]/g) || []).length / Math.max(1, inner.length);
      expect(braceRatio, `${name} tab should not dump raw JSON`).toBeLessThan(0.15);
      const interactiveCount = await stage.locator('button, input, select, canvas, svg').count();
      expect(interactiveCount, `${name} tab should render interactive UI`).toBeGreaterThan(0);
    }

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'SYS MODULES');
  });

  it('embeds the live Component Library inside SYS → COMPONENTS and launches from SYS → MODULES', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="Unified SPL IDE"]').click();
    await page.waitForSelector('.sys-drawer-bar', { timeout: 8000 });
    await waitFrames(page, 4);

    // 1. All 3 SYS tabs exist
    const barTxt = await page.locator('.sys-drawer-bar').innerText();
    expect(barTxt).toContain('MODULES');
    expect(barTxt).toContain('SYSTEM');
    expect(barTxt).toContain('COMPONENTS');

    // 2. COMPONENT LIBRARY appears in SYS → MODULES (STUDIOS & LABS) and double-clicking launches SYS → COMPONENTS
    const studiosBtn = page.locator('#sys-modules-stage button:has-text("STUDIOS")').first();
    if ((await studiosBtn.count()) > 0) {
      await studiosBtn.click();
      await waitFrames(page, 3);
    }
    const compItem = page.locator('#sys-modules-stage :text("COMPONENT LIBRARY")').first();
    expect(await compItem.count(), 'COMPONENT LIBRARY should be listed in SYS → MODULES').toBeGreaterThanOrEqual(1);
    await compItem.dblclick();
    await page.waitForSelector('#sys-components-frame', { timeout: 8000 });
    await waitFrames(page, 4);

    // 3. Embedded iframe loads cleanly with all 13 sections, 33 icons, 8 FX units, no OPEN DAW link
    const frame = page.frameLocator('#sys-components-frame');
    await frame.locator('.cl-section').first().waitFor({ timeout: 10000 });
    await waitFrames(page, 4);

    expect(await frame.locator('.cl-section').count()).toBe(14);
    expect(await frame.locator('.cl-icon-tile').count()).toBe(33);
    expect(await frame.locator('.cl-fx-grid .p-fx-unit').count()).toBe(8);
    expect(await frame.locator('.cl-hw-card').count(), 'Section 14 should showcase all 6 adaptive device skins').toBe(6);
    expect(await frame.locator('#sec-hardware .hw-knob').count()).toBeGreaterThanOrEqual(24);
    expect(await frame.locator('#sec-hardware .hw-toggle').count()).toBeGreaterThanOrEqual(12);
    expect(await frame.locator('#sec-hardware .hw-spin-leds').count(), 'Section 14 should showcase <=4-option LED spinners').toBeGreaterThanOrEqual(6);
    expect(await frame.locator('#sec-hardware .hw-spin-readout').count(), 'Section 14 should showcase >4-option readout spinners').toBeGreaterThanOrEqual(6);
    expect(await frame.locator('.cl-open-daw').count(), 'embed mode should omit OPEN DAW link').toBe(0);

    // Tap few-option LED spinner (LP -> BP) and many-option readout spinner (JUST MAJ -> JUST MIN 4/5)
    const ledSpin = frame.locator('#sec-hardware .cl-hw-card').first().locator('.hw-spin-leds').first();
    expect(await ledSpin.locator('.hw-spin-opt.is-active .hw-spin-opt-txt').innerText()).toBe('LP');
    await ledSpin.click();
    expect(await ledSpin.locator('.hw-spin-opt.is-active .hw-spin-opt-txt').innerText()).toBe('BP');

    const readSpin = frame.locator('#sec-hardware .cl-hw-card').first().locator('.hw-spin-readout').first();
    expect(await readSpin.locator('.hw-spin-val').innerText()).toBe('JUST MAJ');
    await readSpin.click();
    expect(await readSpin.locator('.hw-spin-val').innerText()).toBe('JUST MIN');
    expect(await readSpin.locator('.hw-spin-idx').innerText()).toBe('4/5');

    // Ensure Wavecube, LFO, and scope canvases match their CSS box aspect ratio & >=1x resolution
    const canvasAudit = await page.evaluate(() => {
      const iframe = document.getElementById('sys-components-frame');
      const doc = iframe && iframe.contentDocument;
      if (!doc) return { ok: false, reason: 'missing iframe contentDocument', items: [] };
      const sels = [
        '#sec-cube-adsr .p-cube-cvs',
        '#sec-cube-adsr .cl-cube-wave-cvs',
        '#sec-lfo-meters .raw-lfo-cvs',
        '#sec-lfo-meters .cl-lfo-preview-cvs',
        '#cl-scope-cvs',
      ];
      const items = [];
      for (const sel of sels) {
        const nodes = doc.querySelectorAll(sel);
        for (const cvs of nodes) {
          const r = cvs.getBoundingClientRect();
          const cssRatio = r.width / Math.max(1, r.height);
          const bufRatio = cvs.width / Math.max(1, cvs.height);
          const ratioErr = Math.abs(bufRatio - cssRatio) / Math.max(0.001, cssRatio);
          items.push({ sel, w: r.width, h: r.height, bw: cvs.width, bh: cvs.height, ratioErr });
        }
      }
      return { ok: true, items };
    });
    expect(canvasAudit.ok, canvasAudit.reason || '').toBe(true);
    expect(canvasAudit.items.length).toBeGreaterThanOrEqual(7);
    for (const c of canvasAudit.items) {
      expect(c.w, `${c.sel} CSS width`).toBeGreaterThan(20);
      expect(c.h, `${c.sel} CSS height`).toBeGreaterThan(14);
      expect(c.bw, `${c.sel} backing width >= CSS width`).toBeGreaterThanOrEqual(Math.floor(c.w));
      expect(c.ratioErr, `${c.sel} aspect ratio mismatch`).toBeLessThan(0.03);
    }

    // Ensure SVG graph handles in ADSR, EQ, and Composite Automation are strictly circular (not ovals)
    const circleAudit = await page.evaluate(() => {
      const iframe = document.getElementById('sys-components-frame');
      const doc = iframe && iframe.contentDocument;
      if (!doc) return { ok: false, reason: 'missing iframe contentDocument', items: [] };
      const sels = [
        '#sec-cube-adsr .cl-adsr-svg circle',
        '#sec-eq .raw-eq-svg circle',
        '#sec-composite .cl-auto-svg circle',
      ];
      const items = [];
      for (const sel of sels) {
        for (const circ of doc.querySelectorAll(sel)) {
          const r = circ.getBoundingClientRect();
          items.push({ sel, w: r.width, h: r.height, diff: Math.abs(r.width - r.height) });
        }
      }
      return { ok: true, items };
    });
    expect(circleAudit.ok, circleAudit.reason || '').toBe(true);
    expect(circleAudit.items.length).toBeGreaterThanOrEqual(12);
    for (const h of circleAudit.items) {
      expect(h.w, `${h.sel} width`).toBeGreaterThan(8);
      expect(h.h, `${h.sel} height`).toBeGreaterThan(8);
      expect(h.diff, `${h.sel} circularity (${h.w.toFixed(1)}x${h.h.toFixed(1)})`).toBeLessThanOrEqual(0.75);
    }

    // Verify default 1px outer & inner border tokens inside Component Library
    const borderTokens = await page.evaluate(() => {
      const iframe = document.getElementById('sys-components-frame');
      const doc = iframe && iframe.contentDocument;
      if (!doc) return null;
      const cs = iframe.contentWindow.getComputedStyle(doc.documentElement);
      return { outer: cs.getPropertyValue('--bw-outer').trim(), inner: cs.getPropertyValue('--bw-inner').trim() };
    });
    expect(borderTokens).toEqual({ outer: '1px', inner: '1px' });

    // Verify scale-adaptive optical icon tiers: sm simplifies dense geometry, lg thins viewBox stroke-width
    await frame.locator('#sec-icons button[title="14px"]').click();
    await waitFrames(page, 2);
    const smIcons = await page.evaluate(() => {
      const doc = document.getElementById('sys-components-frame').contentDocument;
      const getInfo = nm => {
        const svg = doc.querySelector(`#sec-icons .cl-icon-tile[title*='p_icon("${nm}"'] svg.p-ico`);
        const firstStroke = svg && svg.querySelector('[stroke-width]');
        return {
          tier: svg ? svg.getAttribute('data-ico-tier') : null,
          children: svg ? svg.children.length : 0,
          sw: firstStroke ? parseFloat(firstStroke.getAttribute('stroke-width')) : NaN,
        };
      };
      return { score: getInfo('score'), keys: getInfo('keys'), browser: getInfo('browser'), play: getInfo('play') };
    });
    await frame.locator('#sec-icons button[title="32px"]').click();
    await waitFrames(page, 2);
    const lgIcons = await page.evaluate(() => {
      const doc = document.getElementById('sys-components-frame').contentDocument;
      const getInfo = nm => {
        const svg = doc.querySelector(`#sec-icons .cl-icon-tile[title*='p_icon("${nm}"'] svg.p-ico`);
        const firstStroke = svg && svg.querySelector('[stroke-width]');
        return {
          tier: svg ? svg.getAttribute('data-ico-tier') : null,
          children: svg ? svg.children.length : 0,
          sw: firstStroke ? parseFloat(firstStroke.getAttribute('stroke-width')) : NaN,
        };
      };
      return { score: getInfo('score'), keys: getInfo('keys'), browser: getInfo('browser'), play: getInfo('play') };
    });
    expect(smIcons.score.tier).toBe('sm');
    expect(lgIcons.score.tier).toBe('lg');
    expect(lgIcons.play.sw, 'large icon viewBox stroke-width should be optically leaner than small').toBeLessThan(smIcons.play.sw);
    expect(smIcons.score.children, 'score icon should simplify at sm tier').toBeLessThan(lgIcons.score.children);
    expect(smIcons.keys.children, 'keys icon should simplify at sm tier').toBeLessThan(lgIcons.keys.children);
    expect(smIcons.browser.children, 'browser icon should simplify at sm tier').toBeLessThan(lgIcons.browser.children);

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'SYS COMPONENTS');
  });

  it('renders SCORE drawer with engraved notation SVG', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="Full Score"]').click();
    await page.waitForSelector('.raw-drawer', { timeout: 8000 });
    await waitFrames(page, 8);

    const drawerText = await page.locator('.raw-drawer').innerText();
    expect(drawerText).not.toMatch(/<!DOCTYPE/i);
    const svgCount = await page.locator('.raw-drawer svg').count();
    expect(svgCount, 'SCORE drawer should render SVG notation').toBeGreaterThan(0);

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'SCORE drawer');
  });

  it('opens CPU & Silicon Monitor with live metrics', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[aria-label="CPU & Silicon monitor"]').click();
    await page.waitForSelector('.cpu-modal', { timeout: 8000 });
    await waitFrames(page, 4);

    const content = await page.locator('.cpu-modal').innerText();
    expect(content.length).toBeGreaterThan(10);
    const visuals = await page.locator('.cpu-modal svg, .cpu-modal canvas, .cpu-modal .cpu-meter, .cpu-modal .raw-meter').count();
    expect(visuals, 'CPU modal should render meters/visuals').toBeGreaterThan(0);

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
  });

  it('opens Scala & alternate tunings lab and switches tuning', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[data-raw-menu="key_scale"]').click();
    await waitFrames(page, 3);
    await page.getByText(/Tuning & Scala Lab/i).first().click();
    await waitFrames(page, 4);

    await page.waitForSelector('.tuning-modal', { timeout: 8000 });
    const modal = page.locator('.tuning-modal');
    const justBtn = modal.getByRole('button', { name: /\bJUST\b/i }).first();
    expect(await justBtn.count(), 'Tuning Lab should expose JUST tuning option').toBeGreaterThanOrEqual(1);
    await justBtn.click();
    await waitFrames(page, 3);
    const tName = await page.evaluate(() => String(window.S88.song.tuning?.name || '').toUpperCase());
    expect(tName).toContain('JUST');
    // Restore EQUAL
    const eqBtn = modal.getByRole('button', { name: /RESET EQUAL/i }).first();
    if ((await eqBtn.count()) > 0) await eqBtn.click();
    await waitFrames(page, 2);

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
  });

  it('renders BUSES row with FX and mix controls', async () => {
    const { page } = daw;
    const busesRow = page.locator('.raw-buses-row');
    expect(await busesRow.count()).toBe(1);
    await busesRow.scrollIntoViewIfNeeded();
    const controls = await busesRow.locator('button, .info-slider, canvas').count();
    expect(controls, 'BUSES row should expose FX and mix controls').toBeGreaterThanOrEqual(4);
  });

  it('switches to Obsidian dark theme with dark slider tracks, dark dividers, and visible Bauhaus icons', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="Adjust core component styles"]').click();
    await page.waitForSelector('.raw-style-modal', { timeout: 6000 });
    await waitFrames(page, 3);

    await page.locator('.raw-style-modal button:has-text("OBSIDIAN")').click();
    await waitFrames(page, 4);

    const check = await page.evaluate(() => {
      const theme = document.documentElement.getAttribute('data-theme');
      const parseRgb = (str) => {
        const m = String(str || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
      };
      const lum = (rgb) => (rgb ? (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 : 1);

      const slider = document.querySelector('.p-slider, .isl');
      const sliderBg = slider ? getComputedStyle(slider).backgroundColor : '';
      const sliderLum = lum(parseRgb(sliderBg));

      const segBtn = document.querySelector('.raw-all-seg .p-btn, .raw-mode-seg .p-btn, .track-ms .p-btn');
      const segBorderRight = segBtn ? getComputedStyle(segBtn).borderRightColor : '';
      const segLum = lum(parseRgb(segBorderRight));

      const modalIcons = document.querySelectorAll('.raw-style-modal :is(.p-ico, .dg-pic)').length;
      const strokeEl = document.querySelector('.p-btn:not(.active) .p-ico [stroke="#111111"]');
      const iconStroke = strokeEl ? getComputedStyle(strokeEl).stroke : '';

      return { theme, sliderBg, sliderLum, segBorderRight, segLum, modalIcons, iconStroke };
    });

    expect(check.theme).toBe('obsidian');
    expect(check.sliderLum, `slider track in Obsidian should be dark, got ${check.sliderBg}`).toBeLessThan(0.18);
    expect(check.segLum, `segment divider in Obsidian should be dark, got ${check.segBorderRight}`).toBeLessThan(0.25);
    expect(check.modalIcons, 'style modal should render colored Bauhaus icons').toBeGreaterThanOrEqual(4);
    expect(check.iconStroke, 'Bauhaus dark outlines should lighten in Obsidian').toContain('228, 230, 236');

    // Restore Paper theme and close modal
    await page.locator('.raw-style-modal button:has-text("PAPER")').click();
    await waitFrames(page, 2);
    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'Obsidian theme');
  });

  it('reveals .scene-meta on touch tap and keeps REPL / Final Mix bounded at 390x844', async () => {
    const mobDaw = await openDaw({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    try {
      const { page } = mobDaw;
      const count = await page.locator('.scene-block[data-sec]').count();
      expect(count).toBeGreaterThan(0);

      const targetIdx = count > 1 ? 1 : 0;
      const blk = page.locator(`.scene-block[data-sec="${targetIdx}"]`);
      await blk.scrollIntoViewIfNeeded();
      await blk.tap();
      await waitFrames(page, 3);

      const sceneCheck = await page.evaluate((idx) => {
        const el = document.querySelector(`.scene-block[data-sec="${idx}"]`);
        const meta = el?.querySelector('.scene-meta');
        const ms = meta ? getComputedStyle(meta) : null;
        return {
          selected: el?.classList.contains('selected') || false,
          opacity: ms?.opacity || '0',
          pointerEvents: ms?.pointerEvents || 'none',
        };
      }, targetIdx);
      expect(sceneCheck.selected, 'tapping a scene block should select it').toBe(true);
      expect(sceneCheck.opacity, 'selected scene should reveal .scene-meta on mobile').toBe('1');
      expect(sceneCheck.pointerEvents, '.scene-meta should accept touch taps when selected').toBe('auto');

      const bounds = await page.evaluate(() => {
        const vw = window.innerWidth;
        const repl = document.querySelector('.raw-repl-sys-row');
        const finalDesk = document.querySelector('.raw-final-desk');
        const rr = repl ? repl.getBoundingClientRect() : null;
        const fr = finalDesk ? finalDesk.getBoundingClientRect() : null;
        return {
          vw,
          docScrollW: document.documentElement.scrollWidth,
          replRight: rr ? rr.right : 0,
          finalRight: fr ? fr.right : 0,
        };
      });
      expect(bounds.docScrollW, 'mobile doc must not horizontally overflow').toBeLessThanOrEqual(bounds.vw + 2);
      if (bounds.replRight > 0) {
        expect(bounds.replRight, 'REPL row should fit within 390px viewport').toBeLessThanOrEqual(bounds.vw + 2);
      }
      if (bounds.finalRight > 0) {
        expect(bounds.finalRight, 'Final Mix desk container should fit within 390px viewport').toBeLessThanOrEqual(bounds.vw + 2);
      }
      assertCleanErrors(mobDaw, 'mobile 390x844 touch ergonomics');
    } finally {
      await mobDaw.close();
    }
  });

  it.each([
    [390, 844, true],
    [768, 1024, true],
    [1280, 800, false],
    [1920, 1080, false],
  ])('loads cleanly without page horizontal overflow at %ix%i', async (width, height, isMobile) => {
    const vpDaw = await openDaw({
      viewport: { width, height },
      isMobile,
      hasTouch: isMobile,
    });
    try {
      const overflow = await vpDaw.page.evaluate(() => ({
        docScrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
      }));
      expect(
        overflow.docScrollW,
        `document horizontal overflow at ${width}x${height}`,
      ).toBeLessThanOrEqual(overflow.innerW + 2);

      if (width === 390) {
        const beforeHeadW = await vpDaw.page.evaluate(() => {
          const h = document.querySelector('.row-track .lane-head-card, .row-track .track-head, .row-track > :first-child');
          return h ? h.getBoundingClientRect().width : 0;
        });
        await vpDaw.page.evaluate(() => {
          const w = document.querySelector('.arrange-wrap');
          if (w) w.scrollLeft = 240;
        });
        await waitFrames(vpDaw.page, 4);
        const afterHeadW = await vpDaw.page.evaluate(() => {
          const h = document.querySelector('.row-track .lane-head-card, .row-track .track-head, .row-track > :first-child');
          return h ? h.getBoundingClientRect().width : 0;
        });
        expect(afterHeadW, 'phone track headers should shrink or stay compact on scroll').toBeLessThanOrEqual(beforeHeadW + 1);
      }

      assertCleanErrors(vpDaw, `viewport ${width}x${height}`);
    } finally {
      await vpDaw.close();
    }
  });

  it('mounts STELLATE RACK (Eurorack) in SYS → RACK with colorways, cables, flip, and add module', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="Unified SPL IDE"]').click();
    await page.waitForSelector('.sys-drawer-bar', { timeout: 8000 });
    await waitFrames(page, 3);

    // Ensure RACK tab exists alongside MODULES | SYSTEM | COMPONENTS
    const barTxt = await page.locator('.sys-drawer-bar').innerText();
    expect(barTxt).toContain('RACK');

    // Switch to MODULES tab and launch STELLATE RACK from listing
    await page.locator('.sys-drawer-bar button:has-text("MODULES")').click();
    await page.waitForSelector('#sys-modules-stage', { timeout: 8000 });
    await waitFrames(page, 3);
    const studiosBtn = page.locator('#sys-modules-stage button:has-text("STUDIOS")').first();
    if ((await studiosBtn.count()) > 0) {
      await studiosBtn.click();
      await waitFrames(page, 3);
    }
    const rackEntry = page.locator('#sys-modules-stage :text("STELLATE RACK")').first();
    expect(await rackEntry.count(), 'STELLATE RACK should appear in SYS → MODULES').toBeGreaterThanOrEqual(1);
    await rackEntry.dblclick();
    await page.waitForSelector('.sys-eurorack-stage .er-module', { timeout: 8000 });
    await waitFrames(page, 5);

    const init = await page.evaluate(() => {
      const mods = [...document.querySelectorAll('.er-module')];
      const names = mods.map((m) => m.querySelector('.er-mod-name')?.textContent?.trim());
      const bgs = new Set(mods.map((m) => getComputedStyle(m).backgroundColor));
      const cables = document.querySelectorAll('#er-cable-svg .er-cable-path').length;
      const ranges = document.querySelectorAll('.sys-eurorack-stage input[type="range"]').length;
      const knobSkins = new Set([...document.querySelectorAll('.sys-eurorack-stage .hw-knob')].map((k) => k.dataset.hwSkin));
      const toggles = document.querySelectorAll('.sys-eurorack-stage .hw-toggle').length;
      const innerEl = document.querySelector('.er-rack-inner');
      const rackWidth = innerEl ? innerEl.getBoundingClientRect().width : 0;
      const patchBtnTxt = document.querySelector('[data-er-act="patch_list"]')?.textContent?.trim() || '';
      return { names, distinctColors: bgs.size, cables, ranges, knobSkins: [...knobSkins], toggles, rackWidth, patchBtnTxt };
    });
    expect(init.names).toEqual(['S88-MASTER', 'DRUM-88', 'POLY-SUB 88', 'MONO-32']);
    expect(init.distinctColors).toBeGreaterThanOrEqual(4);
    expect(init.rackWidth, 'Eurorack chassis should stay compact (<= 840px wide)').toBeGreaterThan(300);
    expect(init.rackWidth, 'Eurorack chassis should stay compact (<= 840px wide)').toBeLessThanOrEqual(840);
    expect(init.cables, 'cables default OFF to avoid visual spaghetti').toBe(0);
    expect(init.patchBtnTxt).toBe('LIST (6)');
    expect(init.ranges).toBe(0);
    expect(init.knobSkins.length, 'each module should render its own adapted knob skin').toBeGreaterThanOrEqual(4);
    expect(init.toggles, 'rack should render mechanical toggle switches').toBeGreaterThanOrEqual(5);

    // Toggling CABLES ON reveals the 6 catenary SVG paths; OFF hides them again
    await page.locator('[data-er-act="toggle_cables"]').click();
    await waitFrames(page, 3);
    expect(await page.locator('#er-cable-svg .er-cable-path').count()).toBeGreaterThanOrEqual(6);
    await page.locator('[data-er-act="toggle_cables"]').click();
    await waitFrames(page, 2);
    expect(await page.locator('#er-cable-svg .er-cable-path').count()).toBe(0);

    // Drag a rotary knob upward and verify aria-valuenow + rotor angle update
    const firstKnob = page.locator('.er-mod-dfam .hw-knob[data-er-param="cutoff"]').first();
    const kBefore = Number(await firstKnob.getAttribute('aria-valuenow'));
    const kBox = await firstKnob.boundingBox();
    await page.mouse.move(kBox.x + kBox.width / 2, kBox.y + kBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(kBox.x + kBox.width / 2, kBox.y + kBox.height / 2 - 40, { steps: 4 });
    await page.mouse.up();
    await waitFrames(page, 2);
    expect(Number(await firstKnob.getAttribute('aria-valuenow'))).toBeGreaterThan(kBefore);

    // Flip a mechanical bat toggle switch
    const firstTog = page.locator('.er-mod-dfam .hw-toggle').first();
    const tBefore = await firstTog.getAttribute('aria-pressed');
    await firstTog.click();
    await waitFrames(page, 2);
    expect(await page.locator('.er-mod-dfam .hw-toggle').first().getAttribute('aria-pressed')).not.toBe(tBefore);

    // Verify POLY-SUB 88 QUANT uses a readout spinner (never a binary toggle)
    const quantSpin = page.locator('.er-mod-subh .hw-spinner.hw-spin-readout[data-er-param="quant"]');
    expect(await quantSpin.count(), 'QUANT (5 options) should be a readout spinner, not a toggle').toBe(1);
    expect(await page.locator('.er-mod-subh .hw-toggle[data-er-param="quant"]').count()).toBe(0);
    expect(await quantSpin.locator('.hw-spin-val').innerText()).toBe('JUST MAJ');
    await quantSpin.click();
    await waitFrames(page, 2);
    expect(await page.locator('.er-mod-subh .hw-spinner.hw-spin-readout[data-er-param="quant"] .hw-spin-val').innerText()).toBe('JUST MIN');

    // Verify MONO-32 RAT uses an inline 3-option LED spinner and lights up ×2 on click
    const ratSpin = page.locator('.er-mod-m32 .hw-spinner.hw-spin-leds[data-er-m32-flag$=":ratchet"]');
    expect(await ratSpin.count(), 'RAT (3 options) should be an illuminated LED spinner').toBe(1);
    expect(await ratSpin.locator('.hw-spin-opt.is-active .hw-spin-opt-txt').innerText()).toBe('×1');
    await ratSpin.click();
    await waitFrames(page, 2);
    expect(await page.locator('.er-mod-m32 .hw-spinner.hw-spin-leds[data-er-m32-flag$=":ratchet"] .hw-spin-opt.is-active .hw-spin-opt-txt').innerText()).toBe('×2');

    // Add ACID BOX and BOOM BOX
    await page.locator('[data-er-add]').click();
    await page.locator('.rkk-modal [role=option]:has-text("ACID BOX")').click();
    await waitFrames(page, 3);
    await page.locator('[data-er-add]').click();
    await page.locator('.rkk-modal [role=option]:has-text("BOOM BOX")').click();
    await waitFrames(page, 3);
    expect(await page.locator('.er-module').count()).toBe(6);

    // Reorder last module (BOOM BOX) up
    await page.locator('.er-module').last().locator('[data-er-move*="-1"]').click();
    await waitFrames(page, 3);
    expect(await page.locator('.er-module').nth(4).getAttribute('data-er-mod-type')).toBe('tr808');

    // Virtual Patchbay popover: click any jack to see all compatible targets across modules
    const patchesBeforeTxt = await page.locator('[data-er-act="patch_list"]').innerText();
    const patchesBefore = Number((patchesBeforeTxt.match(/\((\d+)\)/) || [])[1] || 0);
    await page.locator('[data-er-jack="mst:div4_out"]').click();
    await page.waitForSelector('.er-vpb-pop', { timeout: 6000 });
    await waitFrames(page, 2);
    expect(await page.locator('.er-vpb-pop .er-vpb-item').count()).toBeGreaterThanOrEqual(20);
    // Patch sb1:r1_in from the popover listing
    await page.locator('.er-vpb-pop [data-er-vpb-target="sb1:r1_in"]').click();
    await waitFrames(page, 2);
    expect(await page.locator('.er-vpb-pop [data-er-vpb-target="sb1:r1_in"]').getAttribute('class')).toContain('is-patched');
    expect(await page.locator('[data-er-act="patch_list"]').innerText()).toBe(`LIST (${patchesBefore + 1})`);
    // Click again to unplug
    await page.locator('.er-vpb-pop [data-er-vpb-target="sb1:r1_in"]').click();
    await waitFrames(page, 2);
    expect(await page.locator('[data-er-act="patch_list"]').innerText()).toBe(`LIST (${patchesBefore})`);
    // Escape closes Virtual Patchbay popover without closing the rack drawer
    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    expect(await page.locator('.er-vpb-pop').count()).toBe(0);
    expect(await page.locator('#sys-eurorack-stage').count()).toBe(1);

    // Flip rack to oversized rear patchbay with cables visible
    await page.locator('[data-er-act="toggle_cables"]').click();
    await waitFrames(page, 2);
    await page.locator('[data-er-act="flip"]').click();
    await waitFrames(page, 4);
    expect(await page.locator('.er-mod-rear').count()).toBe(6);
    expect(await page.locator('#er-cable-svg .er-cable-path').count()).toBeGreaterThanOrEqual(4);

    // Flip back to front
    await page.locator('[data-er-act="flip"]').click();
    await waitFrames(page, 3);
    expect(await page.locator('.er-mod-rear').count()).toBe(0);

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'STELLATE RACK');
  });

  it('renders rich inline visual previews across SYS → MODULES categories', async () => {
    const { page } = daw;
    await page.locator('header.raw-top button[title*="Unified SPL IDE"]').click();
    await page.waitForSelector('.sys-drawer-bar', { timeout: 8000 });
    const modTab = page.locator('.sys-drawer-bar button:has-text("MODULES")').first();
    if ((await modTab.count()) > 0) await modTab.click();
    await page.waitForSelector('#sys-modules-stage', { timeout: 8000 });
    await waitFrames(page, 4);

    const stage = page.locator('#sys-modules-stage');

    // 1. STUDIOS & LABS preview (defaults to COMPONENT LIBRARY -> SVG lab preview)
    expect(await stage.locator('.sys-prev-box').count()).toBe(1);
    expect(await stage.locator('.sys-prev-box svg').count()).toBeGreaterThanOrEqual(1);

    // 2. Click a real SPL studio (East Coast) and verify knobs/patch/lesson outline load
    const eastBtn = stage.locator('.sys-mod-row:has-text("EAST COAST")').first();
    if ((await eastBtn.count()) > 0) {
      await eastBtn.click();
      await waitFrames(page, 6);
      await page.waitForSelector('.sys-prev-box[data-prev-kind="studio"] .sys-prev-olist', { timeout: 6000 });
    }

    // 3. GENRES lazy-loads 516 genres + drum matrix + contour + audition + kin chips
    await stage.locator('[data-sys-cat="genres"]').click();
    await waitFrames(page, 8);
    await page.waitForSelector('.sys-prev-box[data-prev-kind="genre"] .sys-prev-dgrid', { timeout: 6000 });
    const genreCnt = await stage.locator('[data-sys-cat="genres"] .wb-row-cnt').innerText();
    expect(Number(genreCnt)).toBeGreaterThanOrEqual(500);
    expect(await stage.locator('[data-sys-prev-audio="genre"]').count()).toBe(1);

    // 4. LEARN & TUTS (Fux staff SVG + tutorial walkthrough steps)
    await stage.locator('[data-sys-cat="learn"]').click();
    await waitFrames(page, 5);
    expect(await stage.locator('.sys-prev-box svg').count()).toBeGreaterThanOrEqual(1);
    const tutRow = stage.locator('.sys-mod-row:has-text("TUTORIAL")').first();
    if ((await tutRow.count()) > 0) {
      await tutRow.click();
      await page.waitForSelector('.sys-prev-box[data-prev-kind="tutorial"] .sys-prev-step-pill', { timeout: 6000 });
      const pill2 = stage.locator('.sys-prev-step-pill').nth(1);
      if ((await pill2.count()) > 0) {
        await pill2.click();
        await waitFrames(page, 2);
        expect(await pill2.getAttribute('class')).toContain('active');
      }
    }

    // 5. SONGS & PIECES (arrangement SVG + audition button)
    await stage.locator('[data-sys-cat="songs"]').click();
    await waitFrames(page, 6);
    expect(await stage.locator('.sys-prev-box').count()).toBe(1);

    // 6. RACKS & FX (Eurorack / Micro-FX preview)
    await stage.locator('[data-sys-cat="racks"]').click();
    await waitFrames(page, 5);
    expect(await stage.locator('.sys-prev-box').count()).toBe(1);

    // 7. VIDEO SCENES (16:9 palette SVG + swatch strip)
    await stage.locator('[data-sys-cat="pictures"]').click();
    await waitFrames(page, 6);
    await page.waitForSelector('.sys-prev-box[data-prev-kind="picture"] .sys-prev-swatches', { timeout: 6000 });
    expect(await stage.locator('.sys-prev-pic').count()).toBe(1);

    await page.keyboard.press('Escape');
    await waitFrames(page, 2);
    assertCleanErrors(daw, 'SYS MODULES PREVIEWS');
  });
});
