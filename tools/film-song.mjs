// Rebuild the downloadable song in place from the film export, or verify it without writing.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const path = new URL('../site/media/mozart-machines.json',import.meta.url);
const input = readFileSync(path,'utf8'), song = JSON.parse(input);
/**
 * @typedef {{micro:object[],tables:object[],tracks:{patch:object}[]}} Mounted
 * @typedef {{ready:Promise<unknown>,M:{song:object,initSong(n:number):object,songForEngine(song:object):string},
 * W:{S88App:{builtRack(id:string):Promise<object|string>},S88Doc:{errors:string[],load(song:object,opt:object):boolean},
 * S88Ops:{clone(song:object):object,applyAll(song:object,ops:object[]):Mounted},
 * S88Racks:{mountOps(song:object,t:number,voice:object|string,opt:object):object[]},
 * S88Schema:{validate(song:object):string[]},S88Hosts:{at(song:object,t:number):{design:number}|null}}}} Headless
 */
const headless = createRequire(import.meta.url)('../tests/headless.js');
assert(headless && typeof headless === 'object' && 'boot' in headless && typeof headless.boot === 'function');
/** @type {Headless} */
const H = headless.boot();
await H.ready;
const {S88App:A,S88Doc:Doc,S88Ops:O,S88Racks:R,S88Schema:S,S88Hosts:Hosts} = H.W;
const M = H.M;
if (song.name === 'Mozart, meet the machines') song.name = 'Mozart meet the machines';
for (const tr of song.tracks) for (const p of tr.patterns) for (const n of p.notes) {
  if (!Number.isInteger(n.v)) n.v = Math.round(n.v);
  if (!Number.isInteger(n.s)) {
    assert.equal(n.s,Math.floor(n.s)+0.55);
    n.o += 55;
    n.s = Math.floor(n.s);
  }
}

const racks = ['hundred','acid-box','taproot','eurorack','vespers','west','walnut','spindrift'];
assert.equal(song.tables.length,racks.length);
song.micro = [];
for (const [i,id] of racks.entries()) {
  const voice = await A.builtRack(id);
  assert.notEqual(typeof voice,'string',id);
  const blank = M.initSong(2);
  const mounted = O.applyAll(blank,R.mountOps(blank,1,voice,{notes:false}));
  const table = song.tables[i];
  assert.deepEqual({...table,design:0},mounted.tables[0],id+' frames');
  assert.deepEqual(song.tracks[9+i].patch,mounted.tracks[1]?.patch,id+' patch');
  table.design = i;
  song.micro.push(mounted.micro[0]);
}

// The export had only compiled triples. Keep the exact bars and heights.
// The app resolves model:hardness to the grand's private operator when playing.
const original = song.autos;
if (original) {
  song.automation = original.map((/** @type {{at:string,id:string,pts:number[],lo:number,hi:number}} */ lane)=>{
    const {at,id,lo,hi,pts} = lane;
    const [,t,...tail] = at.split('.');
    const key = tail.join('.');
    const param = key === 'patch.instrument.controls.hardness' ? 'model:hardness'
      : key === 'inserts.0.p.0' ? 'insert:0:0' : key === 'inserts.0.mix' ? 'insert:0:mix' : key;
    const points = [];
    for (let i=0;i<pts.length;i+=3) {
      assert.equal(pts[i+2],0);
      points.push({bar:pts[i],val:pts[i+1],curve:'linear'});
    }
    return {id,target:{track:Number(t),param,lo,hi},on:1,mode:'override',points};
  });
  delete song.autos;
}
assert.deepEqual(song.tracks[3].inserts[0].p.slice(0,6),[1,16,0,0,53,149]);
assert.deepEqual(S.validate(song),[]);
assert(Doc.load(O.clone(song),{undoable:true,label:'OPEN'}),Doc.errors.at(-1));
for (const [i,id] of racks.entries()) assert.equal(Hosts.at(M.song,9+i)?.design,i,id);
const {autos} = JSON.parse(M.songForEngine(M.song));
assert.equal(autos.length,10);
if (original) for (const [i,lane] of original.entries()) {
  const to = i === 0 ? [{p:['tracks',0,'patch','ops',0,'pos']}] : lane.to;
  assert.deepEqual(autos[i],{...lane,to});
}
const output = JSON.stringify(song)+'\n';
if (process.argv.includes('--check')) assert(output===input,'Run node tools/film-song.mjs');
else writeFileSync(path,output);
console.log('Film song opens with eight library racks and ten automation lanes.');
