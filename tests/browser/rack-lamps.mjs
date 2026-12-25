// The lamps of a rack's panels (docs/RACK-LAMPS.md): every module has one; none is over a control, a jack, a screw or a word,
// or takes the hand; all are dark in silence, lit by the note that sounds, and follow a level that is changed; a sequencer's
// go one after another; still under reduced motion; and a look somebody chose keeps its colours.
//   RACKS=eurorack,west-208 node tests/browser/rack-lamps.mjs    those racks' panels alone
// With an engine older than src/stellate88/RackLook.h only what the page works out for itself is asked for (S88_ENGINE_DIR=build)
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const some=process.env.RACKS&&process.env.RACKS.split(',');
const racks=some||['eurorack-canon','eurorack-acid','cabinet-55','matrix-cabinet','hundred','west-200','west-suitcase','sb-juno60'];
/** what is wrong with the lamps as they stand: [module, lamp, what it is over] */
const misplaced=()=>{
  const bad=[], half=6, k=S88RackStudio.state.scale||1;
  for(const mod of document.querySelectorAll('[data-rk-module]')) {
    const lamps=[...mod.querySelectorAll('.rkf-lamp')], name=mod.dataset.rkModule; if(!lamps.length) bad.push([name,'','has none']);
    const at=lamps.map(e=>{ const b=e.getBoundingClientRect(); return [(b.left+b.right)/2,(b.top+b.bottom)/2]; }), box=mod.getBoundingClientRect();
    const solid=[...mod.querySelectorAll('.pt-hit,.pt-sw,.pt-screw,.pt-jack')].map(e=>{ const b=e.getBoundingClientRect(), round=!e.matches('.pt-sw,.hw-sl-body'), r=e.matches('.pt-jack')?9*k:e.matches('.pt-screw')?4*k:b.width/2; return {what:e.className,round,r,b}; });
    const words=[...mod.querySelectorAll('.pt-ink path')].filter(e=>!e.matches('.rkp-fine,.hp-fine,.pt-arc,.pt-now,.rkp-far')&&!e.closest('.pt-mod,.pt-says,.pt-tag,.pt-seat')&&e.getClientRects().length).map(e=>({what:'a word',b:e.getBoundingClientRect(),d:e.getAttribute('d')})).filter(x=>x.b.width<120&&x.b.height<22&&x.b.width>2);
    lamps.forEach((e,i)=>{ if(e.closest('.hp-stage')) return; /* (a plunger's lamp is its own cap) */ const [x,y]=at[i], id=e.dataset.rkf, r=5*k;
      if(getComputedStyle(e).pointerEvents!=='none') bad.push([name,id,'takes the hand']);
      if(x-r<box.left||x+r>box.right||y-r<box.top||y+r>box.bottom) bad.push([name,id,'is off the panel']);
      for(const s of solid) { const cx=(s.b.left+s.b.right)/2, cy=(s.b.top+s.b.bottom)/2; const d=s.round?Math.hypot(x-cx,y-cy)-s.r:Math.hypot(Math.max(s.b.left-x,0,x-s.b.right),Math.max(s.b.top-y,0,y-s.b.bottom)); if(d<r-0.8*k) bad.push([name,id,s.what]); }
      for(const s of words) { const d=Math.hypot(Math.max(s.b.left-x,0,x-s.b.right),Math.max(s.b.top-y,0,y-s.b.bottom)); if(d<r-1*k) bad.push([name,id,s.what]); }
      at.forEach(([a,b],j)=>{ if(j>i&&Math.hypot(x-a,y-b)<2*r) bad.push([name,id,'another lamp']); }); });
  }
  return bad;
};
const lit=()=>[...document.querySelectorAll('.rkf-lamp.is-lit')].map(e=>e.dataset.rkf);
const press=()=>{ S88RackStudio.state.hold=true; const k=document.querySelectorAll('[data-rk-key]'); k[Math.min(5,k.length-1)].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0})); };
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const errors=[], p=await room(browser,'rack:'+racks[0],{errors,viewport:{width:1280,height:900}}); p.setDefaultTimeout(20000);
  const ready=()=>p.waitForFunction(()=>document.querySelector('[data-rk-module]')&&!S88RackStudio.state.busy);
  // ---- where they are, and what they do, cabinet by cabinet
  let measured=false; const wrong=[];
  for(const id of racks) {
    if(id!==racks[0]) await p.enter('rack:'+id); await ready();
    const over=await p.evaluate(misplaced); if(over.length) { wrong.push([id,...over]); if(some) console.log(id,JSON.stringify(over)); }
    assert.deepEqual(await p.evaluate(lit),[],id+' is dark in silence');
    await p.evaluate(press); await p.waitForFunction(()=>document.querySelectorAll('.rkf-lamp.is-lit').length>1,null,{timeout:8000}).catch(()=>{}); await p.waitForTimeout(500); const on=await p.evaluate(lit);
    measured=await p.evaluate(()=>S88RackLamps.measured()); /* (one that sounds what another track plays has nothing to show without it) */ const fed=await p.evaluate(()=>S88RackStudio.state.rack3.modules.some(m=>/^TRACK IN/.test(m.name)));
    assert(fed||on.length>1,id+' is lit: '+on);
    if(some) console.log(id,measured,on.length+' lit of '+await p.evaluate(()=>document.querySelectorAll('.rkf-lamp').length));
    await p.evaluate(()=>S88RackStudio.stopAll()); await p.waitForFunction(()=>!document.querySelector('.rkf-lamp.is-lit'),null,{timeout:12000}).catch(()=>assert.fail(id+' stays lit')); 
  }
  assert.deepEqual(wrong,[],'each has its lamps, clear of everything');
  if(!some) {
  // ---- how bright: the mixer's channel follows its slider, and the slider at nought puts it out
  if(measured) {
    await p.enter('rack:eurorack'); await ready(); await p.evaluate(press); await p.waitForTimeout(700);
    const level=()=>p.evaluate(async()=>{ let top=0; for(let i=0;i<12;++i) { await new Promise(ok=>setTimeout(ok,40)); top=Math.max(top,+document.querySelector('[data-rkf="MIXER|IN 1"]').style.getPropertyValue('--v')); } return top; });
    const turn=v=>p.evaluate(v=>{ const s=S88RackStudio.state, k=s.rack3.modules.find(m=>m.name==='MIXER').knobs.find(k=>k.name==='LEVEL 1'), at=S88Racks.rackAt(S88.song,s.track).design, e=JSON.parse(JSON.stringify(S88.song.micro[at])); const n=e.graph.nodes.find(n=>n.id===k.node); n.p={...n.p,[k.param]:v}; const c=S88Micro.compile(e.graph,e.name,false,true); e.wave={...e.wave,...c.prog}; S88Doc.dispatch([S88Ops.set(['micro',at],e)],{label:'LEVEL'}); },v);
    const was=await level(); await turn(0.1); await p.waitForTimeout(700); const low=await level(); await turn(0); await p.waitForTimeout(700); const none=await level();
    assert(was>low+0.2&&low>0.1&&none===0,'brightness follows the level: '+[was,low,none]); await p.evaluate(()=>S88RackStudio.stopAll());
  } else console.log('  (this engine does not measure a rack: S88_ENGINE_DIR=build)');
  // ---- a sequencer's, each frame of two seconds, a key held down
  await p.enter('rack:west-suitcase'); await ready();
  const watch=()=>p.evaluate(()=>new Promise(done=>{ const seen=[], t0=performance.now(); S88RackStudio.state.hold=true; document.querySelectorAll('[data-rk-key]')[5].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}));
    const go=()=>{ const lit=[...document.querySelectorAll('[data-rkf^="208 SEQUENCER|STAGE"].is-lit')].map(e=>Number(/\d+$/.exec(e.dataset.rkf)[0])), col=[...document.querySelectorAll('.rkf-col.is-now u')].map(e=>Number(e.textContent)); if(JSON.stringify(seen.at(-1))!==JSON.stringify([lit,col])) seen.push([lit,col]); performance.now()-t0<2000?requestAnimationFrame(go):done(seen); }; requestAnimationFrame(go); }));
  const moving=(await watch()).filter(x=>x[0].length), order=moving.map(x=>x[0][0]);
  assert(moving.length>=5&&moving.every(([on,col])=>on.length===1&&col.length===1&&col[0]===on[0]),'one stage at a time, its number marked too: '+JSON.stringify(moving));
  // (a 208 counts with an oscillator that starts anywhere in its turn, so some notes stay two steps on 5 and never reach 1:
  // the lamps show what is played)
  assert(order.slice(1,5).every((s,i)=>s===order[i]%5+1||order[i]===5&&s===2),'in order: '+order);
  assert(await p.evaluate(()=>[...document.querySelectorAll('.rkf-lamp.is-lit')].some(e=>/^Stage \d lamp, lit$/.test(e.getAttribute('aria-label')))),'said in its name');
  assert.equal(await p.locator('[aria-live] .rkf-lamp').count(),0,'and never announced');
  if(measured) assert.equal(await p.locator('.rkf-lamp.is-blind').count(),0,'nothing is left unmeasured');
  await p.evaluate(()=>S88RackStudio.stopAll()); await p.waitForFunction(()=>!document.querySelector('.rkf-lamp.is-lit'),null,{timeout:12000});
  // ---- reduced motion: a lamp comes on and stays
  await p.emulateMedia({reducedMotion:'reduce'}); const still=(await watch()).map(x=>x[0].length); assert(still.every((n,i)=>!i||n>=still[i-1]),'steady: '+still); await p.evaluate(()=>S88RackStudio.stopAll());
  // ---- a look that was chosen wins over the metal's own colours; the lamps stay
  const plate=()=>p.evaluate(()=>getComputedStyle(document.querySelector('[data-rk-module^="208 SEQ"]')).backgroundColor), metal=await plate();
  await p.evaluate(()=>{ const s=S88RackStudio.state, at=S88Racks.rackAt(S88.song,s.track).design, e=JSON.parse(JSON.stringify(S88.song.micro[at])); e.graph.look='RED'; S88Doc.dispatch([S88Ops.set(['micro',at],e)],{label:'LOOK'}); }); await p.waitForTimeout(300);
  assert.notEqual(await plate(),metal); assert.equal(await plate(),'rgb(168, 38, 31)','the chosen look'); assert(await p.locator('.rkf-lamp').count());
  // ---- in a narrow box, on a wide page (a window over the song)
  await p.evaluate(()=>{ document.querySelector('.rk-page').parentElement.style.width='420px'; }); await p.waitForTimeout(200);
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('[data-rk-key]')].filter(e=>e.offsetParent).length),13,'one octave in a narrow window'); assert(await p.evaluate(()=>{ const e=document.querySelector('.rk-page'); return e.scrollWidth<=e.clientWidth+1; }));
  }
  assert.deepEqual(errors,[]); console.log('the lamps of a rack: OK'+(measured?', measured':''));
} finally { await browser.close(); }
