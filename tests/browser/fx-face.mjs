// The face of a built-in effect and its strip (ui/kit/fx-face.js), on Pump and the Compressor: with a mouse, a finger and
// the keyboard, at 1280 and at 390, with the engine's measurements (a stand-in, so the word is Test) and without.
//   node tests/browser/run.mjs fx-face        SHOTS=dir keeps the pictures
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { fakeTaps } from './fake-taps.mjs';
const b = await chromium.launch(), errors = [], ok = t => console.log('ok   ' + t), SHOTS = process.env.SHOTS;
/** a page with a Pump that hears the drums, and a Compressor after it */
const open = async (width, height, more = {}) => {
  const p = await b.newPage({ viewport: { width, height }, ...more });
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300))); p.on('console', m => m.type() === 'error' && /attribute|NaN/.test(m.text()) && errors.push(m.text().slice(0, 200)));
  await p.goto(home('')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const t = await p.evaluate(() => { const s = window.S88.song, t = s.tracks.findIndex(x => x.mode === 0), key = s.tracks.findIndex(x => x.mode === 3), C = window.S88C;
    while ((window.S88.song.tracks[t].inserts || []).length && C.exec('insert.remove', { t, slot: 0 }) !== false);
    C.exec('insert.makeRoom', { t, key }); C.exec('insert.add', { t, type: 'COMPRESSOR' });
    const g = window.S88Surface.page.g; Object.assign(g.U, { t, tab: 'effects', shut: false }); g.paint(); return t; });
  const id = slot => `tracks.${t}.inserts.${slot}`, key = k => p.locator(`.ff [data-k="${k}"]`).first(), rest = (ms = 250) => p.waitForTimeout(ms);
  return { p, t, id, key, rest, song: slot => p.evaluate(([t, s]) => window.S88.song.tracks[t].inserts[s], [t, slot]), undo: () => p.evaluate(() => window.S88Doc.undo()),
    shot: async n => { if (SHOTS) await p.screenshot({ path: SHOTS + '/face-' + n + '.png' }); },
    face: async slot => { const e = p.locator(`[data-k="${id(slot)}.open"]`).first(); await e.click(); await p.locator('.ff').waitFor(); await rest(700); } };
};
/** nothing of the face outside it, no words over each other in its picture */
const tidy = async (p, why) => { const bad = await p.evaluate(() => { const f = document.querySelector('.ff'), F = f.getBoundingClientRect(), out = [];
  if (f.scrollWidth > f.clientWidth + 1) out.push('it goes sideways');
  for (const e of f.querySelectorAll('button, select, [role=slider], .ff-name, .ff-say')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < F.left - 1 || r.right > F.right + 1)) out.push('past the edge: ' + (e.dataset.k || e.className)); }
  const words = [...f.querySelectorAll('.ff-pic text')].map(e => [e.textContent, e.getBoundingClientRect()]).filter(q => q[1].width);
  words.forEach(([a, r], i) => words.slice(i + 1).forEach(([c, q]) => { if (r.left < q.right - 1 && q.left < r.right - 1 && r.top + 3 < q.bottom - 3 && q.top + 3 < r.bottom - 3) out.push(a + ' over ' + c); }));
  return out; }); assert.deepEqual(bad, [], why); };
