// Coverage of the playable bank, including secondary decks and legacy operators.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const root=process.argv[2];
/** @type {{name:string,dims?:number[]}[]} */
const tables=JSON.parse(fs.readFileSync(new URL('../ui/tables.json',import.meta.url),'utf8'));
const physical=new Set(['PIANO','STRUCK','GUITAR','PHYS','PLUCK','WIND','HAND','BRASS','BUILT','NET']);
for(const id of ['clockwork','effects-grid','analog','model','fm','voice','cubic','rack','drums']) {
  const dir=root+'/'+id+'/';
  const meta=JSON.parse(fs.readFileSync(dir+'plugin.json','utf8'));
  const lines=fs.readFileSync(dir+'bank.txt','utf8').trim().split('\n');
  let missing=0, chains=0, papers=0;
  for(const [i,line] of lines.entries()) {
    const {song,map}=JSON.parse(line),track=song.tracks[0];
    const op=track.patch?.ops?.[0];
    const labels=meta.labels[i].slice(0,8);
    /** @type {PlugMapping} */
    const mapping=map||{};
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
        ['pos',Number(dims[1])>1 && op.table!=='ELEC GRAND CUBE'?'posY':'detune',Number(dims[2])>1?'posZ':'vel'];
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

// Worker reads must drain temporary objects locally. C++ members are
// destroyed in reverse order, so the cache leases must precede Studio.
const core=fs.readFileSync(new URL('Core.h',import.meta.url),'utf8');
const mac=fs.readFileSync(new URL('Mac.mm',import.meta.url),'utf8');
for(const [what,ok] of [
  ['resource pool',/std::string file\(const char \*name\) \{\s*@autoreleasepool/.test(mac)],
  ['bank lifetime',/shared_ptr<const s88::Bank> samples, tables;[^]*unique_ptr<s88::Studio> studio;/.test(core)]
]) if(!ok) {console.error(what); process.exitCode=1;}
