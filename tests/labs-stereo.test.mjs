// A centered, sustained note keeps source panning and drum rests out of the
// measurement. Check the direction in each subdivision, not the whole-file RMS.
import assert from 'node:assert/strict';
import {song} from '../tools/turns.mjs';
import {preset} from '../tools/labs-audio.mjs';
import offline from '../tools/spl-engine.js';

const rate=48000, frames=rate*4, e=await offline(rate);
const data=new Float32Array(2*frames);
for(let i=0;i<frames;i++) {
  const phase=2*Math.PI*220*i/rate;
  data[2*i]=data[2*i+1]=.12*(Math.sin(phase)+.45*Math.sin(phase*2)+.2*Math.sin(phase*5));
}
const media=e.call('audioPut',0,{name:'Center',rate},Buffer.from(data.buffer).toString('base64'));
assert(media>0);
/** @param {string} type @param {string} name */
function balance(type,name,bpm=120) {
  e.call('stop'); e.call('allOff');
  e.call('setSong',JSON.stringify(song({level:0})));
  for(let i=0;i<8;i++) e.process(128);
  const score=song({mode:4,level:100,clips:[{media,at:0,len:frames,lock:0}],
    inserts:[preset(type,name)]},{bpm,master:20});
  assert(e.call('setSong',JSON.stringify(score)));
  for(let i=0;i<30;i++) e.process(128);
  e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
  const width=rate*60/bpm/8;
  const bins=Array.from({length:Math.ceil(frames/width)},()=>({left:0,right:0}));
  let side=0,total=0;
  for(let i=0;i<frames;i+=128) {
    const [l,r]=e.process(128);
    for(let j=0;j<128;j++) {
      const row=bins[Math.floor((i+j)/width)];
      if(!row) throw Error(name);
      row.left+=l[j]**2; row.right+=r[j]**2;
      side+=(l[j]-r[j])**2;
      total+=l[j]**2+r[j]**2;
    }
  }
  assert.deepEqual(e.status().left||[],[]);
  const db=bins.slice(4,-1).map(({left,right})=>10*Math.log10(left/right));
  console.log(name,bpm,(side/total).toFixed(3),Math.min(...db).toFixed(2),Math.max(...db).toFixed(2));
  return {db,side:side/total};
}
try {
  const left=balance('PITCHLAB','Guitar octave left');
  const right=balance('PITCHLAB','High breath right');
  assert(left.db.every(v=>v>.5) && right.db.every(v=>v< -1));
  const doubles=balance('PITCHLAB','Crossed detune');
  assert(doubles.side>.2 && Math.min(...doubles.db)<-2 && Math.max(...doubles.db)>2);
  for(const bpm of [120,96]) {
    const walk=balance('BEATLAB','Eighth note walk',bpm);
    const turn=balance('BEATLAB','Turning sixteenths',bpm);
    assert(walk.db.every((v,i)=>v*(i%8<4?1:-1)>2));
    assert(turn.db.every((v,i)=>v*(i%4<2?-1:1)>2));
    const jumps=balance('BEATLAB','Nervous repeat',bpm);
    assert(jumps.db.filter(v=>v>1).length>=3 && jumps.db.filter(v=>v< -1).length>=3);
  }
  assert(balance('DELAYLAB','Reverse bass skid').side>.01);
  assert(balance('FUZZLAB','Guitar left wall').side>.001);
  assert(balance('FILTERLAB','Notch on the right').side>.001);
  const fan=balance('MODLAB','Eighth note fan');
  assert(Math.min(...fan.db)<-2 && Math.max(...fan.db)>2);
} finally {e.free();}
