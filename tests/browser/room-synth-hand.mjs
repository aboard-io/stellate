// A HAND ON A SYNTH IN THE ROOM (docs/ROOM-SYNTHS.md): a knob turned there is the rack's own command and one step to undo; a switch and a
// step of a pattern answer; a key sounds while it is held, and is down; the displays draw, and a lamp says that the arpeggio runs.
import {chromium} from './site.mjs';
import {room} from './room.mjs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
/** each on a page of its own, side by side */
const on = async (id,test) => {
const errors = [], page = await room(browser,'lab:table',{errors}), m = page.mouse;
/** a rack near the eye, its own page alive behind it */
const near = async id => {
  await page.evaluate(async id=>{
    const X = S88C, kit = id.startsWith('kit:')&&S88Wholes.get(id.slice(4));
    if (kit) { const q = (await (await fetch('presets/kits.json')).json()).find(k=>k.name===kit.kit); X.exec('track.add',{mode:3}); window.TT = S88.song.tracks.length-1; X.exec('sound.put',{sound:{kit:q.kit}},{at:{track:TT}}); }
    else { X.exec('track.select',{t:1}); window.TT = 1; await S88App.splRun(await (await fetch('spl/racks/'+id+'.spl')).text()); }
    X.exec('stand.put',{t:TT,kind:'synth',x:0,y:60}); window.SL = S88App.tabletop().things.findLast(t=>t.kind==='synth').slot;
  },id);
  await page.waitForFunction(()=>window.S88RoomSynth&&[...S88RoomSynth.sets.values()].some(q=>q.look),null,{timeout:30000});
  await page.evaluate(()=>S88Table.page.stand.goNear(SL,false));
  await page.waitForFunction(()=>window.S88RoomLive?.on?.slot===SL&&S88RoomSynth.laid.get(SL)?.map,null,{timeout:30000}); await page.waitForTimeout(500);
};
/** where a place on its body is in the picture: cm on the deck, or over the shelf where its keys are */
const at = (e,flat) => page.evaluate(([x,z,flat])=>{
  const {look:{lies:l},fit} = S88RoomSynth.laid.get(SL), a = flat?0:l.roll, c = Math.cos(a), s = Math.sin(a), y = flat?1.9:.5;
  const p = S88Table.page.stand.gripAt(SL,[x,l.y+y*c-z*s,l.z+y*s+z*c].map(v=>v*fit)), r = document.querySelector('canvas.tt-room').getBoundingClientRect(); return [p[0]+r.left,p[1]+r.top];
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
  await m.move(x,y); await m.down(); await page.waitForFunction(()=>(S88.status?.heldNotes?.[TT]||[]).includes(60),null,{timeout:5000}); await m.up();
  await page.waitForFunction(()=>!(S88.status?.heldNotes?.[TT]||[]).includes(60),null,{timeout:5000}); assert.deepEqual(await held(),[]); }
await page.waitForFunction(()=>{ const l = S88RoomLive.on?.glasses; return l?.length&&l.every(e=>S88RoomLive.glass(SL,e.i,S88Table.page.room)); },null,{timeout:10000});
}),on('kit:boom',async({page,m,at,part,steps,undo})=>{
{ const e = await page.evaluate(()=>{ const q = S88RoomSynth.laid.get(SL).look.lies.controls.find(q=>q.param==='step.4'); return {x:q.x,z:q.z}; }), [x,y] = await at(e), text = () => page.evaluate(()=>JSON.stringify(S88.song.tracks[TT].patterns)), was = await text(), n = await steps();
  await m.click(x,y); await page.waitForTimeout(400); assert.notEqual(await text(),was,'a step of its pattern is set'); assert.equal(await steps(),n+1); await undo(); assert.equal(await text(),was); }
}),on('model-d',async({page,m,at,part,value,undo})=>{
{ const e = await part('switch'), [x,y] = await at(e), was = await value(e); await m.click(x,y); await page.waitForTimeout(250); assert.notEqual(await value(e),was,'its switch is thrown'); await undo(); assert.equal(await value(e),was); }
{ const e = await part('slider'), [x,y] = await at(e), was = await value(e); await m.move(x,y); await m.down(); for (let i=1;i<=5;i++) await m.move(x,y-6*i); await m.up(); await page.waitForTimeout(150); assert.ok(await value(e)>was,'a slider goes up with the hand'); await undo(); assert.equal(await value(e),was); }
})]);
await browser.close(); console.log('a hand on a synth in the room: ok');
