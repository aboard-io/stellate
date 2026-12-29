// Render actual stereo stems and move a single sample through the input and recorder.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import '../ui/export-core.js';
/**
 * @typedef {{ HEAPF32: Float32Array; _s88_input(on: number): void; _s88_in_left(): number; _s88_in_right(): number }} CleanWasm
 * @typedef {{ pieces: unknown; of(...args: unknown[]): Promise<CleanWasm> }} CleanFactory
 * @typedef {{ mix: { pdc: { total: number } } }} CleanStatus
 * @typedef {{
 *   openEngine(factory: CleanFactory, roms: { program: WebAssembly.Module }, rate: number): Promise<OfflineEngine>;
 *   load(eng: OfflineEngine, job: { song: object }): void;
 * }} CleanExport
 * @typedef {{
 *   clock(song: { bpm: number }): object;
 *   split(clip: object, at: number, takes: { rate(): number; len(): number }, clock: object): object[];
 * }} CleanClipsApi
 */
/** @param {unknown} v @returns {v is CleanFactory} */
function isFactory(v) { return typeof v === 'function' && 'pieces' in v && 'of' in v; }
/** @param {unknown} v @returns {v is CleanExport} */
function isExport(v) { return typeof v === 'object' && v !== null && 'openEngine' in v && 'load' in v; }
/** @param {unknown} v @returns {v is CleanStatus} */
function isCleanStatus(v) { return typeof v === 'object' && v !== null && 'mix' in v; }
/** @param {unknown} v @returns {v is CleanClipsApi} */
function isClipsApi(v) { return typeof v === 'object' && v !== null && 'split' in v && 'clock' in v; }
const base=resolve(process.env.S88_ENGINE_DIR || process.env.ENGINE||'ui','s88engine');
const factoryRaw=createRequire(import.meta.url)(base+'.js');
if(!isFactory(factoryRaw)) throw Error('missing engine factory');
const factory=factoryRaw;
const program=await WebAssembly.compile(readFileSync(base+'.wasm'));
const rawX=Reflect.get(globalThis,'S88Export');
if(!isExport(rawX)) throw Error('missing S88Export');
const X=rawX;
const rate=48000;
/** @param {boolean} ok @param {unknown[]} msg */
function check(ok,...msg){ console.log(ok?'ok':'FAIL',...msg); if(!ok)process.exitCode=1; }
/** @param {object} tr @param {Float32Array | null} [pcm] @param {number} [bpm] @param {number} [count] @param {{ bar: number; bpm: number }[]} [tempo] */
async function rig(tr,pcm=null,bpm=120,count=1,tempo=[]){
  /** @type {CleanWasm | undefined} */
  let m;
  const eng=await X.openEngine({pieces:factory.pieces,of:async(/** @type {unknown[]} */ ...a)=>m=await factory.of(...a)},{program},rate);
  const song={v:5,name:'test',bpm,tempo,master:80,seed:7,tracks:Array.from({length:count},()=>({
    name:'test',mode:4,level:100,pan:0,patch:{filter:0},patterns:[{name:'A',len:16,notes:[]}],...tr})),
    scenes:[{id:'a',name:'A',pats:Array(count).fill(0)}],sections:[{scene:'a',bars:8}]};
  if(pcm)eng.takePart({id:1,data:pcm,meta:{rate,name:'test'}});
  X.load(eng,{song});
  eng.openStems();
  eng.call('transport',{mode:'SONG',metro:false,rec:false});
  /** @param {number} n @param {((i: number) => number) | null} [input] @param {number[]} [bench] */
  function run(n,input=null,bench=undefined){
    const x=new Float32Array(n);
    const mod=m;
    if(input && mod)mod._s88_input(1);
    for(let i=0;i<n;i+=128){
      if(input && mod)for(let k=0;k<128;k++)mod.HEAPF32[(mod._s88_in_left()>>2)+k]=mod.HEAPF32[(mod._s88_in_right()>>2)+k]=input(i+k);
      const t=performance.now();eng.process(128);bench?.push(performance.now()-t);
      x.set(eng.stem(0,Math.min(128,n-i))[0],i);
      if(!(i%2048))eng.idle();
    }
    return x;
  }
  return {eng,run};
}
const tone=(/** @type {number} */ i,hz=220)=>Math.sin(i*2*Math.PI*hz/rate);
const stereo=(/** @type {(i: number) => number} */ f)=>Float32Array.from({length:2*rate},(_,i)=>f(i>>1));
const sine=stereo(i=>.5*tone(i));
for(const bpm of [120,137]){
  const {eng,run}=await rig({},null,bpm);
  eng.call('loopIo',{io:700});
  const st=eng.status();
  if(!isCleanStatus(st)) throw Error('missing mix status');
  const late=st.mix.pdc.total+700;
  eng.call('audioRecord',0,0,-1,1);
  run(140000,i=>+(i===Math.round(rate*240/bpm)+24000+late));
  eng.call('audioRecStop');run(2048);eng.status();
  const list=eng.call('audioList');
  if(!Array.isArray(list) || !list[0] || typeof list[0].id!=='number') throw Error('missing take');
  const id=list[0].id;
  const pcmB64=eng.call('audioPcm',id);
  if(typeof pcmB64!=='string') throw Error('missing pcm');
  const buf=Buffer.from(pcmB64,'base64');
  const pos=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4).indexOf(1)/2;
  check(pos===24000,'count in',bpm,pos);
}
for(const [monitor,arm,playOn,want] of /** @type {const} */ ([['OFF',1,false,false],['AUTO',1,false,true],['AUTO',1,true,false],['IN',0,true,true]])){
  const {eng,run}=await rig({monitor,arm});
  if(playOn)eng.call('play');
  const peak=Math.max(...run(4096,i=>tone(i)*.25));
  check((peak>.05)===want,'monitor',monitor,arm,playOn,peak);
}
const len=11936;
for(const bpm of [120,144])for(const mode of ['BEATS','TONES','TEXTURE','FULL','REPITCH']){
  const {eng,run}=await rig({clips:[{media:1,at:0,from:43,len,loops:3,bpm:120,lock:+(bpm!==120),mode}]},sine,bpm);
  eng.call('play');
  const out=run(40000);
  let jump=0;
  for(let k=0;k<=3;k++)for(let i=Math.max(0,Math.round(k*len*120/bpm)-128);i<k*len*120/bpm+128;i++)jump=Math.max(jump,Math.abs((out[i]??0)-(out[i-1]||0)));
  check(jump<.022&&Math.max(...out)>.15,'seams and cuts',mode,bpm,jump);
}
// The same joins going backward, half and double speed, with attack markers.
for(const bpm of [60,240])for(const mode of ['BEATS','TONES','TEXTURE','FULL','REPITCH']){
  const {eng,run}=await rig({clips:[{media:1,at:0,from:43,len,loops:3,bpm:120,lock:1,mode,rev:1,hits:[5000,9300]}]},sine,bpm);
  eng.call('play');
  const out=run(74000);
  let jump=0;
  for(let k=0;k<=3;k++)for(let i=Math.max(0,Math.round(k*len*120/bpm)-4);i<k*len*120/bpm+4;i++)
    jump=Math.max(jump,Math.abs((out[i]??0)-(out[i-1]||0)));
  check(jump<.01&&Math.max(...out)>.08,'reverse join',mode,bpm,jump);
}
{
  const pulse=stereo(i=>+(i===24000));
  for(const mode of ['FULL','BEATS'])for(const hits of [[],[24000]]){
    const {eng,run}=await rig({clips:[{media:1,at:0,lock:1,bpm:120,mode,hits}]},pulse,90);
    eng.call('play');
    const out=run(40000).map(Math.abs),attack=Math.max(...out.slice(31990,32010));
    const ratio=Math.max(...out.slice(28000,31990))/Math.max(...out);
    check(attack>.9 && ratio<.1,'attack stays on time',mode,hits);
    console.log('Impulse at 75% speed, markers',hits.length,'attack',attack,'pre-echo dB',20*Math.log10(ratio));
  }
}
const voice=stereo(i=>{
  let v=0;
  for(let h=1;h<=45;h++)for(const [f,w,g] of /** @type {const} */ ([[700,140,1],[1200,170,.42],[2600,240,.14]]))
    v+=.09*g*Math.exp(-(((h*180-f)/w)**2))*tone(i,h*180);
  return v;
});
/** @param {Float32Array} x @param {number} pitch @param {number} stride */
function center(x,pitch,stride){
  let sum=0,weight=0;
  for(let h=1;h<=45;h++){
    const hz=180*h*2**(pitch/12);
    let re=0,im=0;
    for(let i=12000;i<36000;i++){
      const p=i*2*Math.PI*hz/rate, s=x[i*stride]??0;
      re+=s*Math.cos(p);im+=s*Math.sin(p);
    }
    const a=Math.hypot(re,im);sum+=a*hz;weight+=a;
  }
  return sum/weight;
}
for(const pitch of [-5,5,12]){
  const {eng,run}=await rig({clips:[{media:1,at:0,mode:'FULL',pitch,formantKeep:1}]},voice);
  eng.call('play');
  const ratio=center(run(rate),pitch,1)/center(voice,0,2);
  check(Math.abs(1-ratio)<.08,'formant centroid',pitch,ratio);
}
{
  const {eng,run}=await rig({clips:[{media:1,at:0,mode:'FULL',lock:1,bpm:120}]},voice,90,8);
  eng.call('play');
  /** @type {number[]} */
  const times=[];run(60000,null,times);
  const start=times.shift();times.sort((a,b)=>a-b);
  console.log('8 tracks (ms), start, p90, p99, max',start,...[.90,.99,1].map(p=>times[Math.ceil(times.length*p)-1]));
}
for(const arm of [0,1]) {
  const {eng,run}=await rig({monitor:'AUTO',arm});
  eng.call('audioRecord',0,0,-1,0);
  check(Math.max(...run(4096,i=>tone(i)*.25))>.2,'Auto during recording',arm);
}
/** @param {object[]} clips @param {Float32Array} sound @param {number} n @param {number} [bpm] */
async function play(clips,sound,n,bpm=120) {
  const {eng,run}=await rig({clips},sound,bpm);
  eng.call('play');
  return run(n);
}
const whole={media:1,at:0,lock:0};
{
  const impulse=stereo(i=>+(i===0));
  const hit=await play([{...whole,at:2}],impulse,13000);
  check(hit[12000]===1,'whole take keeps its first sample on beat',hit[12000]);
  const held=stereo(()=>.4);
  const blend=await play([{...whole,len:12000,loops:2,loopXfade:240}],held,24000);
  check(Math.min(...blend.slice(11760,12240))>.39&&(blend[12000]??0)>.55,'equal-power overlap',blend[12000]);
  const bass=await play([{...whole,from:400}],stereo(i=>tone(i,30)),1024);
  check(bass[0]===0&&(bass[120]??1)<.5&&(bass[240]??0)>.5,'5 ms ramp on trimmed bass',bass[120]);
  const env=await play([{...whole,gainEnv:[[0,0],[12000,-12]]}],held,20000);
  check([0,6000,12000,16000].every(i=>Math.abs(20*Math.log10((env[i]??0)/.4)+Math.min(12,i/1000))<.05),'linear dB between breakpoints');
  for(const mode of ['BEATS','TONES','TEXTURE','FULL','REPITCH']) {
    const half={...whole,mode,bpm:120,lock:1,len:24000};
    const join=await play([half,{...half,at:4,from:24000}],held,22000,144);
    check(Math.max(...join.slice(19984,20016))>.18,'warped split keeps its level',mode,join[20000]);
  }
  const texture=await play([{...whole,mode:'TEXTURE',pitch:5,len:11936,loops:3}],sine,36000);
  let slope=0;
  for(let i=1;i<texture.length;i++) slope=Math.max(slope,Math.abs((texture[i]??0)-(texture[i-1]??0)));
  check(slope<.04,'texture slope through grains and loops',slope);
}
for(const extra of [{hits:[6000,18000,30000,42000]},{len:24000,loops:2}]) {
  const {eng,run}=await rig({clips:[{...whole,mode:'FULL',lock:1,bpm:120,...extra}]},voice,90,8);
  eng.call('play');
  /** @type {number[]} */
  const times=[];
  const out=run(60000,null,times);
  const start=times[0], p95=times.sort((a,b)=>a-b)[Math.floor(times.length*.95)]??Infinity;
  check(out.every(Number.isFinite)&&p95<128000/rate,'8 FULL, start/p95/max ms',extra,start,p95,times.at(-1));
}
{
  // A tempo step changes the clock, never the play rate of a free take.
  const pcm=Float32Array.from({length:rate*8},(_,i)=>tone(i>>1)*.4);
  const {eng,run}=await rig({clips:[whole]},pcm,100,1,[{bar:1,bpm:150}]);
  eng.call('play',32,false);
  const out=run(4*rate);
  check(out.every((v,i)=>Math.abs(v-(pcm[2*i]??0))<1e-6),'free take is sample-exact across 100 to 150 BPM');
}

