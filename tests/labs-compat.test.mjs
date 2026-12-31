// Compare with the shipped files, independently of the current bank generator.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {layout} from '../tools/spl_labs.mjs';
import M from '../ui/model.js';
await import('../ui/os/app/lab-bank.js');

/** @param {string} path */
const before=path=>execFileSync('git',['show','7398e4cc2:'+path],{encoding:'utf8',maxBuffer:8*1024*1024});
const line=before('ui/model.js').match(/^M.LABS = (.*);$/m)?.[1];
assert(line);
const old=JSON.parse(line);
let total=0;
for(const [type,model] of Object.entries(M.LABS)) {
  const slug=type.toLowerCase(), dir=model.kind==='eq'?'filter':model.kind;
  const path='ui/spl/effects/'+dir+'/'+slug+'.spl';
  const face=before(path);
  assert.equal(readFileSync(path,'utf8'),face,type+' native face');
  const {bank,nativeBank,fields}=await layout('use "'+slug+'"');
  const rows=[...face.matchAll(/^  preset "([^"]+)" \{(.*)\}$/gm)];
  assert.equal(rows.length,old[type].mixes.length);
  assert.equal(nativeBank.length,rows.length);
  assert.deepEqual(model.fields,old[type].fields);
  for(const [i,[,name,body]] of rows.entries()) {
    const where=type+' '+i+' '+name;
    const settings=Object.fromEntries(body?body.split(', ').map(pair=>{
      const [id,value]=pair.split(': ');
      return [id,Number(value)];
    }):[]);
    const values=Object.fromEntries(fields.flatMap((/** @type {string[]} */ [id],/** @type {number} */ k)=>id && Object.hasOwn(settings,id)?[[k,settings[id]]]:[]));
    const mix=old[type].mixes[i];
    for(const row of [nativeBank[i],bank[i]]) {
      assert.deepEqual(row.slice(0,2),[name,settings],where);
      assert.equal(row[2]<0?model.mix:row[2],mix,where);
      assert.equal(row[6],undefined,where);
    }
    const pick=model.presets[i];
    assert.deepEqual([pick.name,pick.values,model.mixes[i],pick.labClock],[name,values,mix,undefined],where);
    total++;
  }
}
assert.equal(total,254);
console.log(total,'originals match 7398e4cc2');
