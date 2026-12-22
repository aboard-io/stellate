// The deployed copy (tools/build_pwa.mjs) on a phone: Acid at its short address, then everything offline: the loops, their
// sound, their drafts and the addresses older links use.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {phone,open,opened,ask,sounds,done} from './loop-page.mjs';
import {site} from './site.mjs';

const context=await phone(), page=await open(context,'acid');
assert.match(await page.evaluate(()=>document.documentElement.dataset.build),/^[0-9a-f]{16}$/);
await page.locator('.is-bass .lp-step').nth(1).tap(); await page.waitForTimeout(400);
await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js?editor=1'),null,{timeout:90000});
await context.setOffline(true);
await page.reload(); await opened(page,'acid'); assert.equal(await ask(page,({pattern})=>pattern.notes.length),12,'the draft is there');
const hashes=['samples','tables'].map(name=>createHash('sha256').update(readFileSync(new URL('../../ui/'+name+'.wav',import.meta.url))).digest('hex'));
assert.deepEqual(await page.evaluate(async()=>{ const M=S88LoopStudio.kernel.S88; return Promise.all([(await M.libraryBytes()).buf,await M.tableBytes()].map(async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join(''))); }),hashes,'the samples and tables, bit for bit');
await page.locator('.lp').getByRole('button',{name:'Play',exact:true}).tap(); assert.ok(await sounds(page)>.01,'silent offline');
for (const [path,id] of [['acid.html','acid'],['machine.html?studio=pulse','pulse'],['?refresh=acid&utm_source=share','acid'],['?studio=pulse&utm_source=share','pulse'],['?studio=loss','loss']]) {
  await page.goto(site+path); await opened(page,id); assert.equal(new URL(page.url()).hash,'#/open/room/'+id,path); assert.equal(new URL(page.url()).pathname,'/');
}
await page.goto(site+'machine.html'); await page.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:60000}); assert.equal(new URL(page.url()).pathname,'/');
await done('pwa-startup: Acid, Pulse and Loss online and offline, at every address');
