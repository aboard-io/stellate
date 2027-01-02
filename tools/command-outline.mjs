// Run after npm run -s spl:index. The menu paths are the outline, with
// stable command ids as anchors. Expand indexed lab controls from the model.
import headless from '../tests/headless.js';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
const here=new URL('../build/',import.meta.url);
mkdirSync(here,{recursive:true});
/** @typedef {{min?:number,max?:number,step?:number,def?:unknown}} RangeSpec */
/** @typedef {RangeSpec & {label:string,id:string,list?:string[]}} Parameter */
/** @typedef {{S88:{INSERT_TYPES:{name:string,params:Parameter[]}[],LABS:Record<string,{fields:string[][]}>,TRANSITIONS:{name:string,tip:string}[]},S88TransformTiles:{LIST:{family:string,id:string,in:string,out:string,params:(RangeSpec & {key:string,type:string,choices?:string[]})[]}[]}}} Catalog */
/** @typedef {{children:Map<string,Branch>, items:{id:string,title:string,tip:string,lines:string[]}[]}} Branch */
/** @type {Record<string,{menu:string,args:(RangeSpec & {name:string,type:string,optional?:boolean,choices?:(string|number|{value:string|number,label:string})[],tip?:string})[],writes?:string[],needs?:string[],script:boolean,tip?:string}>} */
const graph=JSON.parse(readFileSync(new URL('../ui/spl/commands.json',import.meta.url),'utf8'));
const env=headless.boot();
await env.ready;
/** @param {unknown} w @returns {w is Catalog} */
function isCatalog(w){
  return !!w && typeof w==='object' && 'S88' in w && !!w.S88 && 'S88TransformTiles' in w && !!w.S88TransformTiles;
}
const catalog=globalThis.window;
if(!isCatalog(catalog))throw Error('The instrument and transformation catalogs did not load');
const {S88:M,S88TransformTiles:tiles}=catalog;
/** @param {string} s */
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
/** @returns {Branch} */
const group=()=>({children:new Map(),items:[]});
const root=group();
/** @param {string[]} path @param {string} id @param {string} title @param {string} [tip] @param {string[]} [lines] */
function add(path,id,title,tip,lines=[]){
  let at=root;
  for(const part of path){
    let next=at.children.get(part);
    if(!next)at.children.set(part,next=group());
    at=next;
  }
  at.items.push({id,title,tip:tip||'',lines});
}
/** @param {RangeSpec} q */
const range=q=>[q.min!=null||q.max!=null?(q.min??'…')+' to '+(q.max??'…'):'',q.def!=null?'default '+q.def:'',q.step?'step '+q.step:''].filter(Boolean).join(', ');
for(const [id,c] of Object.entries(graph)){
  const path=c.menu.split(' > '),label=path.pop()||id;
  const lines=c.args.map(q=>[q.name,q.type,q.optional?'optional':'',range(q),q.tip,
    q.choices?.length?q.choices.map(v=>typeof v==='object'?v.value+' '+v.label:v===''?'(empty)':v).join(' / '):''].filter(Boolean).join(' · '));
  if(c.writes?.length)lines.push('Writes '+c.writes.join(', '));
  if(c.needs?.length)lines.push('Requires '+c.needs.join(', '));
  if(!c.script)lines.push('Interactive only');
  // Dynamic tips can depend on a selection that the catalog lacks.
  const tip=c.tip?.replace(/[: ]*\bundefined\b%?/g,'').trim();
  add(path,id,label,tip,lines);
}
let controls=0;
for(const lab of M.INSERT_TYPES.filter(t=>t.name.endsWith('LAB'))){
  lab.params.forEach((q,k)=>{
    const field=M.LABS[lab.name]?.fields[k];
    add(['Labs','Insert parameters',lab.name],lab.name+'-'+k,q.label+' · '+(field?.[0]||q.id),'insert.param · k = '+k,
      [range(q),...(q.list||[]).map((v,i)=>i+' · '+v)]);
    controls++;
  });
}
for(const t of tiles.LIST)add(['Design','Transform tiles',t.family],'tile-'+t.id,t.id,t.in+' → '+t.out,
  t.params.map(q=>[q.key,q.type,range(q),q.choices?.join(' / ')].filter(Boolean).join(' · ')));
