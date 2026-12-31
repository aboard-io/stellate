// An original D Bayati miniature. Both takes use the very same lead pattern.
import { maqam, modulate, form, ensemble } from 'stellate88/composition-kit';
import { qanun } from 'stellate88/performer-kit';
import headless from '../../tests/headless.js';
import { engine } from '../../tests/fourth-kit.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const solo = process.argv.includes('--solo');
const shuri = process.argv.includes('--shuri');
const name = shuri ? (solo?'ShuriSolo':'Shuri') : solo ? 'Qanun' : 'Ensemble';
const home = maqam('bayati',62,shuri?'levant-folk':'shelf'), bpm=88;
const away = maqam('bayati-shuri',62);
const route = modulate(home,away,home.key(home.pivot));
const shape = form([
  {name:'The open window',bars:4},
  {name:'Courtyard',bars:4,cycle:'maqsum'},
  {name:'Across the water',bars:4,cycle:'baladi'},
  {name:'Home',repeat:1}
]);
/** @type {[string, string, number, number, number][]} */
const seats=[
  ['Qanun, model','Qanun',79,0,4],
  ['Oud, model','Oud',62,-22,4],
  ['Violin, model','Violin',55,17,4],
  ['Ney, model','Ney',58,28,14],
  ['Cello, model','Cello',46,-10,7],
  ['World kit, model','Darbuka and riq',51,0,5],
  ['Soprano, sung','Soprano',40,5,16]
];
const H=headless.boot();
await H.ready;
/** @type {HeadlessComposeWin} */
const win=Reflect.get(Object(globalThis),'window');
/** @type {HeadlessComposeModel} */
const HM=Reflect.get(H,'M');
/** @returns {HeadlessComposeSong} */
const song=()=>HM.song;
/** @param {string} id @param {object} [args] */
async function act(id,args={}){
  const result=await win.S88C.run(id,args);
  assert(result.ok,id+' '+result.why);
}
await act('song.init');
await act('song.name',{value:'Silk Window'});
await act('song.bpm',{value:bpm});
await act('scale.write',{text:'D Bayati'});
assert.deepEqual(JSON.parse(JSON.stringify(song().tuning?.scale)),maqam('bayati',62).tuning?.scale);
const old=song().tracks.length;
for(const [preset,as] of seats.slice(0,solo?1:seats.length))
  await act('track.addPreset',{name:preset,kind:preset.includes('kit')?'kit':'patch',as});
for(let j=0;j<old;j++) await act('track.remove',{t:0});
// A lighter nail and longer ring for the lead, with room for the answering notes.
await act('track.select',{t:0}); await act('op.put',{k:0,op:{pos:46,posY:73,damp:62,snap:56}});
assert.equal(song().tracks[0]?.patch?.ops?.[0]?.wave,24);
assert.equal(song().tracks[0]?.patch?.ops?.[0]?.pos,46);
await act('bus.add',{name:'Stone court',type:'VERBLAB'});
for(const [t,[,,value,pan,send]] of seats.slice(0,song().tracks.length).entries()){
  await act('track.level',{t,value});
  await act('track.pan',{t,value:pan});
  await act('track.send',{t,k:0,value:send});
}
for(const [at,sec] of shape.sections.entries())
  await act('section.add',{name:sec.name,at,bars:sec.bars,blank:true});
await act('section.remove',{k:shape.sections.length,own:true});

