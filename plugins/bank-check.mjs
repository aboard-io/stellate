// One host per bank and format. Keep four engines busy without opening a UI.
import {execFile} from 'node:child_process';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [root,probe,binary]=process.argv.slice(2);
if(!root||!probe||!binary) throw Error('Expected bank, probe and CLAP binary');
 /** @param {string} command @param {string[]} args @returns {Promise<string>} */
function run(command,args) {
  return new Promise((resolve,reject)=>execFile(command,args,(error,stdout,stderr)=>
    error?reject(Error(error.message+' '+stderr)):resolve(stdout)));
}
/** @type {{plugins:PluginEntry[]}} */
const {plugins}=JSON.parse(readFileSync(new URL('catalog.json',import.meta.url),'utf8'));
const formats=[[44100,64],[44100,512],[96000,64],[96000,512]];
const queue=plugins.flatMap(({id},i)=>formats.map(([hz,n],f)=>({id,i,hz,n,f})));
/** @typedef {{name:string,peak:number,db:number,lu:number}} Reading */
/** @type {Reading[][][]} */
const all=plugins.map(()=>[]);
async function worker() {
  for(let job; (job=queue.shift());) {
    const {id,i,hz,n,f}=job;
    const {presets}=JSON.parse(readFileSync(root+'/'+id+'/plugin.json','utf8'));
    try {
      const stdout=await run(String(probe),[String(root),String(binary),id,String(i),String(hz),String(n)]);
      const rows=stdout.trim().split('\n').map((line,k)=>{
        const [at,peak,rms,lu]=line.split(' ').map(Number);
        assert.equal(at,k);
        assert(peak && rms && lu!=null && Number.isFinite(peak+rms+lu),id+' '+presets[k]+' silent or invalid at '+hz+'/'+n);
        return {name:presets[k],peak,lu,db:20*Math.log10(rms)};
      });
      assert.equal(rows.length,presets.length);
      const results=all[i];
      assert(results);
      results[f]=rows;
    } catch(error) {
      console.error(error instanceof Error?error.message:error);
      process.exitCode=1;
    }
  }
}
const jobs=Math.max(1,Math.min(4,Number(process.env.JOBS)||4));
await Promise.all(Array.from({length:jobs},worker));
console.log('Loaded, rendered, reopened and bypassed. Counts per rate/block. Loudness in LU at 44100/512.');
console.log('Plug-in | 44100/64 | 44100/512 | 96000/64 | 96000/512 | Largest span | Largest adjacent jump');
for(const [i,sets] of all.entries()) {
  const id=plugins[i]?.id;
  const quiet=new Set(), clip=new Set();
  let span=-1,jump=-1,wide='',step='';
  for(const rows of sets) for(const r of rows||[]) if(r.peak>=1) clip.add(r.name);
  const audition=sets[1];
  if(audition) {
    const rows=audition.filter(r=>r.lu>-100);
    for(const r of audition) if(r.db < -48 || r.lu<=-100) quiet.add(r.name);
    const sorted=rows.slice().sort((a,b)=>a.lu-b.lu);
    const low=sorted[0],high=sorted.at(-1);
    assert(low && high);
    if(high.lu-low.lu>span) {
      span=high.lu-low.lu;
      wide=span.toFixed(1)+' '+low.name+' → '+high.name;
    }
    for(const [k,r] of audition.entries()) {
      const prev=audition[k-1];
      if(!prev || prev.lu<=-100 || r.lu<=-100) continue;
      if(Math.abs(prev.lu-r.lu)>jump) {
        jump=Math.abs(prev.lu-r.lu);
        step=jump.toFixed(1)+' '+prev.name+' → '+r.name;
      }
    }
  }
  console.log([id,...formats.map((_,f)=>sets[f]?.length??'FAIL'),wide,step].join(' | '));
  console.log('  Quiet (< -48 dBFS RMS or below gate)',[...quiet].join(', ')||'none');
  console.log('  Clip (peak ≥ 1)',[...clip].join(', ')||'none');
}
