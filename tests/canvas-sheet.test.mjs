// Exercise the real sheet and commands. The screen records work, not pixels.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import {setTimeout as realTimer} from 'node:timers';
import {performance as wall} from 'node:perf_hooks';
const H=createRequire(import.meta.url)('./headless').boot();
await H.ready;
const {S88:M,S88App:A,S88Chalk:K,S88C:C}=window;
await A.chalk.ready(); await A.worldReady();
await C.exec('song.init',{},{confirmed:true});
/** @param {string} id @param {object} [args] */
const run=(id,args)=>assert.notEqual(C.exec(id,args),false,id);
run('chalk.new',{kind:'bass'});
run('track.move',{from:M.song.tracks.length-1,to:0});
window.S88Doc.dispatch([window.S88Ops.set(['progs'],[{id:'c',name:'C',chords:[{root:'C',q:'MAJ',beats:4}]}])]);
run('hand.use',{preset:'chalk',fresh:true});
run('hand.write',{t:A.hand.boards(M.song)[0],strokes:[[200,200,60,0,260,120,60,90]]});
const strokes=Array.from({length:500},(_,i)=>K.stroke(0,[[i%80,4000+i*8,80],[i%80+4,4100+i*8,90]]));
run('chalk.layer',{t:0,mono:false});
run('chalk.draw',{t:0,strokes});
assert(K.saved(M.song,0),'drawing already wrote the pattern');
/** @type {FrameRequestCallback} */
let frame;
let playing=false, step=0, menu;
/** @type {Record<string, number>} */
let counts={};
let resize=()=>{};
/** @param {string} k */
const count=k=>counts[k]=(counts[k]||0)+1;
const noop=()=>{};
/** @type {number[]} */
const roomDots=[];
/** @type {string[]} */
const badges=[];
class El extends EventTarget {
  class = ''; type = '';
  /** @type {Record<string,string>} */
  dataset={};
  constructor(tag,attrs,...kids){
    super(); this.tagName=tag.toUpperCase(); this.style={setProperty:noop};
    this.classList={add:noop,contains:()=>false,toggle:noop}; this.isConnected=true;
    for(const [k,v] of Object.entries(attrs||{})) this.setAttribute(k,v);
    if(tag==='input')this.value??='';
    this.replaceChildren(...kids);
  }
  dispatchEvent(e){
    // EventTarget alone does not bubble a key from a child to the Canvas.
    const ok=super.dispatchEvent(e);
    if(!ok||e.cancelBubble||!e.type.startsWith('key'))return ok;
    const box=byClass('pl hw hs');
    if(box===this||!box?.contains(this))return ok;
    Object.defineProperty(e,'target',{value:this});
    return box.dispatchEvent(e);
  }
  prepend(...kids){this.children.unshift(...kids);}
  append(...kids){ this.children.push(...kids.flat(Infinity).filter(Boolean)); }
  replaceChildren(...kids){this.children=[]; this.append(...kids);}
  get textContent(){return this.children.map(c=>c.textContent??c).join('');}
  set textContent(t){this.replaceChildren(t);}
  get childNodes(){return this.children;}
  remove(){this.isConnected=false;}
  get lastChild(){return this.children.at(-1);}
  get firstChild(){return this.children[0];}
  removeAttribute(/** @type {string} */ k){Reflect.deleteProperty(this,k);}
  setAttribute(k,v){ if(k==='style')Object.assign(this.style,v);else if(k.startsWith('data-'))this.dataset[k.slice(5)]=v;else this[k]=v; }
  getBoundingClientRect(){return {x:0,y:0,top:0,left:0,right:390,width:390,height:480};}
  getContext(){return new Proxy({
    arc(/** @type {number} */ _x,/** @type {number} */ y,/** @type {number} */ radius){if(radius===3.2)roomDots.push(y);},
    fillText(/** @type {string} */ text){badges.push(text);},
    clearRect:()=>count(this.class),measureText:t=>({width:6*t.length})},{get:(o,k)=>o[k]||noop});}
  focus(){document.activeElement=this;}
  contains(n){return n===this||this.children.some(c=>c.contains?.(n));}
  querySelectorAll(k){return this.children.flatMap(c=>c instanceof El?[...(c.tagName===k.toUpperCase()?[c]:[]),...c.querySelectorAll(k)]:[]);}
  querySelector(k){return k==='[data-k=dots]'?this.find(n=>n.dataset.k==='dots'):null;}
  setPointerCapture(){throw Error('Safari');}
  find(/** @type {(el:El)=>boolean} */ f){if(f(this))return this; for(const c of this.children){const q=c.find?.(f);if(q)return q;}}
}
const h=(...args)=>new El(...args), el=h('div'), win=new EventTarget();
Object.assign(globalThis,{document:new EventTarget(),requestAnimationFrame:(/** @type {FrameRequestCallback} */ f)=>{frame=f;},cancelAnimationFrame:noop,
  ResizeObserver:class{constructor(f){resize=()=>f([{contentRect:{width:390,height:480}}]);} observe(){} disconnect(){}},
  addEventListener:win.addEventListener.bind(win),removeEventListener:win.removeEventListener.bind(win)});
await import('../ui/handwriting-art.js');
await import('../ui/handwriting.js');
Object.assign(window,{document,matchMedia:()=>({matches:true}),S88LockPick:{row:()=>({show:noop})},
  S88Plain:{h,lfo:{model:M},fill:(el,list)=>el.replaceChildren(...list),icon:noop,defs:noop,choice:()=>h('div'),range:()=>Object.assign(h('div'),{sees:noop}),closeMenu:()=>menu=null,menu:(...args)=>{menu=args;return h('div');}},
  S88HandArt:{...window.S88HandArt,ground:noop,pen:()=>new Proxy({},{get:()=>noop}),canvas:()=>h('canvas'),color:()=>'red',crayon:()=>new Proxy({},{get:()=>noop}),sheet:noop,txSticky:noop,chordSticky:noop}});
