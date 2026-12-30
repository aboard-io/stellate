// Read maps, including their #includes. Never copy the recordings.
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

/**
 * @typedef {{ path: string; name: string; readonly bytes: Buffer }} AuditFile
 * @typedef {{
 *   index(files: AuditFile[]): (path: string) => AuditFile | undefined;
 *   parse(text: string, lookup: (path: string) => AuditFile | undefined, entry: string): {
 *     includes: Set<string>;
 *     seen: Set<string>;
 *     count: number;
 *     parts: { region: Record<string, string | number | undefined>; file?: AuditFile }[];
 *     curves: Record<string, number>[];
 *     control: Record<string, string | number>;
 *     warnings: string[];
 *   };
 *   status(op: string): string;
 *   layers(parts: { region: Record<string, string | number | undefined>; file?: { path: string; name?: string } }[]): { label: string; keep: (p: { region: Record<string, string | number | undefined>; file?: { path: string; name?: string } }) => boolean }[];
 *   selected(parts: { region: Record<string, string | number | undefined>; file?: { path: string; name?: string } }[], keep: (p: { region: Record<string, string | number | undefined>; file?: { path: string; name?: string } }) => boolean): { region: Record<string, string | number | undefined>; file?: { path: string; name?: string } }[];
 * }} AuditSfzApi
 */

/** @param {unknown} v @returns {v is AuditSfzApi} */
function isSfzApi(v) {
  return typeof v === 'object' && v !== null && 'index' in v && typeof v.index === 'function'
    && 'parse' in v && typeof v.parse === 'function' && 'status' in v && typeof v.status === 'function';
}

Reflect.set(globalThis, 'window', globalThis);
await import('../ui/os/core/sfz.js');
await import('../ui/os/core/png.js');
const rawSfz = Reflect.get(globalThis, 'S88SFZ');
if (!isSfzApi(rawSfz)) throw Error('S88SFZ failed to load');
const sfz = rawSfz;

const loader=process.argv[3] ? await import('./sfz-load.mjs') : null;
const rootArg=process.argv[2];
if (!rootArg) throw Error('SFZ root directory required');
const root = rootArg;
/** @type {AuditFile[]} */
const files=[];
/** @param {string} dir */
function walk(dir) {
  for (const f of readdirSync(join(root,dir),{withFileTypes:true})) {
    const rel=join(dir,f.name);
    if (f.isDirectory()) walk(rel);
    else if (f.isFile()) files.push({path:rel,name:f.name,get bytes(){return readFileSync(join(root,rel));}});
  }
}
walk('');
const lookup=sfz.index(files);
/** @type {Set<string>} */
const used=new Set();
/** @type {{ path: string; seen: Iterable<string>; count: number; loaded: number; warnings: string[] }[]} */
const rows=[];
/** @type {Map<string, number>} */
const counts=new Map();
/** @type {Record<string, number>} */
const totals={};
for (const f of files.filter(f=>/\.sfz$/i.test(f.name))) {
  try {
    const r=sfz.parse(f.bytes.toString(),lookup,f.path);
    for (const p of r.includes) used.add(p);
    rows.push({path:f.path,seen:r.seen,count:r.count,loaded:r.parts.length,warnings:r.warnings});
  } catch (e) { rows.push({path:f.path,seen:[],loaded:0,count:0,warnings:[e instanceof Error ? e.message : String(e)]}); }
}
const report=['file\trole\tresolved\tregions\tbank\tdiagnostics'];
/** @type {Record<string, number>} */
const audio={};
let tried=0, reduced=0;
for (const r of rows) {
  const role=used.has(r.path)?'include':!r.count && !r.warnings.length?'definitions':r.loaded===0?'failed':r.count===r.loaded?'mapped':'partial';
  totals[role]=(totals[role]||0)+1;
  if (role!=='include') for (const k of r.seen) counts.set(k,(counts.get(k)||0)+1);
  const notes=role==='include'?['See parent instrument']:r.warnings.filter(x=>!x.startsWith('Missing sample '));
  const missingSample = r.warnings.find(x=>x.startsWith('Missing sample '));
  if (role!=='include' && missingSample) notes.push('Missing recordings, e.g. '+missingSample.slice(15));
  let result='—';
  if (loader && (role==='mapped'||role==='partial')) {
    const looked = lookup(r.path);
    if (looked) {
      const map=sfz.parse(looked.bytes.toString(),lookup,r.path);
      try { result=await loader.check(root,map); }
      catch (e) { result=e instanceof Error ? e.message : String(e); }
      // The full-bank result stands, even if a smaller selection works.
      if (process.argv.includes('--layers') && /^(source|PCM) >/.test(result)) {
        ++tried;
        const trial=await loader.layer(root,map,sfz);
        if (trial) {
          ++reduced;
          console.log('Layer',r.path,trial.label,trial.rows,'rows',trial.mib,'MiB source');
        }
      }
      audio[result]=(audio[result]||0)+1;
      if (report.length%10===0) console.log(r.path,result);
    }
  }
  report.push([r.path,role,r.loaded,r.count,result,notes.join(' | ')||'—'].join('\t'));
}
const table=['opcode\tinstruments\tstatus'];
for (const [k,n] of [...counts].sort(([a,x],[b,y])=>y-x||a.localeCompare(b))) {
  const s=sfz.status(k);
  totals[s]=(totals[s]||0)+1;
  table.push([k,n,s].join('\t'));
}
console.log(rows.length,counts.size,totals,audio);
if (tried) console.log('Reduced banks loaded',reduced,'of',tried);
writeFileSync('docs/sfz-libraries.tsv',report.join('\n')+'\n');
writeFileSync('docs/sfz-opcodes.tsv',table.join('\n')+'\n');
