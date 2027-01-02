// @needs S88Plain.filterPlot for analog cubic sampler voice drums
// The fixed strip, with destinations and readings supplied by the current sound.
(function (win) {
'use strict';
/** @param {Window} w @returns {w is Window & PlugWindow} */
function ready(w) { return 'S88Page' in w; }
if (!ready(win)) throw Error('Missing shell');
const root=win;
const pg=root.S88Page, {h}=root.S88Plain, about=pg.about;
const msg=root.S88L10n.t;
const panel=h('div',{class:'family pl'});
/** @type {Map<number,Set<()=>void>>} */
const redraw=new Map();
/** @type {Map<string,Set<()=>void>>} */
const byPath=new Map();
/** @type {'main'|'more'} */
let activeTab='main';
/** @type {HTMLElement|null} */
let tabsEl=null;
/** @type {HTMLElement[]} */
let tabButtons=[];
/** @param {number} i @param {()=>void} fn @param {string} [pathKey] */
function watch(i,fn,pathKey) {
  let s=redraw.get(i);
  if(!s) { s=new Set(); redraw.set(i,s); }
  s.add(fn);
  if(pathKey) {
    let ps=byPath.get(pathKey);
    if(!ps) { ps=new Set(); byPath.set(pathKey,ps); }
    ps.add(fn);
  }
}
/** @param {number} i @param {number} x @param {string} [pathKey] */
function turnAndSync(i,x,pathKey) {
  pg.turn(i,x);
  if(pathKey) for(const fn of byPath.get(pathKey)||[]) fn();
}
/** @param {number} i */
function slider(i) {
  const paper=pg.sets(i)[0]?.path[0]==='distributor';
  const host=pg.param(i);
  const q=paper?{...host,min:0,max:100,unit:'%'}:host;
  const label=about.labels?.[pg.program]?.[i] || q.name;
  const input=document.createElement('input'), value=document.createElement('input');
  input.type='range'; input.min='0'; input.max='1000'; input.step='1';
  value.type='number'; value.min=String(q.min); value.max=String(q.max); value.step='0.01';
  input.setAttribute('aria-label',label);
  value.setAttribute('aria-label',msg('plugin-control-value',{label}));
  const draw=()=>{
    const x=Number(pg.p[i]);
    input.value=String(Math.round(x*1000));
    input.setAttribute('aria-valuetext',root.S88PluginMoves.text(q,x));
    value.value=String(Math.round(root.S88PluginMoves.real(q,x)*100)/100);
  };
  watch(i,draw); draw();
  input.oninput=()=>pg.turn(i,root.S88PluginMoves.snap(q,Number(input.value)/1000));
  value.onchange=()=>pg.turn(i,root.S88PluginMoves.norm(q,Number(value.value)));
  const el=h('div',{class:'fader'},h('b',null,label),input,value);
  el.param=i;
  return el;
}
/** A native S88Controls slider using the preset's real range, curve, choices and unit.
 * @param {number} i */
function extraControl(i) {
  const q=pg.param(i), move=pg.sets(i)[0];
  const pathKey=move?move.path.join('.'):'';
  const label=(q.key?.startsWith('model:')?q.name.replace(/^Model /,''):about.labels?.[pg.program]?.[i] || q.name);
  const V=root.S88PluginMoves;
  const choices=move?.choices || q.names;
  const timed=move?.path.at(-2)==='env' && move.path.at(-1)!=='s';
  const hasNative=!!move && move.t.length>=2;
  const curved=!!move && !choices && (move.t.length>2 || timed || !!q.curve);
  const min=choices?0:hasNative && q.key?.startsWith('model:')?Number(move.t[0]):q.min;
  const max=choices?choices.length-1:hasNative && q.key?.startsWith('model:')?Number(move.t.at(-1)):q.max;
  /** @param {number} x */
  const to=x=>{
    if(choices) return Math.round(x*max);
    if(q.key?.startsWith('model:') && hasNative) return Number(V.value(q,move,x));
    return curved?Number(V.real(q,x)):min+x*(max-min);
  };
  /** @param {number} v */
  const from=v=>{
    if(choices) return max>0?v/max:0;
    if(q.key?.startsWith('model:') && hasNative) return V.where(q,move,v);
    return curved?V.norm(q,v):(max===min?0:(v-min)/(max-min));
  };
  const value=()=>to(Number(pg.p[i]));
  const el=root.S88Controls.control({id:'p'+i,k:(q.key||q.name).toLowerCase(),label,about:q.name,
    min,max,step:choices?1:q.steps&&q.steps>1?Math.max(1,(max-min)/(q.steps-1)):max-min<=10?0.05:1,
    marks:choices?.map((s,n)=>[n,s])??[],
    ...(curved || (q.key?.startsWith('model:') && hasNative)?{curve:{from,to}}:{}),
    def:to(Number(pg.first?.[i]??pg.p[i])),value:value(),shape:'slider',
    format:v=>{
      if(choices) return choices[Math.round(v)]||label;
      if(q.key?.startsWith('model:') && hasNative) {
        const key=q.key.slice(6);
        const unit=key==='tune'||key==='detune'?' ct':key==='decay'||key==='release'||key==='attack'?' ms':'';
        return (Math.abs(v-Math.round(v))<0.05?String(Math.round(v)):v.toFixed(1))+unit;
      }
      return V.text(q,from(v));
    },
    set:v=>turnAndSync(i,from(v),pathKey)});
  el.param=i;
  if(q.key) el.dataset.key=q.key;
  if(pathKey) el.dataset.path=pathKey;
  watch(i,()=>el.sees?.(value()),pathKey);
  return el;
}
// The compact device uses the native binding's range for typing, keyboard
// steps and units. Only the host boundary speaks normalized values.
function compact() {
  const tr=pg.song.tracks[0], kit=root.S88InstrumentKit;
  const patch=tr.mode===3 && tr.kit?.[0]?{kit:[tr.kit[0]]}:tr.patch;
  const controls=kit.instrumentPanel(patch);
  const list=about.params.slice(0,8).map((q,i)=>{
    const move=pg.sets(i)[0];
    const pathKey=move?move.path.join('.'):'';
    const label=move?.label || about.labels?.[pg.program]?.[i] || q.name;
    const spec=controls[i], b=spec?.binding;
    const native=b && label===spec?.name && !spec?.reason && move?.path[0]==='tracks' && move.path[2]!=='pan'?b:null;
    const field=move?.path.at(-1);
    const cents=field==='fine' || field==='singFine' || field==='tuningCents';
    const physical=cents || field==='pan' || field==='vowel' || field==='gain';
    const timed=move?.path.at(-2)==='env' && field!=='s';
    const choices=move?.choices;
    // A taper changes the distance between readings. Keep the thumb
    // on the host position and use its inverse for typing and reset.
    const V=root.S88PluginMoves;
    const curved=move && !choices && (move.t.length>2 || timed);
    const min=choices?0:physical || curved?Number(move?.t[0]):native?.min ?? q.min;
    const max=choices?choices.length-1:physical || curved?Number(move?.t.at(-1)):native?.max ?? q.max;
    /** @param {number} x */
    const to=x=>choices?Math.round(x*max):curved?Number(V.value(q,move,x)):min+x*(max-min);
    /** @param {number} v */
    const from=v=>curved?V.where(q,move,v):(v-min)/(max-min);
    const value=()=>to(Number(pg.p[i]));
    const el=root.S88Controls.control({id:'p'+i,k:label.toLowerCase(),label,about:label,
      min,max,step:choices?1:0.1,marks:choices?.map((s,n)=>[n,s])??[],
      ...(curved?{curve:{from,to}}:{}),
      def:to(Number(pg.first?.[i]??pg.p[i])),value:value(),shape:'slider',
      format:v=>choices?choices[Math.round(v)]||label:timed?Math.round(v)+' ms':
        physical?v.toFixed(1)+(cents?' ct':field==='gain'?' dB':''):
        native && min===native.min && max===native.max?kit.formatControlValue(native,Math.round(v)):
        min<0?String(Math.round(v)):pg.text(i,(v-min)/(max-min)),
      set:v=>turnAndSync(i,from(v),pathKey)});
    el.param=i;
    if (field!=null) el.dataset.param=String(field);
    watch(i,()=>el.sees?.(value()),pathKey);
    return el;
  });
  return list;
}

/** @param {HTMLElement} art @param {HTMLElement[]} list */
function surface(art,list) {
  const tr=pg.song.tracks[0], p=tr.patch, pictures=root.S88SurfacePictures;
  const source=root.S88.layers(p)[0];
  const id=about.info[pg.program]?.body;
  const photo=about.id==='model' && root.S88ModelPictures.photo(id?{instrument:id}:source,p);
  panel.classList.toggle('has-body',!!photo);
  if(photo) {
    art.replaceChildren(root.S88ModelPictures.portrait(photo,about.presets[pg.program] || about.name,list));
    return;
  }
  const model=about.id==='model' && source && pictures.modelPic(source,p);
  if(model) { art.replaceChildren(model); return; }
  const fields=list.map((_,i)=>pg.sets(i)[0]?.path.at(-1));
  const x=fields.indexOf('pos');
  if(about.id==='cubic' && x>=0) {
    const axes=['pos','posY','posZ'].map(k=>fields.indexOf(k));
    const point=()=>axes.map(k=>k<0?0:Math.round(127*Number(pg.p[k])));
    const cube=root.S88Controls.cube({id:'wave',label:msg('plugin-cube'),color:about.accent,point:point(),
      set3:(/** @type {number[]} */ v)=>axes.forEach((k,j)=>{if(k>=0) pg.move(k,Number(v[j])/127);})});
    for(const i of axes) if(i>=0) {
      watch(i,()=>cube.to(point()));
    }
    art.replaceChildren(cube);
    return;
  }
  const cut=list[fields.indexOf('cut')],res=list[fields.indexOf('res')];
  const symbol={analog:'OSC',fm:'FM',sampler:'SAMPLE',voice:'VOICE',rack:'RACK'}[about.id];
  const icon=symbol?root.S88Plain.icon('synth:'+symbol,92):null;
  if(cut && p.filter>0) {
    const curve=root.S88Controls.response(res?{cut,res}:{cut},
      {label:msg('plugin-filter'),keys:['cut','res'],lines:true,color:about.accent,flip:()=>cut.focus()},
      ()=>[p.filter,p.fshape]);
    curve.classList.add('tall');
    art.replaceChildren(...(icon?[icon]:[]),curve);
  } else if(icon) {
    art.replaceChildren(icon,pictures.wavePic(tr,about.accent));
  }
}
/** @param {'main'|'more'} next @param {HTMLElement} mainPane @param {HTMLElement|null} morePane @param {boolean} focusTab */
function showTab(next,mainPane,morePane,focusTab) {
  activeTab=morePane?next:'main';
  mainPane.hidden=activeTab!=='main';
  if(morePane) morePane.hidden=activeTab!=='more';
  panel.classList.toggle('is-more',activeTab==='more');
  if(!tabsEl) return;
  for(const btn of tabButtons) {
    const isSel=btn.getAttribute('data-tab')===activeTab;
    btn.setAttribute('aria-selected',isSel?'true':'false');
    btn.setAttribute('tabindex',isSel?'0':'-1');
    if(isSel && focusTab) btn.focus();
  }
}
function opened() {
  const tr=pg.song.tracks[0], info=about.info[pg.program];
  redraw.clear();
  byPath.clear();
  const picture=h('div',{class:'sound-art'},info?.picture?h('img',{src:info.picture,alt:'',loading:'lazy'}):null,
    h('strong',null,info?.group));
  const size=Math.min(8,about.params.length);
  const main=about.id!=='clockwork';
  const list=main?compact():Array.from({length:size},(_,i)=>slider(i));
  // The filter's picture borrows its two sliders. The row takes them back, so all eight show.
  if(main) surface(picture,list);
  const strip=h('div',{class:'strip',role:'group','aria-label':about.name},list);
  const mainPane=h('div',{class:'main-panel',role:'tabpanel','aria-labelledby':'tab-main'},picture,strip);
  if(tr.mode===3) picture.replaceChildren(...(tr.kit || []).map((pad,i)=>{
    const b=h('button',{type:'button'},pad.name || String(i+1));
    b.onpointerdown=e=>{
      if(e.button) return;
      if(e.isTrusted) b.setPointerCapture(e.pointerId);
      const r=b.getBoundingClientRect();
      pg.note(36+i,e.clientY-r.top<r.height/3?124:100);
    };
    b.onlostpointercapture=()=>pg.note(36+i,0);
    b.onkeydown=e=>{if(!e.repeat && [' ','Enter'].includes(e.key)) pg.note(36+i,100);};
    b.onkeyup=()=>pg.note(36+i,0);
    return b;
  }));
  if(tr.mode===3) picture.classList.add('pads');

  // Collect paths already bound on the main 8 controls so we never duplicate them in More.
  const usedPaths=new Set();
  for(let i=0;i<size;++i) for(const m of pg.sets(i)) if(m.path.length) usedPaths.add(m.path.join('.'));
  /** @type {Map<string,HTMLElement[]>} */
  const groups=new Map();
  let extraCount=0;
  if(about.params.length>size) {
    about.params.forEach((q,i)=>{
      if(i<size) return;
      if(q.key?.startsWith('pad') && !tr.kit?.[Number(q.key.match(/\d+/)?.[0])-1]) return;
      if(q.key?.startsWith('model:') && !pg.map?.[q.key]) return;
      if(q.key?.startsWith('model:') || q.key?.startsWith('patch:')) {
        const path=pg.sets(i)[0]?.path.join('.');
        if(path && usedPaths.has(path)) return;
      }
      const g=q.group||'Controls';
      let bucket=groups.get(g);
      if(!bucket) { bucket=[]; groups.set(g,bucket); }
      bucket.push(extraControl(i));
      ++extraCount;
    });
  }
  /** @type {HTMLElement|null} */
  let morePane=null;
  if(extraCount>0) {
    const sections=[...groups.entries()].map(([name,items])=>
      h('section',{class:'more-group'},h('h3',null,name),h('div',{class:'more-grid'},items)));
    morePane=h('div',{class:'more-panel',role:'tabpanel','aria-labelledby':'tab-more'},sections);
  }
  if(tabsEl) { tabsEl.remove(); tabsEl=null; tabButtons=[]; }
  const head=document.getElementById('head');
  if(morePane && head) {
    const mainTab=h('button',{type:'button',id:'tab-main',role:'tab','data-tab':'main','aria-selected':'true'},msg('plugin-main'));
    const moreTab=h('button',{type:'button',id:'tab-more',role:'tab','data-tab':'more','aria-selected':'false'},msg('plugin-more'));
    tabButtons=[mainTab,moreTab];
    tabsEl=h('div',{class:'pl-tabs',role:'tablist','aria-label':about.name},tabButtons);
    const select=(/** @type {'main'|'more'} */ t,focus=false)=>showTab(t,mainPane,morePane,focus);
    mainTab.onclick=()=>select('main');
    moreTab.onclick=()=>select('more');
    tabsEl.onkeydown=e=>{
      const idx=activeTab==='main'?0:1;
      if(e.key==='ArrowRight'||e.key==='ArrowLeft') { e.preventDefault(); select(idx===0?'more':'main',true); }
      else if(e.key==='Home') { e.preventDefault(); select('main',true); }
      else if(e.key==='End') { e.preventDefault(); select('more',true); }
    };
    const gap=head.querySelector('.gap');
    if(gap) head.insertBefore(tabsEl,gap);
    else head.append(tabsEl);
  }
  panel.replaceChildren(mainPane,...(morePane?[morePane]:[]));
  showTab(activeTab,mainPane,morePane,false);
}
Object.assign(root.S88Face,{
  mount(/** @type {HTMLElement} */ el) { el.append(panel); opened(); },
  opened,moved(/** @type {number} */ i) { for(const fn of redraw.get(i)||[]) fn(); }
});
})(window);
