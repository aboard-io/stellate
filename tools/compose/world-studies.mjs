import required from './required.cjs';
// Run with no arguments for the collection, or name one or more groups.
import 'stellate88/composition-kit';
import headless from '../../tests/headless.js';
import {engine,SR} from '../../tests/fourth-kit.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const install=process.argv.includes('--install');
const groups=process.argv.slice(2).filter(g=>g!=='--install');
const library='ui/songs/tunings';
if(install)mkdirSync(library,{recursive:true});
const { S88TheoryShelf: shelf, S88World: W } = required.theory();
const H=headless.boot();
await H.ready;
const app = required.host();
async function act(/** @type {string} */ id,args={}){
  const res=await app.S88C.run(id,args);
  assert(res.ok,id+' '+res.why);
}
mkdirSync('build/world',{recursive:true});
for(const group of groups.length?groups:['rai','hijaz','west','india','bronze','east','africa','more']){
  const {default:studies}=await import('./world/'+group+'.mjs');
  for(const study of studies){
    const {id,title,tonic,bpm,bars,parts}=study;
    const source=shelf.get('scale/'+study.scale);
    assert(source,study.scale);
    const scale={...source,keys:W.keys(source),steps:study.cents??source.steps};
    assert.equal(scale.keys.length,scale.steps.length);
    const tuning=W.tuning(scale);
    const len=bars*16;
    await act('song.init');
    const old=app.S88.song.tracks.length;
    for(const [as,,,,preset] of parts)
      await act('track.addPreset',{name:preset??as+', model',kind:as.endsWith('kit')?'kit':'patch',as});
    for(let j=0;j<old;j++)await act('track.remove',{t:0});
    await act('bus.add',{name:'Hall',type:'VERBLAB'});
    const song=structuredClone(app.S88.song);
    if(study.meter)song.meter=W.meter(shelf.get("rhythm/"+study.meter));
    Object.assign(song,{name:title,bpm,key:tonic%12,scale:scale.keys.join(' '),tuning,curScene:0,
      scenes:[{id:'theme',name:source.name.slice(0,24),pats:parts.map(()=>0)}],sections:[{scene:'theme',bars}]});
    song.tracks.forEach((t,i)=>{
      const [,level,pan,send=10]=parts[i];
      Object.assign(t,{level,pan,sends:[t.mode===3?3:send,0,0],cur:0,patterns:[{name:'A',len,mangles:[],lanes:[],notes:[]}]});
    });
    function put(/** @type {number} */ i,/** @type {number} */ at,/** @type {number} */ n,/** @type {number} */ l,/** @type {number} */ v){
      const s=Math.round(at),o=Math.round(100*(at-s));
      assert(at>=0&&at<len&&n>=0&&n<128&&v>0&&v<=127&&l>0,id+' '+[i,at,n,l,v]);
      const voice=parts[i][4]?.endsWith(', sung')?{w:'ah',ph:'AA'}:{};
      required(required(song.tracks[i]).patterns[0]).notes.push({...voice,s,n,l:Math.min(len-Math.max(s,at),l),v:Math.round(v),p:100,c:0,r:1,o,g:0,a:0});
    }
    /** @type {StudyWriter} */
    const writer = {
      note(i,at,d,l,v){assert(Number.isInteger(d));put(i,at,tonic+W.degree(scale,d+1),l,v)},
      drum(i,at,pad,v){assert.equal(required(song.tracks[i]).mode,3);put(i,at,pad,1,v)}
    };
    study.write(writer);
    for(const t of song.tracks){
      assert(required(t.patterns[0]).notes.length,t.name);
      required(t.patterns[0]).notes.sort((a,b)=>a.s-b.s||(a.o||0)-(b.o||0));
    }
    // The transport counts in 16-step units. Keep each pattern
    // within the editor's 256-step limit and preserve musical sections.
    const form=study.form??Array.from({length:Math.ceil(bars/16)},(_,k)=>
      [k?'Part '+(k+1):source.name.slice(0,24),Math.min(16,bars-k*16)]);
    let offset=0;
    song.sections=[];song.scenes=[];
    /** @type {StudyPattern[][]} */
    const patterns=parts.map(()=>[]);
    for(const [k,[name,count]] of form.entries()){
      const scene='part'+k,size=count*16;
      song.scenes.push({id:scene,name,pats:parts.map(()=>k)});
      song.sections.push({scene,bars:count});
      song.tracks.forEach((t,i)=>{
        const p=required(t.patterns[0]);
        const notes=p.notes.filter(n=>n.s>=offset&&n.s<offset+size).map(n=>({...n,s:n.s-offset}));
        required(patterns[i]).push({...p,name,len:size,notes});
      });
      offset+=size;
    }
    assert.equal(offset,len);
    song.tracks.forEach((t,i)=>{t.patterns=required(patterns[i])});
    assert.deepEqual(app.S88Schema.validate(song),[]);
    const file='build/world/'+id;
    writeFileSync(file+'.json',JSON.stringify(song));
    if(install)writeFileSync(library+'/'+id+'.json',JSON.stringify(song)+'\n');
    const e=await engine(song);
    e.call('transport',{mode:'SONG'});e.call('play');
    const duration=len*15/bpm;
    const {L,R}=e.render(duration);
    const raw=new Float32Array(L.length*2);
    L.forEach((x,i)=>{raw[i*2]=x;raw[i*2+1]=required(R[i])});
    assert(raw.every(Number.isFinite)&&raw.some(x=>Math.abs(x)>.01));
    writeFileSync(file+'.raw',new Uint8Array(raw.buffer));
    const args=['-hide_banner','-nostats','-y','-f','f32le','-ar',String(SR),'-ac','2','-i',file+'.raw','-af'];
    const stats=spawnSync('ffmpeg',[...args,'ebur128=peak=true','-f','null','-'],{stdio:['ignore','ignore','pipe']});
    // Read the integrated meter summary from stderr.
    const summary=required(stats.stderr.toString().split('Summary:').at(-1));
    const gain=Math.min(-18-Number(required(summary.match(/I:\s+([-\d.]+) LUFS/))[1]),-1.2-Number(required(summary.match(/Peak:\s+([-\d.]+) dBFS/))[1]));
    execFileSync('ffmpeg',[...args,'volume='+gain+'dB,afade=t=out:st='+(duration-.36)+':d=0.35','-b:a','256k',file+'.mp3'],{stdio:['ignore','ignore','pipe']});
    console.log(id,title,duration,gain);
  }
}
