// The lessons in the Studio (ui/lesson-room.js): each opened by its address, drawn, heard, its first step's demonstration
// watched, and gone when left. MIX, CHORDS and FORM also have their first step done by hand.
//   node tests/browser/lessons.mjs [name ...]      SHOTS=folder keeps a picture of each
import assert from 'node:assert/strict';
import { chromium, studio } from './site.mjs';

// every lesson; a surface not drawn yet fails here
const ALL = ['mix', 'chords', 'form', 'acid-line', 'breaks-resample', 'build-instrument', 'cabinet', 'east-coast', 'horns', 'piano-pedals', 'sing-a-line', 'west-200', 'west-coast', 'dj', 'tape', 'drum-and-bass', 'fux', 'ear', 'genre-ears', 'melody', 'genres', 'cubes'], names = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const at = studio(), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } }), thrown = [];
// (the decks and the tape play beside the engine, straight to the speakers: everything sent there is heard, the hidden page's too)
await page.addInitScript(() => { const join = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...rest) { if (to instanceof AudioDestinationNode) { const c = to.context; if (!c.ear) { c.ear = new AnalyserNode(c, { fftSize: 2048 }); (window.top.EARS = window.top.EARS || []).push(c.ear); } join.call(this, c.ear); } return join.call(this, to, ...rest); }; });
page.on('pageerror', e => thrown.push(e.stack || String(e)));
const room = f => page.evaluate(f), passed = () => page.waitForFunction(() => { const R = window.S88LessonRoom.kernel.S88State.U.room; return R.step > 0 || R.done[0]; }, null, { timeout: 15000 });
/** the cables this step asks for, patched, and the next step waited for */
const cables = async () => {
  const asked = await room(() => { const w = window.S88LessonRoom.kernel, rack = window.S88Racks.rackOf(w.S88App.roomRack()), c = w.S88App.roomStep().check;
    const jack = (name, dir) => { for (const m of rack.modules) for (const j of m.jacks) if (j.dir === dir && m.name + ' ' + j.name === name) return `.lrk [data-rk-jack="${dir}|${j.node}|${j.port}"]`; };
    return { step: w.S88State.U.room.step, list: (c.all || [c]).filter(q => q.cable).map(q => [jack(q.cable[0], 'out'), jack(q.cable[1], 'in')]) }; });
  for (const ends of asked.list) for (const end of ends) { await page.locator(end).focus(); await page.keyboard.press('Enter'); }
  await page.waitForFunction(k => window.S88LessonRoom.kernel.S88State.U.room.step > k, asked.step, { timeout: 15000 });
};
const HANDS = {
  // (a rack is silent until it is patched: the first cables, each picked up and put down by the keyboard)
  async cabinet() { for (let i = 0; i < 4; ++i) await cables(); },
  'east-coast': () => cables(), 'west-200': () => cables(), 'west-coast': () => cables(),
  async 'acid-line'() { for (const k of [0, 4, 8, 12]) await page.locator(`[data-hit="0:${k}"]`).click(); }, // (silent until something is written)
  async mix() { // (the fader, by the keyboard, to the middle of what the step asks)
    const to = await room(() => { const w = window.S88LessonRoom.kernel, q = w.S88App.roomScore(); return Math.round((q.lo + q.hi) * 50); });
    const f = page.locator('.lv-fader.is-on [role=slider], .lv-fader.is-on[role=slider]').first(); await f.focus();
    for (let i = 0; i < 100; ++i) { const v = await room(() => window.S88LessonRoom.kernel.S88App.roomMixControl().get()); if (Math.abs(v - to) <= 1) break; await page.keyboard.press(v < to ? 'ArrowUp' : 'ArrowDown'); }
  },
  async chords() { const want = await room(() => window.S88LessonRoom.kernel.S88App.roomStep().check.chords); for (const n of want) await page.locator(`.lv-chord[data-chord="${n || 'I'}"]`).click(); },
  async form() { const r = await room(() => window.S88LessonRoom.kernel.S88App.roomStep().check.form); for (const k of r[0].prefix || [r[0].first]) await page.locator('.lv-blocks .lv-block', { hasText: new RegExp('^' + k + '$', 'i') }).click(); },
};
let bad = 0;
try {
  await page.goto(at); await page.waitForFunction(() => window.S88LessonRoom && window.S88 && document.querySelector('.app > *:not(.loading)'), null, { timeout: 60000 });
  await page.mouse.click(5, 5);
  for (const name of names) {
    try {
      await page.evaluate(n => { location.hash = '#/open/room/' + n; }, name);
      await page.waitForFunction(n => window.S88LessonRoom.open === n && document.querySelector('.lr-body') || document.querySelector('.lr-say.is-bad'), name, { timeout: 60000 });
      assert.equal(await page.locator('.lr-say.is-bad').count(), 0, await page.locator('.lr-say').innerText());
      await page.waitForFunction(() => window.S88LessonRoom.kernel.S88.libraryLoaded, null, { timeout: 60000 });
      await page.evaluate(() => { window.LOUD = 0; clearInterval(window.EAR); window.EAR = setInterval(() => { const x = new Float32Array(2048); for (const a of window.EARS || []) { a.getFloatTimeDomainData(x); for (const v of x) window.LOUD = Math.max(window.LOUD, Math.abs(v)); } }, 50); }); // (from here on: how loud it has been)
      if (name === 'dj') await page.waitForFunction(() => window.S88LessonRoom.kernel.S88App.dj.ready(), null, { timeout: 90000 }); // (its two records are made first, some twenty seconds)
      if (HANDS[name]) { await HANDS[name](); await passed(); }
      if (name === 'chords') await page.locator('.lv-chord').nth(3).click(); // (a new step starts with its places empty)
      const play = page.locator('.lr button:visible', { hasText: /^Play( it)?$/ }); await page.waitForTimeout(600); if (await play.count()) await play.click(); // (most start by themselves)
      const peak = await page.waitForFunction(() => window.LOUD > 0.02 && window.LOUD, null, { timeout: 10000 }).then(v => v.jsonValue(), () => 0);
      assert.ok(peak, 'it makes no sound');
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
      const show = page.locator('.lr-foot button', { hasText: 'Show me' });
      if (await show.isVisible()) { await show.click(); await page.waitForFunction(() => window.S88LessonRoom.kernel.S88State.U.room.phase === 'show' || window.S88LessonRoom.kernel.S88App.fuxShowing(), null, { timeout: 5000 }); }
      await page.evaluate(() => { window.S88LessonRoom.close(); window.EARS = []; }); assert.equal(await page.locator('iframe[title="Song scripts"]').count(), 0, 'its page is still there');
      console.log('ok   ' + name);
    } catch (e) { bad++; console.log('FAIL ' + name + ': ' + String(e.message || e).split('\n').slice(0, 4).join(' | ')); if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' }); }
  }
  if (thrown.length) { bad++; console.log('FAIL errors:\n' + [...new Set(thrown)].slice(0, 5).join('\n')); }
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);
