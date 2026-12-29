// A HAND ON A SYNTH IN THE ROOM (docs/ROOM-SYNTHS.md): a knob turned there is the rack's own command and one step to undo; a switch and a
// step of a pattern answer; a key sounds while it is held, and is down; the displays draw, and a lamp says that the arpeggio runs.
import {chromium} from './site.mjs';
import {room} from './room.mjs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal','--disable-audio-output']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
/** each on a page of its own, side by side */
const on = async (id,test) => {
const errors = [], page = await room(browser,'room',{errors}), m = page.mouse;
/** a rack near the eye, its own page alive behind it */
const near = async id => {
  await page.evaluate(async id=>{
    const X = S88C, kit = id.startsWith('kit:')&&S88Wholes.get(id.slice(4));
    if (kit) { const q = (await (await fetch('presets/kits.json')).json()).find(k=>k.name===kit.kit); X.exec('track.add',{mode:3}); window.TT = S88.song.tracks.length-1; X.exec('sound.put',{sound:{kit:q.kit}},{at:{track:TT}}); }
    else { X.exec('track.select',{t:1}); window.TT = 1; await S88App.splRun(await (await fetch('spl/racks/'+id+'.spl')).text()); }
    X.exec('stand.put',{t:TT,kind:'synth',x:0,y:60}); window.SL = S88App.tabletop().things.findLast(t=>t.kind==='synth').slot;
  },id);
  await page.waitForFunction(()=>window.S88RoomSynth&&[...S88RoomSynth.sets.values()].some(q=>q.look),null,{timeout:60000});
  await page.evaluate(()=>S88Table.page.stand.goNear(SL,false));
  await page.waitForFunction(()=>window.S88RoomLive?.on?.slot===SL&&S88RoomSynth.laid.get(SL)?.map,null,{timeout:60000}); await page.waitForTimeout(500);
};
/** where a place on its body is in the picture: cm on the deck, or over the shelf where its keys are */
const at = (e,flat) => page.evaluate(([x,z,flat])=>{
  const {look:{lies:l},fit,up=0} = S88RoomSynth.laid.get(SL), a = flat?0:l.roll, c = Math.cos(a), s = Math.sin(a), y = flat?1.9:.5;
  const p = S88Table.page.stand.gripAt(SL,[x,l.y+y*c-z*s,l.z+y*s+z*c].map((v,i)=>v*fit+(i===1?up:0))), r = document.querySelector('canvas.tt-room').getBoundingClientRect(); return [p[0]+r.left,p[1]+r.top];
},[e.x,e.z,!!flat]).then(q=>page.at(...q));
/** a control of the body, and the rack's own parameter that it is */
const part = (kind,more='true') => page.evaluate(([kind,more])=>{ const v = S88RoomSynth.values(TT), q = S88RoomSynth.laid.get(SL).look.lies.controls.find(q=>q.kind===kind&&!q.flat&&S88RoomSynth.paramOf(v,q)&&new Function('q','p','return '+more)(q,S88RoomSynth.paramOf(v,q))); return q&&{x:q.x,z:q.z,key:S88RoomSynth.paramOf(v,q).key}; },[kind,more]);
const value = e => page.evaluate(e=>S88RoomSynth.values(TT).of.get(e.key).value,e), steps = () => page.evaluate(()=>S88Doc.history.length);
const undo = async () => { await page.evaluate(()=>S88Doc.undo()); await page.waitForTimeout(200); };

await near(id); await test({page,m,at,part,value,steps,undo}); assert.deepEqual(errors,[]); await page.page.close();
};
await Promise.all([on('taproot',async({page,m,at,part,value,steps,undo})=>{
{ const e = await part('knob','/CUTOFF/i.test(p.label)'), [x,y] = await at(e), was = await value(e), n = await steps();
  await m.move(x,y); await m.down(); for (let i=1;i<=6;i++) { await m.move(x,y-10*i); await page.waitForTimeout(30); } await m.up(); await page.waitForTimeout(150);
  assert.ok(await value(e)>was*2,'the knob is turned up'); assert.equal(await steps(),n+1,'one gesture is one step');
  await undo(); assert.equal(await value(e),was,'and undone it is where it was'); }
{ const k = await page.evaluate(()=>{ const k = S88RoomSynth.laid.get(SL).look.lies.keys.find(k=>k.n===60); return {x:k.x,z:k.z+k.d*.3}; }), [x,y] = await at(k,true), held = () => page.evaluate(()=>S88.status?.heldNotes?.[TT]||[]);
  await page.evaluate(()=>{ window.HOW = []; for (const k of ['noteOn','liveNoteOn']) { const f = S88[k]; S88[k] = function (t,n,v) { HOW.push(v); return f.apply(this,arguments); }; } }); await m.move(x,y); await m.down(); await page.waitForFunction(()=>(S88.status?.heldNotes?.[TT]||[]).includes(60),null,{timeout:5000}); await m.up();
  await page.waitForFunction(()=>!(S88.status?.heldNotes?.[TT]||[]).includes(60),null,{timeout:5000}); assert.deepEqual(await held(),[]); const how = await page.evaluate(()=>HOW); assert.ok(how.length&&how.every(v=>v>=30&&v<=122),'as hard as the place on the key says: '+how); }
await page.waitForFunction(()=>{ const l = S88RoomLive.on?.glasses; return l?.length&&l.every(e=>S88RoomLive.glass(SL,e.i,S88Table.page.room)); },null,{timeout:10000});
}),on('kit:boom',async({page,m,at,part,steps,undo})=>{
{ const e = await page.evaluate(()=>{ const q = S88RoomSynth.laid.get(SL).look.lies.controls.find(q=>q.param==='step.4'); return {x:q.x,z:q.z}; }), [x,y] = await at(e), text = () => page.evaluate(()=>JSON.stringify(S88.song.tracks[TT].patterns)), was = await text(), n = await steps();
  await m.click(x,y); await page.waitForTimeout(400); assert.notEqual(await text(),was,'a step of its pattern is set'); assert.equal(await steps(),n+1); await undo(); assert.equal(await text(),was);
  // (another voice is chosen: its steps are the ones that stand there; and a hand drawn across them sets each)
  const spot = q => page.evaluate(q=>{ const L = S88RoomLive.on, l = S88RoomSynth.laid.get(SL), b = L.box.getBoundingClientRect(), r = L.box.querySelector(q).getBoundingClientRect(), {lies:k} = l.look; return {x:((r.x-b.x+r.width/2-l.map.x[1])/l.map.x[0])*k.scale-k.wide/2,z:((r.y-b.y+r.height/2-l.map.y[1])/l.map.y[0]-k.end)*k.scale-k.margin}; },q);
  const lit = () => page.evaluate(()=>{ const on = q => q.getAttribute('aria-pressed')==='true'||/\bis-on\b/.test(q.className); return [S88RoomSynth.laid.get(SL).pressed.map(([k,e])=>[k,e.isConnected,on(e)]),[...S88RoomLive.on.box.querySelectorAll('[data-cl-step]')].map(e=>on(e))]; });
  await m.click(...await at(await spot('button[data-cl-voice="1"],button[data-cl-pad="1"]:not([data-cl-step])'))); await page.waitForTimeout(1500);
  const [body,own] = await lit(); assert.ok(body.length>=16&&body.every(q=>q[1]),'the body asks the page as it is now'); assert.deepEqual(body.filter(([k])=>k.startsWith('step.')).map(q=>q[2]),own.slice(0,16));
  const n1 = await steps(), a = await at(await spot('[data-cl-step="9"]')), z = await at(await spot('[data-cl-step="12"]')), before = own.slice(9,13).filter(Boolean).length; await m.move(...a); await m.down(); for (let i=1;i<=9;i++) await m.move(a[0]+(z[0]-a[0])*i/9,a[1]+(z[1]-a[1])*i/9); await m.up(); await page.waitForTimeout(600);
  const after = (await lit())[1].slice(9,13); assert.ok(after.every(v=>v===after[0]),'drawn across, all four are as the first: '+before+' '+after); assert.equal(await steps(),n1+1,'in one step'); }
})]);
// (two at a time: each draws its room with the processor)
await Promise.all([on('model-d',async({page,m,at,part,value,undo})=>{
{ const e = await part('switch'), [x,y] = await at(e), was = await value(e); await m.click(x,y); await page.waitForTimeout(250); assert.notEqual(await value(e),was,'its switch is thrown'); await undo(); assert.equal(await value(e),was); }
// (a program is put on the track that stands here, whatever the studio's page looks at)
{ const was = await page.evaluate(()=>{ S88RackStudio.state.el = document.createElement('div'); S88RackStudio.state.track = 0; return [JSON.stringify(S88.song.tracks[0]),JSON.stringify(S88.song.micro)]; }), e = await page.evaluate(()=>{ const q = S88RoomSynth.laid.get(SL).look.lies.controls.find(q=>q.param==='program.3'); return {x:q.x,z:q.z}; });
  await m.click(...await at(e)); await page.waitForFunction(w=>JSON.stringify(S88.song.micro)!==w,was[1],{timeout:15000}); assert.equal(await page.evaluate(()=>JSON.stringify(S88.song.tracks[0])),was[0],'another track is as it was'); await undo(); await page.waitForTimeout(1500); }
{ const e = await part('slider'), [x,y] = await at(e), was = await value(e); await m.move(x,y); await m.down(); for (let i=1;i<=5;i++) await m.move(x,y-6*i); await m.up(); await page.waitForTimeout(150); assert.ok(await value(e)>was,'a slider goes up with the hand'); await undo(); assert.equal(await value(e),was); }
}),on('cabinet-35',async({page,undo})=>{
// (from far off, when all is still: a knob that another page turns is seen, and the undo of it)
{ await page.evaluate(()=>{ const R = S88Table.page.room, d = R.draw; R.all(true); window.DREW = 0; R.draw = (...a) => { DREW++; return d.apply(R,a); }; }); const drawn = () => page.evaluate(()=>{ const n = DREW; DREW = 0; return n; });
  for (let i=0;i<12;i++) { await page.waitForTimeout(2500); if (!await drawn()) break; assert.ok(i<11,'nothing moves, and nothing is drawn'); }
  await page.evaluate(()=>{ const q = [...S88RoomSynth.values(TT).of.values()].find(q=>!q.main&&q.max>q.min&&q.value<q.max); S88C.exec('track.knob',{t:TT,key:q.key,value:q.max}); }); await page.waitForTimeout(1500); assert.ok(await drawn(),'a knob is turned');
  for (let i=0;i<8;i++) { await page.waitForTimeout(2500); if (!await drawn()) break; } await undo(); await page.waitForTimeout(1500); assert.ok(await drawn(),'and undone'); }
{ await page.evaluate(()=>S88Table.page.stand.goNear(SL,false)); await page.waitForFunction(()=>S88RoomLive.on,null,{timeout:15000});
  const opens = await page.evaluate(()=>S88HudPanel.specFor(S88Tabletop.kind('synth'),S88Table.page.stand.state?.things?.find(t=>t.slot===SL)||S88App.tabletop().things.find(t=>t.slot===SL),S88Tabletop,{A:S88App,song:S88.song}).groups.flatMap(g=>g.items).some(q=>q.id==='act:rack'));
  assert.ok(opens,'its rack can be opened from Adjust'); }
// (the room can be left and come back to)
{ const wrong = await page.evaluate(async()=>{ const box = document.querySelector('canvas.tt-room').closest('.table-lab')||document.querySelector('canvas.tt-room').parentElement.parentElement, at = box.parentElement; S88Table.stop(); S88Table.mount(at,{}); const wait = ms => new Promise(o=>setTimeout(o,ms)); for (let i=0;i<60&&!S88Table.page?.room;i++) await wait(100); await wait(2500); S88Table.page.stand.goNear(SL,false); await wait(3500); const gl = document.querySelector('canvas.tt-room').getContext('webgl2'); return [gl.getError(),S88RoomSynth.laid.has(SL)]; }); assert.deepEqual(wrong,[0,true],'left and come back to, nothing of the old picture is used'); }
})]);
await browser.close(); console.log('a hand on a synth in the room: ok');