for(const t of M.TRANSITIONS)add(['Arrange','Transition modes'],'mode-'+t.name.replaceAll(' ','-'),t.name,t.tip,['section.transition · mode = '+t.name]);
const description=Object.keys(graph).length.toLocaleString('en-US')+' commands · '+controls.toLocaleString('en-US')+' insert parameters · '+tiles.LIST.length+' transform tiles · '+M.TRANSITIONS.length+' transition modes';
const text=['# Stellate command map','',description,'','Menu paths group the commands. Parameter ranges and example defaults come from the registry. Availability depends on the open song.',''];
/** @param {Branch} at @param {number} depth @returns {{count:number,body:string}} */
function outline(at,depth){
  let count=at.items.length;
  const indent='  '.repeat(depth),blocks=[];
  for(const [name,node] of [...at.children].sort(([a],[b])=>a.localeCompare(b,'en'))){
    text.push(indent+'- **'+name+'**');
    const child=outline(node,depth+1);
    count+=child.count;
    blocks.push('<details><summary>'+esc(name)+'<small>'+child.count+'</small></summary>'+child.body+'</details>');
  }
  for(const {id,title,tip,lines} of at.items){
    text.push(indent+'- '+title+' — `'+id+'`',...[tip,...lines].filter(Boolean).map(x=>indent+'  - '+x));
    blocks.push('<details id="'+esc(id)+'"><summary>'+esc(title)+' <code>'+esc(id)+'</code></summary><p>'+esc(tip||'')+'</p>'+
      (lines.length?'<ul>'+lines.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+'</details>');
  }
  return {count,body:blocks.join('')};
}
const tree=outline(root,0);
writeFileSync(new URL('Stellate-map.md',here),text.join('\n')+'\n');
writeFileSync(new URL('Stellate-map.html',here),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Stellate · Command map</title><style>
*{box-sizing:border-box}body{background:#f6f4ed;color:#202627;margin:auto;max-width:960px;font:16px/1.5 system-ui;padding:0 16px 32px}header{position:sticky;top:0;background:#f6f4ed;padding:16px 0;z-index:1}h1,p{margin:0 0 6px}header p,small{color:#566563;font-size:14px}nav{display:flex;gap:8px}input,button{min-width:0;font:inherit;border:1px solid #abbbbc;border-radius:6px;padding:8px 12px}input{flex:1}button{background:#145f68;color:white}summary,button{cursor:pointer}summary{padding:8px 12px;font-weight:600}summary:hover{background:#e1eeeb}main>details{border:1px solid #d6dcd8;background:white;border-radius:8px;margin:4px 0}details details{margin-left:clamp(8px,2vw,22px);border-left:2px solid #dde5e1}small{float:right;font-variant-numeric:tabular-nums}code{color:#14606a;font-weight:400;overflow-wrap:anywhere}details p,ul{margin:4px 18px 8px;overflow-wrap:anywhere}li{font-size:14px}output{font-size:14px}
</style><header><h1>Stellate · Command map</h1><p>${description}</p><nav><input type="search" aria-label="Filter commands" placeholder="Try Voice, DelayLab, or section.transition"><button id="reset">Collapse</button></nav><output aria-live="polite"></output></header>
<p>Open a menu to see its commands. Search by name, argument or effect. Available controls depend on the song.</p>
<main>${tree.body}</main>
<script>
const input=document.querySelector('input'),all=[...document.querySelectorAll('details')],items=all.filter(d=>d.id);
const rows=items.map(d=>{const parents=[];for(let p=d.parentElement;p.tagName==='DETAILS';p=p.parentElement)parents.push(p);return {d,parents,words:[...Array.from(d.children,el=>el.textContent),...parents.map(p=>p.firstChild.firstChild.textContent)].join(' ').toLowerCase()}});
function show(){
 const tokens=input.value.toLowerCase().trim().split(/\\s+/).filter(Boolean);
 let n=0;
 for(const d of all){d.hidden=!!tokens.length;d.open=false}
 if(tokens.length)for(const {d,parents,words} of rows)if(tokens.every(t=>words.includes(t))){
   n++;d.hidden=false;for(const p of parents){p.hidden=false;p.open=true}
 }
 document.querySelector('output').textContent=tokens.length?n+' matching entries':'';
}
input.oninput=show;document.getElementById('reset').onclick=()=>{input.value='';show();input.focus()};
if(location.hash){const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(el){for(let p=el;p.tagName==='DETAILS';p=p.parentElement)p.open=true;el.scrollIntoView({block:'center'})}}
</script></html>`);
console.log(description);
