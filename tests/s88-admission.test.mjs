// CTest passes s88stateroundtrip so the same rows exercise the native Studio and WASM.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import { M, Doc, Hosts, O } from './hosts-kit.mjs';
import { engine } from './table/harness.mjs';

const bare = { window:{}, structuredClone };
runInNewContext(readFileSync(new URL('../ui/model.js',import.meta.url),'utf8'), bare);
const standalone = Reflect.get(bare.window,'S88');
const presets = JSON.parse(readFileSync(new URL('../ui/presets/patches.json',import.meta.url),'utf8'));
const cello = presets.find((/** @type {{patch:{instrument?:{id:string}}}} */ x) => x.patch.instrument?.id === 'cello').patch;
const fm = { type:'FM6', fmWave:[0,1,2,3,4,8], fmDb:0 };
const room = { id:'tabletop', state:{things:[]} };
/** @typedef {(string|number)[]} Path */
/** @type {{name:string, ok:boolean, base:object, song:object, edits:[Path,unknown][]}[]} */
const rows = [];
/** @param {string} name @param {object} track @param {Path} path @param {unknown} value @param {boolean} [ok] @param {[Path,unknown][]} [prefix] */
function row(name, track, path, value, ok=false, prefix=[]) {
  const base = M.initSong(2);
  Object.assign(base.tracks[0],track);
  base.tracks[1].host=null;
  base.labs={};
  const song = structuredClone(base);
  /** @type {[Path,unknown][]} */
  const edits = [...prefix,[path,value]];
  for (const [p,v] of edits) {
    let at = song;
    for (const k of p.slice(0,-1)) at=at[k];
    const last=p.at(-1);
    assert(last !== undefined);
    at[last]=v;
  }
  rows.push({name,base,song,edits,ok});
}
const tr=['tracks',0], patch=[...tr,'patch'], op=[...patch,'ops',0], inst=[...patch,'instrument'];
row('pressure 127',{patch:cello},[...inst,'controls','pressure'],127,true);
row('pressure 128',{patch:cello},[...inst,'controls','pressure'],128);
row('mixed batch',{patch:cello},[...inst,'controls','pressure'],128,false,[[[...inst,'controls','speed'],30]]);
row('final value wins',{patch:cello},[...inst,'controls','pressure'],60,true,[[[...inst,'controls','pressure'],128]]);
row('fractional control',{patch:cello},[...inst,'controls','pressure'],10.5);
row('layered FM kit',{layers:[{kit:[{ops:[fm]}]}]},[...tr,'layers',0,'kit',0,'ops',0,'fmWave',5],9);
row('nested alternate',{sounds:[{name:'Alt',layers:[{patch:cello}]}]},[...tr,'sounds',0,'layers',0,'patch','instrument','id'],'unknown');
row('unknown',{patch:cello},[...inst,'id'],'no-such-cello');
row('unknown in kit',{kit:[cello]},[...tr,'kit',0,'instrument','id'],'unknown');
row('alternate pressure',{sounds:[{name:'Alt',patch:cello}]},[...tr,'sounds',0,'patch','instrument','controls','pressure'],128);
for (const v of [0,1,2,-1,true,0.5,'1',null]) row('fmDb '+JSON.stringify(v),{patch:{ops:[fm]}},[...op,'fmDb'],v,v===0||v===1);
for (const v of [0,8,-1,9,2.5,true,'2',null]) row('wave '+JSON.stringify(v),{patch:{ops:[fm]}},[...op,'fmWave',4],v,v===0||v===8);
for (const v of [[99],[0,1,2,3,4,5,6],null,{}]) row('waves '+JSON.stringify(v),{patch:{ops:[fm]}},[...op,'fmWave'],v);
for (const v of [null,{},'bad',[]]) row('subs '+JSON.stringify(v),{},[...tr,'patterns',0],{...M.newPattern('B'),subs:v},Array.isArray(v));
const osc = {ops:[{type:'OSC',wave:0}]};
for (const w of [8,9,10,11]) {
  const suffix=['ops',0,'wave'];
  row('unit '+w,{units:{keys:{patch:osc}}},[...tr,'units','keys','patch',...suffix],w,w===11);
  row('main '+w,{patch:osc},[...patch,...suffix],w,w===11);
  row('kit '+w,{kit:[osc]},[...tr,'kit',0,...suffix],w,w===11);
  row('alternate '+w,{sounds:[{name:'Alt',patch:osc}]},[...tr,'sounds',0,'patch',...suffix],w,w===11);
  row('layer '+w,{layers:[{patch:osc}]},[...tr,'layers',0,'patch',...suffix],w,w===11);
}
row('unit sample',{},[...tr,'units'],{keys:{patch:{ops:[{type:'SAMPLE',sample:99999}]}}});
row('unit alternate FM',{},[...tr,'units'],{keys:{sounds:[{patch:{ops:[{...fm,fmDb:2}]}}]}});
row('track pan',{},[...tr,'pan'],500);
row('track level',{},[...tr,'level'],-1);
row('track width',{},[...tr,'width'],201);
row('corrected pan',{},[...tr,'pan'],-100,true,[[[...tr,'pan'],500]]);
row('unit mode type',{},[...tr,'units'],{keys:{mode:'1'}});
row('tempo range',{},['bpm'],5000);
row('swing range',{},['swing'],500);
row('master range',{},['master'],-1);
row('unit mode',{},[...tr,'units'],{keys:{mode:2}});
row('unknown_host',{host:room},[...tr,'host','id'],'unknown_host');
row('labs.fourth',{},['labs','fourth'],{});
for (const {id} of Hosts.defs()) row(id,{host:room},[...tr,'host','id'],id,true);
row('one_room',{},['tracks',1,'host'],room,true);
row('two_rooms',{host:room},['tracks',1,'host'],room);

