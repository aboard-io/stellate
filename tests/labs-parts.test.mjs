import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Full-severity Machado matrices, applied to linear sRGB before measuring in OKLab.
const simulations=[
  [1,0,0,0,1,0,0,0,1],
  [.152286,1.052583,-.204868,.114503,.786281,.099216,-.003882,-.048116,1.051998],
  [.367322,.860646,-.227968,.280085,.672501,.047413,-.011820,.042940,.968881],
  [1.255528,-.076749,-.178779,-.078411,.930809,.147602,.004733,.691367,.303900]
];
/** @param {string} hex */
const rgb=hex=>[1,3,5].map(i=>{
  const v=parseInt(hex.slice(i,i+2),16)/255;
  return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
});
/** @param {number[]} c */
const lum=([r=0,g=0,b=0])=>.2126*r+.7152*g+.0722*b+.05;
/** @param {number[]} c @param {number[]} m */
function lab(c,m) {
  const [r=0,g=0,b=0]=[0,3,6].map(i=>Math.min(1,Math.max(0,c.reduce((v,x,j)=>v+x*(m[i+j]??0),0))));
  const l=Math.cbrt(.412222*r+.536333*g+.051446*b);
  const a=Math.cbrt(.211903*r+.680700*g+.107397*b);
  const s=Math.cbrt(.088302*r+.281719*g+.629979*b);
  return [.210454*l+.793618*a-.004072*s,1.977998*l-2.428592*a+.450594*s,.025904*l+.782772*a-.808676*s];
}
const css=readFileSync('ui/kit/plain.css','utf8');
const faceCss=readFileSync('ui/kit/fx-face.css','utf8');
assert.ok(faceCss.includes('.fs .lab-result { --f:var(--fx-sum) }'));
assert.match(faceCss,/\.part-mark path\.lab-grip \{ fill:var\(--f\)/);
assert.match(faceCss,/\.lab-piece,\.lab-segment\) path[^}]*stroke:var\(--f\); stroke-dasharray:var\(--dash\)/);
assert.match(faceCss,/\.lab-btn\[data-part\][^{]*\{[^}]*color:var\(--ink\)/);
assert.match(css,/\.rg\[data-part\] \{[^}]*--rg-fill:var\(--c\)/);
for(const dark of [false,true]) {
  const colors=Array.from(css.matchAll(/--fx-part-(\d+): (#[\da-f]{6})/g),m=>m[2]||'').slice(dark?8:0,dark?16:8);
  assert.equal(new Set(colors).size,8);
  const ground=rgb(dark?'#282c33':'#dcdfdf');
  const paper=dark?'#1e2126':'#ffffff';
  for(const c of colors) {
    const ratio=lum(rgb(c))/lum(ground);
    assert.ok(Math.max(ratio,1/ratio)>=4.5,c);
    const line='#'+[1,3,5].map(i=>Math.round(.8*parseInt(c.slice(i,i+2),16)+
      .2*parseInt(paper.slice(i,i+2),16)).toString(16).padStart(2,'0')).join('');
    const graph=lum(rgb(line))/lum(rgb(paper));
    assert.ok(Math.max(graph,1/graph)>=3,c+' line');
  }
  for(const [i,m] of simulations.entries()) {
    const points=colors.slice(0,i?4:8).map(c=>lab(rgb(c),m));
    const distances=points.flatMap((p,j)=>points.slice(j+1).map(q=>Math.hypot(...p.map((v,k)=>v-(q[k]??0)))));
    assert.ok(Math.min(...distances)>.06,'OKLab separation '+dark+' '+i);
  }
}

import {createRequire} from 'node:module';
import {Node} from './lab-dom.mjs';
import {song} from '../tools/turns.mjs';
const require=createRequire(import.meta.url);
const headless=require('./headless.js');
assert.ok(headless && typeof headless==='object' && 'boot' in headless && typeof headless.boot==='function');
const H=headless.boot();
await H.ready;
const W=Reflect.get(H,'W');
class Element extends Node {
  matches(/** @type {string} */ s){return this.classList.contains(s.slice(1));}
}
const observed=new Set();
Object.assign(W,{
  Node,removeEventListener(){},document:{addEventListener(){},removeEventListener(){},createElement:(/** @type {string} */ t)=>new Element(t),
    createElementNS:(/** @type {string} */ _ns,/** @type {string} */ t)=>new Element(t)},
  innerWidth:1000,ResizeObserver:class {observe(){} disconnect(){}},
  S88Frames:{stir(){},on(){},alone:(/** @type {unknown} */ e)=>e,pen:()=>()=>{}},
  S88Hold:{rests(){},over(){}},S88ModLive:{each(/** @type {Node} */ e,/** @type {unknown} */ go){if(go) observed.add(e); else observed.delete(e);}},
  S88Surface:{page:{g:{movers:{drag:{grab(){}}},color:()=>''}}}
});
for(const id of ['music-labels','kit/plain','kit/widgets','kit/controls','kit/lfo-shape','mod-bar','mod-table',
  'kit/fx-shapes','kit/fx-labs','kit/fx-face','kit/fx-measure','kit/fx-pictures','daw-effects']) require('../ui/'+id+'.js');
const {S88:M,S88Doc:D,S88FxFace:F,S88Labs:B,S88Plain:X,S88FxPictures:P}=W;
const positions=new Set();
for(let i=0;i<32;i++) {
  const {color,dash,form}=X.part(i);
  assert.equal(color,'var(--fx-part-'+(1+i%8)+')');
  positions.add(color+form);
  if(i<8) for(let j=0;j<i;j++) assert.notEqual(X.part(j).dash,dash);
}
assert.equal(positions.size,32);
assert.ok(D.load(song()));
const at={t:0,slot:0}, id='tracks.0.inserts.0';
/** @param {Node} el @param {number} i */
function matches(el,i) {
  assert.equal(Reflect.get(el.style,'--c'),X.part(i).color);
  assert.equal(el.dataset.part,String(i+1));
}
for(const type of [...Object.keys(M.LABS),'LOOPLAB']) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song), {count,stride,kind}=sheet.lab;
  const loop=kind==='loop', first=loop?0:9;
  const host={id,at,rack:true,get:()=>x,song:()=>M.song,paint(){},nice:String};
  for(let i=1;i<count;i++) if(!loop)
    x.p.splice(first+i*stride,stride,...x.p.slice(first,first+stride));
  const face=F.face(host,{inline:true});
  let selected=0;
  const shape=B.shape({sheet,p:()=>x.p,selected:()=>selected,rows:()=>M.rowsOf(x)});

  const mini=P.image(host,150,90,()=>assert.fail('static preview'));
  for(let i=0;i<count;i++) {
    const k=first+stride*i, key=id+'.part.'+i;
    const chip=face.querySelectorAll('button').find((/** @type {Node} */ b)=>b.dataset.k===key);
    matches(chip,i);
    if(loop) {
      const pair=face.querySelectorAll('.loop-pair')[i];
      matches(pair,i);
      const bars=pair.querySelectorAll('.rg');
      assert.deepEqual(bars.map((/** @type {Node} */ e)=>Number(e.dataset.labSetting)),[k+5,48+i]);
      bars.forEach((/** @type {Node} */ e)=>matches(e,i));
    }
    if(i) chip.onclick();
    if(kind==='delay') {
      assert.equal(B.partAt(sheet.lab,213+i),i);
      matches(face.querySelector('.lab-tap-colour'),i);
    }
    selected=i;
    const large=shape.look(590,300).html;
    const controls=face.querySelectorAll('.rg').filter((/** @type {Node} */ e)=>{
      const n=Number(e.dataset.labSetting);
      return n>=k && n<k+stride;
    });
    assert.ok(controls.length,type+' slider '+i);
    controls.forEach((/** @type {Node} */ e)=>matches(e,i));
    const {color,style}=X.part(i);
    for(const html of [large,mini]) {
      const group=String(html).split('data-piece="'+i+'"')[1]?.split('</g>')[0];
      assert.ok(group?.includes('style="'+style+'"') && group.includes('<path'),type+' curve '+i);
    }
    if(['filter','eq','modulation','delay','loop'].includes(kind)) {
      const field=k+(loop?5:2);
      assert.ok(large.includes('class="part-mark" style="--f:'+color+'"><path data-fields="'+field),type+' handle '+i);
      const live=B.shape({sheet,p:()=>x.p,selected:()=>i,destinations:()=>[field],
        motion:()=>({far:()=>[5,95],now:()=>65})}).look(590,300);
      assert.ok(live.base.includes('<path stroke="'+color+'"') &&
        live.ink.includes('<circle stroke="'+color+'"'),type+' reach and ring '+i);
      matches(face.querySelectorAll('.fs-grip').find((/** @type {Node} */ e)=>e.dataset.song===id+'.p.'+field),i);
    }
  }
  if(['filter','eq','drive','dynamics'].includes(kind)) {
    x.p[4]=100;
    const result=shape.look(590,300).html;
    const bands=kind==='filter'?2:kind==='drive'?4:3;
    for(let i=0;i<bands;i++) {
      assert.ok(result.includes('class="lab-segment" style="'+X.part(i).style+'"'),type+' band '+i);
    }
    assert.ok(result.lastIndexOf('class="fs-out"')>result.lastIndexOf('data-piece='),type+' sum drawn last');
    if(kind==='filter'||kind==='eq') {
      for(let i=0;i<count;i++) {
        const piece=result.split('data-piece="'+i+'"')[1]?.split('</g>')[0];
        assert.ok(piece?.includes('style="fill:var(--f)"'),type+' fill '+i);
      }
    }
  }
  if(kind==='beat') {
    x.p[5]=100;
    for(let i=0;i<32;i++) {
      const beat=B.shape({sheet,p:()=>x.p,cut:()=>i,rows:()=>M.rowsOf(x)}).look(590,300);
      assert.ok(beat.ink.includes('class="part-mark" style="--f:'+X.part(i).color+'"><path data-fields="'+(185+i)+'"'));
    }
  }
  assert.equal(observed.size,loop?0:7);
  face.end();
  assert.equal(observed.size,0);
  if(kind==='filter') {
    x.p[sheet.lab.matrix-1]=100;
    const again=F.face(host,{inline:true}),reordered=again.querySelector('.lab-tabs');
    again.end();
    matches(reordered.children[0],count-1);
    matches(reordered.children[count-1],0);
    x.p[first+stride]=0;
    const last=F.face(host,{inline:true}),off=last.querySelector('.lab-tabs').querySelector('.part-off');
    last.end();
    matches(off,1);
    assert.ok(!shape.look(590,300).html.includes('data-piece="1"'));
  }
  console.log(type,count,'parts');
}

// The strip is also used outside a Lab, where each range has its own
// address and the EQ has two extra cuts with no dot.
const {S88Plain:plain,S88Controls:C}=W;
plain.equalizer=M;
W.S88LfoShape.use({model:M,points:W.S88D.lfoPoints});
plain.filterPlot={types:M.FILTERS,curve:W.S88D.filterCurve,uses:M.filterUses};
/** @param {string} k */
function slider(k) {
  const el=C.control({k,id:'channel.'+k,label:k,min:0,max:127,value:72,def:64,set(){}});
  el.dataset.k='channel.'+k;
  return el;
}
const fields=['low','mid','mid2','high','cut','top'];
const eq=fields.flatMap((name,i)=>[name,...(i<4?[name+'F']:[]),...(i===1||i===2?[name+'Q']:[])].map(k=>{
  const control=slider('eq'+k);
  matches(control,i);
  return control;
}));
const strip=C.gather(eq,'channel',new Set(),()=>{})[0];
assert.equal(Reflect.get(strip.style,'--c'),'var(--fx-sum)');
const small=C.eqPicture({on:1,low:88,mid:20,high:90},150,48);
for(const [i,name] of fields.entries()) {
  const {color,dash}=X.part(i);
  assert.ok(small.includes('stroke="'+color+'"') && small.includes('stroke-dasharray="'+dash+'"'));
  for(const cls of ['.rg-band','.rg-shade',...(i<4?['i','.rg-ring','.rg-reach']:[])]) {
    const child=strip.querySelectorAll(cls)[i];
    assert.equal(Reflect.get(child.style,'--c'),color,name+' '+cls);
  }
}
for(const [i,cut] of ['cut','cut2'].entries()) {
  const keys=[cut,i?'res2':'res'];
  const parts=Object.fromEntries(keys.map(k=>[k,slider(k)]));
  const box=C.response(parts,{keys},()=>[1,64]);
  matches(parts[cut],i);
  assert.equal(Reflect.get(box.style,'--c'),X.part(i).color);
  matches(box.querySelector('i'),i);
}
// Mount the paired filter window with the same range factory on either page.
const panel=new Element('div');
W.S88ShapeBox={
  window:(/** @type {{draw:(body:Node,box:object)=>void}} */ opts)=>opts.draw(panel,{}),
  tiles:()=>new Element('div')
};
W.S88EnvelopeBox={strip:()=>new Element('div')};
plain.filterEditor={
  song:()=>({tracks:[{patch:{filter:1,filter2:1}}]}),model:M,definitions:W.S88D,
  labels:W.S88Settings
};
require('../ui/kit/filter-box.js');
W.S88FilterBox.lend({nice:String,K:(/** @type {string} */ _title,/** @type {string[]} */ path)=>slider(path.at(-1)||'')});
for(const [i,key] of ['filter','filter2'].entries()) {
  W.S88FilterBox.open(['tracks',0,'patch'],key);
  const button=panel.querySelector('.sb-chain')?.querySelectorAll('button')[i];
  assert.ok(button);
  assert.equal(Reflect.get(button.style,'--ink'),X.part(i).color);
  assert.equal(String(button.dataset.part),String(i+1));
  assert.equal(button.getAttribute('aria-pressed'),'true');
  const plot=panel.querySelector('.rg-strip');
  assert.ok(plot);
  assert.equal(Reflect.get(plot.style,'--c'),X.part(i).color);
  const mark=plot.querySelector('i');
  assert.ok(mark);
  matches(mark,i);
  matches(panel.querySelector('.sb-pile')?.querySelector('.rg')||assert.fail(key),i);
}
console.log('EQ, bus and both synth filters');

W.addEventListener=()=>{};
W.S88Icons={svg:()=>'',effect:()=>({icon:''})};
const g={color:()=>'',fxName:()=>'',fxHost:(/** @type {{slot:number}} */ place)=>({
  at:place,id:id+place.slot,song:()=>M.song,get:()=>M.song.tracks[0].inserts[place.slot]
})};
for(const cell of [0,1]) assert.notEqual(W.S88C.exec('grid.put',{t:0,cell,type:'FILTERLAB'}),false);
for(const [i,kind] of ['lows','highs','loud','quiet'].entries()) {
  assert.notEqual(W.S88C.exec('grid.join',{t:0,from:0,to:1,kind,splits:Array(16).fill(50)}),false);
  const grid=W.S88DawEffects.card(g,{t:0}).el;
  grid.querySelectorAll('.lg-cell').slice(0,2).forEach(matches);
  const route=grid.querySelector('.lg-lines').querySelectorAll('svg').find((/** @type {Node} */ s)=>!s.dataset.input);
  matches(route,i%2);
  const chip=grid.querySelector('.lg-seam');
  matches(chip,i%2);
  const menu=new Element('div');
  plain.menu=(/** @type {Node} */ _a,/** @type {Node[]} */ items)=>menu.append(...items);
  chip.onclick({currentTarget:chip});
  menu.querySelectorAll('.rg').forEach((/** @type {Node} */ el)=>matches(el,i%2));
  matches(menu.querySelectorAll('button').find(b=>b.dataset.kind===kind)||assert.fail(kind),i%2);
  const motion=menu.querySelectorAll('button').find(b=>b.dataset.motion==='split');
  assert.ok(motion);
  Reflect.get(motion,'onclick')();
  const steps=menu.querySelectorAll('.lg-bars')[0]?.querySelectorAll('.rg')||[];
  assert.equal(steps.length,16);
  steps.forEach(matches);
}
console.log('Grid cells and both kinds of split');
