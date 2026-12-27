// The drum machines of docs/CLONES.md on their panels (ui/kit/drum-bench.js): a hand in each one's picture turns what it says it turns, and
// one press is one Undo; the five things a press does to a step; the book of beats; lamps that run; and all of it again on a phone.
// ONLY=glass takes one; PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const pics=process.env.PICTURES, IDS=['mayfly','sideboard','jacquard','glass','cascade'].filter(x=>!process.env.ONLY||x===process.env.ONLY), browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const pat=()=>(t=>t.patterns[t.cur||0])(S88.song.tracks[S88RackStudio.state.track]);
async function one(id) {
  const errors=[], p=await room(browser,'rack:'+id,{errors,viewport:{width:1440,height:900}}); p.setDefaultTimeout(15000); await p.waitForSelector('.db-pic'); await p.waitForTimeout(900);
  const shot=async n=>{ if (pics) await p.screenshot({path:join(pics,id+'-'+n+'.png')}); }, depth=()=>p.evaluate(()=>S88Doc.history.length), undo=()=>p.evaluate(()=>S88Doc.undo()), notes=()=>p.evaluate(`(${pat})().notes`), whole=()=>p.evaluate(`(()=>{const t=S88.song.tracks[S88RackStudio.state.track]; return JSON.stringify([t.kit,(${pat})().notes,(${pat})().lanes]);})()`);
  const knobs=()=>p.evaluate(()=>Object.fromEntries(S88DrumMachines.params(S88.song.tracks[S88RackStudio.state.track]).map(x=>[x.key,x.value]))), box=()=>p.locator('.db-pic canvas').boundingBox();
  const drag=async(x0,y0,x1,y1)=>{ const b=await box(); await p.mouse.move(b.x+b.width*x0,b.y+b.height*y0); await p.mouse.down(); await p.mouse.move(b.x+b.width*x1,b.y+b.height*y1,{steps:6}); await p.mouse.up(); await p.waitForTimeout(120); };
  // the beats: the next, one from the book, and each one step back
  const none=await whole(), d0=await depth(); await p.click('[data-db="next"]'); assert((await notes()).length>4,id+' a beat'); assert.equal(await depth(),d0+1); await p.click('[data-db="book"]'); await p.waitForSelector('.db-page.is-on'); await shot('book'); await p.click('[data-db-beat="6"]'); assert(await p.locator('[data-db-book]').isHidden()); assert.equal(await depth(),d0+2); await undo(); await undo(); assert.equal(await whole(),none,id+' and back');
  await p.click('[data-db="next"]'); await p.waitForTimeout(200); await shot('desk');
  // its picture
  const was=await knobs(), before=await whole(), d1=await depth(), moved=async()=>{ const now=await knobs(); return Object.keys(now).filter(k=>Math.abs(now[k]-was[k])>.05).sort().join(' '); };
  if (id==='mayfly') { await drag(.17,.66,.26,.5); assert.equal(await moved(),'KICK.DECAY KICK.TUNE'); await undo(); await drag(.62,.2,.72,.1); assert.equal(await moved(),'CLOSED HAT.APART CLOSED HAT.TUNE CYMBAL.APART CYMBAL.TUNE OPEN HAT.APART OPEN HAT.TUNE'); }
  if (id==='sideboard') { await drag(.17,.75,.4,.42); const l=await notes(); assert(l.some(n=>n.p<100),'between two it is not certain'); assert.equal((await moved()).replace('TIME.SHUFFLE',''),''); }
  if (id==='jacquard') { const n=(await notes()).length; await drag(.1,.07,.4,.07); assert((await notes()).length>n+3,'a row punched'); }
  if (id==='glass') { await drag(.5,.5,.3,.5); assert.equal(await moved(),'KICK.TUNE'); assert((await knobs())['KICK.TUNE']<3); }
  if (id==='cascade') { await drag(.0625,.45,.0625,.2); assert.equal(await moved(),'KICK.BEND'); await undo(); await drag(.0625,.75,.09,.6); assert.equal(await moved(),'KICK.DECAY KICK.TUNE'); }
  assert.equal(await depth(),d1+1,id+' one step back'); await undo(); assert.equal(await whole(),before,id+' undone');
  if (id==='jacquard') for (const k of ['over','round','along','lay']) { const x=await whole(); await p.click(`[data-db-do="${k}"]`); assert.notEqual(await whole(),x,k); await undo(); assert.equal(await whole(),x,k+' undone'); }
  // a step: accent, chance, roll and tune, each a press and one step back. On an empty step the hit comes with it
  await p.click('[data-cl-voice="1"]'); const at=async()=>(await notes()).find(n=>n.n===1&&n.s===2), step=p.locator('[data-cl-step="2"]'), had=await at(); if (had) await step.click(); assert(!(await at()));
  for (const [m,ok] of [['accent',n=>n.a],['chance',n=>n.p===75],['roll',n=>n.r===2]]) { const d=await depth(); await p.click(`[data-cl-mode="${m}"]`); await step.click(); const n=await at(); assert(n&&ok(n),id+' '+m); assert.equal(await depth(),d+1,id+' '+m+' one step'); await undo(); }
  await p.click('[data-cl-mode="tune"]'); { const d=await depth(), b=await step.boundingBox(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2); await p.mouse.down(); await p.mouse.move(b.x+b.width/2,b.y+b.height/2-37,{steps:5}); assert(await p.locator('.cl-said').count()); await p.mouse.up(); assert.equal(await p.evaluate(`S88App.drumSteps.tuneOf((${pat})(),1,2)`),5,id+' five up'); assert.equal(await depth(),d+1); await step.focus(); await p.keyboard.press('ArrowDown'); assert.equal(await p.evaluate(`S88App.drumSteps.tuneOf((${pat})(),1,2)`),4); assert.match(await step.getAttribute('aria-label'),/\+4/); await undo(); await undo(); }
  await p.click('[data-cl-mode="hit"]');
  // it plays: the lamps go round and the picture with them
  await p.click('[data-cl-run="start"]'); await p.waitForFunction(()=>document.querySelector('[data-cl-head]').getAttribute('visibility')==='visible'); const c0=await p.evaluate(()=>document.querySelector('.db-pic canvas').toDataURL().length); await p.waitForFunction(c=>document.querySelector('.db-pic canvas').toDataURL().length!==c,c0); await p.waitForTimeout(500); await shot('plays'); await p.click('[data-cl-run="stop"]');
  for (const k of ['len','clear']) { const d=await depth(); await p.click(`[data-cl-do="${k}"]`,{timeout:3000}); assert(await depth()>d,id+' '+k+' pressed'); await undo(); }
  { const n=await p.evaluate(()=>S88.song.tracks[S88RackStudio.state.track].patterns.length); await p.click('[data-cl-do="new"]',{timeout:3000}); assert.equal(await p.evaluate(()=>S88.song.tracks[S88RackStudio.state.track].patterns.length),n+1); await p.waitForTimeout(150); await p.click('[data-cl-do="pat-"]'); await p.waitForTimeout(150); }
  const unnamed=()=>p.evaluate(()=>[...document.querySelectorAll('.cl-face button, .cl-face [role=slider]')].filter(e=>!(e.getAttribute('aria-label')||e.textContent||'').trim()).length); assert.equal(await unnamed(),0);
  // on a phone: its own form, no wider than the page, and what is pressed is as large as a finger
  await p.setViewportSize({width:390,height:844}); await p.waitForSelector('.cl-face.is-phone'); await p.waitForTimeout(700); await shot('phone');
  const fit=await p.evaluate(()=>{ const v=document.querySelector('.rk-view'), z=S88RackStudio.state.scale, small=[]; for (const e of document.querySelectorAll('.cl-face [data-cl-step], .cl-face [data-cl-mode], .cl-face [data-cl-do], .cl-face .db-key, .cl-face [data-cl-voice]')) { const q=getComputedStyle(e,'::before'), grow=q.content!=='none'&&q.position==='absolute'?-parseFloat(q.top)*2||0:0, w=(e.offsetWidth+grow)*z, h=(e.offsetHeight+grow)*z; if (w<43.5||h<43.5) small.push(e.getAttribute('aria-label')+' '+w.toFixed(0)+'x'+h.toFixed(0)); } return {page:document.documentElement.scrollWidth-innerWidth,view:v.scrollWidth-v.clientWidth,down:v.scrollHeight-v.clientHeight,small}; });
  assert(fit.page<=1&&fit.view<=1,id+' not sideways '+JSON.stringify(fit)); assert(fit.down<=1,id+' one scroll, not two '+fit.down); assert.deepEqual(fit.small,[],id+' under a finger'); assert.equal(await unnamed(),0);
  const L=id==='sideboard'?11:15; await p.locator('[data-cl-step="15"]').scrollIntoViewIfNeeded(); await p.locator('[data-cl-voice="0"]').click(); const n=(await notes()).length; await p.locator(`[data-cl-step="${L}"]`).click(); assert.notEqual((await notes()).length,n,id+' a step on a phone'); await p.waitForTimeout(200); await shot('phone-foot');
  assert.deepEqual(errors,[]); await p.close?.(); console.log(id+': OK');
}
try { for (const id of IDS) await one(id); } finally { await browser.close(); }
