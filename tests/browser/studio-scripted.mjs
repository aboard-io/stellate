// The scripted studios (ui/spl/studios, made of sdk.spl's panels): every panel is drawn, no {word} is left in a title,
// a chord in the lane is heard, and the page fits a phone.
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium,root} from './site.mjs';
import {room} from './room.mjs';
const dir=join(root,'ui/spl/studios'), ids=readdirSync(dir).filter(f=>f.endsWith('.spl')&&/^use "sdk"/m.test(readFileSync(join(dir,f),'utf8'))).map(f=>f.slice(0,-4));
assert(ids.length>5,'the scripted studios'); const b=await chromium.launch();
try {
  const errors=[], bad=[], p=await room(b,'studio:'+ids[0],{errors,viewport:{width:390,height:844}});
  for (const id of ids) { await p.enter('studio:'+id); await p.waitForFunction(()=>document.querySelector('.sr-sdk-panel'),null,{timeout:15000}); await p.waitForTimeout(400);
    const r=await p.evaluate(()=>({brace:/\{\w+[.\w]*\}/.test(document.querySelector('.sr-body').innerText),empty:[...document.querySelectorAll('.sr-sdk-panel')].filter(e=>e.children.length<2||!e.children[1].getClientRects().length).map(e=>e.innerText),wide:document.documentElement.scrollWidth-innerWidth}));
    if (r.brace||r.empty.length||r.wide>0) bad.push([id,r]); }
  assert.deepEqual(bad,[]);
  await p.enter('studio:harmony-lab'); await p.waitForSelector('.sdk-chord'); assert.equal(await p.locator('.sdk-chord').count(),await p.evaluate(()=>S88.song.progs[0].chords.length));
  await p.locator('.sdk-chord').first().click(); assert.deepEqual(errors,[]); console.log('ok   the scripted studios');
} finally { await b.close(); }
