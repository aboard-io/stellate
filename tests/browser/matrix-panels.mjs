// The Matrix Cabinet's packed panels (ui/kit/rack-panel.js, ui/kit/parts.js): nothing overlaps or is cut off, in every plate
// colour; the printed keys play, are lit, and never stick; a slot is dragged by a finger from anywhere on it; and the panels
// are whole without their pictures. ENGINE=webkit runs it there (no sound is asked of it). PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium, webkit, home} from './site.mjs';
import {room, whole} from './room.mjs';

const safari=process.env.ENGINE==='webkit', browser=await (safari?webkit.launch():chromium.launch({args:['--autoplay-policy=no-user-gesture-required']})), errors=[];
const page=async(o,at='matrix-cabinet',before)=>{ const c=await browser.newContext(o), q=await c.newPage(); q.setDefaultTimeout(25000); q.on('pageerror',e=>{ if (!/ResizeObserver/.test(e.message)) errors.push(e.message); }); if (before) await before(q); const p=await room(c,'rack:'+at,{page:q}); await p.waitForFunction(()=>document.querySelector('.mx-slot')&&!S88RackStudio.state.busy); return p; };
const snap=async(p,name)=>{ if (process.env.PICTURES) await p.screenshot({path:join(process.env.PICTURES,name+'.png')}); };
/** what is printed or stands on a panel, against everything else on it */
const faults=p=>p.evaluate(()=>{
  const bad=[], k=S88RackStudio.state.scale||1, box=e=>{ const r=e.getBoundingClientRect(); return {l:r.left/k,t:r.top/k,r:r.right/k,b:r.bottom/k}; }, hit=(a,b,s=.4)=>a.l<b.r-s&&b.l<a.r-s&&a.t<b.b-s&&b.t<a.b-s;
  for (const m of document.querySelectorAll('.mx-mod')) {
    const M=box(m), all=[...[...m.querySelectorAll('.pt-ctl')].map(e=>['control '+e.getAttribute('aria-label'),box(e.querySelector('.pt-hit')),e]), ...[...m.querySelectorAll('.pt-sw, .pt-keys, .mx-slot')].map(e=>[e.className+' '+(e.getAttribute('aria-label')||''),box(e),e]),
      ...[...m.querySelectorAll('.pt-name path, .pt-ends, .pt-word, path[data-t]')].filter(e=>e.getBoundingClientRect().width).map(e=>['word '+(e.dataset.t||e.closest('[aria-label]')?.getAttribute('aria-label')||e.className.baseVal),box(e),e])];
    for (const [n,b] of all) if (b.l<M.l-.5||b.r>M.r+.5||b.t<M.t-.5||b.b>M.b+.5) bad.push(m.dataset.rkModule+': '+n+' is cut off');
    for (let i=0;i<all.length;++i) for (let j=0;j<i;++j) { const [a,A,x]=all[i],[c,B,y]=all[j]; if (!x.contains(y)&&!y.contains(x)&&!(x.closest('.mx-slot')||y.closest('.mx-slot'))&&hit(A,B)) bad.push(m.dataset.rkModule+': '+a+' over '+c); }
  }
  return bad;
});
try {
  const p=await page({viewport:{width:1280,height:1000}}); await p.waitForFunction(()=>S88Parts.state.on);
  await p.click('[data-rk-act="more"]');
  for (const colour of ['CHAMPAGNE','ICE','MINT','ROSE','ALUMINIUM']) { await p.selectOption('[data-rk-sel="colour"]',colour); await p.waitForFunction(()=>!S88RackStudio.state.busy); assert.deepEqual(await faults(p),[],colour); await snap(p,'panels-'+colour.toLowerCase()); }
  await p.click('[data-rk-act="more"]');
  const plates=await p.evaluate(()=>new Set([...document.querySelectorAll('.mx-mod')].map(m=>getComputedStyle(m).backgroundColor)).size); assert.equal(plates,1,'one metal');

  // the keys: pressed, slid along, let go outside; what the page holds is what sounds
  const key=n=>p.locator(`[data-mx-key="${n}"]`), held=()=>p.evaluate(()=>S88RackStudio.state.key), lit=()=>p.evaluate(()=>[...document.querySelectorAll('.pt-key.is-down')].map(k=>Number(k.dataset.mxKey)));
  const mid=async n=>{ const b=await key(n).boundingBox(); return [b.x+b.width*.85,b.y+b.height/2]; }; await key(60).scrollIntoViewIfNeeded(); assert.equal(await p.locator('[data-mx-key]').count(),36); assert.equal(await key(61).getAttribute('aria-label'),'C sharp 4');
  await p.mouse.move(...await mid(60)); await p.mouse.down(); assert.equal(await held(),60); assert.deepEqual(await lit(),[60]); await p.mouse.move(...await mid(64),{steps:6}); assert.equal(await held(),64,'slid along'); await p.waitForFunction(()=>[...document.querySelectorAll('.pt-key.is-down')].map(k=>k.dataset.mxKey).join()==='64');
  const box=await p.locator('.pt-keys').boundingBox(); await p.mouse.move(box.x+box.width+40,box.y-30,{steps:4}); assert(!await held(),'off the keys nothing sounds'); await p.mouse.move(...await mid(67),{steps:4}); assert.equal(await held(),67,'and back on'); await p.mouse.move(5,5); await p.mouse.up(); assert(!await held()); await p.mouse.move(...await mid(60)); assert(!await held(),'let go: over a key is not a press');
  await p.mouse.down(); await p.evaluate(()=>window.dispatchEvent(new Event('blur'))); assert(!await held(),'the window left'); await p.mouse.up();
  await key(62).focus(); await p.keyboard.down('Enter'); assert.equal(await held(),62); await p.keyboard.up('Enter'); assert(!await held()); await p.keyboard.down('Enter'); await p.keyboard.press('Tab'); assert(!await held(),'the focus gone'); await p.keyboard.up('Enter'); await key(62).focus(); await p.keyboard.press('Space'); assert.equal(await held(),62,'Space: a short note'); await p.waitForTimeout(700); assert(!await held());

  if (!safari) {
    await p.evaluate(()=>S88Web.start&&S88Web.start());
    const loud=(ms)=>p.evaluate(async ms=>{ let top=0; const end=performance.now()+ms; while (performance.now()<end) { await new Promise(r=>setTimeout(r,40)); for (const v of S88Web.masterScope()||[]) top=Math.max(top,Math.abs(v)); } return top; },ms);
    await loud(800); await p.mouse.move(...await mid(60)); await p.mouse.down(); assert(await loud(1500)>0.01,'a played key sounds'); await p.mouse.move(5,5); await p.mouse.up(); await loud(2500); assert(await loud(400)<0.003,'and stops');
    // from anywhere else on the same track: lit too
    await p.evaluate(()=>{ const t=S88RackStudio.state.track; window.S88.noteOn(t,72,100); }); await p.waitForFunction(()=>document.querySelector('[data-mx-key="72"]').classList.contains('is-down')); await p.evaluate(()=>window.S88.noteOff(S88RackStudio.state.track,72)); await p.waitForFunction(()=>!document.querySelector('.pt-key.is-down'));
    // a patch made by dragging makes sound: the amplifier taken off its line, then dragged back to it
    const amp='a|out|1006filtamp.amp|0', slot=p.locator(`[data-mx="${amp}"]`), y=async l=>{ const b=await slot.boundingBox(); return [b.x+b.width/2,b.y+b.height*await p.evaluate(l=>S88Parts.lineY('a',l)/S88Parts.STRIP,l)]; };
    await slot.focus(); await p.keyboard.press('Delete'); await loud(1200); const play=async()=>{ await p.mouse.move(...await mid(60)); await p.mouse.down(); const v=await loud(1400); await p.mouse.up(); await loud(1500); return v; }; let left=1; for (let i=0;i<4&&left>=0.003;++i) left=await play(); assert(left<0.003,'nothing at the way out: '+left); // (a busy computer is late with the edit)
    await p.mouse.move(...await y(0)); await p.mouse.down(); await p.mouse.move(...await y(5),{steps:4}); assert.equal(await p.locator('.mx-land[d]').count(),1,'where it will land'); await p.mouse.move(...await y(10),{steps:4}); await p.mouse.up(); assert.equal(await p.locator('.mx-land[d]').count(),0); assert.equal(await slot.getAttribute('data-mx-line'),'10'); await loud(1200); let back=0; for (let i=0;i<4&&back<=0.01;++i) back=await play(); assert(back>0.01,'dragged to its line it sounds');
  }
  await p.context().close();

  // STEREO MIX and the OUTPUT: packed, and a PAN of 0 points up
  const wide=await page({viewport:{width:1500,height:1000}},'matrix-cabinet-wide'); assert.deepEqual(await faults(wide),[]); const pan=await wide.evaluate(()=>[...document.querySelectorAll('.mx-mod .pt-knob')].filter(k=>/ PAN \d$/.test(k.getAttribute('aria-label'))).map(k=>[Number(k.getAttribute('aria-valuenow')),k.dataset.hwMin,k.dataset.hwMax,k.querySelector('.pt-ptr').style.transform]));
  assert.equal(pan.length,6); assert(pan.some(q=>q[0]===0)); for (const q of pan) assert.equal(q[3]==='rotate(0deg)',q[0]===0,JSON.stringify(q)); await snap(wide,'panels-wide'); await wide.context().close();

  // without the pictures: every part is there, flat, in its colour
  const bare=await page({viewport:{width:1280,height:1000},serviceWorkers:'block'},'matrix-cabinet',q=>q.route('**/kit/parts/*.webp',r=>r.abort())); await bare.waitForFunction(()=>S88Parts.state.failed); assert.deepEqual(await faults(bare),[]); await snap(bare,'panels-no-pictures');
  assert.match(await bare.evaluate(()=>getComputedStyle(document.querySelector('.pt-top')).backgroundImage),/gradient/);
  assert.equal(await bare.evaluate(()=>[...document.querySelectorAll('.pt-body')].filter(b=>!/^220px/.test(getComputedStyle(b).backgroundSize)||!/gradient/.test(getComputedStyle(b).backgroundImage)).length),0,'a body at every angle'); await bare.context().close();
  // and a page asks only for what is drawn on it: the plane for none, a cabinet for its own knobs and jacks
  const got=[]; const c=await browser.newContext(), other=await c.newPage(); other.on('request',r=>{ if (/kit\/parts\/.*webp/.test(r.url())) got.push(r.url()); }); await other.goto(home()); await whole(other); await other.waitForTimeout(800); assert.deepEqual(got,[]);
  const cab=await room(c,'rack:cabinet-15',{page:other}); await cab.waitForFunction(()=>document.querySelector('.rk-mod')&&!S88RackStudio.state.busy&&S88Parts.state.on); await other.waitForTimeout(800); assert(got.some(u=>/knob-tall/.test(u))&&!got.some(u=>/knob-(body|dial|lobes)|matrix|banana/.test(u)),got.join()); await c.close();

  // a finger, on a phone: taken by its name, dragged to line 3 of the strip above, and a pull across is the page's
  if (!safari) {
    const q=await page({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), cdp=await q.context().newCDPSession(q.page), saw=q.locator('[data-mx="a|out|1004osc1.osc|0"]'); await saw.scrollIntoViewIfNeeded(); await q.waitForTimeout(300);
    const b=await saw.boundingBox(), ly=await q.evaluate(()=>S88Parts.lineY('a',3)/S88Parts.STRIP), x=b.x+b.width/2, touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
    assert(b.width>=14); await touch('touchStart',x,b.y+b.height*.93); for (let i=1;i<=6;++i) await touch('touchMove',x,b.y+b.height*(.93+(ly-.93)*i/6)); assert.equal(await q.locator('.mx-land[d]').count(),1); const tag=await q.locator('.mx-tag').boundingBox(); assert(tag.y+tag.height<b.y+b.height*ly-30||tag.y<=9,'its line said clear of the finger'); await snap(q,'panels-touch'); await touch('touchEnd'); assert.equal(await saw.getAttribute('data-mx-line'),'3');
    await q.context().close();
  }
  assert.deepEqual(errors,[]); console.log('the packed panels: OK'+(safari?' in WebKit':''));
} finally { await browser.close(); }
