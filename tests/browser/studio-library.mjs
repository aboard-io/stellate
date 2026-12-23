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
    if (width===1280) { await p.goto(studio('components.html?c=knob')); await p.waitForSelector('.cl-hw-family .hw-knob',{timeout:60000}); assert.equal(await p.locator('.lib-nav a[aria-current]').textContent(),'Knob');
      // the panel parts: every one drawn with its picture, and live
      const open=async id=>{ await p.evaluate(i=>S88Components.show(i,true),id); await p.waitForFunction(()=>document.querySelector('.lib-panel')&&S88Parts.state.on); };
      for (const [id,sel,least] of [['part-knob','.pt-knob',20],['part-slider','.pt-slider',18],['part-switch','.pt-sw',12],['part-slot','.pt-mx',33],['part-keys','.pt-key',36],['part-plate','.pt-screw',12],['part-jack','.pt-jack',11]]) { await open(id); const n=await p.locator('.lib-panel '+sel).count(); assert(n>=least,id+' '+n); }
      await open('part-knob'); assert(/blob:/.test(await p.evaluate(()=>getComputedStyle(document.querySelector('.lib-panel .pt-top')).backgroundImage))); const k=p.locator('.lib-panel .pt-knob').nth(1), was=Number(await k.getAttribute('aria-valuenow')), turned=()=>p.evaluate(()=>document.querySelectorAll('.lib-panel .pt-knob')[1].querySelector('.pt-ptr').style.transform), t0=await turned();
      const b=await k.locator('.pt-hit').boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2-25,{steps:4}); await p.mouse.up(); const up=Number(await k.getAttribute('aria-valuenow')); assert(up>was); assert.notEqual(await turned(),t0,'its pointer turns'); await k.focus(); await p.keyboard.press('ArrowDown'); assert(Number(await k.getAttribute('aria-valuenow'))<up);
      const off=p.locator('.lib-panel .pt-knob[aria-disabled=true]'); assert.equal(await off.getAttribute('tabindex'),'-1'); await open('part-switch'); const w=p.locator('.lib-panel .pt-sw').first(), on=await w.getAttribute('aria-pressed'); await w.click(); assert.notEqual(await w.getAttribute('aria-pressed'),on); }
    await p.close();
  }
  console.log('ok   the component library');
} finally { await b.close(); }
