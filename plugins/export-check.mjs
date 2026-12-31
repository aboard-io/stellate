// node plugins/export-check.mjs BUILD_DIR
// Read the actual archives, then hand the host only the component stream or plist.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync,inflateSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url);
const dir=path.resolve(process.argv[2] || 'build/native'), out=path.join(dir,'sets');
fs.mkdirSync(out,{recursive:true});
Object.assign(globalThis,{S88InstrumentKit:await import('../kits/instrument-kit/spec.mjs')});
const M=require('../ui/model.js'), D=require('../ui/os/export/dawproject.js'), A=require('../ui/os/export/s88-to-als.js');
const zip=require('../ui/os/doc/zip.js');
/** @type {{name:string,code:string,kind:string,insert?:string}[]} */
const catalog=JSON.parse(fs.readFileSync('plugins/catalog.json','utf8')).plugins;
Object.assign(globalThis,{S88:M});
// Check the set writer's normalized addresses directly. Every deck and
// both switches must survive a host without the embedded source song.
const writer=require('../ui/os/export/plugins.js');
const decks=M.initSong(1);
const loop=M.insert({type:'LOOPLAB'});
decks.tracks[0].inserts=[M.insert({type:'FILTERLAB'}),loop];
decks.automation=[];
for(let i=0;i<4;++i) {
  loop.p.splice(i*12,12,2,22,3,5,80,120,1,1,0,20,43,0);
  for(const field of ['mode','reverse','freeze']) decks.automation.push({on:1,
    target:{module:'insert',track:0,slot:1,param:field+(i+1)},points:[{bar:0,val:.5},{bar:1,val:1}]});
}
for(const pluginFormat of ['vst3','clap','au']) {
  const result=writer.prepareSync(decks,{pluginFormat});
  const params=result.channels[0]?.devices[1]?.params;
  assert(params);
  for(let i=0;i<4;++i) {
    const want=[.5,1/3,.6,.05,.8,.8,1,1,0,.2,2/3,0];
    for(const [k,x] of want.entries()) {
      const key='1.p'+(i*12+k);
      const p=params.find((/** @type {{key:string}} */ v)=>v.key===key);
      assert(p && Math.abs(p.value-x)<1e-6,key);
      if([0,6,7].includes(k)) assert(p.points.length,key);
    }
  }
}
const samples=['Grand piano, model','Upright piano, model','Lead singer, sung','Init kit','String section, cube','Grand piano, sampled',
  'Cornett, model','Blown bottle, model','Whistle, model','Shehnai, model','Melodic tom, model','Silverfish','Silverfish grid','Take'];
