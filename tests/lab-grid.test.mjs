import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {held,song} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';
const require=createRequire(import.meta.url);
const H=require('./headless.js').boot();
await H.ready;
for(const file of ['kit/plain','kit/fx-shapes','kit/fx-labs','kit/fx-face','daw-effects'])
  require('../ui/'+file+'.js');
const {S88:M,S88Doc:D,S88C:C,S88DawEffects:F,S88App:A}=window;
const track=()=>M.song.tracks[0];
const command=(id,args)=>assert.notEqual(C.exec(id,args),false,C.whyNot(id,args)||id);
const cells=[0,1,6];
const types=['FILTERLAB','VERBLAB','DELAYLAB'];
const row=Array.from({length:12},()=>M.insert({type:'FILTERLAB'}));
const legacy=song({inserts:row});
const converted=window.S88Schema.migrate(legacy);
assert.deepEqual(converted.tracks[0].inserts.map(x=>x.cell),[0,1,2,3,4,9,8,7,6,5,10,11]);
assert.equal(converted.tracks[0].joins.length,11);
assert.equal(M.gridError(converted.tracks[0]),'');
assert.deepEqual(window.S88Schema.migrate(converted).tracks[0].joins,converted.tracks[0].joins);
assert.ok(D.load(song()));
for(let i=0;i<7;i++) command('insert.add',{t:0,type:'FILTERLAB'});
assert.equal(track().joins.length,6);
command('insert.type',{t:0,slot:6,value:'VERBLAB'});
command('insert.move',{t:0,slot:6,to:0});
assert.equal(track().inserts[0].type,'VERBLAB');
assert.deepEqual(track().inserts.map(x=>x.cell),[0,1,2,3,4,9,8]);
assert.equal(track().joins.length,6);
assert.ok(D.load(song()));
const script=await window.S88Spl.run(`grid.put track=0 cell=0 type="FILTERLAB"
grid.put track=0 cell=1 type="VERBLAB"
grid.put track=0 cell=6 type="DELAYLAB"
grid.join track=0 from=6 to=1 kind="all"
grid.join track=0 from=0 to=6 kind="highs" levels=[80,40,60,40] split=60 rate=0.5 splitDepth=15
insert.send track=0 slot=2 send=2 pattern=17 length=8
`,A.splHost);
assert.ok(script.ok,script.error);
assert.deepEqual(track().joins[2].levels,[80,40,60,40]);
assert.equal(track().joins[2].splitDepth,15);
assert.equal(track().inserts[2].pattern,17);
assert.ok(D.load(song()));
for(const [i,type] of types.entries()) command('grid.put',{t:0,cell:cells[i],type});
assert.equal(track().joins.length,1);
command('grid.join',{t:0,from:6,to:1,kind:'all',levels:[0,99],rate:2,splitDepth:45});
const loop={t:0,from:1,to:0,kind:'all'};
command('grid.join',{t:0,from:0,to:6,kind:'removed'});
assert.match(C.whyNot('grid.join',loop),/back into itself/);
assert.equal(C.exec('grid.join',loop),false);
const saved=M.gridOf(track());
command('grid.move',{t:0,slot:2,cell:4});
assert.equal(track().joins.length,1);
D.undo();
assert.deepEqual(M.gridOf(track()),saved);
command('insert.remove',{t:0,slot:1});
assert.equal(track().joins.length,1);
D.undo();
assert.deepEqual(M.gridOf(track()),saved);
command('insert.send',{t:0,slot:2,send:2,length:4,pattern:5,sendSteps:[0,3,2,1]});
const grid=M.gridOf(track()), spl=F.encode(grid);
assert.deepEqual(F.decode(spl+'# note'),grid);
assert.throws(()=>F.decode(spl+'song.new'));
const result=await window.S88Spl.run(spl.replace('track=0','bus=-1'),A.splHost);
assert.ok(result.ok,result.error);
assert.deepEqual(M.gridOf(M.song.mix),grid);
for(const {name,grid} of F.banks()) {
  assert.equal(M.gridError(grid),'',name);
  assert.ok(grid.inserts.every(x=>x.mix>0),name);
  for (const x of grid.inserts)
    assert.notDeepEqual(x.p,M.insert({type:x.type}).p,name+' '+x.type);
  command('grid.load',{g:-1,data:JSON.stringify(grid)});
  assert.deepEqual(M.gridOf(M.song.mix),grid);
}
assert.ok(D.load(song({mode:3,kit:[song().tracks[0].patch]},{buses:[M.newBus(0)]})));
for(const at of [{t:0,pad:0},{g:0}]) {
  command('grid.load',{...at,data:JSON.stringify(grid)});
  assert.deepEqual(A.insList(M.song,at),grid.inserts);
}
console.log('grid migration, defaults, cycles, move, undo, Send, presets, SPL and all owners');
const whole=window.S88SongSpl.write(M.song);
assert.ok(D.load(song()));
const loaded=await A.splRun(whole);
assert.ok(loaded.ok,loaded.error);
assert.deepEqual(M.gridOf(M.song.buses[0]),grid);
assert.deepEqual(M.gridOf(track().kit[0].strip),grid);
assert.ok(D.load(song()));
const f=Object.values(A.studioPatches)[0];
const program=A.effectEntry(window.S88Micro.patch(f),f.name,f.about);
command('grid.put',{t:0,cell:13,type:'USER',prog:program});
assert.equal(track().inserts[0].cell,13);
assert.equal(M.song.micro[track().inserts[0].prog].name,program.name);
D.undo();
assert.equal(track().inserts?.length||0,0);
command('grid.put',{t:0,cell:0,type:'EXT HW'});
command('plugin.load',{t:0,cell:1,plugin:{name:'Tape',id:'tape'}});
assert.equal(track().inserts[1].ext.pluginId,'tape');
assert.equal(track().inserts[1].cell,1);
command('io.hwInsert.set',{sendBus:1,returnBus:0,latencySamples:233,calibrated:1});
assert.equal(track().inserts[0].extHwLat,233);
assert.equal(track().inserts[1].extHwLat,undefined);
D.undo();
assert.equal(track().inserts[0].extHwLat,0);
assert.equal(track().joins.length,1);
command('grid.join',{t:0,from:-1,to:0,kind:'nothing'});
assert.equal(track().joins[1].level,0);
command('grid.join',{t:0,from:-1,to:0,kind:'highs',level:80});
command('grid.join',{t:0,from:-1,to:-1,kind:'all',level:70});
const param='grid:split:-1:0';
command('auto.add',{track:0,param,lo:0,hi:100,points:[{bar:0,val:.2}]});
const target=()=>window.S88Automation.forEngine(M.song)[0].to[0].p;
assert.deepEqual(target(),['tracks',0,'joins',1,'split']);
command('grid.join',{t:0,from:0,to:1,kind:'none'});
assert.deepEqual(target(),['tracks',0,'joins',0,'split']);
assert.deepEqual(F.decode(F.encode(M.gridOf(track()))),M.gridOf(track()));
assert.equal(C.can('grid.join',{t:0,from:-1,to:-1,kind:'removed'}),false);
// Master, bus, pad and track compile the same controls, including the
// first source and the Direct path. No cell can write a neighbor's Send.
assert.ok(D.load(song({mode:3,kit:[song().tracks[0].patch]},{buses:[M.newBus(0)]})));
for(const [at,address,base] of [
  [{t:0},{track:0},['tracks',0]],
  [{t:0,pad:0},{track:0,pad:0},['tracks',0,'kit',0,'strip']],
  [{g:0},{module:'bus',g:0},['buses',0]],
  [{g:-1},{module:'master'},['mix']]
]) {
  command('grid.put',{...at,cell:4,type:'DELAYLAB'});
  command('grid.join',{...at,from:-1,to:-1,kind:'all',level:25});
  for(const [param,hi,part] of [
    ['grid:send:4',3,['inserts',0,'send']],
    ['grid:level:-1:-1',100,['joins',0,'level']]
  ]) {
    command('auto.add',{...address,param,lo:0,hi,points:[{bar:0,val:.5}]});
    assert.deepEqual(window.S88Automation.forEngine(M.song).at(-1).to[0].p,[...base,...part]);
  }
}
// Flip and move remap the join and the Lab's own lane together.
for(const [at,address,base] of [
  [{t:0},{track:0},['tracks',0]],
  [{t:0,pad:0},{track:0,pad:0},['tracks',0,'kit',0,'strip']],
  [{g:0},{module:'bus',g:0},['buses',0]],
  [{g:-1},{module:'master'},['mix']]
]) {
  command('grid.put',{...at,cell:3,type:'FILTERLAB'});
  command('grid.join',{...at,from:3,to:4,kind:'lows',levels:[20,80]});
  command('auto.add',{...address,param:'grid:split:3:4',lo:0,hi:100,points:[{bar:0,val:.5}]});
  const last=()=>M.song.automation.at(-1).target.param;
  command('grid.join',{...at,from:4,to:3,kind:'lows'});
  assert.equal(last(),'grid:split:4:3');
  command('grid.move',{...at,slot:0,cell:8});
  assert.equal(last(),'grid:split:8:3');
  const strip=base.reduce((s,k)=>s[k],M.song);
  assert.deepEqual(strip.joins[1].levels,[20,80]);
  assert.deepEqual(window.S88Automation.forEngine(M.song).at(-1).to[0].p,[...base,'joins',1,'split']);
  assert.equal(M.song.automation.filter(l=>l.target.param==='grid:send:8').length,1);
  D.undo();
  assert.equal(last(),'grid:split:4:3');
  D.undo();
  assert.equal(last(),'grid:split:3:4');
  command('grid.move',{...at,slot:0,cell:10});
  assert.equal(last(),'grid:split:3:4','a dropped join leaves its lane in place');
  D.undo();
  command('grid.move',{...at,slot:0,cell:3});
  assert.equal(last(),'grid:split:4:3');
  const swapped=base.reduce((s,k)=>s[k],M.song);
  assert.deepEqual(swapped.inserts.map(x=>[x.type,x.cell]),[['DELAYLAB',3],['FILTERLAB',4]]);
  assert.deepEqual(swapped.joins[1].levels,[20,80]);
  assert.deepEqual(window.S88Automation.forEngine(M.song).at(-1).to[0].p,[...base,'joins',1,'split']);
  assert.equal(M.song.automation.filter(l=>l.target.param==='grid:send:3').length,1);
  D.undo();
  assert.equal(last(),'grid:split:3:4');
}
// Simultaneously exchange two Sends, two joins with a common source,
// the join between the tiles and an explicit strip input.
assert.ok(D.load(song()));
for(const [cell,type] of ['FILTERLAB','DELAYLAB','VERBLAB'].entries())
  command('grid.put',{t:0,cell:cell===2?6:cell,type});
