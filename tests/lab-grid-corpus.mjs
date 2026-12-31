// First build the unchanged engine and keep s88engine.* in build/before.
// Compare the same window in each engine, including the first echo.
import {createRequire} from 'node:module';
import {readdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {song} from '../tools/turns.mjs';
import {preset} from '../tools/labs-audio.mjs';
import offline from '../tools/spl-engine.js';
/**
 * @typedef {Awaited<ReturnType<typeof offline>>} OfflineEngine
 * @typedef {{ cell?: number }} GridInsert
 * @typedef {{ inserts?: GridInsert[]; joins?: unknown[] }} GridOwner
 * @typedef {{
 *   name?: string;
 *   bpm?: number;
 *   tracks?: { patterns: { notes: { n: number }[] }[] }[];
 *   sections?: { bars: number; repeat?: number }[];
 *   tables?: { frames: string[] }[];
 * }} CorpusSong
 * @typedef {{
 *   LABS: Record<string, { presets: { name: string }[] }>;
 *   gridOf(owner: GridOwner): { inserts: GridInsert[]; joins: unknown[] };
 *   gridError(owner: GridOwner): string;
 * }} S88CorpusApi
 * @typedef {{
 *   forEachInsertChain(song: object, fn: (path: (string | number)[], list: GridInsert[]) => void): void;
 * }} S88SchemaApi
 * @typedef {{
 *   ready?: Promise<unknown>;
 *   genres(): { name: string }[];
 *   build(a: null, opts: { genre: string; seed: number }): CorpusSong;
 * }} StellateApi
 * @typedef {{ name: string; insert: object }} InsertPreset
 * @typedef {{ name: string; fx: object }} FxPreset
 * @typedef {{ name: string; inserts: string[] }} ChainPreset
 * @typedef {{ name: string; kit: object }} KitPreset
 */

/** @param {unknown} w @returns {asserts w is { S88: S88CorpusApi; S88Schema: S88SchemaApi }} */
function assertCorpusGlobals(w) {
  assert.ok(typeof w==='object' && w!==null && 'S88' in w && 'S88Schema' in w,'S88 globals missing');
}
/** @param {unknown} v @returns {asserts v is StellateApi} */
function assertStellate(v) {
  assert.ok(typeof v==='object' && v!==null && 'genres' in v && 'build' in v,'stellate missing');
}
/** @param {unknown} v @returns {v is CorpusSong} */
function isCorpusSong(v) { return typeof v==='object' && v!==null; }
/** @param {unknown} v @returns {asserts v is GridOwner} */
function assertGridOwner(v) { assert.ok(typeof v==='object' && v!==null,'owner missing'); }
/** @param {object} root @param {readonly (string | number)[]} path @returns {GridOwner} */
function ownerAt(root, path) {
  /** @type {unknown} */
  let cur = root;
  for (const k of path.slice(0, -1)) {
    assert.ok(typeof cur === 'object' && cur !== null, 'invalid path');
    cur = Object.getOwnPropertyDescriptor(cur, k)?.value;
  }
  assertGridOwner(cur);
  return cur;
}
/** @param {unknown} v @returns {asserts v is InsertPreset[]} */
function assertInserts(v) { assert.ok(Array.isArray(v)); }
/** @param {unknown} v @returns {asserts v is FxPreset[]} */
function assertFxPresets(v) { assert.ok(Array.isArray(v)); }
/** @param {unknown} v @returns {asserts v is ChainPreset[]} */
function assertChains(v) { assert.ok(Array.isArray(v)); }
/** @param {unknown} v @returns {asserts v is KitPreset[]} */
function assertKits(v) { assert.ok(Array.isArray(v)); }

const require=createRequire(import.meta.url);
const B=require('../ui/stellate.js');
assertStellate(B);
/** @type {unknown} */
const win=window;
assertCorpusGlobals(win);
const M=win.S88;
const Schema=win.S88Schema;
if (B.ready) await B.ready;
const current=process.env.S88_ENGINE_DIR;
/** @returns {Promise<[OfflineEngine, OfflineEngine]>} */
async function pair() {
  process.env.S88_ENGINE_DIR=process.env.GRID_BASELINE||'build/before';
  const before=await offline(48000);
  process.env.S88_ENGINE_DIR=current;
  return [before,await offline(48000)];
}
/** @type {OfflineEngine | undefined} */
let before;
/** @type {OfflineEngine | undefined} */
let after;
let total=0, frames=0, silent=0;
/** @param {OfflineEngine} e @param {CorpusSong} s @param {number} blocks */
function render(e,s,blocks) {
  e.call('stop'); e.call('allOff');
  assert.equal(e.call('setSong',JSON.stringify(s)),true,s.name);
  e.call('transport',{mode:'SONG'}); e.call('locate',0); e.call('play');
  const out=new Float32Array(256*blocks);
  for(let i=0;i<blocks;i++)
    e.process(128).forEach((x,k)=>out.set(x.subarray(0,128),256*i+k*128));
  return Buffer.from(out.buffer);
}
/** @param {string} name @param {CorpusSong} s @param {number} [blocks] @param {CorpusSong} [source] */
function check(name,s,blocks=160,source=s) {
  assert.ok(before && after,'engines not initialized');
  const a=render(before,source,blocks);
  Schema.forEachInsertChain(s,(path,list)=>{
    if(path[0]==='loss'||!list.length) return;
    const owner=ownerAt(s,path);
    Object.assign(owner,M.gridOf(owner));
    assert.equal(M.gridError(owner),'',name);
  });
  const b=render(after,s,blocks);
  assert.ok(a.equals(b),name);
  const audible=new Float32Array(a.buffer,a.byteOffset,a.length/4).some(v=>Math.abs(v)>1e-5);
  if (!audible) { ++silent; console.log('quiet excerpt',name); }
  // These two stored songs contain only zero samples in their own tables.
  if (name==='glass-house.json' || name==='canon-at-the-well.json') {
    assert.ok(s.tables?.length && s.tables.every(t=>t.frames.every(f=>
      !Buffer.from(f,'base64').some(Boolean))));
    assert.equal(audible,false,name);
  } else if (name.endsWith('.json') && !['init.json','general-midi.json'].includes(name))
    assert.ok(audible,name);
  ++total; frames+=128*blocks;
}
for (const f of readdirSync('ui/songs').filter(f=>f.endsWith('.json'))) {
  const s=require('../ui/songs/'+f);
  if (!isCorpusSong(s) || !s.tracks) continue;
  const original=process.env.GRID_ORIGINAL_SONGS
    ? JSON.parse(readFileSync(process.env.GRID_ORIGINAL_SONGS+'/'+f,'utf8'))
    : structuredClone(s);
  const row=structuredClone(s);
  Schema.forEachInsertChain(row,(path,list)=>{
    if(path[0]==='loss'||!list.length) return;
    const owner=ownerAt(row,path), orig=ownerAt(s,path);
    assert.equal(M.gridError(owner),'',f);
    // These pairs play in parallel. Removing their explicit empty joins
    // would wire them in series. Pin both cells and topology instead.
    if (f==='band-river-road.json' && path[0]==='tracks' && path.length===3 && (path[1]===4 || path[1]===6)) {
      assert.deepEqual(list.map(x=>x.cell),[path[1]===4 ? 1 : 2,0]);
      assert.deepEqual(owner.joins,[]);
      assert.deepEqual(M.gridOf(owner),{inserts:list,joins:[]});
      return;
    }
    delete owner.joins;
    for(const x of list) delete x.cell;
    assert.deepEqual(M.gridOf(owner),M.gridOf(orig),f);
  });
  if (process.env.GRID_ORIGINAL_SONGS) assert.deepEqual(row,original,f);
  [before,after]=await pair();
  const bars=(s.sections||[]).reduce((n,q)=>n+q.bars*(q.repeat||1),0);
  check(f,s,process.argv.includes('--whole')?Math.ceil(48000*bars*240/(s.bpm||120)/128):360,row);
  before.free(); after.free();
}
console.log('songs',total);
if (process.argv.includes('--songs')) { console.log({total,frames,silent}); process.exit(0); }
[before,after]=await pair();
for (const {name} of B.genres()) check(name,B.build(null,{genre:name,seed:7}));
console.log('genres',B.genres().length);
for (const [type,lab] of Object.entries(M.LABS))
  for (const {name} of lab.presets) check(name,song({inserts:[preset(type,name)]}),260);
console.log('through lab banks',total);
const inserts=require('../ui/presets/inserts.json');
assertInserts(inserts);
for(const {name,insert} of inserts) check(name,song({inserts:[insert]}));
const fxPresets=require('../ui/presets/fx.json');
assertFxPresets(fxPresets);
for(const {name,fx} of fxPresets) check(name,song({inserts:[fx]}));
const chains=require('../ui/presets/chains.json');
assertChains(chains);
for(const {name,inserts:names} of chains)
  check(name,song({inserts:names.map(n=>{
    const hit=inserts.find(x=>x.name===n);
    assert.ok(hit,'missing insert '+n);
    return hit.insert;
  })}));
const kits=require('../ui/presets/kits.json');
assertKits(kits);
for(const {name,kit} of kits) {
  const s=song({mode:3,kit});
  const note=s.tracks[0]?.patterns[0]?.notes[0];
  assert.ok(note,'note missing');
  note.n=0;
  check(name,s);
}
console.log({total,frames,silent});
