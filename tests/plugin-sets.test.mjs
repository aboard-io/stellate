// Inspect both writers and reopen the components without the source document.
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const require=createRequire(import.meta.url);
const M=require('../ui/model.js'), D=require('../ui/os/export/dawproject.js'), A=require('../ui/os/export/s88-to-als.js');
const Z=require('../ui/os/doc/zip.js');
function song() {
  const s=M.initSong(1);
  s.tracks[0].patterns[0].notes=[{s:0,l:2,v:90,n:60}];
  s.buses=[{name:'Group'}];
  return s;
}
/** @param {string} param @param {object} [extra] */
const lane=(param,extra={})=>({on:1,target:{track:0,param,...extra},points:[{bar:0,val:.5},{bar:1,val:1}]});
/** @param {Map<string,Uint8Array>} files */
async function reopen(files) {
  const rows=[...files].filter(([k])=>!k.startsWith('stellate/')).map(([name,data])=>({name,data}));
  return (await D.importProject(Z.write(rows))).song;
}
test('channel fader and send have separate targets, even with a static send',async()=>{
  for(const both of [true,false]) {
    const s=song();
    s.tracks[0].sends=[50];
    const send=lane('sendA');
    send.points=[{bar:0,val:.2},{bar:1,val:.3}];
    s.automation=[lane('level'),...(both?[send]:[])];
    const r=await D.exportProject(s);
    execFileSync('python3',['-I','-c','import sys,xml.etree.ElementTree as E; E.parse(sys.stdin)'],{input:r.projectXml});
    const restored=await reopen(await Z.readAsync(r.bytes));
    for (const l of restored.automation) assert.deepEqual(l.points.map((/** @type {{val:number}} */ p)=>p.val),
      l.target.param==='level'?[.5,1]:[.2,.3]);
    assert.deepEqual(restored.automation.map((/** @type {{target:{param:string}}} */ l)=>l.target.param).sort(),both?['level','sendA']:['level']);
  }
});
test('mute reaches the channel and the track speaker',async()=>{
  const s=song();
  s.tracks[0].mute=1;
  const d=await D.exportProject(s);
  assert.match(d.projectXml,/<Mute value="true"/);
  assert.equal((await reopen(await Z.readAsync(d.bytes))).tracks[0].mute,1);
  const r=await A.exportAls(s);
  const mixer=gunzipSync(r.bytes).toString().match(/<MidiTrack [^]*?<Mixer>[^]*?<Speaker>([^]*?)<\/Speaker>/);
  assert(mixer?.[1] && mixer[1].includes('<Manual Value="false"'));
});
test('submix fallback names the track and bus and does not target a return input',async()=>{
  const s=song();
  Object.assign(s.tracks[0],{name:'Lead',out:1});
  const a=await A.exportAls(s);
  assert.match(a.left.join('\n'),/Lead.*submix.*Group/);
  assert(!a.xml.includes('AudioOut/Track.1000/TrackIn'));
});
test('sparse Lab choices use native positions, AU steps and normalized VST3',async()=>{
  const s=song(), x=M.insert({type:'FUZZLAB'});
  x.p[60]=9; // the ninth choice, after the gap at 8
  s.tracks[0].inserts=[x];
  s.automation=[lane('src1',{module:'insert',slot:0})];
  for(const pluginFormat of ['au','vst3']) {
    const {xml}=await A.exportAls(s,{pluginFormat});
    const p=xml.split('<ParameterName Value="control.src1"')[1]?.split('</PluginFloatParameter>')[0];
    const max=pluginFormat==='au'?56:1;
    assert(p?.includes('<Max Value="'+max+'"'));
    assert.equal(Number(/<Manual Value="([^"]+)"/.exec(p)?.[1]),8/56*max);
    const id=/<AutomationTarget Id="(\d+)"/.exec(p)?.[1];
    const env=xml.split('<PointeeId Value="'+id+'"')[1]?.split('</AutomationEnvelope>')[0];
    assert(env?.includes('Time="0" Value="'+max/2+'"') && env.includes('Time="4" Value="'+max+'"'));
  }
});
test('edited projects keep song settings from instrument state',async()=>{
  const s=song(), shared={singers:[{name:'One'}],limits:{voices:13},grooves:[{name:'Beat',steps:[1,2]}]};
  Object.assign(s,shared);
  const back=await reopen(await Z.readAsync((await D.exportProject(s)).bytes));
  for(const [key,value] of Object.entries(shared)) assert.deepEqual(back[key],value,key);
});
test('binary AU dictionary reads data by key and rejects a decoy',async()=>{
  const s=song();
  s.tracks[0].patch.name='Reopened';
  const files=await Z.readAsync((await D.exportProject(s,{pluginFormat:'au'})).bytes);
  const key=[...files.keys()].find(k=>k.endsWith('.aupreset'));
  assert(key);
  const plist=files.get(key);
  for(const good of [true,false]) {
    const script=`import sys,plistlib
p=plistlib.loads(sys.stdin.buffer.read())
raw=p['data']
d={'other':b'S88\\x01bad' if ${good?'True':'False'} else raw,'data':raw if ${good?'True':'False'} else b'no'}
sys.stdout.buffer.write(plistlib.dumps(d,fmt=plistlib.FMT_BINARY,sort_keys=False))`;
    files.set(key,execFileSync('python3',['-I','-c',script],{input:plist}));
    if(good) assert.equal((await reopen(files)).tracks[0].patch.name,'Reopened');
    else await assert.rejects(reopen(files),/Invalid .* state/);
  }
});
/** @param {object} set */
const built=set=>({type:'BUILT',inst:{parts:[{kind:'ddsp',set:{coreA:1,coreB:1,...set}}]}});
const ml={type:'VOICE',engine:4}, pad={ops:[ml]}, ir={type:'VERBLAB',ir:'hall.wav'};
const cases={
  voice:{patch:pad}, blended:{patch:{ops:[{type:'VOICE',seng:[1,4]}]}},
  speech:{patch:{ops:[{...built({coreA:7}),engine:4}]}},
  morph:{patch:{ops:[built({coreA:0,program:127})]}},
  zone:{patch:{ops:[{type:'BUILT',inst:JSON.stringify({zones:[{inst:built({coreB:0,morphTarget:192}).inst}]})}]}},
  regions:{patch:{sampler:{regions:[{sample:10000}]}}},
  layer:{layers:[{patch:pad}]}, kit:{sounds:[{kit:[pad]}]}, alternate:{sounds:[{layers:[{patch:pad}]}]},
  impulse:{inserts:[ir]}, recording:{mode:4,inserts:[ir]}
};
for(const [name,fields] of Object.entries(cases)) test(name+' needs an audio bounce with a report',async()=>{
  const s=song();
  Object.assign(s.tracks[0],fields,{name});
  const r=await D.exportProject(s,{render:async(/** @type {number} */ track,/** @type {boolean} */ raw)=>{
    assert.equal(raw,false);
    return {track,bytes:new Uint8Array(52),name:'take.wav',frames:1,rate:48000};
  }});
  const files=await Z.readAsync(r.bytes);
  assert(files.has('audio/take.wav') && !r.projectXml.includes('Plugin '));
  assert(new TextDecoder().decode(files.get('Report.txt')).includes(name+' bounced to audio'));
});
test('physical programs, ordinary speech and bundled singers stay editable',async()=>{
  const s=song();
  s.tracks[0].patch.ops=[built({coreA:0,program:128,coreB:0,morphTarget:191}),built({coreA:7}),{type:'VOICE',engine:6}];
  assert((await D.exportProject(s)).projectXml.includes('<Vst3Plugin'));
});

