// A single rendering of the musical roles chosen by the compiler. Atlas and
// rehearsal use the same view scopes and the same live placement keys.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const P=W.S88Plain,M=W.S88,msg=W.S88L10n.t;
/** @type {StudioElement} */
const h=P.h;
/** @template T @param {T | null | undefined} x @param {string} what @returns {T} */
function sure(x,what){
  if(x==null) throw Error('Missing '+what);
  return x;
}
/** A control as the map or the atlas gives it, which is as JSON @param {unknown} v @returns {v is StudioRecipeItem} */
function isControl(v){
  if(typeof v!=='object' || v===null || !('meta' in v)) return false;
  const {meta}=v;
  return typeof meta==='object' && meta!==null && 'title' in meta && 'kind' in meta &&
    typeof meta.title==='string' && typeof meta.kind==='string';
}
/** @type {(() => void) | null} */
let close=null;
/** the open genre's own undo and redo: a key pressed anywhere in the lab goes there (ui/room-host.js) @type {StudioHistory | null} */
let history=null;
function stop(){ close?.(); close=null; }

const rowHeight=22;
/** @param {StudioRecipeItem[]} items @param {StudioSend} send */
function roll(items,send){
  const count=items[0]?.meta.count??0;
  /** @type {StudioRecipeItem[][]} */
  const columns=Array.from({length:count},()=>[]);
  for(const item of items) columns[item.meta.column??-1]?.push(item);
  const draws=columns.map(col=>col.find(i=>i.meta.kind==='draw'));
  const notes=items.filter(i=>i.meta.kind==='pitch');
  /** @type {Map<number | undefined, { label: string | undefined, inside: boolean | undefined }>} */
  const keys=new Map();
  for(const draw of draws) for(const k of draw?.meta.pitches||[]) keys.set(k.midi,k);
  for(const i of notes) keys.set(i.meta.midi,{label:i.meta.mark,inside:i.meta.inside});
  const range=notes.map(i=>i.meta.midi??0);
  if(!range.length){
    const seed=Number(items.find(i=>i.meta.kind==='add')?.bind.n??0);
    range.push(draws[0]?.meta.pitches?.find(k=>k.n===seed)?.midi??seed);
  }
  const low=Math.max(0,Math.min(...range)-3), high=Math.min(17,Math.max(...range)+3);
  /** @type {HTMLElement[]} */
  const labels=[];
  /** @type {HTMLElement[]} */
  const stripes=[];
  for(let n=high;n>=low;n--){
    const key=keys.get(n);
    labels.push(h('div',{},(key?.label||M.noteName(n))+(key?.inside===false?' ·':'')));
    stripes.push(h('div',{'data-scale':key?.inside}));
  }
  /** @param {number} n */
  const pct=n=>100*n/count+'%';
  const plane=h('div',{class:'gs-plane'},stripes);
  for(const [column,col] of columns.entries()){
    const draw=draws[column],add=col.find(i=>i.meta.kind==='add'||i.meta.kind==='gate');
    /** @param {MouseEvent} e */
    const keyAt=e=>{
      const pitch=high-Math.floor((e.clientY-plane.getBoundingClientRect().top)/rowHeight);
      return draw?.meta.pitches?.find(k=>k.midi===pitch);
    };
    plane.append(h('button',{type:'button',class:'gs-column','data-step':column,'data-count':count,
      'data-beat':col[0]?.meta.beat,'aria-label':add?.label||msg('gs-add'),tabindex:-1,disabled:!draw?.enabled,
      style:{left:pct(column),width:pct(1)},onclick:(/** @type {MouseEvent} */ e)=>{
        const k=keyAt(e);
        return draw&&k&&send(draw,{n:k.n});
      }}));
  }
  for(const note of notes){
    const {layer,column=0,mark='',midi=0,offset}=note.meta, own=columns[column]||[];
    /** @param {string} kind */
    const get=kind=>own.find(i=>i.meta.kind===kind&&i.meta.layer===layer);
    const len=sure(get('length'),'length'),move=sure(get('move'),'move');
    const remove=sure(get('remove')||own.find(i=>i.meta.kind==='gate'),'remove');
    const held=len.fields[0],duration=Number(held?.value);
    const edge=h('span',{class:'gs-edge'}),text=h('span',{},mark);
    const label=note.label+' · '+mark+' · '+len.label+' · '+duration;
    const chip=h('button',{type:'button',class:'gs-note','data-key':note.key,'data-step':column,'data-count':count,
      'data-detuned':!!offset,title:label+' — '+msg('gs-keyboard'),'aria-label':label,'aria-description':msg('gs-keyboard'),
      onpointerdown:grab,onkeydown:keyboard,ondblclick:()=>send(remove)},text,edge);
    /** @param {number} x @param {number} y @param {number} l @param {string} title */
    function place(x,y,l,title){
      chip.style.left=pct(x); chip.style.top=(high-y)*rowHeight+'px';
      chip.style.width=pct(Math.min(count-x,l)); text.textContent=title;
    }
    /** Shows the note where it would go. What comes back puts it there
     * @param {number} dx @param {number} dy @param {boolean} resize @returns {(() => unknown) | undefined} */
    function edit(dx,dy,resize){
      if(resize){
        const options=(held?.choices||[]).map(c=>Number(c.value)),want=duration+dx;
        const l=options.reduce((a,b)=>Math.abs(b-want)<Math.abs(a-want)?b:a);
        place(column,midi,l,mark);
        if(l!==duration) return ()=>send(len,{l});
      }else{
        const x=Math.max(0,Math.min(count-1,column+dx));
        const k=draws[column]?.meta.pitches?.find(p=>p.midi===midi+dy),s=columns[x]?.[0]?.meta.step;
        if(k && s!==undefined && move.meta.positions?.includes(s) && (x!==column||dy)){
          place(x,k.midi,duration,k.label);
          return ()=>send(move,{s,n:k.n});
        }
      }
      place(column,midi,duration,mark);
      return undefined;
    }
    /** @param {PointerEvent} e */
    function grab(e){
      if(e.button!==0) return;
      const step=plane.getBoundingClientRect().width/count,resize=e.target===edge;
      /** @type {ReturnType<typeof edit>} */
      let apply;
      const clear=()=>{chip.classList.remove('gs-held');place(column,midi,duration,mark);};
      if(W.S88Hold.start(e,{move:q=>{
        const dx=(q.clientX-e.clientX)/step;
        apply=edit(resize?Math.round(dx*4)/4:Math.round(dx),Math.round((e.clientY-q.clientY)/rowHeight),resize);
      },cancel:clear,end(){clear();return apply?.();}})) chip.classList.add('gs-held');
    }
    /** @param {KeyboardEvent} e @returns {unknown} */
    function keyboard(e){
      const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
      const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
      if(!dx&&!dy&&!['Delete','Backspace'].includes(e.key)) return undefined;
      e.preventDefault();e.stopPropagation();
      if(!dx&&!dy) return send(remove);
      return edit(dx,dy,e.shiftKey&&!!dx)?.();
    }
    place(column,midi,duration,mark);
    plane.append(chip);
  }
  return h('div',{class:'gs-roll'},h('div',{class:'gs-keys'},labels),plane);
}

