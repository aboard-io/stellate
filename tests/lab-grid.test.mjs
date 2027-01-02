import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {performance as perf} from 'node:perf_hooks';
import {held,song} from '../tools/turns.mjs';
import offline from '../tools/spl-engine.js';
/**
 * @typedef {{
 *   type: string; cell?: number; mix: number; p: number[]; pattern?: number;
 *   prog?: number; ext?: { pluginId?: string }; extHwLat?: number;
 * }} GridInsert
 * @typedef {{ from: number; to: number; kind: string; level?: number; split?: number; levels?: number[]; splitDepth?: number }} GridJoin
 * @typedef {{ inserts: GridInsert[]; joins: GridJoin[] }} GridState
 * @typedef {{ inserts: GridInsert[]; joins: GridJoin[]; level?: number; kit?: { strip: GridState }[]; sounds?: { kit?: { strip: GridState }[] }[] }} GridTrack
 * @typedef {{ target: { param: string } }} AutomationLane
 * @typedef {{
 *   tracks: GridTrack[];
 *   buses: GridState[];
 *   mix: GridState;
 *   micro: { name: string }[];
 *   automation: AutomationLane[];
 * }} GridSong
 * @typedef {{ ok: boolean; error?: string }} SplResult
 * @typedef {{
 *   S88: {
 *     song: GridSong;
 *     insert(o: { type: string }): GridInsert;
 *     gridError(o: GridState): string;
 *     gridOf(o: GridState): GridState;
 *     newBus(i: number, o?: object): GridState;
 *   };
 *   S88Doc: { load(s: object): boolean; undo(): void; dispatch(ops: object[], o?: object): boolean; onRefused?: ((why: string) => void) | null | undefined };
 *   S88Ops: {
 *     set(path: readonly (string | number)[], value: unknown): object;
 *     move(path: readonly (string | number)[], at: number, n: number, to: number): object;
 *     splice(path: readonly (string | number)[], at: number, n: number, items?: unknown[]): object;
 *   };
 *   S88C: {
 *     exec(id: string, args: object): unknown;
 *     whyNot(id: string, args: object): string;
 *     can(id: string, args: object): boolean;
 *   };
 *   S88DawEffects: {
 *     banks(): { name: string; grid: GridState }[];
 *   };
 *   S88App: {
 *     gridSpl: { write(g: GridState): string; read(s: string): GridState };
 *     splHost: object;
 *     insList(s: GridSong, at: object): GridInsert[];
 *     splRun(code: string): Promise<SplResult>;
 *     studioPatches: Record<string, { name: string; about: string }>;
 *     effectEntry(prog: unknown, name: string, about: string): { name: string };
 *   };
 *   S88Schema: {
 *     readSong(s: object): GridSong;
 *     validate(s: object): string[];
 *   };
 *   S88Spl: { run(code: string, host: object): Promise<SplResult> };
 *   S88SongSpl: { write(s: GridSong): string };
 *   S88Micro: { patch(f: object): unknown };
 *   S88Automation: { forEngine(s: GridSong): { to: { p: (string | number)[] }[] }[] };
 * }} GridTestWindow
 * @typedef {{ ready: Promise<unknown> }} HeadlessHandle
 * @typedef {{ exportProjectSync(s: object): { bytes: Uint8Array }; importProject(b: Uint8Array): Promise<{ song: GridSong }> }} DawProjectApi
 * @typedef {{ name: string; solo?: number; mute?: number; sends?: number[]; inserts?: GridInsert[]; joins?: GridJoin[] }} RiverTrack
 * @typedef {{ tracks: RiverTrack[] }} RiverSong
 */

