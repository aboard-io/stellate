// SPDX-License-Identifier: MIT
// Run the assembled scripts with the same small DOM as the app board test.
// Deliberately no layout, timers or native web view here.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {Node} from '../tests/lab-dom.mjs';
const [base,...only] = process.argv.slice(2);
/** @typedef {(event:object)=>void} Handler */
/** @typedef {Window & PlugWindow & {S88FxShapes:{insertRow(p:object):number[]}}} PageContext */
/** @param {unknown} w @returns {asserts w is PageContext} */
function checkPage(w) {
  assert(w && typeof w==='object' && 'S88Face' in w && 'S88Page' in w && 'S88Plugin' in w);
}
/** @param {Node|undefined} node @returns {asserts node is Node & {show():void,hidden:boolean}} */
function checkControl(node) { assert(node && 'show' in node && 'hidden' in node); }
let tested = 0;
/** @type {{plugins:PluginEntry[]}} */
const catalog=JSON.parse(fs.readFileSync(new URL('catalog.json',import.meta.url),'utf8'));
for (const {id,name,kind,size} of catalog.plugins) {
  if (only.length && !only.includes(id)) continue;
  ++tested;
  const read = (/** @type {string} */ name) => fs.readFileSync(base+'/'+id+'/'+name,'utf8');

  class Control extends Node {
    value='';
    get firstElementChild(){return this.children.find(x=>x instanceof Node);}
    setPointerCapture(){}
    releasePointerCapture(){}
    querySelectorAll(/** @type {string} */ q) {
      const data=/^\[data-(\w+)="([^"]+)"\]$/.exec(q);
      if(data) return super.querySelectorAll('*').filter(x=>x.dataset[String(data[1])]===data[2]);
      return super.querySelectorAll(q);
    }
    getScreenCTM(){return null;}
    getContext(){return null;} // (no WebGL here: a page that draws in 3D says so, and its controls work)
    matches(){return false;}
    add(/** @type {Control} */ option) { this.append(option); }
    get parentNode(){return this.parentElement;}
    get hidden() { return this.hasAttribute("hidden"); }
    set hidden(on) { this.toggleAttribute("hidden",on); }
    addEventListener(/** @type {string} */ name,/** @type {Handler} */ fn) { (this.events[name]??=[]).push(fn); super.addEventListener(name,fn); }
    removeEventListener(/** @type {string} */ name,/** @type {Handler} */ fn) { this.events[name]=(this.events[name]||[]).filter(f=>f!==fn); }
    focus() { doc.activeElement=this; }
    getBoundingClientRect() { return {left:0,top:0,width:200,height:30}; }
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
  /** @type {PlugBank[]} */
  const bank=read('bank.txt').trim().split('\n').map(line=>JSON.parse(line));
  /** @type {PlugMessage[]} */
  const messages=[];
  /** @type {number[]} */
  let host=[];
  let program=0, changes=0;
  function pick(/** @type {number} */ i) {
    const row=bank[i];
    assert(row,id);
    program=i;
    host=row.p.slice();
    ++changes;
  }
  pick(0);
  async function postMessage(/** @type {PlugMessage} */ message) {
    const [cmd,a,b,c]=message;
    const row=bank[program];
    assert(row);
    if(cmd==='preset') pick(Number(a));
    if(cmd==='open') return {program,changes,p:host.slice(),song:JSON.stringify(row.song),
      doc:JSON.stringify(row.doc),map:JSON.stringify(row.map)};
    if(cmd==='look') return {program,changes,p:host.slice(),loud:0,hold:false};
    if(cmd==='turn') {
      assert.equal(c,changes,id+' stale turn');
      host[Number(a)]=Number(b);
    }
    if(cmd==='change') {
      assert.equal(a,changes,id+' stale edit');
      for(const [k,x] of JSON.parse(String(message[5]||'[]'))) host[k]=x;
    }
    messages.push(message);
    return true;
  }
  /** @type {(()=>void)[]} */
  const pending=[];
  /** @type {(()=>Promise<void>)[]} */
  const polls=[];

  const w = vm.createContext({document:doc,Element:Control,HTMLElement:Control,Node,performance:{now:()=>time},
    console,btoa,atob,URLSearchParams,URL,Response,TextEncoder,TextDecoder,structuredClone,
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
    webkit:{messageHandlers:{s88:{postMessage}}},
    setTimeout(/** @type {()=>void} */ f,ms=0){if(!ms) pending.push(f);},
    setInterval(/** @type {()=>Promise<void>} */ f,ms=0){if(ms===33) polls.push(f);},
    clearTimeout(){},clearInterval(){},queueMicrotask,
    Option:class extends Control {
      constructor(text='',value=text){super('option'); this.textContent=text; Object.assign(this,{value});}
    }});
  w.localStorage={getItem:()=>"panel"}; w.window=w; w.self=w;
  for(const [,name] of read('page/plugin.html').matchAll(/<script src="([^"]+)"/g))
    vm.runInContext(read('page/'+name),w,{filename:String(name)});
  checkPage(w);
  // Execute every script in order. A syntax-only check missed collisions
  // and missing command registration hooks before the first frame.
  assert(w.S88Face?.mount,id);
  assert.deepEqual([...w.S88L10n.missing.keys()],[],id);
  assert.equal(w.S88PluginFiles['faults.json'],'{}',id+' needs the fault dictionary');
  for(const go of load) await go();
  assert(w.S88Ready,id);
  const face=ids.face;
  assert.equal(ids.head.querySelector('h1')?.textContent,name);
  const page=w.S88Page, meta=w.S88Plugin;
  assert.equal(meta.id,id);
  assert.equal(bank.length,meta.presets.length);
  assert(bank.length>1 && polls.length);
  /** @param {Node} slider */
  function drag(slider) {
    const label=slider.getAttribute('aria-label');
    assert(label,id);
    const range=slider.tag==='input';
    const index=Reflect.get(range?slider.parentElement||slider:slider,'param');
    const before=page.p.slice(), old=JSON.stringify(page.doc);
    const song=range && !Number.isInteger(index)?JSON.stringify(page.song):'';
    const high=range ? Number(Reflect.get(slider,'value'))>500 : slider.share>.5;
    const end=high?-160:160;
    messages.length=0;
    const pointer=(/** @type {string} */ type,delta=0)=>{
      const e={type,target:slider,currentTarget:slider,pointerId:1,pointerType:'mouse',
        clientX:100+delta,clientY:15-delta,button:0,preventDefault(){},stopPropagation(){}};
      for(const listener of events[type]||[]) listener(e);
      for(const listener of slider.events[type]||[]) listener(e);
    };
    pointer('pointerdown');
    pointer('pointermove',end);
    if(range) {
      Reflect.set(slider,'value',high?'0':'1000');
      Reflect.get(slider,'oninput')();
      Reflect.get(slider,'onchange')?.();
    }
    pointer('pointerup',end);
    pending.splice(0).forEach(f=>f());
    const tag=id+' '+program+' '+label;
    if(Number.isInteger(index)) {
      assert.notEqual(before[index],page.p[index],tag);
      assert.equal(page.p[index],host[index],tag);
      assert(messages.some(([cmd,k,x,c])=>cmd==='turn' && k===index && x===page.p[index] && c===changes),tag);
      const grips=messages.filter(([cmd,k])=>cmd==='grip' && k===index);
      assert.deepEqual(grips.map(m=>m[2]),[1,0],tag);
    } else {
      assert(messages.some(([cmd,a,,c])=>cmd==='change'?a===changes:cmd==='turn' && c===changes),tag);
      if(song) {
        const after=JSON.stringify(page.song);
        assert.notEqual(after,song,tag);
        assert(messages.some(([cmd,,,data])=>cmd==='change' && data===after),tag);
      } else {
        assert(old!==JSON.stringify(page.doc) || before.some((v,i)=>v!==page.p[i]),tag);
        assert.deepEqual([...page.p],host,tag);
      }
    }
  }
  const loop=id==='loop-lab', grid=id==='effects-grid';
  if(loop) {
    frames.length=0;
    observed.forEach(go=>go());
    frames.splice(0).forEach(f=>f(time));
    assert(face.querySelector('.fs-art')?.innerHTML.includes('<svg'));
    assert(face.querySelector('.lab'));
    const warning=face.querySelector('.ff-warn'), picture=face.querySelector('.fs');
    assert(warning && 'hidden' in warning);
    checkControl(picture);
    time+=400;
    picture.show();
    assert(warning.hidden,id+' warns while stopped');
  }
  for(let i=0;i<bank.length;++i) {
    if(i) await page.pick(i);
    assert.equal(page.program,i,id);
    assert.equal(ids.head.querySelector('.which')?.textContent,meta.presets[i],id);
    assert.deepEqual([...page.p],host,id);
    await w.S88Face.tick?.(time);
    const strip=face.querySelector('.strip');
    if(grid) {
      // the board has each effect of the preset in its place, with its picture, and follows the host's parameters
      const list=page.song.tracks[0].inserts, tiles=()=>face.querySelectorAll('.lg-open').length;
      assert.equal(tiles(),list.length,id+' '+i);
      assert.equal(face.querySelectorAll('.lg-open').filter(e=>e.querySelector('.fs')).length,list.length,id+' picture '+i);
      const on=list.map(x=>x.on);
      messages.length=0;
      host=page.p.map(v=>v>.5?0:1);
      time+=500;
      for(const poll of polls) await poll();
      await w.S88Face.tick?.(time);
      assert.deepEqual([...page.p],host);
      assert.deepEqual(list.map(x=>x.on),on.map(x=>x?0:1),id+' follows the host '+i);
      assert(list.every(x=>x.mix===100*Number(host[(x.slotId??0)*9])),id+' mix '+i);
      assert.equal(tiles(),list.length,id+' '+i);
      assert(!messages.some(([cmd])=>cmd==='turn'||cmd==='change'),id);
    } else if(kind==='track') {
      assert(strip && (id==='clockwork' || face.querySelector('.sound-art')),id);
      if(id==='model') {
        // The whole instrument stands in the panel: a picture that is in this bundle.
        const image=face.querySelector('.sound-art')?.querySelector('img');
        const src=String(image?.getAttribute('src') || Reflect.get(image||{},'src') || '');
        assert(src && fs.existsSync(`${base}/${id}/page/${src.replaceAll('/','__')}`),
          `${meta.presets[i]} has no picture: ${src || 'none'}`);
      }
      const compact=strip.querySelectorAll('.rg');
      const ranges=face.querySelectorAll('input').filter(e=>Reflect.get(e,'type')==='range');
      if(id==='clockwork') assert.equal(compact.length,2,id);
      else assert.equal(compact.length,8,id);
      const sliders=[...compact,...ranges];
      assert(sliders.length,id);
      for(const slider of sliders) drag(slider);
      messages.length=0;
      host=page.p.map(v=>v>.5?0:1);
      time+=500;
      for(const poll of polls) await poll();
      assert.deepEqual([...page.p],host);
      for(const slider of sliders) {
        const range=slider.tag==='input';
        const k=Reflect.get(range?slider.parentElement||slider:slider,'param');
        if(!Number.isInteger(k)) continue;
        const actual=range?Number(Reflect.get(slider,'value'))/1000:slider.share;
        assert(Math.abs(actual-Number(host[k]))<1e-5,id+' '+i+' '+k+' '+actual);
        assert(slider.getAttribute('aria-valuetext'),id+' '+i+' '+k);
      }
      assert(!messages.some(([cmd])=>cmd==='turn'||cmd==='change'),id);
    } else {
      const sliders=face.querySelectorAll('.rg');
      assert(sliders.length,id);
      for(const slider of sliders) {
        const label=slider.getAttribute('aria-label');
        assert(label && slider.tabIndex===0 && slider.title.includes(label),id+' '+label);
        drag(slider);
      }
    }
  }
  if(loop || kind==='drone') {
    const V=w.S88PluginMoves;
    host=Array.from(meta.params,(q,i)=>V.snap(q,(i*.37+.13)%1));
    time+=500;
    messages.length=0;
    for(const poll of polls) await poll();
    assert(page.p.every((v,i)=>Math.abs(v-Number(host[i]))<1e-6),id);
    assert(!messages.some(([cmd])=>cmd==='turn'||cmd==='change'),id);
    await w.S88Face.tick?.(time);
    if(loop) {
      for(const [i,q] of meta.params.entries()) {
        assert(q.sets[0]);
        assert(Math.abs(V.stands(q,page.song,q.sets[0])-Number(host[i]))<1e-6,q.name);
      }
      const slot=page.song.tracks[0].inserts[0];
      assert(slot);
      const row=[0,0,slot.mix,...slot.p,...Array(16).fill(0)];
      w.S88Face.measured?.({row,rate:48000,bpm:127,bar:14,playing:true,pos:3,hears:meta.keyed,
        p:host,program,changes,hold:false,loud:0});
      assert.equal(w.S88FxShapes.insertRow({t:0,slot:0}),row);
      assert.equal(page.song.meter.num/page.song.meter.den,7/8);
      await w.S88Face.tick?.(time);
    } else {
      const song=V.put(page.song,...w.S88DroneVoices.told(page.doc)[0]);
      assert.deepEqual([...page.turned(song,.5)],[],id);
    }
  }
  await w.S88Faults.ready();
  assert.deepEqual([...w.S88Faults.list],[],id);
  assert.deepEqual([...w.S88L10n.missing.keys()],[],id);
  assert.deepEqual([...w.S88Errors],[],id);
  console.log(id,bank.length,'presets checked');
}
assert.equal(tested,only.length?new Set(only).size:catalog.plugins.length);
assert(tested);
