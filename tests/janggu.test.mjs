import {resonator} from '../tools/instruments/resonator.mjs';
import required from '../tools/compose/required.cjs';
// Check the twelve keyboard strokes and the corresponding eight kit pads.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine,ui,SR} from './fourth-kit.mjs';

const song=JSON.parse(readFileSync(ui('songs/tunings/korea.json'),'utf8'));
const bank=JSON.parse(readFileSync(ui('presets/patches.json'),'utf8'));
const patch=bank.find((/** @type {{name:string}} */ p)=>p.name==='Janggu, model').patch;
const kit=song.tracks.find((/** @type {{name:string}} */ t)=>t.name==='Janggu kit').kit;
assert.equal(kit.length,8);
assert.equal(patch.instrument.id,'janggu');
const raw=resonator(patch);
assert.equal(raw.ops[0].wave,18);
assert.equal(raw.ops[0].cons,0);
const e=await engine({v:5,bpm:92,seed:7,tracks:[{mode:0,level:80,patch}]});
const strokes=[];
for(let i=0;i<12;i++){
  if(i<kit.length){
    const op=kit[i].ops[0];
    assert.equal(op.type,'HAND');
    assert.equal(op.wave,raw.ops[0].wave);
    assert.equal(op.cons,i+1);
  }
  e.call('noteOn',0,60+i,100);
  const {L}=e.render(.45);
  const peak=Math.max(...L.map(Math.abs));
  assert(peak>.02 && peak<1,'stroke '+i+' peak '+peak);
  strokes.push(L);
  e.call('noteOff',0,60+i);
  e.render(.4);
}
function power(/** @type {Float32Array} */ x,/** @type {number} */ hz){
  let r=0,j=0;
  for(let k=0;k<x.length;k++){
    const phase=2*Math.PI*hz*k/SR;
    r+=required(x[k])*Math.cos(phase);
    j+=required(x[k])*Math.sin(phase);
  }
  return r*r+j*j;
}
// The bass must still ring after the stick head has faded.
function dominant(/** @type {Float32Array} */ stroke) {
  let peak=0, best=0;
  for(let hz=60;hz<=800;hz++){
    const level=power(stroke.subarray(.05*SR,.25*SR),hz);
    if(level>peak){peak=level;best=hz;}
  }
  return best;
}
assert(Math.abs(dominant(required(strokes[0]))-82)<4,'low head');
assert(Math.abs(dominant(required(strokes[1]))-323)<8,'high head');
const tail=(/** @type {Float32Array} */ x)=>x.subarray(.36*SR).reduce((sum,v)=>sum+v*v,0);
assert(tail(required(strokes[0]))>10*tail(required(strokes[1])),'bass sustain');
