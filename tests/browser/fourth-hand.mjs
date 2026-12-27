// THE FOURTH HAND by hand (ui/fourth-hand.js): a gear from the palette meshes with what it is set against and turns; parts are moved,
// opened and taken off; the weight, a hammer's body and its steps, a part given to another track, the box's badge and the way back; a
// finger brakes a wheel and the train catches up; what is drawn is what the engine reports; the plate moved and seen near; its notes in
// the song's own editor; the plain view. At both sizes, side by side.
//   SHOTS=folder node tests/browser/run.mjs fourth-hand      ONLY=390 for one size
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, root } from './site.mjs';
import { room } from './room.mjs';

const shots = process.env.SHOTS || join(root, 'build/shots'), errors = [];
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

async function at([width, height]) {
  const phone = width === 390, p = await room(browser, 'lab:fourth-hand', { errors, viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone }), mouse = p.page.mouse;
  const shot = name => p.page.screenshot({ path: join(shots, `fourth-${name}-${width}.png`) }), rest = (ms = 350) => p.page.waitForTimeout(ms);
  const part = k => p.locator(`.fh [data-k="${k}"]`).first(), look = fn => p.evaluate(`(() => { const l = S88FourthHand.page.look(); return (${fn})(l); })()`);
  const state = () => p.evaluate(() => JSON.parse(JSON.stringify(S88LabStore.state('fourth')))), of = (s, kind, k = 0) => s.parts.filter(q => q.kind === kind)[k];
  const undo = async () => { await p.evaluate(() => S88Doc.undo()); await rest(150); }, run = (id, a) => p.evaluate(([id, a]) => S88C.exec('fourth.' + id, a), [id, a]);
  const whole = async () => { await p.evaluate(() => S88FourthHand.page.see('whole')); await rest(120); }, use = async v => { await run('use', { value: v }); await rest(); await whole(); };
  const drag = async (a, b, hold = 60) => { await mouse.move(a[0], a[1]); await mouse.down(); await mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 5 }); await mouse.move(b[0], b[1], { steps: 6 }); await rest(hold); await mouse.up(); await rest(); };
  /** a place on the plate, in mm, in the window */
  const on = (x, y) => p.place(([x, y]) => { const r = document.querySelector('.fh-stage canvas').getBoundingClientRect(), { cam } = S88FourthHand.page.look(); return [r.left + (x - cam.x) * cam.k, r.top + (y - cam.y) * cam.k]; }, [x, y]);
  const cap = id => p.evaluate(id => { const v = S88FourthHand.page.look().plate.parts.get(id); return [v.x, v.y]; }, id);
  const middle = async k => { const b = await part(k).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const open = async id => { await p.evaluate(() => { const b = document.querySelector('.fh [data-k=shut]'); if (b) b.click(); }); await rest(120); await whole(); await mouse.click(...await on(...await cap(id))); await rest(); assert.equal(await look('l => l.chosen'), id, 'a tap on its cap opens it'); };
  const menu = async (k, i) => { await part(k).click(); await rest(150); await p.locator('.pl-pop button').nth(i).click(); await rest(); };
  await rest(700); await shot('first'); assert.equal((await state()).preset, 'lullaby');

  // ---- everything can be reached, nothing goes off the side, nothing is nameless; the bench is what most of the room is
  const fits = () => p.evaluate(() => ({ wide: document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1, small: [...document.querySelectorAll('.fh button:not(.lp-step)')].filter(b => b.offsetWidth && !b.matches('.fh-badge, .fh-tag')).map(b => [b.dataset.k || b.textContent, b.getBoundingClientRect().width, b.getBoundingClientRect().height]).filter(b => Math.min(b[1], b[2]) < (matchMedia('(pointer: coarse)').matches ? 43.9 : 35.9)), nameless: [...document.querySelectorAll('.fh button, .fh canvas[role], .fh select')].filter(b => !(b.getAttribute('aria-label') || b.textContent.trim())).length }));
  const good = { wide: true, small: [], nameless: 0 }; assert.deepEqual(await fits(), good);
  const stage = await p.evaluate(() => { const r = document.querySelector('.fh-stage').getBoundingClientRect(); return [r.width / innerWidth, r.height / innerHeight]; }); assert(stage[0] > 0.999 && stage[1] > (phone ? 0.5 : 0.7), 'edge to edge: ' + stage);
  assert.equal(await p.locator('.fh-bit').count(), 10);

  // ---- near and whole; a hand on bare plate moves it, a wheel turns under no one's hand
  await part('zoom').click(); await rest(150); const k0 = await look('l => l.cam.k'); if (!phone) assert(k0 > 0); await p.evaluate(() => S88FourthHand.page.see('near')); await rest(150);
  let cam = await look('l => l.cam'), a = await on(cam.x + (phone ? 60 : 32), phone ? 92 : 62);
  await drag(a, [a[0] - 120, a[1]]); assert(await look('l => l.cam.x') > cam.x + 8, 'the plate follows the hand'); await whole(); assert(await look('l => l.cam.k') < cam.k);

  // ---- an empty plate: a gear drawn from the palette to the first wheel meshes with it, though the hand is a little off; a box on that
  await use('empty'); let s = await state(); assert.equal(s.parts.length, 0);
  await drag(await middle('tray-gear'), await on(33, 38)); s = await state(); assert.equal(s.parts.length, 1); assert.equal(s.parts[0].by, 1, 'it is set against the first wheel');
  const g = await cap(2); assert(Math.abs(Math.hypot(g[0] - 17, g[1] - 25) - 20) < 1e-6, 'as far off as the teeth say'); await whole();
  await p.evaluate(() => { const b = document.querySelector('.fh [data-k=shut]'); if (b) b.click(); }); await rest(120);
  await drag(await middle('tray-box'), await on(g[0] + 10, g[1] + 16)); s = await state(); assert.equal(s.parts[1].kind, 'box'); assert.equal(s.parts[1].by, 2);
  await undo(); assert.equal((await state()).parts.length, 1, 'one step'); await p.evaluate(() => S88Doc.redo()); await rest(150);
  await part('tray-hammer').click(); await rest(); s = await state(); assert.equal(s.parts[2].kind, 'hammer', 'a tap finds it a place'); assert(s.parts[2].by || s.parts[2].on, 'where it is driven');
  await part('tray-box').click(); await rest(); assert.equal((await state()).parts.length, 3, 'one box on a plate'); await shot('built');

  // ---- the hammer: what it strikes is chosen by its picture, its steps are the row that a studio's drums have
  assert.deepEqual(await fits(), good); await part('body-crash').click(); await rest(); s = await state(); assert.equal(s.parts[2].what, 'crash');
  await part('bare').scrollIntoViewIfNeeded(); await part('bare').click(); await rest(); const step = i => p.locator('.fh .lp-step').nth(i), box = async i => { const b = await step(i).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await step(4).scrollIntoViewIfNeeded(); await mouse.click(...await box(4)); await rest(); assert.deepEqual((await state()).parts[2].notes.map(n => n.s), [4]);
  const v0 = (await state()).parts[2].notes[0].v; a = await box(4); await drag(a, [a[0], a[1] + 30]); assert((await state()).parts[2].notes[0].v < v0, 'down, it is softer'); await undo(); assert.equal((await state()).parts[2].notes[0].v, v0, 'one drag, one undo');
  await drag(await box(0), await box(3)); assert.deepEqual((await state()).parts[2].notes.map(n => n.s), [0, 1, 2, 3, 4], 'along the row it paints'); await undo(); assert.equal((await state()).parts[2].notes.length, 1, 'as one step');
  // ---- given to another instrument, by the song's own tracks; and back to its own sound
  await part('plays').scrollIntoViewIfNeeded(); await menu('plays', 2); assert.equal((await state()).parts[2].voice, 0); assert.match(await p.locator('.fh-tag').textContent(), /Drums/, 'the instrument is named at the part'); assert.equal(await p.locator('.fh-tag svg').count(), 1); await shot('given'); await menu('plays', 0); assert((await state()).parts[2].voice == null); assert.equal(await p.locator('.fh-tag').count(), 0);
  // ---- the keys alone: a part moved, more teeth, off
  await part('plate').focus(); const x0 = (await cap(4))[0]; await p.page.keyboard.press('ArrowRight'); await rest(); assert((await cap(4))[0] > x0); const t0 = (await state()).parts[2].teeth; await p.page.keyboard.press('+'); await rest(); assert.equal((await state()).parts[2].teeth, t0 + 1); await p.page.keyboard.press('Delete'); await rest(); assert(!(await state()).parts.some(q => q.kind === 'hammer'));

  // ---- the box: a badge once its notes are other ones, and from there the way back
  await use('tune'); assert.equal(await part('badge').isVisible(), false); const tune = JSON.stringify(of(await state(), 'box').notes);
  await run('notes', { part: of(await state(), 'box').id, value: of(await state(), 'box').notes.slice(1) }); await rest(); assert(await part('badge').isVisible()); await shot('badge'); await menu('badge', 0); assert.equal(JSON.stringify(of(await state(), 'box').notes), tune); assert.equal(await part('badge').isVisible(), false);

  // ---- a part drawn off the plate is gone, and what it drove stands; the studs are drawn
  await use('lullaby'); const turning = () => look('({ plate: P }) => [...P.parts.values()].map(v => [v.id, !!P.arbors[v.out].rate, Math.round(v.x), Math.round(v.y)])'), was = await turning(), gear = (await state()).parts.find(q => q.kind === 'gear' && q.by !== 1).id, g3 = await cap(gear);
  a = await on(...g3); await drag(a, await middle('tray-gear')); s = await state(); assert(!s.parts.some(q => q.id === gear), 'let go off the plate it is taken off'); await undo(); await whole();
  for (const [k, at] of [['fly', 'flyAt'], ['error', 'studAt']]) { const xy = await p.evaluate(f => { const q = S88FourthArt[f](S88LabStore.state('fourth')); return [q.x, q.y]; }, at), d0 = (await state()).drive[k]; await drag(await on(...xy), await on(xy[0] - 5, xy[1] + 6)); assert.notEqual((await state()).drive[k], d0, k); await undo(); assert.equal((await state()).drive[k], d0, k + ', one undo'); }
  // ---- lifted out it stops what it drove, which stays where it was; set back, near where it stood, it drives all of it again
  await drag(await on(...g3), await on(60, 112)); let t = await turning(); assert(t.some(q => !q[1]), 'what it drove stands'); for (const q of was) { const z = t.find(z => z[0] === q[0]); if (q[0] !== gear) assert.deepEqual(z.slice(2), q.slice(2), 'where it was'); }
  await p.evaluate(() => { const b = document.querySelector('.fh [data-k=shut]'); if (b) b.click(); }); await rest(120); await whole();
  await drag(await on(...await cap(gear)), await on(g3[0] + 1, g3[1] - 1)); t = await turning(); assert(t.every(q => q[1]), 'all of it turns again');
  // ---- the weight drawn up winds it, let down stops it
  await p.evaluate(() => { const b = document.querySelector('.fh [data-k=shut]'); if (b) b.click(); }); await rest(120); await whole(); const weight = w => p.evaluate(w => { const q = S88FourthArt.weightAt(S88LabStore.state('fourth'), w); return [q.x, q.y]; }, w);
  await drag(await on(...await weight(0)), await on(...await weight(1))); await p.waitForFunction(() => S88FourthPlayer.run, null, { timeout: 40000 }); assert(await look('l => l.now.wound > 0.8'), 'wound');
  const down = await weight(await look('l => l.now.wound')); await drag(await on(...down), await on(8, 104)); assert.equal(await p.evaluate(() => !!S88FourthPlayer.run), false, 'let down, it stands');

  // ---- a chain: its far end goes where the hand does, and what it meets there it turns
  await use('empty'); await run('add', { kind: 'gear', teeth: 24, by: 1, at: 40 }); await run('add', { kind: 'chain', on: 2 }); await rest(); await whole(); await p.evaluate(() => { const b = document.querySelector('.fh [data-k=shut]'); if (b) b.click(); }); await rest(150);
  if (of(await state(), 'chain')) { const end = await look('({ plate: P }) => { const v = P.order.find(v => v.kind === "chain"); return S88FourthArt.sideAt(v) && [S88FourthArt.sideAt(v).x, S88FourthArt.sideAt(v).y]; }'), far = of(await state(), 'chain').far; await drag(await on(...end), await on(170, 90)); assert(of(await state(), 'chain').far > far + 20, 'the chain is drawn out'); await shot('chain'); }

  // ---- it plays: what is drawn is what the engine measured, at the song's pace; a finger brakes it, and it catches up
  await use('lullaby'); await part('play').click(); await p.waitForFunction(() => S88FourthPlayer.run && S88FourthHand.page.look().at > 6, null, { timeout: 40000 });
  const seen = await p.evaluate(async ms => { const look = () => S88FourthHand.page.look(), first = look(), t0 = performance.now(), bx = first.state.parts.find(q => q.kind === 'box'); let back = 0, was = first.at, frames = 0, flash = 0; while (performance.now() - t0 < ms) { await new Promise(requestAnimationFrame); const l = look(); if (l.at < was - 1e-9) ++back; was = l.at; ++frames; bx.notes.forEach((_, i) => { flash = Math.max(flash, l.now.lit(bx.id, i)); }); } const l = look(); return { back, frames, flash, went: l.at - first.at, secs: (performance.now() - t0) / 1000, bpm: S88.song.bpm }; }, 2300);
  console.log(width, JSON.stringify(seen)); assert.equal(seen.back, 0, 'time never runs back'); assert(Math.abs(seen.went / (seen.secs * seen.bpm / 15) - 1) < 0.1, 'at the song\'s pace'); assert(seen.flash > 0.4, 'the pins light as they sound'); await shot('playing');
  const c = await look('({ plate: P, state: s }) => { const v = P.parts.get(s.parts.filter(q => q.kind === "gear").at(-1).id); return [v.x + v.rim.r * 0.75, v.y + v.rim.r * 0.3]; }'); a = await on(...c); await mouse.move(...a); await mouse.down(); await rest(1100); const held = await p.evaluate(() => S88FourthPlayer.now().owed); await shot('braked'); await mouse.up(); assert(Math.abs(held) > 0.8, 'held, it falls behind: ' + held); await p.waitForFunction(() => Math.abs(S88FourthPlayer.now().owed) < 0.3, null, { timeout: 12000 });
  // ---- too light a weight: it stalls, and says where
  await use('beat'); await run('set', { control: 'drive.weight', value: 0.2 }); await p.waitForFunction(() => S88FourthHand.page.look().stuck, null, { timeout: 15000 }); await rest(500); await shot('stalled'); const says = await p.evaluate(() => { const e = document.querySelector('.fh-line'); return [e.classList.contains('hot'), e.textContent]; }); assert(says[0] && /Hammer/.test(says[1]), says[1]); await undo(); await p.waitForFunction(() => !S88FourthHand.page.look().stuck, null, { timeout: 15000 });
  await rest(1500); await shot('beat'); await part('play').click(); await rest(); assert.equal(await p.evaluate(() => !!S88FourthPlayer.run), false);

  // ---- the lab by itself is heard with an instrument of the song: its own steel is turned down, and it sounds until the pins are out
  await use('tune'); for (const q of (await state()).parts.filter(q => q.kind === 'hammer')) await run('take', { part: q.id }); const boxed = of(await state(), 'box').id; await run('set', { control: 'level', value: 0 });
  const loud = () => p.evaluate(async () => { const r = S88FourthPlayer.run, a = r.ac.createAnalyser(), d = new Float32Array(a.fftSize = 2048); r.gain.connect(a); let top = 0; for (let i = 0; i < 40; ++i) { await new Promise(f => setTimeout(f, 40)); a.getFloatTimeDomainData(d); top = Math.max(top, Math.hypot(...d) / Math.sqrt(d.length)); } r.gain.disconnect(a); return top; });
  await part('play').click(); await p.waitForFunction(() => S88FourthPlayer.run && S88FourthHand.page.look().at > 6, null, { timeout: 40000 }); await rest(900); const steel = await loud(); await run('plays', { part: boxed, track: 2 }); await rest(2500); const given = await loud(); await run('bare', { part: boxed }); await rest(3500); const bare = await loud();
  console.log(width, 'heard', JSON.stringify({ steel, given, bare })); assert(steel < 1e-4, 'turned down'); assert(given > 0.003, 'the track sounds'); assert(bare < given / 10, 'and only what the pins say'); await part('play').click(); await use('beat');

  // ---- the plain view does the same with no picture
  await part('settings').click(); await rest(200); await shot('settings'); assert.deepEqual(await fits(), good); await part('plain').click(); await rest(); assert.deepEqual(await fits(), good); s = await state(); assert.equal(await p.locator('.fh-notes li').count(), s.parts.reduce((n, q) => n + (q.notes || []).length, 0)); await shot('plain');
  const d = of(s, 'hammer'), k = 'hard' + d.id + '.0'; await part(k).fill('33'); await part(k).press('Enter'); await rest(); assert.equal(of(await state(), 'hammer').notes[0].v, 33); await part('plain').click(); await rest();

  // ---- written down, and kept; its notes are in the song's own editor, and what is written there the box has
  const tracks = () => p.evaluate(() => S88.song.tracks.length), had = await tracks(); await part('song').click(); await rest(150); await p.locator('.pl-pop button').nth(1).click(); await p.waitForFunction(k => S88.song.tracks.length > k, had, { timeout: 20000 }); await undo(); assert.equal(await tracks(), had, 'one step');
  await use('tune'); await open(of(await state(), 'box').id); await part('notes').click(); await p.page.waitForFunction(([k]) => S88.song.tracks.length === k + 1, [had], { timeout: 15000 }); await p.page.waitForTimeout(1200); await shot('notes');
  const roll = await p.page.evaluate(() => { const t = S88.song.tracks.length - 1, a = S88Hosts.at(S88.song, t); return { kept: a && a.id, notes: S88.song.tracks[t].patterns[0] && S88.song.tracks[t].patterns[0].notes.length, at: location.hash }; }); console.log(width, JSON.stringify(roll)); assert.match(roll.at, new RegExp('t' + had), 'the editor is on that track');
  await p.page.close();
}
try {
  const done = await Promise.allSettled([[390, 844], [1440, 900]].filter(q => !process.env.ONLY || q[0] === +process.env.ONLY).map(at));
  for (const q of done) if (q.status === 'rejected') console.error(q.reason);
  assert.deepEqual(errors, []); assert(done.every(q => q.status === 'fulfilled'));
} finally { await browser.close(); }
