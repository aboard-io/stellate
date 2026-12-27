// A whole instrument in a rack, in a browser (docs/RACKS.md, Whole instruments): a module put beside it changes nothing about its
// panel; its controls, keys and jacks work where it stands; it is moved, taken apart and taken out like any module; and on a phone it
// is as wide as the page. SHOTS=dir keeps pictures.
//   node tests/browser/run.mjs rack-whole
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from './site.mjs';
import { room } from './room.mjs';
const DIR = process.env.SHOTS, browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const shot = (p, name) => DIR && p.screenshot({ path: join(DIR, name + '.png') });
const song = p => p.evaluate(() => { const RS = window.S88RackStudio, at = window.S88Racks.rackAt(window.S88.song, RS.state.track); return window.S88.song.micro[at.design].graph; });
/** every control of the instrument's own panel: where it stands on it, in the panel's own px, and how it reads */
const panel = p => p.evaluate(() => {
  const box = document.querySelector('.cl-face, .wh-sheet'), a = box.getBoundingClientRect(), k = a.width / box.offsetWidth;
  return [...box.querySelectorAll('[data-rk-node], [data-rk-key], [data-cl-wheel], [data-sb-knob], [data-sb-slider], [data-sb-midi], [data-sb-pin], [data-sb-bar], [data-sb-step], [data-sb-rocker]')].map(e => { const r = e.getBoundingClientRect(); return [e.dataset.rkNode || e.dataset.rkKey || JSON.stringify(e.dataset), e.getAttribute('aria-valuetext') || '', ...[r.left - a.left, r.top - a.top, r.width, r.height].map(v => Math.round(v / k))].join(' '); });
});
const same = (a, b, name) => { assert.equal(a.length, b.length, name + ' has all its controls'); a.forEach((t, i) => { const x = t.split(' '), y = b[i].split(' '); assert.equal(x.slice(0, -4).join(' '), y.slice(0, -4).join(' ')); x.slice(-4).forEach((v, j) => assert(Math.abs(v - y.slice(-4)[j]) <= 2, name + ': ' + t + ' is now ' + b[i])); }); };
const add = (p, title) => p.evaluate(async t => { const RS = window.S88RackStudio; window.S88App.U.track = RS.state.track; await window.S88C.exec('rack.module', { def: RS.state.data.modules.find(d => d.title === t) }); }, title);
const mid = async (p, sel) => { const b = await p.locator(sel).first().boundingBox(); assert(b, sel + ' is on the page'); return [b.x + b.width / 2, b.y + b.height / 2]; };
const drag = async (p, from, to) => { await p.mouse.move(...from); await p.mouse.down(); for (let i = 1; i <= 5; ++i) await p.mouse.move(from[0] + (to[0] - from[0]) * i / 5, from[1] + (to[1] - from[1]) * i / 5); await p.mouse.up(); await p.waitForTimeout(150); };
const jack = name => `[data-rk-jack][aria-label^="${name},"]`;
try {
  const errors = [], p = await room(browser, 'rack:sb-dx7', { errors, viewport: { width: 1440, height: 900 } });
  for (const [id, name] of [['rack:sb-dx7', '6 OPERATOR FM'], ['rack:model-d', 'WALNUT'], ['rack:field-case', 'FIELD CASE']]) {
    await p.enter(id); await p.waitForSelector('.cl-face, .wh-sheet'); await p.waitForTimeout(300); const was = await panel(p); assert(was.length > 10); await shot(p, id.slice(5) + '-alone');
    await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit'); await p.waitForTimeout(300); same(was, await panel(p), name); assert.equal(await p.locator('.rk-mod').count(), 1, 'and one module beside it'); await shot(p, id.slice(5) + '-beside');
    await p.evaluate(() => window.S88C.exec('edit.undo', {})); await p.waitForSelector('.wh-unit', { state: 'detached' }); same(was, await panel(p), name + ', undone');
  }

  // ---- the FM synth in its case: a knob, a key, a cord
  await p.enter('rack:sb-dx7'); await p.waitForSelector('.wh-sheet'); await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit');
  const bright = g => g.nodes.find(n => n.whole).inner.nodes.find(n => n.id === 'panel.index').p.v, before = bright(await song(p));
  const k = await mid(p, '[data-sb-knob="index"]'); await drag(p, k, [k[0], k[1] - 40]); await p.waitForTimeout(700);
  assert(bright(await song(p)) > before, 'its knob turns what it turns alone');
  await p.evaluate(() => window.S88C.exec('edit.undo', {})); await p.waitForTimeout(200); assert.equal(bright(await song(p)), before, 'and one Undo puts it back');
  const key = await mid(p, '[data-sb-midi="60"]'); await p.mouse.move(...key); await p.mouse.down(); await p.waitForTimeout(100); assert.deepEqual(await p.evaluate(([x, y]) => { const f = document; return [window.S88RackStudio.state.key, f.querySelector('.is-down')?.dataset.sbMidi]; }, key), [60, '60'], 'its keys play'); await p.mouse.up(); await p.waitForTimeout(100); assert.equal(await p.evaluate(() => window.S88RackStudio.state.key), 0);
  await drag(p, await mid(p, '.rk-mod ' + jack('901 LFO SINE')), await mid(p, jack('6 OPERATOR FM BRIGHT'))); assert.equal(await p.locator('.rk-cable').count(), 1, 'a cord from the module into its jack'); await shot(p, 'dx7-patched');

  // ---- picked by its plate, taken apart by its own button, and back
  await p.locator('.wh-name').click(); await p.waitForSelector('.wh-unit.is-sel'); await p.locator('[data-rk-act=apart]').click(); await p.waitForSelector('.wh-unit', { state: 'detached' }); assert(await p.locator('.rk-mod').count() > 5, 'taken apart, it is modules'); await shot(p, 'dx7-apart');
  await p.evaluate(() => window.S88C.exec('edit.undo', {})); await p.waitForSelector('.wh-unit');

  // ---- the drawer: whole instruments, together, with their pictures; and two in one rack
  await p.locator('[data-rc-act=modules]').first().click(); await p.locator('[data-rc-group=WHOLE]').click(); await p.waitForFunction(() => document.querySelectorAll('.rc-card').length >= 20 && document.querySelector('.rc-card .cl-face, .rc-card .wh-sheet')); await p.waitForTimeout(500); await shot(p, 'drawer');
  await p.evaluate(() => window.S88C.exec('rack.module', { def: { whole: 'walnut' } })); await p.waitForFunction(() => document.querySelectorAll('.rk-case .wh-unit').length === 2); await p.waitForTimeout(400); await shot(p, 'two');
  const cut = await mid(p, '.rk-case .cl-face [data-rk-node$=".i_cutoff"]'), hz = () => p.evaluate(() => window.S88Hosts.params(window.S88.song, window.S88RackStudio.state.track).find(k => k.key === 'walnut.i_cutoff.v').value), had = await hz(); await drag(p, cut, [cut[0], cut[1] - 30]); await p.waitForTimeout(700); assert.notEqual(await hz(), had, 'the second one\'s knob is its own');

  // ---- on a phone
  await p.setViewportSize({ width: 390, height: 844 }); await p.enter('rack:quintet'); await p.waitForSelector('.cl-face'); await add(p, 'CABINET 901 LFO'); await p.waitForSelector('.wh-unit'); await p.waitForTimeout(400);
  const wide = await p.locator('.wh-unit').boundingBox(); assert(wide.width > 370 && wide.width <= 390, 'it is as wide as the page: ' + wide.width); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'and the page does not scroll sideways'); await shot(p, 'phone');
  const at = await mid(p, '.wh-unit [data-rk-node$=".i_cutoff"]'); await p.mouse.click(...at); await p.waitForTimeout(300); const knob = await p.locator('.wh-unit [data-rk-node$=".i_cutoff"]').boundingBox(); assert(knob.width >= 44 && knob.height >= 44, 'a touch comes near enough for a finger: ' + knob.width); assert(Math.abs(knob.x + knob.width / 2 - at[0]) < 60, 'where it touched'); await shot(p, 'phone-near');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
