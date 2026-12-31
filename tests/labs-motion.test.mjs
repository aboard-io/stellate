import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Node} from './lab-dom.mjs';
import {loaded} from './browser/fixtures/lab-patches.mjs';
import {held,song} from '../tools/turns.mjs';

const require=createRequire(import.meta.url);
const headless=require('./headless.js');
assert.ok(headless && typeof headless==='object' && 'boot' in headless && typeof headless.boot==='function');
const H=headless.boot();
await H.ready;
const W=Reflect.get(H,'W');
class Box extends Node {
  isConnected=true;
  clientWidth=600;
  clientHeight=200;
  offsetWidth=600;
  getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight};}
  matches(/** @type {string} */ s){return this.classList.contains(s.slice(1));}
  closest(){return null;}
  // Dispatch directly to each target. The browser arbitrates overlaps.
  addEventListener(/** @type {string} */ k,/** @type {(e:object)=>void} */ fn,capture=false) {
    if(!capture) super.addEventListener(k,fn);
  }
}
let changeMotion=()=>{};
const media={matches:false,addEventListener(/** @type {string} */ _k,/** @type {()=>void} */ cb){changeMotion=cb;}};
let visible=true;
const screen=new Box('main');
/** @type {{move:(ev:object)=>void,end:()=>void}|undefined} */ let gesture;
Object.assign(W,{
  matchMedia:()=>media,cancelAnimationFrame(){},
  document:Object.assign(screen,{
    createElement:(/** @type {string} */ tag)=>new Box(tag),
    createElementNS:(/** @type {string} */ _ns,/** @type {string} */ tag)=>new Box(tag),
    getElementsByClassName:()=>[]
  }),
  IntersectionObserver:class {
    constructor(/** @type {(entries:{target:Box,isIntersecting:boolean}[])=>void} */ send){this.send=send;}
    observe(/** @type {Box} */ target){this.send([{target,isIntersecting:true}]);}
    unobserve(){}
  },
  S88Frames:{each(){},sees:()=>visible}, S88ShapeBox:{headed:(/** @type {Box} */ e)=>e},
  S88Hold:{over(/** @type {Box} */ e,/** @type {object} */ take){Reflect.set(e,'take',take);},rests(){},start(/** @type {object} */ _e,/** @type {{move:(ev:object)=>void,end:()=>void}} */ g){gesture=g;return true;}}
});
for(const f of ['kit/plain','mod-table','mod-live','kit/controls','kit/fx-shapes','kit/fx-face','kit/fx-labs']) require('../ui/'+f+'.js');
const {S88:M,S88Labs:B,S88FxFace:F,S88ModLive:Live,S88Movers:V,S88Doc:Doc,S88C:C,S88Plain:P,S88Controls:CT}=W;
const U={t:0,pad:0};
Live.start({U});
/** @param {string} path @param {number} i */
function wire(path,i) {
  const to=V.at(path,U);
  assert.ok(to,path);
  assert.notEqual(V.wire(to,V.LFOS[i],{amt:16,lfo:{rate:65,div:0,phase:55+i*75,shape:0,retrig:1}}),false,path);
  const m=Live.moved(path);
  assert.ok(m,path);
  return m;
}
const response=(/** @type {string} */ ink)=>ink.replace(/^<g class="lab-home">.*?<\/g>/,'');
const place={t:0,slot:0};
for(const [type,patch] of Object.entries(loaded)) {
  const x=M.insert({type}), sheet=F.sheetOf(x,M.song);
  Object.assign(x.p,patch);
  if(type==='BEATLAB') x.p[2]=50;
  const {matrix,sources,count,stride}=sheet.lab;
  if(['DELAYLAB','FREQLAB'].includes(type)) for(let i=4;i<count;i++) {
    const k=9+i*stride;
    x.p[k]=x.p[9]; x.p[k+2]=i*85/count; x.p[k+3]=45;
  }
  if(type!=='LOOPLAB') x.p.fill(0,matrix,matrix+96);
  const face={sheet,p:()=>x.p,place,done(){}};
  const size=[600,260];
  const home=B.shape(face).look(...size);
  const groups=new Set(Array.from(String(home.ink).matchAll(/data-fields="([\d ]+)" transform="translate\([^"]+" class="lab-grip"/g),m=>m[1]||''));
  assert.ok(groups.size,type);
  for(const fields of groups) {
    const keys=fields.split(' ').map(Number);
    const p=x.p.slice(), local=type!=='LOOPLAB' && keys.every(k=>k<matrix);
    const routes=new Map();
    if(local) {
      keys.forEach((k,i)=>{
        p.splice(matrix+3*i,3,i+1,k<64?k:k-64+.25,60);
        p.splice(sources+3*i,3,62,0,18+i*35);
      });
    } else {
      assert.ok(Doc.load(song({patch:held(),inserts:[x]})));
      for(const [i,k] of keys.entries()) routes.set(k,wire('tracks.0.inserts.0.p.'+k,i));
    }
    const shape=B.shape({...face,p:()=>p,destinations:()=>routes.keys(),motion:(/** @type {number} */ k)=>routes.get(k)});
    const start=performance.now(), frames=new Set();
    for(const ms of [0,67,93]) {
      H.wait(ms);
      const d=shape.look(...size), hand=x.p.slice(), now=performance.now();
      for(const [i,k] of keys.entries()) {
        const l=local && B.oscillator(p,sources+3*i,0,120);
        const value=local?hand[k]+20*l.sample(((now-start)*.001*l.hz+l.phase/360)%1):routes.get(k).now(now);
        hand[k]=Math.max(0,Math.min(type==='LOOPLAB'?150:100,value));
      }
      const expected=B.shape({...face,p:()=>hand}).look(...size);
      const tag=type+' '+fields+' at '+now;
      assert.deepEqual(d.at,expected.at,tag);
      assert.ok(response(d.ink)===expected.ink,tag+' response and fill');
      assert.match(d.ink,/lab-home/,tag);
      frames.add(d.ink);
    }
    assert.ok(frames.size>1,type+' '+fields);
    const grip=shape.handles.find((/** @type {{k:number,role:string}} */ h)=>h.k===keys[0] && home.at[h.role+h.k]);
    const dot=new Box('div');
    grip.bind(dot,screen);
    const id=grip.role+grip.k;
    for(const ring of [false,true]) {
      const shown=shape.look(...size), at=ring?shown.rest[id]:shown.at[id];
      const before=p.slice();
      Reflect.get(dot,ring?'takeRing':'onpointerdown')({clientX:at[0],clientY:at[1],preventDefault(){},stopPropagation(){}});
      assert.ok(gesture);
      H.wait(43);
      assert.deepEqual(shape.look(...size).at[id],at,type+' '+id+' held');
      assert.deepEqual(p,before);
      gesture.end();
    }
    media.matches=true;
    const still=shape.look(...size);
    assert.deepEqual(still.at,home.at);
    assert.equal(response(still.ink),home.ink);
    assert.match(still.base,/lab-reach/);
    media.matches=false;
    routes.clear();
    if(local) p.fill(0,matrix,matrix+96);
    shape.reset();
    const removed=shape.look(...size);
    assert.deepEqual(removed.rest,{});
    assert.deepEqual(removed.at,home.at);
    assert.equal(removed.ink,home.ink);
  }
  console.log(type,[...groups].join(', '));
}

require('../ui/music-labels.js');
P.equalizer=M;
P.filterPlot={types:M.FILTERS,curve:W.S88D.filterCurve,uses:M.filterUses};
const current=()=>M.song.tracks[0].patch;
let model=M.song;
P.envelopeEditor={model:M,definitions:H.D,song:()=>model};
require('../ui/kit/envelope-box.js');
W.S88EnvelopeBox.lend({playing:()=>true});
/** @param {string} k @param {number} value */
function part(k,value) {
  const p=new Box('div');
  p.className='rg';
  p.dataset.song='tracks.0.'+(k.startsWith('eq')?'eq.'+k.slice(2):'patch.'+k);
  p.dataset.k='row.'+k;
  return Object.assign(p,{share:value/127,shareOf:(/** @type {number} */ v)=>v/127,
    pcFor:{k},stand(){},settle(){},says:()=>String(value),stands:()=>value});
}
/** @param {Box} e */
function drawing(e) {
  return [e.querySelector('.l')?.attrs.d,e.querySelector('.a')?.attrs.d,
    ...e.querySelectorAll('.rg-pin').map(p=>Reflect.get(p.style,'transform'))];
}
for(const kind of ['filter','filter2','eq','op0','menv','layers','curve','drawn']) {
  const env={a:100,d:300,s:60,r:500}, patch=held('tone',{filter:1,cut:61,res:53,filter2:1,cut2:55,res2:62,menv:env});
  if(kind==='curve') Object.assign(env,{pts:[[150,100,10],[300,50,20]],sus:1});
  if(kind==='drawn') Object.assign(env,{pts:[[100,65,10],[100,95,10],[300,30,20]],sus:2});
  Object.assign(patch.ops[0],{env});
  assert.ok(Doc.load(song({patch,eq:{on:1,low:50,mid:60,midF:62,high:70}})));
  model=M.song;
  const plot=(values={})=>{
    if(kind.startsWith('filter')) {
      const patch={...current(),...values};
      const keys=kind==='filter'?['cut','res']:['cut2','res2'];
      const parts=Object.fromEntries(keys.map(k=>[k,part(k,patch[k])]));
      return CT.response(parts,{keys},()=>[1,64]);
    }
    if(kind==='eq') {
      const eq=M.song.tracks[0].eq;
      const list=['low','lowF','mid','midF','mid2','mid2F','high','highF'].map(k=>part('eq'+k,Reflect.get(values,'eq'+k)??eq[k]??64));
      return CT.gather(list,'eq',new Set(),()=>{})[0];
    }
    model=H.clone(M.song);
    const p=model.tracks[0].patch;
    Object.assign(kind==='menv'?p.menv:p.ops[0].env,values);
    return W.S88EnvelopeBox.strip({which:['curve','drawn'].includes(kind)?'op0':kind,t:0,pad:null},{big:true});
  };
  const box=plot(), base=drawing(box);
  const keys=kind==='eq'?['eqlow','eqmid','eqmidF','eqhigh']:Object.keys(box.parts);
  const routes=keys.map((k,i)=>wire(box.parts[k].dataset.song,i));
  if(kind==='filter') assert.equal(routes[0].read(),61);
  screen.replaceChildren(box);
  model=M.song;
  const frames=new Set();
  for(let i=0;i<4;i++) {
    H.wait(48); H.frames(1);
    const f=Object.fromEntries(keys.map((k,j)=>[k,routes[j].now(performance.now())]));
    const hand=plot(f);
    model=M.song;
    const picture=drawing(box);
    assert.deepEqual(picture,drawing(hand),kind+' frame '+i);
    assert.ok(box.querySelector('.rg-reach').attrs.d.includes('L'));
    frames.add(picture[0]);
  }
  assert.ok(frames.size>1,kind);
  const last=drawing(box);
  visible=false;
  H.frames(4);
  assert.deepEqual(drawing(box),last,kind+' out of sight');
  visible=true;
  Live.wake(); H.frames(1);
  for(const ring of [false,true]) {
    const old=M.song;
    const target=box.querySelectorAll(ring?'.rg-ring':'i').find((/** @type {Box} */ el)=>
      ring?Reflect.get(el,'hidden')===false:el.dataset.song && Live.moved(el.dataset.song));
    assert.ok(target);
    const before=ring?base:drawing(box);
    const press=target.take||target.onpointerdown;
    press({clientX:100,clientY:50,preventDefault(){},stopPropagation(){}});
    assert.ok(gesture);
    H.frames(3);
    assert.deepEqual(drawing(box),before,kind+' held');
    assert.equal(M.song,old);
    gesture.end();
    H.frames(1);
  }
  media.matches=true; changeMotion();
  assert.deepEqual(drawing(box),base,kind+' reduced');
  assert.ok(box.querySelector('.rg-reach').attrs.d.includes('L'));
  media.matches=false; changeMotion();
  box.ghost(null);
  assert.equal(box.querySelector('.rg-reach').attrs.d,'');
  console.log(kind,'solid handles, line and fill');
}

// The offset on a moving handle is never written to the song.
screen.replaceChildren();
for(const ring of [false,true]) {
  const x=M.insert({type:'FILTERLAB'});
  Object.assign(x.p,loaded.FILTERLAB,{12:54});
  const sheet=F.sheetOf(x,M.song);
  x.p.splice(sheet.lab.matrix,6,1,11,56,2,12,54);
  x.p.splice(sheet.lab.sources,6,55,0,25,58,0,15);
  assert.ok(Doc.load(song({inserts:[x]})));
  const p=()=>M.song.tracks[0].inserts[0].p;
  const shape=B.shape({sheet,p,place,selected:()=>0,value:String,done(){},
    put:(/** @type {number} */ k,/** @type {number} */ value,/** @type {string} */ merge)=>C.exec('insert.param',{...place,k,value},{merge})});
  const draw=()=>shape.look(600,260);
  const handle=shape.handles.find((/** @type {{k:number}} */ h)=>h.k===11);
  const e=new Box('div');
  handle.bind(e,screen);
  const before=p().slice(), first=draw();
  Reflect.get(e,'sees')();
  assert.equal(e.attrs['aria-valuenow'],String(before[11]));
  const at=ring?first.rest.x11:first.at.x11;
  const down={clientX:at[0],clientY:at[1],preventDefault(){},stopPropagation(){}};
  Reflect.get(e,ring?'takeRing':'onpointerdown')(down);
  assert.ok(gesture);
  H.wait(60);
  assert.deepEqual(draw().at.x11,at);
  assert.deepEqual(p(),before);
  for(const d of [3,6]) {
    gesture.move({...down,clientX:at[0]+d,clientY:at[1]-d});
    H.wait(40);
    const next=draw().at.x11;
    assert.ok(Math.hypot(next[0]-at[0]-d,next[1]-at[1]+d)<.1,JSON.stringify([ring,at,next]));
  }
  gesture.end();
  assert.ok(p()[11]>before[11] && p()[11]<before[11]+1);
  assert.ok(p()[12]>before[12]);
  Doc.undo();
  assert.deepEqual(p(),before);
  for(const k of [sheet.lab.matrix,sheet.lab.matrix+3]) C.exec('insert.param',{...place,k,value:0});
  const removed=draw();
  assert.deepEqual(removed.rest,{});
  assert.deepEqual(removed.at.x11,first.rest.x11);
}
console.log('Grab at either end, hold, drag, undo, remove');

// An engine report can arrive at a different phase. Cross both edges of
// the reporting interval at the previous position, then follow the source.
assert.ok(Doc.load(song({patch:held('tone',{filter:1,cut:50,res:38})})));
const cutoff=wire('tracks.0.patch.cut',0);
const read=()=>cutoff.now(performance.now());
M.status=null;
H.wait(270);
const preview=read();
M.status={pool:[1],filtPos:[[91,28,0]]};
assert.ok(Math.abs(read()-preview)<1e-10);
H.wait(70);
assert.equal(read(),91);
H.wait(200);
assert.equal(read(),91);
H.wait(70);
assert.notEqual(read(),91);
const lane='tracks.0.patch.res';
M.lanesPlayed=[{at:lane,lo:0,hi:127,pts:[0,.1,0,1,.9,0]}];
M.status={pool:[0],transport:{playing:true,autos:[73]}};
const automated=Live.moved(lane);
assert.equal(automated.read(),current().res);
assert.deepEqual(automated.far(),[Math.min(automated.read(),127*.1),114.3]);
assert.equal(automated.now(performance.now()),73);
console.log('Engine handoff, stale reports and automation');

// A frame can arrive between an envelope kind change and the next layout.
{
  assert.ok(Doc.load(song({patch:held('tone')})));
  model=H.clone(M.song);
  const op=model.tracks[0].patch.ops[0];
  op.env={a:100,d:300,s:60,r:500};
  const box=W.S88EnvelopeBox.strip({which:'op0',t:0,pad:null},{big:true});
  box.ghost({d:320},{d:[200,500]});
  Object.assign(op.env,W.S88D.envAs(op.env,'DAHDSR'));
  box.ghost({d:320},{d:[200,500]});
  assert.ok(box.querySelectorAll('.rg-ring')[0].hidden,'Delay is not Decay');
  Object.assign(op.env,W.S88D.envAs(op.env,'ADSR'));
  box.ghost({d:320},{d:[200,500]});
  assert.equal(box.querySelectorAll('.rg-pin').length,4);
}
{
  const cut=part('cut',64), res=part('res',50);
  let value=0;
  Object.assign(cut,{turn(){}});
  Object.assign(res,{turn(/** @type {number} */ f){value=f*127;}});
  const box=CT.response({cut,res},{keys:['cut','res']},()=>[M.FILTERS.indexOf('BAND 24'),64]);
  box.ghost({res:125/127},{res:[0,1]});
  box.querySelector('i').onpointerdown({clientX:100,clientY:50,preventDefault(){},stopPropagation(){}});
  assert.ok(gesture);
  gesture.move({clientX:100,clientY:52});
  assert.ok(value<50 && value>47,'small drag at plot ceiling: '+value);
  gesture.end();
}
for(const type of ['LOOPLAB','FILTERLAB','MODLAB','FREQLAB','LIMITLAB']) {
  const x=M.insert({type}),sheet=F.sheetOf(x,M.song),p=Object.assign(x.p,Reflect.get(loaded,type));
  const {matrix}=sheet.lab;
  if(type!=='LOOPLAB') p.fill(0,matrix,matrix+96);
  const face={sheet,p:()=>p,selected:()=>0,value:String,done(){},
    put:(/** @type {number} */ k,/** @type {number} */ v)=>{p[k]=v;}};
  const draw=(extra={})=>B.shape({...face,...extra}).look(500,300);
  if(type==='LOOPLAB') {
    p[5]=130;
    const d=draw({destinations:()=>[5],motion:()=>({far:()=>[120,150],now:()=>140})});
    assert.ok(d.at.level5[0]>d.rest.level5[0]);
    const shape=B.shape(face), dot=new Box('div');
    const [x,y]=shape.look(500,300).at.level5;
    shape.handles[0].bind(dot,screen);
    Reflect.get(dot,'onpointerdown')({clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});
    assert.ok(gesture);
    gesture.move({clientX:x-5,clientY:y});
    gesture.end();
    assert.ok(p[5]>125 && p[5]<130);
    Reflect.get(dot,'onkeydown')({key:'End',preventDefault(){},stopPropagation(){}});
    assert.equal(p[5],150);
  } else if(type==='MODLAB') {
    const shape=B.shape(face), dot=new Box('div');
    shape.look(500,300);
    shape.handles[0].bind(dot,screen);
    const y=p[11],x=p[12];
    Reflect.get(dot,'onkeydown')({key:'ArrowRight',preventDefault(){},stopPropagation(){}});
    assert.deepEqual(p.slice(11,13),[y,x+1]);
  } else if(type==='FILTERLAB') {
    p.splice(matrix,3,5,11,50);
    const idle=B.shape(face);
    assert.deepEqual(idle.look(500,300,'live').rest,{});
    assert.equal(idle.moving('live'),false);
    idle.hear('level',{in:[-120],out:[-120]});
    idle.look(500,300,'live');
    assert.equal(idle.moving('live'),false);
    const lane=B.shape({...face,destinations:()=>[11],motion:()=>({far:()=>[10,80],now:()=>null})});
    lane.look(500,300);
    assert.equal(lane.moving(''),false);
    p[matrix+2]=70;
    const d=draw();
    assert.ok(d.base.includes('d="M'+d.rest.x11.join(' ')+'L'),'unipolar reach starts at rest');
    const off=B.shape({...face,enabled:()=>false});
    off.look(500,300);
    assert.equal(off.moving(''),false);
  } else {
    const eq=type==='FREQLAB';
    if(eq) {p[11]=10; p[13]=80;}
    p.splice(matrix,3,1,eq?13:0,100);
    assert.ok(draw().rest[eq?'low13':'ratio1'],type+' reaches plot edge');
  }
}
// A stopped lane has a reach, with no moving value. Once a strip has
// drawn that reach, polling must not keep redrawing it or prevent rest.
{
  assert.ok(Doc.load(song({patch:held('tone',{filter:1,cut:61,res:53})})));
  M.status=null; H.statusPatch={pool:[0],transport:{playing:false}};
  M.lanesPlayed=[{at:'tracks.0.patch.res',lo:0,hi:127,pts:[0,.1,0,1,.9,0]}];
  const strip=new Box('div');
  strip.className='rg-strip';
  let drawings=0;
  Object.assign(strip,{parts:{res:part('res',53)},ghost(){drawings++;}});
  screen.replaceChildren(strip);
  Live.renewed();
  H.frames(3);
  const first=drawings;
  assert.ok(first);
  H.frames(15);
  assert.equal(drawings,first);
  H.wait(31000); H.frames(3);
  const count=Live.spent.n;
  H.frames(8);
  assert.equal(Live.spent.n,count);
}