/** @param {StudioRecipeItem[]} items @param {StudioSend} send */
function grid(items,send){
  /** @type {Map<unknown, HTMLElement>} */
  const rows=new Map();
  for(const i of items){
    const {row,kind,column=0,step=0,mark,count,beat}=i.meta;
    if(!['add','pads','gate','mark'].includes(kind)) continue;
    const key=i.bind.lane??i.bind.mark??i.bind.slot??'notes';
    const line=rows.get(key)||h('div',{class:'gs-row'},h('b',{},row));
    rows.set(key,line);
    line.append(h('button',{type:'button','aria-label':i.label,'data-key':i.key,
      'data-step':column,'data-count':count,'data-beat':beat,style:{'grid-column':String(column+2)},
      'aria-pressed':i.pressed==null?null:String(i.pressed),disabled:!i.enabled,title:i.why||i.label,
      onclick:()=>send(i)},mark||String(step+1)));
  }
  const melodic=items.some(i=>i.meta.kind==='pitch'||i.meta.kind==='draw');
  return h('div',{class:'gs-grid'},h('div',{class:'gs-pattern',style:{'--steps':items[0]?.meta.count}},
    melodic&&roll(items,send),[...rows.values()],h('i',{class:'gs-cursor','aria-hidden':'true',hidden:true})));
}
// The zoomed-out instruments show the same active step rows as the editor.
/** @type {StudioGlance} */
function glance(p,thing){
  const {data}=thing;
  /** @type {readonly unknown[]} */
  const given=typeof data==='object' && data!==null && 'items' in data && Array.isArray(data.items)?data.items:[];
  const items=given.filter(isControl);
  p.text(thing.name,10,6,{weight:'heading',most:p.w-20});
  const cells=items.filter(i=>i.meta.column!=null && ['gate','pads','pitch'].includes(i.meta.kind));
  const rows=[...new Set(cells.map(i=>i.group+'-'+i.meta.row))];
  if(!rows.length){
    const level=items.find(i=>i.meta.kind==='level');
    p.text(level?level.label+' '+Math.round(Number(level.fields[0]?.value))+'%':msg('gs-silent'),10,36,{most:p.w-20});
    return;
  }
  const h=Math.min(18,(p.h-44)/rows.length);
  if(h<3) return;
  for(const i of cells){
    const {column=0,count=1}=i.meta,w=(p.w-20)/count;
    if(w<3&&!i.pressed) continue;
    const y=rows.indexOf(i.group+'-'+i.meta.row);
    p.rect(10+column*w,34+y*h,Math.max(1,w-2),h-2,{corner:2,edge:'ink',width:.5,fill:i.pressed?'accent':'surface'});
  }
}

// Pattern thumbnails stay sharp at any density and use the actual attacks,
// including patterns that have never been placed in the arrangement.
/** @param {StudioMotif} pat */
function miniature(pat){
  /** @param {'svg' | 'path'} tag */
  const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag);
  const icon=svg('svg'),path=svg('path');
  icon.setAttribute('viewBox','0 0 100 26');
  icon.setAttribute('aria-hidden','true');
  const ns=pat.notes.map(q=>q.n),low=ns.length?Math.min(...ns):0,high=ns.length?Math.max(...ns):7;
  path.setAttribute('d',pat.notes.map(q=>{
    const y=high===low?13:2+22*(high-q.n)/(high-low);
    return 'M'+(100*q.s/pat.len)+' '+y+'h'+Math.max(1.5,100*(q.l||1)/pat.len-.5);
  }).join(' '));
  path.setAttribute('stroke','currentColor');
  path.setAttribute('stroke-width','2');
  icon.append(path);
  return icon;
}

/** @param {HTMLElement} node */
function arrows(node){
  return [-1,1].map(d=>{
    const label=msg(d<0?'gs-scroll-left':'gs-scroll-right');
    return P.action('',{'aria-label':label,title:label,onclick:()=>{
      node.scrollLeft+=d*Math.max(100,node.clientWidth-96);
    }},{symbol:d<0?'left':'right',compact:true});
  });
}
// The map names each axis, its neutral value, its musical family and its
// command. Interpolate between pointer samples so even a quick stroke touches
// every axis it crosses. Only the final shape enters history.
/** @typedef {Record<string,number>} Shape */
/** @typedef {{pin:Shape|null, current:string, holding:boolean}} ContourState */
/** @param {StudioRecipeItem[]} axes @param {StudioRecipeItem} batch @param {StudioSend} send
 * @param {ContourState} state @param {()=>void} refresh */
function contour(axes,batch,send,state,refresh){
  const n=axes.length;
  /** @param {StudioRecipeItem} i */
  const id=i=>sure(i.meta.dial,'dial');
  /** @param {(i:StudioRecipeItem)=>number} read @returns {Shape} */
  const shape=read=>Object.fromEntries(axes.map(i=>[id(i),read(i)]));
  const original=shape(i=>i.meta.initial??0), current=shape(i=>Number(i.fields[0]?.value));
  const reference=shape(i=>state.pin?.[id(i)]??original[id(i)]??0);
  const draft={...current};
  /** @param {Shape} values */
  async function apply(values){
    const changed=Object.entries(values).filter(([key,v])=>v!==current[key]);
    if(!changed.length)return false;
    return send(batch,{shape:Object.fromEntries(changed)});
  }
  const same=axes.every(i=>current[id(i)]===reference[id(i)]);
  const controls=h('div',{class:'gs-shape-actions'},
    P.action(msg('gs-hold-shape'),{onclick:()=>{state.pin=current;refresh();}}),
    P.action(msg('gs-swap-shape'),{disabled:same,onclick:async()=>{if(await apply(reference)){state.pin=current;refresh();}}}),
    P.action(msg('gs-mix-shape'),{disabled:same,onclick:()=>apply(shape(i=>Math.round(((reference[id(i)]??0)+(current[id(i)]??0))/2)))}),
    P.action(msg('gs-flat-shape'),{onclick:()=>apply(shape(i=>i.meta.rest??0))}),
    P.action(msg('gs-reset-shape'),{onclick:()=>apply(original)}));
  const readout=h('output',{'aria-live':'polite'}), caption=h('div',{class:'gs-explain'},readout,h('small',{},msg(state.pin?'gs-marked':'gs-original-line')));
  const families=h('div',{class:'gs-families'}),labels=h('div',{class:'gs-labels'});
  // Change a whole family without flattening the differences between
  // its members. Bounds apply to each dial independently.
  const clamp=(/** @type {number} */ x)=>Math.max(0,Math.min(100,x));
  /** @param {number} first @param {number} end @param {string} family */
  function familyBand(first,end,family){
    const members=axes.slice(first,end);
    /** @param {number} by */
    function shift(by){
      for(const i of members) draft[id(i)]=clamp((current[id(i)]??0)+by);
      draw();inspect(first);
    }
    /** @param {number} by */
    const step=by=>h('button',{type:'button','data-k':id(sure(members[0],'family'))+by,
      'aria-label':msg(by>0?'gs-raise-family':'gs-lower-family',{family}),onclick:()=>{shift(by);return apply(draft);}},by>0?'+':'−');
    /** @param {PointerEvent} e */
    function lift(e){
      if(e.button>0)return;
      const height=surface.getBoundingClientRect().height;
      if(height&&W.S88Hold.start(e,{
        move:p=>shift(Math.round((e.clientY-p.clientY)*100/height)),
        cancel(){state.holding=false;refresh();},
        end(){state.holding=false;return apply(draft);}
      }))state.holding=true;
    }
    const multi=end>first+1;
    return h('div',{'data-color':members[0]?.meta.dialGroup,style:{'grid-column':'span '+members.length}},
      multi&&step(-5),h('b',{onpointerdown:lift},family),multi&&step(5));
  }
  /** @param {number} at */
  function inspect(at){
    const item=axes[at];if(!item)return;
    state.current=id(item);
    readout.replaceChildren(h('b',{},item.label+' · '+draft[state.current]+'%'),item.meta.description||item.tip);
    points.forEach((p,k)=>p.classList.toggle('gs-reading',k===at));
  }
  const points=axes.map((item,k)=>{
    const key=id(item);
    if(!k||item.meta.dialGroup!==axes[k-1]?.meta.dialGroup){
      let end=k+1;
      while(end<n&&axes[end]?.meta.dialGroup===item.meta.dialGroup) end++;
      families.append(familyBand(k,end,item.meta.family||''));
    }
    const family=item.meta.dialGroup;
    const value=h('output',{}),label=h('b',{},item.label);
    labels.append(h('div',{'data-color':family},label,value));
    const point=h('div',{class:'gs-point',role:'slider','aria-label':item.label,'aria-orientation':'vertical',
      'aria-valuemin':0,'aria-valuemax':100,'aria-description':item.meta.description,
      tabindex:0,'data-k':item.key,'data-color':family,style:{'--neutral':(item.meta.rest??0)+'%','--reference':reference[key]+'%'},
      onfocus:()=>inspect(k),onpointerenter:()=>{if(!state.holding)inspect(k);},
      onkeydown:(/** @type {KeyboardEvent} */ e)=>{
        const v=draft[key]??0,by=e.shiftKey?10:1;
        const next=new Map(Object.entries({ArrowUp:v+by,ArrowRight:v+by,ArrowDown:v-by,ArrowLeft:v-by,
          PageUp:v+10,PageDown:v-10,Home:0,End:100,Delete:item.meta.rest??0})).get(e.key);
        if(next===undefined)return;
        e.preventDefault();e.stopPropagation();
        return apply({...draft,[key]:clamp(next)});
      }},h('b',{class:'gs-sr'},item.label),h('i',{}),h('span',{}));
    return Object.assign(point,{reading:value});
  });
  function draw(){
    axes.forEach((item,k)=>{
      const p=sure(points[k],'point'),v=String(draft[id(item)]);
      p.setAttribute('aria-valuenow',v);p.setAttribute('aria-valuetext',v+'%');
      p.style.setProperty('--height',v+'%');p.reading.textContent=v+'%';
    });
  }
  /** @param {PointerEvent} event */
  function begin(event){
    if(event.button>0)return;
    const box=surface.getBoundingClientRect();
    if(!box.width||!box.height)return;
    let last=-1,level=0;
    /** @param {PointerEvent} e */
    const trace=e=>{
      const at=Math.max(0,Math.min(n-1,Math.floor((e.clientX-box.left)*n/box.width)));
      const v=Math.max(0,Math.min(100,Math.round(100*(box.bottom-e.clientY)/box.height)));
      if(last>=0&&last!==at) for(let k=last+Math.sign(at-last);k!==at;k+=Math.sign(at-last))
        draft[id(sure(axes[k],'axis'))]=Math.round(level+(v-level)*(k-last)/(at-last));
      draft[id(sure(axes[at],'axis'))]=v;last=at;level=v;
      draw();inspect(at);
    };
    if(W.S88Hold.start(event,{move:trace,cancel(){state.holding=false;refresh();},end(){
      state.holding=false;return apply(draft);
    }})){
      state.holding=true;trace(event);
    }
  }
  const surface=h('div',{class:'gs-surface',onpointerdown:begin},points);
  draw();inspect(Math.max(0,axes.findIndex(i=>id(i)===state.current)));
  return h('div',{class:'gs-instrument'},
    h('div',{class:'gs-caption'},h('div',{},h('h3',{},batch.label),h('small',{},msg('gs-contour-help'))),controls),
    h('div',{class:'gs-pan'},h('div',{class:'gs-plot',style:{'--axes':n}},families,surface,labels)),caption);
}

