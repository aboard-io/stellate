(function (/** @type {typeof globalThis} */ root) {
'use strict';
/** @type {HTMLDialogElement | null} */
let current=null;
const close=()=>current?.close();
/** @type {S88VideoPanelApi['open']} */
function open(slot,run) {
  close();
  const {S88:M,S88Plain:P,S88VideoPatch:patch,S88VideoScore:score,S88VideoPlay:play}=root;
  const {h,range}=P, W=score.words;
  /** @param {string} k @returns {string} */
  const word=k=>W[k]??'';
  const thing=()=>patch.find(M.song,slot);
  const initialThing=thing();
  if(!initialThing) return;
  const monitor=initialThing.kind==='monitor', title=monitor?word('watch'):word('panel');
  /** @param {unknown} text @param {() => void} onclick @param {Record<string, unknown>} [props] */
  const button=(text,onclick,props)=>/** @type {HTMLButtonElement} */ (h('button',{type:'button',class:'pl-b',onclick,...props},text));
  const dialog=current=/** @type {HTMLDialogElement} */ (h('dialog',{class:'pl vs-desk','aria-label':title}));
  dialog.addEventListener('keydown',e=>{
    if (e.key==='Escape' && full) {e.preventDefault();expand();return;}
    const tgt=e.target;
    if (!(e.metaKey||e.ctrlKey) || e.key.toLowerCase()!=='z' || (tgt instanceof HTMLElement && tgt.tagName==='INPUT')) return;
    e.stopPropagation(); e.preventDefault();
    run(e.shiftKey?'edit.redo':'edit.undo');
  });
  const picture=/** @type {HTMLCanvasElement} */ (h('canvas',{role:'img','aria-label':title})), status=h('span',{role:'status'});
  const strip=h('div',{class:'vs-flow'}), shelf=h('div',{class:'vs-shelf',hidden:true});
  const area=h('div',{class:'vs-area'},strip);
  const transport=button(word('live'),()=>run(root.S88App.playing()?'transport.stop':'transport.play'));
  /** @type {Map<string, S88PlainRangeEl>} */
  const controls=new Map();
  /** @type {Map<string, HTMLCanvasElement>} */
  const taps=new Map();
  /** @type {Set<Element>} */
  const visible=new Set();
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries) {
      if(e.isIntersecting) visible.add(e.target);
      else visible.delete(e.target);
    }
    last='';
  },{root:area});
  let full=false,onScreen=false;
  const exposure=new IntersectionObserver(([entry])=>{
    onScreen=!!entry?.isIntersecting;
    if(onScreen) last='';
  });
  exposure.observe(dialog);
  const fill=button(P.icon('whole'),expand,{'aria-label':word('fill'),title:word('fill')});
  function expand() {
    full=dialog.classList.toggle('vs-full');
    fill.title=full?word('leave'):word('fill');
    fill.setAttribute('aria-label',fill.title);
    fill.replaceChildren(P.icon(full?'close':'whole'));
    last='';
  }
  let pending='',last='';
  /** @type {Song | null} */
  let seen=null;
  let layout='',raf=0,moveKey='';
  /** @type {HTMLElement | null} */
  let moving=null;
  /** @param {string} id @param {Record<string, unknown>} args @param {string} [merge] */
  function act(id,args,merge) {
    const ok=run('videosynth.'+id,{slot,...args},merge);
    status.textContent=ok===false?word('error'):'';
    return ok!==false;
  }
  /** @param {string} label @param {string} value @param {(v: string) => void} done */
  function field(label,value,done) {
    return h('label',{},label,h('input',{value,'data-field':label,maxlength:160,onchange:(/** @type {Event} */ e)=>{
      if(e.target instanceof HTMLInputElement) done(e.target.value);
    }}));
  }
  /** @param {string} key @param {string} value */
  function source(key,value) { act('source',{key,value}); }
  /** @type {Promise<Array<{ file: string; name: string }>> | null} */
  let photos=null;
  /** @type {Promise<Array<{ id: string; name: string }>> | null} */
  let mine=null;
  /** @param {HTMLSelectElement} element */
  function loadChoices(element) {
    if(element.dataset['ready']) return;
    element.dataset['ready']='1';
    const clips=element.dataset['field']==='clip';
    if(clips) {
      const footage=/** @type {{ mine(): Promise<Array<{ id: string; name: string }>> }} */ (root.S88Footage);
      const list=mine ||= footage.mine().catch(()=>[]);
      list.then(items=>{
        for(const item of items||[]) {
          const value='own:'+item.id;
          if(value!==element.value) element.append(h('option',{value},item.name));
        }
      });
    } else {
      const list=photos ||= /** @type {Promise<Array<{ file: string; name: string }>>} */ (root.S88L.fetchJSON('photos/index.json')).catch(()=>[]);
      list.then(items=>{
        for(const item of items||[]) {
          const value=item.file;
          if(value!==element.value) element.append(h('option',{value},item.name));
        }
      });
    }
  }
  /** @param {VideoPatchState} p */
  function inputs(p) {
    const tableTrack=/** @type {{ host?: { state?: { things?: VideoThing[] } } } | undefined} */ (/** @type {unknown} */ (M.song.tracks[patch.table(M.song)]));
    const clips=(tableTrack?.host?.state?.things||[])
      .filter(t=>['camera','kaleidoscope','scope'].includes(t.kind)||(monitor && t.kind==='videosynth'))
      .map(t=>(t.kind==='scope'?'scope:':t.kind==='videosynth'?'synth:':'camera:')+t.slot);
    const clip=p.clip || (monitor?clips.find(c=>c.startsWith('synth:'))||'film':'cat');
    /** @param {string} key @param {string} label */
    const choose=(key,label)=>/** @type {HTMLSelectElement} */ (h('select',{'data-field':key,'aria-label':word('pick')+' '+label,
      onchange:(/** @type {Event} */ e)=>{ if(e.target instanceof HTMLSelectElement) source(key,e.target.value); }}));
    const films=choose('clip',word('clip'));
    for (const v of new Set([clip,'film',...clips,...root.S88VideoEngine.BUILTIN_CLIPS.map(c=>c.id)]))
      films.append(h('option',{value:v},v==='film'?word('film'):v));
    const box=h('div',{class:'vs-input'},field(word('clip'),clip,v=>source('clip',v)),films);
    if (!monitor) {
      const photo=p.photo||'the-moon.png', images=choose('photo',word('photo'));
      images.append(h('option',{value:photo},photo));
      box.append(field(word('photo'),photo,v=>source('photo',v)),images,
        field(word('text'),p.text||word('message'),v=>source('text',v)));
    }
    const modeTags=[1,1,3,3,5];
    if(!monitor) [...box.children].forEach((e,i)=>{ if(e instanceof HTMLElement) e.dataset['mode']=String(modeTags[i]??0); });
    if(monitor) loadChoices(films);
    return box;
  }
  /** @param {string} key @returns {string} */
  const labelFor=key=>(monitor?score.tube:score.modules.flatMap(q=>q[1])).find(q=>q[0]===key)?.[1]??key;
  function closeRoute() {
    moving?.remove(); moving=null;
    controls.get(moveKey)?.focus({preventScroll:true});moveKey='';
  }
  /** @type {((m: VideoMoveSpec | undefined) => void) | null} */
  let syncRoute=null;
  /** @param {string} key */
  function routes(key) {
    /** @type {Array<[string, Record<string, unknown>]>} */
    const list=[[word('off'),{}],[word('one'),{by:'SLOW'}],[word('two'),{by:'SECOND'}],
      [word('signal'),{by:'LEVEL'}],[word('beat'),{by:'BEAT'}],[word('bar'),{by:'BAR'}]];
    M.song.tracks.forEach((t,track)=>{
      const name=(track+1)+' '+t.name;
      list.push([word('track')+' · '+name,{by:'TRACK',track}],[word('level')+' · '+name,{by:'METER',track}],
        [word('pitch')+' · '+name,{by:'PITCH',track}]);
      const tPatch=/** @type {{ lfo?: unknown[] } | undefined} */ (/** @type {unknown} */ (t.patch));
      const waves=root.S88Movers?.sound({t:track,pad:-1})?.lfo||tPatch?.lfo||[];
      waves.slice(0,4).forEach((_,lfo)=>list.push([word('lfo')+' '+(lfo+1)+' · '+name,{by:'LFO',track,lfo}]));
    });
    for (const l of M.song.automation||[]) if (l.target) list.push([word('line')+' · '+(/** @type {{ name?: string }} */ (l).name??''),{by:'LINE',lane:l.id}]);
    const curThing=thing();
    const now=curThing?patch.patch(curThing).moves[key]:undefined;
    const nowRec=/** @type {Record<string, unknown> | undefined} */ (/** @type {unknown} */ (now));
    if (now?.track===-1 && ['METER','TRACK','PITCH','LFO'].includes(now.by))
      list.push([word('room'),{by:now.by,track:-1}]);
    const pick=/** @type {HTMLSelectElement} */ (h('select',{'aria-label':word('route')},list.map(([name,o],i)=>
      h('option',{value:i,selected:!!o['by'] && Object.entries(o).every(([k,v])=>nowRec?.[k]===v)},name))));
    let deep=now?.deep??30;
    /** @param {string} [id] */
    const write=id=>act('move',{key,deep,...(list[pick.selectedIndex]?.[1]??{})},id);
    pick.onchange=()=>write();
    const depth=range({label:word('depth'),id:'depth',value:deep,min:-100,max:100,mid:0,
      set:(/** @type {number} */ v, /** @type {string | undefined} */ id)=>{deep=v; if (pick.selectedIndex) write(id);}});
    moveKey=key;
    moving?.remove();
    syncRoute=m=>{
      const mRec=/** @type {Record<string, unknown> | undefined} */ (/** @type {unknown} */ (m));
      const i=list.findIndex(([,o])=>!!o['by'] && Object.entries(o).every(([k,v])=>mRec?.[k]===v));
      pick.selectedIndex=Math.max(0,i);
      deep=m?.deep??30;
      if(depth.stands()!==deep) depth.sees(deep);
    };
    const def=(monitor?score.tube:score.modules.flatMap(q=>q[1])).find(q=>q[0]===key)?.[2]??0;
    moving=h('div',{class:'vs-route',role:'region','aria-label':word('route')+' '+labelFor(key)},
      h('strong',{},labelFor(key)),pick,depth,button(word('reset'),()=>set(key,def)),
      button(P.icon('close'),closeRoute,{'aria-label':word('routeClose'),title:word('routeClose')}));
    dialog.insertBefore(moving,area);
    pick.focus();
  }
  /** @param {string} key @param {number} value @param {string} [id] */
  function set(key,value,id) {
    const auto=root.S88App.auto;
    if (auto && (auto.state.rec || M.transport?.rec) && root.S88App.playing()) {
      root.S88C.exec('auto.point',{target:{track:patch.table(M.song),param:'vid.synth.'+slot+'.'+key.toLowerCase(),
        label:title+' '+slot+' '+labelFor(key)},val:value/100},{label:'RECORD AUTOMATION',merge:'auto.rec:'+slot+key});
    } else act('set',{key,value},id);
  }
  /** @param {VideoMoveSpec | undefined} m */
  function mark(m) {
    if(!m) return P.icon('curve',18);
    const trackVal=m.track??0;
    const num=trackVal===-1?patch.table(M.song)+1:trackVal+1;
    if(['SLOW','SECOND','LFO'].includes(m.by))
      return P.lfos(root.S88L10n.t('moving-wave',{index:m.by==='SLOW'?1:m.by==='SECOND'?2:(m.lfo??0)+1}));
    if(m.by==='LINE') return [P.icon('curve'),m.lane];
    if(m.by==='BAR'||m.by==='BEAT') return [P.icon('metro'),m.by==='BAR'?word('bar'):word('beat')];
    if(m.by==='LEVEL'||m.by==='METER') return [P.icon('audio'),m.by==='METER'?num:null];
    return [P.icon(m.by==='PITCH'?'over':'keys'),num];
  }
  /** @param {readonly [string, string, number, (readonly string[])?]} row @param {VideoPatchState} p */
  function slider([key,label,def,options],p) {
    const step=options?100/(options.length-1):1;
    /** @param {number} v */
    const format=v=>options?(options[Math.round(v/step)]??''):['RATE','FREQ'].includes(key)?
      String(root.S88Signal.cycles(v)):Math.round(v)+'%';
    const bar=range({label,id:key,min:0,max:100,value:p.set[key]??def,def,step,arrow:step,
      format,set:(/** @type {number} */ v, /** @type {string | undefined} */ id)=>set(key,Math.min(100,v),id)});
    controls.set(key,bar);
    if (p.moves?.[key]) bar.classList.add('vs-moving');
    const m=p.moves?.[key];
    /** @type {Record<string, string>} */
    const byWords={SLOW:word('one'),SECOND:word('two'),LEVEL:word('signal'),METER:word('level'),
      LINE:word('line'),TRACK:word('track'),BAR:word('bar'),BEAT:word('beat'),PITCH:word('pitch'),LFO:word('lfo')+' '+((m?.lfo??0)+1)};
    const tip=word('route')+' '+label+(m?' · '+(byWords[m.by]??m.by)+
      (m.track!=null && m.track>=0?' · '+(m.track+1):''):'');
    const move=button(mark(m),()=>routes(key),
      {'aria-label':tip,title:tip,'data-move':key,'data-by':m?.by,'aria-pressed':String(!!m)});
    return h('div',{class:'vs-row'},bar,move);
  }
  /** @param {string} socket */
  function connect(socket) {
    if (!patch.accepts(socket,pending)) {status.textContent=word('error');return;}
    act('patch',{socket,from:pending});
    pending='';
    for (const b of strip.querySelectorAll('[data-send]')) b.setAttribute('aria-pressed','false');
    build();
  }
  /** @param {string} selector */
  function go(selector) {
    const target=strip.querySelector(selector);
    if(target instanceof HTMLElement) {
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center'});
    }
  }
  /** @param {string} name @param {VideoPatchState} p */
  function output(name,p) {
    const send=button('● '+name,()=>{
      pending=pending===name?'':name;
      status.textContent=pending?name+' →':'';
      for (const b of strip.querySelectorAll('[data-send]'))
        if(b instanceof HTMLElement) b.setAttribute('aria-pressed',String(b.dataset['send']===pending));
    },{'data-send':name,'aria-pressed':String(name===pending),'aria-label':word('output')+' '+name});
    const links=Object.entries({...score.sockets,...p.wire}).filter(([,from])=>from===name)
      .map(([k])=>{
        const to=k==='Key'?'Mix':k==='Deflect'?'Scan':k;
        return button('→ '+to+(k!==to?' · '+k:''),()=>go('[data-socket="'+k+'"]'),{'data-to':k});
      });
    return h('div',{class:'vs-ports vs-out'},send,links);
  }
  /** @param {string} name @param {VideoPatchState} p */
  function ports(name,p) {
    const holes=[name,name==='Mix'?'Key':name==='Scan'?'Deflect':''].filter(k=>score.sockets[k]);
    return h('div',{class:'vs-ports'},holes.map(k=>{
      const from=p.wire?.[k]||score.sockets[k]||'', label=k===name?word('picture'):k==='Key'?word('key'):word('deflect');
      return button(label+' ◉ '+from,()=>pending?connect(k):go('[data-send="'+from+'"]'),
        {'data-socket':k,'aria-label':label+' · '+word('wire')+' '+from});
    }));
  }
  /** @param {string} key @param {VideoPatchState} p @returns {boolean} */
  function active(key,p) {
    const v=p.set, mode=Math.round((v['MODE']??0)*.06), slices=Math.round((v['SLICES']??0)*.04);
    if(['LOCK','WAVE','RATE','PHASE','DRIFT'].includes(key)) return (v['SOURCE']??0)<10;
    if(key==='WIDTH') return !!(v['GATE']??0);
    if(key==='KEY') return mode===6;
    if(['CUT','SOFT'].includes(key)) return mode>=4;
    if(['INK','MIDDLE','LIGHT','PEAK'].includes(key)) return slices>=2;
    if(key==='CYCLE') return slices===1;
    if(['ZOOM','TURN','X','Y','TINT'].includes(key)) return !!(v['GAIN']??0);
    if(['SLOW','SECOND'].includes(key)) return Object.values(p.moves||{}).some(m=>m.by===key);
    if(['LINES','LIFT','TWIST','PINCH'].includes(key)) return (v['SOUND']??0)<75;
    return true;
  }
  /** @param {VideoPatchState} p */
  function update(p) {
    for (const [k,e] of controls) {
      const val=p.set[k]??0;
      if (e.stands()!==val) e.sees(val);
      if(e.parentNode instanceof HTMLElement) e.parentNode.hidden=!active(k,p);
    }
    for(const el of strip.querySelectorAll('[data-mode]')) {
      if(!(el instanceof HTMLElement)) continue;
      el.hidden=+(el.dataset['mode']??0)!==Math.round((p.set['SOURCE']??0)/20);
      if(!el.hidden && el instanceof HTMLSelectElement) loadChoices(el);
    }
    if(moving && syncRoute) syncRoute(p.moves?.[moveKey]);
    if(!monitor) for(const [i,axis] of axes.entries()) {
      for(const item of axis.options) item.disabled=!active(item.value,p) ||
        ((p.set['SOUND']??0)>=75 && !['SWING','HEAVE','GHOST','TEAR','HUM','DROP','SYNCLOSS','BLEED'].includes(item.value));
      if(axis.selectedOptions[0]?.disabled) {
        const other=axes[1-i]?.value??'';
        const first=i?'HEAVE':'SWING';
        axis.value=axis.dataset['was']=first!==other?first:i?'SWING':'HEAVE';
      }
    }
  }
  function build() {
    const curThing=thing();
    if(!curThing) return;
    const y=area.scrollTop,p=patch.patch(curThing);
    const focus=document.activeElement instanceof HTMLElement ? document.activeElement.dataset : undefined;
    controls.clear(); taps.clear();visible.clear();observer.disconnect();
    /** @type {ReadonlyArray<readonly [string, ReadonlyArray<readonly [string, string, number, (readonly string[])?]>]>} */
    const modules=monitor?[[word('watch'),score.tube]]:score.modules;
    strip.replaceChildren(...modules.map(([name,rows],i)=>{
      const screen=/** @type {HTMLCanvasElement} */ (h('canvas',{role:'img','aria-label':name}));
      if(!monitor){ taps.set(name,screen);observer.observe(screen); }
      return h('section',{},h('h3',{},name),!monitor&&ports(name,p),!monitor&&screen,
        rows.map(row=>slider(row,p)),!i&&inputs(p),!monitor&&name!=='Out'&&output(name,p));
    }));
    update(p);
    for(const key of ['socket','send','move','field','k','to']) if(focus?.[key]) {
      const hit=[...strip.querySelectorAll('[data-'+key+']')].find(e=>e instanceof HTMLElement && e.dataset[key]===focus[key]);
      if(hit instanceof HTMLElement) hit.focus({preventScroll:true});
    }
    area.scrollTop=y; last='';
    layout=signature(p);
    requestAnimationFrame(cords);
  }
  function cords() {
    strip.querySelector('.vs-cords')?.remove();
    if(monitor || area.hidden || full) return;
    const ns='http://www.w3.org/2000/svg', ink=document.createElementNS(ns,'svg');
    ink.setAttribute('class','vs-cords'); ink.setAttribute('aria-hidden','true');
    const r=strip.getBoundingClientRect(), view=area.getBoundingClientRect();
    ink.setAttribute('width',String(r.width)); ink.setAttribute('height',String(r.height));
    /** @param {DOMRect} rect */
    const shown=rect=>rect.top>=view.top && rect.bottom<=view.bottom;
    for (const b of strip.querySelectorAll('[data-socket]')) {
      if(!(b instanceof HTMLElement)) continue;
      const link=strip.querySelector('[data-to="'+b.dataset['socket']+'"]');
      const a=link?.parentElement?.firstElementChild;
      if (!link || !a) continue;
      const start=a.getBoundingClientRect(),end=b.getBoundingClientRect();
      // Follow the gutter so a lead never hides a name or a slider.
      if (!shown(start)&&!shown(end)) continue;
      const secA=a.closest('section'), secB=b.closest('section');
      if(!secA || !secB) continue;
      const x=start.left-r.left,y=start.top-r.top+22,u=end.left-r.left+22,v=end.top-r.top;
      const gutter=secA.getBoundingClientRect().left-r.left-7;
      const turn=secB.getBoundingClientRect().left-r.left-7;
      const path=document.createElementNS(ns,'path');
      const middle=secA.getBoundingClientRect().bottom-r.top+8;
      const out=`M${x},${y} H${gutter}`, into=`V${v-6} H${u} V${v}`;
      const label=link.getBoundingClientRect();
      const stub=` V${label.top-r.top-3} H${label.left-r.left+22} v3`;
      path.setAttribute('d',!shown(start)?`M${turn},${v-16} ${into}`:
        !shown(end)?out+stub:out+` V${middle} H${turn} `+into);
      ink.append(path);
    }
    strip.append(ink);
  }
  /** @param {VideoPatchState} p */
  const signature=p=>JSON.stringify([p.wire,p.clip,p.text,p.photo,
    Object.entries(p.moves||{}).map(([key,m])=>[key,m.by,m.track,m.lfo,m.lane])]);
  /** @param {string} name @param {VideoPatchState} [item] */
  function choose(name,item) {
    if (!act('preset',{name,...(item?{item}:{})})) return;
    moving?.remove(); moving=null; moveKey=''; pending='';
    showShelf(false); build();
  }
  const pictures=button(word('presets'),presets,{'aria-expanded':'false'});
  /** @param {boolean} on */
  function showShelf(on) {
    shelf.hidden=!on;area.hidden=on;
    pictures.setAttribute('aria-expanded',String(on));
    if(!on){cords();pictures.focus();}
  }
  dialog.addEventListener('cancel',e=>{
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
    if(full) expand();
    else if(!shelf.hidden) showShelf(false);
    else if(moving) closeRoute();
    else if(pending) { const btn=strip.querySelector('[data-send="'+pending+'"]'); if(btn instanceof HTMLElement) btn.click(); }
    else return;
    e.preventDefault();
  });
  async function presets() {
    if (!shelf.hidden) return showShelf(false);
    if(moving) closeRoute();
    showShelf(true);
    const name=/** @type {HTMLInputElement} */ (h('input',{'aria-label':word('name'),placeholder:word('name'),maxlength:48}));
    const own=h('div',{class:'vs-grid'});
    function refresh() {
      /** @type {Map<string, VideoPatchState>} */
      const bank=new Map();
      const userMap=/** @type {Record<string, Array<{ name: string; json: string }>>} */ (/** @type {unknown} */ (root.S88L.user));
      for (const q of userMap['videosynth']||[]) {
        try { bank.set(q.name,/** @type {VideoPatchState} */ (JSON.parse(q.json))); } catch { /* unreadable memory */ }
      }
      const curThing=thing();
      if(!dialog.open || !curThing) return;
      for (const q of patch.patch(curThing).bank||[]) bank.set(q.name,q.item);
      own.replaceChildren(...[...bank].map(([k,v])=>button(k,()=>choose(k,v))));
    }
    const save=button(word('save'),async()=>{
      const k=name.value.trim();
      if (!act('keep',{name:k})) return;
      refresh();
      const item=thing()?.video?.bank?.find(q=>q.name===k)?.item;
      if(item) await root.S88L.saveUser('videosynth',k,item);
    });
    shelf.replaceChildren(h('h3',{},word('mine')),h('div',{class:'vs-save'},name,save),own);
    name.addEventListener('keydown',e=>{if(e.key==='Enter') save.click();});
    name.focus();
    let folder='';
    /** @type {HTMLElement | null} */
    let grid=null;
    score.pictures.forEach(([group,picTitle],i)=>{
      if (group!==folder) {
        folder=group; grid=h('div',{class:'vs-grid'});
        shelf.append(h('h3',{},group),grid);
      }
      const tile=h('span',{style:{'background-position':'center '+(100*i/(score.pictures.length-1))+'%'}});
      (grid ?? shelf.lastChild)?.appendChild(button([tile,picTitle],()=>choose(picTitle)));
    });
    refresh();
    await root.S88L.refreshUser('videosynth'); refresh();
  }
  const axes=monitor?[]:score.axes.map((key,i)=>/** @type {HTMLSelectElement} */ (h('select',{'aria-label':i?word('up'):word('across')},
    score.modules.flatMap(([,rows])=>rows.filter(row=>!row[3]).map(([k,label])=>
      h('option',{value:k,selected:key===k},label))))));
  axes.forEach((axis,i)=>axis.onchange=()=>{
    const other=axes[1-i];
    if(other && axis.value===other.value) other.value=axis.dataset['was']??other.value;
    for(const a of axes) a.dataset['was']=a.value;
  });
  for(const a of axes) a.dataset['was']=a.value;
  if(!monitor) picture.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    const r=picture.getBoundingClientRect(), id='vs'+e.timeStamp;
    const keys=axes.map(a=>a.value);
    /** @param {PointerEvent} q */
    const move=q=>{
      const values=[(q.clientX-r.left)/r.width,(r.bottom-q.clientY)/r.height];
      keys.forEach((key,i)=>set(key,Math.round(Math.min(1,Math.max(0,values[i]??0))*100),id));
    };
    if(root.S88Hold.start(e,{move})) {picture.setPointerCapture(e.pointerId);move(e);}
  });
  function another() {
    const curThing=thing();
    if(!curThing) return;
    const p=patch.patch(curThing);
    delete p.bank;
    for(const [key,reach] of Object.entries(score.vary)) if(active(key,p)) {
      if(['LIFT','SWING','HEAVE','TWIST'].includes(key) && root.S88Signal.straight(p.set)) continue;
      const d=reach*(.4+Math.random()*.6)*(Math.random()<.5?-1:1);
      const cur=p.set[key]??0, v=cur+d;
      p.set[key]=Math.round(v<0||v>100?cur-d:v);
    }
    act('preset',{name:word('another'),item:p});
  }
  function put() {
    const engine=root.S88VideoEngine, film=engine.filmProject(M.song);
    const i=film?engine.resolveAtBar(film,M.heardSteps()/16)?.sceneIdx??0:0;
    if(run('film.put',{i,thing:{kind:'CLIP',clip:'synth:'+slot,layer:3}})!==false)
      status.textContent=word('placed')+' '+(i+1);
  }
  const header=h('header',{},picture,fill,h('div',{},h('strong',{},title+' · '+slot),
    transport,button(P.icon('undo'),()=>run('edit.undo'),{'aria-label':word('undo'),title:word('undo')}),
    button(P.icon('redo'),()=>run('edit.redo'),{'aria-label':word('redo'),title:word('redo')}),
    !monitor&&[pictures,button(word('another'),another),button(word('put'),put)],
    button(word('close'),close),axes.map((axis,i)=>h('label',{},i?word('up'):word('across'),axis)),status));
  area.addEventListener('scroll',cords);
  dialog.append(header,area,shelf); document.body.append(dialog); dialog.showModal(); build();
  const size=new ResizeObserver(cords); size.observe(strip);
  function loop() {
    if (!dialog.open) return;
    raf=requestAnimationFrame(loop);
    if (document.hidden || !onScreen) return;
    const t=thing();
    if (!t || (monitor?t.kind!=='monitor':t.kind!=='videosynth')) return close();
    const n=play.now(),key=n+'/'+root.innerWidth+'/'+play.revision+'/'+root.S88App.playing()+'/'+shelf.hidden;
    if (seen===M.song && last===key) return;
    if (seen!==M.song) {
      const p=patch.patch(t);
      if (layout!==signature(p)) build();
      update(p);
    }
    seen=M.song;last=key;
    transport.textContent=root.S88App.playing()?word('stop'):word('live');
    const shown=full||area.hidden?[]:[...taps].filter(([,c])=>visible.has(c));
    const result=play.frame(slot,n,null,M.song,[...new Set(['Out',...shown.map(([k])=>k)])]);
    if (!result) return;
    const moved=play.settings(t,n,()=>{});
    for (const [k,e] of controls) {
      const connected=!!moved.moves?.[k] || (M.song.automation||[]).some(l=>l.on &&
        l.target?.param==='vid.synth.'+slot+'.'+k.toLowerCase());
      e.classList.toggle('vs-moving',connected);
      if(connected) e.style.setProperty('--moving',(moved.set[k]??0)+'%');
    }
    if(picture.width!==result.w){picture.width=result.w;picture.height=result.h;}
    if(result.image) picture.getContext('2d')?.drawImage(result.image,0,0);
    for (const [name,c] of shown) {
      const stBuf=result.stages[name];
      if(stBuf instanceof Uint8ClampedArray) play.paint(c,stBuf);
    }
  }
  dialog.onclose=()=>{
    exposure.disconnect();observer.disconnect();size.disconnect();cancelAnimationFrame(raf);dialog.remove();
    if (current===dialog) current=null;
    play.panelClosed();
  };
  loop();
}
root.S88VideoPanel={open,close,shown:()=>!!current?.open};
})(window);
