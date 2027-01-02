import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { song } from '../tools/turns.mjs';
const require = createRequire(import.meta.url);
/** @type {unknown} */
const headless = require('./headless.js');
assert.ok(typeof headless === 'object' && headless !== null && 'boot' in headless && typeof headless.boot === 'function');
/** @type {unknown} */
const H = headless.boot();
assert.ok(typeof H === 'object' && H !== null && 'ready' in H);
await H.ready;
// Only the DOM operations used by the real controls. Keep painting and timers out of this test.
class Node {
  /** @param {string} tag */
  constructor(tag) {
    this.tag=tag;
    /** @type {Record<string, string | number>} */
    this.attrs={};
    /** @type {(Node | string)[]} */
    this.children=[];
    /** @type {Record<string, string | number>} */
    this.dataset={};
    /** @type {Node | null} */
    this.parentElement=null;
    this.style={
      /** @param {string} k @param {string} v */
      setProperty(k,v){Object.assign(this,{[k]:v});}
    };
    this.classList={
      /** @param {string} c */
      contains:c=>this.className.split(' ').includes(c),
      /** @param {string} c @param {boolean} on */
      toggle:(c,on)=>{
        const rest=this.className.split(' ').filter(x=>x && x!==c);
        this.className=(on?[...rest,c]:rest).join(' ');
      },
      /** @param {string} c */
      add:c=>this.classList.toggle(c,true),
      /** @param {string} c */
      remove:c=>this.classList.toggle(c,false)
    };
  }
  get className(){return String(this.attrs.class||'');}
  set className(v){this.attrs.class=v;}
  get childNodes(){return this.children;}
  get nextSibling(){
    const kids=this.parentElement?.children||[];
    return kids[kids.indexOf(this)+1];
  }
  /** @param {Node} n @param {Node | string | null | undefined} before */
  insertBefore(n,before){
    n.remove();
    this.children.splice(before?this.children.indexOf(before):this.children.length,0,n);
    n.parentElement=this;
  }
  /** @param {Node} n */
  after(n){this.parentElement?.insertBefore(n,this.nextSibling);}
  /** @param {Node} n */
  replaceWith(n){this.parentElement?.insertBefore(n,this);this.remove();}
  get firstChild(){return this.children[0];}
  get lastChild(){return this.children.at(-1);}
  /** @returns {string} */
  get textContent(){return this.children.map(e=>e instanceof Node?e.textContent:e).join('');}
  set textContent(v){this.children=[String(v)];}
  /** @param {string} k @param {string | number} v */
  setAttribute(k,v){
    this.attrs[k]=v;
    if(k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(.)/g,(_,/** @type {string} */ c)=>c.toUpperCase())]=v;
  }
  /** @param {string} k @param {boolean} on */
  toggleAttribute(k,on){if(on)this.setAttribute(k,'');else this.removeAttribute(k);}
  /** @param {string} k */
  hasAttribute(k){return k in this.attrs;}
  /** @param {string} k */
  getAttribute(k){return this.attrs[k];}
  /** @param {string} k */
  removeAttribute(k){delete this.attrs[k];}
  /** @param {string} k @param {unknown} v */
  addEventListener(k,v){Object.assign(this,{['on'+k]:v});}
  /** @param {...(Node | string)} c */
  append(...c){
    this.children.push(...c);
    for(const n of c) if(n instanceof Node) n.parentElement=this;
  }
  /** @param {...(Node | string)} c */
  prepend(...c){this.children.unshift(...c);}
  /** @param {...(Node | string)} c */
  replaceChildren(...c){this.children=[];this.append(...c);}
  remove(){
    if(this.parentElement) this.parentElement.children=this.parentElement.children.filter(n=>n!==this);
  }
  /** @param {Node} n @returns {boolean} */
  contains(n){return this===n||this.children.some(e=>e instanceof Node && e.contains(n));}
  dispatchEvent(){}
  setSelectionRange(){}
  focus(){doc.activeElement=this;}
  /** @param {string} q @returns {Node[]} */
  querySelectorAll(q){
    /** @param {Node} c */
    const matches=c=>q.split(',').some(s=>s==='*'||s===c.tag||
      s.startsWith('.')&&c.classList.contains(s.slice(1))||s==='[role=slider]'&&c.attrs.role==='slider');
    return this.children.flatMap(c=>c instanceof Node?[...(matches(c)?[c]:[]),...c.querySelectorAll(q)]:[]);
  }
  /** @param {string} q */
  querySelector(q){return this.querySelectorAll(q)[0];}
}
const doc={
  addEventListener(){},
  /** @param {string} t */
  createElement:t=>new Node(t),
  /** @param {string} _ @param {string} t */
  createElementNS:(_,t)=>new Node(t),
  /** @type {Node | null} */
  activeElement:null,
};
const drag={
  /** @param {{ open?: unknown; drag?: unknown }} el @param {unknown} n @param {unknown} open @param {unknown} local */
  grab(el,n,open,local){void n;el.open=open;el.drag=local;}
};
/** @typedef {{move(event:{clientX:number,clientY:number}):void,end():void}} StepDrag */
const gestures={rests(){},over(){}};
Object.assign(global,{
  ResizeObserver:class { observe(){} },
  document:doc, Node,
  S88Hold:gestures,
  S88Frames:{alone:(/** @type {unknown} */ e)=>e,pen:()=>()=>{}},
  S88ModLive:{each(){}},
  S88Surface:{page:{g:{movers:{drag},color:(/** @type {number} */ i)=>['#333','#b70','#079'][i]}}},
});
for(const f of ['music-labels','kit/plain','surface-kit','kit/typed','kit/drum-icons','kit/synth-icons','kit/lfo-shape','mod-bar']) require('../ui/'+f+'.js');
for (const file of ['fx-shapes','widgets','fx-labs','fx-face']) require('../ui/kit/'+file+'.js');
require('../ui/mod-table.js');
const {S88:M,S88Doc:D,S88C:C,S88Labs:B,S88FxFace:defs} = window;
for (const type of Object.keys(M.LABS)) {
  assert.ok(D.load(song()));
  const at={t:0,slot:0}, get=()=>M.song.tracks[0].inserts[0];
  assert.notEqual(C.exec('insert.add',{...at,type}),false);
  const x=get(), sheet=defs.sheetOf(x,M.song);
  const output=sheet.params.findIndex((/** @type {{id:string}} */ q)=>q.id==='OUTPUT');
  const trim=window.S88FxShapes.reduction(sheet,x.p,1.6);
  assert.ok(output>=0 && trim,type);
  assert.ok(Math.abs(x.p[output]-trim.values[output]-10)<1e-6);
  const floor=x.p.slice();
  floor[output]=0;
  assert.equal(window.S88FxShapes.reduction(sheet,floor,1.6),undefined);
  assert.equal(sheet.presets.length,M.LABS[type].presets.length);
  assert.equal(M.INS_COST[type],M.labCost(type,x.p));
  assert.equal(M.dspLoad({mix:{inserts:[x]}}).load,M.INS_COST[type]);
  const test=sheet.params.map((/** @type {unknown} */ _q,/** @type {number} */ k)=>sheet.presets[2].values[k] ?? x.p[k]);
  const mix=sheet.presets[2].mix;
  assert.equal(mix,{FUZZLAB:75,FILTERLAB:59,LIMITLAB:81,FREQLAB:100,DELAYLAB:16,VERBLAB:24,MODLAB:80,PITCHLAB:100,BEATLAB:70}[type]);
  assert.notEqual(C.exec('insert.lab',{...at,type,p:test,mix}),false);
  assert.equal(get().mix,mix);
  assert.deepEqual(get().p,test);
  const cycle=test.slice(), row=sheet.lab.matrix;
  cycle.splice(row,6,1,65,80,2,64,90);
  assert.equal(C.exec('insert.lab',{...at,type,p:cycle}),false);
  assert.equal(get().labRecall,1);
  const labClock=[1,2+8,3+16+128+1024,4];
  assert.equal(C.exec('insert.lab',{...at,type,p:test,labClock:[7,0,0,0]}),false);
  assert.notEqual(C.exec('insert.lab',{...at,type,p:test,labClock,recall:0}),false);
  assert.equal(get().labRecall,1);
  assert.deepEqual(window.S88App.labSounds.read(type,window.S88App.labSounds.write(get())).labClock,labClock);
  assert.deepEqual(defs.snapshot(get()).labClock,labClock);
  if(type==='DELAYLAB') {
    const grain=get().p.slice();
    grain[9]=33;
    grain.splice(row+98,3,21,52,91);
    const old=grain.slice(0,row+101);
    const legacy=window.S88App.labSounds.read(type,window.S88App.labSounds.write({...get(),p:old}));
    assert.deepEqual(legacy.labClock,labClock);
    assert.deepEqual(legacy.p,grain);
    assert.deepEqual(M.insert({type,p:old}).p,grain);
    grain[row+101]=33;
    grain[row+116]=83;
    const file=window.S88App.labSounds.write({...get(),p:grain});
    assert.deepEqual(window.S88App.labSounds.read(type,file).labClock,labClock);
    assert.deepEqual(window.S88App.labSounds.read(type,file).p,grain);
    assert.throws(()=>window.S88App.labSounds.read(type,file.replace('# DELAYLAB 2','# DELAYLAB 1')));
  }
  D.undo();
  const saved=window.S88App.labSounds.write(get()), doc=JSON.stringify(M.song);
  assert.deepEqual(window.S88App.labSounds.read(type,saved).p,test);
  assert.throws(()=>window.S88App.labSounds.read(type,saved+'\nsong.new'));
  D.undo();
  assert.deepEqual(get().p,x.p);
  assert.equal(get().mix,x.mix);
  assert.ok(D.load(JSON.parse(doc)));
  assert.deepEqual(get().p,test);
  assert.notEqual(C.exec('insert.lab',{...at,type,p:x.p,mix:x.mix}),false);
  if(type==='BEATLAB') {
    const rows=['100_ . 20/ 80?60','','','7 . -12','','','','2 1 4 3'];
    assert.notEqual(C.exec('insert.lab',{...at,type,p:x.p,rows}),false);
    assert.deepEqual(window.S88App.labSounds.read(type,window.S88App.labSounds.write(get())).rows,rows);
    assert.ok(D.load(JSON.parse(JSON.stringify(M.song))));
    assert.deepEqual(get().rows,rows);
  }
  if(type==='VERBLAB') {
    const p=x.p.slice();
    p[4]=91; p[53]=100;
    assert.notEqual(C.exec('insert.lab',{...at,type,p,ir:'Hallway'}),false);
    assert.equal(window.S88App.labSounds.read(type,window.S88App.labSounds.write(get())).ir,'Hallway');
    assert.equal(defs.snapshot(get()).ir,'Hallway');
    D.undo();
    assert.deepEqual(get().p,x.p);
  }
  // Mount the same face as the browser, then exercise the shared board through its controls.
  const host={at,id:'tracks.0.inserts.0',sheet,get,song:()=>M.song,nice:String,
    paint(){},run:(/** @type {string} */ id,/** @type {object} */ args)=>C.exec(id,{...at,...args})};
  const make=B.board;
  let ctx,board;
  B.board=args=>{ctx=args.ctx;return board=make(args);};
  const face=defs.face(host,{inline:true});
  B.board=make;
  assert.equal(face.querySelectorAll('.ff-mix').length,0,type+' no duplicate header mix');
  assert.equal(face.querySelectorAll('.lab-main-mix').length,1);
  assert.ok(!sheet.presets.some((/** @type {{name:string}} */ p)=>['Bass teeth','Chopped tail'].includes(p.name)));
  const mixStrip=face.querySelector('.lab-main-mix');
  assert.ok(mixStrip, type+' has a Main Mix');
  const mixSlider=mixStrip.querySelector('[role=slider]');
  const oldMix=get().mix;
  const wet=oldMix===37?62:37;
  mixSlider.put(wet,'testMix');
  assert.equal(get().mix,wet);
  assert.equal(mixStrip.querySelector('.lab-mix-io').textContent,'Wet '+wet+'% · Dry '+(100-wet)+'%');
  D.undo();
  assert.equal(get().mix,oldMix);
  const buttons=()=>board.querySelectorAll('button');
  const pick=(/** @type {string} */ label)=>buttons().find((/** @type {Node} */ e)=>e.getAttribute('aria-label')===label);
  const controls=()=>board.querySelectorAll('*').map((/** @type {Node} */ e)=>e.dataset.labSetting);
  const check=(root=face)=>{
    const addresses=controls().filter(k=>k!=null);
    assert.equal(new Set(addresses).size,addresses.length,type+' duplicate control');
    assert.ok(root.querySelectorAll('.lab-keys').length<=1);

    assert.equal(root.querySelector('select'),undefined);
    for (const control of root.querySelectorAll('button,input,[role=slider]')) {
      const label=control.getAttribute('aria-label');
      assert.ok(label && !/undefined|colour|centre/i.test(label),type+' '+label);
      assert.match(control.getAttribute('aria-description')||'',/\w.*[.!?]$/,type+' '+label);
    }
  };
  assert.equal(!!board.querySelector('.lab-keys'),['DELAYLAB','LIMITLAB','FUZZLAB','FILTERLAB'].includes(type),type);
  if (type==='DELAYLAB' || type==='VERBLAB') {
    const send=mode=>buttons().find(b=>b.dataset.send===String(mode)).onclick();
    for(const mode of [1,2]) {
      send(mode);
      check();
      const panel=board.querySelector('.lg-send');
      assert.equal(panel.parentElement,board);
      const bar=panel.querySelector('.rg');
      assert.ok(!bar.classList.contains('bare'));
      assert.ok(bar.querySelector('b').textContent.length);
      assert.match(bar.querySelector('output').textContent,mode===1?/24 dB/:/16/);
    }
    const steps=board.querySelector('.lg-steps');
    assert.equal(steps.children.length,16);
    for(const [i,b] of steps.children.entries()) assert.equal(b.dataset.part,String(i+1));
    const [,first,last]=steps.children;
    /** @type {StepDrag[]} */
    const stepDrags=[];
    Object.assign(gestures,{
      /** @param {unknown} _event @param {StepDrag} action */
      start(_event,action){stepDrags.push(action);}
    });
    first.closest=()=>first;
    last.closest=()=>last;
    document.elementFromPoint=()=>last;
    steps.onpointerdown({target:first});
    const dragSteps=stepDrags.pop();
    assert.ok(dragSteps);
    dragSteps.move({clientX:120,clientY:32});
    dragSteps.end();
    delete document.elementFromPoint;
    assert.equal(get().pattern,4369|6);
    D.undo();
    ctx.refresh();
    assert.equal(get().pattern,undefined);
    const old=window.addEventListener, remove=window.removeEventListener;
    const events={};
    window.addEventListener=(id,f)=>{events[id]=f;};
    window.removeEventListener=id=>delete events[id];
    const key={code:'KeyH',preventDefault(){},stopPropagation(){},target:{closest:()=>null}};
    board.onkeydown(key);
    assert.equal(get().send,3);
    events.keyup(key);
    assert.equal(get().send,2);
    window.addEventListener=old;
    window.removeEventListener=remove;
    send(0);
    check();
  }
  if(type==='DELAYLAB') {
    const drums={name:'Kit',mode:3,kit:[{name:'Kick',ops:[]},{name:'Snare',ops:[]}]};
    host.song=()=>({...M.song,tracks:[M.song.tracks[0],drums,{name:'Vocal',mode:4}]});
    ctx.refresh();
    const tiles=board.querySelector('.lab-keys').children;
    assert.equal(tiles.length,3+M.padsOf(drums));
    assert.match(tiles[2].getAttribute('aria-label'),/Kick/i);
    assert.match(tiles[3].getAttribute('aria-description'),/Snare/i);
    assert.equal(tiles[2].firstChild.style['--tile'],'#b70');
    assert.equal(tiles.at(-1).firstChild.style['--tile'],'#079');
    assert.notEqual(tiles[2].firstChild.firstChild.innerHTML,tiles[3].firstChild.firstChild.innerHTML);
    host.song=()=>M.song;
    ctx.refresh();
  }
  if(type==='BEATLAB') {
    assert.ok(!board.querySelector('input'));
    const cells=()=>board.querySelector('.lab-cells').children;
    assert.equal(cells().length,16);
    let dragStep;
    window.S88Hold.start=(_,action)=>{dragStep=action;};
    cells()[0].onpointerdown({clientY:100});
    dragStep.move({clientY:141});
    assert.equal(cells()[0].firstChild.style.height,'59%');
    dragStep.end();
    assert.equal(get().rows[0],'59_ . 20/ 80?60');
    D.undo();ctx.refresh();
    assert.deepEqual(get().p,x.p);
    assert.equal(cells()[0].getAttribute('aria-valuenow'),100);
  }
  const strip=defs.strip(host);
  assert.equal(strip.querySelectorAll('.rg').length,4);
  check(strip);
  const chips=face.querySelectorAll('.mvchip');
  assert.ok(!board.querySelector('.lab-motion'));
  assert.ok(!board.querySelector('.lab-shelf'));
  const flow=board.querySelector('.lab-flow');
  const nav=face.querySelector('.lab-presets');
  nav.children[1].onclick();
  assert.ok(board.picture.hidden);
  const labels=board.querySelectorAll('.lab-pick-btn').map(c=>c.getAttribute('aria-label'));
  assert.equal(new Set(labels).size,labels.length);
  assert.ok(board.querySelectorAll('.lab-pick-btn').length>=sheet.presets.length);
  check();
  board.escape({key:'Escape',preventDefault(){},stopPropagation(){}});
  assert.ok(!board.picture.hidden);
  const presetIndex=nav.children[1].textContent===sheet.presets[0].name?1:0;
  nav.lastChild.onclick();
  assert.equal(nav.children[1].textContent,sheet.presets[presetIndex].name);
  D.undo();ctx.refresh();
  assert.deepEqual(get().p,x.p);
  const column=flow.firstChild;
  assert.equal(chips.length,7);
  for(const chip of chips){
    chip.open();
    assert.equal(board.querySelectorAll('.lab-motion').length,1);
    if(chip===chips[6]) assert.equal(board.querySelectorAll('.lab-keys').length,1);
    assert.ok(flow.firstChild===column);
    assert.equal(chips.filter(c=>c.getAttribute('aria-pressed')==='true').length,1);
    check();
  }
  chips[6].open();
  assert.ok(!board.picture.hidden);
  chips[0].open();
  // The same parameter address can change its meaning with the processor.
  // Walk each model and the front choices that reveal dependent controls.
  const b=defs.snapshot(get());
  ctx.drafts={original:defs.snapshot(get()),b,on:'b'};
  // Hold the meter still. Every exposed axis of an enabled stage must
  // change visible SVG geometry, even without the probe or a transport.
  const drawing=B.shape({sheet,p:ctx.full,selected:()=>0,mix:()=>b.mix});
  const ink=()=>drawing.look(366,224).html.replace(/ data-[^=]+="[^"]*"/g,'');
  const checkInk=keys=>{
    const before=ink();
    for(const key of keys) {
      const q=sheet.params[key],v=b.p[key];
      const values=q.marks?Object.keys(q.marks).map(Number):[0,100];
      const changed=values.some(value=>{
        if(value===v) return false;
        b.p[key]=value;
        return ink()!==before;
      });
      b.p[key]=v;
      assert.ok(changed,type+' '+sheet.params[9].marks[b.p[9]]+' '+q.id);
    }
  };
  checkInk([0,1,2,3]);
  for(const k of [4,9]) for(const v of Object.keys(sheet.params[k].marks||{})) {
    b.p[k]=Number(v);
    ctx.refresh();
    check();
    if(k===9 && b.p[9]) checkInk(controls().filter(j=>j>=9 && j<9+sheet.lab.stride));
    if(type==='PITCHLAB' && k===9) for(const style of [25,50,75,100,0]) {
      b.p[13]=style;
      ctx.refresh();
      check();
    }
    if(type==='MODLAB' && k===9) {
      b.p[10]=50;
      ctx.refresh();
      check();
    }
  }
  ctx.drafts=null;
  ctx.refresh();
  if(type==='MODLAB') {
    ctx.choosePart(9,58);
    assert.deepEqual(get().p.slice(9,13),[58,0,26,16]);
    assert.equal(get().p[16],0);
    assert.ok(controls().includes(209));
    D.undo();ctx.refresh();
    for(const k of [0,1,2,3]) assert.ok(controls().includes(k));
  }
  // Reorder a box without changing any settings or the identity of the selection.
  const boxes=()=>type==='DELAYLAB'?board.querySelectorAll('.lab-slot'):board.querySelector('.lab-tabs').children;
  const beforeMove=ctx.full(), order=sheet.lab.matrix-1;
  const dragged=boxes()[0];
  let sort;
  window.S88Hold.start=(_,action)=>{sort=action;};
  document.elementFromPoint=()=>boxes()[1];
  dragged.onpointerdown({clientX:0,clientY:0});
  sort.move({clientX:80,clientY:0});
  sort.end();
  assert.notEqual(ctx.full()[order],beforeMove[order]);
  assert.deepEqual(ctx.full().filter((_,i)=>i!==order),beforeMove.filter((_,i)=>i!==order));
  assert.equal(ctx.selected,0);
  D.undo();ctx.refresh();
  const second=()=>buttons().find(e=>e.dataset.k===host.id+'.part.1');
  second().onclick();
  assert.equal(ctx.selected,1);
  if(type==='DELAYLAB') {
    assert.equal(board.querySelector('.lab-taps').children.length,16);
    assert.equal(board.querySelectorAll('.lab-slot').length,4);
    assert.equal(get().p[14],0);
    second().onclick();
    assert.equal(get().p[14],100);
    D.undo();ctx.refresh();
    pick('Swing').onclick();
    assert.ok(Math.abs(get().p[11]-100/6)<.001);
    assert.equal(get().p[16],x.p[16],'an inactive tap stays put');
    assert.deepEqual(get().labClock,x.labClock);
  } else {
    assert.ok(!pick('Earlier'));
    assert.ok(!pick('Add point'));
    assert.ok(!pick('Remove point'));
    second().onkeydown({key:'ArrowLeft',altKey:true,preventDefault(){},stopPropagation(){}});
    assert.ok(get().p[sheet.lab.matrix-1]>0);
  }
  D.undo();ctx.refresh();
  const m=sheet.lab.matrix;
  const targetField=type==='BEATLAB'?17:type==='PITCHLAB'?19:type==='FREQLAB'?21:18;
  const hold=window.S88Hold;
  let gesture;
  board.closest=()=>face;
  const local=chips[3].drag;
  const target=board.querySelector('.rg');
  assert.deepEqual(local.settings({dataset:{song:'tracks.0.inserts.1.p.18'}}),[]);
  assert.deepEqual(local.settings(target).map(q=>q.to),[Number(target.dataset.k.split('.').pop())]);
  const point=face.querySelectorAll('.fs-grip').find(e=>e.dataset.songY);
  if(point && type!=='MODLAB') assert.deepEqual(local.settings(point).map(q=>q.to),[11,12]);
  local.put(0);
  assert.deepEqual(get().p.slice(m,m+3),[4,0,60]);
  D.undo();
  local.put(targetField);
  assert.deepEqual(get().p.slice(m,m+3),[4,targetField,60]);
  assert.deepEqual(ctx.localReach(targetField,50),[30,70]);
  board.dropWave(3,'mix');
  assert.deepEqual(get().p.slice(m+3,m+6),[3,99,60]);
  board.dropWave(2,m+2);
  assert.equal(get().p[m+7],64);
  board.dropWave(1,9);
  assert.equal(get().p[m+9],0,'part choice stays discrete');
  check();
  D.undo(); D.undo(); D.undo();
  C.exec('insert.param',{...at,k:0,value:17});
  ctx.refresh();
  const clock=()=>pick('Clock · Multiply');
  clock().focus();
  clock().onclick();
  assert.equal(get().p[0],17);
  assert.equal(document.activeElement,clock());
  assert.equal(get().labClock[0],3);
  assert.ok(!buttons().some(b=>b.getAttribute('aria-label').includes('Clock source')));
  const snap=defs.snapshot(get());
  D.undo();ctx.refresh();
  assert.equal(clock().getAttribute('aria-pressed'),'false');
  D.undo();
  ctx.drafts={original:defs.snapshot(get()),on:'b',b:snap,audio:{changed(){}}};
  ctx.recall(get().p,{labClock});
  assert.deepEqual(snap.labClock,labClock);
  ctx.drafts=null;
  ctx.choose(0);
  assert.equal(controls().includes(m-2),['FUZZLAB','FILTERLAB'].includes(type));
  if(type==='FUZZLAB') for(const part of [14,25,26,27,28,22,23,24]) {
    const p=ctx.full();p[9]=100*part/28;
    ctx.recall(p,{recall:0});
    assert.equal(controls().includes(13),part<22||part>24);
    D.undo();
  }
  board.dropWave(1,0);
  assert.deepEqual(get().p.slice(m,m+3),[1,0,60]);
  board.dropWave(1,0);
  assert.equal(get().p[m+3],0);
  pick('Remove').onclick();
  assert.deepEqual(get().p.slice(m,m+3),[0,0,50]);
  D.undo();
  assert.equal(get().p[m],1);
  assert.equal(C.exec('mod.wire',{src:2,dst:'INSERT 1 P10',amt:25}),false);
  assert.notEqual(C.exec('mod.wire',{src:2,dst:'INSERT 1 P12',amt:25}),false);
  if (type==='FUZZLAB') {
    const before=get().p.slice(), heavy=test.slice();
    for (let i=9;i<37;i+=7) heavy[i]=46;
    assert.ok(M.labCost(type,heavy)>1536);
    assert.equal(C.exec('insert.lab',{...at,type,p:heavy}),false);
    assert.deepEqual(get().p,before);
  }
  if (['FILTERLAB','FREQLAB','DELAYLAB','MODLAB'].includes(type)) {
    const face={sheet,p:ctx.full,selected:()=>0,done(){},
      put:(k,value,merge)=>C.exec('insert.param',{...at,k,value},{merge})};
    const shape=B.shape(face);
    if(type==='DELAYLAB') C.exec('insert.param',{...at,k:12,value:55});
    shape.look(310,180);
    const before=ctx.full();
    for (const handle of shape.handles.filter(h=>h.role==='x' && (type==='FILTERLAB' || !h.part))) {
      const events={}, k=handle.k;
      const attrs={};
      handle.bind({setAttribute(k,v){attrs[k]=v;},focus(){},addEventListener:(name,fn)=>events[name]=fn},
        {style:{},addEventListener:(name,fn)=>events[name]=fn,
          getBoundingClientRect:()=>({width:310}),offsetWidth:310},()=>{});
      assert.equal(attrs['aria-valuemin'],'0');
      assert.equal(attrs['aria-valuemax'],'100');
      const press={target:{closest:()=>null},preventDefault(){},stopPropagation(){},clientX:80,clientY:120};
      window.S88Hold={start:(e,g)=>{gesture=g;}};
      events.pointerdown(press);
      gesture.move({clientX:95,clientY:96});
      gesture.move({clientX:110,clientY:91});
      gesture.end();
      assert.ok(get().p[k]>before[k] && get().p[k+1]>before[k+1]);
      assert.deepEqual(ctx.full().filter((_,j)=>j!==k&&j!==k+1),before.filter((_,j)=>j!==k&&j!==k+1));
      D.undo();
      assert.deepEqual(ctx.full(),before);
      events.pointerdown(press);
      gesture.move({clientX:70,clientY:90}); gesture.cancel();
      assert.deepEqual(ctx.full(),before);
      for (const key of ['ArrowRight','ArrowUp']) {
        events.keydown({...press,key});
        const axis=k+Number(key===(type==='MODLAB'?'ArrowRight':'ArrowUp'));
        assert.ok(get().p[axis]>before[axis]);
        D.undo();
        assert.deepEqual(ctx.full(),before);
      }
      window.S88Hold=hold;
    }
  } else if(type==="FUZZLAB") {
    ctx.host.song=()=>({...M.song,bpm:120});
    const q=B.field(ctx,158);
    for (const [s,hz] of [['A2',110],['500 ms',2],['1/8',4],['220 Hz',220]])
      assert.ok(Math.abs(1000**(defs.typed(q,s)/100)-hz)<1e-6,s);
    assert.equal(defs.typed(q,'0.2 ms'),null);
  }
  global.confirm=()=>true;
  let name='Mine';
  global.prompt=()=>name;
  const menu=()=>B.library(ctx,s=>assert.equal(s,''));
  const choose=label=>menu().find(o=>o.label===label).go();
  if(type==='DELAYLAB') {
    const previous=window.S88L;
    const insert={type,p:test.slice(),mix};
    insert.p[9]=33;
    insert.p.splice(row+98,3,21,52,91);
    window.S88L={presets:{inserts:[{name:'Grain delay',insert},...require('../ui/presets/inserts.json')]}};
    try {
      const preset=menu().find(o=>o.folder==='library');
      assert.equal(preset.label,'Grain delay');
      assert.deepEqual(preset.p,insert.p);
      const echo=menu().find(o=>o.label==='Skipping tape echo');
      assert.ok(echo,'tape echo is available in the Delay Lab library');
      assert.deepEqual(echo.p.slice(row+98),sheet.params.slice(row+98).map(q=>q.def));
    } finally { window.S88L=previous; }
  }
  const mine=ctx.full();
  choose('Save as');
  name='My preset';
  choose('Rename · Mine');
  assert.notEqual(C.exec('insert.mix',{...at,value:10}),false);
  assert.notEqual(C.exec('insert.param',{...at,k:1,value:8}),false);
  choose('My preset');
  assert.deepEqual(get().p,mine);
  assert.equal(get().mix,x.mix);
  D.undo();
  assert.equal(get().mix,10);
  assert.equal(get().p[1],8);
  const asks=window.S88Host.confirm; let asked='';
  window.S88Host.confirm=(q,yes)=>{ asked=q.title; yes(); };
  choose('Delete · My preset');
  window.S88Host.confirm=asks;
  assert.equal(asked,'DELETE A LAB SOUND');
  assert.ok(!menu().some(o=>o.label==='My preset'));
  // Browse the actual cards, then save a routed sound and recall it over
  // a different preset. Compare every source, destination and depth exactly.
  nav.children[1].onclick();
  const filter=folder=>board.querySelector('.lab-folders').children.find(b=>b.dataset.folder===folder).onclick();
  filter('move');
  const picks=board.querySelectorAll('.lab-pick-btn');
  const expected=menu().filter(o=>o.folder==='move');
  assert.equal(picks.length,expected.length);
  assert.ok(picks.length>=2);
  assert.ok(picks.every(p=>p.dataset.folder==='move'));
  const routed=expected.findIndex((o,i)=>o.p[m]>0 && picks[i].querySelector('small'));
  assert.ok(routed>=0,type);
  picks[routed].onclick();
  assert.deepEqual(get().p,expected[routed].p,type);
  assert.equal(get().mix,expected[routed].mix);
  assert.notEqual(C.exec('insert.lab',{...at,type,p:get().p,labClock,recall:0}),false);
  name='Routed';
  nav.children[1].onclick();
  pick('Save as').onclick();
  filter('move');
  const next=(routed+1)%picks.length;
  board.querySelectorAll('.lab-pick-btn')[next].onclick();
  assert.deepEqual(get().p,expected[next].p);
  assert.deepEqual(get().labClock,[0,0,0,0]);
  nav.children[1].onclick();
  filter('saved');
  pick('Routed').onclick();
  assert.deepEqual(get().p,expected[routed].p);
  assert.deepEqual(get().labClock,labClock);
  assert.equal(get().mix,expected[routed].mix);
  console.log('ok  ',type,'matrix, local bank', 'presets, file, one undo, reopen');
}
// Search opens a part inside the corresponding lab.
const rack=window.S88RackCase.shelves({case:{}},{all:[],song:M.song});
for (const name of Object.keys(M.LABS)) {
  assert.ok(M.offeredInserts().some(x=>x.name===name),name);
  assert.ok(rack.some(x=>x.title==='EURO '+name),name);
}
for (const [query,type,k,value] of [
  ['tape echo','DELAYLAB',5,33], ['plate','VERBLAB',4,9],
  ['de-esser','LIMITLAB',9,57], ['phaser','MODLAB',9,33],
  ['pitch fix','PITCHLAB',9,11],['harmonizer','PITCHLAB',9,22],
  ['chopper','BEATLAB',9,17],['noise gate','LIMITLAB',9,14],
  ['resonator','PITCHLAB',9,56],['vocoder','PITCHLAB',9,67]
]) {
  const i=M.labIndex(type,query);
  assert.ok(i>=0,query);
  assert.equal(Math.round(M.labPart(type,i)[k]),value);
}
// An unsupported insert must leave the active song untouched.
const activeSong=M.song;
const errorCount=D.errors.length;
const log=window.S88Faults || console;
const report=log.error;
try {
  log.error=()=>{};
  for (const type of ['SAWMILL', 'CAMSHAFT', 'UNKNOWN']) {
    assert.equal(D.load(song({inserts:[{type}]})),false);
    assert.equal(M.song,activeSong);
    assert.match(D.errors.pop(),new RegExp('tracks.0.inserts.0: unsupported effect '+type));
    assert.equal(M.labIndex('BEATLAB',type),-1);
  }
  assert.equal(D.errors.length,errorCount);
} finally {
  log.error=report;
}
assert.deepEqual([...window.S88L10n.missing.keys()].filter(k=>k.includes('/labs-')),[]);
assert.deepEqual(H.errors,[]);

