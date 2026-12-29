// Offline page and gesture smoke test. Optional second argument keeps faces for installer/art.mjs.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const [dir, faces] = process.argv.slice(2);
const { plugins } = JSON.parse(readFileSync(new URL('catalog.json', import.meta.url), 'utf8'));
const browser = await chromium.launch();
try {
  for (const {id, size: [width, height]} of plugins) {
    const page = await browser.newPage({ viewport: {width, height}, deviceScaleFactor: 2 });
    const faults = [];
    page.on('pageerror', e => faults.push(e.message));
    page.on('console', e => { if (/Content Security Policy/i.test(e.text())) faults.push(e.text()); });
    const bank = JSON.parse(readFileSync(path.join(dir, id, 'bank.txt'), 'utf8').split('\n')[0]);
    await page.route('**/*', async route => {
      const name = new URL(route.request().url()).pathname.slice(1).replaceAll('/', '__');
      try { await route.fulfill({ path: path.join(dir, id, 'page', name) }); }
      catch { faults.push(name); await route.abort(); }
    });
    await page.addInitScript(bank => {
      window.log = [];
      window.webkit = { messageHandlers: { s88: { postMessage: async ([cmd, ...args]) => {
        if (cmd === 'grip') window.log.push(args);
        if (cmd === 'open' || cmd === 'look') return { song: JSON.stringify(bank.song),
          doc: JSON.stringify(bank.doc), p: bank.p, changes: 1, program: 0 };
        if (cmd === 'wdGetState') return JSON.stringify(bank.song);
        if (cmd === 'wdTelemetry') return '{}';
        return '';
      } } } };
    }, bank);
    await page.goto('https://local.invalid/plugin.html');
    await page.waitForFunction(() => window.S88Ready, null, {timeout: 6000}).catch(e => faults.push(e.message));
    assert.deepEqual(faults, [], id);
    if (faces) {
      mkdirSync(faces, { recursive: true });
      await page.waitForTimeout(1200);
      await page.screenshot({path: path.join(faces, id + '.png')});
    }
    await page.evaluate(() => {
      const target = document.createElement('div');
      target.param = 0;
      document.body.append(target);
      target.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerId: 9}));
      S88Page.turn(0, .2);
    });
    await page.waitForTimeout(420);
    assert.deepEqual(await page.evaluate(() => window.log), [[0,1]], id);
    await page.evaluate(() => {
      S88Page.turn(0, .4);
      window.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 9}));
    });
    await page.waitForFunction(() => window.log.length === 2);
    await page.keyboard.down('ArrowUp');
    await page.evaluate(() => S88Page.turn(0, .6));
    await page.keyboard.up('ArrowUp');
    assert.deepEqual(await page.evaluate(() => window.log), [[0,1],[0,0],[0,1],[0,0]], id);
    assert.deepEqual(faults, [], id);
    console.log(id, 'loaded, pointer and keyboard gestures paired');
    await page.close();
  }
} finally { await browser.close(); }
