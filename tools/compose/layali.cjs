// One score, from an empty document through public commands only.
// node tools/compose/layali.cjs --write saves the editable rehearsal under build/.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const H = require('../../tests/headless.js').boot();
const parts = ['Balcony','Call','Answer','Closer','Drop','Turn','Strings','Breath','Return','Lift','Final dance','High answer','Last dance','Dawn'];
// Preset, strip name, level, pan, room and echo sends.
const players = [
  ['Hard club machine kit','Floor',99,0,0,0],
  ['World kit, model','Darbuka and riq',68,12,10,0],
  ['Boom sub bass','Sub',96,0,0,0],
  ['Reese bass','Pulse',76,0,0,0],
  ['Oud, model','Oud',81,-19,18,7],
  ['Qanun, model','Qanun',74,24,13,12],
  ['Ney, model','Ney',62,6,22,14],
  ['Violin section, model','Violins',71,-12,23,0],
  ['Cello, model','Cello',68,9,16,0],
  ['Mezzo-soprano, sung','Ya leil',57,0,20,15],
  ['Saw lead','Electric reed',67,-5,11,6],
  ['Pulse lead','Octave',58,14,10,0],
  ['Slow strings, model','Silk',62,4,22,0],
  ['Chorus of women, sung','Replies',54,10,24,8],
  ['Club kit','Kick attack',85,0,0,0],
  ['Fat saw bass','Offbeat',72,-6,0,0]
];
async function play() {
  await H.ready;
  const C = window.S88C, song = () => H.M.song;
  let count = 0;
  async function act(id, args = {}) {
    const result = await C.run(id,args);
    if (!result.ok) throw Error(id+' '+JSON.stringify(args).slice(0,100)+' '+result.why);
    count++;
  }
  await act('song.init');
  for (const [id,value] of [['name','Layali • ليالي'],['bpm',126]]) await act('song.'+id,{value});
  await act('scale.write',{text:'D Bayati'});
  assert.equal(song().tuning.scale[1],150);
  assert.equal(song().theory.scale,'scale/arab/bayati');
  const initial = song().tracks.length;
  for (const [name,as] of players) await act('track.addPreset',{name,as,kind:name.includes('kit')?'kit':'patch'});
  for (let i=0;i<initial;i++) await act('track.remove',{t:0});
  assert.deepEqual(song().tracks.map(t=>t.name),players.map(p=>p[1]));
  for (const [at,name] of parts.entries()) await act('section.add',{name,at,bars:4,blank:true});
  await act('section.remove',{k:parts.length,own:true});
  assert.equal(song().sections.length,parts.length);
  await act('bus.add',{name:'Courtyard',type:'VERBLAB'});
  await act('bus.add',{name:'After dark',type:'DELAYLAB'});
  for (const [t,[,,level,pan,room,echo]] of players.entries()) {
    await act('track.level',{t,value:level});
    await act('track.pan',{t,value:pan});
    for (const [k,value] of [room,echo].entries()) if(value) await act('track.send',{t,k,value});
  }
  for(const t of [2,3,12]) await act('insert.makeRoom',{t,key:0,keyPad:0});
  console.log('Band and form',count,song().tracks.length,song().sections.length,song().buses.map(b=>b.name).join(', '));
  const scene = k=>window.S88Edits.sceneOf(song(),k);
  for (const [k,name] of parts.entries()) {
    assert.equal(scene(k).name.toLowerCase(),name.toLowerCase());
    for (const [t,notes] of score(k).entries()) {
      if (!notes.length) continue;
      notes.sort((a,b)=>a.s-b.s||a.n-b.n);
      await act('cell.newNotes',{k,t,notes,len:64,open:false});
      const pat = song().tracks[t].patterns[scene(k).pats[t]];
      assert.equal(pat.notes.length,notes.length,name+' '+players[t][1]);
    }
  }
  await act('section.transition',{k:3,mode:'DROPIFY'});
  await act('section.transition',{k:9,mode:'TAKEOFF'});
  assert.equal(song().key,2);
  assert.equal(song().sections[3].transition.mode,'DROPIFY');
  assert.equal(song().tracks[2].inserts[0].keyPad,0);
  assert(song().tracks[9].patterns.some(p=>p.notes.some(n=>n.w==='ya')));
  assert.deepEqual(window.S88Schema.validate(song()),[]);
  console.log('Score',count,'commands',song().tracks.reduce((n,t)=>n+t.patterns.reduce((s,p)=>s+p.notes.length,0),0),'notes');
  if (process.argv.includes('--write')) {
    fs.mkdirSync('build/layali',{recursive:true});
    fs.writeFileSync('build/layali/Layali.json',JSON.stringify(song()));
  }
}
play().catch(e=>{console.log(e,H.errors.slice(-1));process.exitCode=1});

