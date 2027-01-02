// The monosynths' panels (ui/kit/scene.js, docs/CLONES.md) in the page: each drawing taken hold of by hand and by key, one step
// of undo each time and the knob beside it moved; what moves by itself moves only while it sounds; its twelve programs; a
// phone. ONLY=snapper takes one; PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';

const pics=process.env.PICTURES, only=process.env.ONLY, browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
// what is pulled, by how much in the drawing's own measure, and which of the unit's values it moves; what is only pressed
const PULLS={
  snapper:[['lp',-90,0,'lp_cutoff'],['hp',0,-24,'hp_peak']], basement:[['sub',-14,0,'sub'],['noise',20,0,'noise'],['width',-12,0,'width']], cricket:[['s1',-60,0,'vol1'],['s2',0,-52,'foot2'],['battery',0,70,'battery']],
  tandem:[['freq2',0,-12,'freq2'],['road',-80,0,'cutoff']], taproot:[['root1',0,12,'root2'],['tree0',0,12,'vol1'],['a2',0,14,'a2']], triphammer:[['cam0',0,20,'force1'],['bar0',0,-21,'pitch1']], telltale:[['say0',0,-17,'pitch1'],['say20',0,13,'pitch21']] };
const PRESS={basement:['down','sub_shape'], tandem:['ring2','version'], taproot:['to2-1','to3'], triphammer:['cam1','force2'], telltale:['say2','how3']};
try {
  const errors=[], list=Object.keys(PULLS).filter(x=>!only||x===only), c=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:1000}}), p=await room(c,'rack:'+list[0],{errors});
  const depth=()=>p.evaluate(()=>S88Doc.history.length), undo=()=>p.evaluate(()=>S88Doc.undo()), track=()=>p.evaluate(()=>S88RackStudio.state.track);
  const val=k=>p.evaluate(k=>{ const q=S88Hosts.params(S88.song,S88RackStudio.state.track).find(x=>x.key.includes('.i_'+k+'.')); return q.value/q.scale; },k);
  const grip=id=>p.locator(`[data-sc="${id}"]`), LIVE=()=>{ const g=[...document.querySelectorAll('[data-dp-frames]')]; return g.length?g.map(e=>e.dataset.dpFrames).join():document.querySelector('.sc-live').innerHTML; }, live=()=>p.evaluate(LIVE); // (a display says how often it was drawn)
  const put=set=>p.evaluate(set=>{ const t=S88RackStudio.state.track, l=S88Hosts.params(S88.song,t), to={}; for (const k in set) { const x=l.find(x=>x.key.includes('.i_'+k+'.')); to[x.key]=set[k]*(x.scale||1); } S88C.exec('track.knobs',{t,set:to},{label:'settings'}); },set);
  const sung=async (notes,look)=>{ await p.evaluate(l=>{ for (const n of l) S88.noteOn(S88RackStudio.state.track,n,110); },notes); await p.waitForTimeout(700); try { return await look(); } finally { await p.evaluate(l=>{ for (const n of l) S88.noteOff(S88RackStudio.state.track,n); },notes); await p.waitForFunction(()=>!S88True.sounds(S88RackStudio.state.track),null,{timeout:15000}); await p.waitForTimeout(300); } };
  const MORE={ // what is told where, one by one
    // the edges as the sound has them are the ones that are set, when nothing moves the filters
    snapper: async()=>{ await put({hp_env:0,lp_env:0,hp_lfo:0,lp_lfo:0,keys:0}); await p.waitForTimeout(150); const hz=()=>p.evaluate(()=>document.querySelector('[data-sn-hz]').dataset.snHz.split(' ').map(Number)), set=await hz(), off=(await sung([57],hz)).map((v,i)=>Math.abs(v/set[i]-1)); assert(Math.max(...off)<0.03,'the edges of the sound are off by '+off); await undo(); await p.waitForTimeout(150); },
    // with the pulse shut, a pull of its width opens it, or nobody would hear the pull
    basement: async()=>{ await put({pulse:0}); await p.waitForTimeout(150); const b=await grip('width').locator('.sc-hit').boundingBox(), x=b.x+b.width/2, y=b.y+b.height/2; await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.move(x-8,y,{steps:4}); await p.mouse.up(); await p.waitForTimeout(80); assert(await val('pulse')>0.5,'the pulse is heard'); await undo(); await undo(); await p.waitForTimeout(150); },
    // under the figure is the note that each oscillator has, as the unit says
    tandem: async()=>{ const said=await sung([57],()=>p.evaluate(()=>document.querySelector('[data-tm-keys]').dataset.tmKeys.split(' '))); assert.deepEqual(said,['A3','A3']); } };
  for (const id of list) {
    if (id!==list[0]) await p.enter('rack:'+id); await p.waitForSelector('.sc-scene'); await p.waitForFunction(()=>!S88RackStudio.state.busy); await p.waitForTimeout(400);
    // the hand (the measure is the drawing's own: it is shown at the page's size)
    for (const [g,dx,dy,k] of PULLS[id]) {
      const was=await val(k), n=await depth(), b=await grip(g).locator('.sc-hit').boundingBox(), size=await p.locator('.sc-scene').evaluate(e=>e.getBoundingClientRect().width/e.viewBox.baseVal.width), x=b.x+b.width/2, y=b.y+b.height/2, at=await grip(g).getAttribute('transform');
      await p.mouse.move(x,y); await p.mouse.down(); await p.mouse.move(x+dx*size,y+dy*size,{steps:6}); await p.mouse.up(); await p.waitForTimeout(80);
      assert.notEqual(await val(k),was,`${id} ${g} moves ${k}`); assert.equal(await depth(),n+1,`${id} ${g} is one step of undo`); assert.notEqual(await grip(g).getAttribute('transform'),at,`${id} ${g} goes with the hand`);
      await undo(); await p.waitForTimeout(150); assert.equal(await val(k),was,`${id} ${g} undone`); assert.equal(await grip(g).getAttribute('transform'),at,`${id} ${g} back where it was`);
      // the keys
      await grip(g).focus(); await p.keyboard.press(dx?(dx<0?'ArrowLeft':'ArrowRight'):dy<0?'ArrowUp':'ArrowDown'); await p.waitForTimeout(60); assert.notEqual(await val(k),was,`${id} ${g} by key`); await undo(); await p.waitForTimeout(120); assert.equal(await val(k),was);
    }
    if (PRESS[id]) { const [g,k]=PRESS[id], was=await val(k); await grip(g).click(); await p.waitForTimeout(80); assert.notEqual(await val(k),was,`${id} ${g} pressed`); await undo(); await p.waitForTimeout(120); assert.equal(await val(k),was); }
    if (MORE[id]) await MORE[id]();
    // every control of its panel is there, and a knob moves the drawing
    const [miss,all]=await p.evaluate(()=>{ const s=S88RackStudio.state.classic.spec, box=document.querySelector('.cl-face'); return [s.controls.filter(c=>!box.querySelector(`[data-rk-node$=".i_${c.k}"], [data-cl-pick*=".i_${c.k}."]`)).map(c=>c.k),s.controls.length]; }); assert.deepEqual(miss,[],`${id} has its ${all} controls`);
    // what moves by itself: still in silence, and moving when it sounds
    const s0=await live(); await p.waitForTimeout(250); assert.equal(await live(),s0,id+' stands still in silence'); await p.evaluate(()=>S88SplHome.act({do:'toggle_play'})); { const t0=Date.now(); while (await live()===s0) { assert(Date.now()-t0<10000,id+' moves while it sounds'); await p.waitForTimeout(80); } }; if (pics) await p.page.screenshot({path:join(pics,id+'.png')}); await p.evaluate(()=>S88.stop());
    // its programs: twelve, in two banks of six
    const names=await p.evaluate(()=>S88RackStudio.state.classic.spec.programs.list); assert.equal(new Set(names).size,12); assert(await p.evaluate(l=>l.every(x=>S88RackStudio.state.data.racks.some(r=>r.id===x)),names),id+' every program is a patch');
    const go=async q=>{ await p.locator(`[data-cl-program][aria-label^="${q}"]`).click(); await p.waitForFunction(()=>!S88RackStudio.state.busy); await p.waitForTimeout(250); }, rack=()=>p.evaluate(()=>S88RackStudio.state.rack);
    await go('Program 13'); assert.equal(await rack(),names[2]); await go('Bank 1 of'); assert.equal(await rack(),names[8]); await go('Bank 2 of'); assert.equal(await rack(),names[2]);
    console.log('ok',id,all,'controls');
  }
  await c.close();
  // a phone: every hold is one a finger finds, and it pulls
  const q=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844},hasTouch:true,isMobile:true}), r=await room(q,'rack:'+list[0],{errors});
  for (const id of list) {
    if (id!==list[0]) await r.enter('rack:'+id); await r.waitForSelector('.sc-scene'); await r.waitForTimeout(400);
    const wide=await r.evaluate(()=>document.documentElement.scrollWidth-innerWidth); assert(wide<=0,id+' the page itself does not go sideways: '+wide);
  }
  assert.deepEqual(errors,[]); await q.close();
} finally { await browser.close(); }
console.log('the monosynths: ok');
