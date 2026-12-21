// Run against a built release directory. Serve two generations over the
// same origin so Chromium exercises its real installation and cache logic.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {join,extname} from 'node:path';
import {chromium} from './site.mjs';

const root=process.argv[2] || 'build/pages';
const current=readFileSync(join(root,'index.html'),'utf8').match(/data-build="([a-f0-9]{16})"/)?.[1];
assert(current,'Build with tools/build_pwa.mjs first');
const old='1111111111111111';
let version=old;
const types={'.js':'text/javascript','.html':'text/html','.wasm':'application/wasm','.css':'text/css','.json':'application/json'};
const server=createServer((req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  try {
    let data=readFileSync(join(root,file));
    if (['index.html','machine.html','sw.js'].includes(file)) data=data.toString().replaceAll(current,version);
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(data);
  } catch {res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch();
try {
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const tap=id=>page.locator('#acid #'+id).tap({timeout:5000});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?studio=acid');
  await page.waitForSelector('#acid #blank');
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  const pulse=await context.newPage();
  await pulse.goto(new URL('?studio=pulse',page.url()).href);
  await pulse.locator('#pulse #open').tap();
  await pulse.evaluate(()=>{
    const put=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if (key==='stellate.pulse.draft') throw new DOMException('Full','QuotaExceededError');
      return put.call(this,key,value);
    };
  });
  await tap('blank');
  await tap('open');
  assert.equal(await page.locator('#update').count(),0);
  await tap('play');
  await page.waitForFunction(()=>S88App.playing());
  const fresh=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const launch=await fresh.newPage();
  await launch.goto(page.url());
  await launch.waitForSelector('#acid #blank');
  await launch.waitForFunction(()=>navigator.serviceWorker.controller);
  assert.equal(await launch.evaluate(()=>document.documentElement.dataset.build),old);
  version=current;
  // Reopen the cached page. The browser should install the new release
  // and the untouched page should switch to it without a second visit.
  await launch.reload({waitUntil:'commit'});
  await launch.waitForSelector('html[data-build="'+current+'"] #acid #blank',{timeout:12000});
  await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
  await page.waitForSelector('#update');
  assert(await page.locator('#update').isDisabled());
  assert.deepEqual(await page.evaluate(()=>[document.documentElement.dataset.build,S88App.playing(),S88.song.sections.length]),[old,true,2]);
  await tap('play');
  await page.waitForSelector('#update:enabled');
  if (process.env.SCREENSHOT) await page.screenshot({path:process.env.SCREENSHOT});
  await pulse.locator('#update').tap();
  await pulse.waitForSelector('#update:disabled');
  assert.equal(await pulse.evaluate(()=>document.documentElement.dataset.build),old);
  await context.setOffline(true);
  await Promise.all([page.waitForEvent('framenavigated'),tap('update')]);
  await page.waitForSelector('#acid #jump1[aria-pressed=true]');
  assert.deepEqual(await page.evaluate(()=>[document.documentElement.dataset.build,S88.song.sections.length]),[current,2]);
  await tap('open');
  assert.equal(await page.locator('#update').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Offline update preserved the selected section and draft without interrupting playback');
} finally {
  await browser.close();
  server.close();
}
