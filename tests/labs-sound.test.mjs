// Render both slots in Wasm without a sound device. Only edits on an already sounding note count.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { song, held, turn } from '../tools/turns.mjs';
import { clicks } from '../tools/clicks.mjs';
const require = createRequire(import.meta.url);
global.window = global;
require('../ui/model.js');
const M = window.S88, e = await require('../tools/spl-engine.js')(48000);
const rms = x => Math.sqrt(x.reduce((s,v) => s+v*v,0)/x.length);
async function render(inserts, patch = held('tone'), swap = 0, place = 'track') {
  const e = await require('../tools/spl-engine.js')(48000);
  const s = song({patch}), t = s.tracks[0];
  if (place === 'master') s.mix.inserts = inserts;
  else if (place === 'pad') {
    t.mode = 3;
    t.kit = [{...patch,strip:{...M.PAD_STRIP_DEFAULTS(),inserts}}];
    t.patterns[0].notes[0].n = 0;
  } else if (place === 'group' || place === 'send') {
    s.buses = [{name:'Group',level:100,pan:0,inserts}];
    if (place === 'group') t.out = 1;
    else t.sends = [75];
  } else t.inserts = inserts;
  if (place === 'lane') t.patterns[0].lanes=[{dst:'INSERT 1 P1', vals:Array(128).fill(32)}];
  assert.equal(e.call('setSong',JSON.stringify(s)),true);
  e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
  const out = new Float32Array(128*300);
  for (let i=0;i<400;++i) {
    if (swap && i===200) assert.notEqual(e.call('editSong',[[['tracks',0,'inserts',0,'p',9],swap]]),false);
    if (i===30 && place==='listen') assert.equal(e.call('insertListen',0,0,0,1),true);
    if (i===30 && place==='wheel') assert.equal(e.call('modWheel',1),true);
    const l = e.process(128)[0];
    if (i>=100) out.set(l.subarray(0,128),128*(i-100));
  }
  assert.ok(out.every(Number.isFinite));
  return out;
}

