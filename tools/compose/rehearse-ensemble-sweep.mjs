// node tools/compose/rehearse-ensemble-sweep.mjs
// Compare a reproducible partner for every source. Look for extremes to audition
// within each practice, without training the composer to maximize a score.
import {openEditor,sure} from './genre-stage.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const {win}=await openEditor(),M=win.S88;
await Promise.all(['kits','patches'].map(k=>win.S88Drawers.ready(k)));
const session=win.S88App.playgroundField(()=>0),map=session.map;
const names=session.find('').map(p=>p.name);
const rows=[];
assert((await map.run('ensemble',{mode:'auto',shared:true})).ok);
for(const [i,from] of names.entries()){
  const to=sure(names[(i+169)%names.length],'partner');
  const r=await map.run('blend',{from,to,amount:50});
  assert(r.ok,r.ok?'':from+' / '+to+' '+r.why);
  assert.deepEqual(win.S88Schema.validate(M.song),[],from+' / '+to);
  const items=map.read();
  const q=sure(items.find(p=>p.key==='ensemble')?.meta?.quality,from);
  const turns=sure(items.find(p=>p.key==='dialogue')?.meta?.turns,from);
  const exchanges=turns.filter(t=>t.link?.changed||t.answer>=0).length;
  assert(Number(q.attackSteps)>0,from+' silent');
  rows.push({from,to,exchanges,...q});
  if(!((i+1)%100))console.log(rows.length,'pairs');
}
session.close();
mkdirSync('build/ensemble',{recursive:true});
writeFileSync('build/ensemble/score-evidence.json',JSON.stringify(rows,null,2));
console.log(rows.length,'pairs ·',rows.filter(r=>r.exchanges).length,'with exchanges');