Object.assign(document, {createElementNS: (/** @type {string} */ _ns, /** @type {string} */ tag) => h(tag)});
await import('../ui/kit/lfo-shape.js');
await import('../ui/handwriting-sticky.js');
window.S88Moving={tile:noop};window.S88HandSticky.trace=noop;
await import('../ui/handwriting-sheet.js');
const Sheet=window.S88HandSheet;
A.playing=()=>playing; M.heardSteps=()=>step;
Sheet.mount(el,{selectedTrack:()=>0});
await new Promise(resolve=>setImmediate(resolve)); resize();
const byClass=cls=>el.find(x=>x.class===cls), byKey=k=>el.find(x=>x.dataset.k===k);
const sheet=byClass('hs-sheet');
/** @param {(el:El)=>boolean} predicate */
function inPopup(predicate) {
  return menu[1].map((/** @type {El} */ q)=>q?.find?.(predicate)).find(Boolean);
}
function option(k,anchor='in-hand') {
  byKey(anchor).onclick();
  return inPopup(x=>x.dataset.k===k);
}
const boardOption=k=>option(k,'board');
test('only the ledge and board show until the corner opens',()=>{
  assert(!byKey('zoom-fit') && !byKey('sticky-add'));
  assert(byClass('hs-note-rail').hidden);
  byKey('stickies').onclick();
  assert(!byClass('hs-note-rail').hidden);
});
test('the sheet writes directly to clips',()=>{
  assert(!byKey('save'));
  assert(!C.get('chalk.save'));
  assert(K.saved(M.song,0));
});
const fire=(node,type,props={})=>node.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:5,clientX:80,clientY:78,pointerType:'mouse',button:0,...props}));
test('tools follow the same order by Tab, number and popup',()=>{
  const ids=['line','straight','dots','shade','scribble','slice','rubber','select'];
  /** @type {Array<{dataset:{k:string},'aria-haspopup'?:string}>} */
  const buttons=byClass('hs-tools').children.filter((/** @type {El} */ b)=>b.dataset.k?.startsWith('tool-'));
  assert.deepEqual(buttons.map(b=>b.dataset.k),ids.map(id=>'tool-'+id));
  for(const [i,id] of ids.entries()) {
    fire(sheet,'keydown',{key:String(i+1)});
    assert.equal(byClass('pl hw hs').dataset.tool,id);
    assert.deepEqual(buttons.filter(b=>b['aria-haspopup']).map(b=>b.dataset.k),['tool-'+id]);
  }
  fire(sheet,'keydown',{key:'l'});
  assert.equal(byClass('pl hw hs').dataset.tool,'straight');
  byKey('tools').onclick();
  const choices=inPopup(x=>x.class==='hs-picks').children;
  assert.deepEqual(choices.map((/** @type {El} */ b)=>b.dataset.k),ids.map(id=>'choose-'+id));
  choices[0].onclick();
  assert.equal(byClass('pl hw hs').dataset.tool,'line');
});
test('500 marks, Paper and ten stationary-view frames',()=>{
  playing=true; frame(0); counts={};
  const stringify=JSON.stringify, box=K.box;
  JSON.stringify=(...a)=>{count('JSON');return stringify(...a);};
  K.box=(...a)=>{count('boxes');return box(...a);};
  try { for(let i=1;i<=10;i++){step=i/2;frame(i*16);} }
  finally {JSON.stringify=stringify; K.box=box;}
  console.log('playback',counts);
  assert.equal(counts['hs-heads'],20);
  assert.equal(counts.boxes||0,0); assert.equal(counts.JSON||0,0); assert.equal(counts['hs-ink']||0,0);
});
test('a redraw reuses the visible ruler targets',()=>{
  const before=byKey('bar-0');resize();
  assert(byKey('bar-0')===before);
});
test('hover a chord',()=>{
  counts={}; fire(sheet,'pointermove'); console.log('hover',counts);
  assert.equal(counts['hs-rule'],1);assert.equal(counts['hs-ink']||0,0);
});
test('500 marks, one eraser miss',()=>{
  let samples=0;
  const path=[[1,9600]], some=path.some;
  path.some=function(...a){samples++;return some.apply(this,a);};
  C.get('chalk.rub').run(C.ctx(),{t:0,path,wide:.25,high:50});
  console.log('eraser samples',samples);assert.equal(samples,0);
});
test('ten saved checks',()=>{
  let hashes=0; const stringify=JSON.stringify;
  JSON.stringify=(...a)=>{hashes++;return stringify(...a);};
  try { for(let i=0;i<10;i++) assert(K.saved(M.song,0)); } finally {JSON.stringify=stringify;}
  console.log('saved JSON',hashes);assert.equal(hashes,0);
});
test('phone rail keeps the 44px target inside its own margin',()=>{
  assert(parseFloat(byClass('hs-note-rail').style.height)>=44);
  assert(parseFloat(byClass('hs-notes').style.left)>=44);
});
const pointer=(type,x=80,y=78)=>({type,clientX:x,clientY:y,pointerId:5,button:0,preventDefault:noop});
function ensurePump(){
  if(!M.song.tracks[0].stickies?.length)run('sticky.put',{id:'pump',bar:0,t:0});
}
test('capture rejected and lost before lift',()=>{
  ensurePump();
  const b=byKey('sticky-0');
  b.onpointerdown(pointer('pointerdown'));
  fire(b,'lostpointercapture');
  // Four bars fit the phone. Move one beat on the visible ruler.
  fire(win,'pointermove',{clientX:101});fire(win,'pointerup',{clientX:101});
  assert.equal(M.song.tracks[0].stickies[0].bar,.25);
});
test('lost capture before a resize still permits lift, cancellation rolls back',()=>{
  ensurePump();
  const n=()=>M.song.tracks[0].stickies[0];
  for(const end of ['pointercancel','pointerup']){
    const b=byKey('sticky-0');b.setPointerCapture=noop;
    b.onpointerdown(pointer('pointerdown',380));
    b.onlostpointercapture?.(pointer('lostpointercapture')); fire(b,'lostpointercapture');
    fire(win,'pointermove',{clientX:401});fire(win,end,{clientX:401});
    assert.equal(n().beats,end==='pointercancel'?4:5);
  }
  run('sticky.size',{i:0,t:0,beats:4});
});
test('a slide sends the last bend once per frame to its key and releases without centering',()=>{
  playing=false;
  const bends=[],on=[],off=[],{pitchBend,noteOn,noteOff}=M;
  M.pitchBend=(...a)=>bends.push(a);M.noteOn=(...a)=>on.push(a);M.noteOff=(...a)=>off.push(a);
  const at={clientX:300,clientY:365};
  try {
    fire(sheet,'pointerdown',at);
    const drag=clientY=>fire(win,'pointermove',{clientX:310,clientY});
    for(let y=364;y>=300;y--)drag(y);
    assert.equal(bends.length,0);frame(200);
    assert.equal(bends.length,1);assert(bends[0][1]>2);
    assert.equal(bends[0][2],on[0][1]);
    playing=true;drag(335);frame(220);frame(236);
    assert.equal(bends.length,2);assert(bends[1][1]<bends[0][1]);
    assert.equal(on.length,1);
    fire(win,'pointercancel');frame(252);
    assert.deepEqual(off,[on[0].slice(0,2)]);assert.equal(bends.length,2);
  } finally {
    fire(win,'pointercancel');Object.assign(M,{pitchBend,noteOn,noteOff});
  }
});
test('after a take the drawing is heard again',()=>{
  if(byClass('hw-board'))byKey('close-paper').onclick();
  frame(400);assert(A.audition.holds('chalk'));
  M.transport.rec=true;M.previewPattern(M.song);frame(416);
  assert(!A.audition.holds('chalk'),'not while recording');
  M.transport.rec=false;
  const {unheard}=M;M.unheard=()=>true;frame(424);
  assert(!A.audition.holds('chalk'),'not before the take has come');
  M.unheard=unheard;frame(432);
  assert(A.audition.holds('chalk'));
});
test('Space blur and a Paper tap with any tool',()=>{
  sheet.focus();fire(sheet,'keydown',{key:' '});fire(win,'blur');
  for(const key of '123456'){
    fire(sheet,'keydown',{key});
    fire(sheet,'pointerdown',{clientY:225});fire(win,'pointerup',{clientY:225});
    assert(byClass('hw-board'),key);byKey('close-paper').onclick();
  }
  fire(sheet,'keydown',{key:'1'});
});
test('Paper cancellation drops the interrupted stroke',()=>{
  const t=A.hand.boards(M.song)[0];
  option('paper'+t).onclick({currentTarget:option('paper'+t)});
  const board=byClass('hw-board'); assert(board); resize();
  board.setPointerCapture=noop;
  const before=M.songJSON();
  fire(board,'pointerdown',{isPrimary:true,pointerType:'touch'});
  fire(win,'pointercancel');fire(board,'pointercancel');
  assert.equal(M.songJSON(),before);
  byKey('close-paper').onclick();
  assert.equal(M.songJSON(),before);
});
test('canceled Paper erase leaves the writing in place',()=>{
  const t=A.hand.boards(M.song)[0];
  option('paper'+t).onclick({currentTarget:option('paper'+t)});
  const board=byClass('hw-board');resize();board.setPointerCapture=noop;
  const contact={isPrimary:true,pointerType:'touch',clientX:80,clientY:78};
  const count=()=>A.hand.board(M.song,t).strokes.length;
  fire(board,'pointerdown',contact);fire(win,'pointerup');fire(board,'pointerup');
  byKey('eraser').onclick();
  const before=count();
  for(const end of ['pointercancel','pointerup']){
    fire(board,'pointerdown',contact);fire(win,end);fire(board,end);
    if(end==='pointercancel') assert.equal(count(),before);
    else assert(count()<before,'lifting at the same point really erases');
  }
  byKey('close-paper').onclick();
});
test('a new song takes nothing from the Paper that was open',async()=>{
  const was=H.clone(M.song), t=A.hand.boards(M.song)[0];assert(t>=0);
  option('paper'+t).onclick({currentTarget:option('paper'+t)});
  const board=byClass('hw-board');resize();board.setPointerCapture=noop;
  const contact={isPrimary:true,pointerType:'touch',clientX:80,clientY:78};
  fire(board,'pointerdown',contact);fire(win,'pointerup');fire(board,'pointerup');
  await C.exec('song.init',{},{confirmed:true});
  assert.deepEqual(A.hand.boards(M.song),[]);
  assert(A.audition.holds('chalk'));
  window.S88Doc.load(was);
});
test('keyboard targets over the drawing',()=>{
  for(const k of ['chord-0','progressions','bar-0','paper-copy-'+A.hand.boards(M.song)[0],'paper-'+A.hand.boards(M.song)[0]])assert.equal(byKey(k)?.tagName,'BUTTON',k);
});
test('two amount changes in one popover',()=>{
  ensurePump();
  byKey('sticky-0').onclick({detail:0});
  const pop=menu[1][0], slider=pop.find(x=>x.dataset.k==='sticky-amount');
  for(const value of [81,80]){
    slider.onchange({target:{value}});
    assert.equal(M.song.tracks[0].stickies[0].amount,value);
    assert(menu && menu[1][0]===pop);
  }
});
test('focused note reads length and amount and can be deleted',()=>{
  ensurePump();
  const b=byKey('sticky-0');
  assert.match(b['aria-label'],/4 beats.*80%/);
  b.onkeydown({key:'Delete',preventDefault:noop,stopPropagation:noop});
  assert(!M.song.tracks[0].stickies);
});
test('arrow keys read the position',()=>{
  sheet.focus();fire(sheet,'keydown',{key:'ArrowRight'});
  assert.match(byClass('hw-read').textContent,/[A-G].*\d, bar 1, beat/i);
});
test('Canvas labels use the English catalog',()=>{
  const {t}=window.S88L10n;
  assert.match(t('chalk-new-tip'),/color/);
  assert.match(t('hand-about'),/colored/);
  assert.equal(t('sheet-rubber'),'Eraser');
  assert.equal(t('hand-erase'),'Eraser');
  assert.match(t('sheet-ends'),/Arrange/);
});
test('transition labels localize the engine mode',()=>{
  const sticky=window.S88HandSticky;
  assert.equal(sticky.modeName('VAPOUR'),'Vapor');
  assert.deepEqual(sticky.QUAL_GROUPS.map(q=>q[0]),['Triads','7ths','Complex']);
  assert.equal(sticky.txSpans({sections:[{bars:1}]})[0].name,'Section 1');
  for(const p of sticky.PROGRESSIONS) assert(!p.name.startsWith('sticky-'));
  for(const group of sticky.TX_GROUPS) for(const mode of group.modes) assert(!sticky.modeName(mode).startsWith('sticky-'));
});
test('chord and transition choices keep focus',()=>{
  for(const k of ['chord-0','transitions']){
    byKey(k).onclick({detail:0});
    const pop=menu[1][0], b=pop.querySelectorAll('button')[1];
    pop.prepend(h('button',{'data-k':'temporary'}));
    b.focus();b.onclick();
    assert.equal(document.activeElement,pop.querySelectorAll('button')[1]);
  }
});
test('moving a chalk and removing the track before it keeps the selection',()=>{
  const box=byClass('pl hw hs');
  run('track.move',{from:0,to:2});assert.equal(+box.dataset.track,2);
  run('track.remove',{t:1});assert.equal(+box.dataset.track,1);
  window.S88Doc.undo();window.S88Doc.undo();assert.equal(+box.dataset.track,0);
});
test('an open Paper follows its track and closes on removal',()=>{
  const t=A.hand.boards(M.song)[0];
  option('paper'+t).onclick({currentTarget:option('paper'+t)});
  run('track.move',{from:t,to:2});
  assert.equal(+byClass('pl hw hs-paper-card').dataset.track,2);
  run('track.remove',{t:2});
  assert(byClass('hs-paper-wrap').hidden);
});
test('duplicate chalk and follow the same track after a move and a deletion',()=>{
  run('sticky.put',{t:0,id:'pump',bar:2});
  run('track.lock',{t:0,to:'chord'});
  const tr=M.song.tracks[0];
  const chalk=byKey('in-hand');
  if(!byClass('hs-paper-wrap').hidden)byKey('close-paper').onclick();
  chalk.onclick({currentTarget:chalk});
  menu[1].find(i=>i.label==='Duplicate chalk').go();
  const copy=M.song.tracks[+byClass('pl hw hs').dataset.track];
  for(const k of ['patch','lock','stickies'])assert.deepEqual(copy[k],tr[k],k);
  assert.deepEqual(copy.chalk?.strokes||[],[]);
  const music=track=>track.patterns.map(p=>p.notes.map(({ink,...n})=>n));
  assert.deepEqual(music(copy),music(tr));
  assert(!copy.patterns.some(p=>p.chalk||p.notes.some(n=>n.ink)));
  const box=byClass('pl hw hs');
  assert.equal(+box.dataset.track,1);
  run('track.move',{from:1,to:3});assert.equal(+box.dataset.track,3);
  run('track.remove',{t:0});assert.equal(+box.dataset.track,2);
});

