// SPDX-License-Identifier: MIT
// Draw without reference to particular pieces. Keep the private inspection
// sheet outside the source tree. The last column is for the reviewer.
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { matches, fingerprint, alignment, pitchScore, openings } from './fingerprint.mjs';

const db = new DatabaseSync(process.argv[2], {readOnly:true});
const rows = db.prepare("SELECT id,work,title_raw,subtitle_raw,composer_raw,arranger_raw,metre,bars,tune_open,tune_mid,tune FROM scores WHERE status='ok' AND hidden=0 AND duplicate_of IS NULL AND licence_conflict=0 ORDER BY id").all();
const read = db.prepare('SELECT spl FROM score_spl WHERE id=?');
const groups = new Map();
let seed = 881227;
function draw() {
  let n=0;
  const sample=[];
  return {sample, add(i,j) {
    seed = (Math.imul(1664525,seed)+1013904223)>>>0;
    const k = n<150 ? n : Math.floor((n+1)*seed/4294967296);
    if (k<150) sample[k]=[i,j];
    n++;
  }};
}
const inside=draw(), outside=draw();
for (const [i,r] of rows.entries()) {
  if (!groups.has(r.work)) groups.set(r.work,[]);
  const g=groups.get(r.work);
  for (const j of g) inside.add(i,j);
  g.push(i);
}
const lines=rows.map(r=>openings(r).map(s=>({s})));
matches(lines,(i,j)=>{
  if (rows[i].work!==rows[j].work && alignment(lines[i],lines[j]).score>=15) outside.add(i,j);
});
// Compare all distinct six-step phrases, independently of the best hit.
function phrases(lines) {
  const seen=new Set();
  for (const {s} of lines) for (let i=0;i+6<=s.length;i++) seen.add(s.slice(i,i+6));
  return seen;
}
const fields = ['id','title','subtitle','credit','arranger','bars','metre','opening_hash'];
for (const [section,{sample}] of [['inside',inside],['outside',outside]]) {
  console.log(['sample','n',...['a','b'].flatMap(x=>fields.map(k=>x+'_'+k)),'opening','best','rhythm','coverage','pitch_support_capped','phrase_a','phrase_b','judgment','basis'].join('\t'));
  for (const [n,[i,j]] of sample.entries()) {
    const pair=[rows[i],rows[j]];
    const [a,b]=pair.map(r=>fingerprint(r,read.get(r.id)?.spl));
    const m=alignment(a.lines,b.lines);
    const left=phrases(a.lines), right=phrases(b.lines);
    const both=[...left].filter(h=>right.has(h)).length;
    console.log([section,n+1,...pair.flatMap(r=>[r.id,r.title_raw,r.subtitle_raw,r.composer_raw,r.arranger_raw,r.bars,r.metre,
      createHash('sha256').update(r.tune_open).digest('hex').slice(0,10)]),
      alignment(lines[i],lines[j]).score,a.drums && a.drums===b.drums?'drums':m.score,
      m.rhythm?.toFixed(2)??'',m.coverage.toFixed(2),Math.min(32,pitchScore(a.lines,b.lines)),
      (both/(left.size||1)).toFixed(2),(both/(right.size||1)).toFixed(2),'',''].map(x=>String(x).replace(/[\t\n\r]/g,' ')).join('\t'));
  }
}
db.close();