for (const v of [0,1,2,3,4,5.1,6,'5',null]) row('song version '+JSON.stringify(v),{},['v'],v);
const labStart=rows.length;
const cycle = [...Array(60).fill(0),1,65,0,1,64,0];
const heavy = Array(37).fill(100);
const rack = (/** @type {number[]} */ p) => [{type:'FUZZLAB',p}];
row('Lab unit',{},[...tr,'units'],{keys:{inserts:rack(cycle)}});
row('Lab cycle',{},[...tr,'inserts'],rack(cycle));
row('Lab cost',{},[...tr,'inserts'],rack(heavy));
const pitch=Array(81).fill(0);
for(let i=9;i<54;i+=9) { pitch[i]=33; pitch[i+4]=75; }
row('Pitch source cost',{},[...tr,'inserts'],[{type:'PITCHLAB',p:pitch}]);
row('Lab float cycle',{},[...tr,'inserts'],rack([...Array(60).fill(0),1,64.0000001]));
row('Lab master',{},['mix','inserts'],rack(cycle));
row('Lab pad',{},[...tr,'kit'],[{strip:{inserts:rack(heavy)}}]);
row('Lab corrected batch',{inserts:rack(Array(66).fill(0))},[...tr,'inserts',0,'p',63],0,true,
  [[[...tr,'inserts',0,'p',60],1],[[...tr,'inserts',0,'p',61],65],
   [[...tr,'inserts',0,'p',64],64],[[...tr,'inserts',0,'p',63],1]]);

const native = process.argv[2];
const replies = native ? execFileSync(native,['--admission'],{input:rows.map(r=>JSON.stringify(r)).join('\n'),encoding:'utf8'}).trim().split('\n') : [];
if (native) assert.equal(replies.length,rows.length);
const e = await engine();
const failures = [];
for (const [i,{name,ok,base,song,edits}] of rows.entries()) {
  const text=JSON.stringify(song);
  /** @type {Record<string,boolean>} */
  const result = replies[i] ? JSON.parse(replies[i]) : {};
  result.bare = !standalone.songInputError(song);
  result.loadSong = standalone.loadSong(text);
  result.input = !M.songInputError(song);
  for (const undoable of [false,true]) {
    assert.equal(Doc.load(base),true,name);
    result[undoable?'Open':'load']=Doc.load(text,{undoable});
  }
  if (i>=labStart) {
    assert.equal(Doc.load(base),true,name);
    result.Jam=Doc.receive(edits.map(([path,value])=>O.set(path,value)),name);
  }
  for (const cmd of ['setSong','replaceSong','ownSong','pageSong','editSong','setValues']) {
    assert.equal(e.call('setSong',base,1),true,name);
    const before=e.call('getSong');
    const beforePage=e.call('getPageSong');
    const accepted = cmd==='pageSong' ? e.call(cmd,text,e.status().songVersion)
      : e.call(cmd,cmd==='editSong'||cmd==='setValues' ? edits : text);
    result['wasm.'+cmd]=accepted;
    if (!accepted) {
      assert.equal(e.call('getSong'),before,name+' '+cmd);
      assert.equal(e.call('getPageSong'),beforePage,name+' '+cmd);
    }
    e.render(.001);
  }
  const wrong=Object.keys(result).filter(k=>result[k]!==ok);
  if (wrong.length) failures.push(name+' expected '+ok+' on '+wrong.join(', '));
}
assert.deepEqual(failures,[]);
console.log(rows.length+' admission rows agree on web, WASM'+(native?' and native Studio':''));

// The page resolves rack units and sample indices before Studio plays
// them. Check the same boundary before either Open or a peer batch.
for(const op of [{type:'OSC',wave:8},{type:'SAMPLE',sample:99999}]) {
  const base=M.initSong(2), units={keys:{patch:{ops:[op]}}};
  const change=O.set(['tracks',1,'units'],units), song=O.apply(base,change);
  assert.ok(standalone.songInputError(song));
  assert.ok(M.songInputError(song));
  assert.ok(Doc.load(base));
  const before=M.song;
  assert.equal(Doc.load(song),false);
  assert.equal(Doc.receive([change],'Jam unit'),false);
  assert.equal(M.song===before,true);
}