/** @typedef {{bank:string, picked:string, holding:boolean, goal:string, origin:string, lens:StudioLens}} ExplorerState */
/** @param {number} group */
const ink=group=>'hsl('+Math.round(166+group*137.5)%360+' 56% 36%)';
/** Render the same graph used by the headless recipe. Coordinates stay put
 * while the route changes. A stroke previews weights and commits one edit.
 * @param {StudioNetwork} net @param {StudioRecipeItem[]} pulls @param {StudioRecipeItem} item @param {StudioRecipeItem} visit
 * @param {StudioSend} send @param {ExplorerState} state @param {()=>void} refresh */
function genreMap(net,pulls,item,visit,send,state,refresh){
  const {points,links}=net,byName=new Map(points.map(p=>[p.name,p]));
  const origin=item.meta.origin||'';
  const given=item.fields[0]?.value;
  /** @type {Record<string,number>} */
  const saved={};
  if(given&&typeof given==='object')for(const [name,n] of Object.entries(given))if(typeof n==='number')saved[name]=n;
  if(state.origin!==origin){state.origin=origin;state.goal='';}
  const goal=state.goal||Object.keys(saved)[0]||origin;
  const route=goal!==origin&&byName.has(origin)?net.route(origin,goal,state.lens):[];
  const stop=byName.get(goal);
  const read=h('div',{class:'gs-net-read','aria-live':'polite'});
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 1000 400');svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('aria-hidden','true');
  /** @param {string} d @param {string} stroke @param {number} width */
  function path(d,stroke,width){
    const el=document.createElementNS('http://www.w3.org/2000/svg','path');
    el.setAttribute('d',d);el.setAttribute('stroke',stroke);el.setAttribute('stroke-width',String(width));
    svg.append(el);return el;
  }
  /** @param {{x:number,y:number}} p */
  const xy=p=>(p.x*1000).toFixed(2)+' '+(p.y*400).toFixed(2);
  /** @param {number} i */
  const dot=i=>sure(points[i],'genre');
  path(links.filter(e=>dot(e.i).group!==dot(e.j).group).map(e=>'M'+xy(dot(e.i))+'L'+xy(dot(e.j))).join(''),'currentColor',.7).setAttribute('opacity','.045');
  path(links.filter(e=>dot(e.i).group===dot(e.j).group).map(e=>'M'+xy(dot(e.i))+'L'+xy(dot(e.j))).join(''),'currentColor',.85).setAttribute('opacity','.125');
  const plot=h('div',{class:'gs-net-plot',onpointerdown:drag},svg);
  const way=route.flatMap(name=>byName.get(name)||[]);
  const endpoints=way.length?[way[0],way.at(-1)]:[stop];
  const important=endpoints.flatMap(p=>p?[p]:[]).filter((p,i)=>i||!stop||p===stop||
    Math.abs(p.x-stop.x)>.16||Math.abs(p.y-stop.y)>.10);
  for(const p of important)plot.append(h('strong',{style:{left:Math.max(8,Math.min(92,p.x*100))+'%',top:p.y*100+'%'}},p.name));
  /** @type {StudioDot[]} */
  const labels=[];
  for(const [j,group] of net.groups.entries()){
    path(group.map(i=>'M'+xy(dot(i))+'h.01').join(''),ink(j),6);
    const label=group.map(dot).find(p=>important.every(l=>Math.abs(l.x-p.x)>.16||Math.abs(l.y-p.y)>.12)&&p.name.length<=14&&p.x>.06&&p.x<.94&&p.y>.04&&p.y<.96&&
      labels.every(l=>Math.abs(l.x-p.x)>.16||Math.abs(l.y-p.y)>.102));
    if(label&&labels.length<16){
      labels.push(label);
      plot.append(h('span',{style:{left:label.x*100+'%',top:label.y*100+'%'}},label.name));
    }
  }
  if(way.length){
    path('M'+way.map(xy).join('L'),'var(--pin)',2.5);
    path(way.map(p=>'M'+xy(p)+'h.01').join(''),'var(--pin)',9);
  }
  const halo=path('','var(--pl-face)',17),marker=path('','var(--pin)',11);
  const pin=h('i',{}),tip=h('b',{});tip.hidden=true;plot.append(pin,tip);
  plot.addEventListener('pointermove',e=>{
    if(state.holding||e.pointerType==='touch')return;
    const box=plot.getBoundingClientRect();
    const x=e.clientX-box.left,y=e.clientY-box.top;
    const name=Object.keys(net.blend(x/box.width,y/box.height,box.width/box.height))[0]||'';
    const p=byName.get(name);
    if(!p)return;
    tip.hidden=false;
    tip.style.left=Math.max(70,Math.min(box.width-70,p.x*box.width))+'px';
    tip.style.top=p.y*100+'%';
    tip.textContent=name+' · '+p.tone;
  });
  plot.addEventListener('pointerleave',()=>{tip.hidden=true;});
  /** @param {Record<string,number>} mix @param {{x:number,y:number}} [at] */
  function preview(mix,at){
    const names=Object.keys(mix).sort((a,b)=>(mix[b]||0)-(mix[a]||0));
    const p=byName.get(names[0]||origin);
    const pos=at||p;
    pin.hidden=!pos;
    if(pos){pin.style.left=pos.x*100+'%';pin.style.top=pos.y*100+'%';}
    const d=(names.length?names:[origin]).flatMap(name=>byName.get(name)||[]).map(q=>'M'+xy(q)+'h.01').join('');
    halo.setAttribute('d',d);marker.setAttribute('d',d);
    read.replaceChildren(h('b',{},names.length?names.map(n=>n+' '+Math.round(mix[n]||0)+'%').join(' · '):origin),
      h('small',{},[p?.tone,p?.tuning,p?.meter,p?.tradition].filter(Boolean).join(' · ')),
      p?h('b',{style:{color:ink(p.group)}},pulls[p.group]?.meta.tendency?.traits.join(' · ')):'');
  }
  preview(saved);
  /** @param {PointerEvent} e */
  function drag(e){
    if(e.button>0||!item.enabled)return;
    const box=plot.getBoundingClientRect();
    if(!box.width||!box.height)return;
    tip.hidden=true;
    let mix=saved;
    /** @param {PointerEvent} p */
    function trace(p){
      const x=Math.max(0,Math.min(1,(p.clientX-box.left)/box.width));
      const y=Math.max(0,Math.min(1,(p.clientY-box.top)/box.height));
      mix=net.blend(x,y,box.width/box.height);
      preview(mix,{x,y});
    }
    if(W.S88Hold.start(e,{move:trace,cancel(){state.holding=false;preview(saved);},
      end(){state.holding=false;state.goal=Object.keys(mix)[0]||'';return send(item,{mix});}})){
      state.holding=true;trace(e);
    }
  }
  /** @param {string} name */
  const hear=name=>send(item,{mix:name===origin?{}:{[name]:100}});
  const select=h('select',{'aria-label':msg('gs-route'),'data-k':'gs-select',
    onchange:(/** @type {Event & {target:{value:string}}} */ e)=>{state.goal=e.target.value;return hear(state.goal);}},
    !stop&&h('option',{value:'',selected:true,disabled:true},msg('gs-route')),
    [...byName.keys()].sort().map(name=>h('option',{value:name,selected:name===goal},name)));
  const via=h('div',{class:'gs-net-bar'},h('small',{},msg('gs-via')));
  for(const lens of /** @type {const} */ (['w','sound','tone','world'])){
    via.append(h('button',{type:'button','aria-pressed':String(state.lens===lens),'data-k':'gs-'+lens,
      onclick:()=>{state.lens=lens;refresh();}},msg('gs-route-'+lens)));
  }
  const steps=h('div',{class:'gs-net-steps'});
  const current=Object.keys(saved)[0]||origin;
  if(way.length){
    for(const p of way)steps.append(h('button',{type:'button','data-k':'gs-hop-'+p.name,
      'aria-pressed':String(current===p.name),onclick:()=>hear(p.name)},p.name));
  }else if(stop){
    const i=points.indexOf(stop);
    steps.append(h('small',{},msg('gs-near')));
    for(const e of links.filter(e=>e.i===i||e.j===i).sort((a,b)=>b[state.lens]-a[state.lens]).slice(0,5)){
      const p=dot(e.i===i?e.j:e.i);
      steps.append(h('button',{type:'button',onclick:()=>{state.goal=p.name;return hear(p.name);}},p.name));
    }
  }
  return h('div',{class:'gs-instrument gs-net'},
    h('div',{class:'gs-net-bar'},h('h3',{},item.label),select,
      P.action(visit.label,{disabled:!stop||!visit.enabled,onclick:()=>send(visit,{name:goal})}),
      P.action(msg('gs-net-clear'),{disabled:!Object.keys(saved).length,onclick:()=>{state.goal='';return send(item,{mix:{}});}})),
    h('small',{},msg('gs-net-help')),h('div',{class:'gs-net-field'},plot),read,via,steps);
}

