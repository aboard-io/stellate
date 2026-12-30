// SPDX-License-Identifier: MIT
// Run the assembled scripts with the same small DOM as the app board test.
// Deliberately no layout, timers or native web view here.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {Node} from '../tests/lab-dom.mjs';
const [base,...only] = process.argv.slice(2);
/** @typedef {(event:object)=>void} Handler */
/** @typedef {{S88Page:PlugOpenPage,S88Plugin:PlugMeta,S88PluginFiles:Record<string,string>,S88Ready:boolean,S88Errors:string[],S88L10n:PlugWindow['S88L10n'],S88Face:{mount():void,tick():void,moved(i:number,mine:boolean):void,measured(row:Partial<PlugLook>):void},S88PluginMoves:PlugMoves,S88PluginSong:PlugWindow['S88PluginSong'],S88App:PlugWindow['S88App'],S88Doc:PlugDoc,S88FxShapes:{insertRow(p:object):number[]},S88WestDistributor:{mount(container:object):void},S88C:{get(id:string):{run:object,gen(c:object,f:()=>number):object},ctx():object,exec(id:string,args?:object):boolean}}} PageContext */
/** @param {unknown} w @returns {asserts w is PageContext} */
function checkPage(w) {
  assert(w && typeof w==='object' && 'S88Face' in w && 'S88Page' in w && 'S88Plugin' in w);
}
/** @param {Node|undefined} node @returns {asserts node is Node & {show():void,hidden:boolean}} */
function checkControl(node) { assert(node && 'show' in node && 'hidden' in node); }
let tested = 0;
for (const {id,insert,kind,size} of JSON.parse(fs.readFileSync(new URL('catalog.json',import.meta.url),'utf8')).plugins) {
  if (only.length ? !only.includes(id) : !fs.existsSync(base+'/'+id)) continue;
  ++tested;
  const read = (/** @type {string} */ name) => fs.readFileSync(base+'/'+id+'/'+name,'utf8');

  class Control extends Node {
    get hidden() { return this.hasAttribute("hidden"); }
    set hidden(on) { this.toggleAttribute("hidden",on); }
    addEventListener(/** @type {string} */ name,/** @type {Handler} */ fn) { (this.events[name]??=[]).push(fn); super.addEventListener(name,fn); }
    removeEventListener(/** @type {string} */ name,/** @type {Handler} */ fn) { this.events[name]=(this.events[name]||[]).filter(f=>f!==fn); }
    focus() { doc.activeElement=this; }
    getBoundingClientRect() { return {width:200,height:30}; }
    /** @returns {Control|null} */
    closest() { return null; }
  }
  const node = (/** @type {string} */ t) => new Control(t);
  const ids = {head:node('div'),face:node('div'),foot:node('div')};
  const doc = {activeElement:node("body"),body:node('body'), documentElement:node('html'), addEventListener(){},createElement:node,
    createElementNS:(/** @type {string} */ _,/** @type {string} */ t)=>node(t),getElementById:(/** @type {keyof typeof ids} */ id)=>ids[id],querySelector:()=>({after(){}}),querySelectorAll:/** @returns {Node[]} */ (/** @type {string} */ _q)=>[]};
  /** @type {(()=>void)[]} */
  const observed = [];
  class Observer {pause(){} observe(){} disconnect(){} unobserve(){}}
  /** @type {(()=>void)[]} */
  const load=[];
  /** @type {((now:number)=>void)[]} */
  const frames=[];
  /** @type {Record<string,Handler[]>} */
  const events={};
  let time=100;
  const w = vm.createContext({document:doc,performance:{now:()=>time},console,btoa,atob,URLSearchParams,URL,Response,TextEncoder,TextDecoder,structuredClone,
    innerWidth:size[0],innerHeight:size[1],navigator:{language:'en'},location:{href:'https://page/plugin.html'},
    fetch:async (/** @type {string} */ f)=>new Response(f==='bank.txt'?read(f):''),Animation:Observer,KeyframeEffect:Observer,MutationObserver:Observer,ResizeObserver:class {
      constructor(/** @type {(entries:object[])=>void} */ f){this.resize=f;}
      observe(/** @type {Node} */ e){if(e.classList.contains('fs')) observed.push(()=>{
        Object.assign(e,{clientWidth:900,clientHeight:224,isConnected:true});
        this.resize([{target:e,contentRect:{width:900,height:224}}]);
      });}
    },
    IntersectionObserver:class {
      constructor(/** @type {(entries:object[])=>void} */ f){ this.visible=f; }
      observe(/** @type {Node} */ e){if(e.classList.contains('fs')) observed.push(()=>this.visible([{target:e,isIntersecting:true}]));}
    },addEventListener:(/** @type {string} */ name,/** @type {Handler & (()=>void)} */ f)=>{if(name==='load')load.push(f); else (events[name]??=[]).push(f);},
    removeEventListener(){},requestAnimationFrame(/** @type {(now:number)=>void} */ f){return frames.push(f);},matchMedia:()=>({addEventListener(){}}),
    setTimeout(){},setInterval(){},clearTimeout(){},clearInterval(){},queueMicrotask});
  w.window=w; w.self=w;
  for(const [,name] of read('page/plugin.html').matchAll(/<script src="([^"]+)"/g))
    vm.runInContext(read('page/'+name),w,{filename:String(name)});
  checkPage(w);
  // Execute every script in order. A syntax-only check missed collisions
  // and missing command registration hooks before the first frame.
  assert(w.S88Face?.mount,id);
  assert.deepEqual([...w.S88L10n.missing.keys()],[],id);
  if (kind === 'rack' || kind === 'drums') assert(w.S88C.get('rack.param').run,id);
  if (kind==='west') {
    const page=w.S88Page, bank=JSON.parse(read('bank.txt').split('\n')[1] || '');
    /** @type {unknown[][]} */
    const calls=[];
    Object.assign(page,bank,{native:true,changes:2,async ask(/** @type {unknown[]} */ ...args) {
      calls.push(args);
      if (args[0]==='wdGetState') return JSON.stringify(bank.song);
      return undefined;
    }});
    const paper=node('div'),sheet=node('div'),svg=node('svg'),knob=node('g');
    sheet.className='wd-sheet';
    svg.className='wd-svg';
    paper.append(sheet,svg);
    const container={firstElementChild:paper,innerHTML:''};
    w.S88WestDistributor.mount(container);
    assert(container.innerHTML.includes('data-wd-knob="dist:0"'));
    await Promise.resolve();
    knob.dataset.wdKnob='dist:0';
    knob.closest=()=>knob;
    const down=Reflect.get(svg,'onpointerdown'); assert(typeof down==='function'); down.call(svg,{pointerId:1,target:knob,clientY:40,preventDefault(){}});
    for(const fn of events.pointermove || []) fn({pointerId:1,clientY:80});
    await Promise.resolve();
    const change=calls.find(([cmd])=>cmd==='wdSetState');
    assert(change && change[2]===2 && change[3]==='2','West drag should report only knob 2 in preset generation 2, got '+JSON.stringify(calls));
    assert.deepEqual([...w.S88L10n.missing.keys()],[]);
  }
  if (id==='orrery' || id==='field-case') {
    const page=w.S88Page, bank=JSON.parse(read('bank.txt').split('\n')[1] || '');
    Object.assign(page,bank);
    w.S88PluginSong.open(page);
    const command = w.S88C.get('rack.param'), ctx = w.S88C.ctx();
    const args = command.gen(ctx,()=>.32);
    assert(args && w.S88C.exec('rack.param',args), id+' '+w.S88App.rackError);
    assert.equal(w.S88Doc.history.length,1,id);
    assert(w.S88C.exec('edit.undo'));
  }
  assert.equal(w.S88PluginFiles['faults.json'],'{}',id+' needs the fault dictionary');
  if (!insert && kind !== 'model') continue;
  const checkedPage = w.S88Page;
  function drag() {
    const slider = ids.face.querySelector('.rg');
    assert(slider && slider.getAttribute('role')==='slider',id);
    const before = checkedPage.p.slice();
    const pointer = (/** @type {string} */ type, /** @type {number} */ x) => {
      const e={type,target:slider,currentTarget:slider,pointerId:1,pointerType:'mouse',
        clientX:x,clientY:slider.getAttribute('aria-orientation')==='vertical' ? 110-x : 10,button:0,preventDefault(){},stopPropagation(){}};
      for(const listener of events[type]||[]) listener(e);
      for(const listener of slider.events[type]||[]) listener(e);
    };
    pointer('pointerdown',100);
    const end = slider.share>.5 ? 60 : 140;
    pointer('pointermove',end);
    pointer('pointerup',end);
    assert.notDeepEqual(before,checkedPage.p,id+' did not respond to a drag');
  }
  for(const go of load) await go();
  if (!insert) {
    assert(w.S88Ready && ids.face.querySelector('.sets'),id);
    const pictures=ids.face.querySelectorAll('.mp');
    assert.equal(pictures.length,2,id);
    for (const svg of pictures) Object.assign(svg,{clientWidth:480,clientHeight:280});
    doc.querySelectorAll = q => q==='svg[data-mp]' ? pictures : [];
    w.S88Face.tick();
    for (const svg of pictures) assert(svg.innerHTML?.includes('<path'),id);
    await w.S88Page.pick(1);
    drag();
    const page=w.S88Page;
    page.about.params.forEach((q,i)=>{
      page.p[i]=w.S88PluginMoves.snap(q,(i*.37+.13)%1);
      w.S88Face.moved(i,false);
    });
    assert.equal(page.turned(page.song,.5).length,0,id+' did not follow the host');
    assert.deepEqual([...w.S88L10n.missing.keys()],[],id);
    continue;
  }
  frames.length=0;
  observed.forEach(go=>go());
  const frame = () => frames.splice(0).forEach(f=>f(time));
  frame();
  assert(ids.face.querySelector('.fs-art')?.innerHTML.includes('<svg'));
  assert(w.S88Ready && ids.face.querySelector('.lab'));
  const flow=ids.face.querySelector('.lab-flow'); assert(flow);
  for (const slider of flow.querySelectorAll('.rg')) {
    const name=slider.getAttribute('aria-label');
    assert(name && slider.tabIndex===0 && slider.title.includes(name),id+' '+name);
    if (id==='pitch-lab' || id==='beat-lab') assert.doesNotMatch(name,/ \d+$/,id+' '+name);
    if (id==='mod-lab' && name==='Phase') assert.equal(slider.querySelector('output')?.textContent,'180°');
  }
  if (id==='beat-lab') assert.equal(ids.face.querySelector('.lab-models')?.getAttribute('aria-label'),'Part 1');
  const warning = ids.face.querySelector('.ff-warn'), picture=ids.face.querySelector('.fs');
  assert(warning && 'hidden' in warning); checkControl(picture);
  time+=400;
  picture.show();
  assert(warning.hidden,id+' warns while stopped');
  if (id==='fuzz-lab') {
    for (let blocks=1;blocks<8;blocks++) {
      time+=100;
      w.S88Face.measured({blocks});
      picture.show();
    }
    assert(!warning.hidden && warning.textContent.includes('Live meter unavailable'),warning.textContent);
    time+=500;
    picture.show();
    assert(warning.hidden);
  }
  for(let i=1;i<w.S88Plugin.presets.length;i++){
    await w.S88Page.pick(i);
    w.S88Face.tick();
    if (i===1) drag();
  }
  const page = w.S88Page, V = w.S88PluginMoves;
  for (const [i,q] of page.about.params.entries()) {
    const value = V.snap(q,(i * .37 + .13) % 1);
    page.p[i] = value;
    w.S88Face.moved(i,false);
    assert(q.sets[0]);
    assert(Math.abs(V.stands(q,page.song,q.sets[0]) - value) < 1e-6,q.name);
  }
  const slot = page.song.tracks[0].inserts[0];
  const row = [0,0,slot.mix,...slot.p,...Array(16).fill(0)];
  w.S88Face.measured({row,rate:48000,bpm:127,bar:14,playing:true,pos:3,hears:page.about.keyed});
  assert.equal(w.S88FxShapes.insertRow({t:0,slot:0}),row);
  assert.equal(page.song.meter.num/page.song.meter.den,7/8);
  w.S88Face.tick();
  assert.deepEqual([...w.S88L10n.missing.keys()],[]);
  assert.deepEqual([...w.S88Errors],[]);
  console.log(id,w.S88Plugin.presets.length);
}
assert(tested,'No pages found');
console.log(tested,'assembled script sets checked');
