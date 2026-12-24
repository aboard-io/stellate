// The native plug-ins' lab pages (plugins/ui/*.html), put together from the files plugins/plugins.cmake gives them, with no song and
// no commands there: each opens, draws, and gives its state to the plug-in when a hand changes it.
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, copyFileSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {chromium, root, serve} from './site.mjs';
const cmake = readFileSync(join(root, 'plugins/plugins.cmake'), 'utf8'), dir = mkdtempSync(join(tmpdir(), 's88-plugin-')), browser = await chromium.launch();
/** a plug-in's page, its files where the plug-in serves them */
const page = async (target, html) => {
  const at = join(dir, target), block = cmake.slice(cmake.indexOf('s88_add_instrument_plugin(' + target + ' ')); for (const [, from, to] of block.slice(0, block.indexOf('\n\n')).matchAll(/"\$\{CMAKE_SOURCE_DIR\}\/(.+?)::(.+?)"/g)) { mkdirSync(dirname(join(at, to)), {recursive: true}); copyFileSync(join(root, from), join(at, to)); }
  const p = await browser.newPage({viewport: {width: 1160, height: 820}}), errors = []; p.on('pageerror', e => errors.push(e.message)); const url = await serve(at);
  await p.addInitScript(() => { window.told = []; window.__JUCE__ = {backend: {emitEvent: (_, e) => { window.told.push(e.params || e); }, addEventListener: () => {}}, initialisationData: {}}; });
  await p.goto(url.replace(/\/$/, '') + '/' + html); return {p, errors, told: name => p.evaluate(n => window.told.filter(x => JSON.stringify(x).includes(n)).length, name)};
};
try {
  { const {p, errors, told} = await page('DroneLab', 'drone-plugin.html'); await p.waitForSelector('.dl', {timeout: 20000}); assert.deepEqual(errors, []); assert.equal(await p.evaluate(() => !!window.S88C), false);
    await p.evaluate(() => { const l = window.S88DroneLab.runtime; l.page.run('set', {control: 'space', value: 12}); }); assert.equal(await p.evaluate(() => window.S88DroneLab.runtime.state.space), 12); assert(await told('droneSetState') > 0, 'the plug-in is told'); await p.locator('.dl-prog').click(); await p.locator('.dl-pop [data-v=tanpura]').click(); assert.equal(await p.evaluate(() => window.S88DroneLab.runtime.state.preset), 'tanpura', 'a program'); assert.deepEqual(errors, []); }
  { const {p, errors, told} = await page('WestDistributor', 'west-plugin.html'); await p.waitForSelector('.wd-svg'); const st = () => p.evaluate(() => JSON.parse(JSON.stringify(window.S88WestDistributor.runtime.state))), sent = () => p.evaluate(() => { const l = window.told.filter(x => x.params ? x.params[0] === 'wdSetState' : x[0] === 'wdSetState'), x = l[l.length - 1]; return JSON.parse((x.params || x)[1]); });
    await p.locator('.wd-mbtn[data-wd-btn=power]').click(); await p.waitForTimeout(80); assert.equal((await st()).power, true); assert.equal((await sent()).power, true, 'the plug-in is told of the power');
    await p.locator('[data-wd-preset=tides]').click(); assert.equal((await st()).preset, 'tides'); const k = await p.locator('[data-wd-knob="dist:0"]').boundingBox(), was = (await st()).distLevel[0]; await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await p.mouse.down(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2 + 40, {steps: 4}); await p.mouse.up();
    await p.waitForTimeout(80); assert((await st()).distLevel[0] < was - 0.1, 'a knob'); assert.equal((await sent()).distLevel[0], (await st()).distLevel[0]);
    await p.locator('[data-wd-src="0:4"]').click(); await p.locator('[data-wd-target="mix:1:1"]').click(); await p.waitForTimeout(80); const l = (await sent()).leads.find(x => x.fromCh === 0 && x.fromOut === 4); assert.deepEqual([l.toKind, l.toCh, l.toIdx], ['mix', 1, 1], 'a lead'); assert.equal((await sent()).power, true);
    await p.locator('[data-wd-plate]').nth(1).click(); assert(await told('wdNote') > 0, 'a touch plate'); await p.locator('.wd-mbtn[data-wd-btn=strike]').click(); assert(await told('wdStrike') >= 4, 'struck'); assert.deepEqual(errors, []); }
  console.log('ok');
} finally { await browser.close(); rmSync(dir, {recursive: true, force: true}); }
process.exit(0);