try {
  // ---- 1280, a mouse and the keyboard
  const d = await open(1280, 800), { p, id, key, rest, song } = d;
  assert.equal(await p.locator('.fst').count(), 2, 'a strip for each'); await d.shot('strip');
  // stopped, each strip is the shape of its settings, and its two bars have their names
  for (const e of await p.locator('.fst').all()) {
    await e.scrollIntoViewIfNeeded();
    await e.locator('.fst-pic path.fs-out').first().waitFor({ state: 'attached' });
    assert.deepEqual(await e.locator('.fst-pic text').allTextContents().then(l => l.slice(-2)), ['In', 'Out']);
  }
  await d.face(0); await tidy(p, 'Pump'); await d.shot('pump');
  assert.ok(['Test', 'Settings', 'Live'].includes(await p.locator('.ff-word').textContent()));
  assert.equal(await p.locator('.ff .hears .ff-name').textContent(), 'Hears');
  const knobs = await p.locator('.ff-main > .ff-set .ff-c').count(); assert(knobs <= 7, 'six settings and what it hears, at most: ' + knobs);
  ok('Pump opens on its picture, with ' + knobs + ' things to set');

  const handle = p.locator('.ff-pic [role=slider]').first(), was = await song(0), r = await handle.boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx, cy + 20, { steps: 4 }); await p.mouse.move(cx, cy + 45, { steps: 4 }); await rest(80);
  assert(await p.locator('.ff-bubble').isVisible(), 'the value over the finger'); assert((await p.locator('.ff-bubble').textContent()).endsWith(await key(id(0) + '.p.0').getAttribute('aria-valuetext')), 'and it is what the knob says'); await d.shot('pump-held');
  await p.mouse.up(); await rest(); const deeper = await song(0); assert(deeper.p[0] > was.p[0], 'drawn down is deeper'); assert.deepEqual(deeper.p.slice(3), was.p.slice(3));
  await d.undo(); await rest(); assert.deepEqual((await song(0)).p, was.p, 'one drag is one step of undo');
  const all = await p.locator('.ff-pic [role=slider]').evaluateAll(l => l.map(e => [e.getAttribute('aria-label'), e.getAttribute('aria-valuetext'), e.tabIndex])); assert(all.length >= 3 && all.every(q => q[0] && q[1] && q[2] === 0), JSON.stringify(all));
  for (let i = 0; i < all.length; ++i) { const before = JSON.stringify((await song(0)).p); await p.locator('.ff-pic [role=slider]').nth(i).focus(); await p.keyboard.press('ArrowUp'); await rest(120); if (JSON.stringify((await song(0)).p) === before) await p.keyboard.press('ArrowDown'); await rest(120); assert.notEqual(JSON.stringify((await song(0)).p), before, all[i][0] + ' by its keys'); await d.undo(); await rest(120); }
  ok('the dip is drawn by hand and by keys: ' + all.map(q => q[0]).join(', '));

  // a number typed, and the way back
  await key(id(0) + '.p.0').focus(); await p.keyboard.press('Enter'); await p.locator('.rg input').fill('42'); await p.keyboard.press('Enter'); await rest(); assert.equal((await song(0)).p[0], 42);
  await key(id(0) + '.p.0').dblclick(); await rest(500); assert.equal((await song(0)).p[0], 70, 'twice goes back to its start'); assert.equal(await p.locator('.ff-type').count(), 0, 'and asks for no number');
  ok('a number is typed, and a double click goes back');

  // a preset, and two versions side by side
  await key(id(0) + '.preset').click(); await p.getByRole('menuitemradio', { name: 'Four on the floor' }).click(); await rest(); assert.equal(await key(id(0) + '.preset').textContent(), 'Four on the floor'); assert.equal((await song(0)).p[3], 0);
  const original = await song(0);
  await key(id(0) + '.preset').click(); await p.getByText('Compare A/B').click(); await rest();
  await key(id(0) + '.preset').click(); await p.getByText('Slow breath').click(); await rest();
  await key(id(0) + '.key').selectOption({ index: 0 });
  await p.locator('.ff-wider').click();
  await key(id(0) + '.mix').focus(); await p.keyboard.press('Enter');
  await p.locator('.rg input').fill('37'); await p.keyboard.press('Enter'); await rest();
  await p.locator('.ff-wider').click();
  assert.deepEqual(await song(0), original);
  await key(id(0) + '.a').click(); await rest();
  assert.equal(await key(id(0) + '.preset').textContent(), 'Four on the floor');
  await key(id(0) + '.b').click(); await rest();
  assert.equal(await key(id(0) + '.preset').textContent(), 'Slow breath');
  assert.deepEqual(await song(0), original);
  assert.ok(await p.locator('.ff-listen').isDisabled());
  await tidy(p, 'comparing'); await d.shot('pump-compare');
  await key(id(0) + '.preset').click(); await p.getByText('Keep this version', { exact: false }).click(); await rest();
  const kept = await song(0); assert.equal(kept.mix, 37); assert.notDeepEqual(kept.p, original.p); assert.ok(!(kept.key >= 0));
  await d.undo(); await rest(); assert.deepEqual(await song(0), original);
  ok('A and B keep separate presets, Mix and trigger, then one Undo');

  // something moves it
  await key(id(0) + '.preset').click(); await p.getByRole('menuitemradio', { name: 'Four on the floor' }).click(); await key(id(0) + '.p.0.menu').click(); await d.shot('move-this'); const src = p.locator('[role^=menuitem]').filter({ hasText: /^LFO 1|Wave 1/i }).first();
  const label = (await src.textContent()).trim(); await src.click(); await rest(300); await d.shot('mover'); await p.keyboard.press('Escape'); await rest();
  assert.equal(await p.locator('.ff .ff-reach').count(), 1, 'its reach along the bar'); assert(await p.locator('.ff-pic .fs-ghost, .ff-pic .fs-reach').count() >= 1, 'and in the picture'); assert.equal(await p.locator('.ff-by button').first().textContent(), label); await tidy(p, 'moved'); await d.shot('moved');
  await p.locator('.ff-by button').first().click(); await p.getByText('Remove', { exact: true }).click(); await rest(); assert.equal(await p.locator('.ff .ff-reach').count(), 0); ok(label + ' moves the depth, is named there, and is taken off there');

  // off, more, listen, close
  await key(id(0) + '.on').click(); await rest(); assert.equal((await song(0)).on, 0); await d.shot('off'); await key(id(0) + '.on').click();
  await p.locator('.ff-wider').click(); await rest(); await tidy(p, 'More'); await d.shot('pump-more'); await p.locator('.ff-wider').click();
  const normal = await song(0);
  await p.evaluate(() => {
    const M = window.S88, call = M.call;
    window.monitorCalls = [];
    M.call = (cmd, ...args) => {
      if (cmd !== 'insertListen') return call(cmd, ...args);
      window.monitorCalls.push(args); return Promise.resolve(true);
    };
  });
  await p.locator('.ff-listen').click(); await rest();
  assert.equal(await p.locator('.ff-listen').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await song(0), normal);
  await p.keyboard.press('Escape'); await rest(); assert.equal(await p.locator('.ff').count(), 0);
  assert.deepEqual(await p.evaluate(() => window.monitorCalls), [[d.t, 0, 0, 1], [d.t, 0, 0, 0]]);
  assert.deepEqual(await song(0), normal);
  assert.equal(await p.evaluate(() => document.activeElement.dataset.k), id(0) + '.open', 'the keyboard is where it was'); ok('off, More, Listen, and Escape goes back to the strip');

  // the engine's measurements
  await p.evaluate(fakeTaps); await d.face(0); await p.evaluate(() => window.fakeTaps.run(300)); await rest(200); assert.equal(await p.locator('.ff-word').textContent(), 'Test', 'a stand-in is never Live'); assert(await p.locator('.ff-pic .fs-out').count() >= 1); await tidy(p, 'playing'); await d.shot('pump-playing');
  assert(await p.evaluate(() => window.fakeTaps.watches.size) <= 8); await p.keyboard.press('Escape'); await rest();
  await d.face(1); await p.evaluate(() => window.fakeTaps.run(400)); await rest(200); await tidy(p, 'Compressor, playing'); await d.shot('compressor-playing');
  assert.match(await p.locator('.ff-side').textContent(), /Settings/);
  assert.equal(await p.locator('.ff .hears .ff-name').textContent(), 'Ducked by');
  assert.equal(await p.locator('.ff-listen').count(), 1);
  await p.locator('.ff .fs').evaluate(el => { el.style.transform = 'translateY(5000px)'; }); await rest(500);
  assert.equal(await p.evaluate(() => [...window.fakeTaps.watches].filter(w => w.kind === 'gain').length), 0);
  await p.emulateMedia({ reducedMotion: 'reduce' }); await rest(500);
  assert.equal(await p.evaluate(() => window.fakeTaps.watches.size), 0);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.locator('.ff-close').click(); await rest();
  // (what is drawn stops asking when it goes)
  await p.evaluate(() => { const g = window.S88Surface.page.g; g.U.tab = 'notes'; g.paint(); }); await rest(600); assert.equal(await p.evaluate(() => window.fakeTaps.watches.size), 0, 'nothing is watched when nothing is seen'); ok('it follows the engine, says Test for a stand-in, and stops when it is not seen');

  // The shortcut promises a particular drum, not the filtered kit.
  await p.evaluate(() => {
    const g = S88Surface.page.g; g.U.tab = 'effects';
    S88C.exec('insert.remove', { t: g.U.t, slot: 0 }); g.paint();
  });
  await p.locator('.dv [data-k^=addfx]').last().click(); await p.locator('.pl-pop').getByRole('menuitem', { name: 'Make room for…', exact: true }).click();
  await p.getByText(/ · Kick/i).first().click(); await rest();
  const room = await song(1); assert.ok(room.keyPad >= 0, JSON.stringify(room));
  await d.shot('kick');

  // twice as large: nothing goes sideways
  const z = await open(640, 400); await z.face(0); await tidy(z.p, 'at 200 %'); await z.shot('zoomed'); await z.p.close();

  // ---- 390, a finger
  const m = await open(390, 844, { hasTouch: true, isMobile: true }); await m.shot('strip-phone');
  for (const [slot, name] of [[0, 'pump'], [1, 'compressor']]) {
    await m.face(slot); await tidy(m.p, name + ' on a phone'); await m.shot(name + '-phone');
    const small = await m.p.evaluate(() => [...document.querySelectorAll('.ff button, .ff select, .ff [role=slider]')].filter(e => e.offsetParent !== null || e.ownerSVGElement).map(e => { const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'), w = Math.max(r.width, parseFloat(a.width) || 0), h = Math.max(r.height, parseFloat(a.height) || 0); return [e.dataset.k || e.className, Math.round(w), Math.round(h)]; }).filter(q => q[1] && (q[1] < 43 || q[2] < 43)));
    assert.deepEqual(small, [], name + ': 44 px for a finger');
    await m.p.locator('.ff-wider').tap(); await m.rest(400); await tidy(m.p, name + ', More, on a phone'); await m.shot(name + '-more-phone'); await m.p.locator('.ff-close').tap(); await m.rest();
  }
  ok('at 390 it is laid out again, with room for a finger');
  assert.deepEqual(errors, []);
} finally { await b.close(); }
