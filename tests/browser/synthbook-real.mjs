// The Synthbook under the hand: a knob of a page that is sounding is dragged, and what comes out changes while it is, as one step of
// undo, and with nothing else to press; the tune goes on. Then a key held, a bar row drawn across, and a step of the drum machine put in.
// (What each control does to the sound is tests/synthbook-real.test.mjs.) PICTURES=folder keeps every page's drawing.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), errors = [];
try {
  const p = await room(await browser.newContext({ viewport: { width: 1400, height: 1100 } }), 'lab:synthbook', { errors }); await p.locator('.bk-notebook').click(); await p.waitForSelector('.paper');
  const go = async id => { await p.locator('[data-sb-select], .sb-toc-item').first().waitFor(); if (await p.locator('[data-sb-select]').count()) await p.locator('[data-sb-select]').selectOption(id); else await p.locator(`.sb-toc-item[data-sb-goto=${id}]`).click(); await p.waitForSelector('.sb-svg'); await p.waitForTimeout(200); };
  const on = id => p.evaluate(k => window.S88LabStore.state('synthbook').sheets[k], id), power = () => p.locator('[data-sb-act=power]').click();
  // how bright what the page's own engine gives out is, over its whole tune: the middle of its spectrum by energy, and its level
  const heard = () => p.evaluate(async () => { const P = window.S88RackPlayer.of('synthbook'), all = []; for (let i = 0; i < 24; ++i) { await new Promise(r => setTimeout(r, 88)); const w = P.wave(); if (w) all.push(Float32Array.from(w)); }
    let e = 0, d = 0; for (const x of all) for (let i = 1; i < x.length; ++i) { e += x[i] ** 2; d += (x[i] - x[i - 1]) ** 2; } return { rms: Math.sqrt(e / all.length / 2048), hz: Math.sqrt(d / Math.max(e, 1e-12)) * 48000 / (2 * Math.PI) }; });
  const drag = async (id, dy) => { const k = await p.locator(`[data-sb-knob=${id}], [data-sb-slider=${id}]`).first().boundingBox(), x = k.x + k.width / 2, y = k.y + k.height / 3; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + dy, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(150); };
  await go('modular3'); await power(); await p.waitForFunction(() => { const q = window.S88RackPlayer.of('synthbook'); return q.on && q.step > 1; }, null, { timeout: 60000 });
  const own = await p.evaluate(() => { window.__run = window.S88RackPlayer.of('synthbook').run; return !!window.__run; }); assert(own, 'the page has an engine of its own');
  await drag('cutoff', 60); const was = await on('modular3'), dark = await heard(); assert(dark.rms > 0.002, 'the page is heard: ' + JSON.stringify(dark));
  await drag('cutoff', -160); const lit = await heard(), now = await on('modular3'); assert(now.cutoff > was.cutoff + 0.2, 'the knob turned'); assert(lit.hz > dark.hz * 1.3, 'the filter opened: ' + JSON.stringify([dark, lit]));
  assert(await p.evaluate(() => window.S88RackPlayer.of('synthbook').run === window.__run), 'it was not started again');
  await p.evaluate(() => window.S88Doc.undo()); assert.deepEqual(await on('modular3'), was, 'one drag, one step'); await p.waitForTimeout(200); const back = await heard(); assert(back.hz < lit.hz / 1.2, 'undone, and heard: ' + JSON.stringify([lit, back])); await power();
  await go('additive'); const row = await p.locator('.sb-bar').first().boundingBox(), end = await p.locator('.sb-bar').nth(9).boundingBox(); await p.mouse.move(row.x + row.width / 2, row.y + row.height * 0.3); await p.mouse.down(); await p.mouse.move(end.x + end.width / 2, end.y + end.height * 0.3, { steps: 5 }); await p.mouse.up();
  const bars = await on('additive'); for (let i = 1; i <= 10; ++i) assert(Math.abs(bars['harm.' + i] - 0.7) < 0.12, 'bar ' + i + ' drawn: ' + bars['harm.' + i]);
  await go('boom'); await p.evaluate(() => window.S88C.exec('synthbook.keep', { riff: true })); await power(); await p.waitForFunction(() => window.S88RackPlayer.of('synthbook').step > 0, null, { timeout: 60000 }); await p.locator('[data-sb-step="cy:0"]').click(); assert.equal((await on('boom'))['cy.1'], 1); assert((await heard()).rms > 0.002, 'the kit is heard');
  assert(await p.evaluate(() => { const B = window.S88SynthbookLab, t = window.S88.song.tracks[B.track()]; return t.patterns[t.cur].notes.some(n => n.n === 15 && n.s === 0); }), 'the pattern on its track goes with it'); await power();
  if (process.env.PICTURES) { await p.locator('[data-sb-select]').selectOption('mono3'); await p.waitForSelector('.md-keyboard'); await p.waitForTimeout(400); await p.screenshot({ path: join(process.env.PICTURES, 'mono3.png') }); }
  // the mono synth is a page of its own, on a track's instrument: a key held, and its filter turned
  if (await p.locator('[data-sb-select]').count()) await p.locator('[data-sb-select]').selectOption('mono3'); await p.waitForSelector('.md-knob[data-knob=cutoff]'); await p.locator('.md-key-white').nth(4).click({ position: { x: 8, y: 180 } }); await p.waitForFunction(() => window.S88Mono3.runtime.splReady, null, { timeout: 60000 });
  const rack = () => p.evaluate(() => { const s = window.S88.song, t = s.tracks.findIndex((_, i) => { const at = window.S88Racks.rackAt(s, i); return at && s.micro[at.design].name.startsWith('3 OSCILLATOR MONO'); }), g = s.micro[window.S88Racks.rackAt(s, t).design].graph; return { macros: s.tracks[t].patch.rack.slice(), tune: g.nodes.find(n => n.id === 'walnut.i_tune').p.v }; });
  const turn = async (id, dy) => { const k = await p.locator(`.md-knob[data-knob=${id}]`).boundingBox(), x = k.x + k.width / 2, y = k.y + k.height / 3; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + dy, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(250); };
  const first = await rack(); await turn('cutoff', 50); const low = await rack(); assert(low.macros[0] < first.macros[0] - 20, 'its cutoff goes a long way: ' + JSON.stringify([first, low]));
  await turn('tune', -50); const sharp = await rack(); assert(sharp.tune > 1, 'its tuning is on the rack: ' + sharp.tune); await p.evaluate(() => window.S88Doc.undo()); const flat = await rack(); assert.equal(flat.tune, first.tune, 'one drag, one step'); assert.deepEqual(flat.macros, low.macros);
  if (process.env.PICTURES) for (const id of await p.evaluate(() => window.S88SynthbookLab.PAGES.map(x => x.id))) { if (['west-distributor', 'mono3'].includes(id)) continue; await go(id).catch(() => {}); await p.locator('.paper').screenshot({ path: join(process.env.PICTURES, id + '.png') }); }
  assert.deepEqual(errors, []); console.log('synthbook under the hand ok');
} finally { await browser.close(); }
