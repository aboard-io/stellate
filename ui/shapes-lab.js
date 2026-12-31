// The custom view supplies a shape for a group of points. Everything that
// changes music, including its values, comes from the same map as rehearsal.
(function(W){
'use strict';
const P=W.S88Plain, {h}=P, msg=W.S88L10n.t;
/** @typedef {import('./lib/command-graph/index.js').JsonObject} JsonObject */
/** @typedef {import('./lib/command-graph/index.js').MapItem} MapItem */
/** @typedef {import('./lib/command-graph/index.js').CommandMap} CommandMap */
/** @typedef {(item:MapItem,values?:JsonObject,group?:string)=>void} Send */
/** @type {(()=>void)|null|undefined} */
let close;
function stop(){ close?.(); close=null; }

/** @param {unknown} v @param {string} key @returns {unknown} */
const entry=(v,key)=>typeof v==='object' && v!==null ? Reflect.get(v,key) : undefined;
/** Where a corner is in its figure, from 0 to 1. @param {unknown} item */
function pointOf(item){
  const point=entry(entry(item,'meta'),'point'), x=entry(point,'x'), y=entry(point,'y');
  return typeof x==='number' && typeof y==='number' ? {x,y} : null;
}
/** @param {Element|null|undefined} e @returns {e is Element & HTMLOrSVGElement} */
const focusable=e=>!!e && 'dataset' in e && 'focus' in e;

/** @param {string} group @param {{item:MapItem,point:{x:number,y:number}}[]} points @param {Send} send */
function figure(group,points,send){
  const box=h('div',{class:'sh-figure',role:'group','aria-label':group});
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'polygon');
  path.setAttribute('points',points.map(({point:p})=>[100*p.x,100*p.y].join(',')).join(' '));
  svg.append(path);
  box.append(svg);
  const corners=points.map(({item:i,point:{x,y}})=>
    h('button',{type:'button',class:'sh-corner','data-key':i.key,
      'aria-label':i.label,'aria-pressed':String(i.pressed),title:i.why||i.label,
      style:{left:x*100+'%',top:y*100+'%'},disabled:!i.enabled,onclick:()=>send(i)}));
  box.append(...corners);
  return {box,corners};
}

// A map preview only sees the public snapshot. It can draw while the editor sleeps.
/** @type {NonNullable<NonNullable<ShapesView['draw']>['glance']>} */
function preview(p,thing){
  /** @type {Map<unknown,{x:number,y:number,pressed:boolean}[]>} */
  const groups=new Map();
  const items=entry(thing.data,'items');
  for(const i of Array.isArray(items)?items:[]){
    const point=pointOf(i), shape=entry(entry(i,'bind'),'shape');
    if(!point) continue;
    const group=groups.get(shape)||[];
    group.push({...point,pressed:!!entry(i,'pressed')});
    groups.set(shape,group);
  }
  p.text(thing.name,10,6,{weight:'heading',most:p.w-20});
  const step=p.w/groups.size, side=Math.min(step-22,p.h-46);
  if(side<20) return;
  let center=step/2;
  for(const [shape,items] of groups){
    const ink=shape?'accent':'ink';
    const pts=items.map(({x,y,pressed})=>({x:center+(x-.5)*side,y:14+p.h/2+(y-.5)*side,pressed}));
    p.line([...pts,...pts.slice(0,1)].flatMap(({x,y})=>[x,y]),{ink,width:2});
    const r=Math.min(8,side/10);
    for(const {x,y,pressed} of pts) p.rect(x-r,y-r,2*r,2*r,{corner:r,edge:ink,width:2,fill:pressed?ink:'surface'});
    center+=step;
  }
}

/** @type {Window['S88ShapesLab']['mount']} */
async function mount(container,host,createAtlas){
  stop();
  // Drums or audio selected? Prefer polyphonic keys over a mono bass.
  const track=()=>{
    const t=host.selectedTrack();
    if(W.S88App.labTrack(t)>=0) return t;
    const keys=host.getSong().tracks.findIndex(tr=>tr.mode===0);
    return keys>=0?keys:W.S88App.labTrack(null,t);
  };
  const map=W.S88ShapesMap(track);
  const canvas=h('div',{class:'sh-atlas'});
  container.replaceChildren(canvas);
  let disposed=false;
  /** @type {{destroy():void}|undefined} */
  let atlas;
  /** @type {{close():void}|undefined} */
  let fallback;
  close=()=>{
    disposed=true;
    atlas?.destroy();
    fallback?.close();
    if(W.S88Shapes.pulse()>=0) W.S88C.exec('shapes.stop');
    canvas.remove();
  };
  try {
    // A room has its own document and Atlas must own its elements here.
    const create=createAtlas || (await import('./lib/atlas/src/index.js')).createCommandAtlas;
    if(disposed) return;
    const views=map.views();
    for(const v of views){
      if(v.key==='score') v.mount=(box,commands)=>instrument(box,host,commands,map.score);
      if(['score','triangle','square'].includes(v.key)) v.draw={glance:preview};
    }
    atlas=create(canvas,map,{views,open:['score'],words:{
      command:msg('shapes-command'),done:msg('shapes-done'),
      on:msg('shapes-on'),off:msg('shapes-off')
    }});
  } catch(error){
    if(disposed) return;
    fallback=instrument(canvas,host,map,map.score);
    const status=canvas.querySelector('.sh-status');
    if(status) status.textContent=msg('shapes-map-error');
    W.S88Faults?.error('Shapes',error);
  }
}

/** @param {HTMLElement} container @param {ShapesHost} host @param {CommandMap} map
 * @param {()=>ShapesScore} score */
function instrument(container,host,map,score){
  const stage=h('div',{class:'sh-stage'}), controls=h('div',{class:'sh-controls'});
  const pips=Array.from({length:12},()=>h('i'));
  const pulses=h('div',{class:'sh-pulses','aria-hidden':'true'},pips);
  const hint=h('div',{class:'sh-hint'}), status=h('div',{class:'sh-status',role:'status'});
  const root=h('section',{class:'pl sh-lab'},stage,pulses,hint,controls,status);
  container.replaceChildren(root);
  /** @type {number|null|undefined} */
  let frame;
  let dirty=true,previous='',beat=-1;
  /** @type {HTMLElement[]} */
  let points=[];
  /** @type {Send} */
  function send(i,values,group){
    if(!i.enabled){ status.textContent=i.why; return; }
    /** @param {import('./lib/command-graph/index.js').Ran} result */
    const done=result=>{
      status.textContent=!result.ok?result.why:i.command==='shapes.keep'?
        msg('shapes-saved',{track:host.getSong().tracks[Number(i.bind.t)]?.name}):'';
      dirty=true;
    };
    const result=map.run(i.key,values,group===undefined?{}:{group});
    if(result instanceof Promise) void result.then(done);
    else done(result);
  }
  function draw(){
    const items=map.read(), lang=W.S88L10n.lang?.();
    const hash=JSON.stringify([lang,items]);
    if(previous===hash) return;
    const held=document.activeElement;
    const focus=focusable(held) && root.contains(held)?held.dataset:null;
    previous=hash;
    /** @type {Map<string,{item:MapItem,point:{x:number,y:number}}[]>} */
    const figures=new Map();
    /** @type {Map<string,HTMLElement>} */
    const bars=new Map();
    for(const item of items){
      const {group}=item, point=pointOf(item);
      if(point){
        const list=figures.get(group)||[];
        list.push({item,point});
        figures.set(group,list);
      }else{
        const bar=bars.get(group)||h('div',{role:'group','aria-label':group});
        bar.append(P.mapControl(item,send));
        bars.set(group,bar);
      }
    }
    const drawn=Array.from(figures,([group,list])=>figure(group,list,send));
    root.setAttribute('aria-label',msg('shapes-title'));
    stage.replaceChildren(...drawn.map(d=>d.box));
    points=drawn.flatMap(d=>d.corners);
    hint.textContent=msg('shapes-joint',{count:12})+' · '+msg('shapes-instruction');
    controls.replaceChildren(...bars.values());
    beat=-2; // none yet: the next look lights the corners anew
    if(focus){
      const key=focus.key;
      const all=Array.from(root.querySelectorAll('[data-key],[data-k]')).filter(focusable);
      (all.find(e=>focus.k&&e.dataset.k===focus.k)||all.find(e=>key&&e.dataset.key===key))?.focus({preventScroll:true});
    }
  }
  function paint(){
    const pulse=W.S88Shapes.pulse();
    if((dirty||pulse<0&&beat>=0)&&!P.dragging&&!P.typing){ dirty=false;draw(); }
    if(beat!==pulse){
      beat=pulse;
      pips.forEach((el,n)=>el.classList.toggle('on',beat%pips.length===n));
      const active=score().shapes.map(s=>'point-'+s.index+'-'+s.current);
      for(const p of points) p.classList.toggle('on',active.includes(p.dataset.key||''));
    }
    frame=requestAnimationFrame(paint);
  }
  const refresh=()=>{dirty=true;}, off=map.subscribe(refresh), language=W.S88L10n.onChange?.(refresh);
  function rest(){ if(frame!=null) cancelAnimationFrame(frame); frame=null; }
  function wake(){ if(frame==null){ dirty=true; paint(); } }
  wake();
  return {rest,wake,close(){ rest(); off(); language?.(); root.remove(); }};
}
W.S88ShapesLab={mount,stop};
})(window);
