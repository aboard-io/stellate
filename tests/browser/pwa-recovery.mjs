// Older Acid cached one shell for every navigation and registered bare
// sw.js. It has no controllerchange listener and cannot display Files.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {join,extname} from 'node:path';
import {chromium, webkit} from './site.mjs';
const root=process.argv[2]||'build/pages';
const legacy=process.argv[3];
const shell=`<button id="old">Bass / Drums / Song</button>
<script>navigator.serviceWorker.register('sw.js')</script>`;
const worker=`
self.addEventListener('install',e=>e.waitUntil(caches.open('s88-legacy').then(c=>c.add('./'))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.mode==='navigate') e.respondWith(caches.match(new URL('./',self.registration.scope)));
});`;
let old=true, disconnected=false;
const requests=[];
const server=createServer((req,res)=>{
  if (disconnected) return req.socket.destroy();
  const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(!old) requests.push(file);
  const types={'.js':'text/javascript','.html':'text/html','.wasm':'application/wasm','.css':'text/css','.json':'application/json'};
  try {
    const data=old && legacy?readFileSync(join(legacy,file)):old && file==='index.html'?shell:old && file==='sw.js'?worker:readFileSync(join(root,file));
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});
    res.end(data);
  } catch {res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await (process.env.WEBKIT?webkit:chromium).launch();
try {
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const original=await context.newPage();
  await original.goto(url);
  await original.waitForFunction(()=>navigator.serviceWorker.controller);
  if (legacy) {
    await original.locator('#faster').tap();
    await original.waitForFunction(()=>JSON.parse(localStorage.getItem('stellate.acid.draft'))?.bpm===121);
  }
  old=false;
  // A worker can still see the initial client URL after replaceState.
  // A fresh visit through the recovery link must never navigate mid-edit.
  const fresh=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const editing=await fresh.newPage();
  let navigations=0;
  editing.on('framenavigated',frame=>{if(frame===editing.mainFrame()) navigations++;});
  await editing.goto(url+'acid.html?studio=acid');
  await editing.waitForSelector('#acid #blank');
  const before=navigations;
  await editing.locator('#blank').tap();
  await editing.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
  await editing.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(navigations,before,'the recovery link reloaded during an edit');
  assert.equal(await editing.evaluate(()=>S88.song.sections.length),2);
  await fresh.close();
  const recovery=await context.newPage();
  recovery.on('pageerror',e=>console.error(e.message));
  // The old shell checks the entire query, even before the new worker arrives.
  const routed=[];
  await recovery.exposeFunction('reportRoute',value=>routed.push(value));
  await recovery.addInitScript(()=>window.reportRoute(location.search));
  await recovery.goto(url+'acid.html?studio=acid',{waitUntil:'commit'});
  await recovery.waitForSelector('#acid #blank',{timeout:20000});
  assert.equal(recovery.url(),url+'machine.html?studio=acid');
  assert.equal(routed[0],'?studio=acid');
  assert(!routed.some(q=>q!=='?studio=acid'));
  assert.equal(await original.locator(legacy?'#faster':'#old').count(),1);
  if (legacy) assert.equal(await recovery.evaluate(()=>S88.song.bpm),121);
  // Some old kits actually use samples. A blank studio never needs the banks.
  if (!legacy) assert(!requests.some(f=>f.endsWith('.wav')));
  assert(!requests.some(f=>/dmaos-|vse88/.test(f)));
  await recovery.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.includes('?studio-'));
  // Dropping requests also exercises WebKit, where emulating offline can
  // fail a navigation before the worker gets a fetch event.
  disconnected=true;
  await recovery.reload();
  await recovery.waitForSelector('#acid #blank');
  if (legacy) assert.equal(await recovery.evaluate(()=>S88.song.bpm),121);
  console.log('Old cache recovered without loading desktop assets or navigating the other tab');
} finally {await browser.close();server.close();}