test('the export command reports singer substitutions in WAV status and both set archives',async()=>{
  const s=song(), notice='The Singer did not load. SUNG sings Lead';
  Object.assign(s.tracks[0],{card:'external',name:'Lead',out:1});
  const page={S88:M,S88L10n:{t:String},S88Doc:{own:()=>s},S88Rooms:{need(){}},
    S88Clips:{clock:()=>({secs:(/** @type {number} */ i)=>i/8})},S88Export:{FORMATS:{24:true,'32f':true}},
    S88Zip:Z,S88ToAls:A,S88DawProject:D,S88Host:{say(){}},
    S88App:{renderOffline:async()=>({name:'Lead.wav',blob:new Blob([new Uint8Array(52)]),left:[notice]})}};
  // Keep the downloads in memory, as in the export room.
  const api=Function('window',readFileSync(require.resolve('../ui/export-page.js'),'utf8')+';return window.S88ExportPage')(page);
  Object.assign(page,{S88C:{exec:(/** @type {string} */ _,/** @type {object} */ o)=>Reflect.get(page.S88App,'exporter').run(o)}});
  const r=await api.ask({mix:true,als:true,dawproject:true},{keep:true});
  assert(!r.error,r.error);
  assert.equal(r.made.length,3);
  for(const f of r.made.slice(1)) {
    const report=new TextDecoder().decode((await Z.readAsync(new Uint8Array(await f.blob.arrayBuffer()))).get('Report.txt'));
    assert(report.includes(notice),report);
    if(f.name.endsWith('.als.zip')) assert.match(report,/Lead.*submix.*Group/);
  }
  assert(api.says(r.made[0]).includes(notice));
  assert.equal(r.line.split(notice).length-1,3);
});