test('zoom out to reach a transition and extend the song on a phone',()=>{
  boardOption('zoom-fit').onclick();
  assert.equal(byKey('transition-0')?.tagName,'BUTTON');
  for(let i=0;i<4;i++)fire(sheet,'keydown',{key:'-'});
  const extend=byKey('add-bars'), bars=window.S88Edits.songBars(M.song);
  assert.equal(extend?.tagName,'BUTTON');
  extend.onclick({detail:0});assert.equal(window.S88Edits.songBars(M.song),bars+4);
});
test('drum margin is a named button and a pad is announced',()=>{
  run('chalk.new',{kind:'drums'});
  const t=M.song.tracks.length-1;
  run('chalk.draw',{t,strokes:[K.stroke(1,[[0,50,80]])]});
  option('chalk'+t).onclick({currentTarget:option('chalk'+t)});
  const pad=byKey('pad-0');assert.equal(pad?.tagName,'BUTTON');
  sheet.focus();fire(sheet,'keydown',{key:'ArrowRight'});
  assert(byClass('hw-read').textContent.includes(pad['aria-label']));
});
test('shortcuts from a drawing button',()=>{
  const box=byClass('pl hw hs'), b=byKey('bar-0');
  b.focus();fire(b,'keydown',{key:'e'});
  assert.equal(box.dataset.tool,'rubber');
  for(const key of '123456EV-=0[]') assert.equal(fire(byKey('in-hand'),'keydown',{key}),false,key);
  assert.equal(fire(b,'keydown',{key:' '}),true);
  assert.equal(fire(b,'keydown',{key:'Enter'}),true);
  const slider=byKey('in-hand');
  slider.closest=sel=>sel.includes('slider');
  try { assert(fire(slider,'keydown',{key:'1'})); } finally {delete slider.closest;}

});
test('opening Paper blocks background focus',()=>{
  run('hand.use',{preset:'chalk',fresh:true});
  const b=option('paper'+A.hand.boards(M.song)[0]);
  b.onclick({currentTarget:b});
  try {assert(sheet.inert);} finally {byKey('close-paper').onclick();}
});
test('undo duplicate returns to the source Paper',()=>{
  const t=A.hand.boards(M.song)[0],b=option('paper'+t);
  b.onclick({currentTarget:b});byKey('duplicate').onclick();
  assert.notEqual(+byClass('pl hw hs-paper-card').dataset.track,t);
  window.S88Doc.undo();
  assert.equal(+byClass('pl hw hs-paper-card')?.dataset.track,t);
  byKey('close-paper').onclick();
});
test('plain menu leaves the range arrows to the browser',async (t)=>{
  const mock=window.S88Plain;
  const style=globalThis.getComputedStyle;
  t.after(()=>{
    window.S88Plain=mock;
    if(style)globalThis.getComputedStyle=style;
    else Reflect.deleteProperty(globalThis,'getComputedStyle');
  });
  await import('../ui/kit/plain.js');
  const plain=globalThis.S88Plain;
  Object.assign(globalThis,{Node:El,innerHeight:800,innerWidth:390,getComputedStyle:()=>({scrollMarginTop:'8px',direction:'ltr'})});
  Object.assign(document,{body:el,querySelector:()=>el,createElement:tag=>h(tag)});
  const slider=h('input',{type:'range'}), other=h('button');
  slider.matches=sel=>sel.includes('input[type="range"]');
  const pop=plain.menu(sheet,[slider,other],{label:'Amount'});
  pop.querySelectorAll=()=>[other];
  pop.remove=()=>{pop.isConnected=false;};
  slider.focus();
  try {
    for(const key of ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']){
      assert(fire(pop,'keydown',{key}),key);
      assert.equal(document.activeElement,slider);
    }
  } finally { plain.closeMenu(); }
});
test('loading another song keeps Canvas playback and export together',()=>{
  window.S88Doc.load(H.clone(M.song));
  assert(M.previewing('chalk'));
  assert.deepEqual(A.audition.exportSong(),M.previewPattern(M.song));
});
test('hidden sheet keeps its audition',()=>{
  document.hidden=true;
  try {
    const expected=K.played(M.song);
    assert.equal(expected,M.song,'hidden Canvas plays the same document');
    assert.deepEqual(M.previewPattern(M.song).tracks,expected.tracks);
    assert(M.previewing('chalk'));
    assert.deepEqual(A.audition.exportSong().tracks,expected.tracks);
  } finally {document.hidden=false;}
});
test('fresh export has just the document tracks',async()=>{
  await C.exec('song.init',{},{confirmed:true});
  assert.deepEqual(A.audition.exportSong().tracks,M.song.tracks);
});
test('Canvas assigns an unused loop, changes the instrument and jumps to the exact Room figure',async()=>{
  playing=false;
  Sheet.stop();
  await C.exec('song.init',{},{confirmed:true});
  while(M.song.tracks.length>2)await C.exec('track.remove',{t:M.song.tracks.length-1},{confirmed:true});
  A.selectTrack(1);run('pattern.new',{});
  let bar=2,entered,card;
  globalThis.innerWidth=1440;
  Sheet.mount(el,{selectedTrack:()=>1,viewBar:()=>bar,setViewBar:v=>bar=v,
    enter:q=>entered=q,openCard:(...args)=>card=args});
  await new Promise(resolve=>setImmediate(resolve));resize();
  globalThis.innerWidth=390;resize();
  assert.ok(boardOption('sec-0'));
  assert.ok(!boardOption('sections'));
  assert.ok(!boardOption('sec-add'));
  boardOption('loop-more').onclick({currentTarget:boardOption('loop-more')});
  const add=menu[1].find(q=>q.label===window.S88L10n.t('sheet-loop-add'));
  assert(add && !add.check);
  globalThis.innerWidth=1440;resize();
  boardOption('pat-1').onclick();
  assert.equal(M.song.scenes[0].pats[1],1);
  boardOption('sec-add').onclick();boardOption('sec-1').onclick();
  assert.equal(bar,8);
  assert.equal(boardOption('sec-1')['aria-pressed'],'true');
  assert.equal(boardOption('sec-0')['aria-pressed'],'false');
  globalThis.innerWidth=390;resize();
  assert.ok(boardOption('loop-more')['aria-label'],'a phone names the folded loop menu');
  assert.ok(!boardOption('sec-0'));
  globalThis.innerWidth=1440;resize();
  const before=M.song.tracks[1].patch;
  byKey('in-hand').onclick();
  menu[1].find(q=>q?.label?.startsWith('Sound ·')).go();
  menu[1].find(x=>x.label===A.chalk.name('flute')).go();
  assert.notDeepEqual(M.song.tracks[1].patch,before);
  window.S88Doc.undo();
  assert.deepEqual(M.song.tracks[1].patch,before);
  run('stand.all',{});run('room.add',{kind:'pegwheel'});
  resize();
  const slot=A.tabletop().things.at(-1).slot;
  byKey('seq-slot:'+slot).onclick({detail:0});
  assert.deepEqual(entered,{id:'room',table:'@plate='+slot});
  run('room.add',{kind:'camera'});
  const camera=A.tabletop().things.at(-1).slot;
  boardOption('camera-'+camera).onclick();
  assert.deepEqual(entered,{id:'room',table:'@plate='+camera});
  run('insert.add',{t:1,type:'DELAYLAB'});
  boardOption('fx-1-0').onclick();
  assert.deepEqual(card,[1,'fx1.0']);
  run('track.add',{mode:4});
  const audio=M.song.tracks.length-1;
  A.selectTrack(audio);
  run('clip.add',{clip:{media:9001,at:16}});
  boardOption('clip-'+audio+'-0').onclick();
  assert.deepEqual(card,[audio,'clip'+audio+'.0',16]);
  boardOption('sec-0').onclick();
  run('room.add',{kind:'singer'});
  const singer=M.song.tracks.length-1;
  A.selectTrack(singer);
  run('note.add',{notes:[{s:0,n:60,l:6,v:95}]});
  run('words.flow',{text:'blue'});
  boardOption('words-'+singer).onclick();
  assert.deepEqual(card,[singer,'words',0,0]);
});
test('Room plus creates and assigns one loop with one undo',async()=>{
  await import('../ui/room/session.js');
  const stage=h('div'),r=window.S88RoomSession.make({stage,dock:h('div'),run:(id,a)=>C.exec(id,a),host:{selectedTrack:()=>1}});
  r.toggle();
  const d=window.S88Doc,n=d.history.length,was=M.song;
  stage.find(x=>x.class==='rs-pad rs-add-loop').onclick();
  assert.equal(d.history.length,n+1);
  assert.equal(M.song.tracks[0].patterns.length,was.tracks[0].patterns.length+1);
  d.undo();
  assert.deepEqual(M.song,was);
});

