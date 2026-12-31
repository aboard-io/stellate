// Mozart, K.331 III, opening and octave refrain (Breitkopf & Härtel,
// Leipzig 1878, ed. Reinecke). New accompaniment and 9/8 variations.
import 'stellate88/composition-kit';
import headless from '../../tests/headless.js';
import {engine} from '../../tests/fourth-kit.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
/** @type {HeadlessTheoryShelfApi} */
const shelf=Reflect.get(globalThis,'S88TheoryShelf');
/** @type {HeadlessWorldApi} */
const world=Reflect.get(globalThis,'S88World');
const meter=world.meter(shelf.get('rhythm/turkey/aksak'));
const mode=(/** @type {string} */ id)=>shelf.get('scale/turkey/'+id)?.steps ?? [];
// Keep the Hüseyni second through the refrain. Borrow the major
// third, sixth and leading tone from Rast and the raised fourth from Nikriz.
const h=mode('huseyni'), r=mode('rast');
const steps=[...h,r[2] ?? 0,r[5] ?? 0,r[6] ?? 0,mode('nikriz')[3] ?? 0].sort((a,b)=>a-b);
const palette={name:'A Hüseyni / Rast',steps};
const H=headless.boot();
await H.ready;
/** @type {HeadlessComposeWin} */
const win=Reflect.get(Object(globalThis),'window');
/** @type {HeadlessComposeModel} */
const HM=Reflect.get(H,'M');
/** @param {string} id @param {object} [args] */
async function act(id,args={}){
  const res=await win.S88C.run(id,args);
  assert(res.ok,id+' '+res.why);
}
await act('song.init');
const old=HM.song.tracks.length;
/** @type {[string, number, number, number][]} */
const seats=[
  ['Saz',69,-11,12],['Oud',63,13,8],['Qanun',64,20,12],['Violin',68,-18,13],
  ['Ney',61,26,17],['Cello',57,0,5],['World kit',70,0,3],['Grand piano',48,-5,9]
];
for(const [as] of seats)
  await act('track.addPreset',{name:as+', model',kind:as==='World kit'?'kit':'patch',as});
for(let j=0;j<old;j++) await act('track.remove',{t:0});
await act('bus.add',{name:'Arcade',type:'VERBLAB'});
/** @type {HeadlessComposeSong} */
const song=structuredClone(HM.song);
const titles=['The gate','Nine steps','Octaves','The crossing','Night market','Home'];
const bpm=148;
Object.assign(song,{name:'Aksak Rondo',key:9,scale:world.keys(palette).join(' '),
  tuning:world.tuning(palette),meter,bpm,curScene:0,
  sections:[],scenes:[]});
