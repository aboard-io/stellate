// node tools/lab_presets_check.mjs [--ears | --ears3 | --ears4] [LAB or exact title ...]
// The dry pass removes only the monitor gain. Never normalize a wet render.
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {song} from './turns.mjs';
import {loud} from './labs-audio.mjs';
import offline from './spl-engine.js';
import {layout} from './spl_labs.mjs';
await import('../ui/audition.js');
const river=JSON.parse(readFileSync('ui/songs/river.json','utf8'));
/** @typedef {{push:(a:Float32Array,b:Float32Array)=>void,finish:()=>{lufsI:number|null,bands:number[]}}} Meter
 * @typedef {{user:number,system:number}} Usage
 * @typedef {{S88Audition:{sung:(insert:null)=>{tracks:object[]}}, S88App:{referenceMath:{hz:(band:number)=>number,meter:(rate:number,peaks:boolean)=>Meter}},
 * S88:{LABS:Record<string,{mix:number}>,labCost:(type:string,p:number[])=>number}}} Page */
/** @param {unknown} w @returns {asserts w is Page} */
function requireStudio(w) {
  assert.ok(w && typeof w==='object' && 'S88' in w && 'S88Audition' in w && 'S88App' in w);
}
/** @param {unknown} p @returns {asserts p is {cpuUsage:(before?:Usage)=>Usage}} */
function requireClock(p) {
  assert.ok(p && typeof p==='object' && 'cpuUsage' in p && typeof p.cpuUsage==='function');
}
/** @type {unknown} */
const host=window;
/** @type {unknown} */
const clock=process;
requireStudio(host);
requireClock(clock);
const page=host, cpuTime=clock;
const rate=48000, frames=4*rate;
// The listener's plain song is INIT with three one-bar patterns.
// Step, note, length and velocity. Both sets use the studio singer.
const plain=JSON.parse(readFileSync('ui/songs/init.json','utf8'));
[
  [[0,0,1,100],[8,0,1,100],[10,0,1,80],[4,1,1,100],[12,1,1,100],
    ...Array.from({length:8},(_,i)=>[2*i,2,1,i%2?70:90])],
  [[0,33,3,100],[4,33,2,100],[8,36,3,100],[12,31,3,100]],
  [[0,57,7,100],[0,60,7,100],[0,64,7,100],[8,55,7,100],[8,60,7,100],[8,64,7,100]]
].forEach((notes,i)=>{
  plain.tracks[i].patterns[0].notes=notes.map(([s,n,l,v])=>({s,n,l,v,p:100,c:0,r:1,o:0}));
});
const sources=['river','plain'].flatMap(set=>['drums','bass','chord','voice','mix'].map(
  (source,index)=>({set,source,index})));
// Maximum admitted cost in each bank before expansion (model.labCost).
const limits={FUZZLAB:1524,FILTERLAB:971,LIMITLAB:1009,FREQLAB:1143,DELAYLAB:691,
  VERBLAB:1403,MODLAB:1095,PITCHLAB:1199,BEATLAB:639};
// The first twelve are listening picks. The last four need a second opinion.
const listens=[
  ['Torn ribbon','chord'],['Rolling bias','chord'],['Guitar vowel pedal','bass'],
  ['Alternating attack','drums'],['Clear the lead','mix'],['Swaying presence','voice'],
  ['Dotted climb','chord'],['Triplet pendulum','drums'],['Stairwell answer','drums'],
  ['Empty platform','voice'],['Eighth note fan','mix'],['Crossed detune','voice'],
  ['Glass string shimmer','chord'],['Metallic keys','chord'],
  ['Thin machine choir','voice'],['Grain behind the keys','mix']
];
// Floors rounded down from the weakest approved examples per set:
// Stairwell answer and Triplet pendulum on drums, Metallic keys on
// River chords, Dotted climb on plain chords, Empty platform on voice.
// Bass and mix had no approved examples. Require 2 on both.
const floors=new Map([
  ['drums',[0.906,1.463]], ['bass',[2,2]], ['chord',[1.2,2.263]],
  ['voice',[3.715,3.715]], ['mix',[2,2]]
]);
// Quiet repairs must actually cut the advertised band on both targets.
// Bounds in Hz, measured on the same loudness-matched spectrum.
const subtle=new Map([
  ['Bass fret control',[1800,4000]], ['Plosive screen',[75,150]],
  ['Vocal box cut',[300,500]], ['Guitar squeak',[3000,6000]],
  ['Bass cabinet notch',[80,125]], ['Bus rumble guard',[20,50]]
]);
assert(subtle.size<=12);
const retakes=['Guitar vowel pedal','Alternating attack','Clear the lead',
  'Swaying presence','Eighth note fan','Crossed detune','Thin machine choir',
  'Grain behind the keys'];
