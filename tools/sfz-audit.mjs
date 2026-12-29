// Read maps, including their #includes. Never copy the recordings.
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
globalThis.window=globalThis;
await import('../ui/os/core/sfz.js');
await import('../ui/os/core/png.js');
const loader=process.argv[3] && await import('./sfz-load.mjs');
const root=process.argv[2], files=[];
function walk(dir) {
  for (const f of readdirSync(join(root,dir),{withFileTypes:true})) {
    const path=join(dir,f.name);
    if (f.isDirectory()) walk(path);
    else if (f.isFile()) files.push({path,name:f.name,get bytes(){return readFileSync(join(root,path));}});
  }
}
walk('');
const lookup=S88SFZ.index(files), used=new Set(), rows=[], counts=new Map(), totals={};
for (const f of files.filter(f=>/\.sfz$/i.test(f.name))) {
  try {
    const r=S88SFZ.parse(f.bytes.toString(),lookup,f.path);
    for (const p of r.includes) used.add(p);
    rows.push({path:f.path,seen:r.seen,count:r.count,loaded:r.parts.length,warnings:r.warnings});
  } catch (e) { rows.push({path:f.path,seen:[],loaded:0,count:0,warnings:[e.message]}); }
}
const report=['file\trole\tresolved\tregions\tbank\tdiagnostics'];
const audio={};
let tried=0, reduced=0;
for (const r of rows) {
  const role=used.has(r.path)?'include':!r.count && !r.warnings.length?'definitions':r.loaded===0?'failed':r.count===r.loaded?'mapped':'partial';
  totals[role]=(totals[role]||0)+1;
  if (role!=='include') for (const k of r.seen) counts.set(k,(counts.get(k)||0)+1);
  const notes=role==='include'?['See parent instrument']:r.warnings.filter(x=>!x.startsWith('Missing sample '));
  if (role!=='include' && r.warnings.some(x=>x.startsWith('Missing sample '))) notes.push('Missing recordings, e.g. '+r.warnings.find(x=>x.startsWith('Missing sample ')).slice(15));
  let result='—';
  if (loader && (role==='mapped'||role==='partial')) {
    const map=S88SFZ.parse(lookup(r.path).bytes.toString(),lookup,r.path);
    try { result=await loader.check(root,map); }
    catch (e) { result=e.message; }
    // The full-bank result stands, even if a smaller selection works.
    if (process.argv.includes('--layers') && /^(source|PCM) >/.test(result)) {
      ++tried;
      const trial=await loader.layer(root,map,S88SFZ);
      if (trial) {
        ++reduced;
        console.log('Layer',r.path,trial.label,trial.rows,'rows',trial.mib,'MiB source');
      }
    }
    audio[result]=(audio[result]||0)+1;
    if (report.length%10===0) console.log(r.path,result);
  }
  report.push([r.path,role,r.loaded,r.count,result,notes.join(' | ')||'—'].join('\t'));
}
const table=['opcode\tinstruments\tstatus'];
for (const [k,n] of [...counts].sort(([a,x],[b,y])=>y-x||a.localeCompare(b))) {
  const s=S88SFZ.status(k);
  totals[s]=(totals[s]||0)+1;
  table.push([k,n,s].join('\t'));
}
console.log(rows.length,counts.size,totals,audio);
if (tried) console.log('Reduced banks loaded',reduced,'of',tried);
writeFileSync('docs/sfz-libraries.tsv',report.join('\n')+'\n');
writeFileSync('docs/sfz-opcodes.tsv',table.join('\n')+'\n');
