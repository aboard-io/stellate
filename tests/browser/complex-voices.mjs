// The faces of the four complex voices (docs/COMPLEX-VOICES.md, ui/kit/classics/pictured.js): each handle moves what it says, one pull is
// one step back, by hand and by key and typed; they move while a note sounds and stand still for a person who asks for that; all the
// knobs are there; and on a phone all of it is as wide as the page. SHOTS=dir keeps pictures, ONLY=brigade one of them.
//   S88_ENGINE_DIR=build/mine node tests/browser/run.mjs complex-voices
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, IDS = ['bellwether', 'roundelay', 'brigade', 'spindrift'].filter(id => !process.env.ONLY || id === process.env.ONLY), browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const shot = (p, name) => DIR && p.page.screenshot({ path: join(DIR, name + '.png') });
const values = p => p.evaluate(() => { const s = window.S88.song, t = window.S88RackStudio.state.track; return Object.fromEntries(window.S88Hosts.params(s, t).map(q => [q.key.replace(/^.*\.i_(.*)\.v$/, '$1'), q.value / q.scale])); }), depth = p => p.evaluate(() => window.S88Doc.history.length), ink = p => p.evaluate(() => document.querySelector('.pc-pic canvas').toDataURL().length + document.querySelector('.pc-pic canvas').toDataURL().slice(-4000, -3000));
const changed = (a, b) => Object.keys(a).filter(k => Math.abs(a[k] - b[k]) > 1e-6);
/** which way a handle goes: a string and the crossing go along their own line, and are not asked here */
const WAY = { bow: 'x', air: 'x', top: 'y', locked: 'xy', free: 'xy' };
const one = async id => {
  const errors = []; let p = await room(browser, 'rack:' + id, { errors, viewport: { width: 1440, height: 900 } }); await p.waitForSelector('.pc-grip'); await p.waitForTimeout(500);
  let off = [0, 0]; // (how far the handle is from the finger that has it)
  const pull = async (sel, x, y) => { const b = await p.locator(sel).boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2]; await p.page.mouse.move(...at); await p.page.mouse.down(); for (let i = 1; i <= 5; ++i) await p.page.mouse.move(at[0] + x * i / 5, at[1] + y * i / 5); const says = await p.locator('.pc-says').textContent(), n = await p.locator(sel).boundingBox(); off = [n.x - b.x - x, n.y - b.y - y]; await p.page.mouse.up(); await p.waitForTimeout(120); return says; };
  const list = await p.evaluate(() => [...document.querySelectorAll('.pc-grip')].map(e => [e.dataset.pc, [...e.querySelectorAll('span')].map(q => q.dataset.pcKey)])); assert(list.length >= 4);
  const undo = async () => { await p.evaluate(() => window.S88RackStudio.act('undo')); await p.waitForTimeout(120); };
  for (const [name, keys] of list) { // each way, for one that may be at its end already
    const sel = `[data-pc="${name}"]`, v0 = await values(p); let moved = [];
    for (const [x, y] of [[31, -26], [-31, 26]]) { const d = await depth(p), says = await pull(sel, x, y), v1 = await values(p), now = changed(v0, v1); assert(now.every(k => keys.includes(k)), `${id} ${name} moved ${now}, and it is ${keys}`); moved.push(...now); assert.equal(await depth(p), d + (now.length ? 1 : 0), id + ' ' + name + ': one pull, one step'); assert(says.length > 3, 'it says what it is at'); if (now.length) { await undo(); assert.deepEqual(changed(v0, await values(p)), [], 'and one Undo is back'); } }
    assert(moved.length, id + ' ' + name + ' moves something');
  }
  // and while it is held it is under the hand, one way or the other of a small pull (it may be at its end)
  const follows = async () => { for (const [name, keys] of await p.evaluate(() => [...document.querySelectorAll('.pc-grip')].map(e => [e.dataset.pc, [...e.querySelectorAll('span')].map(q => q.dataset.pcKey)]))) { const way = WAY[name] || (keys.length > 1 ? 'xy' : ''); if (!way) continue; let best = 1e9; for (const [x, y] of [[9, -8], [-9, 8], [9, 8], [-9, -8]]) { const d = await depth(p); await pull(`[data-pc="${name}"]`, x, y); best = Math.min(best, Math.hypot(way.includes('x') ? off[0] : 0, way.includes('y') ? off[1] : 0)); if (await depth(p) > d) await undo(); if (best < 2.6) break; } assert(best < 2.6, `${id} ${name} is under the hand: ${best.toFixed(1)} px from it`); } }; await follows();
  // on or off is a key
  { const key = { roundelay: 'just', brigade: 'over', spindrift: 'odd' }[id]; if (key) { const b = p.locator(`button[data-rk-node$=".i_${key}"]`), v = (await values(p))[key]; await b.click(); await p.waitForTimeout(120); const n = (await values(p))[key]; assert(Math.abs(n - (v >= .5 ? 0 : 1)) < 1e-6, id + ' ' + key + ' ' + n); await undo(); } }
  if (id === 'roundelay') { await p.locator('[data-cl-pick*="i_play"]').nth(0).click(); await p.waitForTimeout(200); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('[data-pc=voice0] span')].map(e => e.dataset.pcKey)), ['level1'], 'one thick voice has no steps'); await undo(); }
  // by key, and typed (a step or a time as it is, a share in hundredths)
  const whole = id === 'roundelay' || id === 'spindrift';
  const [name, keys] = list[0], v0 = await values(p), slot = p.locator(`[data-pc-key="${keys[0]}"]`).first(); await slot.focus(); await p.page.keyboard.press(v0[keys[0]] > .5 ? 'PageDown' : 'PageUp'); await p.waitForTimeout(100); assert.deepEqual(changed(v0, await values(p)), [keys[0]], 'a key moves ' + name); assert(await slot.getAttribute('aria-valuetext')); await undo();
  await slot.focus(); await p.page.keyboard.press('Enter'); await p.locator('.pc-type').fill(whole ? '3' : '33'); await p.page.keyboard.press('Enter'); await p.waitForTimeout(150); const typed = (await values(p))[keys[0]]; assert(Math.abs(typed - (whole ? 3 : .33)) < .006, id + ' typed: ' + typed); await undo();
  if (id === 'roundelay') { await p.locator('[data-cl-pick*="i_play"]').nth(2).click(); await p.waitForTimeout(150); assert.equal(Math.round((await values(p)).play), 2); await undo(); assert.equal(Math.round((await values(p)).play), 1); }
  // every setting there is can be reached on the panel, by a knob, a handle or a key of several
  assert.deepEqual(await p.evaluate(() => { const box = document.querySelector('.cl-face'), on = new Set([...box.querySelectorAll('[data-rk-node]')].map(e => e.dataset.rkNode.replace(/^.*\.i_/, '')).concat([...box.querySelectorAll('[data-pc-key]')].map(e => e.dataset.pcKey), [...box.querySelectorAll('[data-cl-pick]')].map(e => e.dataset.clPick.replace(/^.*\.i_(.*)\.v$/, '$1'))));
    return window.S88Hosts.params(window.S88.song, window.S88RackStudio.state.track).filter(q => /\.i_/.test(q.key)).map(q => q.key.replace(/^.*\.i_(.*)\.v$/, '$1')).filter(k => !on.has(k)); }), [], id + ': all of its settings');
  // it is still, and moves with a note, and is still again
  await p.waitForTimeout(1500); const now = () => p.evaluate(() => document.querySelector('.pc-pic').dataset.now); assert.equal(await now(), 'settings'); assert(!await p.locator('.pc-is').isVisible()); const a = await ink(p); await p.waitForTimeout(400); assert.equal(await ink(p), a, 'nothing sounds and nothing moves'); await shot(p, id + '-rest');
  await p.evaluate(() => { window.S88.start(); window.S88.noteOn(window.S88RackStudio.state.track, 57, 105); }); await p.waitForFunction(() => document.querySelector('.pc-pic').dataset.now === 'live', null, { timeout: 9000 }); const b = await ink(p); await p.waitForTimeout(500); assert.notEqual(await ink(p), b, 'it moves with the sound'); await shot(p, id + '-live');
  const t = await p.evaluate(async () => { const f = []; let last = performance.now(); await new Promise(done => { const go = () => { const n = performance.now(); f.push(n - last); last = n; if (f.length < 60) requestAnimationFrame(go); else done(); }; requestAnimationFrame(go); }); return f.sort((x, y) => x - y)[30]; }); console.log(id + ': a picture every ' + t.toFixed(0) + ' ms or sooner');
  await p.evaluate(() => window.S88.noteOff(window.S88RackStudio.state.track, 57));
  // beside another module it is the same instrument
  await p.evaluate(async () => { const RS = window.S88RackStudio; window.S88App.U.track = RS.state.track; await window.S88C.exec('rack.module', { def: RS.state.data.modules.find(x => x.title === 'CABINET 901 LFO') }); }); await p.waitForSelector('.wh-unit .pc-grip'); await p.waitForTimeout(400); await shot(p, id + '-beside'); { const v = await values(p); await pull(`[data-pc="${name}"]`, -30, 24); await pull(`[data-pc="${name}"]`, 40, -30); assert(changed(v, await values(p)).length, 'and is moved there'); }
  // a phone, with a page of its own
  assert.deepEqual(errors, []); await p.page.close(); p = await room(browser, 'rack:' + id, { errors, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await p.waitForSelector('.pc-grip'); await p.waitForTimeout(500); const box = await p.locator('.cl-face').boundingBox(); assert(box.x >= -1 && box.width >= 376 && box.width <= 391, JSON.stringify(box)); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nothing goes off the side');
  for (const q of await p.locator('.pc-grip').all()) { const r = await q.boundingBox(); assert(r.width >= 44 && r.height >= 44 && r.x > -13 && r.x + r.width < 403, id + ' ' + JSON.stringify(r)); } await shot(p, id + '-phone'); await follows();
  { const v = await values(p); await pull(`[data-pc="${name}"]`, -30, 24); await pull(`[data-pc="${name}"]`, 40, -30); assert(changed(v, await values(p)).length, 'a thumb moves it'); }
  // and wherever they are taken, no two stand nearer than a finger is wide
  for (const [to, from] of [[0, 1], [1, 0]]) { await p.evaluate(([to, from]) => { const s = window.S88.song, t = window.S88RackStudio.state.track, set = {}; let n = 0; for (const el of document.querySelectorAll('[data-pc-key]')) { const k = el.dataset.pcKey, q = window.S88Hosts.params(s, t).find(x => x.key.endsWith('.i_' + k + '.v')); set[q.key] = n++ % 3 ? (to ? q.max : q.min) : from ? q.max : q.min; } window.S88C.exec('track.knobs', { t, set }, { label: 'all' }); }, [to, from]); await p.waitForTimeout(400);
    const near = await p.evaluate(() => { const l = [...document.querySelectorAll('.pc-grip')].map(e => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, e.dataset.pc]; }), out = []; l.forEach((a, i) => l.slice(i + 1).forEach(b => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 43.75) out.push(a[2] + ' ' + b[2] + ' ' + d.toFixed(0)); })); return out; }); assert.deepEqual(near, [], id + ' at its ends'); await shot(p, id + '-ends' + to); }
  // less motion
  await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => window.S88.noteOn(window.S88RackStudio.state.track, 57, 105)); await p.waitForTimeout(700); await p.evaluate(() => window.S88.noteOff(window.S88RackStudio.state.track, 57));
  assert.deepEqual(errors, []); await p.page.close(); console.log(id + ': its handles, its keys, a note, a rack and a phone');
};
/** their pages in the Synth Book open, play and hold one thing away, where no rack page has been opened */
const book = async () => { const errors = [], p = await room(browser, 'lab:synthbook', { errors, viewport: { width: 1440, height: 900 } });
  for (const id of IDS) { await p.locator(`[data-bk-page$="/${id}"]`).first().click(); await p.locator(".lf-acts .lf-link").first().click(); await p.locator('[data-bk-play]').click(); await p.locator('.bk-hold').first().click(); await p.waitForFunction(() => document.querySelector('[data-bk-now]').textContent.length > 9); await shot(p, id + '-book'); await p.locator('[data-bk-contents]').click(); }
  assert.deepEqual(errors, []); await p.page.close(); console.log('the Synth Book: ' + IDS.join(', ')); };
try { await book(); for (const id of IDS) await one(id); } finally { await browser.close(); }
