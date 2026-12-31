// Check the twelve keyboard strokes and the corresponding eight kit pads.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine,ui,SR} from './fourth-kit.mjs';

/** @typedef {{ type: string, wave: number, cons: number }} JangguOp */
/** @typedef {{ ops: JangguOp[] }} JangguPatch */
/** @type {{ tracks: { name: string, kit: JangguPatch[] }[] }} */
const song=JSON.parse(readFileSync(ui('songs/tunings/korea.json'),'utf8'));
/** @type {{ name: string, patch: JangguPatch }[]} */
const bank=JSON.parse(readFileSync(ui('presets/patches.json'),'utf8'));
const patch=bank.find(p=>p.name==='Janggu, model')?.patch;
const kit=song.tracks.find(t=>t.name==='Janggu kit')?.kit;
assert.ok(patch && kit);
assert.equal(kit.length,8);
assert.equal(patch.ops[0]?.wave,18);
assert.equal(patch.ops[0]?.cons,0);
const e=await engine({v:5,bpm:92,seed:7,tracks:[{mode:0,level:80,patch}]});
/** @type {Float32Array[]} */
const strokes=[];
for(let i=0;i<12;i++){
  if(i<kit.length){
    /** @type {JangguOp | undefined} */
    const op=kit[i]?.ops[0];
    assert.equal(op?.type,'HAND');
    assert.equal(op?.wave,patch.ops[0]?.wave);
    assert.equal(op?.cons,i+1);
  }
  e.call('noteOn',0,60+i,100);
  const {L}=e.render(.45);
  const peak=Math.max(...L.map(Math.abs));
  assert(peak>.02 && peak<1,'stroke '+i+' peak '+peak);
  strokes.push(L);
  e.call('noteOff',0,60+i);
  e.render(.4);
}
/** @param {Float32Array} x @param {number} hz */
function power(x,hz){
  let r=0,j=0;
  for(let k=0;k<x.length;k++){
    const phase=2*Math.PI*hz*k/SR;
    r+=(x[k] ?? 0)*Math.cos(phase);
    j+=(x[k] ?? 0)*Math.sin(phase);
  }
  return r*r+j*j;
}
// The bass must still ring after the stick head has faded.
/** @param {Float32Array} stroke */
function dominant(stroke) {
  let peak=0, best=0;
  for(let hz=60;hz<=800;hz++){
    const level=power(stroke.subarray(.05*SR,.25*SR),hz);
    if(level>peak){peak=level;best=hz;}
  }
  return best;
}
const s0=strokes[0], s1=strokes[1];
assert.ok(s0 && s1);
assert(Math.abs(dominant(s0)-82)<4,'low head');
assert(Math.abs(dominant(s1)-323)<8,'high head');
/** @param {Float32Array} x */
const tail=x=>x.subarray(.36*SR).reduce((sum,v)=>sum+v*v,0);
assert(tail(s0)>10*tail(s1),'bass sustain');
