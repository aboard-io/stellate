// The drum machines of docs/CLONES.md on their panels (ui/kit/drum-bench.js): a hand in each one's picture turns what it says it turns, and
// one press is one Undo; the five things a press does to a step; the book of beats; the step that plays; and all of it again on a phone.
// ONLY=glass takes one; PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const pics=process.env.PICTURES, IDS=['mayfly','sideboard','jacquard','glass','cascade','crate'].filter(x=>!process.env.ONLY||x===process.env.ONLY), browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const pat=()=>(t=>t.patterns[t.cur||0])(S88.song.tracks[S88RackStudio.state.track]);
async function one(id) {
  let phone = false;
  const card=id==='jacquard', on=(s,k)=>`[data-cl-step="${s}"]`+(card && phone?`[data-cl-pad="${k}"]`:''), errors=[], p=await room(browser,'rack:'+id,{errors,viewport:{width:1440,height:900}}); p.setDefaultTimeout(15000); await p.waitForSelector('[data-cl-map]'); await p.waitForTimeout(900);
  const shot=async n=>{ if (pics) await p.screenshot({path:join(pics,id+'-'+n+'.png')}); }, depth=()=>p.evaluate(()=>S88Doc.history.length), undo=()=>p.evaluate(()=>S88Doc.undo()), notes=()=>p.evaluate(`(${pat})().notes`), whole=()=>p.evaluate(`(()=>{const t=S88.song.tracks[S88RackStudio.state.track]; return JSON.stringify([t.kit,(${pat})().notes,(${pat})().lanes]);})()`);
  const knobs=()=>p.evaluate(()=>Object.fromEntries(S88DrumMachines.params(S88.song.tracks[S88RackStudio.state.track]).map(x=>[x.key,x.value]))), box=()=>p.locator('.db-pic canvas').boundingBox();
  const drag=async(x0,y0,x1,y1)=>{ const b=await box(); await p.mouse.move(b.x+b.width*x0,b.y+b.height*y0); await p.mouse.down(); await p.mouse.move(b.x+b.width*x1,b.y+b.height*y1,{steps:6}); await p.mouse.up(); await p.waitForTimeout(120); };
  // the beats: the next, one from the book, and each one step back
  const none=await whole(), d0=await depth(); await p.click('[data-db="next"]'); assert((await notes()).length>4,id+' a beat'); assert.equal(await depth(),d0+1); await p.click('[data-db="book"]'); await p.waitForSelector('.db-page.is-on'); await shot('book'); await p.click('[data-db-beat="6"]'); assert(await p.locator('[data-db-book]').isHidden()); assert.equal(await depth(),d0+2); await undo(); await undo(); assert.equal(await whole(),none,id+' and back');
  await p.click('[data-db="next"]'); await p.waitForTimeout(200); await shot('desk');
  // its picture (JACQUARD has none: its card is the pattern)
  const was=await knobs(), before=await whole(), d1=await depth(), moved=async()=>{ const now=await knobs(); return Object.keys(now).filter(k=>Math.abs(now[k]-was[k])>.05).sort().join(' '); };
  // every hand in it goes where the finger goes, and is one step back; a press beside them all changes no knob
  const hands=()=>p.evaluate(()=>{const c=document.querySelector('.db-pic canvas'), r=c.getBoundingClientRect(), w=c.parentNode.clientWidth, h=c.parentNode.clientHeight; return c.hands().map(q=>({...q,fx:q.x/w,fy:q.y/h,w,h}));}), pull=async(i,dx,dy)=>{ const q=(await hands())[i]; await drag(q.fx,q.fy,q.fx+dx/q.w,q.fy+dy/q.h); return q; };
  const follows=async()=>{ for (let i=0,n=card?0:(await hands()).length;i<n;++i) for (const [sx,dy] of [[id==='sideboard'?60:9,-8],[6,10]]) { const a=(await hands())[i], dx=a.fx<.5?sx:id==='sideboard'?-sx:sx, d=await depth(); await pull(i,dx,dy); const b=(await hands())[i], x=a.way==='up'?0:dx, y=a.way==='across'?0:dy; assert(Math.hypot(b.x-a.x-x,b.y-a.y-y)<1.6,`${id} ${a.id} goes with the finger: ${(b.x-a.x).toFixed(1)}, ${(b.y-a.y).toFixed(1)} for ${x}, ${y}`); assert(b.x>8&&b.y>8&&b.x<b.w-8&&b.y<b.h-8,`${id} ${a.id} in the picture`); assert.equal(await depth(),d+1,id+' '+a.id+' one step'); await undo(); await p.waitForTimeout(80); } }; await follows(); assert.equal(await whole(),before,id+' as it was');
  if (id==='mayfly') { await pull(0,20,-30); assert.equal(await moved(),'KICK.DECAY KICK.TUNE'); await undo(); await pull(5,20,-14); assert.equal(await moved(),'CLOSED HAT.APART CLOSED HAT.TUNE CYMBAL.APART CYMBAL.TUNE OPEN HAT.APART OPEN HAT.TUNE'); }
  if (id==='sideboard') { { const q=(await hands())[0]; await drag(q.fx,q.fy,.4,.42); } const l=await notes(); assert(l.some(n=>n.p<100),'between two it is not certain'); assert.equal((await moved()).replace('TIME.SHUFFLE',''),''); }
  if (card) {
    const n = (await notes()).length, map = await p.locator('[data-cl-map]').boundingBox();
    const [start, end, row] = await p.evaluate(() => {
      const b = S88ClassicDrums.mapBox, rows = S88Classics.defs.jacquard.drums.order;
      const y = b.top + (rows.indexOf(4)+.5)*(b.h-b.top-2)/rows.length;
      return [(b.left+1.5*b.col)/b.w, (b.left+6.5*b.col)/b.w, y/b.h];
    });
    await p.mouse.move(map.x+map.width*start, map.y+map.height*row);
    await p.mouse.down();
    await p.mouse.move(map.x+map.width*end, map.y+map.height*row, { steps: 12 });
    await p.mouse.up();
    await p.waitForTimeout(120);
    assert((await notes()).length>n+3,'a row punched');
    assert.equal(await p.locator('[data-cl-map]').count(),1);
  }
  if (id==='glass') { await drag(.5,.8,.3,.8); assert.equal(await moved(),'KICK.TUNE'); assert((await knobs())['KICK.TUNE']<3); }
  if (id==='crate') {
    await p.click('[data-cl-voice="0"]'); await pull(0,80,0); assert.equal(await moved(),'A1.START'); await undo(); await pull(3,0,30); assert.equal(await moved(),'A3.LEVEL'); await undo();
    await p.click('[data-db-hold="TUNE"]'); await pull(2,0,-20); assert.equal(await moved(),'A2.TUNE'); await undo(); await p.click('[data-db-hold="LEVEL"]');
    // (a crate opened, and a recording taken from it onto the pad in hand; spread; and taken off)
    const d=await depth(), pad=()=>p.evaluate(()=>S88.song.tracks[S88RackStudio.state.track].kit.map(q=>q.name)); await p.click('[data-cl-voice="8"]'); await p.click('[data-db-act="take"]'); await shot('crates'); await p.click('.db-page:has-text("YARD")'); await shot('take'); await p.click('.db-page:has-text("ANVIL")'); await p.waitForTimeout(300); assert.equal((await pad())[8],'ANVIL');
    assert.match(await p.locator('[data-cl-voice="8"]').getAttribute('aria-label'),/ANVIL/); await p.click('[data-db-act="spread"]'); await p.waitForTimeout(200); assert.equal((await pad())[2],'ANVIL 3'); await p.click('[data-db-act="empty"]'); await p.waitForTimeout(200); assert(await p.locator('[data-db-act="spread"]').isDisabled()); assert.equal(await depth(),d+3); for (let i=0;i<3;++i) await undo();
    await p.click('[data-cl-voice="0"]'); await pull(1,0,30); assert.equal(await moved(),'A1.LEVEL'); }
  if (id==='cascade') { await pull(0,0,-30); assert.equal(await moved(),'KICK.BEND'); await undo(); await pull(1,12,-30); assert.equal(await moved(),'KICK.DECAY KICK.TUNE'); }
  assert.equal(await depth(),d1+1,id+' one step back'); await undo(); assert.equal(await whole(),before,id+' undone');
  if (id==='jacquard') for (const k of ['over','round','along','lay']) { const x=await whole(); await p.click(`[data-db-do="${k}"]`); assert.notEqual(await whole(),x,k); await undo(); assert.equal(await whole(),x,k+' undone'); }
  // (Escape, with it in hand: as if it had never been) 
  if (!card) { const [q]=await hands(), b=await box(), d=await depth(); await p.mouse.move(b.x+b.width*q.fx,b.y+b.height*q.fy); await p.mouse.down(); await p.mouse.move(b.x+b.width*q.fx-40,b.y+b.height*q.fy-10,{steps:4}); await p.keyboard.press('Escape'); await p.mouse.up(); assert.equal(await whole(),before,id+' Escape'); assert.equal(await depth(),d); }
  { const l=await p.evaluate(`S88DrumMachines.defs['${id}'].voices.map((_,n)=>[n,[...Array(8).keys()].filter(s=>!(${pat})().notes.some(q=>q.n===n&&q.s===s))])`), [k]=l.find(q=>q[1].length===8), d=await depth(), was=await whole(); await p.click(`[data-cl-voice="${k}"]`); const a=await p.locator(on(1,k)).boundingBox(), z=await p.locator(on(4,k)).boundingBox(); await p.mouse.move(a.x+9,a.y+a.height/2); await p.mouse.down(); await p.mouse.move(z.x+20,a.y+a.height/2,{steps:8}); assert.equal(await p.locator('[data-cl-step="3"].is-on').count(),1,id+' seen as it is drawn'); await p.keyboard.press('Escape'); await p.mouse.up(); assert.equal(await whole(),was,id+' steps, Escape'); assert.equal(await depth(),d); }
  // a step: accent, chance, roll and tune, each a press and one step back. On an empty step the hit comes with it
  await p.click('[data-cl-voice="1"]'); const at=async()=>(await notes()).find(n=>n.n===1&&n.s===2), step=p.locator(on(2,1)), had=await at(); if (had) await step.click(); assert(!(await at()));
  for (const [m,ok] of [['accent',n=>n.a],['chance',n=>n.p===75],['roll',n=>n.r===2]]) { const d=await depth(); await p.click(`[data-cl-mode="${m}"]`); await step.click(); const n=await at(); assert(n&&ok(n),id+' '+m); assert.equal(await depth(),d+1,id+' '+m+' one step'); await undo(); }
  await p.click('[data-cl-mode="tune"]'); { const d=await depth(), b=await step.boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2-36*b.height/46,{steps:5}); assert(await p.locator('.cl-said').count()); await p.mouse.up(); assert.equal(await p.evaluate(`S88App.drumSteps.tuneOf((${pat})(),1,2)`),5,id+' five up'); assert.equal(await depth(),d+1); await step.focus(); await p.keyboard.press('ArrowDown'); assert.equal(await p.evaluate(`S88App.drumSteps.tuneOf((${pat})(),1,2)`),4); assert.match(await step.getAttribute('aria-label'),/\+4/); await undo(); await undo(); }
  await p.click('[data-cl-mode="hit"]');
  const play = () => p.evaluate(()=>S88SplHome.act({do:'toggle_play'}));
  assert.equal(await p.locator('[data-cl-run]').count(),2);
  await p.click('[data-cl-run="start"]');
  await p.waitForSelector('[data-cl-step].is-playing');
  const stepAt = await p.locator('[data-cl-step].is-playing').getAttribute('data-cl-step');
  const frames = await p.locator('[data-cl-map]').getAttribute('data-dp-frames');
  await p.waitForFunction(l => {
    const e = document.querySelector('[data-cl-step].is-playing');
    return e && e.dataset.clStep !== l;
  },stepAt);
  assert.notEqual(await p.locator('[data-cl-map]').getAttribute('data-dp-frames'),frames);
  await shot('plays');
  await p.click('[data-cl-run="stop"]');
  await p.waitForFunction(()=>!S88.status.transport.playing);
  for (const k of ['len','clear']) {
    const d=await depth();
    await p.click(`[data-cl-do="${k}"]`,{timeout:3000});
    assert(await depth()>d,id+' '+k+' pressed');
    await undo();
  }
  const count = () => p.evaluate(() => {
    const t = S88.song.tracks[S88RackStudio.state.track];
    return [t.patterns.length, t.cur||0];
  });
  const [empty, old] = await count();
  await p.click(`[data-cl-pattern="${empty}"]`);
  await p.waitForTimeout(250);
  assert.deepEqual(await count(),[empty+1,empty],id+' the new pattern');
  await p.click(`[data-cl-pattern="${old}"]`);
  await p.waitForTimeout(250);
  assert.deepEqual(await count(),[empty+1,old]);
  const unnamed=()=>p.evaluate(()=>[...document.querySelectorAll('.cl-face button, .cl-face [role=slider]')].filter(e=>!(e.getAttribute('aria-label')||e.textContent||'').trim()).length); assert.equal(await unnamed(),0);
  // on a phone: its own form, no wider than the page, and what is pressed is as large as a finger
  phone = true;
  await p.setViewportSize({width:390,height:844}); await p.waitForSelector('.cl-face.is-phone'); await p.waitForTimeout(700); await shot('phone');
  const fit=await p.evaluate(()=>{ const v=document.querySelector('.rk-view'), z=S88RackStudio.state.scale, small=[]; for (const e of document.querySelectorAll('.cl-face button')) { if (!e.offsetWidth) continue; const w=e.offsetWidth*z, h=e.offsetHeight*z; if (w<43.5||h<43.5) small.push(e.getAttribute('aria-label')+' '+w.toFixed(0)+'x'+h.toFixed(0)); } return {page:document.documentElement.scrollWidth-innerWidth,view:v.scrollWidth-v.clientWidth,down:v.scrollHeight-v.clientHeight,small}; });
  assert(fit.page<=1&&fit.view<=1,id+' not sideways '+JSON.stringify(fit)); assert(fit.down<=1,id+' one scroll, not two '+fit.down); assert.deepEqual(fit.small,[],id+' under a finger'); assert.equal(await unnamed(),0);
  if (!card) { await p.waitForTimeout(400); await follows(); }
  if (card) { // (its eight steps go with the ones that play, and never past the end; an accent that waits for a hit waits in its own pattern)
    const tab=()=>p.evaluate(()=>[...document.querySelectorAll('[data-db-half]')].findIndex(e=>e.getAttribute('aria-pressed')==='true')); await play(); await p.waitForFunction(()=>document.querySelector('[data-db-half="1"]').getAttribute('aria-pressed')==='true',null,{timeout:8000}); await play(); await p.waitForFunction(()=>!S88.status.transport.playing); await p.click('[data-db-half="1"]'); assert.equal(await tab(),1);
    const len=()=>p.evaluate(`(${pat})().len`); for (let i=0;i<8&&await len()!==8;++i) await p.click('[data-cl-do="len"]'); assert.equal(await len(),8); assert.equal(await p.locator('.db-hole:disabled').count(),0,'eight steps, and all of them there');
    await p.click('[data-cl-do="len"]'); await p.click('[data-cl-do="len"]'); await p.evaluate(()=>S88Doc.undo()); await p.waitForTimeout(150); const free=await p.evaluate(`[...Array(8).keys()].find(s=>!(${pat})().notes.some(q=>q.s===s))`); await p.locator(on(free,-1)).click(); assert.equal(await p.locator('.db-hole.is-on[data-cl-pad="-1"]'+`[data-cl-step="${free}"]`).count(),1,'an accent that waits'); await p.click('[data-cl-pattern="1"]'); await p.waitForTimeout(300); assert.equal(await p.locator('.db-hole.is-on[data-cl-pad="-1"]').count(),0,'and not in another pattern'); await undo(); await p.waitForTimeout(300);
  }
  const L=id==='sideboard'?11:15; await p.locator('[data-cl-voice="0"]').click(); if (card) { for (let i=0;i<8&&await p.evaluate(`(${pat})().len`)!==16;++i) await p.click('[data-cl-do="len"]'); await p.click('[data-db-half="1"]'); } const n=(await notes()).length; await p.locator(on(L,0)).click(); assert.notEqual((await notes()).length,n,id+' a step on a phone'); await p.waitForTimeout(200); await shot('phone-foot');
  assert.deepEqual(errors,[]); await p.close?.();
  // with a real finger: a tap is a step, across draws, down scrolls the page and changes nothing, and a hand in the picture is pulled
  if (id==='jacquard'||id==='cascade') {
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), q=await room(ctx,'rack:'+id,{errors}); await q.waitForSelector('.cl-face.is-phone, .db-lane'); await q.waitForTimeout(1200); const cdp=await ctx.newCDPSession(q.page), F=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:1}]}), swipe=async(x,y,u,v)=>{ await F('touchStart',x,y); for (let i=1;i<=8;++i) { await F('touchMove',x+(u-x)*i/8,y+(v-y)*i/8); await q.waitForTimeout(16); } await F('touchEnd'); await q.waitForTimeout(350); };
    const row=()=>q.evaluate(`(${pat})().notes.filter(n=>n.n===0).map(n=>n.s).sort((a,b)=>a-b).join(' ')`), at=async(s,k)=>{ const e=q.locator(on(s,k)); await e.scrollIntoViewIfNeeded(); const b=await e.boundingBox(); return [b.x+b.width/2,b.y+b.height/2]; }, scroll=()=>q.evaluate(()=>[document.scrollingElement,...document.querySelectorAll('*')].reduce((a,e)=>a+e.scrollTop,0));
    await at(1,0); await q.evaluate(()=>{ for (const e of [document.scrollingElement,...document.querySelectorAll('*')]) if (e.scrollHeight>e.clientHeight+40&&/auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollBy(0,120); }); await q.waitForTimeout(200);
    let b=await q.locator(on(1,0)).boundingBox(); await F('touchStart',b.x+20,b.y+20); await F('touchEnd'); await q.waitForTimeout(350); assert.equal(await row(),'1',id+' a tap'); b=await q.locator(on(3,0)).boundingBox(); const e=await q.locator(on(6,0)).boundingBox(); await swipe(b.x+20,b.y+30,e.x+20,b.y+30); assert.equal(await row(),'1 3 4 5 6',id+' drawn across');
    const s0=await scroll(); b=await q.locator(on(2,0)).boundingBox(); await swipe(b.x+20,b.y+20,b.x+22,b.y+180); assert.equal(await row(),'1 3 4 5 6',id+' scrolled past'); assert(Math.abs(await scroll()-s0)>40,id+' scrolls');
    if (id==='cascade') { await q.locator('.db-pic').scrollIntoViewIfNeeded(); await q.waitForTimeout(300); const c=await q.locator('.db-pic canvas').boundingBox(), hands=()=>q.evaluate(()=>document.querySelector('.db-pic canvas').hands().map(h=>[h.x,h.y])), [h]=await hands(), z=c.width/360; await swipe(c.x+h[0]*z,c.y+h[1]*z,c.x+h[0]*z,c.y+(h[1]-20)*z); assert(Math.abs((await hands())[0][1]-h[1]+20)<2,'a finger pulls the lip'); }
    assert.deepEqual(errors,[]); await ctx.close();
  }
  console.log(id+': OK');
}
try { for (const id of IDS) await one(id); } finally { await browser.close(); }