/** @param {unknown} v @returns {asserts v is HeadlessHandle} */
function assertHeadlessHandle(v) { assert.ok(typeof v==='object' && v!==null && 'ready' in v); }
/** @param {unknown} w @returns {asserts w is GridTestWindow} */
function assertGridWindow(w) {
  assert.ok(typeof w==='object' && w!==null && 'S88' in w && 'S88Doc' in w && 'S88C' in w && 'S88DawEffects' in w && 'S88App' in w);
}
/** @param {unknown} v @returns {asserts v is GridState} */
function assertGridState(v) { assert.ok(typeof v==='object' && v!==null); }
/** @param {object} root @param {readonly (string | number)[]} base @returns {GridState} */
function stripAt(root, base) {
  /** @type {unknown} */
  let cur = root;
  for (const k of base) {
    assert.ok(typeof cur === 'object' && cur !== null);
    cur = Object.getOwnPropertyDescriptor(cur, k)?.value;
  }
  assertGridState(cur);
  return cur;
}
/** @param {unknown} v @returns {asserts v is Record<string, { args: { word: string; max?: number }[] }>} */
function assertCommandsJson(v) { assert.ok(typeof v==='object' && v!==null); }
/** @param {unknown} v @returns {asserts v is DawProjectApi} */
function assertDawProject(v) { assert.ok(typeof v==='object' && v!==null && 'exportProjectSync' in v && 'importProject' in v); }
/** @param {unknown} v @returns {asserts v is RiverSong} */
function assertRiverSong(v) { assert.ok(typeof v==='object' && v!==null && 'tracks' in v); }

const require=createRequire(import.meta.url);
/** @type {unknown} */
const headless=require('./headless.js');
assert.ok(typeof headless==='object' && headless!==null && 'boot' in headless && typeof headless.boot==='function');
/** @type {unknown} */
const H=headless.boot();
assertHeadlessHandle(H);
await H.ready;
for(const file of ['kit/plain','kit/fx-shapes','kit/fx-labs','kit/fx-face','daw-effects'])
  require('../ui/'+file+'.js');
