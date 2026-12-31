// From the existing hand-shaped Courtyard take. Keep every other part byte-for-byte.
import { readFileSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { interpret } from 'stellate88/performer-kit';
import { ctx,engine } from '../../tests/fourth-kit.mjs';

const dir='build/perf/', mode=process.argv[2];
/** @typedef {{ s: number, n: number, l: number, v: number, o?: number, x?: unknown }} StringNote */
/** @type {{ bpm: number, tracks: { patterns: { notes: StringNote[] }[] }[] }} */
const song=JSON.parse(readFileSync(dir+'Courtyard.json','utf8'));
/** @type {{ bpm: number, violin: StringNote[], oud: StringNote[] }} */
const score={bpm:song.bpm, violin:[], oud:[]};
/** @type {('violin' | 'oud')[]} */
const parts=['violin','oud'];
for(const [t,name] of parts.entries()){
  const tr = song.tracks[t];
  if (!tr) continue;
  score[name]=tr.patterns.slice(1).flatMap((pat,i)=>
    pat.notes.map(({s,o,...note})=>({...note,s:128*i+s+(o||0)/100})));
}
if(mode==='prepare'){
  writeFileSync(dir+'strings-input.json',JSON.stringify(score));
  process.exit(0);
}
assert.ok(mode==='Simple'||mode==='Learned');
/** @type {{ violin: { shift: number, gain: number, hold: number }[], oud: { shift: number, gain: number, hold: number }[] } | null} */
const plans=mode==='Learned'?JSON.parse(readFileSync(dir+'strings-plan.json','utf8')):null;
for (const [t,name] of parts.entries()) {
  const notes=score[name];
  const plan=plans?plans[name]:touch(name,notes,song.bpm);
  const take=interpret(notes,plan);
  let i=0, changed=0;
  const tr = song.tracks[t];
  if (!tr) continue;
  for(const pat of tr.patterns.slice(1)) for(const n of pat.notes){
    const played=take[i++];
    if (!played) continue;
    assert.equal(n.n,played.n);
    assert.deepEqual(n.x,played.x);
    const pv = played.v ?? n.v;
    if(n.v!==pv)changed++;
    n.v=pv;
    if(!n.x)n.l=Math.round(played.l*100)/100;
  }
  console.log(mode,name,changed,'changed velocities of',notes.length);
}
const rawSchema = Reflect.get(ctx, 'S88Schema');
if (rawSchema && typeof rawSchema === 'object' && 'validate' in rawSchema && typeof rawSchema.validate === 'function') {
  assert.deepEqual([...rawSchema.validate(song)],[]);
}
writeFileSync(dir+mode+'.json',JSON.stringify(song));
const e=await engine(song);
e.call('transport',{mode:'SONG'});
e.call('play');
for(let j=0;j<5;j++){
  const {L,R}=e.render(30), raw=new Float32Array(L.length*2);
  L.forEach((v,i)=>{raw[i*2]=v;raw[i*2+1]=R[i] ?? 0;});
  writeFileSync(dir+mode+'.raw',new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength),{flag:j?'a':'w'});
}

// Fitted acoustic slopes in dB per doubling. Center the result so it
// shapes the line without turning the instrument up. Keep written bow accents.
/** @param {'violin' | 'oud'} name @param {StringNote[]} notes @param {number} bpm */
function touch(name,notes,bpm){
  const oud=name==='oud';
  const gap=(/** @type {number} */ i)=>Math.log2(Math.max(.07,Math.min(2,((notes[i]?.s ?? 0)-(notes[i-1]?.s ?? 0))*15/bpm)));
  const values=notes.map((_,i)=>{
    const before=gap(Math.max(1,i)), after=gap(Math.min(notes.length-1,i+1));
    return {attack:oud?-.23*before-1.11*after:0,
      ring:oud ? .66*before-4.13*after:.08*before-1.30*after};
  });
  const mean=(/** @type {'attack' | 'ring'} */ k)=>values.reduce((sum,v)=>sum+v[k],0)/notes.length;
  const a=mean('attack'),r=mean('ring');
  return values.map(({attack,ring},i)=>({
    shift:0, gain:Math.max(-12,Math.min(12,3.5*(attack-a))),
    hold:notes[i]?.x?1:Math.max(.72,Math.min(oud?1.15:1,1+.052*(ring-r)))
  }));
}