/** Vertical faders are independent. The marks show exactly where a new
 * sound enters. Only the song's time axis gets a continuous curve.
 * @param {StudioRecipeItem[]} items @param {StudioSend} send @param {ExplorerState} state */
function tendencies(items,send,state){
  const caption=h('div',{class:'gs-evidence','aria-live':'polite'});
  const rack=h('div',{class:'gs-pulls'});
  for(const [j,item] of items.entries()){
    const profile=sure(item.meta.tendency,'tendency'),at=Number(item.fields[0]?.value);
    const value=h('output',{}),lane=h('div',{class:'gs-lane'},h('i',{}));
    const voices=profile.sounds.flatMap((sound,j)=>{
      if(!sound||M.band?.singsWords(sound))return [];
      const threshold=profile.thresholds[j];
      lane.append(h('span',{style:{bottom:threshold+'%'}}));
      return [sound+' · '+threshold+'%'];
    });
    const dialNames=Object.keys(profile.dials).map(k=>W.S88App.designGenreParts.dialOf(k)?.label).join(' · ');
    function inspect(){
      state.picked=item.key;
      caption.replaceChildren(h('b',{},item.label),h('span',{},dialNames),
        h('small',{},voices.join('   /   ')),
        h('small',{},msg('gs-examples',{count:profile.count,examples:profile.examples.join(', ')})));
    }
    /** @param {number} n */
    function show(n){
      fader.setAttribute('aria-valuenow',String(n));fader.setAttribute('aria-valuetext',n+'%');
      fader.style.setProperty('--pull',n+'%');value.textContent=n+'%';
    }
    /** @param {number} n */
    const commit=n=>n===at?undefined:send(item,{value:n});
    /** @param {PointerEvent} e */
    function drag(e){
      if(e.button>0||!item.enabled)return;
      const box=lane.getBoundingClientRect();
      if(!box.height)return;
      let v=at;
      /** @param {PointerEvent} p */
      const move=p=>{v=Math.round(100*Math.max(0,Math.min(1,(box.bottom-p.clientY)/box.height)));show(v);};
      if(W.S88Hold.start(e,{move,cancel(){state.holding=false;show(at);},end(){state.holding=false;return commit(v);}})){
        state.holding=true;inspect();move(e);
      }
    }
    /** @param {KeyboardEvent} e */
    function key(e){
      const step=e.shiftKey?10:1;
      /** @type {Record<string,number>} */
      const moves={ArrowUp:at+step,ArrowRight:at+step,ArrowDown:at-step,ArrowLeft:at-step,
        PageUp:at+10,PageDown:at-10,Home:0,End:100,Delete:0};
      const n=moves[e.key];
      if(n===undefined)return;
      e.preventDefault();e.stopPropagation();return commit(Math.min(100,Math.max(0,n)));
    }
    const fader=h('div',{role:'slider',tabindex:0,class:'gs-pull','data-k':item.key,'aria-label':item.label,
      'aria-orientation':'vertical','aria-valuemin':0,'aria-valuemax':100,'aria-description':voices.join(', '),
      onkeydown:key,onfocus:inspect,onpointerenter:()=>{if(!state.holding)inspect();}},
      value,h('div',{class:'gs-grab',onpointerdown:drag},lane),h('b',{},item.label));
    fader.style.setProperty('--tone',ink(j));
    show(at);rack.append(fader);
    if(!state.picked||state.picked===item.key)inspect();
  }
  return h('div',{class:'gs-instrument'},h('h3',{},msg('gs-tendencies')),h('small',{},msg('gs-tendency-help')),rack,caption);
}

/** The composition engine integrates a piecewise linear function over
 * each section. Preview with that very integrator, including unequal bars.
 * @param {StudioRecipeItem} item @param {StudioSend} send @param {ExplorerState} state */
function energy(item,send,state){
  const sections=sure(item.meta.timeline,'energy timeline'),total=sections.reduce((n,s)=>n+s.bars,0);
  const value=item.fields[0]?.value,manual=Array.isArray(value);
  const levels=sections.map(s=>s.level);
  const line=manual?value.map(Number):Array.from({length:total+1},(_,j)=>{
    let end=0;
    return sections.find(s=>(end+=s.bars)>j)?.level??levels.at(-1)??0;
  });
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  svg.append(path);
  const strip=h('div',{class:'gs-energy-plot'},svg),names=h('div',{class:'gs-energy-names'});
  const bars=sections.map(s=>{
    const style={flex:s.bars+' 0 0'};
    names.append(h('b',{style,title:s.label},s.label));
    const bar=h('div',{style,title:s.label},h('i',{}),h('small',{}));
    strip.append(bar);return bar;
  });
  /** @param {number[]} sums @param {boolean} drawn */
  function show(sums,drawn){
    path.setAttribute('d',drawn?line.map((n,i)=>(i?'L':'M')+100*i/(line.length-1)+' '+(100-n)).join(' '):'');
    bars.forEach((el,j)=>{
      el.style.setProperty('--level',sums[j]+'%');
      sure(el.querySelector('small'),'level').textContent=sums[j]+'%';
    });
  }
  show(levels,manual);
  strip.addEventListener('pointerdown',e=>{
    if(e.button>0)return;
    const box=strip.getBoundingClientRect(),original=line.slice();
    let last=-1;
    /** @param {PointerEvent} p */
    function trace(p){
      const j=Math.round((line.length-1)*Math.max(0,Math.min(1,(p.clientX-box.left)/box.width)));
      const v=Math.round(100*Math.max(0,Math.min(1,(box.bottom-p.clientY)/box.height)));
      const start=line[last]??0;
      if(last!==-1&&last!==j)for(let x=last+Math.sign(j-last);x!==j;x+=Math.sign(j-last))
        line[x]=Math.round(start+(v-start)*(x-last)/(j-last));
      line[j]=v;last=j;
      show(sure(M.band,'composer').sectionLevels(line.map(n=>n/100),sections),true);
    }
    if(W.S88Hold.start(e,{move:trace,cancel(){
      state.holding=false;line.splice(0,line.length,...original);show(levels,manual);
    },end(){state.holding=false;return send(item,{value:line});}})){
      state.holding=true;trace(e);
    }
  });
  return h('div',{class:'gs-instrument'},h('h3',{},item.label),h('small',{},msg('gs-energy-help')),
    h('div',{class:'gs-shape-actions'},Object.keys(W.S88GenreSpl.WORDS.energy||{}).map(v=>
      P.action(v,{'aria-pressed':String(v===value),onclick:()=>send(item,{value:v})}))),
    h('div',{class:'gs-pan'},h('div',{style:{'min-width':sections.length*78+'px'}},strip,names)));
}

