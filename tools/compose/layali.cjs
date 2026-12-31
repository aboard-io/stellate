// One score, from an empty document through public commands only.
// node tools/compose/layali.cjs --write saves the editable rehearsal under build/.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const H = require('../../tests/headless.js').boot();
const parts = ['Balcony','Call','Answer','Closer','Drop','Turn','Strings','Breath','Return','Lift','Final dance','High answer','Last dance','Dawn'];
/** @typedef {[string, string, number, number, number, number]} LayaliPlayer */
// Preset, strip name, level, pan, room and echo sends.
/** @type {LayaliPlayer[]} */
const band = [
  ['Hard club machine kit','Floor',99,0,0,0],
  ['World kit, model','Darbuka and riq',68,12,10,0],
  ['Boom sub bass','Sub',96,0,0,0],
  ['Reese bass','Pulse',76,0,0,0],
  ['Oud, model','Oud',86,-12,10,0],
  ['Qanun, model','Qanun',64,22,10,0],
  ['Ney, model','Ney',71,6,17,4],
  ['Violin section, model','Violins',71,-12,23,0],
  ['Cello, model','Cello',68,9,16,0],
  ['Mezzo-soprano, sung','Ya leil',50,0,14,5],
  ['Saz, model','Saz',69,-5,11,6],
  ['Pulse lead','Octave',58,14,10,0],
  ['Slow strings, model','Silk',62,4,22,0],
  ['Chorus of women, sung','Replies',54,10,24,8],
  ['Club kit','Kick attack',85,0,0,0],
  ['Fat saw bass','Offbeat',72,-6,0,0]
];
/** @typedef {(t: number, s: number, n: number, l?: number, v?: number, w?: string) => void} LayaliHit */
/** @typedef {(hit: LayaliHit, k: number, b: number, dance: boolean, lift: boolean) => void} LayaliPlay */
/** @param {LayaliPlay} [bayati] @param {{ sections?: { [k: number]: LayaliPlayer } }} [strings] */
async function play(bayati, strings) {
  const players = band.map((p,t)=>strings?.sections?.[t] || p);
  const mode = bayati ? 'Bayati' : 'Hijaz';
  await H.ready;
  /** @type {HeadlessComposeWin} */
  const win = Reflect.get(Object(globalThis), 'window');
  /** @type {HeadlessComposeModel} */
  const HM = Reflect.get(H, 'M');
  const C = win.S88C, song = () => HM.song;
  let count = 0;
  /** @param {string} id @param {object} [args] */
  async function act(id, args = {}) {
    const result = await C.run(id,args);
    if (!result.ok) throw Error(id+' '+JSON.stringify(args).slice(0,100)+' '+result.why);
    count++;
  }
  await act('song.init');
  /** @type {[string, string | number][]} */
  const songProps = [['name',strings?'Layali • Bayati Strings':bayati?'Layali • بياتي':'Layali • ليالي'],['bpm',126]];
  for (const [id,value] of songProps) await act('song.'+id,{value});
  await act('scale.write',{text:'D '+mode});
  if(bayati) assert.equal(song().tuning?.scale?.[1],150);
  else assert.ok(!song().tuning);
  assert.equal(song().theory?.scale,'scale/arab/'+mode.toLowerCase());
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
  console.log('Band and form',count,song().tracks.length,song().sections.length,(song().buses ?? []).map(b=>b.name).join(', '));
  /** @param {number} k */
  const scene = k=>win.S88Edits.sceneOf(song(),k);
  for (const [k,name] of parts.entries()) {
    assert.equal((scene(k).name ?? '').toLowerCase(),name.toLowerCase());
    for (const [t,notes] of score(k,bayati,strings).entries()) {
      if (!notes.length) continue;
      notes.sort((a,b)=>a.s-b.s||a.n-b.n);
      await act('cell.newNotes',{k,t,notes,len:64,open:false});
      const pat = song().tracks[t]?.patterns?.[scene(k).pats[t] ?? 0];
      assert.equal(pat?.notes?.length,notes.length,name+' '+(players[t]?.[1] ?? ''));
    }
  }
  await act('section.transition',{k:3,mode:'DROPIFY'});
  await act('section.transition',{k:9,mode:'TAKEOFF'});
  assert.equal(song().key,2);
  const lead = strings ? 7 : 4;
  const solo = song().tracks[lead]?.patterns?.[scene(0).pats[lead] ?? 0]?.notes ?? [];
  if(bayati) assert.ok(solo.some((n,i)=>n.n%12===4&&solo[i+1]?.n===n.n-2));
  else assert.ok(solo.some(n=>n.s===7 && n.o===40 && n.n===63), 'oud pickup keeps its timing');
  for(const t of [4,5,6,7,10]) assert.ok((players[t]?.[0] ?? '').endsWith(', model') && song().tracks[t]?.patch?.name===players[t]?.[0]);
  for(const [t,tr] of song().tracks.entries()) if (tr.mode!==3) {
    for (const p of (tr.patterns ?? [])) for (const n of (p.notes ?? []))
      assert.ok((bayati?[0,2,3,5,7,8,10]:[0,1,4,5,7,8,10]).includes((n.n-2+12)%12), (players[t]?.[1] ?? '')+' outside D '+mode+': '+n.n);
  }
  assert.equal(song().sections[3]?.transition?.mode,'DROPIFY');
  assert.equal(song().tracks[2]?.inserts?.[0]?.keyPad,0);
  assert.ok(song().tracks[9]?.patterns?.some(p=>p.notes?.some(n=>n.w==='ya')));
  assert.deepEqual(win.S88Schema.validate(song()),[]);
  console.log('Score',count,'commands',song().tracks.reduce((n,t)=>n+(t.patterns ?? []).reduce((s,p)=>s+(p.notes ?? []).length,0),0),'notes');
  if (process.argv.includes('--write')) {
    fs.mkdirSync('build/layali',{recursive:true});
    fs.writeFileSync(strings?'build/layali/Layali-Strings.json':bayati?'build/layali/Layali-Bayati.json':'build/layali/Layali.json',JSON.stringify(song()));
  }
}
/** @param {LayaliPlay} [bayati] @param {{ sections?: { [k: number]: LayaliPlayer } }} [strings] */
module.exports = (bayati,strings) => play(bayati,strings).catch(e=>{console.log(e,H.errors.slice(-1));process.exitCode=1});
if(process.argv[1]&&/[\\/]layali\.cjs$/.test(process.argv[1])) module.exports();

