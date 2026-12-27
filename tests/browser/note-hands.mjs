// The note editor by hand, as the table in the manual says (ui/docs/notes.md): each tool, a note moved, made longer and taken out
// without a menu, the note's own menu with its choices tried first, Step, and Record from the computer's keyboard. At a desk with a
// mouse and on a phone with fingers. (ui/daw-note-hands.js, daw-note-menu.js, daw-note-record.js)
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
/** a page on a track's notes, with N in them and nothing chosen, and hands for it */
async function editor(track, phone) {
  const c = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } });
  const p = await c.newPage(), cdp = phone && await c.newCDPSession(p);
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 400)));
  await p.goto(home(`#t${track}.p3`));
  await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.locator('.draw .roll.ne').waitFor(); await p.waitForTimeout(600);
  const rest = (ms = 250) => p.waitForTimeout(ms), k = q => p.locator(`[data-k="${q}"]:visible`).first();
  const has = () => p.evaluate(() => window.S88C.ctx().pat.notes.map(n => [n.s + (n.o || 0) / 100, n.n, n.l]).sort((x, y) => x[0] - y[0] || x[1] - y[1]));
  const sel = () => p.evaluate(() => { const c = window.S88C.ctx(); return window.S88App.notesParts.sel(c).map(i => { const n = c.pat.notes[i]; return [n.s, n.n]; }).sort((x, y) => x[0] - y[0] || x[1] - y[1]); });
  const put = async (notes, tool) => { await p.evaluate(({ notes, tool }) => { const C = window.S88C, { g } = window.S88Surface.page, { k, t } = g.U; window.S88App.U.track = t; window.S88App.U.roll.editCell = { k, t, p: g.patAt(k, t), existing: true }; C.exec('notes.put', { notes }); C.exec('sel.none'); C.exec(tool); C.exec('roll.snap', { value: 1 }); window.S88Surface.page.g.paint(); }, { notes, tool }); await rest(500); };
  /** where a step and a pitch are, brought into view */
  const at = (s, n) => p.evaluate(({ s, n }) => {
    const cv = document.querySelector('.draw .neg[data-k=roll]'), R = cv.closest('.roll'), c = window.S88C.ctx(), rh = parseFloat(R.style.getPropertyValue('--rh'));
    const row = c.drum ? n : [...R.querySelectorAll('.nekey')].findIndex(e => e.getAttribute('aria-label') === window.S88MusicLabels.noteName(n));
const y = (row + 0.5) * rh, low = R.clientHeight - 90; if (y < R.scrollTop + 12) R.scrollTop = y - 12; else if (y > R.scrollTop + low) R.scrollTop = y - low;
    const x = s * cv.offsetWidth / window.S88Edits.gridLength(c.pat, c.drum), wide = R.clientWidth - R.querySelector('.neh').offsetWidth; if (x < R.scrollLeft) R.scrollLeft = 0; else if (x > R.scrollLeft + wide - 6) R.scrollLeft = x - wide + 30;
    const q = cv.getBoundingClientRect();
    return [q.left + s * q.width / window.S88Edits.gridLength(c.pat, c.drum), q.top + y];
  }, { s, n });
  const touch = (type, l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([x, y], id) => ({ x, y, id })) });
  const drag = async (from, to, { mod, hold = 0 } = {}) => {
    const steps = 8, way = i => [from[0] + (to[0] - from[0]) * i / steps, from[1] + (to[1] - from[1]) * i / steps];
    if (phone) { await touch('touchStart', [from]); await rest(hold); for (let i = 1; i <= steps; ++i) { await touch('touchMove', [way(i)]); await rest(16); } await touch('touchEnd', []); }
    else { if (mod) await p.keyboard.down(mod); await p.mouse.move(...from); await p.mouse.down(); for (let i = 1; i <= steps; ++i) await p.mouse.move(...way(i)); await p.mouse.up(); if (mod) await p.keyboard.up(mod); }
    await rest();
  };
  const press = async (q, o) => { if (phone) await p.touchscreen.tap(...q); else await p.mouse.click(...q, o); await rest(o?.wait ?? 450); };
  const twice = async q => { if (phone) { await p.touchscreen.tap(...q); await p.touchscreen.tap(...q); } else await p.mouse.dblclick(...q); await rest(500); };
  /** two places at once: the second can have moved the first */
  const two = async (a, z) => { await at(...a); const q = await at(...z); return [await at(...a), q]; };
  const steps = () => p.evaluate(() => window.S88Doc.history.length), undo = async () => { await p.evaluate(() => window.S88Doc.undo()); await rest(); };
  const tap = async q => { if (phone) await k(q).tap(); else await k(q).click(); await rest(); };
  return { p, c, two, k, rest, has, sel, put, at, drag, press, twice, steps, undo, tap, touch };
}
const N = (...l) => l.map(([s, n, l = 1]) => ({ s, n, l }));
try {
  // ---- a note is a note whichever tool is in hand
  for (const phone of [false, true]) {
    const e = await editor(2, phone), { has, sel, put, at, drag, press, twice, two, steps, undo, rest } = e, why = phone ? 'phone: ' : 'desk: ';
    for (const tool of ['roll.select', 'roll.draw', 'roll.brush']) {
      const w = why + tool + ': ';
      await put(N([2, 64, 2]), tool);
      await press(await at(3, 64)); assert.deepEqual(await has(), [[2, 64, 2]], w + 'a press writes nothing on a note'); assert.deepEqual(await sel(), [[2, 64]], w + 'and chooses it');
      let was = await steps();
      await drag(...await two([3, 64], [6, 67])); assert.deepEqual(await has(), [[5, 67, 2]], w + 'a drag moves it'); assert.equal(await steps(), was + 1, w + 'in one step of Undo');
      await undo(); assert.deepEqual(await has(), [[2, 64, 2]]);
      await press(await at(3, 64)); was = await steps();
      const [x, y] = await at(4, 64); await drag([x - 3, y], [(await at(7, 64))[0], y]); assert.deepEqual(await has(), [[2, 64, 5]], w + 'a drag on its end makes it longer'); assert.equal(await steps(), was + 1);
      await twice(await at(4, 64)); assert.deepEqual(await has(), [], w + 'a double press takes it out');
    }
    // the track's lock: a note written off its lines, or moved off them, goes to the nearest, and the rows show which they are
    const lines = to => e.p.evaluate(to => { window.S88C.exec('track.lock', { t: window.S88Surface.page.g.U.t, to }); window.S88Surface.page.g.paint(); }, to);
    const onChord = await e.p.evaluate(() => [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71].map(n => window.S88App.lock.put({ ...window.S88.song, tracks: window.S88.song.tracks.map(tr => ({ ...tr, lock: { to: 'chord', pull: 100, grid: 1, time: 0 } })) }, window.S88Surface.page.g.U.t, window.S88Surface.page.g.secStart(window.S88Surface.page.g.U.k) * 16, n).n));
    const off = onChord.findIndex((n, i) => n !== 60 + i);
    await put([], 'roll.draw'); await lines('chord'); await rest(500);
    await press(await at(0, 60 + off)); assert.deepEqual((await has()).map(q => q[1]), [onChord[off]], why + 'a new note is drawn to the chord');
    await put([], 'roll.draw'); await lines('semi'); await rest(500);
    await press(await at(0, 60 + off)); assert.deepEqual((await has()).map(q => q[1]), [60 + off], why + 'and with every key it stays where it was put');
    await e.tap('lock'); await e.p.waitForTimeout(1200); assert(await e.p.locator('.pl-pop button', { hasText: 'Pure ratios' }).count(), why + 'the lock offers ratios'); await e.p.keyboard.press('Escape'); await rest();
    await lines('key');
    // a note that is moved over another cuts it, and one it only passes over is left alone
    await put(N([0, 64, 2], [4, 64, 2], [8, 64, 6]), 'roll.select'); await press(await at(1, 64));
    await drag(...await two([1, 64], [11, 64])); assert.deepEqual(await has(), [[4, 64, 2], [8, 64, 2], [10, 64, 2]], why + 'the one it passed is whole, and the one it lies on is cut');

    // ---- on the empty grid the tool says what happens
    await put([], 'roll.draw'); await e.p.evaluate(() => { window.S88Surface.page.g.U.len = 2; });
    let was = await steps();
    await press(await at(4.5, 65)); assert.deepEqual(await has(), [[4, 65, 2]], why + 'the pencil writes one note'); assert.equal(await steps(), was + 1);
    await drag(...await two([8.5, 65], [12.5, 65]), { hold: 300 }); assert.deepEqual(await has(), [[4, 65, 2], [8, 65, 5]], why + 'as long as it is dragged');
    await put([], 'roll.brush'); was = await steps();
    await drag(...await two([1.5, 65], [6.5, 65])); assert.deepEqual(await has(), [1, 2, 3, 4, 5, 6].map(s => [s, 65, 1]), why + 'the brush writes a run'); assert.equal(await steps(), was + 1, why + 'in one step');
    await put([], 'roll.brush'); await drag(...await two([1.5, 65], [4.5, 68])); assert(new Set((await has()).map(n => n[1])).size === 1, why + 'along one row');
    await put(N([1, 65], [2, 65], [3, 65], [4, 67]), 'roll.eraser'); was = await steps();
    await drag(...await two([0.5, 65], [3.5, 65])); assert.deepEqual(await has(), [[4, 67, 1]], why + 'the eraser takes out what it touches'); assert.equal(await steps(), was + 1);
    await put(N([2, 64, 2], [2, 67, 2], [9, 67, 2]), 'roll.select');
    await drag(...await two([1.2, 68], [5, 63]), { hold: 300 }); assert.deepEqual(await sel(), [[2, 64], [2, 67]], why + 'a box chooses');
    await twice(await at(7.5, 65)); assert.equal((await has()).length, 4, why + 'a double press on the empty grid writes one');
    if (phone) {
      // one finger along the empty grid goes along; the bin and the dots
      await put(N([2, 64, 2]), 'roll.draw'); await drag(...await two([9, 65], [4, 65])); assert.equal((await has()).length, 1, 'a finger that moves writes nothing');
      assert(!await e.k('ne:bin').count()); await press(await at(3, 64)); { const q = await e.k('ne:bin').boundingBox(), n = await at(3, 64); assert(Math.abs(q.y + q.height / 2 - n[1]) < 90, 'the bin is beside its note: ' + [q.y, n[1]]); } await e.tap('ne:bin'); assert.deepEqual(await has(), [], 'the bin takes it out');
      await put(N([2, 64, 4]), 'roll.draw'); await press(await at(3, 64)); await e.tap('ne:dots'); await e.tap('nm:repeat'); await e.tap('nm:every:1/16'); assert.deepEqual(await has(), [2, 3, 4, 5].map(s => [s, 64, 1]), 'and the dots have the menu');
      await put(N([2, 64, 4]), 'roll.draw'); const q = await at(3, 64); await e.touch('touchStart', [q]); await rest(700); await e.touch('touchEnd', []); await rest(); assert(await e.p.locator('.nempop').isVisible(), 'and so has a long press'); assert.deepEqual(await has(), [[2, 64, 4]]);
      await e.p.keyboard.press('Escape'); await put([], 'roll.draw');
      { const [a, b] = await two([1.5, 65], [4.5, 65]); await drag(a, b, { hold: 900 }); assert.deepEqual(await has(), [[1, 65, 4]], 'a finger that has written a note holds it as long as it likes, and draws it out'); assert(!await e.p.locator('.nempop').count(), 'and no menu comes of it'); }
      await put(N([2, 64, 4]), 'roll.draw'); await e.touch('touchStart', [q]); await rest(700); await e.touch('touchEnd', []); await rest();
      { await e.p.keyboard.press('Escape'); await put(N([2, 64, 2]), 'roll.draw'); const [a, b] = await two([2.5, 64], [6.5, 64]); await drag(a, b, { hold: 900 }); assert.deepEqual(await has(), [[6, 64, 2]], 'a note held for long is still in the hand'); assert(!await e.p.locator('.nempop').count()); await put(N([2, 64, 4]), 'roll.draw'); await e.touch('touchStart', [q]); await rest(700); await e.touch('touchEnd', []); await rest(); }
      const m = await e.p.locator('.nempop').boundingBox(); assert(m.x >= 0 && m.x + m.width <= 390 && m.y >= 0 && m.y + m.height <= 844, 'the menu is in the window: ' + JSON.stringify(m));
      await e.p.keyboard.press('Escape');
    } else {
      // Shift adds and keeps straight, Alt copies, Cmd draws a box with any tool, Delete removes
      await put(N([2, 64, 2], [8, 67, 2]), 'roll.draw');
      await press(await at(3, 64)); await e.p.keyboard.down('Shift'); await press(await at(9, 67)); await e.p.keyboard.up('Shift'); assert.equal((await sel()).length, 2, 'Shift adds'); 
      await e.p.evaluate(() => window.S88C.run('roll.select')); await drag(...await two([3, 64], [5, 65]), { mod: 'Shift' }); assert.deepEqual(await has(), [[4, 64, 2], [10, 67, 2]], 'Shift keeps it straight');
      await drag(...await two([5, 64], [5, 60]), { mod: 'Alt' }); assert.equal((await has()).length, 4, 'Alt copies');
      await put(N([2, 64, 2], [8, 67, 2]), 'roll.draw'); await drag(...await two([0.5, 70], [12, 62]), { mod: process.platform === 'darwin' ? 'Meta' : 'Control' }); assert.equal((await sel()).length, 2, 'a box with the pencil in hand'); assert.equal((await has()).length, 2);
      await e.p.keyboard.press('Delete'); await rest(); assert.deepEqual(await has(), [], 'Delete');
      // the pointer says what is in hand
      const shape = async q => { await e.p.mouse.move(...q); await rest(60); return e.p.evaluate(() => document.querySelector('.draw .neg[data-k=roll]').style.cursor || document.querySelector('.draw .neg canvas').style.cursor); };
      await put(N([2, 64, 4]), 'roll.draw'); assert.match(await shape(await at(9, 66)), /svg/); assert.equal(await shape(await at(3, 64)), 'move'); const [x, y] = await at(6, 64); assert.equal(await shape([x - 3, y]), 'ew-resize');
    }
    await e.c.close();
  }
  // ---- drums: the same, and a hit has no length
  for (const phone of [false, true]) {
    const e = await editor(0, phone), { has, put, at, drag, press, twice, two } = e, why = (phone ? 'phone' : 'desk') + ' drums: ';
    await put([], 'roll.draw'); await press(await at(4.5, 1)); assert.deepEqual(await has(), [[4, 1, 1]], why + 'one hit');
    await press(await at(4.5, 1)); assert.deepEqual(await has(), [], why + 'the next press of the pencil takes it out'); await press(await at(4.5, 1)); assert.deepEqual(await has(), [[4, 1, 1]], why + 'and the next writes it again');
    await drag(...await two([4.5, 1], [6.5, 2])); assert.deepEqual(await has(), [[6, 2, 1]], why + 'and a drag moves it');
    await put([[6, 2, 1]].map(([s, n, l]) => ({ s, n, l, v: 100, p: 100, r: 1, c: 0, g: 0, a: 0 })), 'roll.select'); await press(await at(6.5, 2)); assert.deepEqual(await has(), [[6, 2, 1]], why + 'Select: a press chooses it');
    await twice(await at(6.5, 2)); assert.deepEqual(await has(), [], why + 'twice takes it out');
    await put([], 'roll.brush'); await drag(...await two([0.5, 1], [5.5, 1])); assert.equal((await has()).length, 6, why + 'the brush');
    await e.c.close();
  }
  // ---- the note's menu at a desk: a choice is tried under the pointer, and written by a press
  {
    const e = await editor(2, false), { p, has, put, at, press, steps, tap, k, rest, sel } = e;
    await put(N([0, 60, 4], [0, 64, 4], [0, 67, 4]), 'roll.select'); await p.evaluate(() => window.S88C.exec('sel.all')); const was = await steps(), before = await has();
    await press(await at(1, 64), { button: 'right' }); await k('nm:arp').hover(); await rest(100); await k('nm:every:1/16').hover(); await rest(150);
    assert.equal((await has()).length, 4, 'tried'); assert.equal(await steps(), was, 'and no step of Undo');
    await p.keyboard.press('Escape'); await rest(); assert.deepEqual(await has(), before, 'and gone again'); assert.equal((await sel()).length, 3);
    await press(await at(1, 64), { button: 'right' }); await k('nm:arp').hover(); await tap('nm:every:1/16'); assert.deepEqual((await has()).map(n => n[1]), [60, 64, 67, 60]); assert.equal(await steps(), was + 1);
    await put(N([0, 60, 4]), 'roll.select'); await press(await at(8.2, 62), { button: 'right' }); await tap('nm:one'); assert.equal((await has()).length, 2); assert.equal((await has())[1][0], 8);
    // what More had stands in the bar: each a press away
    for (const q of ['time', 'pitch', 'loud', 'view']) { await tap('notes:' + q); assert(await p.locator('.pl-pop').isVisible(), q); if (q === 'pitch') { await tap('What a press writes:1'); await tap('What a press writes:0'); } await p.keyboard.press('Escape'); assert.equal(await p.locator('.pl-pop').count(), 0, 'Escape closes ' + q); }
    await put(N([0, 60, 4]), 'roll.select'); await tap('notes:pitch'); await tap('w:Octave up'); await p.keyboard.press('Escape'); assert.deepEqual(await has(), [[0, 72, 4]]);
    for (const q of ['transforms', 'plays', 'subs']) { await tap('notes:' + q); assert(await p.locator('.nemore').isVisible(), q); await tap('notes:close'); assert.equal(await p.locator('.nemore').count(), 0); }

    // ---- Step, from the computer's keyboard: no letter runs anything else
    await put([], 'roll.draw'); await tap('ne:step'); assert.equal(await k('ne:keys').getAttribute('aria-pressed'), 'true');
    const song = () => p.evaluate(() => JSON.stringify([window.S88.song.tracks.map(t => [t.mute, t.solo, t.arm]), window.S88.transport.rec, !!document.querySelector('.track .lanes')])), quiet = await song();
    const base = await p.evaluate(() => window.S88DawRecord.base(2)), key = async (...l) => { for (const c of l) await p.keyboard.down(c); for (const c of l) await p.keyboard.up(c); await rest(120); };
    await key('a'); await key('d', 'g'); await key(' '); await key('h'); await key('Enter');
    assert.deepEqual(await has(), [[0, base, 1], [1, base + 4, 1], [1, base + 7, 1], [3, base + 9, 2]], 'a note, a chord, a rest, a tie');
    await key('Backspace'); assert.deepEqual((await has()).at(-1), [3, base + 9, 1], 'back takes the tie'); await key('Backspace'); assert.equal((await has()).length, 3, 'and the note');
    await key('m'); await key('r'); await key('s'); assert.equal(await song(), quiet, 'm, r and s are only the keyboard’s'); assert.equal((await has()).length, 4);
    await key('ArrowLeft'); await key('ArrowLeft'); await key('x'); await key('a'); assert(await p.evaluate(n => window.S88C.ctx().pat.notes.some(q => q.s === 2 && q.n === n), base + 12), 'the arrows move the place and x the octave'); await key('z');
    await tap('Step length:1/8'); await tap('Kind of step:TRIPLET'); await key('ArrowRight'); const s0 = (await has()).length; await key('a'); await key('a'); await key('a'); assert.equal((await has()).length, s0 + 3);
    // to the end, and past it when there may be more of it
    await p.evaluate(() => { const C = window.S88C; C.exec('pattern.len', { value: 16 }); C.exec('notes.put', { notes: [] }); }); await rest(); await tap('Kind of step:'); await tap('Step length:1/4');
    await p.locator('.draw .ner').click({ position: { x: 4, y: 8 } }); await rest(); for (let i = 0; i < 5; ++i) await key('a'); assert.deepEqual((await has()).map(n => n[0]), [0, 4, 8, 12], 'a full part takes no more'); assert(await p.locator('.nerec .full').isVisible());
    await tap('step:grow'); await key('a'); assert.deepEqual((await has()).map(n => n[0]), [0, 4, 8, 12, 16]); assert.equal(await p.evaluate(() => window.S88C.ctx().pat.len), 32);
    await key('Escape'); assert.equal(await k('ne:step').getAttribute('aria-pressed'), 'false'); assert.equal(await k('ne:keys').getAttribute('aria-pressed'), 'false', 'the letters go with it');

    // ---- Record, with the letters: it counts first, and the first note may come a little early
    await p.evaluate(() => { const C = window.S88C; C.exec('notes.put', { notes: [] }); C.exec('pattern.len', { value: 32 }); C.exec('song.bpm', { value: 120 }); }); await rest();
    await tap('ne:rec'); assert.equal(await k('ne:keys').getAttribute('aria-pressed'), 'true', 'Record brings the keys');
    await p.waitForFunction(() => /^[1-4]$/.test(document.querySelector('[data-count]')?.textContent), null, { timeout: 5000 });
    await p.waitForFunction(() => window.S88.transport.rec && window.S88App.playing(), null, { timeout: 10000 });
    await rest(400); await p.keyboard.down('d'); await rest(200); await p.keyboard.up('d'); await rest(300); await p.keyboard.down('g'); await rest(200); await p.keyboard.up('g');
    await p.waitForFunction(() => window.S88C.ctx().pat.notes.length >= 2, null, { timeout: 8000 }); assert.deepEqual([...new Set((await has()).map(n => n[1]))].sort(), [base + 4, base + 7]);
    await tap('ne:rec'); await p.waitForFunction(() => !window.S88.transport.rec, null, { timeout: 5000 });
    await e.c.close();
  }
  // ---- Step on a drum track: the keys are the drums, each in its row; and on a phone, by the pads on the page
  {
    const e = await editor(0, false); await e.put([], 'roll.draw'); await e.tap('ne:step'); for (const c of 'qwq') { await e.p.keyboard.press(c); await e.rest(120); } assert.deepEqual(await e.has(), [[0, 0, 1], [1, 1, 1], [2, 0, 1]]); await e.c.close();
    const f = await editor(2, true); await f.put([], 'roll.draw'); await f.tap('ne:step'); for (const i of [0, 2]) { await f.p.locator('.nerec .py-w').nth(i).tap(); await f.rest(200); } assert.deepEqual((await f.has()).map(n => n[0]), [0, 1], 'a finger on the keys'); await f.tap('step:rest'); await f.tap('step:back'); await f.tap('step:back'); assert.equal((await f.has()).length, 1);
    assert.equal(await f.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await f.c.close();
  }
  assert.deepEqual(errors, []);
  console.log('ok   the note editor by hand, its menu, Step and Record from the letters, at both sizes');
} catch (e) { console.error(e); if (errors.length) console.error(errors); process.exitCode = 1; } finally { await b.close(); }
