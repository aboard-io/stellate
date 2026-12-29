// Browser test for voice filter curve icons, choice icons, and sing-a-vowel (desk + phone).
//   node tests/browser/run.mjs voice-vowel
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';

const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

async function check(name, width, height) {
  const phone = width < 600, errs = [];
  const ctx = await b.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  const wait = ms => p.waitForTimeout(ms);
  const K = k => p.locator(`[data-k="${k}"]:visible`).first();
  const press = async k => { await (phone ? K(k).tap() : K(k).click()); await wait(250); };

  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });

  // Find a singing track with notes
  const { t, at } = await p.evaluate(() => {
    const s = window.S88.song, t = s.tracks.findIndex(x => x.mode < 3 && window.S88App.W.sings(x));
    return { t, at: window.S88App.W.sections(s, t).filter(x => x.notes).map(x => x.k) };
  });
  assert.ok(t >= 0 && at.length >= 2, name + ': song has singing track with multiple sections');

  const tab = async (tabName, k) => {
    await p.evaluate(([tab, t, k]) => {
      const g = window.S88Surface.page.g;
      Object.assign(g.U, { t, tab, shut: false });
      if (k != null) g.U.k = k;
      g.paint();
    }, [tabName, t, k]);
    await wait(450);
  };

  await tab('sound');
  await K('vocal.hear').waitFor({ state: 'visible', timeout: 15000 });

  // 1. Voice panel filter icons and choice icons
  const filterInfo = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('.vp-filters button')];
    const withSvg = btns.filter(b => b.querySelector('.vp-ico svg'));
    const sizes = btns.filter(b => b.offsetParent).map(b => {
      const r = b.getBoundingClientRect();
      return { text: b.textContent.trim(), w: r.width, h: r.height };
    });
    const choiceSvgs = document.querySelectorAll('.vp-pick .vp-ico svg').length;
    return { total: btns.length, withSvg: withSvg.length, sizes, choiceSvgs };
  });
  assert.ok(filterInfo.total >= 40, name + ': all filter buttons rendered');
  assert.equal(filterInfo.withSvg, filterInfo.total, name + ': every filter button has a curve SVG icon');
  assert.ok(filterInfo.choiceSvgs > filterInfo.total, name + ': other voice choices have icons too');
  for (const s of filterInfo.sizes) {
    assert.ok(Math.min(s.w, s.h) >= 44, `${name}: filter button "${s.text}" >= 44px (${s.w}x${s.h})`);
  }

  // 2. Sing-a-vowel on Lyrics card: Words preserved dimmed, one undo per act, per-section override
  const [first, second] = at;
  const wordsBefore = await p.evaluate(([t, k]) => window.S88App.W.sections(window.S88.song, t)[k].text, [t, first]);
  assert.ok(wordsBefore.length > 0, name + ': first section has words');

  const steps0 = await p.evaluate(() => window.S88Doc.history.length);
  await press('vocal.vowel.AH');
  assert.equal(await p.evaluate(t => window.S88.song.tracks[t].vowel, t), 'AH');
  assert.equal(await p.evaluate(() => window.S88Doc.history.length), steps0 + 1, name + ': track.vowel is one undo step');
  assert.equal(await p.evaluate(([t, k]) => window.S88App.W.sections(window.S88.song, t)[k].text, [t, first]), wordsBefore, name + ': words stay intact when Ah chosen');
  assert.ok(await p.locator('.ly-words.dim:visible').count() > 0, name + ': written words are dimmed in lyrics list');

  // Verify engine payload receives AA1 while song keeps written words
  const engCheck = await p.evaluate(t => {
    const raw = window.S88.song.tracks[t];
    const sent = JSON.parse(window.S88.songForEngine()).tracks[t];
    const rawHasW = raw.patterns.some(p => p.notes.some(n => n.w && n.w !== '-'));
    const sentHasPh = sent.patterns.some(p => p.notes.some(n => n.ph === 'AA1'));
    return { rawHasW, sentHasPh };
  }, t);
  assert.ok(engCheck.rawHasW && engCheck.sentHasPh, name + ': song keeps words while engine sings AA1');

  // Undo restores WORDS in one step
  await p.evaluate(() => window.S88C.exec('edit.undo')); await wait(250);
  assert.equal(await p.evaluate(t => window.S88.song.tracks[t].vowel || 'WORDS', t), 'WORDS');

  // Per-section override: Verse on Ah, Chorus stays on Words
  await press('vocal.sec.' + first);
  await press(`vocal.secvowel.${first}.AH`);
  assert.equal(await p.evaluate(([t, k]) => window.S88.vowelAt(window.S88.song, t, k), [t, first]), 'AH');
  assert.equal(await p.evaluate(([t, k]) => window.S88.vowelAt(window.S88.song, t, k), [t, second]), 'WORDS');
  assert.ok(await p.locator(`textarea[data-k="vocal.words.${first}"].dim`).isVisible(), name + ': textarea dimmed when section sings Ah');

  // 3. Note editor Words row shows active vowel
  await tab('notes', first);
  if (errs.length) throw new Error(name + ' page errors before notes: ' + errs.join('; '));
  const dbg = await p.evaluate(() => ({
    tab: window.S88Surface.page.g.U.tab,
    k: window.S88Surface.page.g.U.k,
    t: window.S88Surface.page.g.U.t,
    typing: !!window.S88Plain.typing,
    activeTag: document.activeElement?.tagName,
    hasWords: !!window.S88DawWords,
    twCount: document.querySelectorAll('[data-k="typewords"]').length,
    twText: document.querySelector('[data-k="typewords"]')?.textContent,
    neCount: document.querySelectorAll('.ne').length,
    dockText: document.querySelector('.dock')?.textContent?.slice(0, 120),
    faults: window.S88Faults?.log || window.S88Faults?.seen,
  }));
  assert.ok(dbg.twCount > 0, name + ': typewords missing: ' + JSON.stringify(dbg));
  const wordsHead = dbg.twText;
  assert.ok(wordsHead && wordsHead.includes('Ah'), name + ': note editor Words header shows Ah (' + wordsHead + ')');

  // 4. Notation room shows "Ah" with extender line
  await p.evaluate(t => {
    window.S88Surface.visit('room:score', 0);
    window.S88Surface.page.g.U.t = t;
  }, t);
  await p.waitForSelector('.score-lyric', { timeout: 20000 });
  await wait(300);
  const scoreInfo = await p.evaluate(() => ({
    hasAh: [...document.querySelectorAll('.score-lyric')].some(e => e.textContent.trim() === 'Ah'),
    extenders: document.querySelectorAll('.score-extender').length,
  }));
  assert.ok(scoreInfo.hasAh, name + ': Notation renders "Ah"');
  assert.ok(scoreInfo.extenders > 0, name + ': Notation renders extender line');

  // 5. Sound editor filter button has shared curve icon (on non-vocal track 3)
  await p.evaluate(() => window.S88Surface.visit('t3.sound', 0));
  await p.waitForSelector('[data-k="tracks.3.patch.filter"]', { timeout: 15000 });
  const soundFilterSvg = await p.locator('[data-k="tracks.3.patch.filter"] .fb-ico svg').count();
  assert.equal(soundFilterSvg, 1, name + ': Sound editor filter button has shared curve SVG');

  // 6. No horizontal overflow & >= 44px vowel targets on phone
  const sideways = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(sideways <= 0, name + ': no horizontal overflow (' + sideways + ')');
  assert.deepEqual(errs, [], name + ': zero page errors');
  await ctx.close();
  console.log('ok   voice-vowel ' + name);
}

try {
  await check('desk', 1366, 800);
  await check('phone', 390, 844);
} finally {
  await b.close();
}