/** @type {{name:string,patch:object}[]} */
const patches=JSON.parse(fs.readFileSync(require.resolve('../ui/presets/patches.json'),'utf8'));
const rack=11, parallel=12, recording=13;
const bank=JSON.parse(fs.readFileSync(path.join(dir,'plugin_data/rack/bank.txt'),'utf8').split('\n')[0] || '');
const song=M.initSong(samples.length);
song.bpm=120; song.sections[0].bars=1;
const audio=Buffer.alloc(44+96000*8);
audio.write('RIFF'); audio.writeUInt32LE(audio.length-8,4); audio.write('WAVEfmt ',8);
audio.writeUInt32LE(16,16); audio.writeUInt16LE(3,20); audio.writeUInt16LE(2,22);
audio.writeUInt32LE(48000,24); audio.writeUInt32LE(384000,28); audio.writeUInt16LE(8,32);
audio.writeUInt16LE(32,34); audio.write('data',36); audio.writeUInt32LE(audio.length-44,40);
new DataView(audio.buffer,audio.byteOffset).setFloat32(44,.1,true);
const take={name:'take.wav',bytes:audio,rate:48000,frames:96000,track:recording};
for(const [t,name] of samples.entries()) {
  const tr=song.tracks[t];
  tr.name=name;
  if(t===recording) { tr.mode=4; continue; }
  if(t===rack || t===parallel) { tr.mode=1; tr.patch=bank.doc.tracks[0].patch; }
  else if(t===3) { tr.mode=3; tr.kit=JSON.parse(fs.readFileSync('ui/presets/kits.json','utf8'))[0].kit; }
  else {
    const preset=patches.find(x=>x.name===name);
    assert(preset,name);
    tr.patch=M.patch(structuredClone(preset.patch));
  }
  tr.level=71+t; tr.pan=-12+t; tr.sends=[33];
  tr.patterns[0].notes=[{s:0,n:t===3?0:60,l:2,v:96},{s:4,n:t===3?1:64,l:2,v:110}];
}
const labs=['FILTERLAB','FUZZLAB','DELAYLAB'].map(type=>M.insert({type,mix:67}));
labs[0].rack=1;
song.tables=bank.doc.tables;
song.micro=bank.doc.micro;
// The bridge expands a live rack to the engine patch, just as the bank does.
const played=bank.song.tracks[0].patch;
M.songForEngine=(/** @type {typeof song} */ source)=>{
  const copy=structuredClone(source);
  for (const t of [rack,parallel]) if (copy.tracks[t]) copy.tracks[t].patch=played;
  return JSON.stringify(copy);
};
song.tracks[rack].inserts=labs.slice(0,2);
song.tracks[parallel].inserts=labs.slice(0,2).map((x,cell)=>({...x,cell}));
song.tracks[parallel].joins=[];
song.buses=[{name:'Room',level:80,pan:0,inserts:labs.slice(2)}];
song.automation=[{on:1,target:{track:0,param:'cutoff'},points:[{bar:0,val:.4},{bar:.5,val:.7}]}];
song.automation.push({on:1,target:{module:'insert',track:rack,slot:0,param:'mix'},points:[{bar:0,val:.67,curve:'step'},{bar:.256,val:.32}]},
  {on:1,target:{track:1,param:'sendA'},points:[{bar:0,val:.33},{bar:.5,val:.5}]});
const sync=D.exportProjectSync(song,{audio:[take]});
assert.match(sync.projectXml,/<Vst3Plugin/);
assert.deepEqual((await D.importProject(sync.bytes)).song,JSON.parse(JSON.stringify(song)));
const grid=structuredClone(song);
grid.tracks[rack].joins=[];
grid.buses[0].inserts=labs.slice(1);
grid.buses[0].joins=[];
grid.tracks[parallel].inserts=labs.map((x,i)=>({...x,cell:[0,5,1][i]}));
grid.tracks[parallel].joins=[0,5].map(from=>({from,to:1,level:100,kind:'all',split:50}));
grid.automation.push({on:1,target:{module:'insert',track:parallel,slot:1,param:'drive'},points:[{bar:0,val:.4},{bar:.5,val:.7}]});
const joined=await D.exportProject(grid,{audio:[take]});
assert.equal(joined.projectXml.match(/<Vst3Plugin /g)?.length,16);
assert.doesNotMatch(joined.left.join(' '),/Room: the joined grid/);
const gridFiles=await zip.readAsync(joined.bytes);
const withoutSource=zip.write([...gridFiles].filter(([key])=>!key.startsWith('stellate/')).map(([name,data])=>({name,data})));
const restored=await D.importProject(withoutSource);
assert.deepEqual(restored.song.tracks[rack].joins,[]);
assert.deepEqual(restored.song.tracks[parallel].joins,grid.tracks[parallel].joins);
assert.deepEqual(restored.song.tracks[parallel].inserts,grid.tracks[parallel].inserts);
assert(restored.song.automation.some((/** @type {{target:{slot:number,param:string}}} */ lane)=>
  lane.target.slot===1 && lane.target.param==='drive'));
