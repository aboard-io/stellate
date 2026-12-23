// The matrix cabinet in the browser (ui/rack-matrix.js): its sliders by mouse, keyboard and touch, each move one undo step and
// heard; a line lit; cabinets linked; and the same matrix after a reload. PICTURES=folder keeps pictures.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const ctx=await browser.newContext({viewport:{width:1280,height:1000}}), p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000);
  const set=()=>p.evaluate(()=>{ const s=S88.song, at=S88Racks.rackAt(s,S88RackStudio.state.track); return s.micro[at.design].graph.matrix.set; }), steps=()=>p.evaluate(()=>S88Doc.history.length);
  const slot=key=>p.locator(`[data-mx="${key}"]`), saw='a|out|1004osc1.osc|0', cutoff='b|in|1006filtamp.fc1|0', undo=()=>p.click('[data-rk-act="undo"]'), snap=async name=>{ if (process.env.PICTURES) await p.screenshot({path:join(process.env.PICTURES,name+'.png')}); };
  /** a slider's place for LINE on the page: above, line 1 is at the top */
  const at=async(key,line)=>{ const b=await slot(key).boundingBox(), y=await p.evaluate(([side,line])=>S88Parts.lineY(side,line)/S88Parts.STRIP,[key[0],line]); return {x:b.x+b.width/2, y:b.y+b.height*y}; };
  const open=async()=>{ await p.waitForFunction(()=>document.querySelector('.mx-slot')&&!S88RackStudio.state.busy); };
  await p.goto(studio('index.html')+'#/open/room/matrix-cabinet'); await open(); await p.evaluate(()=>{ S88RackStudio.state.status=''; });
  const was=JSON.stringify(await set()); await snap('matrix-1280');

  // the mouse: a drag to a line, a click on another, a click where it stands takes it off; one step each
  let n=await steps(); await slot(saw).scrollIntoViewIfNeeded(); const a=await at(saw,0), b=await at(saw,1);
  await p.mouse.move(a.x,a.y); await p.mouse.down(); await p.mouse.move(b.x,(a.y+b.y)/2,{steps:4}); assert.equal(await p.locator('.mx-tag').count(),1,'it says where it is as it is dragged'); await snap('matrix-drag'); await p.mouse.move(b.x,b.y,{steps:4}); await p.mouse.up();
  assert.equal((await set())[saw],1); assert.equal(await steps(),n+1); assert.match(await p.locator('.rk-note span').first().textContent(),/Line 1 above: .*1004 OSC 1 SAW.* into 1006 FILTAMP IN 1/);
  assert(await p.locator('.mx-lines .is-lit').count()>0,'its line is lit');
  const c=await at(saw,4); await p.mouse.click(c.x,c.y); assert.equal((await set())[saw],4); await p.mouse.click(c.x,c.y); assert.equal((await set())[saw],undefined,'clicked where it stands: off');
  await undo(); await undo(); await undo(); assert.equal(JSON.stringify(await set()),was,'three undos');

  // the keyboard: a figure picks the line, arrows move, Delete is off, and the slider keeps the focus
  await slot(cutoff).focus(); await p.keyboard.press('5'); assert.equal((await set())[cutoff],5); assert.equal(await p.evaluate(()=>document.activeElement.dataset.mx),cutoff);
  await p.keyboard.press('ArrowDown'); assert.equal((await set())[cutoff],6); await p.keyboard.press('Delete'); assert.equal((await set())[cutoff],undefined); await p.keyboard.press('2'); assert.equal((await set())[cutoff],2);
  await p.keyboard.press('ArrowRight'); assert.notEqual(await p.evaluate(()=>document.activeElement.dataset.mx),cutoff);

  // heard: the way out off is silence, back on it sounds
  const heard=()=>p.evaluate(async()=>{ const b=document.querySelector('[data-rk-key="48"]'); b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); let top=0; const end=performance.now()+1500; while (performance.now()<end) { await new Promise(r=>setTimeout(r,40)); if (performance.now()>end-900) for (const v of S88Web.masterScope()||[]) top=Math.max(top,Math.abs(v)); } document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true})); await new Promise(r=>setTimeout(r,900)); return top; });
  await p.evaluate(()=>S88Web.start&&S88Web.start()); assert(await heard()>0.01,'it sounds');
  const amp='a|out|1006filtamp.amp|0'; await slot(amp).focus(); await p.keyboard.press('Delete'); let left=1; for (let i=0;i<3&&left>=0.003;++i) left=await heard(); assert(left<0.003,'nothing stands at the way out'); /* (a busy computer is late with the edit) */ await p.keyboard.press('Shift'); await slot(amp).focus(); await p.keyboard.press('0'); assert(await heard()>0.01,'and back');

  // a loop is refused, and says so
  n=await steps(); await slot('a|out|1006filtamp.ladder|0').focus(); await p.keyboard.press('1'); assert.match(await p.locator('.rk-note span').first().textContent(),/line makes a loop/); assert.equal(await steps(),n);

  // cabinets joined by a line, and a line's own number tells what it joins
  await p.locator('[data-mx-link="0|a|10"]').click(); assert.equal(await p.locator('[data-mx-link="0|a|10"]').getAttribute('aria-pressed'),'true'); await p.locator('[data-mx-num="0|b|2"]').click(); assert.match(await p.locator('.rk-note span').first().textContent(),/Line 2 below: 1003 ENVELOPES ENV 2 into 1006 FILTAMP F CV 1/);
  // a module of another cabinet added: its jacks are sliders too
  await p.click('[data-rk-sel="add"]'); await p.fill('.rkk-modal .k-pick-search','901 lfo'); await p.keyboard.press('Enter'); await p.waitForFunction(()=>document.querySelector('[data-rk-module="901 LFO"]')); assert(await p.locator('.mx-mod[data-rk-module="901 LFO"] .mx-slot').count()>4);
  const kept=JSON.stringify(await set()); await p.waitForTimeout(1200); await p.reload(); await open(); assert.equal(JSON.stringify(await set()),kept,'there after a reload');

  // a finger on a phone
  const phone=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), q=await phone.newPage(); q.on('pageerror',e=>errors.push(e.message)); await q.goto(studio('index.html')+'#/open/room/matrix-cabinet-bell'); await q.waitForFunction(()=>document.querySelector('.mx-slot')&&!S88RackStudio.state.busy);
  if (process.env.PICTURES) await q.screenshot({path:join(process.env.PICTURES,'matrix-390.png')});
  const box=await q.locator(`[data-mx="${saw}"]`).boundingBox(); await q.touchscreen.tap(box.x+box.width/2,box.y+box.height*await q.evaluate(()=>S88Parts.lineY('a',3)/S88Parts.STRIP));
  assert.equal(await q.locator(`[data-mx="${saw}"]`).getAttribute('data-mx-line'),'3','a tap'); assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]); console.log('the matrix cabinet in the browser: OK');
} finally { await browser.close(); }
