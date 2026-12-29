import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {song} from '../tools/turns.mjs';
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
assert.deepEqual(F.decode(spl),grid);
assert.throws(()=>F.decode(spl+'song.new'));
const result=await window.S88Spl.run(spl+'grid.load g=-1 data=grid\n',A.splHost);
assert.ok(result.ok,result.error);
assert.deepEqual(M.gridOf(M.song.mix),grid);
for(const {name,grid} of F.banks()) {
  assert.equal(M.gridError(grid),'',name);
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
const zip=require('../ui/os/export/dawproject.js');
const project=song(grid);
const file=zip.exportProjectSync(project);
assert.deepEqual(M.gridOf((await zip.importProject(file.bytes)).song.tracks[0]),grid);
const bad=song({...grid,joins:[...grid.joins.filter(j=>j.from!==0||j.to!==1),
  {from:1,to:0,kind:'all',split:50,level:100}]});
assert.ok(window.S88Schema.validate(bad).some(e=>e.includes('back into itself')));
