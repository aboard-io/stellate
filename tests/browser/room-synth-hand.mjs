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
  await page.waitForFunction(()=>window.S88RoomSynth&&[...S88RoomSynth.sets.values()].some(q=>q.far),null,{timeout:30000});
  await page.evaluate(()=>S88Table.page.stand.goNear(SL,false));
  await page.waitForFunction(()=>window.S88RoomLive?.on?.slot===SL,null,{timeout:30000}); await page.waitForTimeout(500);
};
/** where a place on its panel is in the picture; key: x is along its keyboard */
const at = (e,key) => page.evaluate(([x,y,key])=>{
  const p = S88RoomLive.on.set.p, t = S88App.tabletop().things.find(q=>q.slot===SL), l = S88RoomSynth.lay(p,t.box), c = Math.cos(l.a), s = Math.sin(l.a), z = (y-l.cut)*l.s, u = 5*l.s;
  const a = S88Table.page.stand.gripAt(SL,key?[(x-p.w/2)*l.s,5.9,l.z+9]:[(x-p.w/2)*l.s+l.x,l.y+u*c-z*s,l.z+u*s+z*c]), r = document.querySelector('canvas.tt-room').getBoundingClientRect();
  return [a[0]+r.left,a[1]+r.top];
},[e.x,e.y||0,!!key]).then(q=>page.at(...q));
const part = (is,more='true') => page.evaluate(([is,more])=>{ const e = S88RoomLive.on.set.p.parts.find(e=>e.is===is&&new Function('e','return '+more)(e)); return e&&{x:e.x,y:e.y,node:e.node,param:e.param,name:e.name}; },[is,more]);
const value = e => page.evaluate(e=>S88RoomSynth.values(TT).at.get(e.node+'|'+e.param),e), steps = () => page.evaluate(()=>S88Doc.history.length);
const undo = async () => { await page.evaluate(()=>S88Doc.undo()); await page.waitForTimeout(200); };

await near(id); await test({page,m,at,part,value,steps,undo}); assert.deepEqual(errors,[]); await page.page.close();
};
await Promise.all([on('taproot',async({page,m,at,part,value,steps,undo})=>{
{ const e = await part('knob','e.node&&/CUTOFF/.test(e.name)'), [x,y] = await at(e), was = await value(e), n = await steps();
  await m.move(x,y); await m.down(); for (let i=1;i<=6;i++) { await m.move(x,y-10*i); await page.waitForTimeout(30); } await m.up(); await page.waitForTimeout(150);
  assert.ok(await value(e)>was*2,'the knob is turned up'); assert.equal(await steps(),n+1,'one gesture is one step');
  await undo(); assert.equal(await value(e),was,'and undone it is where it was'); }
{ const e = await part('lever')||await part('slide')||await part('paddle')||await part('rocker'), [x,y] = await at(e), was = await value(e); await m.click(x,y); await page.waitForTimeout(250); assert.notEqual(await value(e),was,'its switch is thrown'); await undo(); }
{ const k = await page.evaluate(()=>{ const k = S88RoomLive.on.set.p.keys.find(k=>k.note===60); return {x:k.x+k.w/2}; }), [x,y] = await at(k,true), held = () => page.evaluate(()=>S88.status?.heldNotes?.[TT]||[]);
  await m.move(x,y); await m.down(); await page.waitForFunction(()=>(S88.status?.heldNotes?.[TT]||[]).includes(60),null,{timeout:5000}); await m.up();
  await page.waitForFunction(()=>!(S88.status?.heldNotes?.[TT]||[]).includes(60),null,{timeout:5000}); assert.deepEqual(await held(),[]); }
await page.waitForFunction(()=>{ const l = S88RoomLive.on?.glasses; return l?.length&&l.every(e=>S88RoomLive.glass(SL,e.i,S88Table.page.room)); },null,{timeout:10000});
}),on('kit:boom',async({page,m,at,part,steps,undo})=>{
{ const e = await page.evaluate(()=>{ const q = S88RoomLive.on, b = q.box.getBoundingClientRect(), r = q.box.querySelector('[data-cl-step="4"]').getBoundingClientRect(); return {x:r.x-b.x+r.width/2,y:r.y-b.y+r.height/2}; }), [x,y] = await at(e), text = () => page.evaluate(()=>JSON.stringify(S88.song.tracks[TT].patterns)), was = await text(), n = await steps();
  await m.click(x,y); await page.waitForTimeout(400); assert.notEqual(await text(),was,'a step of its pattern is set'); assert.equal(await steps(),n+1); await undo(); assert.equal(await text(),was); }
})]);
await browser.close(); console.log('a hand on a synth in the room: ok');
