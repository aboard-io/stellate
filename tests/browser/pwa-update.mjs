// A new release while Acid plays: the song goes on, the page says so, and a reload has the new release and the same draft.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {root,serve} from './site.mjs';
import {phone,opened,ask,sounds,done} from './loop-page.mjs';

const current=/VERSION = '(\w+)'/.exec(readFileSync(root+'build/pages/sw.js','utf8'))[1], old='1111111111111111'; let version=old;
const site=await serve(root+'build/pages',(path,data)=>/(index|script)\.html$|\/$|sw\.js$/.test(path)?Buffer.from(data.toString().replaceAll(current,version)):data);
const context=await phone(), page=await context.newPage(), build=()=>page.evaluate(()=>document.documentElement.dataset.build), button=name=>page.locator('.lp').getByRole('button',{name,exact:true});
await page.goto(site+'?studio=acid'); await opened(page,'acid'); await page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:90000}); assert.equal(await build(),old);
await button('Section').tap(); await button('Copy section').tap(); await button('Play').tap(); assert.ok(await sounds(page)>.01);
version=current; await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();}); await page.waitForFunction(()=>/Update ready/.test(document.title),null,{timeout:60000});
assert.deepEqual([await build(),await ask(page,({A,song})=>[A.playing(),song.sections.length])],[old,[true,2]],'nothing stopped');
await page.waitForTimeout(400); await context.setOffline(true); await page.reload(); await opened(page,'acid');
assert.deepEqual([await build(),await ask(page,({song,at})=>[song.sections.length,at.section])],[current,[2,1]],'the new release, the same draft and place');
await done('pwa-update: an update behind a playing loop');
