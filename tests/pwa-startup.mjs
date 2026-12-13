// Serve the output of tools/build_pwa.mjs locally, then pass its URL.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://127.0.0.1:8107/';
const browser = await chromium.launch();
try {
  const context = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'commit'});
  await page.waitForSelector('#acid');
  const start = await page.evaluate(async () => {
    const paths = performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname);
    return {
      scripts: [...document.scripts].filter(s=>s.src).length,
      tables: paths.filter(path=>path.endsWith('/tables.wav')).length,
      bytes: (await S88.tableBytes()).byteLength,
      sets: S88.TABLE_ROM.length,
      ms: Math.round(performance.now()),
    };
  });
  assert.ok(start.scripts<16,'Check for a return to serial loading');
  assert.equal(start.tables,1);
  assert.ok(start.bytes>0 && start.sets>3,'Shared ROM was transferred or failed to decode');
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:90000});
  await context.setOffline(true);
  await page.reload({waitUntil:'commit'});
  await page.waitForSelector('#acid');
  await page.locator('#full').tap();
  await page.waitForFunction(()=>!S88BootScreen.showing() && S88V.U.lo.tab==='notes');
  await page.goto(url+'?lores=0',{waitUntil:'commit'});
  await page.waitForFunction(()=>window.S88V?.ready);
  assert.deepEqual(await page.evaluate(()=>[S88Boot.failed().length,S88V.U.lo.on?1:0]),[0,0]);
  assert.deepEqual(errors,[]);
  console.log('Web release starts online and offline',start);
} finally { await browser.close(); }
