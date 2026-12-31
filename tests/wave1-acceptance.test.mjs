// SPDX-License-Identifier: MIT
// Black-box headless browser acceptance tests for Wave 1 (R1 + R2: M1, M2, M3).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { chromium, home, site } from './browser/site.mjs';

const FALLBACK_CHROME = process.env.CHROME_PATH
  || '/Users/ford/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';

function launchOptions() {
  /** @type {{ args: string[], executablePath?: string }} */
  const opts = { args: ['--autoplay-policy=no-user-gesture-required'] };
  try {
    const def = chromium.executablePath();
    if ((!def || !fs.existsSync(def)) && fs.existsSync(FALLBACK_CHROME)) {
      opts.executablePath = FALLBACK_CHROME;
    }
  } catch {
    if (fs.existsSync(FALLBACK_CHROME)) opts.executablePath = FALLBACK_CHROME;
  }
  return opts;
}

test('Wave 1 black-box R1 & R2 acceptance criteria in headless Chromium', { timeout: 90000 }, async (t) => {
  const browser = await chromium.launch(launchOptions());
  /** @type {string[]} */
  const errors = [];
  try {
    await t.test('1. songMenu & trackMenu submenus open and traverse via mouse and keyboard', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      page.on('pageerror', (/** @type {Error} */ e) => errors.push('menus: ' + e.message));
      await page.goto(home('#song'));
      await page.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
      await page.waitForTimeout(300);

      // Mouse: open songMenu -> hover/click Settings -> submenu opens with Language / Note names / Shortcuts
      await page.locator('[data-k="song"]').click();
      await page.locator('.pl-pop').waitFor();
      const settingsBtn = page.locator('.pl-pop button', { hasText: 'Settings' }).first();
      assert.equal(await settingsBtn.getAttribute('aria-haspopup'), 'menu', 'Settings item exposes submenu role');
      await settingsBtn.click();
      await page.locator('.pl-sub').waitFor();
      const subText = await page.locator('.pl-sub').innerText();
      assert(/Language/.test(subText) && /Note names/.test(subText) && /Shortcuts/.test(subText),
        'Settings submenu has Language, Note names, and Shortcuts: ' + subText);

      // Keyboard: ArrowLeft closes submenu back to main menu; ArrowRight re-opens submenu
      await page.keyboard.press('ArrowLeft');
      await page.locator('.pl-sub').waitFor({ state: 'detached' });
      assert.equal(await page.locator('.pl-pop').count(), 1, 'ArrowLeft closes submenu while keeping songMenu open');
      await page.keyboard.press('ArrowRight');
      await page.locator('.pl-sub').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('.pl-sub').waitFor({ state: 'detached' });
      await page.keyboard.press('Escape');
      await page.locator('.pl-pop').waitFor({ state: 'detached' });

      // trackMenu right-click submenu traversal
      await page.locator('.surface .head[data-t="1"]').first().click({ button: 'right' });
      await page.locator('.pl-pop').waitFor();
      const trackSubTrigger = page.locator('.pl-pop button[aria-haspopup="menu"]').first();
      assert.equal(await trackSubTrigger.count(), 1, 'trackMenu exposes submenu trigger');
      await trackSubTrigger.click();
      await page.locator('.pl-sub').waitFor();
      await page.keyboard.press('ArrowLeft');
      await page.locator('.pl-sub').waitFor({ state: 'detached' });
      await page.keyboard.press('Escape');
      await page.locator('.pl-pop').waitFor({ state: 'detached' });
      await page.close();
    });

    await t.test('2. Scores room works offline with deduplicated works, Composer folders, and tag exploration', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      page.on('pageerror', (/** @type {Error} */ e) => errors.push('scores: ' + e.message));
      await page.goto(site + '#room:scores');
      await page.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
      await page.locator('.sc-columns section').first().waitFor({ timeout: 15000 });

      const stats = await page.evaluate(() => {
        const folders = [...document.querySelectorAll('.sc-columns section:first-child .sc-row')].map(e => ({
          name: e.querySelector('b')?.textContent?.trim() || '',
          count: e.querySelector('small')?.textContent?.trim() || '',
        }));
        const tags = [...document.querySelectorAll('.sc-explore .sc-chip')].map(b => b.textContent?.trim());
        return { folderCount: folders.length, folders: folders.slice(0, 15), tagCount: tags.length };
      });
      assert.ok(stats.folderCount > 10, 'Scores room lists composer folders offline: ' + stats.folderCount);
      assert.ok(stats.tagCount > 0, 'Scores room renders instrument/attribute tag chips');

      // Open a composer folder (e.g. Bach) and verify deduplicated works
      const bachFolder = page.locator('.sc-columns section:first-child .sc-row', { hasText: /Bach/i }).first();
      assert.ok(await bachFolder.count() > 0, 'Bach composer folder exists');
      await bachFolder.click();
      await page.locator('.sc-columns section').nth(1).waitFor();
      const col2Titles = await page.evaluate(() =>
        [...document.querySelectorAll('.sc-columns section:nth-child(2) .sc-row b')].map(e => e.childNodes[0]?.textContent?.trim().toLowerCase() || '')
      );
      assert.ok(col2Titles.length > 0, 'Composer folder opens works list');
      // Verify no duplicate exact work rows at the same folder level
      assert.equal(new Set(col2Titles).size, col2Titles.length, 'No duplicate work titles in composer folder');

      // Tag chip and search filtering narrow visible results
      const chip = page.locator('.sc-explore .sc-chip').first();
      await chip.click();
      await page.waitForTimeout(200);
      assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'Tag chip toggles active state');
      const afterChip = await page.locator('.sc-columns section:first-child .sc-row').count();
      assert.ok(afterChip > 0 && afterChip <= stats.folderCount, 'Tag chip filters visible folders');
      await chip.click();
      const search = page.locator('.sc-explore .sc-search').first();
      await search.fill('piano');
      await page.waitForTimeout(200);
      const afterSearch = await page.locator('.sc-columns section:first-child .sc-row').count();
      assert.ok(afterSearch > 0 && afterSearch <= stats.folderCount, 'Search filter narrows folders');
      await page.close();
    });

    await t.test('3. Lab Main Mix is front-and-center & Final Mix -> Reverb -> Delay chain routes and toggles cleanly', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      page.on('pageerror', (/** @type {Error} */ e) => errors.push('labs-mix: ' + e.message));
      await page.goto(home('#song'));
      await page.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
      await page.waitForTimeout(300);

      // Open FX on track 1, add VERBLAB, click its cell to open the Lab face -> verify .lab-main-mix is front-and-center
      await page.locator('[data-k="tr1"]').click();
      await page.locator('[data-k="dock.fx"]').click();
      await page.locator('.body.dv .lg-empty').first().waitFor();
      const beforeCells = await page.locator('.body.dv .lg-cell.occupied').count();
      await page.locator('.body.dv .lg-empty').first().click();
      await page.locator('[data-lab="VERBLAB"]').click();
      await page.waitForFunction((/** @type {number} */ n) => document.querySelectorAll('.body.dv .lg-cell.occupied').length === n + 1, beforeCells);
      await page.locator('.body.dv .lg-cell.occupied').last().click();
      await page.locator('.ff .lab-main-mix').waitFor({ timeout: 10000 });
      const mixCheck = await page.evaluate(() => {
        const mix = document.querySelector('.ff .lab-main-mix');
        const flow = document.querySelector('.ff .lab-flow');
        const io = mix?.querySelector('.lab-mix-io')?.textContent?.trim() || '';
        const slider = mix?.querySelector('[role="slider"]');
        const rMix = mix?.getBoundingClientRect();
        return {
          inFlowDirect: mix?.parentElement === flow,
          notInLastColumn: !mix?.closest('.lab-column'),
          io,
          hasSlider: !!slider,
          visible: !!rMix && rMix.width > 40 && rMix.height > 40,
        };
      });
      assert.ok(mixCheck.inFlowDirect && mixCheck.notInLastColumn, 'Main Mix is a direct front-and-center flow panel, not buried in .lab-column');
      assert.ok(mixCheck.hasSlider && mixCheck.visible, 'Main Mix slider is visible');
      assert.match(mixCheck.io, /Wet \d+% · Dry \d+%/, 'Main Mix displays Wet/Dry readout');

      // Close Lab face, switch to Mix tab, click Master's Mix -> Verb -> Delay chain button, then open Master chain card
      await page.keyboard.press('Escape');
      await page.locator('[data-k="dock.mixer"]').click();
      const masterChainBtn = page.locator('[data-k="mxmaster.chain"]').first();
      await masterChainBtn.waitFor({ timeout: 10000 });
      await masterChainBtn.click();
      await page.waitForTimeout(250);
      // If clicking first time created the chain, click again to open Master's LabGrid/finishing chain view
      if (await page.locator('[data-k="mx.finishing"]').count() === 0) {
        await page.locator('[data-k="mxmaster.chain"]').first().click();
      }
      await page.locator('[data-k="mx.finishing"]').first().waitFor({ timeout: 10000 });

      const enableBtn = page.locator('[data-k="mx.chain.enable"]').first();
      if (await enableBtn.count()) {
        await enableBtn.click();
        await page.waitForTimeout(250);
      }
      const chainState = await page.evaluate(() => {
        const chain = document.querySelector('[data-k="mx.finishing"]');
        const stages = [...(chain?.querySelectorAll('.lg-stage-name') || [])].map(e => e.textContent?.trim() || '');
        const s88 = Reflect.get(window, 'S88');
        /** @type {{ inserts: { type: string, cell: number }[], joins: { from: number, to: number }[] }} */
        const grid = s88.gridOf(s88.song.mix);
        const verb = grid.inserts.find(x => x.type === 'VERBLAB');
        const delay = grid.inserts.find(x => x.type === 'DELAYLAB');
        const serial = !!verb && !!delay && grid.joins.some(j => j.from === verb.cell && j.to === delay.cell);
        return { stages, hasVerb: !!verb, hasDelay: !!delay, serial };
      });
      assert.equal(chainState.stages.length, 3, 'Master finishing chain shows 3 stages');
      assert.match(chainState.stages[1] ?? '', /Reverb/i);
      assert.match(chainState.stages[2] ?? '', /Delay/i);
      assert.ok(chainState.hasVerb && chainState.hasDelay && chainState.serial, 'Final Mix -> Reverb -> Delay serial joins wired on S.mix.inserts');

      // Toggle Reverb power button cleanly
      const verbPw = page.locator('[data-k="mxmaster.chain.verblab.on"]').first();
      const beforeOn = await verbPw.getAttribute('aria-pressed');
      await verbPw.click();
      await page.waitForTimeout(150);
      const afterOn = await page.locator('[data-k="mxmaster.chain.verblab.on"]').first().getAttribute('aria-pressed');
      assert.notEqual(afterOn, beforeOn, 'Reverb stage power toggles cleanly');
      await page.close();
    });

    await t.test('4. Map view zoom-in is non-modal, + Bus works, zero art/instruments icons', async () => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
      page.on('pageerror', (/** @type {Error} */ e) => errors.push('map: ' + e.message));
      await page.goto(site + '#map');
      await page.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
      await page.evaluate(() => { const surf = Reflect.get(window, 'S88Surface'); Reflect.set(window, 'plane', () => [...surf.app.stage.frames.values()].find(f => f.view === 'map').body.map); });

      assert.equal(await page.locator('.za-map img[src*="art/instruments"]').count(), 0, 'Zero art/instruments icons in Map view');
      await page.locator('[data-k="map.bus"]').click();
      await page.waitForFunction(() => { const s88 = Reflect.get(window, 'S88'), pl = Reflect.get(window, 'plane'); return s88.song.buses.length === 1 && pl().scene.of('bus0') && !pl().moving; });

      const [zx = 0, zy = 0] = await page.evaluate(() => {
        const q = Reflect.get(window, 'plane')().scene.of('t0.strip'), r = document.querySelector('.za-map')?.getBoundingClientRect();
        return [(r?.left ?? 0) + q.x + q.w * 0.5, (r?.top ?? 0) + q.y + q.h * 0.5];
      });
      await page.mouse.move(zx, zy);
      await page.keyboard.down('Meta');
      for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, -140); await page.waitForTimeout(40); }
      await page.keyboard.up('Meta');
      await page.waitForFunction(() => !Reflect.get(window, 'plane')().moving);
      assert.equal(await page.locator('.za-f[data-in=lock]').count(), 0, 'Zoom-in does not open modal lock popup');
      assert.equal(await page.evaluate(() => Reflect.get(window, 'S88Surface').app.state.front), null, 'front remains null after zoom-in');
      await page.locator('[data-k="near.lv0"]').waitFor();
      await page.close();
    });

    await t.test('5. Tab cycles views on bare canvas/view-bar without breaking panel Tab focus; mods tab gone & direct LFO click opens inline editor', async () => {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      page.on('pageerror', (/** @type {Error} */ e) => errors.push('tab-lfo: ' + e.message));
      await page.goto(home('#song'));
      await page.waitForFunction(() => Reflect.get(window, 'S88Surface')?.whole);
      await page.waitForTimeout(400);

      // mods tab removed; clicking LFO chip opens inline editor directly
      assert.equal(await page.locator('[data-k="dock.mods"]').count(), 0, 'mods dock tab is removed');
      await page.locator('[data-k="tr2"]').click();
      await page.locator('[data-k="mover.3"]').click();
      await page.locator('.body.dv [data-card^="lfos"]').waitFor();
      assert.equal(await page.evaluate(() => Reflect.get(window, 'S88Surface').page.g.U.tab), 'sound', 'Direct LFO click opens inline LFO in sound tab');

      // Focus inside panel control: Tab moves focus inside panel, does NOT cycle view
      const muted = page.locator('[data-k="tr0.mute"]').first();
      await muted.focus();
      const hashBeforeTab = await page.evaluate(() => location.hash);
      await page.keyboard.press('Tab');
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => location.hash), hashBeforeTab, 'Tab inside song controls does not cycle view');
      assert.notEqual(await page.evaluate(() => document.activeElement instanceof HTMLElement ? document.activeElement.dataset.k : ''), 'tr0.mute', 'Tab still advances focus inside panel/controls');

      // Focus on bare canvas (.za-in with tabIndex=-1 as atSong() sets): Tab cycles away from classic to notation
      const activeView = () => page.evaluate(() => {
        const btns = [...document.querySelectorAll('.bar .pl-seg button')];
        return btns.findIndex(b => b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-pressed') === 'true');
      });
      await page.evaluate(() => {
        const el = document.querySelector('.za-f[data-place="song"] .za-in');
        if (el instanceof HTMLElement) { el.tabIndex = -1; el.focus(); }
      });
      await page.keyboard.press('Tab');
      await page.waitForTimeout(300);
      assert.equal(await activeView(), 1, 'Tab on bare song surface cycles to Notation view');
      await page.locator('.bar .pl-seg button').first().click();
      await page.waitForTimeout(300);
      assert.equal(await activeView(), 0, 'Returned to Arrange view');

      // Focus on view-bar: Tab cycles all 5 views (Arrange -> Notation -> Room -> Canvas -> Map -> Arrange)
      await page.locator('.bar .pl-seg button').first().focus();
      const visited = [];
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(300);
        visited.push(await activeView());
      }
      assert.deepEqual(visited, [1, 2, 3, 4, 0], 'Tab cycles all 5 views cleanly from view-bar');
      await page.close();
    });

    assert.deepEqual(errors, [], 'Unexpected pageerrors: ' + errors.join('; '));
  } finally {
    await browser.close();
  }
});