assert.deepEqual(restored.song.buses[0].joins,[]);
assert.deepEqual(restored.song.buses[0].inserts,grid.buses[0].inserts);
assert.equal(joined.projectXml.match(/deviceName="Effects Grid"/g)?.length,3);
assert.deepEqual(restored.song.tracks[rack].patch.ops,song.tracks[rack].patch.ops);
assert.deepEqual(restored.song.tracks[rack].inserts,song.tracks[rack].inserts);
assert.equal(restored.song.tracks[rack].inserts[0].rack,1);
assert.deepEqual(restored.song.tracks[rack].inserts.map((/** @type {{type:string}} */ x)=>x.type),['FILTERLAB','FUZZLAB']);
const offline=structuredClone(song);
offline.tracks[0].card='test';
const bounced=await D.exportProject(offline,{audio:[take],render:async()=>({...take,name:'bounced.wav',track:0})});
assert.match(bounced.projectXml,/bounced.wav/);
assert.match(bounced.left.join(' '),/bounced to audio/);
assert(bounced.entries.includes('Report.txt'));
const large=M.initSong(1);
large.tracks[0].patch.name='X'.repeat(16<<20);
const rendered=await D.exportProject(large,{render:async()=>({...take,track:0})});
assert.match(rendered.left.join(' '),/state exceeds 16 MiB/);
assert(!rendered.projectXml.includes('<Vst3Plugin'));
const onlyAudio=M.initSong(1);
onlyAudio.tracks[0].mode=4;
for (const devices of ['native','audio','plugins']) {
  const set=await A.exportAls(onlyAudio,{devices,audio:[{...take,track:0}]});
  assert.equal(set.tracks,1);
  assert.match(set.xml,/audio\/take.wav/);
  assert(!set.xml.includes('<PluginDevice '));
}
const manifest=[];
for(const ext of ['dawproject','als']) for(const format of ext==='als'?['vst3','au']:['clap','vst3','au']) {
  const name=format+'.'+ext,opts={pluginFormat:format,audio:[take]};
  const r=ext==='als'?await A.exportAls(song,opts):await D.exportProject(song,opts);
  fs.writeFileSync(path.join(out,name),r.bytes);
  /** @type {[string,string,Buffer,number[][]][]} */
  const rows=[];
  const files=ext==='als'?null:await zip.readAsync(r.bytes);
  const xml=files?new TextDecoder().decode(files.get('project.xml')):gunzipSync(r.bytes).toString();
  assert.match(xml,/Track/);
  assert.match(xml,/take.wav/);
  const hash=[...'cutoff'].reduce((a,c)=>(a*31+c.charCodeAt(0))&0x7fffffff,0);
  assert(xml.includes(String(hash)));
  const mix=xml.match(/<RealParameter id="([^"]+)" parameterID="(\d+)" name="mix"/);
  const automation=[];
  if (files) {
    assert(mix);
    const points=xml.split('<Target parameter="'+mix[1]+'"/>')[1]?.split('</Points>')[0] || '';
    for (const m of points.matchAll(/<RealPoint time="([^"]+)" value="([^"]+)"/g))
      automation.push([Math.round(Number(m[1])*24000),Number(mix[2]),Number(m[2])]);
    assert.deepEqual(automation,[[0,108124,.67],[24576,108124,.32]]);
  } else {
    assert.match(xml,/<ParameterId Value="108124"/);
    assert.match(xml,/<FloatEvent [^>]*Time="1.024"[^>]*Value="0.32"/);
  }
  if(files) {
    const back=await D.importProject(r.bytes);
    assert.deepEqual(back.song,JSON.parse(JSON.stringify(song)));
    const file=back.audioFiles[0];
    assert(file);
    assert.deepEqual(Buffer.from(file.bytes),audio);
    const changed=await D.importProject(zip.write([...files].filter(([key])=>!key.startsWith('stellate/')).map(([name,data])=>({name,data}))));
    assert.equal(changed.song.tracks[rack].inserts[0].rack,1);
    assert.deepEqual(changed.song.tracks[rack].patch.ops,song.tracks[rack].patch.ops);
    assert.deepEqual(changed.song.tracks[rack].inserts,song.tracks[rack].inserts);
    assert.deepEqual(changed.song.tracks[parallel].inserts,song.tracks[parallel].inserts);
    assert.deepEqual(changed.song.tracks[parallel].joins,[]);
    assert.deepEqual(changed.song.tracks[0].patch.instrument,song.tracks[0].patch.instrument);
    assert.deepEqual(changed.song.automation.find((/** @type {{target:{param:string}}} */ a)=>a.target.param==='mix').points.map((/** @type {{bar:number,val:number}} */ p)=>[p.bar,p.val]),[[0,.67],[.256,.32]]);
    assert.equal(changed.song.buses[0].inserts[0].type,labs[2]?.type);
    for (const m of xml.matchAll(/<(Vst3|Clap|Au)Plugin id="(tr_(?:bus_)?\d+)_d\d+" deviceID="([^"]+)" deviceName="([^"]+)"[\s\S]*?<State path="([^"]+)"/g)) {
      const data=Buffer.from(files.get(m[5]));
      const view=new DataView(data.buffer,data.byteOffset);
      if(format==='vst3') {
        assert.equal(data.toString('ascii',8,40),m[3]);
        const list=Number(view.getBigUint64(40,true));
        assert.equal(data.toString('ascii',list,list+4),'List');
        assert.equal(data.toString('ascii',list+8,list+12),'Comp');
        assert.equal(view.getBigUint64(list+12,true),48n);
        assert.equal(view.getBigUint64(list+20,true),BigInt(list-48));
      }
      const events=[];
      const clips=[...xml.matchAll(/<Lanes track="([^"]+)"[^>]*>([\s\S]*?)<\/Lanes>/g)].filter(x=>x[1]===m[2]);
      for(const c of clips) for(const n of (c[2]||'').matchAll(/<Note time="([^"]+)" duration="([^"]+)" channel="0" key="(\d+)" vel="([^"]+)"/g))
        events.push([Number(n[1])*24000,Number(n[3]),Math.round(Number(n[4])*127)],[(Number(n[1])+ +Number(n[2]))*24000,Number(n[3]),0]);
      rows.push([String(m[4]),String(m[3]),format==='vst3'?data.subarray(48,-28):data,events]);
    }
  } else {
    assert('audio' in r);
    assert.deepEqual(r.audio,[take]);
    fs.mkdirSync(path.join(out,'audio'),{recursive:true});
    for (const f of r.audio) fs.writeFileSync(path.join(out,'audio',f.name),f.bytes);
    for(const track of xml.matchAll(/<(MidiTrack|AudioTrack|ReturnTrack) [\s\S]*?<\/\1>/g)) {
      const events=[];
      const clip=track[0].match(/<MidiClip [\s\S]*?<\/MidiClip>/)?.[0] || '';
      for(const key of clip.matchAll(/<KeyTrack [\s\S]*?<\/KeyTrack>/g)) {
        const pitch=Number(key[0].match(/<MidiKey Value="(\d+)"/)?.[1]);
        for(const n of key[0].matchAll(/<MidiNoteEvent Time="([^"]+)" Duration="([^"]+)" Velocity="([^"]+)"/g))
          events.push([Number(n[1])*24000,pitch,Number(n[3])],[(Number(n[1])+ +Number(n[2]))*24000,pitch,0]);
      }
      for (const device of track[0].matchAll(/<(AuPluginDevice|PluginDevice) [\s\S]*?<\/\1>/g)) {
        const id=format==='au' ? ['ComponentType','ComponentSubType','ComponentManufacturer'].map(tag=>Number(device[0].match(new RegExp('<'+tag+' Value="([0-9]+)"'))?.[1]).toString(16).padStart(8,'0')).join('').toUpperCase() : [...device[0].matchAll(/<Fields\.\d Value="(-?\d+)"/g)].slice(0,4).map(m=>(Number(m[1])>>>0).toString(16).padStart(8,'0')).join('').toUpperCase();
        const chunk=device[0].match(/<(Buffer|ProcessorState)>([\s\S]*?)<\/\1>/);
        rows.push([device[0].match(/<UserName Value="([^"]+)"/)?.[1] || "",id,Buffer.from((chunk?.[2] || "").replace(/\s/g,''),'hex'),events]);
      }
    }
  }
  let t=0, grids=0;
  assert.equal(rows.length,16);
  for (const [label,id,data,events] of rows) {
    const part=catalog.find(x=>x.name===label);
    if (!part) throw Error(label);
    if (format==='au') assert.equal(id,Buffer.from((part.kind==='effect'?'aufx':'aumu')+part.code+'Stlt').toString('hex').toUpperCase());
    const fx=part.kind==='effect';
    const strip=(files?[song.buses[0],song.tracks[rack],song.tracks[parallel]]:[song.tracks[rack],song.tracks[parallel],song.buses[0]])[grids];
    const chunk=format==='au' ? Buffer.from(data.toString().match(/<key>data<\/key>\s*<data>([\s\S]*?)<\/data>/)?.[1] || '', 'base64') : data;
    const state=JSON.parse(inflateSync(chunk.subarray(8)).toString());
    if (fx) {
      assert.equal(label,'Effects Grid');
      ++grids;
      const insert=JSON.parse(state.song).tracks[0];
      assert.deepEqual(insert.inserts,strip.inserts,name+' '+label);
      assert.deepEqual(insert.joins,strip.joins);
    } else {
      /** @type {PlugMapping} */
      const mapping=JSON.parse(state.map);
      for(const [key,targets] of Object.entries(mapping)) {
        if(!key.startsWith('main.')) continue;
        assert.equal(targets.length,1,name+' '+key);
        const move=targets[0];
        assert(move);
        const field=String(move.path.at(-1));
        assert(!['unison','filter','filter2','over'].includes(field));
        if(['singFine','tuningCents','vowel','fine'].includes(field)) assert.equal(move.or,0);
      }
    }
    const dest=path.join(out,manifest.length+'.bin');
    fs.writeFileSync(dest,data);
    /** @type {object|null} */
    let reference=fx?{inserts:strip.inserts,joins:strip.joins}:null;
    if (!fx) {
      const tr=song.tracks[t++];
      assert.deepEqual(events,tr.patterns[0].notes.flatMap((/** @type {{s:number,n:number,l:number,v:number}} */ x)=>[[x.s*6000,x.n+(tr.mode===3?36:0),x.v],[(x.s+x.l)*6000,x.n+(tr.mode===3?36:0),0]]));
      const dry=M.initSong(1);
      reference=dry;
      // Independent dry track, at unity before the host's mixer.
      dry.bpm=song.bpm;
      dry.master=100/1.3;
      Object.assign(dry.mix,{comp:0,consoleOn:0,monoBass:0,limiter:0,dither:0});
      const patch=t-1===rack || t-1===parallel ? played : tr.patch;
      dry.tracks=[{...tr,patch,level:100,pan:0,midiCh:1,sends:[],inserts:[],patterns:[]}];
    }
    manifest.push({name:name+' '+(fx?label:samples[t-1]),format,code:part.code,id,path:path.relative(process.cwd(),dest),fx:+fx,singer:+(!fx && t===3),moves:format==="clap" && fx && strip===song.tracks[rack]?automation:[],reference,events:fx?[]:events});
  }
  assert.equal(t,13); assert.equal(grids,3);
  console.log(name,r.bytes.length,'bytes',rows.length,'states');
}
const list=path.join(out,'manifest.json');
fs.writeFileSync(list,JSON.stringify(manifest));
const binaries=['CLAP/Stellate.clap','VST3/Stellate.vst3','AU/Stellate.component'].map(p=>path.join(dir,'Stellate_artefacts/Release',p,'Contents/MacOS/Stellate'));
execFileSync(path.join(dir,'set-check'),[...binaries,list],{stdio:'inherit'});