test('a Canvas request keeps the Arrange track through mount and back',async()=>{
  Sheet.stop();
  await C.exec('song.init',{},{confirmed:true});
  let selected=0;
  A.chalk.go={t:1,bar:0};
  Sheet.mount(el,{selectedTrack:()=>selected,changed:(/** @type {number} */ t)=>selected=t});
  assert.equal(+byClass('pl hw hs').dataset.track,1);
  assert.equal(selected,1);
  assert.equal(C.ctx().t,1);
  assert(!A.chalk.go);
  option('chalk0').onclick();
  Sheet.stop();
  assert.equal(selected,0);
  assert.equal(C.ctx().t,0);
});
test('picker and Shift-drag on a kick, endpoint edit and cancel',async()=>{
  Sheet.stop();
  await C.exec('song.init',{},{confirmed:true});
  run('chalk.new',{kind:'drums'});
  const t=M.song.tracks.length-1, doc=window.S88Doc;
  run('track.lock',{t,time:0});
  await import('../ui/lock-pick.js');
  playing=false;
  Sheet.mount(el,{selectedTrack:()=>t});
  await new Promise(resolve=>setImmediate(resolve));resize();
  const sheet=byClass('hs-sheet'), kick=byKey('pad-0');
  assert.match(kick.title,/kick/i);
  assert(parseFloat(kick.style.height)>=44);
  assert.equal(parseFloat(kick.style.top)+parseFloat(kick.style.height),480);
  const inMenu=(/** @type {string} */ k)=>inPopup(x=>x.dataset.k===k);
  byKey('lock-grid').onclick();
  assert.equal(inMenu('rh-pick-1/16')['aria-pressed'],'true');
  inMenu('rh-snap-full').onclick();
  assert.equal(M.song.tracks[t].lock.time,100);
  inMenu('rh-yours').onclick();
  assert(inMenu('rh-pick-euclid'));
  inMenu('rh-world').onclick();
  assert(inMenu('rh-pick-son-32'));
  inMenu('rh-straight').onclick();
  inMenu('rh-pick-1/4').onclick();
  assert(!menu);
  const before=M.song;
  const down=(x,shiftKey=false)=>fire(sheet,'pointerdown',{clientX:x,clientY:453,shiftKey});
  const move=(type,x,y=448)=>fire(win,type,{clientX:x,clientY:y});
  down(54,true);
  move('pointermove',120,120); frame(180);
  assert.equal(M.song,before);
  move('pointerup',390,100);
  const hits=()=>K.notes(M.song,t).map(q=>[q.pad,q.at]);
  assert.deepEqual(hits(),Array.from({length:16},(_,i)=>[0,i*4]));
  byKey('tool-straight').onclick();
  down(389); move('pointermove',245); move('pointercancel',245);
  assert.equal(hits().length,16);
  down(389); move('pointerup',222);
  assert.equal(hits().length,8);
  doc.undo(); assert.equal(hits().length,16);
  doc.undo(); assert.deepEqual(M.song,before);
  Sheet.stop();
});

