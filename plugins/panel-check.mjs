// Load the actual bundled modules in script order. The test DOM supplies
// elements, host time and the window, without a renderer or browser process.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {Node} from '../tests/lab-dom.mjs';
import {INSTRUMENT_FAMILIES} from '../kits/instrument-kit/spec.mjs';
class Element extends Node {
  value='';
  /** @param {string} key @param {(e:object)=>void} fn */
  addEventListener(key,fn) {
    const old=Reflect.get(this,'on'+key);
    super.addEventListener(key,e=>{if(typeof old==='function') old(e);fn(e);});
  }
  focus(){}
  showModal(){this.setAttribute('open','');}
  close(){this.remove();}
  get isConnected(){return !!this.parentElement;}
}
const root=process.argv[2];
for(const id of INSTRUMENT_FAMILIES) {
  const dir=root+'/'+id+'/';
  const read=(/** @type {string} */ f)=>readFileSync(dir+f,'utf8');
  /** @type {PlugMeta} */
  const meta=JSON.parse(read('plugin.json'));
  assert.deepEqual(meta.size,[1347,376]);
  const body=new Element('body'),head=new Element('header'),face=new Element('main'),foot=new Element('footer');
  body.append(head,face,foot);
  const tag=(/** @type {string} */ t)=>new Element(t);
  const document=Object.assign(new Element('document'),{body,documentElement:tag('html'),createElement:tag,
    createElementNS:(/** @type {string} */ _,/** @type {string} */ t)=>tag(t),
    getElementById:(/** @type {string} */ name)=>Reflect.get({head,face,foot},name)});
  const noop=()=>{};
  const scope=createContext({document,Element,Node,performance,console,Intl,URL,URLSearchParams,
    innerWidth:1347,innerHeight:376,navigator:{language:'en'},location:{href:'s88://plugin/'},
    devicePixelRatio:1,matchMedia:()=>({addEventListener:noop}),IntersectionObserver:class {observe(){}},ResizeObserver:class {observe(){}},
    requestAnimationFrame:noop,setTimeout:noop,setInterval:noop,clearTimeout:noop,
    addEventListener:(/** @type {string} */ k,/** @type {()=>void} */ f)=>{if(k==='load') scope.start=f;},
    fetch:async()=>({text:async()=>read('bank.txt')})});
  scope.window=scope;
  for(const [,file] of read('page/plugin.html').matchAll(/<script src="([^"]+)"/g))
    runInContext(read('page/'+file),scope,{filename:String(file)});
  assert(typeof scope.start==='function');
  await scope.start();
  const sliders=face.querySelector('.strip')?.querySelectorAll('.rg') || [];
  assert.equal(sliders.length,8,id);
  for(const [i,slider] of sliders.entries()) {
    assert.equal(slider.getAttribute('aria-label'),meta.labels?.[0]?.[i]);
    assert(slider.getAttribute('aria-valuetext'));
    const turn=Reflect.get(slider,'onkeydown');
    const before=slider.getAttribute('aria-valuenow');
    turn({key:before==slider.getAttribute('aria-valuemin')?'End':'Home',preventDefault:noop});
    assert.notEqual(slider.getAttribute('aria-valuenow'),before);
  }
  if(id==='drums') assert(face.querySelector('.pads')?.querySelector('button'));
  const button=head.querySelector('.which');
  assert(button);
  Reflect.get(button,'onclick')();
  const dialog=body.querySelector('dialog'), search=dialog?.querySelector('input');
  assert(dialog && dialog.hasAttribute('open') && search);
  assert.equal(dialog.querySelectorAll('.sounds')[0]?.querySelectorAll('button').length,meta.presets.length);
  const last=meta.presets.at(-1);
  assert(last);
  Reflect.set(search,'value',last);
  Reflect.get(search,'oninput')();
  const hit=dialog.querySelector('.sounds')?.querySelectorAll('button').find(x=>x.textContent===last);
  assert(hit);
  Reflect.get(hit,'onclick')();
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(button.textContent,last);
  assert.equal(face.querySelector('.strip')?.querySelectorAll('.rg').length,8);
  for(const [i,labels] of (meta.labels||[]).entries()) {
    await runInContext('S88Page.pick('+i+')',scope);
    const controls=face.querySelector('.strip')?.querySelectorAll('.rg');
    assert(controls && controls.length===8);
    for(const [j,slider] of controls.entries()) {
      assert.equal(slider.getAttribute('aria-label'),labels[j],meta.presets[i]);
      const reading=slider.getAttribute('aria-valuetext')||'';
      assert(!/NaN|undefined/.test(reading));
      const choices=runInContext('S88Page.sets('+j+')[0]?.choices',scope);
      if(choices) {
        assert(Array.isArray(choices));
        const at=Number(slider.getAttribute('aria-valuenow'));
        assert(Number.isInteger(at) && reading===choices[at],meta.presets[i]+' '+labels[j]);
        assert(slider.querySelectorAll('q').length>=choices.length);
      }
    }
  }
  console.log(id,meta.presets.length,'compact panels and preset browser passed');
}
