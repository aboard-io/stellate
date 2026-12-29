// Render actual stereo stems and move a single sample through the input and recorder.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import '../ui/export-core.js';
const base=resolve(process.env.ENGINE||'ui','s88engine'), factory=createRequire(import.meta.url)(base+'.js');
const program=await WebAssembly.compile(readFileSync(base+'.wasm')), X=globalThis.S88Export;
const rate=48000;
function check(ok,...msg){ console.log(ok?'ok':'FAIL',...msg); if(!ok)process.exitCode=1; }
async function rig(tr,pcm,bpm=120,count=1){
  let m;
  const eng=await X.openEngine({pieces:factory.pieces,of:async(...a)=>m=await factory.of(...a)},{program},rate);
  const song={v:5,name:'test',bpm,master:80,seed:7,tracks:Array.from({length:count},()=>({
    name:'test',mode:4,level:100,pan:0,patch:{filter:0},patterns:[{name:'A',len:16,notes:[]}],...tr})),
    scenes:[{id:'a',name:'A',pats:Array(count).fill(0)}],sections:[{scene:'a',bars:8}]};
  if(pcm)eng.takePart({id:1,data:pcm,meta:{rate,name:'test'}});
  X.load(eng,{song});
  eng.openStems();
  eng.call('transport',{mode:'SONG',metro:false,rec:false});
  function run(n,input,bench){
    const x=new Float32Array(n);
    if(input)m._s88_input(1);
    for(let i=0;i<n;i+=128){
      if(input)for(let k=0;k<128;k++)m.HEAPF32[(m._s88_in_left()>>2)+k]=m.HEAPF32[(m._s88_in_right()>>2)+k]=input(i+k);
      const t=performance.now();eng.process(128);bench?.push(performance.now()-t);
      x.set(eng.stem(0,Math.min(128,n-i))[0],i);
      if(!(i%2048))eng.idle();
    }
    return x;
  }
  return {eng,run};
}
const tone=(i,hz=220)=>Math.sin(i*2*Math.PI*hz/rate);
const stereo=f=>Float32Array.from({length:2*rate},(_,i)=>f(i>>1));
const sine=stereo(i=>.5*tone(i));
for(const bpm of [120,137]){
  const {eng,run}=await rig({},null,bpm);
  eng.call('loopIo',{io:700});
  const late=eng.status().mix.pdc.total+700;
  eng.call('audioRecord',0,0,-1,1);
  run(140000,i=>+(i===Math.round(rate*240/bpm)+24000+late));
  eng.call('audioRecStop');run(2048);eng.status();
  const id=eng.call('audioList')[0].id;
  const buf=Buffer.from(eng.call('audioPcm',id),'base64');
  const pos=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4).indexOf(1)/2;
  check(pos===24000,'count in',bpm,pos);
}
for(const [monitor,arm,play,want] of [['OFF',1,false,false],['AUTO',1,false,true],['AUTO',1,true,false],['IN',0,true,true]]){
  const {eng,run}=await rig({monitor,arm});
  if(play)eng.call('play');
  const peak=Math.max(...run(4096,i=>tone(i)*.25));
  check((peak>.05)===want,'monitor',monitor,arm,play,peak);
}
const len=11936;
for(const bpm of [120,144])for(const mode of ['BEATS','TONES','TEXTURE','FULL','REPITCH']){
  const {eng,run}=await rig({clips:[{media:1,at:0,from:43,len,loops:3,bpm:120,lock:+(bpm!==120),mode}]},sine,bpm);
  eng.call('play');
  const out=run(40000);
  let jump=0;
  for(let k=0;k<=3;k++)for(let i=Math.max(0,Math.round(k*len*120/bpm)-128);i<k*len*120/bpm+128;i++)jump=Math.max(jump,Math.abs(out[i]-(out[i-1]||0)));
  check(jump<.022&&Math.max(...out)>.15,'seams and cuts',mode,bpm,jump);
}
// The same joins going backward, half and double speed, with attack markers.
for(const bpm of [60,240])for(const mode of ['BEATS','TONES','TEXTURE','FULL','REPITCH']){
  const {eng,run}=await rig({clips:[{media:1,at:0,from:43,len,loops:3,bpm:120,lock:1,mode,rev:1,hits:[5000,9300]}]},sine,bpm);
  eng.call('play');
  const out=run(74000);
  let jump=0;
  for(let k=0;k<=3;k++)for(let i=Math.max(0,Math.round(k*len*120/bpm)-4);i<k*len*120/bpm+4;i++)
    jump=Math.max(jump,Math.abs(out[i]-(out[i-1]||0)));
  check(jump<.01&&Math.max(...out)>.08,'reverse join',mode,bpm,jump);
}
{
  const pulse=stereo(i=>+(i===24000));
  for(const hits of [[],[24000]]){
    const {eng,run}=await rig({clips:[{media:1,at:0,lock:1,bpm:120,mode:'FULL',hits}]},pulse,90);
    eng.call('play');
    const out=run(40000).map(Math.abs),attack=Math.max(...out.slice(31990,32010));
    const ratio=Math.max(...out.slice(28000,31990))/Math.max(...out);
    if(hits.length)check(attack>.9 && ratio<.1,'marked attack stays on time');
    console.log('Impulse at 75% speed, markers',hits.length,'attack',attack,'pre-echo dB',20*Math.log10(ratio));
  }
}
const voice=stereo(i=>{
  let v=0;
  for(let h=1;h<=45;h++)for(const [f,w,g] of [[700,140,1],[1200,170,.42],[2600,240,.14]])
    v+=.09*g*Math.exp(-(((h*180-f)/w)**2))*tone(i,h*180);
  return v;
});
function center(x,pitch,stride){
  let sum=0,weight=0;
  for(let h=1;h<=45;h++){
    const hz=180*h*2**(pitch/12);
    let re=0,im=0;
    for(let i=12000;i<36000;i++){
      const p=i*2*Math.PI*hz/rate;
      re+=x[i*stride]*Math.cos(p);im+=x[i*stride]*Math.sin(p);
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
  const times=[];run(60000,null,times);
  const start=times.shift();times.sort((a,b)=>a-b);
  console.log('8 tracks (ms), start, p90, p99, max',start,...[.90,.99,1].map(p=>times[Math.ceil(times.length*p)-1]));
}