/** Every rule is reachable from the same instrument. The family and the
 * choices are projected by the compiler, never selected by genre name.
 * @param {StudioNetwork|undefined} net @param {StudioRecipeItem[]} tools @param {StudioRecipeItem[]} rules @param {StudioSend} send
 * @param {ContourState} shape @param {ExplorerState} state @param {()=>void} refresh */
function exploreRules(net,tools,rules,send,shape,state,refresh){
  const batch=tools.find(i=>i.meta.kind==='contour'),axes=rules.filter(i=>i.meta.dial);
  const pulls=tools.filter(i=>i.meta.kind==='tendency'),time=tools.find(i=>i.meta.kind==='energy');
  /** @type {Map<string,StudioRecipeItem[]>} */
  const banks=new Map();
  const graph=tools.find(i=>i.meta.kind==='graph'),visit=tools.find(i=>i.meta.kind==='visit');
  if(net&&graph&&visit)banks.set(graph.label,[]);
  if(pulls.length)banks.set(msg('gs-tendencies'),pulls);
  if(batch&&axes.length)banks.set(batch.label,axes);
  if(time)banks.set(time.label,[]);
  for(const rule of rules){
    if(rule.meta.dial)continue;
    const name=rule.meta.family||msg('gs-controls');
    banks.set(name,[...banks.get(name)||[],rule]);
  }
  if(!banks.has(state.bank))state.bank=[...banks.keys()][0]||'';
  const nav=h('div',{class:'gs-banks'}),views=h('article',{'data-part':'rules'});
  for(const [name,items] of banks){
    const selected=state.bank===name;
    const thumb=h('span',{class:'gs-sample','aria-hidden':'true'});
    for(const i of items.slice(0,16)){
      const f=i.fields[0];
      if(!f)continue;
      const v=f.kind==='number'?(Number(f.value)-(f.min??0))/((f.max??100)-(f.min??0)||1):
        (f.value===false?0:f.value===true?1:.45);
      thumb.append(h('i',{style:{height:(12+88*v)+'%'}}));
    }
    nav.append(h('button',{type:'button','aria-pressed':String(selected),'data-k':'bank-'+name,
      onclick:()=>{state.bank=name;refresh();}},h('b',{},name),thumb));
    const view=h('div',{class:'gs-family'});
    view.hidden=!selected;
    if(net&&graph&&visit&&name===graph.label){
      if(selected)view.append(genreMap(net,pulls,graph,visit,send,state,refresh));
    }else if(name===msg('gs-tendencies'))view.append(tendencies(items,send,state));
    else if(batch&&name===batch.label)view.append(contour(axes,batch,send,shape,refresh));
    else if(time&&name===time.label)view.append(energy(time,send,state));
    else{
      const list=h('div',{class:'gs-options'},h('h3',{},name));
      for(const item of items){
        const f=item.fields[0];
        const about=item.meta.description||item.tip;
        const small=f?.kind==='choice'&&(f.choices?.length??0)<=8;
        const control=small||f?.kind!=='choice'?P.mapControl(item,(_,values,group)=>send(item,values,group)):
          h('select',{'data-key':item.key,'aria-label':item.label,disabled:!item.enabled,
            onchange:(/** @type {Event & {target:{value:string}}} */ e)=>send(item,{[f.name]:f.choices?.[Number(e.target.value)]?.value})},
            f.choices?.map((c,n)=>h('option',{value:n,selected:c.value===f.value},c.label)));
        list.append(h('div',{class:'gs-rule'},f?.kind==='choice'&&h('b',{},item.label),control,
          h('small',{},[about,item.meta.condition].filter(Boolean).join(' '))));
      }
      view.append(list);
    }
    views.append(view);
  }
  return h('div',{class:'gs-explorer'},nav,views);
}

/** @param {StudioRecipeItem} item @param {StudioSend} send */
function fieldControl(item,send){
  const f=item.fields[0],plain=()=>P.mapControl(item,(_,values,group)=>send(item,values,group));
  if(!f) return plain();
  if(item.meta.kind==='lyrics'){
    const area=h('textarea',{'data-key':item.key,rows:4,required:f.required,'aria-label':item.label,dir:'auto'});
    area.value=String(f.value??'');
    return h('form',{onsubmit:(/** @type {SubmitEvent} */ e)=>{
      e.preventDefault();
      const value=area.value.trim();
      if(f.required&&!value) return undefined;
      area.blur?.();
      return send(item,{[f.name]:value});
    }},h('label',{},h('b',{},item.label),area),P.action(msg('gs-apply-words'),{type:'submit',disabled:!item.enabled}));
  }
  if(f.kind==='text'){
    const input=h('input',{value:f.value,'data-key':item.key,'aria-label':item.label,
      required:f.required??true,maxlength:item.meta.max,spellcheck:'false'});
    return h('form',{onsubmit:(/** @type {SubmitEvent} */ e)=>{
      e.preventDefault();input.blur?.();return send(item,{[f.name]:input.value});
    }},
      input,P.action(item.label,{type:'submit',disabled:!item.enabled}));
  }
  if(f.kind==='boolean')return P.action(item.label,{'aria-pressed':String(!!f.value),disabled:!item.enabled,
    onclick:()=>send(item,{[f.name]:!f.value})});
  if(f.kind==='number') return h('div',{title:item.meta.condition||item.meta.description},plain());
  const choices=f.choices||[];
  return h('label',{class:'gs-field',title:item.why||item.meta.condition||item.meta.description||item.tip},h('b',{},item.label),
    choices.length>8?h('select',{'data-key':item.key,disabled:!item.enabled,onchange:choose},
      choices.map((c,n)=>h('option',{value:n,selected:c.value===f.value},c.label))):plain());
  /** @param {Event & { target: { value: string } }} e */
  function choose(e){ return send(item,{[item.fields[0]?.name||'value']:choices[Number(e.target.value)]?.value}); }
}