// An alternate kit has the same sidechain references as the main one.
const other=song({mode:3,kit:[{}],sounds:[{kit:[{strip:{inserts:[{type:'LIMITLAB',key:1}]}}]}]});
other.tracks.push(M.newTrack(1));
other.tracks[0].freeze={media:1};
const remap=window.S88App.remapInserts(other,x=>x?.key===1?{...x,key:0}:x);
const edited=structuredClone(other);
edited.tracks[1].level=13;
const stale=D.rules.flatMap(fn=>fn(other,edited)||[]).filter(op=>op.path?.at(-1)==='stale');
console.log('alternate kit remap and freeze',remap.length,stale.length);
assert.equal(remap.length,1);
assert.equal(stale.length,1);
await C.exec('song.init',{},{confirmed:true});
C.exec('studio.put',{t:0,name:'TAPE LOOP'});
const tapeSong=structuredClone(M.song), original=tapeSong.tracks[0].inserts[0];
const drums=tapeSong.tracks[1];
drums.mode=3;
drums.sounds=[{kit:[{strip:{inserts:[original]}}]}];
D.load(tapeSong);
assert.notEqual(C.exec('insert.duration',{t:0,slot:0,value:16}),false);
assert.notEqual(M.song.tracks[0].inserts[0].prog,original.prog);

