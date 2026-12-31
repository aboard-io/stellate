// Coverage of the playable bank, including secondary decks and legacy operators.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const moves=createRequire(import.meta.url)('./ui/moves.js');
/** @param {unknown} obj @returns {obj is PlugMoves} */
function readable(obj) { return !!obj && typeof obj==='object' && 'at' in obj && 'value' in obj; }
if(!readable(moves)) throw Error('Missing parameter mappings');
const root=process.argv[2];
const cabinets=JSON.parse(fs.readFileSync(new URL('rack-panels.json',import.meta.url),'utf8'));
/** @type {{name:string,dims?:number[]}[]} */
const tables=JSON.parse(fs.readFileSync(new URL('../ui/tables.json',import.meta.url),'utf8'));
const refs=new Set();
const physical=new Set(['PIANO','STRUCK','GUITAR','PHYS','PLUCK','WIND','HAND','BRASS','BUILT','NET']);
for(const id of ['clockwork','effects-grid','analog','model','fm','sampler','voice','cubic','rack','drums']) {
  const dir=root+'/'+id+'/';
  const meta=JSON.parse(fs.readFileSync(dir+'plugin.json','utf8'));
  const lines=fs.readFileSync(dir+'bank.txt','utf8').trim().split('\n');
  let missing=0, chains=0, papers=0;
  for(const [i,line] of lines.entries()) {
    const {song,map,p}=JSON.parse(line),track=song.tracks[0];
    const op=track.patch?.ops?.[0];
    const labels=meta.labels[i].slice(0,8);
    /** @type {PlugMapping} */
    const mapping=map||{};
    const ref=meta.info[i].ref;
    if(ref) refs.add(ref);
    const seen=new Set();
    for(const [k,q] of meta.params.slice(0,8).entries()) {
      if(!q.key?.startsWith('main.')) continue;
      const tag=id+' '+i+' '+labels[k];
      assert(!/Network X|\bCv\b|\bFm\b|\bamt\b|wow\/flt/i.test(labels[k].replace(/\bFM\b/g,'')),tag);
      const targets=mapping[q.key];
      assert(targets?.length,tag);
      if(q.key==='main.tune' && targets[0]?.path.at(-1)==='fine') {
        /** @type {BakePatch} */
        const patch=track.mode===3?track.kit[0]:track.patch;
        const active=patch.ops.flatMap((op,j)=>op.type==='OFF'?[]:[j]);
        const first=targets[0];
        assert.deepEqual(targets.map(m=>Number(m.path.at(-2))).sort(),active,tag);
        for(const m of targets) {
          assert.equal(m.path.at(-1),'fine',tag);
          const offset=Number(moves.at(song,m.path)??0)-Number(moves.at(song,first.path)??0);
          assert.equal(m.t.length,first.t.length,tag);
          for(const [j,v] of m.t.entries())
            assert(Math.abs(v-Number(first.t[j])-offset)<1e-6,tag);
        }
      }
      for(const move of targets) {
        const path=move.path.join('.');
        assert(!seen.has(path),tag);
        seen.add(path);
        const expected=moves.at(song,move.path)??move.or;
        assert(Number.isFinite(expected),tag);
        if(move.words) {
          assert.equal(move.choices?.length,move.words.length,tag);
          assert.equal(new Set(move.choices).size,move.words.length,tag);
        }
        assert(Math.abs(Number(moves.value(q,move,p[k]))-Number(expected))<1e-6,tag);
        assert(!/\.(filter2?|unison|over|vibDelay)$/.test(path),tag);
        if(id==='rack' && (cabinets[ref.slice(6)] || /^racks:(turnstile|vespers)/.test(ref)))
          assert.equal(move.path[3],'rack',tag);
      }
    }
    const paths=Object.values(mapping).slice(0,8).flat().map(m=>m.path.at(-1));
    if(id==='clockwork' && track.inserts[0].tabletop) assert.deepEqual(map.cloth[0].t,[0,1]);
    if(track.inserts?.length>1) ++chains;
    if(song.distributor) ++papers;
    if(id==='analog' && physical.has(op?.type)) ++missing;
    if(id==='model' && ['BRASS','WIND'].includes(op?.type) && labels.includes('Hardness')) ++missing;
    if(id==='cubic') {
      const dims=tables.find(t=>t.name===op.table)?.dims || [1,1,1];
      const expected=op.type==='VECTOR' ?
        (op.wave===0?['pos','posY','detune']:['dens','damp','vel']):
        ['pos',Number(dims[1])>1 && op.table!=='ELEC GRAND CUBE'?'posY':op.unison>=2?'detune':'pan',Number(dims[2])>1?'posZ':'vel'];
      if(expected[1]==='pan') assert.deepEqual(mapping['main.edge'],[{path:['tracks',0,'pan'],t:[-100,100]}]);
      assert.deepEqual(meta.params.slice(0,3).map((/** @type {PlugParam} */ q)=>mapping[q.key||'']?.[0]?.path.at(-1)),expected,meta.presets[i]);
    }
    if(id==='voice' && !(labels.includes(op.type==='FORMANT' && op.wave===1?'Formant frequency':'Vowel') && paths.includes(op.type==='FORMANT'?'pos':'vowel'))) ++missing;
    if(id==='fm' && !paths.includes('fb')) ++missing;
    if(id==='model' && new Set(labels).size!==8) ++missing;
    if(id==='rack' && (new Set(labels).size!==8 || labels.join().startsWith('Cutoff,Resonance,Drive,Bit reduction'))) ++missing;
  }
  const keys=meta.params.map((/** @type {PlugParam} */ p)=>p.key);
  if(id==='rack') assert.equal(papers,5);
  if(id==='drums' && (!keys.includes('accent') || !keys.includes('pad16.level'))) ++missing;
  if(id==='effects-grid' && (chains<3 || !keys.includes('14.p47'))) ++missing;
  console.log(id,{missing,chains,papers});
  if(missing) process.exitCode=1;
}

for(const file of ['rack-strips.json','responses.json']) {
  const assignments=JSON.parse(fs.readFileSync(new URL(file,import.meta.url),'utf8'));
  for(const ref of Object.keys(assignments)) assert(refs.has(ref),file+' has a stale preset '+ref);
}

// Worker reads must drain temporary objects locally. C++ members are
// destroyed in reverse order, so the cache leases must precede Studio.
const core=fs.readFileSync(new URL('Core.h',import.meta.url),'utf8');
const mac=fs.readFileSync(new URL('Mac.mm',import.meta.url),'utf8');
for(const [what,ok] of [
  ['resource pool',/std::string file\(const char \*name\) \{\s*@autoreleasepool/.test(mac)],
  ['bank lifetime',/shared_ptr<const s88::Bank> samples, tables;[^]*unique_ptr<s88::Studio> studio;/.test(core)]
]) if(!ok) {console.error(what); process.exitCode=1;}
