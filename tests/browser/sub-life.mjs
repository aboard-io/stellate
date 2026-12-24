// A Sub of cells in the note editor (ui/daw-writing.js): chosen, its rule and first picture picked, seen to grow while it plays and
// to begin again, kept as notes; and one sent from Life Lab's room to the song.
import assert from 'node:assert/strict';
import {chromium, home} from './site.mjs';
import {room, whole} from './room.mjs';
const b = await chromium.launch({args: ['--autoplay-policy=no-user-gesture-required']}), errors = [];
const open = async size => {
  const p = await b.newPage({viewport: size}); p.setDefaultTimeout(20000); p.on('pageerror', e => errors.push(e.message)); await p.goto(home()); await whole(p);
  await p.evaluate(() => { window.S88Surface.visit('song', 0); const g = window.S88Surface.page.g, s = S88.song, t = s.tracks.findIndex(x => x.mode === 0), i = s.sections.findIndex((_, q) => g.patAt(q, t) >= 0), at = ['tracks', t, 'patterns', g.patAt(i, t)]; window.where = at; window.part = i; g.U.t = t; g.U.k = i; g.U.tab = 'notes'; g.U.shut = false;
    S88Doc.dispatch([S88Ops.set([...at, 'notes'], []), S88Ops.set([...at, 'len'], 16), S88Ops.set([...at, 'subs'], [{s: 0, len: 16, lo: 40, hi: 55, sel: 0, vars: [{rep: 1, notes: []}]}])], {label: 'T'}); g.paint(); });
  await p.waitForTimeout(500); const k = n => p.locator(`[data-k="${n}"]:visible`).first(); await k('more').click(); await k('More for these notes:subs').click(); await k('Its notes:LIFE').click(); await p.waitForTimeout(200); return {p, k};
};
const at = p => p.evaluate(() => { const q = window.where.reduce((o, k) => o[k], S88.song), u = (q.subs || [])[0]; return JSON.parse(JSON.stringify({u, notes: q.notes, ok: [...S88Schema.validate(S88.song)], life: u && u.type === 'LIFE' ? S88SubLife.of(u) : null})); });
try {
  let {p, k} = await open({width: 1440, height: 900}), x = await at(p); assert.equal(x.u.type, 'LIFE'); assert.deepEqual(x.ok, []);
  const pick = async (name, word) => { await k('w:' + name).selectOption({label: word}); await p.waitForTimeout(150); };
  const rules = await k('w:Rule').locator('option').count(); assert(rules > 15, 'the rules, by name: ' + rules);
  const brain = (await k('w:Rule').locator('option').allTextContents()).find(q => /brain/i.test(q)); await pick('Rule', brain); assert.equal((await at(p)).life.rule, 'B2/S/C3');
  await pick('Rule', 'Conway'); await pick('Begins as', 'Acorn'); assert.equal((await at(p)).life.cells.length, 7); await p.evaluate(() => S88Doc.undo()); assert.notEqual((await at(p)).life.cells?.length, 7, 'one step of undo'); await p.evaluate(() => S88Doc.redo());
  await k('w:Another').click(); await p.waitForTimeout(150); assert(!(await at(p)).life.cells, 'a new one at random'); await pick('At its end', 'Stays'); assert.equal((await at(p)).life.end, 'HOLD');
  // it plays: what sounds the second time round is the rule's next picture, and the same again after a stop
  await pick('Rule', 'Conway'); await pick('Begins as', 'Acorn'); await p.evaluate(() => S88C.exec('sub.life', {k: 0, every: 1}));
  const go = async () => { await p.evaluate(() => { const g = window.S88Surface.page.g; g.U.k = window.part; S88.locate({bar: g.secStart(g.U.k)}); window.heard = {}; const t = window.where[1]; window.eye = setInterval(() => { const s = S88.trackState[t]; if (!S88.transport.playing || !s) return; const n = (S88.status?.heldNotes || [])[t] || [], on = window.heard[s.pass] = window.heard[s.pass] || new Set(); n.forEach(v => on.add(v)); }, 25); });
    await p.evaluate(() => window.S88Surface.page.g.play()); await p.waitForFunction(() => Object.values(window.heard).filter(q => q.size).length >= 2, null, {timeout: 40000}); const n = await p.evaluate(() => { clearInterval(window.eye); return Object.keys(window.heard).length; }); await p.evaluate(() => window.S88Surface.page.g.play()); await p.waitForTimeout(300); return n; };
  assert(await go() >= 2, 'it goes on round after round'); assert(await go() >= 2, 'and again after a stop');
  // kept as notes; undone
  await p.evaluate(() => { const g = window.S88Surface.page.g; g.U.k = window.part; g.U.t = window.where[1]; g.paint(); }); await p.waitForTimeout(200); await k('w:Make it plain notes').click(); await p.waitForTimeout(250); x = await at(p); assert.equal(x.u, undefined); assert(x.notes.length > 0); await p.evaluate(() => S88Doc.undo()); assert.equal((await at(p)).u.type, 'LIFE'); await p.close();
  // a phone: every control inside the page
  ({p, k} = await open({width: 390, height: 844})); await pick('Rule', 'Conway'); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await p.close();
  // from Life Lab, as a pattern of its own
  const lab = await room(b, 'lab:life', {errors, viewport: {width: 1280, height: 900}}); await lab.getByRole('radio', {name: 'ANTS', exact: true}).click(); await lab.getByRole('radio', {name: 'SPIRAL'}).click(); await lab.getByText('KEEP AS SUB').click(); await lab.waitForTimeout(500);
  assert.equal(await lab.evaluate(() => S88.song.tracks.flatMap(t => t.patterns).filter(q => q.name === 'SPIRAL' && q.subs[0].type === 'LIFE' && /^TUR/.test(q.subs[0].life.rule)).length), 1);
  assert.deepEqual(errors, []); console.log('sub-life: ok');
} finally { await b.close(); }