// Compare the entire rendered stem, including the windows on either side of each cut.
const chord=stereo(i=>.28*tone(i)+.18*tone(i,277.18)+.14*tone(i,329.63));
const maxStep=(/** @type {Float32Array} */ x)=>x.reduce((m,v,i)=>i?Math.max(m,Math.abs(v-(x[i-1]??0))):0,0);
for(const mode of ['FULL','BEATS','TEXTURE','TONES','REPITCH']){
  const c={...whole,mode,lock:1,bpm:120};
  const reference=await play([c],chord,40000,144);
  const split=await play(Array.from({length:4},(_,i)=>({...c,at:i*2,from:i*12000,len:12000})),chord,40000,144);
  check(reference.every((v,i)=>v===split[i]),mode,'four slices null exactly');
  const loop=await play([{...c,len:24000,loops:2,loopXfade:480}],chord,21000,144);
  const slope=maxStep(loop.slice(19400,20600));
  check(slope<.045,mode,'chord loop',slope);
}
for(const curve of [0,1,2]){
  const fade=await play([{...whole,curve,curveIn:-1,fadeIn:480}],stereo(i=>.55*tone(i+50)),600);
  check(maxStep(fade)<.02,'bounded fade onset',curve,maxStep(fade));
}
{
  const clips=[{...whole,pitch:7,mode:'FULL'}];
  const one=await play(clips,chord,8192);
  const {eng,run}=await rig({clips},chord,120,2);
  eng.call('play');
  check(run(8192).every((v,i)=>v===one[i]),'FULL startup is independent of other tracks');
}
// Stop and restart in the same callback. Lookahead from the preceding
// performance must not leak into the start of the next pass.
{
  const {eng}=await rig({clips:[{...whole,pitch:7,mode:'FULL'}]},chord);
  function start() {
    eng.call('locate',{bar:0});
    eng.call('play');
    const out=new Float32Array(4096);
    for(let i=0;i<out.length;i+=128) out.set(eng.process(128)[0],i);
    eng.call('stop');
    return out;
  }
  const first=start(), next=start();
  check(first.every((v,i)=>Math.abs(v-(next[i]??0))<1e-6),'immediate FULL restart clears stale audio');
}
// The actual editor split, in the middle of a repeated reverse pass with
// a nonlinear beat map and a fade spanning the cut.
{
  const K=createRequire(import.meta.url)('../ui/os/doc/clips.js');
  if(!isClipsApi(K)) throw Error('missing clips module');
  const c={...whole,mode:'FULL',lock:1,bpm:120,rev:1,loops:3,loopXfade:480,
    marks:[[0,0],[10000,2],[48000,8]],fadeIn:60000,fadeOut:5000,hits:[14000,34000]};
  const pieces=K.split(c,9.7,{rate:()=>rate,len:()=>rate},K.clock({bpm:144}));
  const reference=await play([c],chord,120000,144);
  const sliced=await play(pieces,chord,120000,144);
  check(pieces.length===4 && reference.every((v,i)=>v===sliced[i]),'repeated reverse pinned split nulls');
}
