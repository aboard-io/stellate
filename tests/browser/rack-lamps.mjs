// A rack's lamps follow the patch in the note that sounds: a sequencer's stage lamps one after another, dark again when
// the note ends, still under reduced motion, never lit for what cannot be known; and a look somebody chose keeps its colours.
import assert from 'node:assert/strict';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const p=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
  p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000);
  await p.goto(studio('index.html')+'#/open/room/west-suitcase'); await p.waitForFunction(()=>window.S88SplHome?.ui.ready&&document.querySelector('.rk-mod')&&!S88RackStudio.state.busy);
  const names=()=>p.evaluate(()=>[...document.querySelectorAll('.rkf-lamp.is-lit')].map(e=>e.getAttribute('aria-label')));
  assert.equal((await names()).length,0,'dark at rest');
  assert(await p.locator('.rkf-lamp.is-blind[aria-label="RANDOM lamp, not known here"]').count(),'a random voltage is not guessed at');
  // what each frame of two seconds shows, a key held down
  const watch=()=>p.evaluate(()=>new Promise(done=>{ const seen=[], t0=performance.now(); S88RackStudio.state.hold=true; document.querySelectorAll('[data-rk-key]')[5].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}));
    const go=()=>{ const lit=[...document.querySelectorAll('[data-rkf^="208 SEQUENCER|STAGE"].is-lit')].map(e=>Number(/\d+$/.exec(e.dataset.rkf)[0])), col=[...document.querySelectorAll('.rkf-col.is-now u')].map(e=>Number(e.textContent)); if(JSON.stringify(seen.at(-1))!==JSON.stringify([lit,col])) seen.push([lit,col]); performance.now()-t0<2000?requestAnimationFrame(go):done(seen); }; requestAnimationFrame(go); }));
  const moving=(await watch()).filter(x=>x[0].length), order=moving.map(x=>x[0][0]);
  assert(moving.length>=5&&moving.every(([lit,col])=>lit.length===1&&col.length===1&&col[0]===lit[0]),'one stage at a time, its number marked too: '+JSON.stringify(moving));
  assert(order.slice(0,5).every((s,i)=>s===i+1),'in order: '+order); 
  assert((await names()).some(n=>/^Stage \d lamp, lit$/.test(n)),'said in its name');
  await p.evaluate(()=>S88RackStudio.stopAll()); assert.equal((await names()).length,0,'dark when it is over');
  // reduced motion: a lamp comes on and stays
  await p.emulateMedia({reducedMotion:'reduce'}); const still=(await watch()).map(x=>x[0].length); assert(still.every((n,i)=>!i||n>=still[i-1]),'steady: '+still); await p.evaluate(()=>S88RackStudio.stopAll());
  // a look that was chosen wins over the metal's own colours; the scales and lamps stay
  const plate=()=>p.evaluate(()=>getComputedStyle(document.querySelector('[data-rk-module^="208 SEQ"]')).backgroundColor), metal=await plate();
  await p.evaluate(()=>{ const s=S88RackStudio.state, at=S88Racks.rackAt(S88.song,s.track).design, e=JSON.parse(JSON.stringify(S88.song.micro[at])); e.graph.look='RED'; S88Doc.dispatch([S88Ops.set(['micro',at],e)],{label:'LOOK'}); }); await p.waitForTimeout(300);
  assert.notEqual(await plate(),metal); assert.equal(await plate(),'rgb(168, 38, 31)','the chosen look'); assert(await p.locator('.rkf-lamp').count());
  // in a narrow box, on a wide page (a window over the song)
  await p.evaluate(()=>{ document.querySelector('.rk-page').parentElement.style.width='420px'; }); await p.waitForTimeout(200);
  assert.equal(await p.evaluate(()=>[...document.querySelectorAll('[data-rk-key]')].filter(e=>e.offsetParent).length),13,'one octave in a narrow window'); assert(await p.evaluate(()=>{ const e=document.querySelector('.rk-page'); return e.scrollWidth<=e.clientWidth+1; }));
  assert.deepEqual(errors,[]); console.log('the lamps of a rack: OK');
} finally { await browser.close(); }