song.tracks.forEach((t,i)=>{
  const [,level = 80,pan = 0,send = 0]=seats[i] ?? [];
  Object.assign(t,{level,pan,sends:[send,0,0],cur:0,
    patterns:titles.map(name=>({name,len:72,notes:[],mangles:[],lanes:[]}))});
});
const opening=[
 [71,69,68,69,72,0,0,0,74,72,71,72,76,0,0,0],
 [77,76,75,76,83,81,80,81,83,81,80,81,84,0,0,0],
 [84,0,81,0,83,0,81,0,79,0,81,0,83,0,81,0],
 [79,0,81,0,83,0,81,0,79,0,78,0,76,0,0,0]
];
const refrain=[
 [69,71,73,0,69,71,73,71],[69,68,66,68,69,71,68,64],
 [69,71,73,0,69,71,73,71],[69,68,66,71,68,64,69,0]
];
const crossing=[
 [76,77,76,74,72,71,69,68,69,71,72,74,76,0,0,0],
 [81,79,77,76,77,76,74,72,74,72,71,69,71,0,0,0],
 [64,69,71,72,74,76,77,79,81,83,84,86,88,0,0,0],
 [88,86,84,83,81,79,77,76,74,72,71,69,68,0,0,0]
];
for(let k=0;k<6;k++) for(let b=0;b<4;b++){
  const final=k===5&&b===3, chorus=k===2||k===5;
  /** @param {number} i @param {number} s @param {number} n @param {number} l @param {number} v */
  function hit(i,s,n,l,v){
    if(final&&s>12)return;
    const notes=song.tracks[i]?.patterns?.[k]?.notes;
    notes?.push({s:18*b+s,n,l:Math.min(l,18-s),v,p:100,c:0,r:1,o:0,g:0,a:0});
  }
  const line=(chorus?refrain:k===3?crossing:opening)[b] ?? [];
  const lead=[0,2,3,4,0,3][k] ?? 0;
  line.forEach((n,j)=>{
    if(!n)return;
    const s=chorus?j*2:j;
    const len=final&&s===12?5.8:line[j+1]===0?(chorus?3.6:2.8):chorus?1.74:.92;
    const v=s%4===0?103:s%2===0?89:76;
    hit(lead,s,n,len,v);
    if(chorus)hit(0,s,n-12,len*.94,v-3);
    if(k===4||k===5)hit(7,s,n+(chorus?12:0),len*.88,v-9);
    if(k===3&&s%4===0)hit(2,s,n-12,1.65,v-6);
    if(k===1&&s%4===0)hit(3,s,n-12,3.2,v-18);
  });
  const root=(chorus?[45,40,45,40]:k===3?[45,43,41,40]:[45,45,43,40])[b] ?? 45;
  if(k||b){
    hit(5,0,root,6,88);
    hit(5,8,root,3.6,81);
    hit(5,12,final?45:root,final?5.9:3,99);
  }
  if(k!==3||b>=2){
    for(const s of [0,4,8,12]){
      hit(1,s,final&&s===12?57:root+(s%8?7:12),2.4,s%8?79:94);
      if(k&&s<12)hit(1,s+3,root+12,1,60);
    }
  }
  if(k||b>1){
    const force=k===3&&b<2?-.35:0;
    for(const [s = 0, pad = 0, v = 80] of [[0,0,119],[4,1,98],[8,0,109],[12,1,106],[16,1,87]])
      hit(6,s,final&&s===12?0:pad,1,Math.round(v*(1+force)));
    if(k!==3)for(const s of [2,6,10,14,17])hit(6,s,3,1,s===14?81:56);
    if(k>0&&b===3)for(const s of [13,15,17])hit(6,s,1,1,75+s);
  }
  if(!final){
    const answer=k===3?0:2;
    hit(answer,16,b===3?68:71,.83,77);
    hit(answer,17,69,.85,86);
  }else{
    hit(2,12,81,5.8,102);
    hit(1,12,45,5.8,93);
  }
}
// The transport stores section lengths in 16-step units. Pair adjacent
// phrases so eight measures of 9/8 fill exactly nine units, with no cut.

for(let i=0;i<3;i++){
  const name=titles[2*i]+' / '+titles[2*i+1];
  song.sections.push({scene:'r'+i,bars:9});
  song.scenes.push({name,id:'r'+i,pats:seats.map(()=>i)});
}
for(const t of song.tracks){
  t.patterns=song.scenes.map(({name},i)=>{
    const [a,b]=(t.patterns || []).slice(i*2,i*2+2);
    const notes=(a?.notes || []).concat((b?.notes || []).map(n=>({...n,s:n.s+72}))).sort((x,y)=>x.s-y.s);
    assert(notes.every(n=>n.s+(n.l ?? 0)<=144));
    return {...a,name: name ?? '',len:144,notes};
  });
}
assert.equal(song.sections.reduce((steps,s)=>steps+s.bars*16,0),24*18);
assert.deepEqual(win.S88Schema.validate(song),[]);
mkdirSync('build/maqam',{recursive:true});
writeFileSync('build/maqam/Rondo.json',JSON.stringify(song));
const e=await engine(song);
e.call('transport',{mode:'SONG'});e.call('play');
const {L,R}=e.render(24*18*15/bpm);
const raw=new Float32Array(L.length*2);
L.forEach((x,i)=>{raw[2*i]=x;raw[2*i+1]=R[i] ?? 0});
assert(raw.every(Number.isFinite)&&raw.some(v=>Math.abs(v)>.01));
writeFileSync('build/maqam/Rondo.raw',new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength));