// Four bars at a time. D Bayati uses the tuned E key (150 cents), leaving
// E flat and F sharp free for the answering Hijaz phrase over the same D.
const call = [
  [[0,62,3],[3,64,1],[4,65,3],[7,67,1],[8,69,5],[14,67,1],[15,65,1]],
  [[0,67,3],[3,65,1],[4,64,4],[9,62,2],[12,60,3]],
  [[0,62,2],[2,65,2],[4,67,2],[7,69,2],[9,70,3],[12,69,2],[14,67,2]],
  [[0,65,4],[4,64,2],[6,65,1],[7,64,1],[8,62,6]]
];
const refrain = [
  [[0,69,2],[3,69,1],[4,70,1],[5,69,2],[7,67,2],[10,66,3],[14,63,1],[15,66,1]],
  [[0,67,3],[3,66,1],[4,63,2],[6,62,4],[12,62,1],[13,63,1],[14,66,2]],
  [[0,69,2],[3,69,1],[4,70,1],[5,72,2],[7,74,3],[10,72,2],[12,70,1],[13,69,3]],
  [[0,67,2],[2,66,1],[3,67,1],[4,69,2],[6,67,2],[8,66,3],[11,63,1],[12,62,3]]
];
const answer = [
  [[0,74,3],[3,72,1],[4,70,2],[7,69,4],[12,67,2],[14,69,2]],
  [[0,70,3],[3,69,1],[4,67,3],[7,66,3],[11,63,1],[12,62,3]],
  [[0,62,1],[1,63,1],[2,66,2],[4,67,2],[6,69,3],[10,70,2],[12,72,2],[14,74,1]],
  refrain[3]
];
function score(k) {
  const rows=players.map(()=>[]), dance=[4,5,6,10,11,12].includes(k), lift=k===3||k===9;
  const soft=[0,1,2,7,8,13].includes(k), phrase=soft?call:[5,11].includes(k)?answer:refrain;
  for(let b=0;b<4;b++) {
    const hit=(t,s,n,l=1,v=96,w='')=>rows[t].push({s:b*16+s,n,l,v,...(w?{w}:{})});
    const root=(soft?[38,36,34,38]:[38,31,34,38])[b];
    const fifth=root+7;
    const stop=lift&&b===3;
    if(dance||lift||[2,8].includes(k)) {
      for(let j=0;j<16;j+=4) {
        if(stop&&j>=8) break;
        if(dance||j%8===0||lift&&b===2) hit(0,j,0,1,dance?126:64);
        if(j%8) hit(0,j,2,1,dance?111:79);
        hit(0,j+2,dance?4:3,1,84);
        if(dance) for(const s of [1,3]) hit(0,j+s,3,1,s===1?49:66);
        if(dance||k===2) hit(2,j+1,root,2.7,dance?118:65);
        if(dance) {
          hit(14,j,0,1,123);
          hit(15,j+2,root+12,k===6?1.65:1.15,109);
          hit(3,j+2,root+(j===12?12:0),1.65,105);
          if(k>=10&&j%8===0) hit(3,j+1,root+12,.72,75);
        }
      }
      if(dance&&b===0) hit(0,0,7,3,96);
      if(lift) for(let s=0;s<(stop?14:16);s+=b<2?4:b===2?2:1) hit(0,s,1,1,47+b*15+s*2);
      if(dance&&b===3) for(const s of [10,13,14,15]) hit(0,s,8-(s%2)*3,1,92);
    }
    if(k!==7&&k!==13&&(k||b>=2)) {
      for(const s of [0,6,8]) hit(1,s,0,1,s?84:112);
      for(const s of (b===3?[2,5,7,10,11,12,14,15]:[2,5,7,12,15])) if(!stop||s<14) hit(1,s,1,1,s%2?63:109);
      for(const s of [2,6,10,14]) if(!stop||s<14) hit(1,s,3,1,s===6?87:58);
    }
    if((!dance||k===6)&&!stop) {
      hit(8,0,root+12,13,76);
      hit(8,14,fifth+12,1.8,60);
    }
    if(k!==0&&k!==7&&k!==13) for(const n of [root+24,fifth+24]) hit(12,0,n,stop?6:15,74);
    if(!dance||k===5||k===11) {
      for(const [i,s] of [0,3,6,8,11,14].entries()) if(!stop||s<8)
        hit(4,s,[root+12,fifth+12,root+24,fifth+12,root+24,fifth+12][i],1.9,i%3?78:108);
    }
    for(const [i,[s,n,l]] of phrase[b].entries()) {
      if(stop&&s>=8) continue;
      const v=i%3?89:110;
      if(k===0||k===7||k===13) hit(k===7?6:4,s,n,l*.94,v);
      if(k===7&&b===3&&s>=8) hit(9,s,69,l,75,'ah');
      if([1,2,8].includes(k)) hit(9,s,n,l*.97,k===1?v-9:v,['ya','lay','lee','ah','ya','lay','lee'][i%7]);
      if(dance||lift||k===2) hit(7,s,n+(k===6||k===12?12:0),l*.9,v-9);
      if(dance&&k!==6) hit(10,s,n,l*.84,v);
      if(k===10||k===12) hit(11,s,n+12,l*.67,v-18);
      if((soft&&b%2)||k===6||k===11) hit(5,s,n+12,l*.74,v-8);
      if((k===2||k===8)&&b%2) hit(6,s,n+12,l*.88,v-15);
      if(k===8&&b%2===0&&l>1) hit(13,s,n-12,l,75,'ah');
      if((k===5||k===11||k===12)&&l>=2) hit(13,s,n,l*.96,v-9,i%2?'ah':'ya');
    }
    if((dance||lift)&&b%2===0) for(let j=0;j<8;j++) hit(5,j*2,[74,81,82,81,79,78,75,78][j],1.4,70+(j%2)*15);
    if(stop) hit(9,8,69,4.5,95,'ya');
  }
  return rows;
}