test('Yours reopens the chosen snapshot and wheel, even after the source changes',async()=>{
  await C.exec('song.init',{},{confirmed:true});
  run('chalk.new',{kind:'melody'});
  const t=M.song.tracks.length-1;
  Sheet.mount(el,{selectedTrack:()=>t});
  await new Promise(resolve=>setImmediate(resolve)); resize();
  const open=()=>byKey('lock-grid').onclick();
  const pick=(/** @type {string} */ k)=>inPopup(x=>x.dataset.k==='rh-'+k);
  const pressed=(/** @type {string} */ k)=>assert.equal(pick(k)?.['aria-pressed'],'true',k);
  open(); pressed('hold');
  run('chalk.rhythm',{t,id:'euclid',k:5,n:8,turn:2});
  open(); pressed('yours'); pressed('pick-euclid');
  assert.equal(+inPopup(x=>x.type==='number').value,5);
  assert.equal(+inPopup(x=>x.class==='rg-wheel')['aria-valuenow'],2);
  inPopup(x=>x.type==='text').value='Five';
  pick('pick-euclid').onclick();
  open(); pressed('pick-saved-0');
  assert.equal(+inPopup(x=>x.type==='number').value,5);
  assert.equal(+inPopup(x=>x.class==='rg-wheel')['aria-valuenow'],2);
  assert.equal(pick('pick-euclid')['aria-pressed'],'false');
  run('chalk.rhythm',{t,id:'euclid',k:4,n:8,turn:3,keep:'Four'});
  open(); pressed('pick-saved-1'); pick('pick-saved-0').onclick();
  open(); pressed('pick-saved-0');
  run('chalk.line',{t,from:0,to:16,y:6000});
  run('chalk.rhythm',{t,source:t,clip:0});
  run('chalk.remove',{t});
  open(); pressed('yours'); pressed('pick-current');
  pick('pick-current').onclick();
  assert.equal(M.song.tracks[t].lock.rhythm.id,'source');
  run('chalk.rhythm',{t,id:'1/4',keep:'Quarters'});
  open(); pressed('yours'); pressed('pick-saved-2');
  Sheet.stop();
});