// D Hijaz. The oud leans up to G, then falls back to D through F# and Eb.
// Leave space for the reply rather than harmonising each sixteenth.
/** @type {[number, number, number, number][][]} */
const opening = [
  [[0,50,3,110],[2.6,57,1,67],[4,62,3,119],[7.4,63,.53,68],[8,66,2,103],
   [10.1,67,1.7,115],[11.9,66,.51,81],[12.5,67,.48,63],[13,66,1.5,91],[14.6,63,1.25,83]],
  [[0,62,5,119],[6,50,2,80],[11,57,1.6,65],[14,60,1,77],[15,62,.8,92]],
  [[0,67,1.3,113],[1.5,66,.45,65],[2,67,1.6,99],[4,69,2.8,118],[7,70,.55,64],
   [7.65,69,1,89],[9,67,2.6,99],[12,66,1.7,89],[14,63,1.6,76]],
  [[0,62,2,113],[3,62,.7,81],[4,60,1.7,74],[6,57,2,94],[9,60,.84,72],[10,62,5,116]]
];
/** @typedef {[number, number, number]} LayaliTriple */
/** @type {LayaliTriple[][]} */
const call = [
  [[0,67,3],[3,66,1],[4,67,2],[6,69,5],[12,67,2],[14,66,2]],
  [[0,63,2],[2,66,1],[3,63,1],[4,62,6]],
  [[0,69,3],[3,70,1],[4,69,2],[6,67,5],[12,66,2],[14,67,1]],
  [[0,66,3],[3,63,1],[4,62,6]]
];
/** @type {LayaliTriple[][]} */
const refrain = [
  [[0,69,2],[3,69,1],[4,70,1],[5,69,2],[7,67,2],[10,66,3],[14,63,1],[15,66,1]],
  [[0,67,3],[3,66,1],[4,63,2],[6,62,4],[12,62,1],[13,63,1],[14,66,2]],
  [[0,69,2],[3,69,1],[4,70,1],[5,72,2],[7,74,3],[10,72,2],[12,70,1],[13,69,3]],
  [[0,67,2],[2,66,1],[3,67,1],[4,69,2],[6,67,2],[8,66,3],[11,63,1],[12,62,3]]
];
/** @type {LayaliTriple[][]} */
const answer = [
  [[0,74,3],[3,72,1],[4,70,2],[7,69,4],[12,67,2],[14,69,2]],
  [[0,70,3],[3,69,1],[4,67,3],[7,66,3],[11,63,1],[12,62,3]],
  [[0,62,1],[1,63,1],[2,66,2],[4,67,2],[6,69,3],[10,70,2],[12,72,2],[14,74,1]],
  refrain[3] ?? []
];
/** @typedef {{ s: number, n: number, l: number, v: number, w?: string }} LayaliNote */
/** @param {number} k @param {LayaliPlay} [bayati] @param {{ sections?: { [k: number]: LayaliPlayer } }} [strings] @returns {LayaliNote[][]} */
function score(k,bayati,strings) {
  /** @type {LayaliNote[][]} */
  const rows=band.map(()=>[]);
  const dance=[4,5,6,10,11,12].includes(k), lift=k===3||k===9;
  const soft=[0,1,2,7,8,13].includes(k), phrase=soft?call:[5,11].includes(k)?answer:refrain;
  for(let b=0;b<4;b++) {
    /** @type {LayaliHit} */
    const hit=(t,s,n,l=1,v=96,w='')=>rows[t]?.push({s:b*16+s,n,l,v,...(w?{w}:{})});
    if(k===0) {
      if(bayati) bayati(hit,k,b,dance,lift);
      else {
        for(const note of (opening[b] ?? [])) hit(4,...note);
        if(b===1) for(const [i,n] of [79,78,79,78,75,74,75,74].entries())
          hit(5,3+i*.83,n,i===7?3:.78,i%2?75:99);
        if(b===2) hit(8,0,50,14,58);
        if(b===3) for(const [s,n,l] of [[0,67,3],[3,66,2],[5,63,1],[6,66,1],[7,63,2],[10,62,5]]) hit(6,s ?? 0,n ?? 62,l ?? 1,87);
      }
      if(b>=2) {
        for(const s of [0,8]) hit(1,s,0,1,114);
        for(const s of (b===2?[2,6,12]:[2,6,11,12,14,15])) hit(1,s,1,1,s%2?55:97);
        for(const s of [3,5,10,13]) hit(1,s,3,1,49);
      }
      continue;
    }
    const root=soft?38:([38,38,31,38][b] ?? 38);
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
    if(k!==7&&k!==13) {
      for(const s of [0,8]) hit(1,s,0,1,s?84:112);
      for(const s of (b===3?[2,5,7,10,11,12,14,15]:[2,5,6,12,15])) if(!stop||s<14) hit(1,s,1,1,s%2?63:109);
      for(const s of [2,6,10,14]) if(!stop||s<14) hit(1,s,3,1,s===6?87:58);
    }
    if(strings) { bayati?.(hit,k,b,dance,lift); continue; }
    if(bayati) {
      if(k!==13&&k!==7&&!stop) hit(8,0,root+12,b%2?2:9,63);
      if(!soft&&b%2===0) hit(12,0,root+24,12,64);
      bayati(hit,k,b,dance,lift);
      continue;
    }
    if((!dance||k===6)&&!stop) {
      hit(8,0,root+12,13,76);
      hit(8,14,fifth+12,1.8,60);
    }
    if(!soft) hit(12,0,root+24,stop?6:15,74);
    if(lift||k===5||k===11) {
      for(const [i,s] of [0,3,6,8,11,14].entries()) if(!stop||s<8)
        hit(4,s,[root+12,fifth+12,root+24,fifth+12,root+24,fifth+12][i] ?? root+12,1.9,i%3?78:108);
    }
    for(const [i,[s,n,l]] of (phrase[b] ?? []).entries()) {
      if(stop&&s>=8) continue;
      const v=i%3?89:110;
      if(k===7||k===13) hit(k===7?6:4,s,n,l*.94,v);
      if(k===7&&b===3&&s>=8) hit(9,s,69,l,75,'ah');
      if(k===1) hit(b<2?6:7,s,n+(b<2?12:0),l*.93,v);
      if(k===8 || (k===2 && b%2)) hit(9,s,n,l*.97,v,['ya','lay','lee','ah','ya','lay','lee'][i%7]);
      if(dance||lift||k===2) hit(7,s,n+(k===6||k===12?12:0),l*.9,v-9);
      if(dance&&k!==6) hit(10,s,n,l*.84,v);
      if(k===10||k===12) hit(11,s,n+12,l*.67,v-18);
      if(k===6||k===11) hit(5,s,n+12,l*.74,v-8);
      if((k===2||k===8)&&b%2===0) hit(6,s,n,l*.88,v-15);
      if(k===8&&b%2===0&&l>1) hit(13,s,n-12,l,75,'ah');
      if((k===5||k===11||k===12)&&l>=2) hit(13,s,n,l*.96,v-9,i%2?'ah':'ya');
    }
    if([1,2,8].includes(k)) {
      if(b%2) for(const [i,n] of [62,63,66,67,66,63,62].entries())
        hit(k===2?5:4,10+i*.8,n+(k===2?12:0),i===6?1.1:.73,i%2?71:96);
      else for(const s of [0,6,12]) hit(4,s,s===6?57:50,1.8,s?75:98);
    }
    if((dance||lift)&&b%2===0) for(let j=0;j<8;j++) hit(5,j*2,[74,81,82,81,79,78,75,78][j] ?? 74,1.4,70+(j%2)*15);
    if(stop) hit(9,8,69,4.5,95,'ya');
  }
  return rows;
}
