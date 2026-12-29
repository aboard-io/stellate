// SPDX-License-Identifier: MIT
// Run the assembled scripts with the same small DOM as the app board test.
// Deliberately no layout, timers or native web view here.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {Node} from '../tests/lab-dom.mjs';
const base = process.argv[2];
let tested = 0;
for (const {id,insert} of JSON.parse(fs.readFileSync(new URL('catalog.json',import.meta.url))).plugins) {
  if (!insert || !fs.existsSync(base+'/'+id)) continue;
  ++tested;
  const read = name => fs.readFileSync(base+'/'+id+'/'+name,'utf8');
  const node = t => new Node(t);
  const ids = Object.fromEntries(['head','face','foot'].map(id=>[id,node('div')]));
  const doc = {body:node('body'), documentElement:node('html'), addEventListener(){},createElement:node,
    createElementNS:(_,t)=>node(t),getElementById:id=>ids[id],querySelector:()=>({after(){}}),querySelectorAll:()=>[]};
  const observed = [];
  class Observer {pause(){} observe(){} disconnect(){} unobserve(){}}
  const load=[],frames=[];
  Node.prototype.closest = function(){return null;};
  const w = vm.createContext({document:doc,performance,console,URLSearchParams,URL,Response,TextEncoder,TextDecoder,structuredClone,
    innerWidth:1060,innerHeight:800,navigator:{language:'en'},location:{href:'https://page/plugin.html'},
    fetch:async f=>new Response(f==='bank.txt'?read(f):''),Animation:Observer,KeyframeEffect:Observer,MutationObserver:Observer,ResizeObserver:class {
      constructor(f){this.resize=f;}
      observe(e){if(e.classList.contains('fs')) observed.push(()=>{
        Object.assign(e,{clientWidth:900,clientHeight:224,isConnected:true});
        this.resize([{target:e,contentRect:{width:900,height:224}}]);
      });}
    },
    IntersectionObserver:class {
      constructor(f){ this.visible=f; }
      observe(e){if(e.classList.contains('fs')) observed.push(()=>this.visible([{target:e,isIntersecting:true}]));}
    },addEventListener:(name,f)=>{if(name==='load')load.push(f);},
    removeEventListener(){},requestAnimationFrame(f){return frames.push(f);},matchMedia:()=>({addEventListener(){}}),
    setTimeout(){},setInterval(){},clearTimeout(){},clearInterval(){},queueMicrotask});
  w.window=w; w.self=w;
  for(const [,name] of read('page/plugin.html').matchAll(/<script src="([^"]+)"/g))
    vm.runInContext(read('page/'+name),w,{filename:name});
  for(const go of load) await go();
  frames.length=0;
  observed.forEach(go=>go());
  frames.splice(0).forEach(f=>f(performance.now()));
  assert(ids.face.querySelector('.fs-art').innerHTML.includes('<svg'));
  assert(w.S88Ready && ids.face.querySelector('.lab'));
  for(let i=1;i<w.S88Plugin.presets.length;i++){
    await w.S88Page.pick(i);
    w.S88Face.tick();
  }
  const page = w.S88Page, V = w.S88PluginMoves;
  for (const [i,q] of page.about.params.entries()) {
    const value = V.snap(q,(i * .37 + .13) % 1);
    page.p[i] = value;
    w.S88Face.moved(i,false);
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
assert(tested,'No Lab pages found');