/** @type {unknown} */
const win=window;
assertGridWindow(win);
const {S88:M,S88Doc:D,S88C:C,S88DawEffects:F,S88App:A,S88Schema:Schema,S88Spl:Spl,S88SongSpl:SongSpl,S88Micro:Micro,S88Automation:Automation}=win;
const track=()=>{ const tr=M.song.tracks[0]; assert.ok(tr); return tr; };
/** @param {string} id @param {object} args */
const command=(id,args)=>assert.notEqual(C.exec(id,args),false,C.whyNot(id,args)||id);
const cells=[0,1,6];
const types=['FILTERLAB','VERBLAB','DELAYLAB'];
const row=Array.from({length:12},()=>M.insert({type:'FILTERLAB'}));
const legacy=song({inserts:row});
const converted=Schema.readSong(legacy);
const convT0=converted.tracks[0];
assert.ok(convT0);
assert.deepEqual(convT0.inserts.map(x=>x.cell),[0,1,2,3,4,9,8,7,6,5,10,11]);
assert.equal(convT0.joins.length,11);
assert.equal(M.gridError(convT0),'');
assert.deepEqual(Schema.readSong(converted).tracks[0]?.joins,convT0.joins);
assert.ok(D.load(song()));
for(let i=0;i<7;i++) command('insert.add',{t:0,type:'FILTERLAB'});
assert.equal(track().joins.length,6);
command('insert.type',{t:0,slot:6,value:'VERBLAB'});
command('insert.move',{t:0,slot:6,to:0});
assert.equal(track().inserts[0]?.type,'VERBLAB');
assert.deepEqual(track().inserts.map(x=>x.cell),[0,1,2,3,4,9,8]);
assert.equal(track().joins.length,6);
assert.ok(D.load(song()));
const script=await Spl.run(`grid.put track=0 cell=0 type="FILTERLAB"
grid.put track=0 cell=1 type="VERBLAB"
grid.put track=0 cell=6 type="DELAYLAB"
grid.join track=0 from=6 to=1 kind="all"
grid.join track=0 from=0 to=6 kind="highs" levels=[80,40,60,40] split=60 rate=0.5 splitDepth=15
insert.send track=0 slot=2 send=2 pattern=17 length=8
`,A.splHost);
assert.ok(script.ok,script.error);
assert.deepEqual(track().joins[2]?.levels,[80,40,60,40]);
assert.equal(track().joins[2]?.splitDepth,15);
assert.equal(track().inserts[2]?.pattern,17);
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
const grid=M.gridOf(track()), spl=A.gridSpl.write(grid);
assert.deepEqual(A.gridSpl.read(spl+'# note'),grid);
assert.throws(()=>A.gridSpl.read(spl+'song.new'));
const result=await Spl.run(spl.replace('track=0','bus=-1'),A.splHost);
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
const basePatch=song().tracks[0]?.patch;
assert.ok(basePatch);
assert.ok(D.load(song({mode:3,kit:[basePatch]},{buses:[M.newBus(0)]})));
for(const at of [{t:0,pad:0},{g:0}]) {
  command('grid.load',{...at,data:JSON.stringify(grid)});
  assert.deepEqual(A.insList(M.song,at),grid.inserts);
}
console.log('grid migration, defaults, cycles, move, undo, Send, presets, SPL and all owners');
const whole=SongSpl.write(M.song);
assert.ok(D.load(song()));
const loaded=await A.splRun(whole);
assert.ok(loaded.ok,loaded.error);
const bus0=M.song.buses[0], pad0=track().kit?.[0];
assert.ok(bus0 && pad0);
assert.deepEqual(M.gridOf(bus0),grid);
assert.deepEqual(M.gridOf(pad0.strip),grid);
assert.ok(D.load(song()));
const f=Object.values(A.studioPatches)[0];
assert.ok(f);
const program=A.effectEntry(Micro.patch(f),f.name,f.about);
command('grid.put',{t:0,cell:13,type:'USER',prog:program});
/** @type {GridInsert | undefined} */
const ins0=track().inserts[0];
assert.ok(ins0 && ins0.prog!==undefined);
assert.equal(ins0.cell,13);
assert.equal(M.song.micro[ins0.prog]?.name,program.name);
D.undo();
assert.equal(track().inserts?.length||0,0);
command('grid.put',{t:0,cell:0,type:'EXT HW'});
command('plugin.load',{t:0,cell:1,plugin:{name:'Tape',id:'tape'}});
assert.equal(track().inserts[1]?.ext?.pluginId,'tape');
assert.equal(track().inserts[1]?.cell,1);
command('io.hwInsert.set',{sendBus:1,returnBus:0,latencySamples:233,calibrated:1});
assert.equal(track().inserts[0]?.extHwLat,233);
assert.equal(track().inserts[1]?.extHwLat,undefined);
D.undo();
assert.equal(track().inserts[0]?.extHwLat,0);
assert.equal(track().joins.length,1);
command('grid.join',{t:0,from:-1,to:0,kind:'nothing'});
assert.equal(track().joins[1]?.level,0);
command('grid.join',{t:0,from:-1,to:0,kind:'highs',level:80});
command('grid.join',{t:0,from:-1,to:-1,kind:'all',level:70});
const param='grid:split:-1:0';
command('auto.add',{track:0,param,lo:0,hi:100,points:[{bar:0,val:.2}]});
const target=()=>Automation.forEngine(M.song)[0]?.to[0]?.p;
assert.deepEqual(target(),['tracks',0,'joins',1,'split']);
command('grid.join',{t:0,from:0,to:1,kind:'none'});
assert.deepEqual(target(),['tracks',0,'joins',0,'split']);
assert.deepEqual(A.gridSpl.read(A.gridSpl.write(M.gridOf(track()))),M.gridOf(track()));
assert.equal(C.can('grid.join',{t:0,from:-1,to:-1,kind:'removed'}),false);
// Master, bus, pad and track compile the same controls, including the
// first source and the Direct path. No cell can write a neighbor's Send.
const padPatch=song().tracks[0]?.patch;
assert.ok(padPatch);
assert.ok(D.load(song({mode:3,kit:[padPatch]},{buses:[M.newBus(0)]})));
/** @type {readonly [Record<string, number>, Record<string, number | string>, readonly (string | number)[]][]} */
const stripTargets=[
  [{t:0},{track:0},['tracks',0]],
  [{t:0,pad:0},{track:0,pad:0},['tracks',0,'kit',0,'strip']],
  [{g:0},{module:'bus',g:0},['buses',0]],
  [{g:-1},{module:'master'},['mix']]
];
/** @type {readonly [string, number, readonly (string | number)[]][]} */
const autoChecks=[
  ['grid:send:4',3,['inserts',0,'send']],
  ['grid:level:-1:-1',100,['joins',0,'level']]
];
for(const [at,address,base] of stripTargets) {
  command('grid.put',{...at,cell:4,type:'DELAYLAB'});
  command('grid.join',{...at,from:-1,to:-1,kind:'all',level:25});
  for(const [param,hi,part] of autoChecks) {
    command('auto.add',{...address,param,lo:0,hi,points:[{bar:0,val:.5}]});
    assert.deepEqual(Automation.forEngine(M.song).at(-1)?.to[0]?.p,[...base,...part]);
  }
}
// Flip and move remap the join and the Lab's own lane together.
for(const [at,address,base] of stripTargets) {
  command('grid.put',{...at,cell:3,type:'FILTERLAB'});
  command('grid.join',{...at,from:3,to:4,kind:'lows',levels:[20,80]});
  command('auto.add',{...address,param:'grid:split:3:4',lo:0,hi:100,points:[{bar:0,val:.5}]});
  const last=()=>M.song.automation.at(-1)?.target.param;
  command('grid.join',{...at,from:4,to:3,kind:'lows'});
  assert.equal(last(),'grid:split:4:3');
  command('grid.move',{...at,slot:0,cell:8});
  assert.equal(last(),'grid:split:8:3');
  const strip=stripAt(M.song,base);
  assert.deepEqual(strip.joins[1]?.levels,[20,80]);
  assert.deepEqual(Automation.forEngine(M.song).at(-1)?.to[0]?.p,[...base,'joins',1,'split']);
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
  const swapped=stripAt(M.song,base);
  assert.deepEqual(swapped.inserts.map(x=>[x.type,x.cell]),[['DELAYLAB',3],['FILTERLAB',4]]);
  assert.deepEqual(swapped.joins[1]?.levels,[20,80]);
  assert.deepEqual(Automation.forEngine(M.song).at(-1)?.to[0]?.p,[...base,'joins',1,'split']);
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
/** @type {unknown} */
const cmds=require('../ui/spl/commands.json');
assertCommandsJson(cmds);
assert.equal(cmds['insert.send']?.args.find(a=>a.word==='bus')?.max,15);
/** @type {unknown} */
const zip=require('../ui/os/export/dawproject.js');
assertDawProject(zip);
// A portable grid travels without the original rack. Loading the next
// instrument must leave all of the imported effects in place.
const fromRack={...grid,inserts:grid.inserts.map((x,i)=>i ? x : {...x,rack:1})};
command('grid.load',{t:0,data:JSON.stringify(fromRack)});
assert.deepEqual(M.gridOf(track()),grid);
const project=song(fromRack);
const file=zip.exportProjectSync(project);
const importedT0=(await zip.importProject(file.bytes)).song.tracks[0];
assert.ok(importedT0);
assert.deepEqual(M.gridOf(importedT0),grid);
const bad=song({...grid,joins:[...grid.joins.filter(j=>j.from!==0||j.to!==1),
  {from:1,to:0,kind:'all',split:50,level:100}]});
assert.ok(Schema.validate(bad).some(e=>e.includes('back into itself')));

// Each Lab in a preset must contribute to the rendered sound.
/** @param {GridState} g */
async function presetSound({inserts,joins}) {
  const e=await offline(48000);
  try {
    const s=song({patch:held('tone'),inserts,joins});
    assert.ok(e.call('setSong',JSON.stringify(s)));
    e.call('transport',{mode:'SONG'});
    e.call('locate',0);
    e.call('play');
    const audio=new Float32Array(800*128);
    for(let i=0;i<800;i++) {
      const [ch0]=e.process(128);
      assert.ok(ch0);
      audio.set(ch0.subarray(0,128),i*128);
    }
    return audio;
  } finally { e.free(); }
}
for(const {name,grid} of F.banks()) {
  const live=await presetSound(grid);
  for(const tile of grid.inserts) {
    const inserts=grid.inserts.map(x=>x===tile?{...x,mix:0}:x);
    const off=await presetSound({...grid,inserts});
    const diff=live.reduce((p,v,i)=>Math.max(p,Math.abs(v-(off[i]??0))),0);
    assert.ok(diff>.001 && Number.isFinite(diff),name+' '+tile.type);
  }
}
console.log('All five presets change when any one Lab is turned down');

// Match the solo Keys phrase at bar 17 in River, including the first repeats.
/** @param {GridState} grid */
async function keys(grid) {
  /** @type {unknown} */
  const riverRaw=require('../ui/songs/river.json');
  assertRiverSong(riverRaw);
  const s=structuredClone(riverRaw);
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
      for (let i=0;i<128;i++) { const v=x[i]??0; power+=v*v; }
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

// An effect put into the list by hand, with no word about the grid, gets a place there and is joined on. This is how
// the effects' browser, the racks and the Synth Book write it.
D.load(song());
{
  const set=win.S88Ops.set, fuzz=()=>M.insert({type:'FUZZLAB'});
  const strips=[['tracks',0],['buses',0],['mix']];
  assert.ok(D.dispatch([set(['buses'],[M.newBus(0)]),set(['mix'],{inserts:[],joins:[]})]));
  for (const base of strips) {
    const now=()=>stripAt(M.song,base), was=JSON.stringify(now()), path=[...base,'inserts'];
    // (the joins are written down first, as in every song that has seen the grid)
    assert.ok(D.dispatch([set(path,[]),set([...base,'joins'],[])]),base.join('.'));
    const empty=JSON.stringify(now());
    assert.ok(D.dispatch([set(path,[fuzz()])]),base.join('.')+' takes one');
    assert.ok(D.dispatch([set(path,[...now().inserts,fuzz()])]),base.join('.')+' takes another');
    assert.deepEqual(now().inserts.map(x=>x.cell),[0,1]);
    assert.deepEqual(now().joins.map(j=>[j.from,j.to]),[[0,1]]);
    assert.ok(D.dispatch([set(path,now().inserts.slice(0,1))]),base.join('.')+' lets one go');
    assert.deepEqual(now().joins,[]);
    for (let i=0;i<3;i++) D.undo();
    assert.equal(JSON.stringify(now()),empty,'each is one step');
    // An edit of the grid itself is checked, not mended.
    const twice=[{...fuzz(),cell:3},{...fuzz(),cell:3}];
    assert.equal(D.dispatch([set(path,twice),set([...base,'joins'],[{from:3,to:9,kind:'all',level:100,split:50}])]),false);
    D.undo();
    assert.equal(JSON.stringify(now()),was);
  }
}
console.log('ok   an effect with no place in the grid is given one');

// Review checks for the grid-completion Doc rule:
// 1) Undo in one step even when joins was previously absent; prepending keeps existing custom joins.
{
  const { set, move, splice } = win.S88Ops, fuzz = () => M.insert({ type: 'FUZZLAB' }), verb = () => M.insert({ type: 'VERBLAB' });
  const padPatch = song().tracks[0]?.patch;
  assert.ok(padPatch);
  assert.ok(D.load(song({ mode: 3, kit: [padPatch] }, { buses: [M.newBus(0), M.newBus(1)] })));
  // Fresh bus with no joins field: adding an effect by hand gives cell+joins and undoes in one step.
  const bus0Before = JSON.stringify(M.song.buses[0]);
  assert.equal(Object.getOwnPropertyDescriptor(M.song.buses[0] || {}, 'joins')?.value, undefined);
  assert.ok(D.dispatch([set(['buses', 0, 'inserts'], [fuzz()])]));
  assert.equal(M.song.buses[0]?.inserts[0]?.cell, 0);
  assert.equal(M.song.buses[0]?.joins.length, 0);
  D.undo();
  assert.equal(JSON.stringify(M.song.buses[0]), bus0Before, 'fresh strip undoes in one step');

  // Prepending an effect without cell preserves existing custom joins and undoes in one step.
  command('grid.put', { t: 0, cell: 0, type: 'FILTERLAB' });
  command('grid.put', { t: 0, cell: 1, type: 'DELAYLAB' });
  command('grid.join', { t: 0, from: 0, to: 1, kind: 'highs', level: 75, split: 40 });
  const beforePrepend = JSON.stringify(M.gridOf(track()));
  assert.ok(D.dispatch([set(['tracks', 0, 'inserts'], [verb(), ...track().inserts])]));
  assert.ok(track().joins?.some(j => j.from === 0 && j.to === 1 && j.kind === 'highs' && j.level === 75), 'custom join preserved on prepend');
  assert.equal(M.gridError(M.gridOf(track())), '');
  D.undo();
  assert.equal(JSON.stringify(M.gridOf(track())), beforePrepend, 'prepend undoes in one step');

  // 2) Merged drags on hand-written inserts and on knobs collapse to one undo step.
  const beforeDrag = JSON.stringify(M.gridOf(track()));
  assert.ok(D.dispatch([set(['tracks', 0, 'inserts'], [...track().inserts, fuzz()])], { merge: 'fx-drag' }));
  assert.ok(D.dispatch([set(['tracks', 0, 'inserts'], [...track().inserts, verb()])], { merge: 'fx-drag' }));
  assert.equal(track().inserts.length, 4);
  assert.equal(M.gridError(M.gridOf(track())), '');
  D.undo();
  assert.equal(JSON.stringify(M.gridOf(track())), beforeDrag, 'merged insert drag undoes in one step');

  // 3) Remote edits (source: 'remote') are not rewritten by the local rule.
  assert.equal(D.dispatch([set(['tracks', 0, 'inserts'], [fuzz()])], { source: 'remote' }), false,
    'remote hand edit missing cells is rejected rather than silently rewritten locally');
  const remoteValid = M.gridOf({ inserts: [fuzz()], joins: [] });
  assert.ok(D.dispatch([set(['tracks', 0, 'inserts'], remoteValid.inserts), set(['tracks', 0, 'joins'], remoteValid.joins)], { source: 'remote' }));
  assert.equal(track().inserts.length, 1);

  // 4) Moved, removed, and added tracks and buses keep grid completion aimed at the right strip.
  assert.ok(D.load(song({}, { buses: [M.newBus(0), M.newBus(1)] })));
  const extraTrack = structuredClone(M.song.tracks[0]);
  assert.ok(extraTrack);
  const freshTrack = { ...extraTrack, inserts: [fuzz(), verb()], joins: undefined };
  assert.ok(D.dispatch([splice(['tracks'], 1, 0, [freshTrack])]));
  assert.deepEqual(M.song.tracks[1]?.inserts.map(x => x.cell), [0, 1], 'spliced track gets grid places');
  assert.deepEqual(M.song.tracks[1]?.joins?.map(j => [j.from, j.to]), [[0, 1]]);
  // Edit track 0's inserts AND move track 0 -> 1 in the same dispatch.
  assert.ok(D.dispatch([set(['tracks', 0, 'inserts'], [fuzz()]), move(['tracks'], 0, 1, 1)]));
  assert.equal(M.song.tracks[1]?.inserts[0]?.cell, 0, 'moved track gets its grid place at new index');
  assert.deepEqual(M.song.tracks[1]?.joins, []);
  // A tile move on one track must not suppress completion on its neighbour.
  assert.ok(D.dispatch([set(['tracks', 1, 'inserts', 0, 'cell'], 7), set(['buses', 0, 'inserts'], [verb()])]));
  assert.equal(M.song.buses[0]?.inserts[0]?.cell, 0);
  D.undo();
  // Edit bus 1's inserts AND remove bus 0 in the same dispatch.
  assert.ok(D.dispatch([set(['buses', 1, 'inserts'], [fuzz(), verb()]), splice(['buses'], 0, 1)]));
  assert.deepEqual(M.song.buses[0]?.inserts.map(x => x.cell), [0, 1], 'surviving bus gets its grid place after removal');
  assert.deepEqual(M.song.buses[0]?.joins?.map(j => [j.from, j.to]), [[0, 1]]);
  assert.ok(D.dispatch([set(['buses', 0, 'inserts'], [])]));
  assert.deepEqual(M.song.buses[0]?.joins, []);
  assert.equal(D.dispatch([set(['buses', 0, 'joins'], [{from:0,to:1,kind:'all',level:100,split:50}])]), false);
  D.undo();
  assert.equal(M.song.buses[0]?.joins.length, 1);
  D.undo();
  assert.equal(M.song.buses.length, 2, 'combined bus edit + removal undoes in one step');

  // 5) Pads in regular kits AND in alternate sounds (tracks.t.sounds.s.kit.p.strip).
  const padWithStrip = () => ({ ...structuredClone(padPatch), strip: { inserts: [] } });
  assert.ok(D.load(song({ mode: 3, kit: [padWithStrip()], sounds: [{ mode: 3, kit: [padWithStrip()] }] })));
  for (const base of [/** @type {const} */ (['tracks', 0, 'kit', 0, 'strip']), /** @type {const} */ (['tracks', 0, 'sounds', 0, 'kit', 0, 'strip'])]) {
    const beforePad = JSON.stringify(stripAt(M.song, base));
    assert.ok(D.dispatch([set([...base, 'inserts'], [fuzz(), verb()])]), base.join('.'));
    assert.deepEqual(stripAt(M.song, base).inserts.map(x => x.cell), [0, 1], base.join('.') + ' cells');
    assert.deepEqual(stripAt(M.song, base).joins.map(j => [j.from, j.to]), [[0, 1]], base.join('.') + ' joins');
    D.undo();
    assert.equal(JSON.stringify(stripAt(M.song, base)), beforePad, base.join('.') + ' undoes in one step');
  }
  // Creating a fresh alternate-sound pad strip object with inserts (no joins) also completes in one step.
  assert.ok(D.dispatch([set(['tracks', 0, 'sounds', 0, 'kit', 0, 'strip'], { inserts: [fuzz(), verb()] })]));
  assert.deepEqual(stripAt(M.song, ['tracks', 0, 'sounds', 0, 'kit', 0, 'strip']).joins.map(j => [j.from, j.to]), [[0, 1]]);
  D.undo();

  // 6) More than 15 effects: refused and explained in the user's words.
  assert.ok(D.load(song()));
  /** @type {string[]} */
  const refused = [];
  const prevRefused = D.onRefused ?? null;
  D.onRefused = why => { refused.push(why); };
  try {
    const sixteen = Array.from({ length: 16 }, () => fuzz());
    assert.equal(D.dispatch([set(['tracks', 0, 'inserts'], sixteen)]), false, '16 hand-written effects refused');
    assert.equal(refused.at(-1), 'The grid holds 15 effects.');
    const fifteen = Array.from({ length: 15 }, () => fuzz());
    assert.ok(D.dispatch([set(['tracks', 0, 'inserts'], fifteen)]), '15 hand-written effects accepted');
    assert.equal(C.whyNot('insert.add', { t: 0, type: 'FUZZLAB' }), 'The grid holds 15 effects.');
    assert.equal(C.whyNot('grid.put', { t: 0, cell: 0, type: 'FUZZLAB' }), 'The grid holds 15 effects.');
    assert.equal(C.whyNot('insert.type', { t: 0, slot: 15, value: 'FUZZLAB' }), 'The grid holds 15 effects.');
    assert.equal(C.exec('insert.add', { t: 0, type: 'FUZZLAB' }), false);
    assert.equal(C.whyNot('mix.aging', { t: 0, id: 'tape' }), 'The grid holds 15 effects.');
    assert.equal(D.dispatch([set(['tracks', 0, 'inserts'], [...track().inserts, fuzz()])]), false);
    assert.equal(refused.at(-1), 'The grid holds 15 effects.');
  } finally {
    D.onRefused = prevRefused;
  }

  // 7) Mix A/B preserves custom track joins.
  assert.ok(D.load(song()));
  command('grid.put', { t: 0, cell: 0, type: 'FILTERLAB' });
  command('grid.put', { t: 0, cell: 1, type: 'VERBLAB' });
  command('grid.join', { t: 0, from: 0, to: 1, kind: 'lows', level: 60, split: 35 });
  const joinsA = structuredClone(track().joins);
  command('mix.ab', { v: 1 });
  command('grid.join', { t: 0, from: 0, to: 1, kind: 'highs', level: 90, split: 70 });
  command('mix.ab', { v: 0 });
  assert.deepEqual(track().joins, joinsA, 'Mix A/B restores custom track joins');

  // 8) Speed of a knob drag in a song with 60+ populated effect chains.
  const chain = M.gridOf({ inserts: [fuzz(), verb(), M.insert({ type: 'DELAYLAB' })], joins: [] });
  const mkPad = () => ({ ...structuredClone(padPatch), strip: structuredClone(chain) });
  const baseTrack = song().tracks[0];
  assert.ok(baseTrack);
  const manyTracks = Array.from({ length: 16 }, () => ({
    ...structuredClone(baseTrack),
    mode: 3,
    ...structuredClone(chain),
    kit: [mkPad(), mkPad(), mkPad()],
  }));
  const manyBuses = Array.from({ length: 4 }, (_, i) => M.newBus(i, structuredClone(chain)));
  const big = { ...song({}, { buses: manyBuses }), tracks: manyTracks, mix: { ...song().mix, ...structuredClone(chain) } };
  assert.ok(D.load(big)); // 16 tracks + 48 kit pads + 4 buses + 1 mix = 69 populated chains
  const t0 = perf.now();
  for (let i = 0; i < 200; i++) {
    assert.ok(D.dispatch([set(['tracks', 0, 'level'], 40 + (i % 50))], { merge: 'knob-speed' }));
    assert.ok(D.dispatch([set(['tracks', 0, 'inserts', 0, 'p', 0], 10 + (i % 80))], { merge: 'fx-knob-speed' }));
  }
  const ms = perf.now() - t0;
  console.log(`ok   400 knob ticks across 69 chains in ${ms.toFixed(1)} ms`);
  assert.ok(ms < 1000, `knob drag across 69 chains too slow: ${ms.toFixed(1)} ms`);
}
console.log('ok   grid rule review checks passed');

// A chain names its effects: each of them is there.
{
  /** @param {string} n @returns {{ name: string; inserts?: string[]; fx?: (string | null)[] }[]} */
  const presets=n=>{ /** @type {unknown} */ const v=require('../ui/presets/'+n+'.json'); assert.ok(Array.isArray(v)); return v; };
  const has=(/** @type {string} */ n)=>new Set(presets(n).map(x=>x.name)), inserts=has('inserts'), fx=has('fx');
  for (const c of presets('chains')) {
    for (const n of c.inserts||[]) assert.ok(inserts.has(n),c.name+': '+n);
    for (const n of c.fx||[]) assert.ok(n===null || fx.has(n),c.name+': '+n);
  }
}
console.log('ok   every chain finds its effects');