// Expand just the paths the musician opens. Branch keys survive changes to
// names, note counts and pitches. No polling or DOM lookup in the compiler.
/** @param {StudioRecipeMap} studio @param {StudioSend} send @param {string} query @param {Set<string>} opened */
function outline(studio,send,query,opened){
  const items=new Map(studio.read().map(p=>[p.key,p]));
  const input=h('input',{type:'search',placeholder:msg('gs-filter-map'),'aria-label':msg('gs-filter-map')});
  input.value=query;
  const list=h('div',{}),branches=studio.outline();
  /** @param {StudioRecipeItem} item */
  function control(item){
    if(item.fields.length<=1)return fieldControl(item,send);
    return h('div',{class:'gs-event-fields'},item.fields.map(f=>{
      const part={...item,key:item.key+'-'+f.name,label:f.label,fields:[f]};
      return fieldControl(part,(_,values,group)=>send(item,values,group));
    }));
  }
  /** @param {string} key @param {string} title @param {boolean} expand @param {(rows:HTMLElement)=>void} fill */
  function folder(key,title,expand,fill){
    const rows=h('div',{}),detail=h('details',{'data-branch':key},h('summary',{},title),rows);
    const paint=()=>{if(detail.open&&!rows.childElementCount)fill(rows);};
    detail.ontoggle=paint;
    if(opened.has(key)||expand){detail.open=true;paint();}
    return detail;
  }
  /** @param {StudioScoreNode} branch @param {string[]} words */
  function scoreNode(branch,words){
    const label=branch.title+(branch.written?' · '+msg('gs-written'):'');
    const text=(label+' '+(branch.search||'')).toLowerCase();
    const rest=words.filter(w=>!text.includes(w));
    const detail=folder(branch.key,label,!!words.length&&branch.children.length>0,rows=>{
      const controls=studio.expand(branch.key),tools=h('div',{class:'gs-score-tools'});
      for(const item of controls){
        if(item.bind.op==='remove')continue;
        if(item.bind.op==='edit'){
          const remove=controls.find(x=>x.bind.op==='remove'&&x.bind.i===item.bind.i);
          rows.append(folder(item.key,item.label+' · '+item.meta.detail,false,box=>{
            box.append(control(item),h('div',{class:'gs-score-command'},h('code',{},item.command),remove&&control(remove)));
          }));
        }else tools.append(control(item));
      }
      if(tools.childElementCount)rows.append(tools);
      for(const child of branch.children){
        if(rest.length&&!matches(child,rest))continue;
        rows.append(scoreNode(child,rest));
      }
    });
    if(branch.first!=null){detail.dataset.first=String(branch.first);detail.dataset.last=String(branch.last);}
    return detail;
  }
  /** @param {StudioScoreNode} b @param {string[]} words @returns {boolean} */
  function matches(b,words){
    const text=(b.title+' '+(b.search||'')).toLowerCase();
    const rest=words.filter(w=>!text.includes(w));
    return !rest.length||b.children.some(child=>matches(child,rest));
  }
  function filter(){
    const words=input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    list.replaceChildren();
    for(const [index,{title,entries,children}] of branches.entries()){
      if(children){
        const terms=words.filter(w=>!title.toLowerCase().includes(w)&&!('design.genre.event').includes(w));
        const hits=terms.length?children.filter(b=>matches(b,terms)):children;
        if(hits.length)list.append(h('h4',{},title),...hits.map(b=>scoreNode(b,terms)));
        continue;
      }
      const found=entries.filter(e=>{
        const text=[title,e.id,e.label,e.key,e.detail].join(' ').toLowerCase();
        return words.every(w=>text.includes(w));
      });
      if(!found.length)continue;
      list.append(folder('branch-'+index,title+' · '+found.length,!!words.length&&found.length<=20,rows=>{
        for(const e of found){
          const p=e.key&&items.get(e.key);
          rows.append(h('div',{class:'gs-map-entry'},h('div',{},h('code',{},e.id),h('small',{},e.detail)),
            p?control(p):h('b',{},e.label)));
        }
      }));
    }
  }
  const here=P.action(msg('gs-open-playing'),{onclick:()=>{
    const now=studio.now();if(!now)return;
    input.value='';filter();
    const section=Array.from(list.querySelectorAll('details[data-first]')).find(el=>
      Number(el.getAttribute('data-first'))<=now.absolute&&Number(el.getAttribute('data-last'))>=now.absolute);
    section?.setAttribute('open','');
    section?.scrollIntoView({block:'nearest'});
  }});
  input.oninput=filter;filter();
  return h('article',{class:'gs-outline'},h('h3',{},msg('gs-map')),h('p',{},msg('gs-score-help')),
    h('div',{class:'gs-score-command'},input,items.has('studio-hear')?control(sure(items.get('studio-hear'),'hear')):here),list);
}

// Layout is defined by the projection. The renderer has no genre names,
// player rules, song state or command ids.
/** @param {StudioRecipeItem[]} items @param {StudioSend} send */
function panel(items,send){
  const first=sure(items[0],'control'),{title,about,accent,saved}=first.meta;
  /** @param {string} kind */
  const controls=kind=>items.filter(i=>i.meta.kind===kind);
  const cells=items.filter(i=>i.meta.column!=null);
  /** @param {string} kind @param {string} cls */
  function tiles(kind,cls){
    const list=controls(kind);
    return !!list.length&&h('div',{class:cls},list.map(i=>h('button',{type:'button','data-accent':i.meta.accent,
      'aria-pressed':i.pressed==null?null:String(i.pressed),'data-key':i.key,
      title:i.why||i.meta.detail||i.tip,disabled:!i.enabled,onclick:()=>send(i)},
      i.meta.motif&&miniature(i.meta.motif),h('b',{},i.label),h('small',{},i.meta.detail))));
  }
  /** @param {StudioRecipeItem} item */
  const control=item=>fieldControl(item,send);
  /** @param {string} kind @param {string} [cls] */
  function row(kind,cls='gs-tools'){
    const list=controls(kind);
    if(!list.length) return false;
    if(!list[0]?.meta.family) return h('div',{class:cls},list.map(control));
    /** @type {Map<string | undefined, StudioRecipeItem[]>} */
    const families=new Map();
    for(const item of list) families.set(item.meta.family,[...families.get(item.meta.family)||[],item]);
    return [...families].map(([name,fields])=>h('fieldset',{class:'gs-family'},
      h('legend',{},name),h('div',{class:cls},fields.map(control))));
  }
  const sheet=cells.length&&grid(cells,send);
  return h('article',{'data-part':first.group,'data-accent':accent},
    !saved&&h('h3',{},title),!saved&&about&&h('small',{},about),tiles('jump','gs-bank gs-jumps'),tiles('tile','gs-bank'),tiles('chord','gs-chords'),
    row('tools'),row('lyrics','gs-lyrics'),row('write'),row('setting','gs-settings'),
    !!controls('instrument').length&&h('div',{class:'gs-device'},tiles('effect','gs-bank'),
      h('h3',{},controls('instrument')[0]?.meta.family),row('instrument','gs-settings')),
    !!controls('sweep').length&&h('div',{class:'gs-sweeps'},h('b',{},msg('gs-automation')),
      h('small',{},msg('gs-sweep-help')),row('sweep','gs-settings')),
    !!controls('tone').length&&h('div',{class:'gs-motion'},h('b',{},msg('gs-cycle')),
      h('small',{},msg('gs-cycle-help')),row('tone','gs-settings')),
    !!controls('player').length&&h('details',{},h('summary',{},msg('gs-player-settings')),row('player','gs-settings')),
    !!sheet&&h('div',{class:'gs-tools'},arrows(sheet),h('small',{},
      cells.some(i=>i.meta.kind==='pitch'||i.meta.kind==='draw')?msg('gs-gesture')+' '+msg('gs-draw'):msg('gs-drumming'))),
    !!sheet&&sheet,!!controls('variation').length&&h('b',{},controls('variation')[0]?.meta.rule),
    tiles('variation','gs-bank'),row('rule','gs-settings'),!controls('instrument').length&&row('effect'));
}

/** What an edit changed, from the bar that plays on @param {StudioImpact} impact @param {StudioNow | null} now */
function told({changes,label,scope,condition},now){
  const at=changes.find(c=>c.absolute>=(now?.absolute||1))||changes[0];
  if(!at) return [msg(scope==null?'gs-no-change':'gs-no-loop-change',{label}),condition].filter(Boolean).join(' ');
  return msg('gs-impact',{label,section:at.section,bar:at.absolute,
    players:at.players.map(p=>p.name).join(', ')||msg('gs-whole-mix')});
}
// One column per actual bar, aligned across every player. Changes come
// from the two compiled takes, including entrances and newly silent bars.
/** @param {StudioBar[]} bars @param {StudioRecipeItem[]} players @param {StudioRecipeItem[]} form
 * @param {StudioImpact|null} impact @param {StudioSend} send @param {()=>void} visit */
