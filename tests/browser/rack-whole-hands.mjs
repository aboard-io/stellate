// The hand on a whole instrument in a rack (docs/RACKS.md, Whole instruments): a note ends when the finger does, however it ends; a
// wheel that springs back does; two of one instrument are two; one gesture is one step back, with all it changed; everything on a panel
// has a name, moves by the arrow keys, and comes near enough for a finger. SHOTS=dir keeps pictures.
//   node tests/browser/run.mjs rack-whole-hands
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const shot = (p, name) => DIR && p.screenshot({ path: join(DIR, name + '.png') });
const add = (p, def) => p.evaluate(async d => { const RS = window.S88RackStudio; window.S88App.U.track = RS.state.track; await window.S88C.exec('rack.module', { def: typeof d === 'string' ? RS.state.data.modules.find(x => x.title === d) : d }); }, def);
const mid = async (p, sel) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); const b = await p.locator(sel).first().boundingBox(); assert(b, sel + ' is on the page'); return [b.x + b.width / 2, b.y + b.height / 2]; };
const undo = p => p.evaluate(() => { window.S88RackStudio.act('undo'); });
const key = p => p.evaluate(() => window.S88RackStudio.state.key);
const model = (p, name) => p.evaluate(n => { const RS = window.S88RackStudio, at = window.S88Racks.rackAt(window.S88.song, RS.state.track); return JSON.stringify(window.S88Wholes.at(window.S88.song.micro[at.design].graph, n).node); }, name);
const names = p => p.evaluate(() => [...document.querySelectorAll('.rk-case .wh-unit')].map(e => e.dataset.wh));
try {
  const errors = [], p = await room(browser, 'rack:sb-dx7', { errors, viewport: { width: 1440, height: 900 } });
  await p.waitForSelector('.wh-sheet'); await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit');

  // ---- a note ends with the finger, however that ends
  const at = await mid(p, '[data-sb-midi="60"]'); await p.mouse.move(...at); await p.mouse.down(); await p.waitForTimeout(80); assert.equal(await key(p), 60);
  await p.evaluate(() => { document.querySelector('.wh-sheet .sb-svg').dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 99 })); }); assert.equal(await key(p), 60, 'another finger lifted is not this one');
  await p.evaluate(() => { document.querySelector('.wh-sheet .sb-svg').dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 })); }); assert.equal(await key(p), 0, 'a touch the page took away'); await p.mouse.up();
  await p.mouse.down(); await p.waitForTimeout(80); assert.equal(await key(p), 60); await add(p, 'CABINET 901 LFO'); await p.waitForTimeout(300); assert.equal(await key(p), 60, 'a module put beside it takes nothing from under the finger');
  await p.evaluate(() => { const RS = window.S88RackStudio; RS.act('cables'); RS.act('cables'); }); await p.waitForTimeout(100); assert.equal(await key(p), 0, 'the whole page drawn again under the finger'); await p.mouse.up();

  // ---- a drag across the bars, slow and with a stop in it, is one step back; so is a tempo
  await p.enter('rack:sb-additive'); await p.waitForSelector('.wh-sheet'); await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit'); const k5 = (await names(p))[0], before = await model(p, k5);
  const a = await mid(p, '[data-sb-bar="harm:2"]'), b = await mid(p, '[data-sb-bar="harm:12"]'); await p.mouse.move(a[0], a[1] - 20); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, a[1] + 10, { steps: 6 }); await p.waitForTimeout(800); await p.mouse.move(b[0], b[1] - 15, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(700);
  assert.notEqual(await model(p, k5), before); await undo(p); await p.waitForTimeout(200); assert.equal(await model(p, k5), before, 'one Undo has them all back');
  await p.enter('rack:sb-sampler'); await p.waitForSelector('.wh-sheet'); const tune = () => p.evaluate(() => { const S = window.S88.song, t = S.tracks[window.S88RackStudio.state.track]; return JSON.stringify([S.bpm, t.patch.gain, t.patterns[0].notes.length]); }), was = await tune();
  const tempo = await mid(p, '[data-sb-knob="tempo"]'); await p.mouse.move(...tempo); await p.mouse.down(); await p.mouse.move(tempo[0], tempo[1] - 50, { steps: 5 }); await p.waitForTimeout(300); assert.notEqual(await tune(), was); await p.mouse.up(); await p.waitForTimeout(700); assert.notEqual(await tune(), was); await undo(p); await p.waitForTimeout(200); assert.equal(await tune(), was, 'the tempo is part of the step');
  const step = await mid(p, '[data-sb-step="pr1:1"]'), row = () => p.evaluate(() => JSON.stringify(window.S88.song.tracks[window.S88RackStudio.state.track].patterns[0].notes.map(n => [n.s, n.n]))), had = await row(); await p.mouse.click(...step); await p.waitForTimeout(700); assert.notEqual(await row(), had, 'a step pressed is a note'); await undo(p); await p.waitForTimeout(200); assert.equal(await row(), had);

  // ---- a wheel that springs back does, with the page drawn again under it, and with the touch taken away
  await p.enter('rack:quintet'); await p.waitForSelector('.cl-face'); await add(p, { whole: 'walnut' }); await p.waitForFunction(() => document.querySelectorAll('.rk-case .wh-unit').length === 2);
  const wheels = await p.evaluate(() => [...document.querySelectorAll('.wh-unit [data-cl-wheel][data-back]')].map(e => e.dataset.clWheel)); assert(wheels.length >= 2, 'each has its own: ' + wheels);
  const bent = k => p.evaluate(q => { const RS = window.S88RackStudio, x = window.S88Hosts.params(window.S88.song, RS.state.track).find(v => v.key === q); if (x) return x.value; const i = q.lastIndexOf('.'), g = window.S88.song.micro[window.S88Racks.rackAt(window.S88.song, RS.state.track).design].graph, n = window.S88Wholes.nodeOf(g, q.slice(0, i)); return n.p[q.slice(i + 1)]; }, k);
  for (const w of wheels) for (const end of ['redraw', 'cancel']) {
    const rest = await bent(w), sel = `[data-cl-wheel="${w}"]`, c = await mid(p, sel); await p.mouse.move(...c); await p.mouse.down(); await p.mouse.move(c[0], c[1] - 30, { steps: 4 }); await p.waitForTimeout(150); assert.notEqual(await bent(w), rest, w + ' bends');
    if (end === 'redraw') { await p.evaluate(() => { const RS = window.S88RackStudio; RS.state.seen = null; RS.act('fit'); RS.act('fit'); }); await p.evaluate(s => document.querySelector(s).remove(), sel); await p.mouse.up(); }
    else { await p.evaluate(s => document.querySelector(s).dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 })), sel); }
    await p.waitForTimeout(150); assert.equal(await bent(w), rest, w + ' is back, ' + end); await p.mouse.up(); if (end === 'redraw') { await undo(p); await p.waitForTimeout(100); await add(p, { whole: 'walnut' }); await p.waitForFunction(s => document.querySelector(s), sel); }
  }

  // ---- two Orrerys: each its own numbers, its own mover in the hand, its own sun
  await p.enter('rack:orrery'); await p.waitForSelector('.cl-face'); await add(p, { whole: 'orrery' }); await p.waitForFunction(() => document.querySelectorAll('.rk-case .cl-orrery').length === 2); await p.waitForTimeout(400); const [one, two] = await names(p), other = await model(p, two), inside = (n, s) => `[data-wh="${n}"] ${s}`;
  const movers = () => p.evaluate(() => [...document.querySelectorAll('.cl-orrery')].map(f => [...f.querySelectorAll('[data-or-mover]')].findIndex(b => b.getAttribute('aria-checked') === 'true' || b.getAttribute('aria-pressed') === 'true' || b.classList.contains('is-on')))), at0 = await movers();
  await p.locator(inside(one, '[data-or-mover="2"]')).click({ force: true }); await p.waitForTimeout(150); const at1 = await movers(); assert.equal(at1[1], at0[1], 'the other keeps the mover it has'); assert.notEqual(at1[0], at0[0]);
  const bead = await mid(p, inside(one, '[data-or-bead]')); await p.mouse.move(...bead); await p.mouse.down(); await p.mouse.move(bead[0], bead[1] - 30, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(600);
  const params = n => p.evaluate(q => { const RS = window.S88RackStudio, g = window.S88.song.micro[window.S88Racks.rackAt(window.S88.song, RS.state.track).design].graph; return JSON.stringify(g.nodes.filter(x => x.mod === q).map(x => [x.id, x.p])); }, n); void other;
  const twoWas = await params(two), oneWas = await params(one); await p.mouse.move(...bead); await p.mouse.down(); await p.mouse.move(bead[0], bead[1] - 45, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(600); assert.notEqual(await params(one), oneWas, 'its bead turns it'); assert.equal(await params(two), twoWas, 'and not the other');
  assert(await p.evaluate(() => { const ids = [...document.querySelectorAll('.cl-orrery [id]')].map(e => e.id); return new Set(ids).size === ids.length; }), 'no two parts have one name'); await shot(p, 'two-orrerys');

  // ---- the West Distributor: its own drawing, with a module beside it; a drag is one step, a lead is patched, its power holds its note
  await p.enter('rack:west-distributor'); await p.waitForSelector('.wh-sheet .wd-svg'); const face = await p.evaluate(() => document.querySelector('.wd-svg').getAttribute('viewBox')); await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit .wd-svg'); await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.querySelector('.wh-unit .wd-svg').getAttribute('viewBox')), face); const west = (await names(p))[0], w0 = await model(p, west);
  for (const [sel, dx, dy] of [['[data-wd-knob="dist:0"]', 0, 40], ['[data-wd-compass="1"]', 14, 12]]) { const c = await mid(p, '.wh-unit ' + sel); await p.mouse.move(...c); await p.mouse.down(); await p.mouse.move(c[0] + dx / 2, c[1] + dy / 2, { steps: 3 }); await p.waitForTimeout(700); await p.mouse.move(c[0] + dx, c[1] + dy, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(700); assert.notEqual(await model(p, west), w0, sel); await undo(p); await p.waitForTimeout(250); assert.equal(await model(p, west), w0, sel + ' is one step'); }
  await p.locator('[data-wd-src="1:2"]').click({ force: true }); await p.locator('[data-wd-target="mix:3:0"]').click({ force: true }); await p.waitForTimeout(700); assert.equal(await p.evaluate(n => { const RS = window.S88RackStudio, g = window.S88.song.micro[window.S88Racks.rackAt(window.S88.song, RS.state.track).design].graph, L = window.S88WestLab; return L.toName(L.faceOf(window.S88Wholes.at(g, n)).leads.find(l => L.fromName(l) === '2c')); }, west), 'mix4.1'); await undo(p); await p.waitForTimeout(250); assert.equal(await model(p, west), w0);
  await p.locator('.wh-unit [data-wd-btn="power"]').click({ force: true }); await p.waitForTimeout(150); assert.equal(await key(p), 48, 'power holds its note'); await p.waitForFunction(() => document.querySelector('.wd-sheet.is-powered'), null, { timeout: 15000 }); await shot(p, 'west'); await p.locator('.wh-unit [data-wd-btn="power"]').click({ force: true }); await p.waitForTimeout(150); assert.equal(await key(p), 0);
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.wd-svg [data-wd-knob], .wd-svg [data-wd-compass], .wd-svg .wd-jack, .wd-svg .wd-switch')].filter(e => !e.getAttribute('aria-label') || !e.getAttribute('role') || !e.hasAttribute('tabindex')).length), 0);
  await p.evaluate(() => document.querySelector('[data-wd-knob="dist:0"]').focus()); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(700); assert.notEqual(await model(p, west), w0, 'an arrow turns it'); await undo(p); await p.waitForTimeout(250); assert.equal(await model(p, west), w0);

  // its menu, where Take it apart is: a patch, a scale, its leads; by a tap on its name
  await p.locator(`.wh-unit [data-rk-title="${west}"]`).click(); const pick = p.locator('[data-rk-unit="patch"]'); await pick.waitFor(); const patch0 = await pick.inputValue(), next = await pick.evaluate(e => [...e.options].find(o => !o.selected).value); await pick.selectOption(next); await p.waitForTimeout(300); assert.notEqual(await model(p, west), w0, 'another patch'); assert.equal(await pick.inputValue(), next); await shot(p, 'west-menu'); await undo(p); await p.waitForTimeout(250); assert.equal(await model(p, west), w0); assert.equal(await pick.inputValue(), patch0);
  await p.locator('[data-rk-unit="scale"]').selectOption({ index: 2 }); await p.waitForTimeout(300); assert.notEqual(await model(p, west), w0, 'another scale'); await undo(p); assert.equal(await p.locator('button[data-rk-unit="leads"]').count(), 1);
  await p.enter('rack:sb-system55'); await p.waitForSelector('.wh-sheet'); await p.locator('[data-rk-act="more"]').click(); const count = () => p.evaluate(() => window.S88.song.tracks[window.S88RackStudio.state.track].patterns.length), n0 = await count(); await p.locator('[data-rk-run="rack.tune"]').click(); await p.waitForTimeout(200); assert.equal(await count(), n0 + 1, 'its steps are a pattern');

  // ---- with no pointer: every control of a drawing has a name and a place in the order, and the arrows turn it
  await p.enter('rack:sb-vcs3'); await p.waitForSelector('.wh-sheet'); const nameless = () => p.evaluate(() => [...document.querySelectorAll('.wh-sheet .sb-knob, .wh-sheet .sb-slider, .wh-sheet .sb-rocker, .wh-sheet .sb-xy, .wh-sheet .sb-pin, .wh-sheet .sb-step, .wh-sheet .sb-bar, .wh-sheet .sb-ribbon, .wh-sheet [data-sb-midi]')].filter(e => { const x = e.getAttribute('role') ? e : e.querySelector('[role]') || document.querySelector(`[data-grip="${(e.dataset.sbBar || '').replace(/:(\d+)$/, (_, i) => '.' + (+i + 1))}"]`); return !x || !x.getAttribute('aria-label') || !x.hasAttribute('tabindex'); }).map(e => e.outerHTML.slice(0, 120)));
  assert.deepEqual(await nameless(), []); const at2 = sel => p.evaluate(s => { const e = document.querySelector(s); e.focus(); return e.getAttribute('aria-valuenow') || e.getAttribute('aria-checked'); }, sel);
  const knob = '.wh-sheet .sb-knob', v0 = await at2(knob), m0 = await model(p, (await p.evaluate(() => document.querySelector('.wh-sheet').dataset.whPage))); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(700); assert.notEqual(await at2(knob), v0, 'an arrow turns a knob'); await undo(p); await p.waitForTimeout(200); assert.equal(await model(p, (await p.evaluate(() => document.querySelector('.wh-sheet').dataset.whPage))), m0, 'and a run of them is one step');
  const pin = '.wh-sheet .sb-pin', p0 = await at2(pin); await p.keyboard.press('Space'); await p.waitForTimeout(600); assert.notEqual(await p.evaluate(s => document.querySelector(s).getAttribute('aria-checked'), pin), p0, 'Space puts a pin in');
  await p.evaluate(() => document.querySelector('.wh-sheet [data-sb-midi="48"]').focus()); await p.keyboard.down('Enter'); await p.waitForTimeout(80); assert.equal(await key(p), 48, 'and Enter holds a key'); await p.keyboard.up('Enter'); await p.waitForTimeout(80); assert.equal(await key(p), 0);
  for (const id of ['rack:sb-sampler', 'rack:sb-additive', 'rack:sb-ondes', 'rack:sb-dx7']) { await p.enter(id); await p.waitForSelector('.wh-sheet'); assert.deepEqual(await nameless(), [], id); }

  // ---- on a phone a touch brings it near enough for every control it has
  await p.setViewportSize({ width: 390, height: 844 });
  for (const id of ['rack:quintet', 'rack:sb-dx7', 'rack:sb-vcs3', 'rack:sb-sampler', 'rack:orrery']) {
    await p.enter(id); await p.waitForSelector('.cl-face, .wh-sheet'); await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit'); await p.waitForTimeout(400); const u = await p.locator('.wh-unit').first().boundingBox(); await p.mouse.click(u.x + u.width * .3, u.y + u.height * .2); await p.waitForTimeout(500);
    const small = await p.evaluate(() => [...document.querySelector('.wh-unit').querySelectorAll('button, select, [tabindex], [data-rk-node]')].filter(e => !e.matches('[data-rk-key], [data-sb-midi], [data-rk-title]')).map(e => { const r = e.getBoundingClientRect(); return [Math.round(Math.min(r.width, r.height)), e.getAttribute('aria-label') || e.className.baseVal || e.className]; }).filter(q => q[0] && q[0] < 43.5));
    assert.deepEqual(small.slice(0, 6), [], id + ': each is 44 px'); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'and the page does not scroll sideways'); await shot(p, id.slice(5) + '-near');
  }
  // the menu in a phone's width: nothing over the edge, each 42 px
  await p.enter('rack:west-distributor'); await p.waitForSelector('.wh-sheet .wd-svg'); await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit'); await p.waitForTimeout(400); const wu = await p.locator('.wh-unit').first().boundingBox(); await p.mouse.click(wu.x + wu.width * .8, wu.y + wu.height * .2); await p.waitForTimeout(500); await p.locator('.wh-unit [data-rk-title]').first().click(); await p.locator('[data-rk-unit="patch"]').waitFor(); await shot(p, 'west-menu-phone');
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.rkb-sel button, .rkb-sel select')].map(e => { const r = e.getBoundingClientRect(); return [e.textContent.slice(0, 12), Math.round(r.height), Math.round(r.right)]; }).filter(q => q[1] < 42 || q[2] > innerWidth)), []); // (--tap, docs/GRID.md: a small window here, with a mouse)
  const over = () => p.evaluate(() => { const l = [...document.querySelectorAll('.rkb-sel button, .rkb-sel select')].map(e => [e, e.getBoundingClientRect()]); return l.flatMap(([a, r], i) => [...(a.scrollWidth > a.clientWidth + 1 ? [a.textContent + ' is cut'] : []), ...l.slice(i + 1).filter(([, q]) => Math.min(r.right, q.right) - Math.max(r.left, q.left) > 1 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 1).map(([b]) => a.textContent.slice(0, 12) + ' is over ' + b.textContent.slice(0, 12))]); });
  assert.deepEqual(await over(), []); await p.setViewportSize({ width: 820, height: 1000 }); await p.waitForTimeout(400); assert.deepEqual(await over(), [], 'nor on a tablet');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