test('300 bars, 24 tracks and live transforms during playback: erase and move never edit or walk clips during contact',async()=>{
  Sheet.stop();
  await C.exec('song.init',{},{confirmed:true});
  const doc=window.S88Doc,s=H.clone(M.song);
  const notes=Array.from({length:64},(_,i)=>({s:i,n:60+i%5,l:1,v:90}));
  const tr=s.tracks[1];
  s.tracks=Array.from({length:24},(_,i)=>({...H.clone(tr),name:'Part '+i,mode:0,follow:'OFF',
    patterns:[{...tr.patterns[0],len:64,notes:H.clone(notes)}],cur:0}));
  s.scenes=s.scenes.map(sc=>({...sc,pats:s.tracks.map(()=>0)}));
  s.sections=Array.from({length:75},()=>({...s.sections[0],repeat:1,bars:4}));
  doc.load(s);
  const program={name:'First voice',rows:1,cols:1,cells:[{r:0,c:0,tile:'voice',params:{voice:1}}]};
  for (const t of [0,8,16,23]) {
    run('transform.apply',{t,p:0,program,live:true,separateVoices:false});
    assert(M.song.tracks[t].patterns[0].transform.live);
  }
  document.querySelector=()=>null;
  playing=true;step=0;
  Sheet.mount(el,{selectedTrack:()=>0});
  await new Promise(resolve=>setImmediate(resolve));resize();frame(0);
  const sheet=byClass('hs-sheet'), cells=window.S88Cells, old=cells.notes;
  assert.equal(K.board(M.song,0).strokes.length,4800);
  const before=M.song, history=doc.history.length;
  const times=[], virtualTimer=globalThis.setTimeout, virtualClock=globalThis.performance;
  try {
    for(const key of ['v','e']) {
      fire(sheet,'keydown',{key});
      assert.equal(byClass('pl hw hs').dataset.tool,key==='e'?'rubber':'select');
      if (key==='e') {
        byKey('tool-rubber').onclick();
        menu[1][0].find(b=>b.dataset.k==='rub-scope').onclick();
      }
      cells.notes=()=>assert.fail('walked clips under the pointer');
      fire(sheet,'pointerdown',{clientX:55,clientY:262});
      for(let i=1;i<121;i++) {
        const start=wall.now();
        fire(win,'pointermove',{clientX:55+2*i,clientY:262+Math.sin(i/4)*10});
        step+=.03;frame(i*16);
        times.push(wall.now()-start);
      }
      cells.notes=old;
      assert.equal(M.song,before);
      fire(win,key==='v'?'pointercancel':'pointerup');
    }
    console.log('Canvas contact + mocked frame, ms', {max:Math.max(...times),p95:times.sort((a,b)=>a-b)[228]});
    // The headless clock drains every zero-delay timer in a single tick.
    globalThis.setTimeout=realTimer; globalThis.performance=wall;
    const released=wall.now();
    let last=released, gap=0;
    for(let i=0;i<1000 && doc.history.length===history;i++) {
      await new Promise(r=>realTimer(r,2));
      const now=wall.now(); gap=Math.max(gap,now-last); last=now;
    }
    console.log('Canvas release to dispatch, ms', {total:last-released, longestPoll:gap});
    assert.equal(doc.history.length,history+1);
    assert(K.board(M.song,0).strokes.length<4800);
    assert(K.board(M.song,23).strokes.length<4800);
    doc.undo();assert.deepEqual(M.song,before);
    byKey('in-hand').onclick();
    const range=menu[1].find(e=>e?.class==='hs-bars');
    const [clear,from,,to]=range.children;
    from.value='9';to.value='16';from.oninput();
    assert.equal(clear.disabled,false);
    clear.onclick();
    assert.equal(menu,null);
    assert.equal(K.board(M.song,0).strokes.length,4800-128);
    assert.equal(K.board(M.song,1).strokes.length,4800);
    doc.undo();assert.deepEqual(M.song,before);
  } finally {
    globalThis.setTimeout=virtualTimer; globalThis.performance=virtualClock;
    cells.notes=old;
    Sheet.stop();
  }
});

