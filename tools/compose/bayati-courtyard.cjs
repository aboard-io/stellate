// The courtyard at night. Five eight-bar scenes in D Bayati.
// node tools/compose/bayati-courtyard.cjs --write [--intimate | --dialogue]
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
const {notes,steps}=require('./bayati-solo.cjs');
const H=require('../../tests/headless.js').boot();
/** @type {[string, string, number, number, number][]} */
const band=[
  ['Violin, model','One violin',98,-4,9],
  ['Oud, model','Oud',68,-22,7],
  ['Qanun, model','Qanun',44,26,9],
  ['Ney, model','Ney',54,14,15],
  ['Violin section, model','Violins',69,-24,15],
  ['Viola section, model','Violas',65,26,13],
  ['Cello, model','Cello',58,5,8],
  ['Soprano, sung','Soprano',46,0,16],
  ['World kit, model','Frame drum, darbuka, riq',49,9,6]
];
const dialogue=process.argv.includes('--dialogue');
const intimate=dialogue||process.argv.includes('--intimate');
const scenes=['The first bow','A voice across the courtyard','The dance','High windows','One bow again'];
/** @typedef {{ s: number, n: number, l: number, v: number, w?: string, ph?: string, x?: { b: number[] } }} CourtyardNote */

// Slurs may pass through the second on the F or D key. Move only the
// inflection points at that degree. The open D and the upper octave stay put.
/** @param {CourtyardNote} n @param {number} delta @returns {CourtyardNote} */
function inflect(n,delta) {
  const base=n.n-(n.n%12===4 ? .5 : 0);
  const b=n.x?.b;
  if(!b) return n;
  const bend=b.map((v,i)=>{
    if(i%2===0||Math.abs(base+v-63.5)>.22) return v;
    const falling=i+2<b.length&&base+(b[i+2] ?? 0)<63.25;
    return Math.round((v+(falling?-8:delta)/100)*100)/100;
  });
  return {...n,x:{b:bend}};
}
/** @param {number} k @returns {CourtyardNote[][]} */
function score(k) {
  /** @type {CourtyardNote[][]} */
  const rows=band.map(()=>[]);
  // The rubato phrases use seconds. The drums and plucked ostinato use steps.
  /** @param {number} t @param {number} s @param {number} n @param {number} l @param {number} v @param {string} [w] @param {number[]} [bend] */
  function play(t,s,n,l,v,w='',bend) {
    rows[t]?.push({s:Math.round(s*100)/100,n,l:Math.round(l*100)/100,v,...(w?{w}:{}),...(bend?{x:{b:bend}}:{})});
  }
  /** @param {number} t @param {number} time @param {number} n @param {number} len @param {number} v @param {string} [w] @param {number[]} [bend] */
  const at=(t,time,n,len,v,w,bend)=>play(t,steps(time),n,steps(len),v,w,bend);
  /** @param {number} t @param {number[][]} list @param {number} v */
  const line=(t,list,v)=>list.forEach(([s=0,n=0,l=0,a=v])=>at(t,s,n,l,a));
  /** @param {number} time @param {number[]} pitches @param {number} [dt] @param {number} [vol] @param {number} [t] */
  const answer=(time,pitches,dt=.135,vol=81,t=2)=>pitches.forEach((n,i)=>at(t,time+i*dt,n,
    i===pitches.length-1 ? .55 : dt*.88,vol-(i%2)*14));
  /** @param {number} start @param {number} end @param {number} [shift] @param {number} [gain] */
  const lead=(start,end,shift=0,gain=0)=> {
    for(const n of notes) if(n.s>=steps(start)&&n.s<steps(end)) {
      const q=inflect(n,k===4?8:14);
      rows[0]?.push({...q,n:q.n+shift,v:q.v+gain});
    }
  };
  // The same open vowel throughout, including turns inside a note.
  /** @param {number} time @param {number} n @param {number} len @param {number[]} curve @param {number} [v] */
  function sing(time,n,len,curve,v=92) {
    at(7,time,n,len,v,'ah',curve.map((x,i)=>i%2?x:steps(x)));
    const last=rows[7]?.at(-1);
    if(last) last.ph='AA';
  }
  if(k===0||k===2) {
    lead(0,30);
    line(6,[[5.05,50,1.07],[6.3,55,2.76],[10.66,50,1.06],[12,55,1.16],
      [15.5,50,1.16],[19.39,55,1.14],[23.42,50,.62],[27.4,50,2.12]],k===0?61:83);
    if(!k) {
      answer(4.12,[50,57,60,62],.19,75,1);
      answer(8.49,[81,79,77,79],.12,65);
      answer(10.89,[74,76,77,76,74],.16,74);
      line(1,[[11.96,55,.71],[13.7,55,.42],[14.29,57,.32],[15.5,50,1.08],[17.82,58,.31],[19.42,55,.78]],83);
      line(5,[[15.52,62,1.16],[16.9,60,.18],[17.34,60,.3],[17.82,58,.27],[18.2,57,.58],[19.4,55,1.01]],72);
      answer(19.96,[67,69,67,65,67],.155,84,1);
      line(3,[[23.5,74,.63],[24.13,72,.22],[24.41,74,.18],[24.69,77,.41]],67);
      answer(28.12,[62,65,64,62,60,62],.23,74,1);
    }
  }
  if(k===1) {
    sing(.22,62,2.08,[0,-.24,.17,0,.95,0,1.08,3,1.45,3,1.62,1.59,1.94,1.46,2.06,0]);
    sing(2.42,62,1.12,[0,0,.53,0,.67,-2,.86,-2,1,0]);
    sing(3.6,62,1.16,[0,0,.86,0,1.1,-.1],76);
    lead(5,11.8);
    sing(11.98,67,2.16,[0,-.4,.16,0,.7,0,.84,2,1.09,3,1.31,2,1.55,0,1.95,0]);
    sing(14.26,69,1.15,[0,0,.33,0,.44,1,.74,1,.87,3]);
    sing(15.5,74,2.18,[0,-.7,.17,0,1.21,0,1.35,-2,1.55,0,1.8,-2,2.1,-4],100);
    sing(17.82,69,2.51,[0,.28,.19,0,1.07,0,1.18,1,1.33,0,1.64,-2,2.36,-2]);
    lead(20.9,30);
    line(3,[[4.34,74,.56],[4.97,77,.31],[5.36,79,.57],[19.63,79,.58],[20.25,77,.21],[20.54,79,.45]],86);
    answer(10.79,[74,77,76,74],.21);
    answer(27.69,[77,76,74,72,74],.24);
  }
  if(k===3) {
    // A new tutti answer, broken by the soloist's high phrase.
    /** @type {[number, number, number][]} */
    const tutti=[[0,74,.64],[.75,77,.25],[1.07,79,1.04],[2.23,81,.36],[2.65,82,.19],[2.9,81,.31],[3.27,79,1.15],
      [4.63,77,.44],[5.11,76,.31],[5.5,74,1.1],[6.76,72,.24],[7.06,74,.34],
      [7.5,79,.69],[8.27,81,.36],[8.69,82,.37],[9.13,84,.76],[9.98,82,.2],[10.24,81,.28],[10.6,79,1.11],
      [20.97,79,.4],[21.43,81,.4],[21.9,82,.49],[22.5,84,.66],[23.24,86,1.21],[24.6,84,.26],[24.93,82,.38],
      [25.36,81,.36],[25.79,79,.41],[26.25,77,.54],[26.87,76,.43],[27.4,74,1.75]];
    line(4,tutti,104);
    for(const [s,n,l] of tutti) {
      if(n!==76) at(5,s+.03,n-12,l*.9,91);
      if(l>.6) at(0,s,n-12,l*.94,97);
    }
    lead(11.9,20.8,0,6);
    answer(6.42,[74,76,77,79,77,76,74],.139);
    answer(19.86,[79,81,82,81,79,77,79],.142,98);
    sing(22.51,72,1.99,[0,-.27,.18,0,.62,0,.8,2,1.85,2],108);
  }
  if(k===4) {
    line(3,[[.18,74,1.16],[1.51,77,.42],[2,76,.57],[2.68,74,.82],[3.67,72,.21],[3.96,74,.68]],78);
    answer(4.43,[50,57,62],.18,77,1);
    lead(5,30);
    sing(6.32,67,2.85,[0,-.1,.22,0,1.16,0,1.28,2,1.45,0,1.83,-2,2.04,0],73);
    line(6,[[6.36,55,2.44],[10.65,50,.88],[15.53,50,1],[19.45,55,.99]],67);
    answer(11.02,[74,77,76,74],.183,71);
    line(4,[[15.56,74,1.11],[17.36,72,.34],[17.83,70,.26],[18.17,69,.59],[19.41,67,1.02]],74);
    answer(20.17,[55,62,65,67],.19,65,1);
  }
  if(k>=1&&k<=3) for(let b=0;b<8;b++) {
    const pulse=b*16, root=[50,55,50,55,50,55,50,50][b] ?? 50, full=k>1;
    if(k===3&&b===7) break;
    if(k!==2) play(6,pulse,root,full?4:2.8,73);
    for(const s of full?[0,3,6,8,12,14]:[0,6,8,14]) {
      const n=s===0||s===8?root:s===6||s===14?root+12:root+7;
      play(1,pulse+s,n,s===0?2.67:1.46,s%8?68:88);
    }
    for(const s of [0,8]) play(8,pulse+s,0,1,s?88:111);
    for(const s of full?[2,5,6,11,12,15]:[2,6,12]) play(8,pulse+s,1,1,s%2?48:86);
    for(const s of full?[1,3,4,7,9,10,13,14]:[4,10,14]) play(8,pulse+s,3,1,s%2?40:62);
  }
  if(k===2) {
    // Echo the end of each bow in the little spaces it leaves.
    answer(2.74,[74,76,74],.16,78);
    answer(4.34,[72,74,77,74],.16,85);
    answer(8.64,[79,81,79],.17,81);
    answer(10.94,[74,77,76,74],.19,91);
    answer(13.86,[79,81,82],.15,84);
    answer(16.17,[86,84,86],.18,86);
    answer(19.91,[79,81,79,77,79],.17,92);
    answer(23.53,[74,72,74],.16,84);
    answer(28.04,[74,77,79,77,76,74],.22,88);
    /** @type {[number, number, number][]} */
    const fills=[[.16,62,1],[2.66,62,.77],[6.31,67,1.03],[8.39,67,.84],[10.72,62,.72],
      [12.46,69,.48],[13.71,67,.45],[15.57,74,1.14],[17.4,72,.29],[18.23,69,.51],[19.39,67,1],
      [21.47,65,.51],[23.44,62,.58],[25.24,67,.18],[27.45,62,1.66]];
    for(const [s,n,l] of fills) {
      at(4,s,n,l,90); at(5,s+.04,n-12,l*.87,84);
    }
  }
  if(intimate) require('./courtyard-phrasing.cjs')(rows,k);
  if(dialogue) {
    // The qanun takes the same answer after each soloist. Alternate hands
    // between a ringing low course and the melody, varying the last turn.
    rows[2]=[];
    /** @param {number} time @param {number} [up] @param {number} [level] */
    function reply(time,up=0,level=90) {
      /** @param {number} s @param {number} n @param {number} l @param {number} v */
      const strike=(s,n,l,v)=>at(2,time+s,n+up,l,Math.round(v*.82));
      strike(0,50,1.38,level-7);
      strike(.035,62,.54,level);
      strike(.42,65,.26,level-4);
      strike(.65,67,.49,level+5);
      strike(.98,57,.56,level-17);
      if(k===3||up) {
        strike(1.07,69,.13,level-7);
        strike(1.19,67,.1,level-12);
        strike(1.28,65,.11,level-3);
        strike(1.39,64,.16,level-9);
      } else {
        strike(1.14,65,.23,level-6);
        strike(1.34,64,.22,level-12);
      }
      strike(1.55,62,.82,level-2);
    }
    if(k===1) { reply(10.54); reply(27.53,0,99); }
    if(k===2) {
      reply(2.75);
      reply(19.97,12,88); reply(27.45,0,100);
    }
    if(k===3) { reply(5.6,0,95); reply(19.56,0,105); }
    if(k===4) reply(10.65,0,78);
  }
  return rows;
}
async function compose(){
  await H.ready;
  /** @type {HeadlessComposeWin} */
  const win=Reflect.get(Object(globalThis),'window');
  /** @type {HeadlessComposeModel} */
  const HM=Reflect.get(H,'M');
  const s=()=>HM.song;
  /** @param {string} id @param {object} [args] */
  async function act(id,args={}){
    const r=await win.S88C.run(id,args);
    assert.ok(r.ok,id+' '+r.why);
  }
  await act('song.init');
  await act('song.name',{value:dialogue?'Layali • Qanun':intimate?'Layali • Courtyard II':'Layali • ليالي الدار'});
  await act('song.bpm',{value:64});
  await act('scale.write',{text:'D Bayati'});
  const old=s().tracks.length;
  for(const [name,as] of band) await act('track.addPreset',{name,as,kind:name.includes('kit')?'kit':'patch'});
  for(let i=0;i<old;i++) await act('track.remove',{t:0});
  await act('bus.add',{name:'Courtyard',type:'VERBLAB'});
  for(const [t,[,,value,pan,send]] of band.entries()){
    await act('track.level',{t,value});
    await act('track.pan',{t,value:pan});
    await act('track.send',{t,k:0,value:send});
  }
  for(const [at,name] of scenes.entries()) await act('section.add',{name,at,bars:8,blank:true});
  await act('section.remove',{k:scenes.length,own:true});
  for(const k of scenes.keys()) for(const [t,part] of score(k).entries()){
    if(!part.length) continue;
    part.sort((a,b)=>a.s-b.s);
    await act('cell.newNotes',{k,t,len:128,notes:part,open:false});
    const pat=s().tracks[t]?.patterns?.[win.S88Edits.sceneOf(s(),k).pats[t] ?? 0];
    assert.equal(pat?.notes?.length,part.length);
    if(intimate&&k===0) {
      if(t===0) assert.ok(pat?.notes?.every(n=>n.s+(n.o ?? 0)/100>=steps(11.96)));
      if(t===1) assert.ok((pat?.notes?.length ?? 0)>30);
    }
    if(!intimate&&t===0&&(k===0||k===2)) {
      assert.equal(pat?.notes?.length,notes.length);
      pat?.notes?.forEach((n,i)=>assert.ok(Math.abs(n.s+(n.o ?? 0)/100-(notes[i]?.s ?? 0))<.001&&n.l===notes[i]?.l));
    }
  }
  assert.equal(s().tuning?.scale?.[1],150);
  assert.deepEqual(win.S88Schema.validate(s()),[]);
  console.log(s().name,s().tracks.length,'tracks',s().sections.length,'sections',s().bpm,'BPM');
  if(process.argv.includes('--write')){
    fs.mkdirSync('build/layali',{recursive:true});
    fs.writeFileSync(dialogue?'build/layali/Dialogue.json':intimate?'build/layali/Courtyard-II.json':'build/layali/Courtyard.json',JSON.stringify(s()));
  }
}
compose().catch(e=>{console.error(e,H.errors.slice(-1));process.exitCode=1});