function bandMap(bars,players,form,impact,send,visit){
  const line=h('div',{class:'gs-needle','aria-hidden':'true'});
  const changes=new Map(impact?.changes.map(c=>[c.absolute,c]));
  const sections=new Map(form.flatMap(i=>i.meta.index==null?[]:[[i.meta.index,i]]));
  const names=h('div',{class:'gs-names'},h('b',{},msg('gs-form')),players.map(p=>
    h('button',{type:'button','data-key':p.key,'data-accent':p.meta.accent,title:p.label,
      disabled:!p.enabled,onclick:()=>send(p)},p.label.split(' · ')[0])));
  const chart=h('div',{class:'gs-score',style:{'--bars':bars.length}},line);
  for(const b of bars){
    if(b.bar!==1)continue;
    const item=sections.get(b.index);
    chart.append(h('button',{type:'button',title:item?.label||b.section,
      class:bars.slice(b.absolute-1,b.absolute-1+b.length).some(bar=>changes.get(bar.absolute)?.global)?'gs-changed':'',
      style:{'grid-column':'span '+b.length},onclick:async()=>{if(!item||await send(item))visit();}},
      h('small',{},b.absolute),b.section));
  }
  for(const p of players){
    const seat=p.meta.target||'';
    const row=h('div',{class:'gs-staff','data-accent':p.meta.accent},bars.map(b=>{
      const part=b.playing[seat],change=changes.get(b.absolute);
      const changed=change?.players.some(q=>q.seat===seat);
      return h('span',{class:changed?'gs-changed':'',title:[b.absolute,b.section,part?.name,part?.change].filter(Boolean).join(' · '),
        'data-entry':b.bar===1?'':null},part&&h('i',{style:{height:Math.min(100,32+part.notes.length*5)+'%'}}));
    }));
    chart.append(row);
  }
  const view=h('div',{class:'gs-song'},h('div',{class:'gs-caption'},h('h3',{},msg('gs-band-map')),
    !!impact?.changes.length&&h('small',{class:'gs-legend'},msg('gs-heard-change'))),
    bars.length?h('div',{class:'gs-pan'},h('div',{class:'gs-chart'},names,chart)):h('small',{},msg('gs-hear-map')));
  /** @param {StudioNow|null} now */
  function follow(now){
    line.hidden=!now;
    if(now) line.style.left=(now.absolute-1+now.step/now.steps)*100/bars.length+'%';
  }
  return {view,follow};
}

/** @param {HTMLElement} box @param {StudioCommandMap} map @param {() => void} back
 * @param {StudioRecipeMap} studio @param {{ openArrange?(): void } | null} [host] @returns {StudioMounted} */