for(const other of [false,true]) test('5. Drum figures follow '+(other?'the background kit strip':'only visible pads'),async()=>{
  Sheet.stop();
  playing=false;
  window.S88Doc.load(createRequire(import.meta.url)('../ui/songs/six-in-a-room.json'));
  run('stand.all');
  const grid=A.tabletop().things.find((/** @type {{kind:string}} */ o)=>o.kind==='drumgrid');
  const t=grid.seq.track;
  const show=()=>{roomDots.length=badges.length=0;resize();};
  async function mount(){
    Sheet.mount(el,{selectedTrack:()=>other?1-t:t});
    await new Promise(resolve=>setImmediate(resolve));
    show();
  }
  await mount();
  assert.equal(roomDots.length,0);
  const name=window.S88Tabletop.namesOf(A.tabletop()).get(grid.slot);
  assert.ok(!badges.some(s=>s.startsWith(name+' (')));
  Sheet.stop();
  run('seq.set',{slot:grid.slot,key:'dir',value:1});
  await mount();
  assert.equal(badges.filter(s=>s.startsWith(name+' (')).length,1);
  assert.ok(roomDots.length>0);
  if(other){
    assert.ok(roomDots.every(y=>y>=480-6-84 && y<=474),String(roomDots));
    assert.ok(new Set(roomDots).size>1);
  } else {
    fire(byClass('hs-sheet'),'wheel',{deltaY:-1500,deltaX:0});
    show();
    assert.equal(roomDots.length,0,String(roomDots));
  }
  Sheet.stop();
});

