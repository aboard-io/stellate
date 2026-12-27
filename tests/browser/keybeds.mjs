// Every keyboard the program draws, measured on the page (ui/kit/keybed.js says where the keys lie): the black keys start
// flush with the back of the white ones, are 62 to 66 percent as long and about 58 percent as wide, and stand as a
// piano's do. On a desk and on a phone.
//   node tests/browser/keybeds.mjs [name ...]      SHOTS=folder keeps a picture of each; SAY=1 only says what it measured
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium, home } from './site.mjs';
import { room, whole } from './room.mjs';

const only = process.argv.slice(2).filter(a => !/^https?:/.test(a)), shots = process.env.SHOTS, SAY = !!process.env.SAY;
const card = (tab, t, wide = false) => async p => { // (wide: all of the instrument's cards, as its All button shows them)
  await p.evaluate(() => window.S88Surface.visit('song', 0)); await p.waitForTimeout(400);
  await p.evaluate(([tab, t, wide]) => { const U = window.S88Daw.ui; U.wide = wide; U.tab = tab; U.t = t; U.shut = false; window.S88Daw.paint(); }, [tab, t, wide]);
  await p.waitForTimeout(500);
};
const lesson = step => async p => {
  await p.waitForFunction(() => window.S88LessonRoom.open && window.S88LessonRoom.kernel?.S88App.roomStep?.(), null, { timeout: 30000 });
  if (step) await p.evaluate(k => window.S88LessonRoom.kernel.S88C.exec('room.step', { k }), step);
  await p.waitForTimeout(700);
};
/** a page of the Synth Book's drawings */
const page = id => async p => {
  await p.locator('.bk-notebook').click(); await p.waitForSelector('.paper'); await p.locator('[data-sb-select], .sb-toc-item').first().waitFor();
  if (await p.locator('[data-sb-select]').count()) await p.locator('[data-sb-select]').selectOption(id); else await p.locator(`.sb-toc-item[data-sb-goto=${id}]`).click();
};
/** name, the room it is in (none: the page itself), its white and black keys, and what to do first */
const PLACES = [
  ['orrery', 'rack:orrery', '.cl-key', '.cl-sharp'],
  ['quintet', 'rack:quintet', '.cl-key', '.cl-sharp'],
  ['field-case', 'rack:field-case', '.cl-key', '.cl-sharp'],
  ['rack', 'rack:cabinet-15', '.rk-w', '.rk-b'],
  ['matrix', 'rack:matrix-cabinet', '.pt-key:not(.is-black)', '.pt-key.is-black', null, 'up'],
  ['synth-book', 'lab:synthbook', '.sb-key-w', '.sb-key-b', page('matrix12')],
  ['model-d', 'lab:synthbook', '.md-key-white', '.md-key-black', page('model-d')],
  ['stellate-85', 'lab:stellate-85', '.s5-keys .w', '.s5-keys .b', p => p.locator('[data-k=track-0]').click()],
  ['drone-lab', 'lab:drone', '.lab-key:not(.black)', '.lab-key.black', async p => { const more = p.getByRole('button', { name: /^Set up/ }); if (await more.count()) await more.first().click(); }],
  ['acid-line', 'studio:acid', '.lab-key:not(.black)', '.lab-key.black'],
  ['chord-lesson', 'studio:chords-home', '.kb-w', '.kb-b', lesson(3)],
  ['colour-lesson', 'studio:colour-blend', '.co-white', '.co-black', lesson(5)],
  ['sight', 'learn:sight', '.sr-piano .white', '.sr-piano .black'],
  ['playing', null, '.py-w', '.py-b', card('moves', 5)],
  ['zones', null, '.kb-w', '.kb-b', card('sound', 2, true)],
];
/** what is there: each black key against the two white ones it stands between */
const measure = (p, white, black, up) => p.evaluate(([white, black, up]) => {
  const box = e => { const r = e.getBoundingClientRect(); return up ? { back: r.left, long: r.width, x: -r.bottom, w: r.height } : { back: r.top, long: r.height, x: r.left, w: r.width }; };
  const seen = sel => [...document.querySelectorAll(sel)].map(box).filter(r => r.w > 0 && r.long > 0);
  const W = seen(white), B = seen(black).sort((a, b) => a.x - b.x), one = Math.min(...W.map(w => w.w));
  const same = W.filter(w => Math.abs(w.back - W[0].back) < 2).sort((a, b) => a.x - b.x), step = same.length > 1 ? same[1].x - same[0].x : one;
  for (const w of same) w.x -= (step - w.w) / 2; // (a white key's own place, and not where its edge is drawn)
  const list = B.filter(b => Math.abs(b.back - W[0].back) < W[0].long / 2).map(b => { const mid = b.x + b.w / 2, gap = same.reduce((q, w) => (Math.abs(w.x - mid) < Math.abs(q - mid) ? w.x : q), 1e9); return { gap: Math.round((gap - same[0].x) / step), top: b.back - W[0].back, long: b.long / W[0].long, wide: b.w / step, lean: (mid - gap) / step }; });
  return { whites: same.length, list };
}, [white, black, up]);

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), wrong = [];
for (const [size, width, height] of [['desk', 1280, 900], ['phone', 390, 844]]) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: shots ? 2 : 1, hasTouch: width < 500, isMobile: width < 500 });
  for (const [name, at, white, black, first, up] of PLACES) {
    if (only.length && !only.includes(name)) continue;
    let shown = null;
    try {
      let p;
      if (at) { p = await room(context, at); shown = p.page; } else { p = shown = await context.newPage(); await shown.goto(home()); await whole(shown); }
      if (first) await first(p);
      await p.locator(black).first().waitFor({ state: 'attached', timeout: 20000 }); await p.locator(black).first().scrollIntoViewIfNeeded().catch(() => {}); await shown.waitForTimeout(shots ? 900 : 200);
      if (shots) await shown.screenshot({ path: join(shots, `keys-${name}-${width}.png`) });
      const m = await measure(p, white, black, up === 'up'), top = Math.max(...m.list.map(k => Math.abs(k.top))), of = k => [Math.min(...m.list.map(b => b[k])), Math.max(...m.list.map(b => b[k]))].map(v => v.toFixed(3)).join(' to ');
      console.log(`${name} ${size}: ${m.list.length} black over ${m.whites} white; off the back by ${top.toFixed(2)} px; long ${of('long')}; wide ${of('wide')}; lean ${of('lean')}`);
      if (SAY) continue;
      assert(m.list.length > 1, 'black keys'); assert(top <= 1, 'flush with the back: ' + top);
      const has = new Set(m.list.map(k => k.gap));
      for (const k of m.list) {
        assert(k.long > 0.615 && k.long < 0.665, 'as long as a black key is: ' + k.long); assert(k.wide > 0.55 && k.wide < 0.62, 'as wide: ' + k.wide);
        const l = has.has(k.gap - 1), r = has.has(k.gap + 1); // (one with none beside it, at an end of the keyboard, may be either)
        if (l && r) assert(Math.abs(k.lean) < 0.04, 'G sharp in the middle: ' + k.lean);
        else if (l || r) assert(l ? k.lean > 0.05 && k.lean < 0.2 : k.lean < -0.05 && k.lean > -0.2, (l ? 'to the right: ' : 'to the left: ') + k.lean);
      }
    } catch (e) { wrong.push(`${name} ${size}: ${String(e.message).split('\n')[0]}`); console.log('  WRONG', wrong.at(-1)); }
    await shown?.close();
  }
  await context.close();
}
await browser.close();
if (!SAY) assert.deepEqual(wrong, []);
console.log('keybeds ok');
