// Drive, Pitch fix and Walnut on the shared face (ui/kit/fx-face.js): their pictures and handles, at 1280 and at 390.
//   node tests/browser/run.mjs fx-face-more   SHOTS=dir keeps the pictures
import assert from 'node:assert/strict';
import { chromium, home } from './site.mjs';
import { room } from './room.mjs';
import { fakeTaps } from './fake-taps.mjs';
const b = await chromium.launch(), errors = [], ok = t => console.log('ok   ' + t), SHOTS = process.env.SHOTS;
/** a page with these effects on its first tuned sound, at the start of the chain */
const open = async (width, height, types, more = {}) => {
  const p = await b.newPage({ viewport: { width, height }, ...more });
  p.on('pageerror', e => errors.push(String(e.stack).slice(0, 300)));
  p.on('console', m => m.type() === 'error' && /attribute|NaN/.test(m.text()) && errors.push(m.text().slice(0, 200)));
  await p.goto(home('')); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  const t = await p.evaluate(types => {
    const t = window.S88.song.tracks.findIndex(x => x.mode === 0), C = window.S88C;
    while ((window.S88.song.tracks[t].inserts || []).length && C.exec('insert.remove', { t, slot: 0 }) !== false);
    for (const type of types) C.exec('insert.add', { t, type });
    const g = window.S88Surface.page.g; Object.assign(g.U, { t, tab: 'effects', shut: false }); g.paint(); return t;
  }, types);
  const id = slot => `tracks.${t}.inserts.${slot}`, rest = (ms = 250) => p.waitForTimeout(ms);
  return { p, t, id, rest, song: slot => p.evaluate(([t, s]) => window.S88.song.tracks[t].inserts[s], [t, slot]),
    undo: () => p.evaluate(() => window.S88Doc.undo()),
    shot: async n => { if (SHOTS) await p.screenshot({ path: SHOTS + '/' + n + '.png' }); },
    face: async slot => { await p.locator(`[data-k="${id(slot)}.open"]`).first().click(); await p.locator('.ff').waitFor(); await rest(900); } };
};
/** nothing past the edge of the face, no words over each other in its picture, every handle inside it */
const tidy = async (p, why) => {
  const bad = await p.evaluate(() => {
    const f = document.querySelector('.ff'), F = f.getBoundingClientRect(), out = [];
    if (f.scrollWidth > f.clientWidth + 1) out.push('it goes sideways');
    for (const e of f.querySelectorAll('button, select, [role=slider], .ff-name, .ff-say')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < F.left - 1 || r.right > F.right + 1)) out.push('past the edge: ' + (e.dataset.k || e.className)); }
    const box = f.querySelector('.ff-pic').getBoundingClientRect(), words = [...f.querySelectorAll('.ff-pic text')].map(e => [e.textContent, e.getBoundingClientRect()]).filter(q => q[1].width);
    for (const [a, r] of words) if (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 2) out.push('outside the picture: ' + a);
    words.forEach(([a, r], i) => words.slice(i + 1).forEach(([c, q]) => { if (r.left < q.right - 1 && q.left < r.right - 1 && r.top + 3 < q.bottom - 3 && q.top + 3 < r.bottom - 3) out.push(a + ' over ' + c); }));
    return out;
  });
  assert.deepEqual(bad, [], why);
};
/** every handle: named, moved by a key and by the mouse, one step of undo each */
async function handles(d, read, name) {
  const { p, rest } = d, all = p.locator('.ff-pic [role=slider]'), n = await all.count(), said = [];
  for (let i = 0; i < n; ++i) {
    const h = all.nth(i), was = JSON.stringify(await read()), label = await h.getAttribute('aria-label'); said.push(label);
    assert(label && await h.getAttribute('aria-valuetext'), 'a name and a value');
    await h.focus(); await p.keyboard.press('ArrowUp'); await rest(80);
    if (JSON.stringify(await read()) === was) { await p.keyboard.press('ArrowDown'); await rest(80); }
    assert.notEqual(JSON.stringify(await read()), was, name + ', ' + label + ' by its keys'); await d.undo(); await rest(120);
    assert.equal(JSON.stringify(await read()), was, 'a key is one step of undo');
    let moved = false;
    for (const [x, y] of [[60, 0], [-60, 0], [0, 50], [0, -50]]) {
      const r = await h.boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + x / 2, cy + y / 2, { steps: 3 }); await p.mouse.move(cx + x, cy + y, { steps: 3 }); await rest(60); await p.mouse.up(); await rest(120);
      if (JSON.stringify(await read()) === was) continue;
      moved = true; await d.undo(); await rest(120); assert.equal(JSON.stringify(await read()), was, name + ', ' + label + ': a drag is one step of undo'); break;
    }
    assert(moved, name + ', ' + label + ' by the mouse');
  }
  ok(name + ': ' + said.join(', ') + ', by hand and by keys'); return n;
}
const word = p => p.locator('.ff-word').textContent();
const small = p => p.evaluate(() => [...document.querySelectorAll('.ff button, .ff select, .ff [role=slider]')].filter(e => e.offsetParent !== null)
  .map(e => { const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'); return [e.dataset.k || e.className, Math.max(r.width, parseFloat(a.width) || 0), Math.max(r.height, parseFloat(a.height) || 0)]; }).filter(q => q[1] < 43 || q[2] < 43));

try {
  const NAMES = ['DRIVE', 'PITCH FIX'], d = await open(1280, 800, NAMES), { p, rest } = d;
  await d.shot('strips');
  for (const [slot, name] of [[0, 'drive'], [1, 'pitch']]) {
    await d.face(slot); await rest(800); await tidy(p, name); await d.shot(name);
    assert(['Settings', 'Test'].includes(await word(p)), name + ' is not live while nothing plays: ' + await word(p));
    assert.equal(await p.locator('.ff-listen').count(), 1);
    if (name === 'drive') assert.match(await p.locator('.ff-side').textContent(), /Test|Settings/);
    const n = await handles(d, async () => (await d.song(slot)).p, name); assert(n >= 2);
    await p.locator('.ff-preset').click(); const items = await p.locator('[role^=menuitem]').allTextContents(); assert(items.length >= 6, items.join()); await d.shot(name + '-presets'); await p.keyboard.press('Escape'); await rest();
    if (!await p.locator('.ff').count()) await d.face(slot);
    await p.locator('.ff-wider').click(); await rest(400); await tidy(p, name + ', More'); await d.shot(name + '-more');
    if (name === 'pitch') {
      assert.equal(await p.locator('.ff-name').filter({ hasText: 'Singing now' }).count(), 1);
      assert.equal(await p.locator('.ff-name').filter({ hasText: /^Live$/ }).count(), 0);
    }
    await p.locator('.ff-close').click(); await rest();
  }
  // the preset that is hard and robotic, and its picture
  const original = await d.song(1);
  await d.face(1); await p.locator('.ff-preset').click(); await p.getByText('Compare two versions').click();
  await p.locator('.ff-preset').click(); await p.getByText('Hard and robotic').click(); await rest();
  await d.shot('pitch-comparing'); await p.locator('.ff-close').click(); await rest();
  assert.deepEqual(await d.song(1), original, 'closing discards both versions');
  await d.face(1); await p.locator('.ff-preset').click(); await p.getByText('Hard and robotic').click(); await rest(900);
  assert.deepEqual((await d.song(1)).p.slice(3, 6), [0, 100, 0]); await d.shot('pitch-hard'); await p.locator('.ff-close').click();
  // as they look while it plays, from a stand-in
  await p.evaluate(fakeTaps);
  for (const [slot, name] of [[0, 'drive'], [1, 'pitch']]) {
    await d.face(slot); await p.evaluate(() => window.fakeTaps.run(400)); await rest(300); await tidy(p, name + ', playing'); assert.equal(await word(p), 'Test', 'a stand-in is never Live'); await d.shot(name + '-playing'); await p.locator('.ff-close').click(); await rest();
  }
  ok('they follow what the engine says');
  await p.close();

  const m = await open(390, 844, NAMES, { hasTouch: true, isMobile: true });
  for (const [slot, name] of [[0, 'drive'], [1, 'pitch']]) {
    await m.face(slot); await m.rest(500); await tidy(m.p, name + ' on a phone'); await m.shot(name + '-phone'); assert.deepEqual(await small(m.p), [], name + ': 44 px for a finger');
    await m.p.locator('.ff-close').tap(); await m.rest();
  }
  ok('at 390 they are laid out again, with room for a finger');

  // ---- the order of the effects asks for the second input in the effect's own word
  { const o = await open(1280, 800, []); await o.p.evaluate(t => window.S88C.exec('insert.makeRoom', { t, key: t ? 0 : 1 }), o.t); await o.rest(600);
    assert.match(await o.p.locator('.mx-key').first().innerText(), /^Hears/); await o.shot('order'); await o.p.close(); ok('the order says Hears for Pump'); }

  // ---- WALNUT: an instrument, whose settings are its rack's own knobs
  for (const [w, ht, name, more] of [[1280, 860, 'walnut', {}], [390, 844, 'walnut-phone', { hasTouch: true, isMobile: true }]]) {
    const q = await room(b, 'room:face', { errors, viewport: { width: w, height: ht }, ...more }), rest = (ms = 250) => q.page.waitForTimeout(ms);
    const wrong = await q.evaluate(async () => {
      const src = await (await fetch('spl/racks/walnut.spl')).text(), r = await S88Racks.run(src, { lib: n => S88App.splHost.lib(n) });
      if (!r.ok) return r.error;
      S88Doc.load(S88Ops.applyAll(JSON.parse(JSON.stringify(S88.song)), S88Racks.mountOps(S88.song, 0, r.built[0], {})));
      const g = S88Surface.page.g; g.U.t = 0; g.paint(); return '';
    });
    assert.equal(wrong, ''); await q.locator('.ff').waitFor(); await rest(700);
    if (SHOTS) await q.page.screenshot({ path: SHOTS + '/' + name + '.png' });
    await tidy(q.page, name); assert.equal(await word(q.page), 'Settings');
    assert.match(await q.locator('.ff-side').textContent(), /Settings/);
    assert.equal(await q.locator('.ff-listen').count(), 0);
    assert.equal(await q.locator('.ff-on').count(), 0, 'an instrument has no switch here');
    if (more.isMobile) { assert.deepEqual(await small(q.page), [], '44 px for a finger'); await q.page.close(); continue; }
    const read = () => q.evaluate(() => S88Hosts.nativeFace(S88.song, 0).p);
    assert.equal(await handles({ p: q.page, rest, undo: () => q.evaluate(() => S88Doc.undo()) }, read, name), 6);
    // one of the six is a move already (RACK 1), so a wave can move it from here
    await q.locator('.ff-preset').click(); await q.page.getByText('Slow brass').click(); await rest(400);
    assert.equal(await q.locator('.ff-preset').textContent(), 'Slow brass'); if (SHOTS) await q.page.screenshot({ path: SHOTS + '/walnut-brass.png' });
    await q.evaluate(() => S88Doc.undo()); await rest(); assert.notEqual(await q.locator('.ff-preset').textContent(), 'Slow brass', 'a preset is one step of undo');
    await q.locator('.ff-wider').click(); await rest(400); await tidy(q.page, 'Walnut, More'); if (SHOTS) await q.page.screenshot({ path: SHOTS + '/walnut-more.png', fullPage: true });
    await q.locator('.ff-wider').click(); await q.locator('[data-k=openrack]').click(); await q.locator('[data-rk-node$="i_cutoff"]').first().waitFor({ timeout: 60000 }); assert.equal(await q.locator('.ff').count(), 0); await rest(800);
    if (SHOTS) await q.page.screenshot({ path: SHOTS + '/walnut-panel.png' });
    await q.page.close();
  }
  ok('Walnut has its face in its room, and its whole panel behind one button');
  assert.deepEqual(errors, []);
} finally { await b.close(); }