command('grid.join',{t:0,from:0,to:6,kind:'highs'});
command('grid.join',{t:0,from:1,to:6,kind:'removed'});
command('grid.join',{t:0,from:-1,to:1,kind:'lows'});
for(const param of ['send:1','send:6','level:0:1','split:0:6','level:1:6','split:-1:1'])
  command('auto.add',{track:0,param:'grid:'+param,lo:0,hi:100,points:[{bar:0,val:.5}]});
const original=structuredClone(M.song.automation);
command('grid.move',{t:0,slot:2,cell:1});
assert.deepEqual(track().joins.map(j=>[j.from,j.to]),[[0,6],[0,1],[6,1],[-1,6]]);
assert.deepEqual(M.song.automation.map(l=>l.target.param),
  ['grid:send:6','grid:send:1','grid:level:0:6','grid:split:0:1','grid:level:6:1','grid:split:-1:6']);
D.undo();
assert.deepEqual(M.song.automation,original);
assert.equal(require('../ui/spl/commands.json')['insert.send'].args.find(a=>a.word==='bus').max,15);
const zip=require('../ui/os/export/dawproject.js');
const project=song(grid);
const file=zip.exportProjectSync(project);
assert.deepEqual(M.gridOf((await zip.importProject(file.bytes)).song.tracks[0]),grid);
const bad=song({...grid,joins:[...grid.joins.filter(j=>j.from!==0||j.to!==1),
  {from:1,to:0,kind:'all',split:50,level:100}]});