for(const [k,sec] of shape.sections.entries()){
  const mode = shuri && k===2 ? away : home;
  /** @type {import('stellate88/performer-kit').QanunNote[]} */
  const written=[];
  // Sixteenth position, degree, duration, force, and optional hand gesture.
  /** @param {number} s @param {number} d @param {number} l @param {number} v @param {'plain' | 'octave' | 'turn' | 'roll'} [gesture] @param {number} [neighbor] */
  function put(s,d,l,v,gesture='plain',neighbor=d+1){
    if(gesture==='turn') written.push({s,n:mode.key(d),l,v,gesture:'turn',neighbor:mode.key(neighbor)});
    else written.push({s,n:mode.key(d),l,v,gesture});
  }
  /** @param {number} s @param {number[]} ds @param {number[]} gaps @param {number} v */
  function line(s,ds,gaps,v){
    let at=s;
    ds.forEach((d,i)=>{
      const g = gaps[i] ?? 1;
      put(at,d,g*.95,v+([0,-10,2,-5][i%4] ?? 0));
      at+=g;
    });
  }
  if(sec.source===0){
    put(.25,0,5,92,'octave');
    put(4.5,2,2.4,85,'turn',1);
    put(7,1,3.2,82);
    put(10.6,0,4,86);
    line(16.5,mode.path('open'),[1.5,1,1.5,3],84);
    put(23.5,3,4.25,93,'roll');
    line(28,[4,3,2,1],[.9,.8,1,2.2],84);
    put(34,2,2,87,'turn');
    put(36,0,3,82);
    put(40.5,-1,1.65,71);
    put(42.4,0,4,92,'octave');
    line(48.7,[2,3,4,6,5,4],[1.4,1.1,1.75,1,.85,1.4],86);
    line(56.4,mode.path('resolve'),[1.1,.8,1.6,3],84);
  } else if(sec.source===1){
    put(0,shuri && k===3?3:0,2.8,101,'octave');
    put(3,2,2.6,88,'turn',1);
    line(6,mode.path('explore'),[2,3,1],90);
    line(12,[2,1,0],[1,1,1.8],83);
    put(16,4,4,97,'roll');
    line(20,[5,4,3,2],[1,1,2,2.6],91);
    put(27,1,2.7,85,'turn',0);
    put(30,0,1.6,79);
    put(32,3,2.7,94,'octave');
    line(35,[4,6,7,6,5,4],[1,2,2,1,1,2.6],90);
    put(45,3,2.8,83,'turn',2);
    line(48,[2,3,2,1],[1,1,2,3.7],90);
    put(56,0,k===3?5:3.7,98,'octave');
    if(k!==3) line(61,[1,2],[1,1.5],77);
  } else {
    if(shuri) line(0,[3,4,5,6],[1,1,1,1.8],94);
    else put(0,7,4.4,95,'roll');
    line(5,[6,5,4],[1,1,3],84);
    put(14,3,1.7,81);
    put(16,6,3.4,96,'octave');
    line(20,[7,8,9,8,7],[1,1,1.5,.8,2.4],87);
    put(30,4,1.6,80);
    put(32,7,3.4,95,'turn',6);
    line(36,[6,5,4,3],[1,1,1.5,2],86);
    put(44,2,3.5,76,'roll');
    line(48,mode.path('resolve',5),[1.4,1,2,1,2.1,4.5],86);
    put(61,shuri?3:-1,2.3,75);
  }
  const lead=qanun(written,{bpm});
  const [oud,violin,ney,bass]=ensemble(written.map(({s,n,l,v})=>({s,n,l,v:v??84})),sec.steps,[
    {role:'shadow',octaves:-1,delay:.09,minLength:1.3,gain:-8},
    {role:'shadow',delay:.12,minLength:2.4,gain:-7},
    {role:'answer',count:2,delay:.22,gain:-4},
    {role:'anchor',keys:mode.rests.map(mode.key),octaves:-2,gain:-13}
  ]);
  const drums=sec.hits.filter(h=>k!==3||h.s<57).map(h=>({s:h.s+(h.o ?? 0)/100,n:h.n===2?3:h.n,l:1,v:h.v-8}));
  if(k>0) for(let s=3;s<(k===3?56:64);s+=4) drums.push({s,n:3,l:1,v:s%8===3?49:63});
  /** @type {{ s: number, n: number, l: number, v: number, w?: string, ph?: string }[]} */
  const voice=k===2?[[0,4,4],[5,3,2.8],[8,2,3.6],[16,3,4],[20,4,2],[22,5,2],[24,4,4],[32,3,5],[38,2,2],[40,1,4],[48,2,3],[52,1,3],[56,0,5]]
    .map(([s = 0, d = 0, l = 1])=>({s,n:mode.key(d),l,v:78,w:'ah',ph:'AA'})):[];
  const rows=[lead,k?oud:[],k===1||k===3?violin:[],k?ney:[],k?bass:[],drums,voice];
  for(const [t,notes] of rows.slice(0,song().tracks.length).entries()){
    if(!notes || !notes.length) continue;
    notes.sort((a,b)=>a.s-b.s);
    assert(notes.every(x=>x.s>=0 && x.s+x.l<=sec.steps+.001));
    await act('cell.newNotes',{k,t,len:sec.steps,notes,open:false});
    assert.equal(song().tracks[t]?.patterns?.[win.S88Edits.sceneOf(song(),k).pats[t] ?? 0]?.notes?.length,notes.length);
  }
}
/** @type {HeadlessComposeSong} */
let score=shuri ? {...song(),scale:route.scale,...(route.tuning?{tuning:route.tuning}:{})} : song();
// Pitch controls for listening tests. Change only synthesis and routing,
// leaving the written ornaments, durations, velocities and tuning intact.
const control = process.argv.includes('--sine') ? 'Sine' : process.argv.includes('--analog') ? 'Analog' : '';
if (control) {
  score=structuredClone(score);
  score.name+=' '+control;
  const rawD = Reflect.get(window, 'S88D');
  const initPatch = rawD && typeof rawD === 'object' && 'initPatch' in rawD && typeof rawD.initPatch === 'function' ? rawD.initPatch : () => ({ ops: [{ type: 'OFF' }] });
  /** @param {string} name @param {number} wave @param {number} cut @param {number} a @param {number} d @param {number} s @param {number} r @param {number} [note] */
  const patch=(name,wave,cut,a,d,s,r,note=60)=>{
    const p=initPatch.call(rawD);
    Object.assign(p,{name,slop:0,player:0,handling:0,filter:cut===127?0:1,cut,res:0,keytrack:0,note});
    for(const op of p.ops) op.type='OFF';
    Object.assign(p.ops[0],{type:'OSC',wave,ratio:3,unison:1,detune:0,fine:0,env:{a,d,s,r}});
    return p;
  };
  // Single oscillators, no drift, glide, pitch envelopes or vibrato.
  const voices=[
    [1,105,4,510,40,135], [3,72,5,270,22,90],
    [2,76,42,380,76,120], [1,94,25,350,70,100],
    [1,81,14,430,60,95], null, [3,75,68,480,75,160]
  ];
  for(const [i,t] of score.tracks.entries()){
    t.sends?.fill(0);
    if(t.mode===3){
      const rawKit = Array.isArray(Reflect.get(t, 'kit')) ? Reflect.get(t, 'kit') : [];
      if (Array.isArray(rawKit)) {
        Reflect.set(t, 'kit', rawKit.map((/** @type {{ name: string, note: number }} */ {name,note},/** @type {number} */ pad)=>pad===3
          ? patch(name,6,106,1,55,0,35,note)
          : patch(name,0,127,2,pad===0?180:90,0,70,pad===0?38:50)));
      }
      continue;
    }
    const vRow = voices[i];
    if (!vRow) continue;
    const [wave = 0, cut = 127, a = 4, d = 200, s = 50, r = 100]=vRow;
    t.patch=control==='Sine' ? patch(t.name || '',0,127,a,d,s,r) : patch(t.name || '',wave,cut,a,d,s,r);
  }
  Object.assign(score.mix || {},{comp:0,consoleOn:0,dither:0});
}
assert.deepEqual(win.S88Schema.validate(score),[]);
mkdirSync('build/maqam',{recursive:true});
const file='build/maqam/'+control+name;
writeFileSync(file+'.json',JSON.stringify(score));
const e=await engine(score);
e.call('transport',{mode:'SONG'});
e.call('play');
const {L,R}=e.render(shape.steps*15/bpm);
const raw=new Float32Array(L.length*2);
L.forEach((v,i)=>{raw[2*i]=v;raw[2*i+1]=R[i] ?? 0;});
assert(raw.every(Number.isFinite)&&raw.some(v=>Math.abs(v)>.01));
writeFileSync(file+'.raw',new Uint8Array(raw.buffer,raw.byteOffset,raw.byteLength));