function editor(box,map,back,studio,host){
  /** @type {ContourState} */
  const state={pin:null,current:'',holding:false};
  /** @type {ExplorerState} */
  const explorer={bank:'',picked:'',holding:false,goal:'',origin:'',lens:'w'};
  let page='explore';
  const body=h('div',{}), status=h('div',{role:'status'}), root=h('section',{class:'pl gs-editor'},body,status);
  box.replaceChildren(root);
  let dirty=true,busy=false;
  /** @type {number | null} */
  let frame=null;
  /** the note just moved, to put the hand back on it @type {{ group: string, s?: unknown, n?: unknown } | null} */
  let moved=null;
  /** the part to show @type {string | null} */
  let target=null;
  /** moves what plays: the cursors, the meters, the position */
  let update=()=>{};
  const refresh=()=>{dirty=true;};
  /** @param {StudioRecipeItem} i @param {StudioJson} [values] @param {string} [group]
   * @returns {Promise<boolean | undefined>} */
  async function send(i,values,group){
    if(busy||!i.enabled){status.textContent=i.why;return undefined;}
    const ask=i.meta.confirm||W.S88GenreStudio.replaces?.(i,values);
    if(ask&&!W.confirm(ask)) return undefined;
    try{
      busy=true;
      /** @type {StudioHow} */
      const how={...group!==undefined&&{group},confirmed:!!ask};
      const result=await map.run(i.key,values,how);
      if(result.ok&&i.meta.target) target=i.meta.target;
      if(result.ok&&i.meta.kind==='move') moved={group:i.group,...values};
      status.textContent=result.ok?(i.meta.saved?msg('gs-saved'):''):result.why;
      if(result.ok&&i.meta.exit) host?.openArrange?.();
      return result.ok;
    }catch(e){status.textContent=e instanceof Error?e.message:String(e);W.S88Faults?.error('Studio',e);return undefined;}
    finally{busy=false;refresh();}
  }
  function draw(){
    /** @type {(Element & { dataset?: DOMStringMap }) | null} */
    const active=document.activeElement;
    const focus=active?.dataset;
    const nodes=()=>Array.from(body.querySelectorAll('.gs-grid,.gs-bank,.gs-chords,.gs-pan,.gs-pages,.gs-monitor,.gs-banks,.gs-pulls'));
    const scroll=nodes().map(e=>[e.scrollLeft,e.scrollTop]);
    let top=root.scrollTop;
    const opened=Array.from(body.querySelectorAll('article')).filter(el=>el.querySelector('details')?.open).map(el=>el.dataset.part);
    /** @type {Map<string, StudioRecipeItem[]>} */
    const groups=new Map();
    for(const item of map.read().filter(isControl)){
      const list=groups.get(item.group);
      if(list) list.push(item);
      else groups.set(item.group,[item]);
    }
    const tools=groups.get('studio')||[], {title,about}=sure(tools[0],'tools').meta;
    groups.delete('studio');
    const home=P.action(msg('gs-title'),{onclick:back},{symbol:'left'});
    const head=h('header',{},home,h('div',{},h('strong',{},title),h('br'),h('small',{},about)),
      tools.filter(i=>i.meta.kind==='tools').map(i=>P.mapControl(i,(_,values,group)=>send(i,values,group))));
    const position=h('strong',{class:'gs-position'});
    /** each player's button @type {Map<unknown, { info: HTMLElement, button: HTMLElement, muted: boolean }>} */
    const meters=new Map();
    const monitor=h('div',{class:'gs-monitor'},position,tools.filter(i=>i.meta.kind==='monitor').map(i=>{
      const info=h('small',{}),name=msg(i.pressed?'gs-unmute-player':'gs-mute-player',{player:i.label});
      const button=h('button',{type:'button','data-key':i.key,'data-accent':i.meta.accent,
        'aria-label':name,title:name,'aria-pressed':String(i.pressed),onclick:()=>send(i)},
        h('b',{},name),info);
      meters.set(i.bind.seat,{info,button,muted:!!i.pressed});
      return button;
    }));
    const impact=studio.impact(),cue=h('output',{class:'gs-impact','aria-live':'polite'});
    const affected=new Set(impact?.changes.map(c=>c.index));
    const rules=groups.get('rules')||[];
    groups.delete('rules');
    const jumps=tools.filter(i=>i.meta.kind==='jump');
    const pages=new Map([['explore',msg('gs-explore')]]);
    for(const [group,list] of groups){
      const seat=tools.find(i=>i.meta.kind==='monitor'&&i.bind.seat===group);
      pages.set(group,seat?.label||(group==='form'?msg('gs-form'):list[0]?.meta.title||group));
    }
    pages.set('outline',msg('gs-map'));
    const switching=!!target;
    if(target){page=target;target=null;top=0;}
    if(!pages.has(page))page='explore';
    /** @param {string} name */
    function visit(name){target=name;refresh();}
    const nav=h('nav',{class:'gs-pages'},[...pages].map(([key,label])=>{
      const jump=jumps.find(i=>i.meta.target===key);
      return h('button',{type:'button','data-k':'page-'+key,'data-page':key,'data-accent':jump?.meta.accent,'aria-pressed':String(key===page),
        title:jump?.label||label,onclick:()=>visit(key)},label);
    }));
    const song=bandMap(studio.voices(),jumps,groups.get('form')||[],impact,send,()=>visit('form'));
    const explore=h('div',{class:'gs-explore'},exploreRules(studio.network(),tools,rules,send,state,explorer,refresh),
      song.view,panel(tools.filter(i=>i.meta.kind==='jump'||i.meta.kind==='write'),send));
    explore.hidden=page!=='explore';
    const articles=[...groups.values()].filter(list=>list[0]?.group!=='labs'||page==='labs').map(list=>panel(list,send));
    for(const article of articles)article.hidden=article.dataset.part!==page;
    if(page==='outline'){
      const search=body.querySelector('.gs-outline input[type=search]');
      const opened=new Set(Array.from(body.querySelectorAll('.gs-outline details[open]')).map(el=>el.getAttribute('data-branch')||''));
      articles.push(outline(studio,send,search instanceof HTMLInputElement?search.value:'',opened));
    }
    body.replaceChildren(head,h('div',{class:'gs-live'},monitor,nav,cue),explore,...articles);
    /** the button of each section @type {Map<number, HTMLElement>} */
    const sections=new Map();
    /** @type {{ group: string, line: HTMLElement, count: number, k: unknown }[]} */
    const lines=[];
    for(const el of articles){
      const group=el.dataset.part||'',list=groups.get(group)||[];
      const details=el.querySelector('details');
      if(details&&opened.includes(group)) details.open=true;
      /** @type {HTMLElement | null} */
      const line=el.querySelector('.gs-cursor');
      const cell=list.find(i=>i.meta.column!=null);
      if(line&&cell) lines.push({group,line,count:cell.meta.count||1,k:cell.bind.k??0});
      const places=new Map(list.flatMap(i=>i.meta.index==null?[]:[[i.key,i.meta.index]]));
      if(places.size) el.querySelectorAll('button').forEach(button=>{
        const index=places.get(button.dataset.key||'');
        if(index!==undefined) sections.set(index,button);
      });
    }
    for(const [index,button] of sections) button.classList.toggle('gs-affected',affected.has(index));
    /** @type {string | undefined} */
    let previous;
    /** @type {StudioNow['playing'] | undefined} */
    let lastParts;
    update=()=>{
      const now=studio.now(),stamp=now?[now.absolute,now.beat,now.index].join('/'):'';
      if(!explore.hidden) song.follow(now);
      if(stamp!==previous||lastParts!==now?.playing){
        if(page==='outline')for(const el of body.querySelectorAll('.gs-outline details[data-first]'))
          el.classList.toggle('gs-sounding',!!now&&now.absolute>=Number(el.getAttribute('data-first'))&&now.absolute<=Number(el.getAttribute('data-last')));
        lastParts=now?.playing;
        previous=stamp;
        const text=impact?told(impact,now):'';
        if(impact&&cue.textContent!==text) cue.textContent=text;
        position.textContent=now?msg('gs-now',{section:(now.index+1)+' · '+now.section,bar:now.bar,bars:now.length,beat:now.beat}):msg('gs-ready');
        for(const [index,button] of sections) button.classList.toggle('gs-playing',index===now?.index);
        for(const [seat,{info,button,muted}] of meters){
          const part=now?.playing[String(seat)];
          button.classList.toggle('gs-playing',!!part);
          info.textContent=muted?msg('gs-muted'):!now?'':part?[part.name,part.change,part.sweeping&&'↗'].filter(Boolean).join(' · '):msg('gs-resting');
        }
      }
      position.style.setProperty('--progress',now?100*(now.bar-1+now.step/now.steps)/now.length+'%':'0%');
      for(const {group,line,count,k} of lines){
        const part=now?.playing[group];
        line.hidden=!part||part.k!==k;
        if(!now||line.hidden) continue;
        const fraction=(((now.bar-1)*now.steps+now.step)%count)/count;
        line.style.left='calc(var(--gutter) + (100% - var(--gutter)) * '+fraction+')';
      }
    };
    nodes().forEach((e,j)=>{e.scrollLeft=scroll[j]?.[0]||0;e.scrollTop=scroll[j]?.[1]||0;});
    if(switching)nav.querySelector('[aria-pressed=true]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
    root.scrollTop=top;
    if(moved){
      const {group,s,n}=moved;
      const pitch=groups.get(group)?.find(i=>i.meta.kind==='pitch'&&i.meta.step===s&&i.fields[0]?.value===n);
      moved=null;
      if(pitch) body.querySelectorAll('button').forEach(e=>{if(e.dataset.key===pitch.key)e.focus({preventScroll:true});});
    }else if(focus&&!switching){
      const {key,k}=focus;
      /** @type {NodeListOf<HTMLElement>} */
      const marked=body.querySelectorAll('[data-key],[data-k]');
      Array.from(marked).find(e=>key&&e.dataset.key===key || k&&e.dataset.k===k)?.focus({preventScroll:true});
    }
  }
  function paint(){
    if(dirty&&!busy&&!state.holding&&!explorer.holding&&!P.dragging&&!P.typing&&!['INPUT','TEXTAREA'].includes(document.activeElement?.tagName||'')){dirty=false;draw();}
    update();
    frame=requestAnimationFrame(paint);
  }
  const off=map.subscribe(refresh), language=W.S88L10n.onChange?.(refresh);
  function rest(){if(frame!==null) cancelAnimationFrame(frame);frame=null;}
  function wake(){if(frame==null){refresh();paint();}}
  wake();
  return {rest,wake,close(){rest();off();language?.();root.remove();}};
}

/** @type {Window['S88GenreStudioLab']['mount']} */
async function mount(container,host,createAtlas){
  stop();
  const G=W.S88GenreStudio,A=W.S88App,C=W.S88C;
  let disposed=false;
  /** @type {{ destroy(): void } | null} */
  let atlas=null;
  function leave(){
    W.S88Field?.stop();
    atlas?.destroy(); atlas=null; history=null;
    if(C.when('design.genre.hearStop')) C.exec('design.genre.hearStop');
  }
  close=()=>{disposed=true;leave();container.replaceChildren();};
  C.get('band.newSong');C.get('design.genre.open');
  const band=sure(M.band,'the composer');
  await band.ready;
  await Promise.all(['genres','patches','kits'].map(k=>W.S88Drawers.ready(k)));
  /** @type {StudioAtlasMaker} */
  const build=createAtlas||await import('./lib/atlas/src/index.js').then(m=>m.createCommandAtlas);
  const D=A.designGenreParts;
  async function back(){
    leave();
    if(disposed) return;
    await C.exec('design.genre.refresh');
    if(disposed) return;
    const {genre,dirty}=D.current();
    const catalog=band.genres().map(g=>g.name).sort();
    /** the genres by family, as the picker of them has them @param {string[]} names @returns {[string,string[]][]} */
    const families=names=>{
      const family=new Map(Reflect.get(window,'S88GenrePicks')?.items().map((/** @type {{id:string,group:string}} */ x)=>[x.id,x.group])),by=new Map();
      for(const name of names){ const group=family.get(name)||msg('gs-title'); by.set(group,[...by.get(group)||[],name]); }
      return [...by].sort(([a],[b])=>a.localeCompare(b));
    };
    const initial=genre?.parent||M.song.band?.genre||catalog[0];
    /** @param {string} name */
    const option=name=>h('option',{value:name,selected:name===initial},name);
    const detail=h('div',{'aria-live':'polite'});
    const picker=h('select',{'aria-label':msg('gs-title'),onchange:()=>show(picker.value)},families(catalog).map(([label,names])=>h('optgroup',{label},names.map(option))));
    /** @param {'open' | 'blank'} [action] */
    async function choose(action){
      if(action){
        if(dirty&&!W.confirm(msg('gs-discard'))) return;
        await C.exec('design.genre.'+action,action==='open'?{name:picker.value}:{});
        await C.exec('design.genre.seed',{value:88});
        if(action==='blank') await C.exec('design.genre.sec.fill');
      }
      if(D.current().genre?.code) await A.designGenreRules();
      if(disposed) return;
      const studio=sure(G.recipe?.(),'recipe'),canvas=h('div',{class:'gs-atlas'});
      /** @type {StudioAtlasOptions['renderers']} */
      const renderers={genre:{draw:{glance},mount:(box,map)=>editor(box,map,back,studio,host)}};
      container.replaceChildren(canvas);
      history=studio.history;
      atlas=build(canvas,studio,{renderers,open:['studio']});
    }
    /** @param {string} name */
    function show(name){
      const g=sure(band.genre(name),'genre '+name);
      detail.replaceChildren(h('p',{},[g.tradition,g.place,band.pulse(g.meter).name,G.modeName?.(g.mode),g.bpm+' BPM'].filter(Boolean).join(' · ')),
        h('p',{},g.who?.filter(Boolean).join(' · ')));
    }
    container.replaceChildren(h('section',{class:'pl gs-landing'},h('div',{},
      h('h1',{},msg('gs-title')),
      W.S88Field&&h('div',{class:'pg-entry'},P.action(msg('pg-title'),{onclick:()=>W.S88Field.mount(container,host,back)},{symbol:'play',variant:'primary'}),h('span',{},msg('pg-about'))),
      h('p',{},msg('gs-about')),picker,detail,
      h('div',{class:'gs-actions'},
        P.action(msg('gs-edit'),{onclick:()=>choose('open')},{variant:'primary',symbol:'pencil'}),
        P.action(msg('gs-blank'),{onclick:()=>choose('blank')},{symbol:'plus'}),
        genre&&P.action(msg('gs-again',{name:genre.name}),{onclick:()=>choose()},{symbol:'right'})))));
    show(picker.value||catalog[0]||'');
  }
  await back();
}
W.S88GenreStudioLab={mount,stop,history:()=>history};
})(window);
