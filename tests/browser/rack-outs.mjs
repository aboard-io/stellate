// A rack's AUX OUTs in its room (docs/RACKS.md, Other outputs): BUTTONS APART has one place to choose for each output
// in use; each sent to a new group, which is on the mixer; one undo step each; heard there and not without it.
import assert from 'node:assert/strict';
import {chromium} from './site.mjs';
import {room} from './room.mjs';
const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const errors=[], p=await room(browser,'rack:eurorack-drums',{errors,viewport:{width:1440,height:1000}}); p.setDefaultTimeout(20000);
  const open=async id=>{ await p.enter('rack:'+id); await p.waitForFunction(()=>document.querySelector('[data-rk-module]')&&!S88RackStudio.state.busy); };
  const outs=()=>p.evaluate(()=>(S88.song.tracks[S88RackStudio.state.track].auxOut||[0,0,0,0]).join()), groups=()=>p.evaluate(()=>(S88.song.groups||[]).length);
  await open('eurorack-drums'); await p.click('[data-rk-act="more"]'); assert.equal(await p.locator('.rkb-outs').count(),0,'a rack with none has nothing to choose');
  await open('eurorack-drums-apart'); await p.click('[data-rk-act="more"]');
  const at=n=>p.getByLabel('Aux output '+n,{exact:true}); assert.equal(await p.locator('.rkb-outs select').count(),3,'one for each output in use');
  const were=await groups();
  for (const n of [1,2,3]) { assert.equal(await at(n).locator('option:checked').textContent(),'Main'); await at(n).focus(); await at(n).selectOption({label:'New group'}); assert.equal(await groups(),were+n); assert.equal(await at(n).inputValue(),String(were+n)); assert(await at(n).evaluate(e=>e===document.activeElement),'keeps the keyboard'); }
  assert.equal(await outs(),[were+1,were+2,were+3,0].join()); if (process.env.SHOT) await p.screenshot({path:process.env.SHOT});
  await p.page.getByRole('button',{name:'Undo',exact:true}).click(); assert.equal(await groups(),were+2,'one undo step: the group and the way to it'); assert.equal(await outs(),[were+1,were+2,0,0].join());
  await at(1).selectOption({label:'Main'}); assert.equal((await outs())[0],'0');
  // heard: OUTPUT's own level shut, only what goes to a group is left
  const heard=()=>p.evaluate(async()=>{ const b=document.querySelector('[data-rk-key="48"]'); b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})); let top=0; for (const end=performance.now()+2500;performance.now()<end;) { await new Promise(r=>setTimeout(r,40)); for (const v of S88Web.masterScope()||[]) top=Math.max(top,Math.abs(v)); } document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true})); await new Promise(r=>setTimeout(r,900)); return top; });
  await at(1).selectOption({index:1}); await p.evaluate(()=>S88Doc.dispatch([S88Ops.set(['tracks',S88RackStudio.state.track,'level'],0)],{label:'T'}));
  const on=await heard(); await p.evaluate(()=>S88Doc.dispatch(S88.song.groups.map((_,g)=>S88Ops.set(['groups',g,'mute'],1)),{label:'T'})); await p.waitForTimeout(700); const off=await heard();
  assert(on>0.01&&off<on/20,`heard in its group ${on}, and not with it muted ${off}`);
  assert.deepEqual(errors,[]); console.log('ok rack outs',on.toFixed(3),off.toFixed(5));
} finally { await browser.close(); }