const dry = await render([]);
assert.ok(rms(dry)>.001);
for (const type of ['FILTERLAB','FUZZLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB']) {
  const x=M.insert({type}), wet=await render([x]), mat=M.LABS[type].matrix;
  const gain=20*Math.log10(rms(wet)/rms(dry));
  console.log(type,'default',gain.toFixed(3),'dB');
  assert.ok(Math.abs(gain)<(type==='DELAYLAB'||type==='VERBLAB'||type==='FREQLAB'?3:1));
  assert.notDeepEqual(wet,dry);
  const delayed=await render([{...x,mix:0}]);
  const lag=type==='FUZZLAB'?4:0;
  assert.ok(delayed.every((a,i)=>i<lag || a===dry[i-lag]),'bit exact dry at the reported delay');
  const y=structuredClone(x);
  y.p.splice(mat,3,1,0,65);
  assert.notDeepEqual(await render([y]),wet,'local wave');
  if(type==='FILTERLAB'||type==='FUZZLAB') {
  const follow=structuredClone(x);
  follow.p[3]=50;
  const base=M.labCost(type,follow.p);
  follow.p.splice(mat,3,1,3,100);
  assert.equal(M.labCost(type,follow.p)-base,95);
  const reaches=await render([follow]);
  follow.p[mat+2]=50;
  const neutral=await render([follow]);
  const change=rms(reaches.map((v,i)=>v-neutral[i]));
  console.log(type,'wave to follower',change);
  assert.ok(change>1e-6);
  }
  const movingMix=structuredClone(x);
  movingMix.mix=0;
  movingMix.p.splice(mat,3,1,99,75);
  assert.notDeepEqual(await render([movingMix]),dry,'local wave opens Mix');
  const isolated=await render([{...y,mix:0},x]); const alone=await render([{...x,mix:0},x]);
  assert.ok(isolated.every((v,i)=>v===alone[i]), 'no effect on next lab');
  const mod=held('tone',{lfo:[{rate:64,shape:0,depth:100}],mod:[{src:2,dst:'INSERT 1 P1',amt:32}]});
  assert.notDeepEqual(await render([x],mod),wet,'track wave');
  const from=src=>held('tone',{mod:[{src,dst:'INSERT 1 P1',amt:32}]});
  assert.notDeepEqual(await render([x],from(9)),wet,'amplitude envelope');
  assert.notDeepEqual(await render([x],from(7),0,'wheel'),await render([x],from(7)),'wheel');
  assert.notDeepEqual(await render([x],held('tone'),0,'lane'),wet,'automation lane');
  const partial={...x,mix:37}, heard=await render([partial]);
  const difference=await render([partial],held('tone'),0,'listen');
  assert.ok(rms(heard.map((v,i)=>v+difference[i]-delayed[i]))<1e-6,'Listen reconstructs dry');
  const swapped=await render([x],held('tone'),type==='FILTERLAB'?4:type==='DELAYLAB'?1:type==='FREQLAB'?23:type==='MODLAB'?17:type==='VERBLAB'?33:11);
  assert.notDeepEqual(swapped,wet);
  assert.equal(clicks(swapped),0,'swap');
  const drag=turn(e,{song:song({inserts:[x],patch:held('tone')}),path:['tracks',0,'inserts',0,'p',0],lo:32,hi:76},512);
  assert.equal(clicks(drag.L.slice(12000)),0,'drag');
  console.log('ok   dry, movement, swap and quick drag');
  const silentRoute = structuredClone(x);
  silentRoute.p.splice(mat,3,1,type === 'FILTERLAB' ? 13 : type==='FREQLAB'?21:type==='MODLAB'?21:type==='VERBLAB'?20:18,80);
  // A's simple Low ignores Shape. Fuzzlab's second part is off. Both hosts stay wet.
  assert.deepEqual(await render([silentRoute,x]),await render([x,x]),'local wave cannot move its neighbour');
  const pick=held('tone',{lfo:[{rate:64,shape:0,depth:100}],mod:[{src:2,dst:'INSERT 1 P10',amt:32}]});
  assert.deepEqual(await render([x],pick),wet,'cannot swap a circuit with a track route');
  for (const place of ['pad','group','send','master']) {
    const withLab=await render([x],held('tone'),0,place), clean=await render([],held('tone'),0,place);
    assert.ok(rms(withLab)>.0001 && rms(clean)>.0001,place+' silent');
    assert.ok(rms(withLab.map((v,i)=>v-clean[i]))>.00001,place+' unchanged');
    console.log('ok  ',type,place);
  }
}

// Deleting the slot shortens the row, unlike a retained OFF slot.

async function removeLab(place,keep=false,refresh=false,type='LIMITLAB') {
 const e=await require('../tools/spl-engine.js')(48000),slot=M.insert({type});
 if(type==='LIMITLAB'){slot.mix=100;slot.p[150]=100;slot.p[9]=0;}
 const doc=song({patch:held('tone')});
 const t=doc.tracks[0];
 let row=t;
 if(place==='master')row=doc.mix;
 if(place==='bus') {doc.buses=[{name:'Bus',level:100,pan:0}];t.out=1;row=doc.buses[0];}
 if(place==='pad'){t.mode=3;t.kit=[{...t.patch,strip:{inserts:[]}}];t.patterns[0].notes[0].n=0;row=t.kit[0].strip;}
 row.inserts=[slot];
 assert.ok(e.call('setSong',JSON.stringify(doc)));
 e.call('play');
 let last=0,step=0,before=0;
 for(let i=0;i<110;i++){
   if(i===99) { row.inserts=keep?[M.insert({type:"OFF"})]:[]; assert.ok(e.call('setSong',JSON.stringify(doc))); }
   if(refresh && i===100) assert.ok(e.call('setSong',JSON.stringify(doc)));
   for(const v of e.process(128)[0]) {
      if(i>=99)step=Math.max(step,Math.abs(v-last));
      else if(i>80)before=Math.max(before,Math.abs(v-last));
      last=v;
   }
 }
 console.log('remove',place,keep,refresh,before,step);
 assert.ok(before>0 && step<1.5*before);
}
for(const p of ['track','bus','master','pad'])for(const type of ['LIMITLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB'])await removeLab(p,false,false,type);
await removeLab('pad',true);
await removeLab('track',false,true);

