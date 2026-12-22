// The Cube and Slots drawers of the rack page (ui/rack-cube.js): a cube made of a rack, a knob and a cord at one corner, the
// point dragged and carried by a path, another track and another rack brought in, the same sound after a reload, and a phone.
// PICTURES=folder keeps pictures at both sizes.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium, studio} from './site.mjs';

const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
try {
  const ctx=await browser.newContext({viewport:{width:1280,height:900}}), p=await ctx.newPage(), errors=[]; p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000);
  const snap=async(q,n)=>{ if (process.env.PICTURES) await q.screenshot({path:join(process.env.PICTURES,n+'.png')}); }, busy=(q=p)=>q.waitForFunction(()=>!S88RackStudio.state.busy);
  const now=(q=p)=>q.evaluate(()=>{ const t=S88RackStudio.state.track,at=S88Racks.rackAt(S88.song,t),g=S88.song.micro[at.design].graph,x=S88.song.tracks[t].patch,op=x.ops[at.op]; return {t,cube:g.cube||null,differs:S88RackCube.differs(g),at:[op.pos,op.posY,op.posZ],drive:op.drive,on:x.rackCube,mat:x.n9Mat||[],input:x.n9Input||[],kinds:x.ops.map(o=>o.type)}; });
  const render=(others=[])=>p.evaluate(async others=>{ const t=S88RackStudio.state.track,e=await S88Web.offline(48000); await e.call('setSong',S88.songForEngine()); for (const o of others) await e.call('noteOn',o,69,110); await e.call('noteOn',t,57,100); const out=[]; let sum=0; for (let b=0;b<300;++b) { const [l]=e.process(128); for (const v of l) sum+=v*v; if (b>200&&b<208) out.push(...l); } return {rms:Math.sqrt(sum/(300*128)),out:Array.from(out)}; },others);
  const apart=(a,b)=>Math.max(...a.out.map((v,i)=>Math.abs(v-b.out[i])));
  await p.goto(studio('index.html')+'#/open/room/eurorack'); await p.waitForSelector('.rc-rail .rk-mod'); await busy(); const plain=await render(); assert(plain.rms>0.01);

  // made, and nothing is heard to change; a corner picked is what the panels show
  await p.click('[data-cu-side="cube"]'); await p.click('[data-cu-act="make"]'); assert.equal((await now()).on,1); assert.equal(await p.locator('[data-cu-corner]').count(),8); assert(Math.abs((await render()).rms/plain.rms-1)<0.02,'eight the same');
  await p.click('[data-cu-corner="1"]'); assert.deepEqual((await now()).at,[127,0,0]); const knob=p.locator('.rk-mod .hw-knob, .rk-mod .hw-ctl').filter({visible:true}); assert(await knob.count()>3);
  const name=await p.evaluate(()=>[...document.querySelectorAll('.rk-mod [data-rk-param]')].map(k=>k.getAttribute('aria-label')).find(n=>/CUTOFF/.test(n||''))), cut=p.locator(`.rk-mod [aria-label="${name}"]`).first(); await cut.focus(); for (let i=0;i<6;++i) await p.keyboard.press('ArrowUp'); await p.waitForFunction(()=>{ const s=S88.song,g=s.micro[S88Racks.rackAt(s,S88RackStudio.state.track).design].graph; return S88RackCube.differs(g).knobs===1; });
  const own=await cut.getAttribute('aria-valuetext'); await p.click('[data-cu-corner="0"]'); assert.notEqual(await cut.getAttribute('aria-valuetext'),own,'corner 1 has its own'); await p.click('[data-cu-corner="1"]'); assert.equal(await cut.getAttribute('aria-valuetext'),own);
  await p.click('[data-cu-act="vary"]'); const v=await now(); assert(v.differs.knobs>1); await snap(p,'rack-cube-1280'); await p.click('[data-rk-act="undo"]'); assert.equal((await now()).differs.knobs,1);

  // the point: dragged, by the sliders, and by a path
  const pad=await p.locator('.cu-pad').boundingBox(); await p.mouse.move(pad.x+130,pad.y+110); await p.mouse.down(); await p.mouse.move(pad.x+110,pad.y+125,{steps:4}); await p.mouse.up(); let a=(await now()).at; assert(a[0]>20&&a[0]<110&&a[1]>20&&a[1]<110&&a[2]===0,'dragged to '+a);
  await p.locator('[data-cu-axis="2"]').fill('20'); assert.equal((await now()).at[2],25.4); assert(apart(await render(),plain)>0.001,'and is heard there');
  await p.selectOption('[data-cu-path]','1'); assert.equal((await now()).drive,1); assert.equal(await p.locator('[data-cu-axis]').count(),0); await p.selectOption('[data-cu-step]','6'); assert(await p.evaluate(()=>S88.song.tracks[S88RackStudio.state.track].patch.paths[0].places.every(q=>q.sync===6))); await p.selectOption('[data-cu-path]',''); assert.equal((await now()).drive,0);
  await p.selectOption('[data-cu-copy]','4'); assert.equal((await now()).cube.corners[4][Object.keys((await now()).cube.corners[1])[0]]!=null,true);

  // another track, and another rack as a slot
  await p.click('[data-cu-side="slots"]'); await p.click('[data-cu-add="EURO TRACK IN"]'); await busy(); await p.click('[data-cu-add="EURO SLOTS"]'); await busy(); assert.equal((await now()).differs.cords,0,'a module put in is at every corner'); assert.equal(await p.locator('[data-cu-add]').count(),0);
  await p.selectOption('[data-cu-track]',{index:1}); const src=(await now()).input[0]; assert.equal(src[1],0);
  await p.locator('[data-cu-kind]').first().selectOption('w2'); assert.deepEqual((await now()).mat,[[1,0,1,6]]); assert.equal((await now()).kinds[1],'OSC'); await p.locator('[data-cu-into]').first().fill('50'); assert.deepEqual((await now()).mat,[[1,0,1,3]]);
  const heard=await render(); await p.locator('[data-cu-level]').first().fill('80'); assert(apart(await render(),heard)>0.01,'the slot is heard by itself'); await snap(p,'rack-slots-1280');
  // (the song's other rack, on another track, as this one's slot C)
  await p.evaluate(async()=>{ const t=S88RackStudio.state.track,o=S88.song.tracks.length-1,b=await S88Racks.run(await S88RackStudio.fetchText('spl/racks/eurorack-acid.spl'),{lib:S88RackStudio.lib}); S88Doc.dispatch(S88Racks.mountOps(S88.song,o===t?o-1:o,b.built[0]),{label:'RACK'}); S88RackStudio.state.seen=null; S88RackStudio.refresh(); });
  const other=await p.locator('[data-cu-kind="2"] option').evaluateAll(l=>l.map(q=>q.value).find(q=>q[0]==='r')); assert(other,'the song\'s other rack is offered'); const before=await render(); await p.locator('[data-cu-kind="2"]').selectOption(other); assert.equal((await now()).kinds[2],'TABLE'); await p.locator('[data-cu-level="2"]').fill('90'); assert(apart(await render(),before)>0.005,'and is heard');

  // the same after a reload
  const kept=await now(), was=await render(); await p.waitForTimeout(1200); await p.reload(); await p.waitForSelector('.rc-rail .rk-mod'); await busy(); const back=await now(); assert.deepEqual(back.cube,kept.cube); assert.deepEqual(back.mat,kept.mat); assert(Math.abs((await render()).rms/was.rms-1)<0.01);
  await p.click('[data-cu-side="cube"]'); await p.click('[data-cu-act="flat"]'); assert.equal((await now()).cube,null); assert.equal((await now()).on,0);
  await p.goto('about:blank'); await p.goto(studio('index.html')+'#/open/room/eurorack-corners'); await p.waitForSelector('[data-rk-module="COMPLEX"]'); await busy(); assert.equal((await now()).drive,1); await p.click('[data-cu-side="cube"]'); await snap(p,'rack-cube');

  // models: square jacks that go only to each other, and a rack hung on a track as an effect
  await p.goto('about:blank'); await p.goto(studio('index.html')+'#/open/room/eurorack-two-throats'); await p.waitForSelector('[data-rk-module="TUBE"]'); await busy(); assert.equal(await p.locator('.is-joint.is-wired').count(),3);
  const wires=()=>p.evaluate(()=>S88.song.micro[S88Racks.rackAt(S88.song,S88RackStudio.state.track).design].graph.wires.length), had=await wires(), jack=(m,node,dir)=>p.locator(`[data-rk-mod="${m}"][data-rk-jack^="${dir}|${node}"]`).first();
  await jack('FOLD','fold.k_mouth','out').click(); await jack('LADDER','ladder','in').click(); assert.equal(await wires(),had,'a joint is not a signal'); await p.keyboard.press('Escape'); await snap(p,'rack-models');
  await p.goto('about:blank'); await p.goto(studio('index.html')+'#/open/room/eurorack-sympathy'); await p.waitForSelector('[data-rk-module="OPEN STRINGS"]'); await busy(); await p.click('[data-cu-side="slots"]'); await p.selectOption('[data-cu-hang]',{index:1});
  assert.equal(await p.evaluate(()=>JSON.parse(S88.songForEngine()).tracks.flatMap(t=>t.inserts||[]).filter(x=>x.type==='USER'&&x.net&&JSON.parse(x.net).slots.length>1).length),1,'the engine is sent the patch'); await snap(p,'rack-effect');

  // a finger on a phone
  const phone=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}), q=await phone.newPage(); q.on('pageerror',e=>errors.push(e.message)); q.setDefaultTimeout(20000); await q.goto(studio('index.html')+'#/open/room/cabinet-15'); await q.waitForSelector('.rk-mod'); await busy(q);
  await q.locator('[data-cu-side="cube"]').tap(); await q.locator('[data-cu-act="make"]').tap(); await q.locator('[data-cu-corner="3"]').tap(); assert.deepEqual((await now(q)).at,[127,127,0]); await snap(q,'rack-cube-390'); await q.locator('[data-cu-side="slots"]').tap(); await snap(q,'rack-slots-390'); assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]); console.log('a rack as a cube, in the browser: OK');
} finally { await browser.close(); }
