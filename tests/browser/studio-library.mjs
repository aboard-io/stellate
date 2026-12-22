// The component library: every part has its address and an example drawn by the Studio itself, the numbers on the example
// find its parts, nothing is kept, and nothing runs off a phone.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';
const b=await chromium.launch();
try {
  for (const [width,height] of [[1280,800],[390,844]]) {
    const p=await b.newPage({viewport:{width,height}}), errors=[]; p.on('pageerror',e=>errors.push(e.message));
    await p.goto(studio('components.html')); await p.waitForSelector('.lib-main[data-part] h1',{timeout:60000});
    const ids=await p.evaluate(()=>S88Components.parts.flatMap(([,l])=>l.map(x=>x.id))); assert(ids.length>40); const bad=[];
    for (const id of ids) { await p.evaluate(i=>S88Components.show(i,true),id); await p.waitForTimeout(150);
      const r=await p.evaluate(()=>({part:document.querySelector('.lib-main').dataset.part,lost:document.querySelector('.lib-main').classList.contains('is-lost'),away:document.querySelectorAll('.lib-parts li').length&&document.querySelectorAll('.lib-parts li:not(.is-away)').length===0,url:location.search,wide:document.documentElement.scrollWidth-innerWidth}));
      if (r.part!==id||r.lost||(r.away&&!(id==='window'&&width<700))||r.url!=='?c='+id||r.wide>0) bad.push([id,r]); }
    assert.deepEqual(bad,[],width+' px'); assert.deepEqual(errors,[]);
    if (width===1280) { await p.goto(studio('components.html?c=knob')); await p.waitForSelector('.cl-hw-family .hw-knob',{timeout:60000}); assert.equal(await p.locator('.lib-nav a[aria-current]').textContent(),'Knob'); }
    await p.close();
  }
  console.log('ok   the component library');
} finally { await b.close(); }