test('external sample references include right channels, numeric samples, kit effects and recorded cubes',async()=>{
  const s=M.initSong(5);
  M.samples=[{name:'Factory'},{name:'Mine',user:true}];
  try {
    s.tracks[0].patch.sampler={regions:[{sample:0,right:1}]};
    s.tracks[1].patch.ops=[{type:'SAMPLE',sample:1}];
    s.tracks[2].kit=[{strip:{inserts:[ir]}}];
    s.tracks[3].patch.ops=[{type:'TABLE',table:'Mine'}];
    s.cubes=[{name:'Mine',media:1}];
    s.tracks[4].patch.sampler={regions:[{sample:0}]};
    const r=await D.exportProject(s,{render:async(/** @type {number} */ track)=>({
      track,bytes:new Uint8Array(52),name:track+'.wav',frames:1,rate:48000
    })});
    assert.equal(r.left.filter((/** @type {string} */ l)=>l.includes('bounced to audio')).length,4);
    assert.equal(r.projectXml.match(/<Vst3Plugin /g)?.length,1);
  } finally {M.samples=[];}
});
test('a custom return impulse prints its wet signal once',async()=>{
  const s=song();
  s.buses[0].inserts=[ir];
  s.tracks[0].sends=[50];
  const r=await D.exportProject(s,{render:async(/** @type {number} */ track,/** @type {boolean} */ raw,/** @type {number} */ bus)=>{
    assert.equal(bus,0);
    assert.equal(raw,false);
    return {track,bytes:new Uint8Array(52),name:'return.wav',frames:1,rate:48000};
  }});
  assert(r.entries.includes('audio/return.wav'));
  assert(!r.projectXml.includes('Verb Lab') && !r.projectXml.includes('<Send '));
  assert.match(r.left.join(' '),/Group bounced to audio/);
});

test('synchronous pre-rendered audio carries the voice notice',()=>{
  const s=song(), notice='SUNG sings Lead';
  s.tracks[0].mode=4;
  const r=D.exportProjectSync(s,{audio:[{track:0,name:'lead.wav',bytes:new Uint8Array(52),rate:48000,frames:1,left:[notice]}]});
  assert(new TextDecoder().decode(Z.read(r.bytes).get('Report.txt')).includes(notice));
});
test('loop record mode travels from the first through the last AU step',async()=>{
  const s=song(), x=M.insert({type:'LOOPLAB'});
  x.p[0]=3;
  s.tracks[0].inserts=[x];
  s.automation=[{...lane('mode1',{module:'insert',slot:0}),points:[0,1,2,3,4].map(i=>({bar:i/2,val:i/4}))}];
  const {xml}=await A.exportAls(s,{pluginFormat:'au'});
  const param=xml.split('<ParameterName Value="control.mode1"')[1]?.split('</PluginFloatParameter>')[0];
  assert(param?.includes('<Manual Value="3"') && param.includes('<Max Value="4"'));
  const id=/<AutomationTarget Id="(\d+)"/.exec(param)?.[1];
  const env=xml.split('<PointeeId Value="'+id+'"')[1].split('</AutomationEnvelope>')[0];
  assert.deepEqual(Array.from(String(env).matchAll(/<FloatEvent [^>]*Value="([^"]+)"/g),m=>Number(m[1])),[0,1,2,3,4]);
});