async function padTail(alt,other=false) {
  const e=await require('../tools/spl-engine.js')(48000);
  const slot=M.insert({type:'FUZZLAB'});
  slot.p[9]=0;slot.p[157]=95;slot.p[158]=10;slot.mix=100;
  const pad=x=>({...held('tone'),strip:{inserts:x?[x]:[]}});
  const doc=song({mode:3,kit:[pad(alt?null:slot)],sounds:[{kit:[pad(alt?slot:other?M.insert({type:'FUZZLAB'}):null)]}]});
  for(const k of [doc.tracks[0].kit,doc.tracks[0].sounds[0].kit])for(const o of k[0].ops) if(o.env) o.env={a:1,d:12,s:0,r:5};
  doc.sections[0].pc=[+alt];
  doc.tracks[0].patterns[0].notes=[{n:0,s:0,l:.5,v:100}];
  assert.ok(e.call('setSong',JSON.stringify(doc)));
  e.call('transport',{mode:'SONG'});e.call('locate',0);e.call('play');
  let echo=0,tail=0;
  for(let i=0;i<700;i++) {
    if(i===280)e.call('locate',{bar:2,at:.4375});
    for(const v of e.process(128)[0]) {
      if(i>=180 && i<270) echo=Math.max(echo,Math.abs(v));
      if(i>=400) tail=Math.max(tail,Math.abs(v));
    }
  }
  console.log({alt,other,echo,tail});
  assert.ok(echo>.1 && tail<1e-6);
}
await padTail(false);await padTail(true);await padTail(false,true);

// The first block must already use the external control cadence.
async function motion(bus,block,type) {
 const x=M.insert({type}),dst=bus?'FX A P1':'INSERT 1 P1';
 const patch=held('tone',{lfo:[{rate:85,shape:0,depth:100}],mod:[{src:2,dst,amt:38}]});
 const s=song({patch,inserts:bus?[]:[x],out:+bus});
 if(bus)s.buses=[{name:'Bus',level:100,inserts:[x]}];
 const engine=await require('../tools/spl-engine.js')(48000);
 engine.call('setSong',JSON.stringify(s));
 engine.call('play');
 const y=new Float32Array(8192);
 for(let i=0;i<y.length;i+=block)y.set(engine.process(block)[0],i);
 engine.free();
 return y;
}
for(const type of ['FILTERLAB','FREQLAB','DELAYLAB','VERBLAB','MODLAB']) for(const bus of [false,true]){
 const a=await motion(bus,128,type),b=await motion(bus,16,type);
 assert.ok(rms(a)>.001);
 assert.deepEqual(a,b,bus?'bus control cadence':'track control cadence');
}

// The answer falls after more than half a second of silent export blocks.
{
  const {readFileSync}=require('node:fs');
  require('../ui/export-core.js');
  const dir=process.env.S88_ENGINE_DIR || 'ui', rate=48000;
  const factory=require('../'+dir+'/s88engine.js');
  const engine=await S88Export.openEngine(factory,{program:readFileSync(dir+'/s88engine.wasm')},rate);
  const delay=M.insert({type:'DELAYLAB',mix:100});
  delay.p[0]=100; delay.p[1]=delay.p[3]=0;
  const s=song({inserts:[delay]},{bpm:120});
  const job={song:s,rate,format:'32f',times:[0,.125],from:0,to:1,tail:3,meter:{num:4,den:4}};
  const result=await S88Export.render(engine,job);
  assert.ok(result.seconds>2);
  const wav=Buffer.from(await new Blob(result.files[0].parts).arrayBuffer());
  const at=wav.indexOf('data')+8;
  let peak=0;
  for(let i=at+2*rate*8;i<wav.length;i+=8)peak=Math.max(peak,Math.abs(wav.readFloatLE(i)));
  assert.ok(peak>.001,'late answer in export');
  console.log('export tail',result.seconds,peak);
  const room=M.insert({type:'VERBLAB',mix:100});
  room.p[7]=100;
  const held=await S88Export.render(engine,{...job,song:song({inserts:[room]},{bpm:60})});
  const audio=Buffer.from(await new Blob(held.files[0].parts).arrayBuffer());
  let walls=0;
  for(let i=audio.indexOf('data')+8+rate*8;i<audio.length;i+=8) walls=Math.max(walls,Math.abs(audio.readFloatLE(i)));
  assert.ok(walls>.001,'one-beat wait survives quiet export blocks');
  console.log('export walls',held.seconds,walls);
}
