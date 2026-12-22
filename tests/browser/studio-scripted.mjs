// The scripted studios (ui/spl/studios, made of sdk.spl's panels): every panel is drawn, no {word} is left in a title,
// a chord in the lane is heard, and the page fits a phone.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium,studio,root} from './site.mjs';
const dir=join(root,'ui/spl/studios'), ids=readdirSync(dir).filter(f=>f.endsWith('.spl')&&/^use "sdk"/m.test(readFileSync(join(dir,f),'utf8'))).map(f=>f.slice(0,-4));
assert(ids.length>5,'the scripted studios'); const b=await chromium.launch();
try {
  const p=await b.newPage({viewport:{width:390,height:844}}), errors=[], bad=[]; p.on('pageerror',e=>errors.push(e.message));
  await p.goto(studio('index.html')+'#/'); await p.waitForFunction(()=>window.S88SplHome?.ui.ready,null,{timeout:60000});
  for (const id of ids) { await p.evaluate(i=>{location.hash='#/open/room/'+i;},id); await p.waitForFunction(i=>location.hash.includes(i)&&document.querySelector('.sr-sdk-panel'),id,{timeout:15000}); await p.waitForTimeout(400);
    const r=await p.evaluate(()=>({brace:/\{\w+[.\w]*\}/.test(document.querySelector('.sr-body').innerText),empty:[...document.querySelectorAll('.sr-sdk-panel')].filter(e=>e.children.length<2||!e.children[1].getClientRects().length).map(e=>e.innerText),wide:document.documentElement.scrollWidth-innerWidth}));
    if (r.brace||r.empty.length||r.wide>0) bad.push([id,r]); }
  assert.deepEqual(bad,[]);
  await p.evaluate(()=>{location.hash='#/open/room/harmony-lab';}); await p.waitForSelector('.sdk-chord'); assert.equal(await p.locator('.sdk-chord').count(),await p.evaluate(()=>S88.song.progs[0].chords.length));
  await p.locator('.sdk-chord').first().click(); assert.deepEqual(errors,[]); console.log('ok   the scripted studios');
} finally { await b.close(); }
