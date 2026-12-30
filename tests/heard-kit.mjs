// The keys sent by the shipping engine, compared with both readings of the page.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { M, clone } from './hosts-kit.mjs';
const require = createRequire(import.meta.url);
require('../ui/export-core.js');
const { S88Export: X } = window;
const base = resolve(process.env.S88_ENGINE_DIR || fileURLToPath(new URL('../ui/', import.meta.url)), 's88engine');
const e = await X.openEngine(require(base + '.js'), {
  program: readFileSync(base + '.wasm')
}, 48000);
const I = { deg:'I', q:'MAJ', beats:4 }, V = {...I,deg:'V'}, IV = {...I,deg:'IV'};
const equal = n => ({name:n+' EQUAL',scale:Array.from({length:n},(_,i)=>1200*(i+1)/n),root:60});
const note = (n,s=0,extra={}) => ({s,n,v:90,l:2,...extra});
function song({chords=[I,V],home=I,notes=[note(60)],bars=2,repeat=1,len=16,track={},...rest}={}) {
  return {...clone(M.initSong(1)),bpm:300,key:0,scale:'MAJOR',swing:50,
    progs:[{id:'p',name:'P',chords,home}],scenes:[{id:'a',name:'A',pats:[0],prog:'p'}],
    sections:[{scene:'a',bars,repeat}],
    tracks:[{...M.newTrack(0),name:'KEYS',follow:'DEGREE',div:1,patterns:[{name:'A',len,notes}],...track}],...rest};
}
function played(s) {
  e.call('stop');
  X.load(e,{song:s,midi:'played',pdc:false});
  e.call('transport',{mode:'SONG',rec:false,metro:false});
  e.call('locate',{bar:0});
  e.call('play');
  const hits=[], frames=s.sections.reduce((n,r)=>n+r.bars*(r.repeat||1)*38400,0);
  for(let i=0;i<frames;i+=128) {
    e.process(128);
    for(const {b,frame} of e.midi()) if((b[0]&240)===144 && b[2])
      hits.push([Math.round((i+frame)/24),b[0]&15,b[1]]);
  }
  assert.ok(hits.length);
  return hits.sort(order);
}
const order = (a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
function unfolded(page) {
  let at=0;
  return page.playOrder.flatMap(i=>{
    const bar=page.bars[i], start=at;
    at+=bar.lenBeats;
    return page.parts.flatMap(p=>p.notes.filter(n=>n.barIndex===i)
      .map(n=>[Math.round((start+n.t-bar.beatOffset)*400),p.trackIdx,n.n]));
  }).sort(order);
}
export { e, X, song, note, I, IV, V, equal, played, unfolded };
