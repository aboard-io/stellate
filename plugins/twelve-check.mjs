import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {INSTRUMENT_FAMILIES, MAIN_CONTROL_SLOTS} from '../kits/instrument-kit/spec.mjs';
const [root,probe,binary]=process.argv.slice(2);
if(!root||!probe||!binary) throw Error('Expected bank, probe and CLAP binary');
/** @type {{plugins:PluginEntry[],retiredCodes:string[]}} */
const catalog=JSON.parse(fs.readFileSync(new URL('catalog.json',import.meta.url),'utf8'));
assert.deepEqual(catalog.plugins.map(p=>p.id),[...INSTRUMENT_FAMILIES,'clockwork','drone-lab','effects-grid','loop-lab']);
const codes=[...catalog.retiredCodes,...catalog.plugins.map(p=>p.code)];
assert.equal(new Set(codes).size,codes.length);
for(const [i,{id}] of catalog.plugins.entries()) {
  const dir=path.join(root,id);
  const meta=JSON.parse(fs.readFileSync(path.join(dir,'plugin.json'),'utf8'));
  const rows=fs.readFileSync(path.join(dir,'bank.txt'),'utf8').trim().split('\n');
  assert.equal(rows.length,meta.presets.length);
  // The endpoint tests exercise the first eight parameters of each
  // instrument. Catch an added or misplaced strip anywhere in the catalog.
  const keys=meta.params.map((/** @type {PlugParam} */ p)=>p.key);
  const strip=i<8?MAIN_CONTROL_SLOTS.map(s=>'main.'+s.role):[];
  assert.deepEqual(keys.filter((/** @type {string | undefined} */ key)=>key?.startsWith('main.')),strip,id);
  if(i<8) assert.deepEqual(keys.slice(0,8),strip,id);
  for(const [index,row] of rows.entries()) {
    const {p,song,doc,map}=JSON.parse(row);
    if(i<8) {
      const names=meta.labels[index].slice(0,8);
      assert.equal(new Set(names).size,8,meta.presets[index]);
      for(const name of names) assert(name.trim(),meta.presets[index]);
    }
    if(i<8) for(const {role} of MAIN_CONTROL_SLOTS)
      assert(map['main.'+role]?.length,meta.presets[index]+' '+role);
    assert.equal(p.length,meta.params.length);
    assert(p.every(Number.isFinite));
    // The single 85 rack expands to four dependent parts in the engine.
    if(id==='rack') assert.equal(doc.tracks.length,1);
    if(id==='rack' && doc.tracks[0].name==='STELLATE 85')
      assert.deepEqual(song.tracks.map((/** @type {{name:string}} */ t)=>t.name),
        ['STELLATE 85','CHIP 85','FM 85','SPEECH 85','DRUMS 85']);
    else if(id==='clockwork' && meta.presets[index]==='Last revolution') {
      assert.deepEqual(song.tracks.map((/** @type {{name:string}} */ t)=>t.name),['Room','Vibraphone']);
      assert.equal(song.tracks[1].patterns[0].notes.length,12);
    } else assert.equal(song.tracks.length,1);
  }
  execFileSync(probe,[binary,String(i),id],{stdio:'inherit'});
}
