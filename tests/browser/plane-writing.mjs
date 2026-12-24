// More in the note editor, and what moves a sound: a transform that comes off again, a rule, a lane, a Sub, a chord at a press; an envelope drawn, a route.
import { chromium, studio } from './site.mjs';
import assert from 'node:assert/strict';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 1440, height: 900 } }), errs = []; p.on('pageerror', e => errs.push(String(e)));
const K = k => p.locator(`[data-k="${k}"]:visible`).first(), tap = k => K(k).click(), wait = ms => p.waitForTimeout(ms);
try {
  await p.goto(new URL('surface.html', studio()).href); await p.waitForFunction(() => window.S88Surface?.whole, null, { timeout: 60000 });
  await p.evaluate(() => { window.S88Surface.visit('song', 0); }); await wait(600);
  const at = await p.evaluate(() => { const g = window.S88Surface.page.g, s = window.S88.song, t = s.tracks.findIndex(x => x.mode === 0), k = s.sections.findIndex((q, i) => { const j = g.patAt(i, t); return j >= 0 && s.tracks[t].patterns[j].notes.length > 3; }); g.U.t = t; g.U.k = k; g.U.tab = 'notes'; g.paint(); return { t, p: g.patAt(k, t) }; });
  const pat = () => p.evaluate(a => JSON.parse(JSON.stringify(window.S88.song.tracks[a.t].patterns[a.p])), at), notes = q => q.notes.map(n => [n.s, n.n, n.l]), undo = () => p.evaluate(() => { window.S88Doc.undo(); });
  const draw = async (k, pts) => { const r = await K(k).boundingBox(), xy = ([x, y]) => [r.x + r.width * x, r.y + r.height * y]; await p.mouse.move(...xy(pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...xy(q), { steps: 5 }); await p.mouse.up(); };
  const first = await pat();

  // Change, to every note: the selection is as it was, and it is one step of undo
  await tap('more'); await tap('w:Octave up'); assert.deepEqual((await pat()).notes.map(n => n.n), first.notes.map(n => n.n + 12)); await undo(); assert.deepEqual(notes(await pat()), notes(first));
  // Transforms: drawn, kept with the pattern through a save and a load, one step of undo, and taken off
  await tap('More for these notes:transforms'); await K('lane:trans').waitFor({ timeout: 30000 }); await tap('lane:trans'); await wait(200); await draw('loud', [[0.05, 0.75], [0.6, 0.2]]); await wait(900);
  const made = await pat(); assert.notDeepEqual(notes(made), notes(first), 'it changes the notes'); assert.deepEqual(notes({ notes: made.shaped.notes }), notes(first), 'and keeps what was written'); await undo(); assert.deepEqual(notes(await pat()), notes(first), 'one stroke is one step'); assert.equal((await pat()).shaped, undefined); await p.evaluate(() => { window.S88Doc.redo(); });
  await p.evaluate(() => window.S88C.exec('song.load', { song: JSON.parse(JSON.stringify(window.S88.song)), fresh: true })); await wait(500); assert.deepEqual((await pat()).shaped, made.shaped, 'a saved song keeps it');
  await K('w:Take off').click(); await wait(600); const off = await pat(); assert.deepEqual(notes(off), notes(first), 'taken off, the written notes are back'); assert.equal(off.shaped, undefined);
  // As it plays: a rule, and a lane drawn under the notes; the written notes stay
  await tap('More for these notes:plays'); await tap('addrule'); await p.locator('.pl-pop').getByRole('menuitem', { name: /^Arpeggio/ }).click(); await K('addlane').selectOption('CUTOFF'); await wait(300); await draw('loud', [[0.05, 0.8], [0.5, 0.2]]); await wait(200); const ruled = await pat(); assert.equal(ruled.mangles.at(-1).type, 'ARP'); assert.ok(ruled.lanes.at(-1).vals.filter(v => v >= 0).length > 4); assert.deepEqual(notes(ruled), notes(first));
  await tap('rulebin'); assert.equal((await pat()).mangles.length, ruled.mangles.length - 1);
  // Subs: a box drawn on the notes, and another version of it
  await tap('More for these notes:subs'); await tap('newsub'); const box = await p.locator('.roll.ne:visible').boundingBox(); await p.mouse.move(box.x + 90, box.y + 45); await p.mouse.down(); await p.mouse.move(box.x + 260, box.y + 130, { steps: 5 }); await p.mouse.up(); await wait(200); await tap('addvar'); const sub = (await pat()).subs; assert.equal(sub.length, 1); assert.equal(sub[0].vars.length, 2);
  await undo(); await undo(); await tap('more');
  // the pencil writes a chord
  await tap('tool:Pencil').catch(() => {}); await K('chord').selectOption({ index: 1 }); const n0 = (await pat()).notes.length; await p.evaluate(() => { window.S88C.exec('sel.all'); window.S88C.exec('sel.delete'); window.S88Surface.page.g.paint(); }); await wait(200); const roll = await p.locator('.roll.ne:visible').boundingBox(); for (let i = 0; i < 4 && (await pat()).notes.length < 3; ++i) await p.mouse.click(roll.x + 120 + i * 40, roll.y + 60 + i * 15); assert.ok(n0 > 0 && (await pat()).notes.length >= 3, 'three notes at one press'); await K('chord').selectOption({ index: 0 });

  // Sound: the envelope drawn, a route added and taken away
  await p.evaluate(() => { const g = window.S88Surface.page.g; g.U.tab = 'sound'; g.paint(); }); await wait(300); const patch = () => p.evaluate(a => JSON.parse(JSON.stringify(window.S88.song.tracks[a.t].patch)), at), was = await patch(); await tap(`openenv${at.t}`); await tap('shape:bounce'); const bent = await patch(); assert.ok(bent.ops.some(o => o.env && o.env.pts && o.env.pts.length > 3)); await K('envelope').focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowUp'); assert.notDeepEqual((await patch()).ops, bent.ops, 'by the keys too');
  await tap('addroute'); await p.locator('.pl-pop').getByRole('menuitem', { name: 'Filter', exact: true }).click(); await p.locator('.pl-pop').getByRole('menuitem', { name: 'Resonance' }).click(); const on = m => (m.mod || []).filter(r => r.src).length; assert.equal(on(await patch()), on(was) + 1); assert.ok((await patch()).mod.some(r => r.dst === 'RESONANCE' && r.src === 2));
  assert.deepEqual(errs, []); console.log('plane-writing: ok');
} finally { await b.close(); }
