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
  console.log('ok');
} finally { await browser.close(); rmSync(dir, {recursive: true, force: true}); }
process.exit(0);
