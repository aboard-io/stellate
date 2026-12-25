#!/usr/bin/env node
// Changes to many genres at once, from a file, each script then saying only what still differs from its parent.
//   node tools/genre_edit.mjs EDITS.mjs    EDITS: export default { HOUSE: { tempo: [118, 126], 'bass.level': 3, from: 'DISCO' } }
// A change to a genre stays its own: those made from it are written out so that they play as they did.
// null takes a field away, '#' writes the comment at the top. With no file, every script is tidied.
import { readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const R = createRequire(import.meta.url), G = R('../ui/genre-spl.js'), { run, fileOf, DIR } = R('./genres.js');
const ed=process.argv[2]?(await import(resolve(process.argv[2]))).default:{}, ids=JSON.parse(readFileSync(DIR+'/index.json','utf8')).genres;
const {wholes,maps}=await run(ids), W=new Map([...wholes].map(([k,v])=>[k,JSON.parse(JSON.stringify(v))])), OWN=G.OWN, heads={};
for(const [name,o] of Object.entries(ed)){const w=W.get(name);if(!w)throw Error('no '+name);for(const [p,v] of Object.entries(o)){if(p==='#'){heads[name]=v;continue}if(!G.FIELD(p))throw Error(name+' '+p);const one=Array.isArray(v)&&v.length===1&&Array.isArray(v[0])&&(p.startsWith('harmony.')||Array.isArray(v[0][0]))?v[0]:v;const hits=/^drums\.(kick|snare|clap|hat|open_hat|tom|rim|bell)$/.test(p)&&one?[...one].sort((a,b)=>(a.at??a)-(b.at??b)):one;G.set(w,p,hits===null?undefined:hits)}}
// (with a file, only what it changes and what is made from that: the rest are other people's)
const touched=n=>n in ed||!!W.get(n)?.from&&touched(W.get(n).from.toUpperCase());
let n=0;for(const [name,w] of W){if(process.argv[2]&&!touched(name))continue;const f=fileOf(name),s=readFileSync(f,'utf8');const wrap=t=>t.split(' ').reduce((a,x)=>{if((a[a.length-1]+' '+x).length>112)a.push('# '+x);else a[a.length-1]+=' '+x;return a},['#']).join('\n');
 const head=heads[name]?wrap(heads[name]):/^(#[^\n]*\n)*/.exec(s)[0]; let base=G.PLAIN;if(w.from){base=JSON.parse(JSON.stringify(W.get(w.from.toUpperCase())));for(const k of OWN)delete base[k]}
 if(w.blend)continue;const d=G.differ(base,w);for(const k of ['name','from'])if(w[k])d[k]=w[k];
 // (a part left with nothing in it would take away what the genre writes there by itself)
 for(const [k,v] of Object.entries(d))if(v&&typeof v==='object'&&!Array.isArray(v)&&!Object.keys(v).length)delete d[k];
 const tail=/^let reading\b[\s\S]*/m.exec(s)?.[0]; const t=G.write(d,head)+(tail?'\n'+tail:'');if(t!==s){writeFileSync(f,t);++n}}
console.log(n+' files written');
