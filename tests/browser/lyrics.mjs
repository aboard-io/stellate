// The lyrics editor and the words under the notes, on a desk and on a phone: what is typed in one is seen in the other, a section
// starts at its own first note, and more than one note at a time is a choice beside them. The commands: tests/commands/lyrics.js.
import { chromium, home } from './site.mjs';
import assert from 'node:assert/strict';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

async function walk(name, width, height) {
  const phone = width < 600, errs = [], p = await (await b.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone })).newPage();
  p.on('pageerror', e => errs.push(String(e)));
  const K = k => p.locator(`[data-k="${k}"]:visible`).first(), wait = ms => p.waitForTimeout(ms), press = async k => { await K(k).scrollIntoViewIfNeeded(); await (phone ? K(k).tap() : K(k).click()); await wait(250); };
  await p.goto(home());
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 90000 });
  // (a singer whose first and last sung sections have notes of their own)
  const { t, at } = await p.evaluate(() => {
    const s = window.S88.song, t = s.tracks.findIndex(x => x.mode < 3 && window.S88App.W.sings(x));
    return { t, at: window.S88App.W.sections(s, t).filter(x => x.notes).map(x => x.k) };
  });
  const tab = async (name, k) => { await p.evaluate(([tab, t, k]) => { const g = window.S88Surface.page.g; Object.assign(g.U, { t, tab, shut: false }); if (k != null) g.U.k = k; g.paint(); }, [name, t, k]); await wait(400); };
  const words = k => p.evaluate(([t, k]) => window.S88App.W.sections(window.S88.song, t)[k], [t, k]), steps = () => p.evaluate(() => window.S88Doc.history.length);
  const undo = () => p.evaluate(() => window.S88C.exec('edit.undo'));
  const sideways = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  // every section is there, and one opens to type in
  await tab('sound');
  assert(await K('vocal.hear').isVisible(), 'the singer has a phrase to hear');
  assert.equal(await p.locator('[data-card="doors"]:visible, [data-card^="zones"]:visible, [data-k="zoneadd"]:visible').count(), 0);
  for (const size of await p.locator('.vp button:visible, .vp [role="slider"]:not([data-song-y], [data-k^="shape."]):visible').evaluateAll(els =>
    els.map(e => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)))) assert(size >= 44, name + ' voice target ' + size);
  // (those without notes, of one name and next to each other, share a line)
  const starts = await p.evaluate(() => window.S88.song.sections.map((_, k) => window.S88Surface.page.g.secStart(k) + 1));
  const listed = (await p.locator('.ly-list .ly-name small:visible').allInnerTexts()).flatMap(x => x.match(/\d+/g).map(Number));
  assert.deepEqual(listed, starts, name + ': every section is listed, in order');
  const lines = await p.locator('.ly-row:visible').count(), rests = await p.locator('.ly-rest .ly-row:visible').count();
  assert.equal(lines - rests, at.length, name + ': and one with notes has a line of its own'); assert(rests > 0, 'one without can be opened too');
  const [first] = at, last = at.at(-1), before = await words(last), was = await steps();
  await press('vocal.sec.' + first);
  assert(await K('vocal.words.' + first).evaluate(e => e === document.activeElement), 'the field has the keyboard');
  await K('vocal.words.' + first).fill('');
  await p.keyboard.type('hello river', { delay: 20 });
  await p.waitForFunction(([t, k]) => window.S88App.W.sections(window.S88.song, t)[k].text.replace(/-/g, '') === 'hello river', [t, first], { timeout: 5000 });
  assert(await K('vocal.words.' + first).evaluate(e => e === document.activeElement), 'and keeps it while the song changes');
  assert.equal((await words(last)).text, before.text, 'no other notes have other words');
  assert(await p.locator('.ly-over').isVisible(), 'it says that notes are over');
  await p.locator('.ly-over button').last().click(); await wait(300);
  assert.equal((await words(first)).silent, true);
  assert.equal(await steps(), was + 1, 'all of it is one step');
  await p.keyboard.press('Escape'); await wait(300);

  // the same words under the notes, and typed there
  await tab('notes', first);
  const n = await steps();
  await press('typewords');
  await p.keyboard.type('sing-ing now ', { delay: 20 });
  await p.keyboard.press('Enter'); await wait(300);
  assert.match((await words(first)).text, /^sing-ing now/, name + ': a space and a hyphen go on to the next note');
  assert.equal(await steps(), n + 1, 'a line of typing is one step');
  assert.equal(await p.locator('.nword').count(), 0);
  await tab('sound');
  assert.match(await K('vocal.words.' + first).inputValue(), /^sing-ing now/, 'and the lyrics editor has them');
  await undo(); await undo(); await wait(300);

  // the choir: one more sings, a fifth over the tune, in another voice
  const op = () => p.evaluate(t => window.S88.choirOf(window.S88.song.tracks[t].patch.ops.find((/** @type {{ type: string }} */ o) => o.type === 'VOICE')), t);
  const many = (await op()).length;
  await press('choir.add.' + t); assert.equal((await op()).length, many + 1);
  await press('choir.part.5'); await press('choir.voice.2');
  assert.deepEqual(await op().then(l => [l.at(-1).sings, l.at(-1).voice]), [5, 2]);
  assert(await sideways() <= 0, name + ': nothing goes sideways');
  if (phone) for (const h of await p.locator('.ly-row:visible, .ch-parts button:visible').evaluateAll((/** @type {Element[]} */ l) => l.map(e => e.getBoundingClientRect().height))) assert(h >= 44, 'a finger has 44 px: ' + h);
  assert.deepEqual(errs, []);
  console.log('ok   ' + name);
}
try { await walk('desk', 1440, 900); await walk('phone', 390, 844); } finally { await b.close(); }
