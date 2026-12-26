// Browser verification for Global Reach foundation:
//   - zh-Hans, ar and ur (RTL), es at 1440×900 and 390×844: zero bar overlap/overflow, zero horizontal overflow, zero page errors
//   - Arabic RTL mirrors chrome (.finder right-aligned) while keeping timelines/rolls/ruler2/plane strictly LTR
//   - Restored Lyric field + singing language picker in Sound drawer (daw-voice.js)
//   - Cyclic meter groupings (3+2+2/8) & unmetered free-pulse mode in ruler2 & piano roll
//   - Microtonal piano roll key labels (24-EDO half-sharp / cent offset)
//   - Language & Note-Naming selector in Song menu
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];

const barFaults = page => page.evaluate(() => {
  const B = document.querySelector('.bar').getBoundingClientRect();
  const L = [...document.querySelectorAll('.bar button, .bar .lcd, .bar input')]
    .filter(e => e.getBoundingClientRect().width && !e.parentElement.closest('.lcd'));
  const R = e => e.getBoundingClientRect();
  const name = e => (e.textContent || e.getAttribute('aria-label') || '').trim();
  const out = [];
  L.forEach((e, i) => {
    const r = R(e), box = B;
    if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < B.top - 1 || r.bottom > B.bottom + 1) {
      out.push(`${name(e)} clipped (${Math.round(r.left)},${Math.round(r.right)} vs ${Math.round(box.left)},${Math.round(box.right)})`);
    }
    for (const o of L.slice(0, i)) {
      if (o.contains(e) || e.contains(o)) continue;
      const ro = R(o);
      if (ro.left < r.right - 1 && r.left < ro.right - 1 && ro.top < r.bottom - 1 && r.top < ro.bottom - 1) {
        out.push(`${name(o)} overlaps ${name(e)}`);
      }
    }
  });
  return out;
});