test('Room visits preserve the exact Gong hits, including the last rest',()=>{
  Sheet.stop();
  const doc=Reflect.get(window,"S88Doc");
  doc.load(createRequire(import.meta.url)('../ui/songs/river.json'));
  const pad=M.song.tracks[0].kit.findIndex((/** @type {{name:string}} */ p)=>p.name==='GONG');
  assert.ok(pad>=0);
  /** @typedef {{pad:number,at:number,len:number}} Mark */
  const gong=()=>K.board(M.song,0).list.flatMap((/** @type {{notes:Mark[]}} */ r)=>r.notes.filter(n=>n.pad===pad).map(n=>[n.at,n.len]));
  const before=gong();
  assert.deepEqual(before,[[64,1],[447,1],[1151,1],[1408,1],[1520,1]]);
  run('stand.all');
  assert.deepEqual(gong(),before);
  assert.equal(A.roomFigures(M.song).length,0);
  const grid=A.tabletop().things.find((/** @type {{kind:string}} */ o)=>o.kind==='drumgrid');
  run('seq.set',{slot:grid.slot,key:'dir',value:1});
  const figures=A.roomFigures(M.song);
  assert.equal(figures.length,1);
  const figure=figures[0], beats=M.song.sections.reduce((/** @type {number} */ sum,/** @type {{bars:number,repeat?:number}} */ s)=>sum+16*s.bars*(s.repeat||1),0);
  /** @typedef {{at:number,n:number,l:number}} Hit */
  const hits=Array.from(A.figureCycles(figure,0,beats)).flatMap(({off,cyc,hits})=>
    hits.filter((/** @type {Hit} */ h)=>h.at<cyc && M.padOf(M.song.tracks[0],h.n)===pad).map((/** @type {Hit} */ h)=>[off+h.at,h.l]));
  assert.deepEqual(hits,[[127,1],[384,1],[1088,1],[1439,1],[1487,1]]);
  assert.ok(beats>1488);
  doc.undo();
  assert.deepEqual(gong(),before);
});

test('genre drums · a touch arch reaches the full dynamic range without scrolling to the last pad',async()=>{
  Sheet.stop();
  C.get('band.newSong');
  await M.band.ready;
  const drawers=Reflect.get(window,'S88Drawers'),doc=Reflect.get(window,'S88Doc');
  await drawers.ready('genres');
  doc.load(await A.bandMake('ACID HOUSE',88,true));
  const before=M.song,t=before.band.members[0];
  Sheet.mount(el,{selectedTrack:()=>t});
  await new Promise(resolve=>setImmediate(resolve));resize();
  const surface=byClass('hs-sheet');
  const off=C.hand.put('canvas-arch',{
    box:()=>({x:0,y:0,w:390,h:480}),point:(/** @type {{x:number,y:number}} */ p)=>p,
    down:(/** @type {PointerEvent} */ e)=>fire(surface,'pointerdown',e),
    move:(/** @type {PointerEvent} */ e)=>{fire(win,'pointermove',e);frame(190);},
    up:(/** @type {PointerEvent} */ e)=>fire(win,'pointerup',e)
  });
  try {
    const gesture=C.hand.drag('canvas-arch',{x:55,y:466},{x:380,y:466},{touch:true},[{x:185,y:65},{x:240,y:65}]);
    assert.deepEqual(gesture.did,['chalk.draw']);
    const mark=K.board(M.song,t).list.find((/** @type {StageStroke} */ r)=>r.q.lock?.rhythm?.id==='genre');
    const strengths=K.points(mark.q).map((/** @type {[number,number]} */ p)=>p[1]);
    const top=(M.padsOf(before.tracks[t])-1)*100+50;
    assert(Math.max(...strengths)>top*.93);
    assert(strengths[0]<top*.1 && strengths.at(-1)<top*.1);
    assert(new Set(mark.notes.map((/** @type {StageStrokeNote} */ n)=>n.pad)).size>=3);
    doc.undo();
    assert.deepEqual(M.song,before);
  } finally {off();Sheet.stop();}
});
