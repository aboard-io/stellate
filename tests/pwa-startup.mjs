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
      heavy: paths.filter(path=>/\.wav$|vse88|dmaos-|\/video\//.test(path)),
      ms: Math.round(performance.now()),
    };
  });
  assert.ok(start.scripts<16,'Check for a return to serial loading');
  assert.deepEqual(start.heavy,[],'Acid should start without video, sound banks or desktop code');
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:90000});
  await context.setOffline(true);
  await page.reload({waitUntil:'commit'});
  await page.waitForSelector('#acid');
  for (const path of ['acid.html','?studio=acid&utm_source=share','?refresh=acid&utm_source=share']) {
    await page.goto(url+path);
    await page.waitForSelector('#acid #blank');
    assert.equal(await page.locator('#acid #part2').getAttribute('aria-label'),'303 B, 16 steps');
  }
  await page.goto(url+'?studio=pulse');
  await page.waitForSelector('#pulse #swing');
  await page.locator('#studios').tap();
  await page.locator('#studio-grains').tap();
  await page.locator('#toolAdd').tap();
  await page.waitForSelector('#toolKnob0');
  await page.locator('#pattern').tap();
  await page.locator('#studios').tap();
  await page.locator('#studio-loss').tap();
  await page.waitForSelector('#loss #send0');
  await page.locator('#send0').tap();
  await page.locator('#machine').tap();
  await page.waitForSelector('#set-medium');
  await page.goto(url+'?studio=acid');
  await page.waitForSelector('#acid #full');
  // The first handoff installs the rest of the editor. Its sound banks
  // and both displays should then work offline alongside the studios.
  await context.setOffline(false);
  await page.locator('#full').tap();
  await page.waitForFunction(()=>window.S88BootScreen && window.S88V?.ready && !S88BootScreen.showing() && S88V.U.lo.tab==='notes');
  const editor=await page.evaluate(async()=>({
    tables:performance.getEntriesByType('resource').filter(e=>new URL(e.name).pathname.endsWith('/tables.wav')).length,
    bytes:(await S88.tableBytes()).byteLength, sets:S88.TABLE_ROM.length
  }));
  assert.equal(editor.tables,1);
  assert.ok(editor.bytes>0 && editor.sets>3,'Shared ROM was transferred or failed to decode');
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js?editor=1'),null,{timeout:90000});
  await context.setOffline(true);
  for (const mode of [1,0]) {
    await page.goto(url+'?lores='+mode,{waitUntil:'commit'});
    await page.waitForFunction(()=>window.S88V?.ready);
    await page.evaluate(async()=>{await S88V.ready; S88BootScreen.input();});
    await page.waitForFunction(()=>!S88BootScreen.showing() && S88K.hits.length);
    assert.deepEqual(await page.evaluate(()=>[S88Boot.failed().length,S88V.U.lo.on?1:0]),[0,mode]);
  }
  assert.deepEqual(errors,[]);
  console.log('Web release starts online and offline',start,editor);
} finally { await browser.close(); }