// Looplab shares the board, but its four recorders use insert.param and
// processor state, with no lab preset recall or local modulation matrix.
{
  assert.ok(D.load(song()));
  const at={t:0,slot:0},get=()=>M.song.tracks[0].inserts[0];
  assert.notEqual(C.exec('insert.add',{...at,type:'LOOPLAB'}),false);
  const ran=await window.S88Spl.run('insert.param track=0 slot=0 setting=48 value=-37',window.S88App.splHost);
  assert.ok(ran.ok,ran.error);
  assert.equal(get().p[48],-37);
  const host={at,id:'tracks.0.inserts.0',get,song:()=>M.song,nice:String,
    paint(){},run:(/** @type {string} */ id,/** @type {object} */ args)=>C.exec(id,{...at,...args})};
  global.S88Frames.on=()=>{};
  const shapes=Reflect.get(window,'S88FxShapes'),view=shapes.view;
  /** @type {((word:string,text:string,side:string,alerts:string[],over:number)=>void)[]} */
  const readings=[];
  shapes.view=(/** @type {{say:(typeof readings)[number]}} */ spec)=>{
    readings.push(spec.say);
    return view(spec);
  };
  const face=defs.face(host,{inline:true});
  shapes.view=view;
  const buttons=()=>face.querySelectorAll('button');
  const click=(/** @type {string} */ key)=>buttons().find(e=>e.dataset.k?.endsWith(key)).onclick();
  for(const e of face.querySelectorAll('button,[role=slider]')) {
    assert.ok(e.getAttribute('aria-label'));
    assert.match(e.getAttribute('aria-description')||'',/^[^.?!]+[.!?]$/);
  }
  assert.equal(face.querySelectorAll('.loop-deck').length,4);
  for(const [text,steps] of [['4',4],['8',8],['12 steps',12],['16',16],['32',32],['64',64],['2 bars',32],['1 bar 2 beats',24],['3 beats',12]]) {
    const slider=face.querySelector('.loop-length').querySelector('.rg');
    slider.typed(text);
    slider.querySelector('input').value=text;
    slider.querySelector('input').onblur();
    assert.equal(get().p[1],steps,String(text));
  }
  const sheet=face.sheet;
  const shape=B.shape({sheet,p:()=>get().p,mix:()=>get().mix,place:at});
  for(const i of [1,2,3,0]) {
    click('.part.'+i);
    const k=i*12;
    assert.equal(face.querySelectorAll('.loop-pair').length,4);
    for(const [j,v] of [[1,8],[2,2],[3,72],[4,37],[5,100],[6,1],[7,1],[9,65],[10,7]]) {
      const before=shape.look(470,272);
      if(j===1||j===2) click('.p.'+(k+j)+':'+v);
      else if(j===6||j===7) click('.p.'+(k+j));
      else if(j===5) C.exec('insert.param',{...at,k:k+j,value:v});
      else face.querySelectorAll('.rg').find(e=>e.dataset.k.endsWith('.p.'+(k+j))).put(v,'key');
      assert.equal(get().p[k+j],v);
      const after=shape.look(470,272);
      assert.doesNotMatch(after.html,/NaN|Infinity|undefined/);
      if([1,2,5,6,7].includes(j)) assert.notEqual(before.html,after.html);
      else assert.equal(before.html,after.html);
      assert.equal(Object.keys(after.at).length,8);
    }
  }
  click('.preset');
  face.querySelector('.lab-pick-btn').onclick();
  assert.deepEqual(get().p.slice(0,48).filter((/** @type {number} */ _,/** @type {number} */ k)=>k%12===2),[2,4,3,5]);
  assert.deepEqual(get().p.slice(0,48).filter((/** @type {number} */ _,/** @type {number} */ k)=>k%12===5),[100,100,100,100]);
  const pans=[-100,-40,40,100];
  for(const [i,value] of pans.entries()) {
    const k=48+i;
    const pan=face.querySelectorAll('.rg').find(e=>e.dataset.k.endsWith('.p.'+k));
    pan.put(value,'key');
    assert.equal(get().p[k],value);
    pan.back();
    assert.equal(get().p[k],0);
    pan.put(value,'key');
  }
  const safe=window.S88App.labSounds.write(get());
  const decoded=window.S88App.labSounds.read('LOOPLAB',safe);
  const old=window.S88App.labSounds.read('LOOPLAB',safe.replace(',-100,-40,40,100]',']'));
  assert.equal(old.values[48],0);
  assert.equal(old.values[51],0);
  assert.equal(Object.keys(decoded.values).length,36);
  assert.equal(decoded.values[48],-100);
  const cut=window.S88FxShapes.reduction(sheet,get().p,4);
  assert.match(cut.text,/6 dB/);
  const beforeCut=get().p.slice();
  const lower=face.querySelector('.ff-lower');
  assert.ok(readings[0]);
  readings[0]('live','','',['Clipping'],4);
  assert.equal(lower.hidden,false);
  lower.onclick();
  assert.ok(lower.hidden);
  assert.match(face.querySelector('.ff-lowered').textContent,/6 dB/);
  assert.deepEqual(get().p,cut.values);
  assert.ok(Math.abs(get().p[5]-50.1187)<.001);
  assert.deepEqual(get().p.slice(48),pans);
  D.undo();
  assert.deepEqual(get().p,beforeCut);
  for(const i of [0,1,8,11]) assert.equal(decoded.values[i],undefined);
  assert.throws(()=>window.S88App.labSounds.read('LOOPLAB',safe.replace('[2,','[6,')));
  click('.preset');
  assert.equal(face.querySelectorAll('.lab-pick-btn').length,18);
  face.querySelector('.lab-folders').children.find(b=>b.dataset.folder==='interplay').onclick();
  assert.equal(face.querySelectorAll('.lab-pick-btn').length,4);
  face.querySelector('.lab-pick-btn').onclick();
  assert.deepEqual(get().p.slice(0,48).filter((/** @type {number} */ _,/** @type {number} */ k)=>k%12===6),[0,1,0,1]);
  assert.deepEqual(get().p.slice(0,48).filter((/** @type {number} */ _,/** @type {number} */ k)=>k%12===1),[8,8,8,8]);
  click('.part.1');
  click('.p.18'); // Every state at the same direction and position.
  const row=[0,0,50,...get().p,...Array(16).fill(0)];
  M.status={mix:{insertNow:[row]}};
  const start=M.start, transport=M.transport;
  M.start=()=>{};
  M.transport={playing:true};
  const pictures=new Set(),icons=new Set();
  for(const [code,mode] of [[0,1],[5,0],[1,2],[2,3],[3,2],[4,2]]) {
    row[59]=code;
    row[60]=320;
    face.show();
    const length=face.querySelector('.loop-length');
    assert.equal(length.getAttribute('aria-disabled'),String(!!code));
    if(code) assert.match(length.querySelector('.loop-note').textContent,/Clear/);
    const take=buttons().find(e=>e.dataset.k?.endsWith('.take.1'));
    icons.add(take.firstChild.innerHTML);
    pictures.add(shape.look(470,272).html);
    take.onclick();
    assert.equal(get().p[12],mode);
    assert.equal(get().p[0],0);
    assert.match(take.getAttribute('aria-description'),/^[^.?!]+[.!?]$/);
  }
  assert.equal(icons.size,6);
  assert.equal(pictures.size,6);
  M.start=start;
  M.transport=transport;
  console.log('ok   Looplab shared board, help, presets, four pictures and transport states');
}
