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
for (const type of ['FILTERLAB','FUZZLAB']) {
  const x=M.insert({type}), wet=await render([x]), mat=M.LABS[type].matrix;
  const gain=20*Math.log10(rms(wet)/rms(dry));
  console.log(type,'default',gain.toFixed(3),'dB');
  assert.ok(Math.abs(gain)<1);
  assert.notDeepEqual(wet,dry);
  const delayed=await render([{...x,mix:0}]);
  const lag=type==='FUZZLAB'?4:0;
  assert.ok(delayed.every((a,i)=>i<lag || a===dry[i-lag]),'bit exact dry at the reported delay');
  const y=structuredClone(x);
  y.p.splice(mat,3,1,0,65);
  assert.notDeepEqual(await render([y]),wet,'local wave');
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
  const swapped=await render([x],held('tone'),type==='FILTERLAB'?4:11);
  assert.notDeepEqual(swapped,wet);
  assert.equal(clicks(swapped),0,'swap');
  const drag=turn(e,{song:song({inserts:[x],patch:held('tone')}),path:['tracks',0,'inserts',0,'p',0],lo:32,hi:76},512);
  assert.equal(clicks(drag.L.slice(12000)),0,'drag');
  console.log('ok   dry, movement, swap and quick drag');
  const silentRoute = structuredClone(x);
  silentRoute.p.splice(mat,3,1,type === 'FILTERLAB' ? 13 : 18,80);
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