assert.ok(window.S88Schema.validate(bad).some(e=>e.includes('back into itself')));

// Each Lab in a preset must contribute to the rendered sound.
async function presetSound({inserts,joins}) {
  const e=await offline(48000);
  try {
    const s=song({patch:held('tone'),inserts,joins});
    assert.ok(e.call('setSong',JSON.stringify(s)));
    e.call('transport',{mode:'SONG'});
    e.call('locate',0);
    e.call('play');
    const audio=new Float32Array(800*128);
    for(let i=0;i<800;i++) audio.set(e.process(128)[0].subarray(0,128),i*128);
    return audio;
  } finally { e.free(); }
}
for(const {name,grid} of F.banks()) {
  const live=await presetSound(grid);
  for(const tile of grid.inserts) {
    const inserts=grid.inserts.map(x=>x===tile?{...x,mix:0}:x);
    const off=await presetSound({...grid,inserts});
    const diff=live.reduce((p,v,i)=>Math.max(p,Math.abs(v-off[i])),0);
    assert.ok(diff>.001 && Number.isFinite(diff),name+' '+tile.type);
  }
}
console.log('All five presets change when any one Lab is turned down');

// Match the solo Keys phrase at bar 17 in River, including the first repeats.
async function keys(grid) {
  const s=structuredClone(require('../ui/songs/river.json'));
  for (const tr of s.tracks) {
    tr.solo=+(tr.name==='KEYS');
    tr.mute=0;
    if (tr.solo) Object.assign(tr,grid,{sends:[0,0,0]});
  }
  const e=await offline(48000);
  try {
    assert.ok(e.call('setSong',JSON.stringify(s)));
    e.call('transport',{mode:'SONG'});
    e.call('locate',{bar:17});
    e.call('play');
    let power=0;
    for (let b=0;b<300;b++) for (const x of e.process(128))
      for (let i=0;i<128;i++) power+=x[i]*x[i];
    return 10*Math.log10(power/(300*256));
  } finally { e.free(); }
}
const dry=await keys({inserts:[],joins:[]});
assert.ok(Number.isFinite(dry));
for (const {name,grid} of F.banks()) {
  const db=await keys(grid)-dry;
  console.log(name,db.toFixed(2),'dB from dry');
  assert.ok(Math.abs(db)<=2,name);
}
