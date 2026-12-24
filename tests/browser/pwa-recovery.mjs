// The first Acid kept one page for every address and registered bare sw.js, with no way to say it is out of date. Its repair
// address reaches Acid's room with the old draft, and leaves its other tab alone.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {root,serve} from './site.mjs';
import {phone,open,arrived,ask,done} from './loop-page.mjs';

const shell=`<button id="old">Bass / Drums / Song</button><script>navigator.serviceWorker.register('sw.js')</script>`;
const worker=`
self.addEventListener('install',e=>e.waitUntil(caches.open('s88-legacy').then(c=>c.add('./'))));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{ if(e.request.mode==='navigate') e.respondWith(caches.match(new URL('./',self.registration.scope))); });`;
let old=true;
const site=await serve(root+'dist/web',(path,data)=>!old?data:/sw\.js$/.test(path)?Buffer.from(worker):/index\.html$|\/$/.test(path)?Buffer.from(shell):data);
// a draft as it was kept
const made=await phone(), first=await open(made,'acid'); await first.locator('.is-bass .lp-step').nth(1).tap(); await first.waitForTimeout(400); const draft=await first.evaluate(()=>localStorage.getItem('stellate.acid.draft')); await made.close();

const context=await phone(), original=await context.newPage();
await original.goto(site); await original.waitForFunction(()=>navigator.serviceWorker.controller); await original.evaluate(d=>localStorage.setItem('stellate.acid.draft',d),draft);
old=false;
const visit=await context.newPage(); await visit.goto(site+'acid.html?studio=acid',{waitUntil:'commit'}); const at=await arrived(visit,'acid');
assert.equal(new URL(visit.url()).pathname,'/'); assert.equal(await ask(at,({pattern})=>pattern.notes.length),12,'the old draft came along'); assert.equal(await original.locator('#old').count(),1,'the other tab was left alone');
await visit.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('?editor=1'),null,{timeout:90000});
// a first visit by the same link is not sent anywhere mid-edit
const fresh=await phone(), page=await fresh.newPage(); let moves=0; await page.goto(site+'acid.html'); const acid=await arrived(page,'acid'); page.on('framenavigated',f=>{ if(f===page.mainFrame()) moves++; });
await acid.locator('.is-bass .lp-step').nth(1).tap(); await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:90000}); await page.waitForTimeout(300);
assert.equal(moves,0); assert.equal(await ask(acid,({pattern})=>pattern.notes.length),12);
await done('pwa-recovery: the old cache let go, the draft kept');
