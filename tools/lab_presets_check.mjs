// node tools/lab_presets_check.mjs [--ears] [LAB or exact title ...]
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
 * @typedef {{S88Audition:{sung:(insert:null)=>{tracks:object[]}}, S88App:{referenceMath:{meter:(rate:number,peaks:boolean)=>Meter}},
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
const sources=['drums','bass','chord','voice','mix'];
// Maximum admitted cost in each bank before expansion (model.labCost).
const limits={FUZZLAB:1524,FILTERLAB:971,LIMITLAB:1009,FREQLAB:1143,DELAYLAB:691,
  VERBLAB:1403,MODLAB:1095,PITCHLAB:1199,BEATLAB:639};
// The first twelve are listening picks. The last six need a second opinion.
const listens=[
  ['Torn ribbon','chord'],['Rolling bias','chord'],['Guitar vowel pedal','bass'],
  ['Alternating attack','drums'],['Clear the lead','mix'],['Swaying presence','voice'],
  ['Dotted climb','chord'],['Triplet pendulum','drums'],['Stairwell answer','drums'],
  ['Empty platform','voice'],['Eighth note fan','mix'],['Crossed detune','voice'],
  ['Bass teeth','bass'],['Glass string shimmer','chord'],['Metallic keys','chord'],
  ['Chopped tail','drums'],['Thin machine choir','voice'],['Grain behind the keys','mix']
];
const ears=new Map(process.argv.includes('--ears')?listens.map(([name,source],i)=>
  [name,{source,id:(i<12?'pick-':'doubt-')+String(i<12?i+1:i-11).padStart(2,'0')}]):[]);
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
  mkdirSync('build/ears',{recursive:true});
  writeFileSync('build/ears/'+file+'.wav',b);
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
  const input=sources.map((name,i)=>{
    const track=i===3?page.S88Audition.sung(null).tracks[0]:river.tracks[i];
    start(i===4?river:song({...track,sends:[],inserts:[],level:80,pan:0,follow:'OFF'}));
    const raw=stereo(frames);
    play(raw,0,frames);
    const gain=10**((-20-loud(raw))/20), data=new Float32Array(2*frames);
    for(let j=0;j<frames;j++) for(const c of [0,1])
      data[2*j+c]=gain*Number(raw[c]?.[j])*Math.min(1,(frames-j)/480);
    const media=e.call('audioPut',0,{name,rate},Buffer.from(data.buffer).toString('base64'));
    assert(media>0);
    return {media,at:0,len:frames,lock:0};
  });
  /** @param {number} i @param {{type:string,p:number[],mix:number}} [unit] */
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
    const meter=page.S88App.referenceMath.meter(rate,false);
    meter.push(x[0].subarray(0,frames),x[1].subarray(0,frames));
    const {lufsI,bands}=meter.finish();
    assert(Number.isFinite(lufsI),'silent phrase');
    return {x,level:Number(lufsI),bands:Array.from(bands,Number),peak,tail,seconds,cpuMs:(cpu.user+cpu.system)/1000};
  }
  const dry=input.map((_,i)=>render(i));
  /** @param {string} name @param {{type:string,p:number[],mix:number}} unit */
  function measure(name,unit) {
    return dry.map((ref,i)=>{
      const {x,level,bands,peak,tail,seconds,cpuMs}=render(i,unit);
      const gain=10**((-20-ref.level)/20);
      const ear=ears.get(name);
      if(ear && ear.source===sources[i]) {
        wav(ear.id+'-'+name.replaceAll(' ','-')+'-'+ear.source,[ref.x,x],gain);
      }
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
      const f=[...bands.map(v=>Math.max(-55,v-level)/Math.sqrt(bands.length)),
        ...env.map(v=>10*v/norm),...width.map(v=>10*v/norm)];
      return {source:sources[i],lu:level-ref.level,peak:20*Math.log10(peak*gain),
        tail:20*Math.log10(Math.max(1e-9,tail*gain)),seconds,cpuMs,f};
    });
  }
  return {measure,free:()=>e.free()};
}

/** @typedef {ReturnType<Awaited<ReturnType<typeof bench>>['measure']>} Results */
/** @param {Results} a @param {Results} b */
export function distance(a,b) {
  return Math.sqrt(a.reduce((sum,row,i)=>sum+row.f.reduce((d,v,j)=>d+(v-Number(b[i]?.f[j]))**2,0),0)/a.length);
}
/** @param {string[]} only */
export async function check(only=[]) {
  const rig=await bench(), report=[];
  try {
    for(const [type,max] of Object.entries(limits)) {
      const lab=await layout('use "'+type.toLowerCase()+'"');
      const bank=[],pairs=[];
      for(const [name,settings,mix,,about] of lab.bank) {
        if(only.length && !only.includes(name) && !only.includes(type)) continue;
        const p=lab.fields.map((/** @type {[string,string,number]} */ [id,,v])=>settings[id]??v);
        const cost=page.S88.labCost(type,p);
        const results=rig.measure(name,{type,p,mix:mix<0?Number(page.S88.LABS[type]?.mix):mix});
        const flags=[];
        if(cost>max) flags.push('cost');
        if(results.some(x=>x.peak>0)) flags.push('peak');
        if(results.some(x=>x.tail>-80)) flags.push('tail');
        if(results.some(x=>x.lu>1.5 && !/\blouder\b/i.test(about) ||
          x.lu< -1.5 && !/\bquieter\b/i.test(about))) flags.push('level');
        for(const other of bank) pairs.push({a:other.name,b:name,d:distance(results,other.results)});
        bank.push({name,results});
        const row={type,name,cost,flags,results:results.map(({f,...v})=>v)};
        report.push(row);
        console.log(type,name,cost,...results.map(x=>x.lu.toFixed(2)),flags.join(','));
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
  const rows=await check(args.filter(x=>x!=='--ears'));
  mkdirSync('build',{recursive:true});
  writeFileSync('build/lab-measures.json',JSON.stringify(rows,null,2));
  const failures=rows.filter(r=>r.flags.length);
  console.log(rows.length,'presets,',failures.length,'to review');
  if(failures.length) process.exitCode=1;
}
