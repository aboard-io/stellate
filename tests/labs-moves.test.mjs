// Every proposed move in the effect census has measurements and a loadable start.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preset} from '../tools/labs-audio.mjs';
const lines=file=>readFileSync('docs/EFFECT-LABS-'+file+'.md','utf8').split('\n');
const rows=new Map();
for (const line of lines('MOVES').filter(s=>s.startsWith('| ')).slice(1)) {
  const [label,start,...numbers]=line.slice(2,-2).split(' | ');
  assert.ok(!rows.has(label),label);
  rows.set(label,start);
  assert.equal(numbers.length,4);
  assert.ok(numbers.every((n,i)=>i===3&&n==='null'||/^-?\d+\.\d+$/.test(n)),label);
  const [lab,title]=start.split(' / ');
  assert.ok(preset(lab.toUpperCase(),title));
}
for (const row of lines('CENSUS').filter(s=>/\| (Fuzz|Filterlab|Freqlab|Delay|Verb|Mod) ·/.test(s))) {
  const [name,file]=row.split('|')[1].trim().split(' · ');
  if (name==='MULTIMODE') {
    for (const [mode] of window.S88.FILTER_LIB.slice(1)) assert.ok(rows.has('MULTIMODE / '+mode),mode);
  } else {
    const entry=file?.replaceAll('`','').split('/').at(-1);
    assert.ok(rows.has(entry && !['furnace.spl','mortar.spl','surgical-eq.spl'].includes(entry)?'SPL / '+entry:name),row);
  }
}
console.log('ok  ',rows.size,'measured moves, census coverage, factory presets');