// One dry/wet pair per revised recipe, including restored originals and
// settings removed because the active processors never read them.
const revisions=[
  ['Stepped spectrum','chord'],['Low end stays put','bass'],
  ['Guitar octave left','chord'],['High breath right','voice'],['Crossed detune','voice'],
  ['Eighth note walk','drums'],['Turning sixteenths','mix'],['Nervous repeat','drums'],
  ['Dotted seams','drums'],['Reverse bass skid','bass'],['Low piano answer','chord'],
  ['Drum dropout','drums'],['Bass octave floor','bass'],['Stuttering vowels','voice'],
  ['Eighth note fan','mix'],['Torn ribbon','chord'],['Forest clearing','voice']
];
const revised=process.argv.includes('--ears4');
const plainEars=process.argv.includes('--ears3');
const ears=new Map();
if(revised) {
  for(const [i,[name,source]] of revisions.entries())
    ears.set(name,{source,id:String(i+1).padStart(2,'0')});
} else if(plainEars || process.argv.includes('--ears')) {
  for(const [i,[name,source]] of listens.entries()) {
    if(!name || (plainEars && !retakes.includes(name))) continue;
    const number=plainEars?retakes.indexOf(name)+1:i<12?i+1:i-11;
    ears.set(name,{source,id:(plainEars?'':i<12?'pick-':'doubt-')+String(number).padStart(2,'0')});
  }
}
/** @typedef {[Float32Array,Float32Array]} Pair */
/** @param {number} n @returns {Pair} */
const stereo=n=>[new Float32Array(n),new Float32Array(n)];
/** @param {string} file @param {Pair[]} clips @param {number} gain */
function wav(file,clips,gain) {
  const bytes=clips.length*6*rate*4, b=Buffer.alloc(44+bytes);
  b.write('RIFF'); b.writeUInt32LE(bytes+36,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(2,22);
  b.writeUInt32LE(rate,24); b.writeUInt32LE(rate*4,28); b.writeUInt16LE(4,32);
  b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(bytes,40);
  let at=44;
  for(const x of clips) for(let i=0;i<rate*6;i++) for(const ch of x) {
    b.writeInt16LE(Math.round(32767*gain*Number(ch[i])),at);
    at+=2;
  }
  const dir=revised?'build/ears4':plainEars?'build/ears3':'build/ears';
  mkdirSync(dir,{recursive:true});
  writeFileSync(dir+'/'+file+'.wav',b);
}

/** @param {Pair} x @param {number} level @param {number[]} bands */
function fingerprint(x,level,bands) {
  // Normalize each fingerprint for gain. 25 ms windows retain attacks,
  // rests, delayed energy and changes in left/right and mid/side balance.
  const env=[],width=[];
  let total=0;
  for(let at=0;at<x[0].length;at+=1200) {
    let l=0,r=0,s=0;
    for(let j=at;j<at+1200;j++) {
      const a=Number(x[0][j]),b=Number(x[1][j]);
      l+=a*a; r+=b*b; s+=(a-b)**2/2;
    }
    total+=l+r;
    env.push(Math.sqrt(l+r)); width.push(Math.sqrt(l)-Math.sqrt(r),Math.sqrt(s));
  }
  const norm=Math.sqrt(total);
  return [...bands.map(v=>Math.max(-55,v-level)/Math.sqrt(bands.length)),
    ...env.map(v=>10*v/norm),...width.map(v=>10*v/norm)];
}

/** @param {number[]} a @param {number[]} b */
function squared(a,b) {
  return a.reduce((d,v,j)=>d+(v-Number(b[j]))**2,0);
}

async function bench() {
  const e=await offline(rate);
  /** @param {unknown} data */
  function start(data) {
    e.call('stop'); e.call('allOff');
    assert.equal(e.call('setSong',JSON.stringify(data)),true);
    for(let i=0;i<30;i++) e.process(128);
    e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
  }
  /** @param {Pair} x @param {number} from @param {number} to */
  function play(x,from,to) {
    for(let i=from;i<to;i+=128) e.process(128).forEach((ch,c)=>x[c]?.set(ch,i));
    assert.deepEqual(e.status().left||[],[]);
  }
  const input=sources.map(({set,source:name,index:i})=>{
    const score=set==='river'?river:plain;
    const track=i===3?page.S88Audition.sung(null).tracks[0]:score.tracks[i];
    start(i===4?score:song({...track,sends:[],inserts:[],level:80,pan:0,follow:'OFF'}));
    const raw=stereo(frames);
    play(raw,0,frames);
    const gain=10**((-20-loud(raw))/20), data=new Float32Array(2*frames);
    for(let j=0;j<frames;j++) for(const c of [0,1])
      data[2*j+c]=gain*Number(raw[c]?.[j])*Math.min(1,(frames-j)/480);
    const media=e.call('audioPut',0,{name,rate},Buffer.from(data.buffer).toString('base64'));
    assert(media>0);
    return {media,at:0,len:frames,lock:0};
  });
  /** @param {number} i @param {{type:string,p:number[],mix:number,labClock?:number[]}} [unit] */
  function render(i,unit) {
    e.call('stop'); e.call('setSong',JSON.stringify(song({level:0})));
    for(let j=0;j<8;j++) e.process(128);
    start(song({mode:4,level:100,clips:[input[i]],inserts:unit?[{...unit,on:1}]:[]},{master:20}));
    const x=stereo(6*rate);
    const before=cpuTime.cpuUsage();
    play(x,0,x[0].length);
    const cpu=cpuTime.cpuUsage(before);
    let tail=0,peak=0,seconds=6;
    /** @param {Pair} chunk */
    function scan(chunk) {
      tail=0;
      for(const ch of chunk) for(let j=0;j<ch.length;j++) {
        const a=Math.abs(Number(ch[j]));
        peak=Math.max(peak,a);
        if(j>=ch.length-rate/2) tail=Math.max(tail,a);
      }
      assert(Number.isFinite(peak),'nonfinite audio');
    }
    scan(x);
    const extra=stereo(rate);
    while(seconds<15 && (tail>1e-6 || (unit?.type==='DELAYLAB' && seconds<10))) {
      play(extra,0,rate); scan(extra); seconds++;
    }
    return {x,...analyze(x),peak,tail,seconds,cpuMs:(cpu.user+cpu.system)/1000};
  }
  /** @param {Pair} x */
  function analyze(x) {
    const meter=page.S88App.referenceMath.meter(rate,false);
    meter.push(x[0].subarray(0,frames),x[1].subarray(0,frames));
    const {lufsI,bands}=meter.finish();
    assert(Number.isFinite(lufsI),'silent phrase');
    return {level:Number(lufsI),bands:Array.from(bands,Number)};
  }
  const dry=input.map((_,i)=>{
    const ref=render(i);
    // Pitch.h delays the direct path by 55 ms during pitch analysis.
    // A late attack alone must not earn a preset a high score.
    const late=stereo(ref.x[0].length), offset=Math.round(rate*.055);
    for(const c of [0,1]) late[c]?.set(ref.x[c]?.subarray(0,-offset)??[],offset);
    const {level,bands}=analyze(late);
    return {...ref,f:fingerprint(ref.x,ref.level,ref.bands),late:fingerprint(late,level,bands)};
  });
  /** @param {string} name @param {{type:string,p:number[],mix:number,labClock?:number[]}} unit */
  function measure(name,unit) {
    return dry.map((ref,i)=>{
      const {x,level,bands,peak,tail,seconds,cpuMs}=render(i,unit);
      const gain=10**((-20-ref.level)/20);
      const ear=ears.get(name);
      if(ear && ear.source===sources[i]?.source && sources[i]?.set==='plain') { // (listeners only ever get the plain patterns, never RIVER)
        wav(revised?ear.id:ear.id+'-'+name.replaceAll(' ','-')+'-'+ear.source,[ref.x,x],gain);
      }
      const f=fingerprint(x,level,bands);
      const dryDistance=Math.sqrt(unit.type==='PITCHLAB' ?
        Math.min(squared(f,ref.f),squared(f,ref.late)) : squared(f,ref.f));
      return {set:sources[i]?.set,source:sources[i]?.source,dryDistance,lu:level-ref.level,peak:20*Math.log10(peak*gain),
        tail:20*Math.log10(Math.max(1e-9,tail*gain)),seconds,cpuMs,f};
    });
  }
  /** @param {number} i @param {number[]} f @param {number[]} range */
  function cut(i,f,range) {
    const ref=dry[i];
    assert(ref);
    const n=ref.bands.length;
    let db=0;
    for(let j=0;j<n;j++) {
      const hz=page.S88App.referenceMath.hz(j);
      if(hz>=Number(range[0]) && hz<=Number(range[1]))
        db=Math.max(db,(Number(ref.f[j])-Number(f[j]))*Math.sqrt(n));
    }
    return db;
  }
  return {measure,cut,free:()=>e.free()};
}

/** @typedef {ReturnType<Awaited<ReturnType<typeof bench>>['measure']>} Results */
/** @param {Results} a @param {Results} b */
export function distance(a,b) {
  return Math.sqrt(a.reduce((sum,row,i)=>sum+squared(row.f,b[i]?.f??[]),0)/a.length);
}
/** @param {string[]} only */
export async function check(only=[]) {
  const rig=await bench(), report=[];
  try {
    for(const [type,max] of Object.entries(limits)) {
      const lab=await layout('use "'+type.toLowerCase()+'"');
      const bank=[],pairs=[];
      for(const [index,[name,settings,mix,,about,target,labClock]] of lab.bank.entries()) {
        const original=index<lab.nativeBank.length;
        if(!original) assert(floors.has(target),name+' needs a listening source');
        if(only.length && !only.includes(name) && !only.includes(type)) continue;
        const p=lab.fields.map((/** @type {[string,string,number]} */ [id,,v])=>settings[id]??v);
        const cost=page.S88.labCost(type,p);
        const results=rig.measure(name,{type,p,labClock,mix:mix<0?Number(page.S88.LABS[type]?.mix):mix});
        const flags=[];
        if(cost>max) flags.push('cost');
        if(results.some(x=>x.peak>0)) flags.push('peak');
        if(results.some(x=>x.tail>-80)) flags.push('tail');
        if(results.some(x=>x.lu>1.5 && !/\blouder\b/i.test(about) ||
          x.lu< -1.5 && !/\bquieter\b/i.test(about))) flags.push('level');
        for(const other of bank) pairs.push({a:other.name,b:name,d:distance(results,other.results)});
        bank.push({name,results});
        const minDry=Math.min(...results.map(x=>x.dryDistance));
        assert(Number.isFinite(minDry),name);
        const range=original?undefined:subtle.get(name);
        const quiet=!!range;
        const cuts=range?results.flatMap((r,i)=>r.source===target?[rig.cut(i,r.f,range)]:[]):[];
        if(quiet && (cuts.length!==2 || Math.min(...cuts)<1)) flags.push('weak cut');
        const faint=results.filter(r=>{
          if(!original && r.source!==target) return false;
          const floor=floors.get(r.source??'')?.[r.set==='river'?0:1];
          assert(floor);
          return r.dryDistance<(quiet?0.3:floor);
        }).map(r=>r.set+'/'+r.source);
        if(!original && faint.length) flags.push('faint');
        const row={type,name,cost,original,target,quiet,minDry,faint,flags,
          ...(range && {bandHz:range,cutDb:cuts}),results:results.map(({f,...v})=>v)};
        report.push(row);
        console.log(type,name,cost,'LU',...results.map(x=>x.lu.toFixed(2)),
          'dry',...results.map(x=>x.dryDistance.toFixed(3)),
          'min',minDry.toFixed(3),target??'original',quiet?'cut dB '+cuts.map(v=>v.toFixed(2)).join('/') : '',flags.join(','));
        if(original && faint.length) console.log('faint',type,name,faint.join(', '));
      }
      pairs.sort((a,b)=>a.d-b.d);
      for(const q of pairs.filter((q,i)=>i<3||q.d<0.25))
        console.log('nearest',type,q.d.toFixed(4),q.a,'/',q.b);
      for(const q of pairs.filter(q=>q.d<0.25)) report.find(r=>r.type===type && r.name===q.b)?.flags.push('near '+q.a);
    }
  } finally {rig.free();}
  assert(report.length);
  for(const wanted of only) assert(report.some(x=>x.type===wanted || x.name===wanted),wanted);
  return report;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const args=process.argv.slice(2);
  console.log('Dry distances in order',sources.map(r=>r.set+'/'+r.source).join(' '));
  const only=args.filter(x=>x!=='--ears' && x!=='--ears3' && x!=='--ears4');
  const rows=await check(only);
  mkdirSync('build',{recursive:true});
  writeFileSync('build/lab-measures.json',JSON.stringify(rows,null,2));
  if(!only.length) {
    const faint=rows.filter(r=>r.original && r.faint.length);
    writeFileSync('build/lab-faint.txt',faint.map(r=>
      [r.type,r.name,r.minDry.toFixed(3),r.faint.join(', ')].join(' ')).join('\n')+'\n');
  }
  if(revised) {
    const names=rows.filter(r=>ears.has(r.name)).map(r=>{
      const {id,source}=ears.get(r.name);
      return id+'.wav  '+r.type+'  '+r.name+'  '+source;
    }).sort();
    if(!only.length) assert.equal(names.length,revisions.length);
    writeFileSync('build/ears4-names.txt',names.join('\n')+'\n');
  }
  const failures=rows.filter(r=>r.flags.length);
  console.log(rows.length,'presets,',failures.length,'to review');
  if(failures.length) process.exitCode=1;
}