try {
  for (const lang of ['zh-Hans', 'ar', 'ur', 'es']) {
    for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport: vp });
      page.on('pageerror', e => errors.push(`${lang}@${vp.width}: ${e.stack || e}`));
      await page.goto(home(`?lang=${lang}`), { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
      await page.waitForTimeout(800);

      const meta = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        i18nLang: window.S88L10n.lang(),
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        rulerDir: getComputedStyle(document.querySelector('.surface .ruler')).direction,
      }));
      assert.equal(meta.lang, lang, `html lang should be ${lang}`);
      assert.equal(meta.i18nLang, lang, `S88L10n.lang() should be ${lang}`);
      assert.equal(meta.dir, ['ar', 'ur'].includes(lang) ? 'rtl' : 'ltr', `dir mismatch for ${lang}`);
      assert.equal(meta.rulerDir, 'ltr', `the ruler stays LTR for ${lang}`);
      assert(meta.scrollW <= meta.innerW + 1, `${lang}@${vp.width} overflow: scrollWidth=${meta.scrollW} > ${meta.innerW}`);

      const faults = await barFaults(page);
      assert.deepEqual(faults, [], `${lang}@${vp.width} bar faults: ${faults.join('; ')}`);

      if (lang === 'ar' && vp.width === 1440) {
        // Verify Library finder anchors to the right side in RTL
        await page.keyboard.press('/');
        await page.waitForTimeout(250);
        const finderBox = await page.locator('.finder').boundingBox();
        assert(finderBox && finderBox.x > vp.width / 2, `RTL finder should sit on the right half: ${JSON.stringify(finderBox)}`);
      }
      await page.close();
      console.log(`ok   ${lang} @ ${vp.width}×${vp.height}`);
    }
  }

  // Feature integration checks in English desktop viewport
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', e => errors.push(`features: ${e.stack || e}`));
  await page.goto(home(), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await page.waitForTimeout(600);

  // 1. Song menu, Settings: Language & Note names & Shortcuts selectors
  await page.locator('.bar .song').click();
  await page.locator('.pl-pop').getByText('Settings', { exact: true }).click();
  await page.locator('.pl-pop').getByText('Note names…', { exact: true }).waitFor();
  const menuText = await page.locator('.pl-pop').innerText();
  assert(/Language/.test(menuText) && /Note names/.test(menuText) && /Shortcuts/.test(menuText), 'Song menu missing global options: ' + menuText);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  // 2. Restored Lyric field + singing language picker in Sound drawer
  await page.evaluate(() => {
    const g = window.S88Surface.page.g;
    const s = window.S88.song;
    // (words are with a sound that sings them)
    const sings = tr => tr.mode < 3 && window.S88App.W.sings(tr), heard = s.tracks.findIndex((tr, ti) => sings(tr) && g.patAt(g.U.k, ti) >= 0);
    g.U.t = heard >= 0 ? heard : s.tracks.findIndex(sings);
    g.U.tab = 'sound';
    g.U.shut = false;
    g.paint();
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.S88Surface.page.g, k = window.S88App.W.sections(window.S88.song, g.U.t).find(x => x.notes).k;
    document.querySelector(`[data-k="vocal.sec.${k}"]`).click();
  });
  const lyricArea = page.locator('textarea.words');
  const langSelect = page.locator('[data-k="vocal.lang"]');
  assert(await lyricArea.isVisible(), 'Lyric field should be visible in Sound drawer');
  assert(await langSelect.isVisible(), 'Singing language picker should be visible in Sound drawer');
  await langSelect.selectOption('KO');
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.S88.song.tracks[window.S88Surface.page.g.U.t].lang), 'KO');
  await lyricArea.fill('사랑해');
  await lyricArea.press('Escape');
  await page.waitForTimeout(400);
  const syllables = await page.evaluate(() => window.S88App.W.sections(window.S88.song, window.S88Surface.page.g.U.t).find(x => x.notes).text);
  assert.equal(syllables.replace(/-/g, ''), '사랑해');
  console.log('ok   Lyric field + singing language picker (KO)');

  // 3. Cyclic meter groupings & unmetered badge + microtonal piano roll keys
  await page.evaluate(() => {
    const g = window.S88Surface.page.g;
    window.S88C.exec('song.meter', { num: 7, den: 8, groups: [3, 2, 2], unmetered: 0, cycleName: 'Rupak' });
    const t = g.U.t;
    g.edit([window.S88Ops.set(['tracks', t, 'tuning'], { name: '24 EQUAL', scale: Array.from({ length: 24 }, (_, i) => (i + 1) * 50), root: 60 })], 'SET MICROTONAL');
    g.U.tab = 'notes';
    g.U.shut = false;
    g.paint();
  });
  await page.waitForTimeout(450);
  // Also make sure a pattern exists on track t in section k if none was playing
  const hasRoll = await page.locator('.roll').count();
  assert(hasRoll > 0, 'Piano roll should be rendered on a melodic track with a pattern');
  const rollDir = await page.evaluate(() => getComputedStyle(document.querySelector('.roll')).direction);
  assert.equal(rollDir, 'ltr');
  const microCount = await page.locator('.nekey.micro').count();
  assert(microCount > 0, 'Microtonal piano roll keys should render');
  const hasAccidental = await page.evaluate(() => [...document.querySelectorAll('.nekey.micro')].some(e => /\uD834\uDF32|\uD834\uDF33|\u00a2/.test(e.textContent)));
  assert(hasAccidental, 'Microtonal keys should display accidentals or cent offsets');
  const rmeterText = await page.locator('.ruler .metre').textContent().catch(() => '');
  assert(rmeterText.includes('3+2+2/8'), 'Ruler should display cyclic meter badge: ' + rmeterText);
  console.log(`ok   cyclic meter badge (${rmeterText}) & ${microCount} microtonal piano roll keys`);

  // 4. Unmetered mode
  await page.evaluate(() => {
    window.S88C.exec('song.meter', { num: 4, den: 4, groups: [], unmetered: 1, cycleName: 'Free' });
    window.S88Surface.page.g.paint();
  });
  await page.waitForTimeout(300);
  const freeBadge = await page.locator('.ruler .metre').textContent().catch(() => '');
  assert(/Free/i.test(freeBadge), 'Ruler should display Free pulse badge: ' + freeBadge);
  console.log('ok   unmetered free-pulse mode');

  await page.close();
  assert.deepEqual(errors, [], 'page errors: ' + errors.join('\n'));
  console.log('global-i18n.mjs: ok');
} finally {
  await browser.close();
}
