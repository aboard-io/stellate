// Playground, drawn: the map of genres with its players on it. Every rule of it is in ui/os/app/playground.js.
(function(/** @type {Window & typeof globalThis} */ W){
'use strict';
const {S88App:A,S88C:C}=W,msg=W.S88L10n.t;
const network=()=>{const net=W.S88GenreNetwork.network();if(!net)throw Error('Missing genre network');return net;};
const {label,describe,words}=A.playgroundWords;
/** @param {number} n @param {number} lo @param {number} hi */
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
/** @param {number} a @param {number} b @param {number} t */
const mix=(a,b,t)=>Math.round(a+(b-a)*t);
const inks=['#ffb87a','#75e4bc','#c4a4ff','#82d3ff','#ff92ae','#f1dc78','#c7ec7c','#b7e9ff','#f0c1be','#8bb4ef'];
/** @param {number} i */
const ink=i=>inks[i%inks.length]||'#fff';
/** @type {(()=>void)|undefined} */
let dispose;
let generation=0;
function stop(){generation++;dispose?.();dispose=undefined;}
/** @type {Window['S88Field']['mount']} */
async function mount(box,host,back){
  stop();const token=generation;
  await C.exec('playground.open');
  if(token!==generation||!A.field)return;
  const live=A.field,net=network(),P=W.S88Plain,h=P.h;
  let active=-1,multi=false,zoom=1,cx=.5,cy=.5,drawing=false,frame=0,stamp='',last='',dirty=true;
  /** @type {'focus'|'all'|'world'|'tone'} */
  let lens='all';
  let dots=net.field('all');
  /** @type {FieldPoint|undefined} */
  let hover;
  /** @type {FieldPoint[]} */
  let trail=[];
  let lasso=false,pairing=false,serial=0;
  /** @type {'blend'|'sample'|'translate'} */
  let pairingMode='blend';
  const projection=()=>lens==='focus'?seat()?.role||'all':lens;
  const target=()=>live.selected().length?live.selected().map(i=>live.view()[i]).reverse().find(s=>s&&!s.pin):live.view().find(s=>!s.pin);
  const pairFor=()=>live.selected().length===1&&seat()?.transfer||target()?.blend;
  /** @type {PlayPoint[]} */
  let polygon=[];
  const buttons=new Map();
  const title=h('strong',{},msg('pg-map'));
  const transport=h('header',{},back&&P.action(msg('pg-back'),{onclick:()=>{stop();back();}},{symbol:'left'}),title);
  const search=document.createElement('input');
  search.type='search';search.placeholder=msg('pg-search');search.setAttribute('aria-label',msg('pg-search'));search.className='pl-in';
  const results=h('div',{class:'pf-results'}),lenses=h('div',{class:'pf-lenses'});
  const picker=h('div',{class:'pf-picker'},search,results);
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-label',msg('pg-intro'));
  const hint=h('output',{class:'pf-hint',role:'status'},msg('pg-intro'));
  const rack=h('div',{class:'pf-roles'}),tools=h('div',{class:'pf-tools'});
  const readout=h('div',{class:'pf-readout'}),scale=h('div',{class:'pf-scale'});
  const fromName=h('span'),toName=h('span');
  const slider=P.range({id:'playground.share',label:msg('pg-share'),value:50,min:0,max:100,def:50,step:1,
    format:(/** @type {number} */ n)=>n+'%',
    set:(/** @type {number} */ amount)=>{const p=pairFor();if(p&&!live.status().review)scrub(active,{...p,amount});},
    done:()=>{const p=pairFor();if(p&&!live.status().review)scrub(active,{...p,amount:slider.stands()},true);scrub=drag();}
  });
  const half=P.action('50/50',{onclick:()=>{const p=pairFor();if(p)void send(active,{...p,amount:50});},'aria-label':msg('pg-even')},{compact:true});
  const strip=h('div',{class:'pf-blend'},fromName,slider,toName,half);
  const surface=h('div',{class:'pf-surface'},canvas,scale,hint,strip);
  const mixer=W.S88Playground.stage(live,run,select,ink);
  const footer=h('footer',{},readout);
  const root=h('section',{class:'pl pf'},transport,h('div',{class:'pf-picker-bar'},picker,lenses),
    h('div',{class:'pf-body'},rack,h('div',{class:'pf-work'},surface,mixer.box)),tools,footer);
  box.replaceChildren(root);
  const seat=()=>live.view()[active];
  /** @param {string} key @param {StudioJson} [args] @param {string} [group] */
  async function run(key,args,group){
    if(key==='listen')pairing=drawing=lasso=false;
    if(!group)clearTimeout(timer);
    if(key==='keep'&&!W.confirm(msg('pg-replace')))return;
    if((key==='record'||key==='capture')&&live.status().length&&!W.confirm(msg('pg-erase')))return;
    const result=await live.map.run(key,args,{confirmed:key==='keep',...group&&{group}});
    if(token!==generation)return;
    if(!result.ok){strip.hidden=true;hint.hidden=false;hint.textContent=result.why;return;}
    if(key==='keep'){host?.openArrange?.();return;}
    if(key.startsWith('clone-')){select(live.view().length-1);return;}
    const prev=active;
    active=live.selected().at(-1)??-1;
    if(lens==='focus'&&prev!==active){dots=net.field(projection());home();}
    if(key.startsWith('route-'))drawing=false;
    stamp='';dirty=true;refresh();
  }
  /** @param {number} i @param {FieldBlend} pair @param {string} [group] */
  const send=(i,pair,group)=>run('mode' in pair?String(pair.mode):i===active||live.selected().includes(i)?'blend-picked':'blend-'+i,
    {from:pair.from,to:pair.to,amount:pair.amount},group);
  // Submit only the latest position
  // during a rapid sweep, then flush the release. One drag = one undo.
  let timer=0;
  function drag(){
    const group='drag-'+(++serial);
    let lastAt=-Infinity,sent='';
    /** @param {number} i @param {FieldBlend} p @param {boolean} [finish] */
    return (i,p,finish=false)=>{
      clearTimeout(timer);
      const id=JSON.stringify([i,p]);
      if(id===sent)return;
      const publish=()=>{
        if(token!==generation)return;
        sent=id;lastAt=performance.now();
        void send(i,p,group);
      };
      const delay=175-(performance.now()-lastAt);
      if(finish||delay<=0)publish();else timer=W.setTimeout(publish,delay);
    };
  }
  let scrub=drag();
  const home=()=>{cx=cy=.5;zoom=1;dirty=true;};
  function refocus(){
    dots=net.field(projection());
    hover=undefined;trail=[];home();refresh();
  }
  /** @param {number} i @param {boolean} [shift] */
  function select(i,shift=false){
    const was=live.selected();
    const next=i<0?[]:shift||multi?was.includes(i)?was.filter(j=>j!==i):[...was,i]:
      was.length===1&&active===i?[]:[i];
    if(i<0)multi=false;
    pairing=drawing=lasso=false;
    void run('selection',{who:next.join(',')});
  }
  /** @param {FieldPoint} p */
  function choose(p){
    if(!target()){hint.textContent=msg('pg-locked');return;}
    search.value='';results.replaceChildren();hover=p;
    const from=target()?.genre;
    if(pairing&&from){
      pairing=false;
      if(pairingMode==='blend')void send(active,{from,to:p.name,amount:50});
      else{
        void run('selection',{who:String(live.view().findIndex(s=>s.role==='melody'))});
        void run(pairingMode,{from,to:p.name,amount:50});
      }
    }else void run('pick',{genre:p.name});
  }
  /** @param {string} id @param {()=>void} fn @param {boolean} [on] */
  const button=(id,fn,on)=>P.action(msg('pg-'+id),{onclick:fn,'aria-pressed':on==null?null:String(on)},
    {compact:true,variant:on==null?'standard':'toggle',command:'playground.'+id});
  for(const id of ['play','stop','undo','record','finish','listen','keep']){
    const symbol=({play:'play',stop:'stop',undo:'undo',finish:'stop',listen:'play',keep:'right'})[id];
    const b=P.action(msg('pg-'+id),{onclick:()=>run(id)},{...symbol&&{symbol},...id==='keep'&&{variant:'primary'},compact:true});
    b.dataset.pg=id;buttons.set(id,b);
    (id==='keep'||id==='listen'?footer:transport).append(b);
  }
  const random=P.action(msg('pg-random'),{onclick:()=>run('again'),title:msg('pg-random-help')},{compact:true,symbol:'dice'});
  random.dataset.pg='again';buttons.set('again',random);
  const several=button('multi',()=>{multi=!multi;refresh();},false);
  const everyone=button('all-roles',()=>select(-1),true);
  transport.append(everyone,several,random);
  const views=['all','focus','tone','world'];
  lenses.append(P.choice(msg('pg-map'),views.map(id=>[id,msg('pg-'+id)]),lens,id=>{
    if(id==='all'||id==='focus'||id==='tone'||id==='world'){lens=id;refocus();}
  }));
  /** @param {number} factor @param {number} [x] @param {number} [y] */
  function magnify(factor,x=0,y=0){
    const next=clamp(zoom*factor,1,18);
    cx=clamp(cx+x*(1/zoom-1/next),0,1);cy=clamp(cy+y*(1/zoom-1/next),0,1);
    zoom=next;if(zoom===1)home();dirty=true;
  }
  /** @type {[string,string,()=>void][]} */
  const sizes=[['pg-zoom-out','minus',()=>magnify(.67)],['pg-zoom-home','whole',home],['pg-zoom-in','plus',()=>magnify(1.5)]];
  for(const [id,symbol,fn] of sizes){
    scale.append(P.action('',{onclick:fn,'aria-label':msg(id),title:msg(id)},{compact:true,symbol}));
  }
  function searchResults(){
    results.replaceChildren();if(!words(search.value))return;
    const match=live.find(search.value,projection());
    if(!match.length)results.append(h('p',{},msg('pg-none')));
    for(const p of match){
      const b=P.action(p.name,{onclick:()=>choose(p)},{variant:'quiet',compact:true});
      b.addEventListener('focus',()=>{hover=p;dirty=true;});
      b.append(h('small',{},(projection()==='production'?
        [p.year,p.tag,...p.production]:[p.tradition,p.tone,p.bpm+' BPM']).filter(Boolean).join(' · ')));
      results.append(b);
    }
  }
  search.addEventListener('input',searchResults);
  search.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){results.replaceChildren();search.blur();}
    if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click();}
  });
  search.addEventListener('focus',searchResults);
  root.addEventListener('pointerdown',e=>{if(!(e.target instanceof Node&&picker.contains(e.target)))results.replaceChildren();});
  const dialogue=button('dialogue',()=>run('dialogue'),false);
  dialogue.title=msg('pg-dialogue-help');
  footer.insertBefore(dialogue,readout.nextSibling);
  // Bind the inspector directly to the projected fields, including
  // doubles and the automatic player choice. It leaves the map playable.
  const inspector=h('section',{class:'pf-inspector','aria-label':msg('pg-ensemble')});
  inspector.hidden=true;
  const expand=button('ensemble',()=>{
    inspector.hidden=!inspector.hidden;
    expand.setAttribute('aria-pressed',String(!inspector.hidden));
    if(!inspector.hidden)refresh();
  },false);
  inspector.addEventListener('keydown',e=>{
    if(e.key==='Escape'){inspector.hidden=true;expand.setAttribute('aria-pressed','false');expand.focus();}
    e.stopPropagation();
  });
  footer.insertBefore(expand,dialogue);
  surface.append(inspector);
  /** @param {ReturnType<typeof live.map.read>[number]} item */
  function panel(item){
    if(inspector.hidden||P.dragging||P.typing)return;
    const data=dataOf(item.meta);
    const quality=dataOf(data.quality);
    const evidence=h('details',{},h('summary',{},msg('pg-evidence')),h('p',{},msg('pg-evidence-help')));
    evidence.toggleAttribute('open',!!inspector.querySelector('details[open]'));
    for(const k of ['coherence','variety','clarity','identity','tension','development','balance','breathing']){
      const value=Number(quality[k]);
      const missing=k==='development'?Number(quality.phrases)<2:
        ['clarity','tension'].includes(k)?!quality.pitchedSteps:!quality.attackSteps;
      evidence.append(h('div',{},msg('pg-q-'+k),h('b',{},missing?'—':value+'%')));
    }
    const focus=inspector.contains(document.activeElement)?document.activeElement?.getAttribute('data-key'):null;
    inspector.replaceChildren(h('p',{},msg('pg-ensemble-help')));
    if(data.advice)inspector.append(h('p',{},String(data.advice)));
    const fits=Array.isArray(data.suggestions)?data.suggestions.map(dataOf).filter(s=>s.changed):[];
    if(fits.length){
      inspector.append(h('strong',{},msg('pg-fit')));
      for(const fit of fits.slice(0,2)){
        const mode=String(fit.mode);
        inspector.append(h('div',{},P.action(String(fit.label),{'data-key':'fit-'+mode,
          'aria-pressed':String(mode===data.mode||data.mode==='auto'&&mode===data.best),
          disabled:!item.enabled,onclick:()=>run('ensemble',{mode})},{compact:true,variant:'toggle'}),
          h('div',{},h('small',{},String(fit.why)))));
      }
    }
    for(const f of item.fields){
      /** @param {number|string|boolean} value @param {string} [group] */
      const set=(value,group)=>run('ensemble',{[f.name]:value},group);
      if(f.kind==='number'){
        const range=P.range({id:'playground.'+f.name,label:f.label,value:f.value,min:f.min,max:f.max,step:1,
          set,done:()=>refresh(),disabled:!item.enabled,format:(/** @type {number} */ n)=>n+'%'});
        range.dataset.key=f.name;inspector.append(range);
      }else if(f.kind==='boolean'){
        inspector.append(P.action(f.label,{'data-key':f.name,'aria-pressed':String(!!f.value),disabled:!item.enabled,
          onclick:()=>set(!f.value)},{compact:true,variant:'toggle'}));
      }else{
        const choices=f.choices||[];
        const b=P.action(choices.find(c=>c.value===f.value)?.label||String(f.value),{'data-key':f.name,disabled:!item.enabled,
          onclick:()=>W.S88MenuRows.open(b,'ensemble',{id:f.name,picks:choices.map(c=>({label:c.label,value:typeof f.value==='number'?Number(c.value):String(c.value)})),now:f.value},
            {label:f.label,do:Object.fromEntries(choices.map(c=>['ensemble.'+c.value,()=>set(typeof f.value==='number'?Number(c.value):String(c.value))]))})},
          {compact:true,symbol:'down'});
        inspector.append(h('label',{},h('span',{},f.label),b));
      }
    }
    if(data.meet)inspector.append(h('small',{},data.every?msg('pg-unison',{n:Number(data.every)}):msg('pg-far')));
    if(data.form){
      const take=button('capture',()=>run('capture'));
      take.disabled=!live.can('capture',-1,'');
      take.title=msg('pg-capture-help');
      inspector.append(take);
    }
    inspector.append(evidence);
    const control=focus&&inspector.querySelector('[data-key="'+focus+'"]');
    if(control instanceof HTMLElement)control.focus({preventScroll:true});
  }
  const wires=document.createElement('canvas');
  wires.className='pf-wires';wires.setAttribute('aria-hidden','true');surface.append(wires);
  /** @type {{barSteps:number;cycleSteps:number}[]} */
  let clocks=[];
  /** @type {{lead:number;answer:number;step:number;bars:number;position:number;basis:string;link?:FieldRelationResult;memory?:FieldFormEvent}[]} */
  let turns=[];
  /** @param {unknown} turn @returns {turn is typeof turns[number]} */
  function isTurn(turn){
    return record(turn)&&['lead','answer','step','bars','position'].every(k=>typeof turn[k]==='number')&&typeof turn.basis==='string';
  }
  let width=16,bars=8,visible=-2,detail='',speaker=-1,lastTurn=-1,mixed='';
  /** @param {unknown} value @returns {value is StudioJson} */
  function record(value){return !!value&&typeof value==='object'&&!Array.isArray(value);}
  /** @param {unknown} value @returns {StudioJson} */
  function dataOf(value){return record(value)?value:{};}
  /** @param {StudioJson} meta */
  function meter(meta){
    const t=dataOf(meta.timing);
    return t&&!t.free?t.meter:'';
  }
  function refresh(){
    const state=live.status(),items=live.map.read();
    active=live.selected().at(-1)??-1;
    const players=[];
    const item=(/** @type {string} */ id)=>items.find(p=>p.key===id);
    const settings=item('ensemble');if(settings)panel(settings);
    clocks=[];
    for(const [id,b] of buttons){
      b.hidden=(id==='play'&&state.playing)||(id==='stop'&&(!state.playing||state.recording))||
        (id==='record'&&state.recording)||(id==='finish'&&!state.recording)||(id==='listen'&&state.review);
      b.disabled=!item(id)?.enabled;
    }
    lenses.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',String(views[i]===lens)));
    everyone.setAttribute('aria-pressed',String(active<0));
    several.setAttribute('aria-pressed',String(multi));
    everyone.disabled=several.disabled=state.review;
    const scroll=rack.scrollLeft;
    const focused=rack.contains(document.activeElement);
    rack.replaceChildren();
    for(const [i,s] of live.view().entries()){
      const data=dataOf(item('place-'+i)?.meta);
      const timing=dataOf(data.timing);
      clocks.push({barSteps:Number(timing.barSteps),cycleSteps:Number(timing.cycleSteps)});
      const sound=String(data?.instrument||'').replace(/(, (model|sampled|sung)| machine kit)$/i,'');
      const genre=s.transfer?s.genre+' → '+s.transfer.to:s.blend?describe(s.blend):s.genre;
      const src=String(data?.picture||'');
      if(s.role!=='production')players.push({i,name:sound||label(s.role),src});
      const art=h('div',{class:'pf-art','aria-hidden':'true'});
      const fallback=()=>art.replaceChildren(P.icon(s.role==='production'?'mix':'keys',32));
      if(src)art.append(h('img',{src,alt:'',draggable:'false',onerror:fallback}));
      else fallback();
      const b=h('button',{type:'button',class:'pf-role',disabled:state.review,'aria-pressed':String(live.selected().includes(i)),
        'data-muted':String(s.mute),title:[sound,genre,meter(data)].filter(Boolean).join(' · '),onclick:(/** @type {MouseEvent} */ e)=>{if(!e.detail)select(i,e.shiftKey);}},
        h('b',{},label(s.role)+(s.copy?' 2':'')+(s.pin?' ◈':'')+(s.linked?' ↔':'')+(s.mute?' · '+msg('pg-off'):'')),
        art,h('strong',{},sound),h('small',{},genre));
      if(data.timing&&!s.mute)b.append(h('span',{class:'pf-clock','aria-hidden':'true'}));
      b.style.setProperty('--ink',ink(i));b.dataset.role=String(i);
      b.addEventListener('pointerdown',e=>grab(e,i));rack.append(b);
    }
    const duet=dataOf(settings?.meta);
    mixer.sync(players,active,String(duet.advice||'')||
      (duet.mode==='auto'&&duet.best?msg('pg-rel-'+duet.best):''));
    rack.scrollLeft=scroll;
    const selected=rack.querySelector('[data-role="'+active+'"]');
    if(focused&&selected instanceof HTMLElement)selected.focus({preventScroll:true});
    if(visible!==active&&selected&&rack.scrollWidth>rack.clientWidth)selected.scrollIntoView({block:'nearest',inline:'nearest'});
    visible=active;
    tools.replaceChildren();
    const current=seat();
    const scope=live.selected().flatMap(i=>{const s=live.view()[i];return s&&!s.pin?[label(s.role)+(s.copy?' 2':'')]:[];});
    const guidance=!live.selected().length?msg('pg-intro'):scope.length?msg('pg-for',{names:scope.join(', ')}):msg('pg-locked');
    if(!state.review){
      for(const mode of /** @type {const} */ (['blend','sample','translate'])){
        if(pairing&&pairingMode!==mode)continue;
        const pick=button(pairing?'cancel':mode,()=>{pairingMode=mode;pairing=!pairing;lasso=drawing=false;refresh();},pairing);
        pick.disabled=!pairing&&( !target()||(mode==='blend'?!item('blend-picked')?.enabled:!!live.view().find(s=>s.role==='melody')?.pin));
        if(mode!=='blend')pick.title=msg('pg-'+mode+'-help');
        tools.append(pick);
      }
    }
    if(current&&!state.review){
      /** @type {[string,boolean][]} */
      const ways=[['pin',current.pin],['mute',current.mute],[current.copy?'remove':'clone',false]];
      for(const [id,on] of ways){
        const key=id+'-'+active,b=button((on?'un':'')+id,()=>run(key),on);
        b.disabled=!item(key)?.enabled;tools.append(b);
      }
      tools.append(button(drawing?'last':'path',()=>{drawing=!drawing;pairing=lasso=false;refresh();},drawing));
    }
    if(!state.review)tools.append(button('lasso',()=>{lasso=!lasso;pairing=drawing=false;refresh();},lasso));
    const meta=dataOf(item(active<0?'everyone':'place-'+active)?.meta);
    const exchange=item('dialogue');
    dialogue.disabled=!exchange?.enabled;
    dialogue.setAttribute('aria-pressed',String(state.dialogue));
    const chart=dataOf(exchange?.meta);
    turns=Array.isArray(chart.turns)?chart.turns.filter(isTurn):[];
    width=Number(chart.width)||16;bars=Number(chart.bars)||8;
    speaker=lastTurn=-1;
    detail=[meta.instrument,meter(meta),meta.tuning||meta.scale,msg('pg-pulse',{bpm:Number(meta.bpm)})].filter(Boolean).join('  ·  ');
    const p=pairFor();
    strip.hidden=!p||!!state.message||!target()||pairing||drawing||lasso;
    hint.hidden=!strip.hidden;
    if(p){
      const what=current?.transfer?msg('pg-'+current.transfer.mode+'-amount'):null;
      slider.setAttribute('aria-label',what||msg('pg-share'));
      half.textContent=what?'50%':'50/50';
      half.setAttribute('aria-label',what?what+' 50%':msg('pg-even'));
      fromName.textContent=what?p.from+' → '+p.to:p.from+' '+(100-p.amount)+'%';
      toName.textContent=(what||p.to)+' '+p.amount+'%';
      if(!P.dragging&&!P.typing)slider.sees(p.amount);slider.setAttribute('aria-valuetext',what?what+' '+p.amount+'%':describe(p));
      slider.inert=half.disabled=state.review;
    }
    hint.textContent=state.message||(pairing?msg(pairingMode==='blend'?'pg-pair':'pg-'+pairingMode+'-help'):state.review?msg('pg-listening'):lasso?msg('pg-circle'):drawing?msg('pg-path-help'):guidance);
    dirty=true;
  }
  // Let people grab a name as well as its small dot. A cluster caption
  // selects a representative that actually carries that tag.
  /** @type {{left:number;top:number;width:number;point:FieldPoint}[]} */
  const captions=[];
  const rect=()=>canvas.getBoundingClientRect();
  /** @param {number} w @param {number} h */
  function positions(w,h){
    const dx=(w-54)*zoom,dy=(h-96)*zoom;
    return dots.map(p=>({p,x:w/2+dx*(p.x-cx),y:h/2+dy*(p.y-cy)}));
  }
  /** @param {FieldSeat} s @param {Map<string,ReturnType<typeof positions>[number]>} points */
  function marker(s,points){
    const d=points.get(s.genre);
    if(!s.blend||!d)return d;
    const a=points.get(s.blend.from),b=points.get(s.blend.to),t=s.blend.amount/100;
    return a&&b?{...d,x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}:d;
  }
  /** @param {number} x @param {number} y */
  function closest(x,y){
    const r=rect();let best=Infinity;
    for(const c of captions){
      if(x>=r.left+c.left&&x<=r.left+c.left+c.width&&y>=r.top+c.top&&y<=r.top+c.top+20)return {hit:c.point,best:0};
    }
    /** @type {FieldPoint|undefined} */
    let hit;
    for(const d of positions(r.width,r.height)){
      const dist=Math.hypot(d.x-x+r.left,d.y-y+r.top);
      if(dist<best){best=dist;hit=d.p;}
    }
    return {hit,best};
  }
  /** a finger's move given up, for the second finger that came */
  /** @type {() => void} */
  let letGo=()=>{};
  /** @param {PointerEvent} e @param {number} [from] */
  function grab(e,from){
    if(e.button!==0||live.status().review)return;
    const b=root;
    const r=rect(),startX=cx,startY=cy,near=closest(e.clientX,e.clientY);
    const group=lasso&&from==null;
    const points=new Map(positions(r.width,r.height).map(d=>[d.p.name,d]));
    const update=drag(),lensAtStart=projection();
    let moving=false;const player=from??active;
    const hit=live.view().map(s=>{
      const d=marker(s,points);
      return !!d&&Math.hypot(e.clientX-r.left-d.x,e.clientY-r.top-d.y)<12;
    });

    const pan=from==null&&!group&&!drawing&&!pairing&&!hit.includes(true)&&near.best>22&&zoom>1;
    // Scrub a selected pair directly along its segment, even where another
    // cluster crosses it. Pull sideways to return to free exploration.
    const pair=from==null&&hit[player]?live.seats[player]?.blend:undefined;
    const a=pair&&points.get(pair.from),z=pair&&points.get(pair.to);
    let along=!!pair;
    const route=drawing&&from==null&&active>=0;
    /** @type {FieldPoint[]} */
    const trace=[];
    b.setPointerCapture(e.pointerId);
    /** @param {PointerEvent} q */
    function slide(q){
      if(q.pointerId!==e.pointerId)return;
      dirty=true;
      if(group){
        polygon.push({x:q.clientX-r.left,y:q.clientY-r.top});return;
      }
      if(pan){
        cx=clamp(startX-(q.clientX-e.clientX)/((r.width-54)*zoom),0,1);
        cy=clamp(startY-(q.clientY-e.clientY)/((r.height-96)*zoom),0,1);return;
      }
      const over=q.clientX>=r.left&&q.clientX<=r.right&&q.clientY>=r.top&&q.clientY<=r.bottom;
      if(from!=null&&!over)return;
      if(!route&&!pairing&&(moving||Math.hypot(q.clientX-e.clientX,q.clientY-e.clientY)>3)){
        if(!moving){
          moving=true;
          if(from!=null&&!live.selected().includes(from))void run('selection',{who:String(from)});
        }
        if(over&&target()){
          const w=r.width-54,h=r.height-96;
          const x=q.clientX-r.left,y=q.clientY-r.top;
          let p=net.between(lensAtStart,cx+(x-r.width/2)/(w*zoom),cy+(y-r.height/2)/(h*zoom),w/h);
          if(along&&pair&&a&&z){
            const dx=z.x-a.x,dy=z.y-a.y;
            const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
            along=Math.hypot(x-a.x-t*dx,y-a.y-t*dy)<16;
            if(along)p={...pair,amount:Math.round(t*100)};
          }
          update(player,p,q.type==='pointerup');
          hover=undefined;trail=[];
        }
        return;
      }
      hover=over?closest(q.clientX,q.clientY).hit:undefined;
      if(hover){
        hint.textContent=[hover.name,hover.tradition,hover.tone,hover.bpm+' BPM'].join(' · ');
        const prev=trace.at(-1);
        if(route&&trace.length<16&&(!prev||Math.hypot((hover.x-prev.x)*r.width,(hover.y-prev.y)*r.height)*zoom>58))trace.push(hover);
      }
      trail=trace;
    }
    /** @param {PointerEvent} q */
    function end(q){
      if(q.pointerId!==e.pointerId)return;
      b.removeEventListener('pointermove',slide);b.removeEventListener('pointerup',end);b.removeEventListener('lostpointercapture',end);
      if(q.type!=='pointerup'||pan){clearTimeout(timer);trail=[];polygon=[];dirty=true;return;}
      if(group){
        const path=new Path2D(),ctx=canvas.getContext('2d');
        for(const p of polygon)path.lineTo(p.x,p.y);
        path.closePath();
        const indices=live.seats.flatMap((s,i)=>{
          const d=marker(s,points);
          return !s.pin&&d&&ctx?.isPointInPath(path,d.x*canvas.width/r.width,d.y*canvas.height/r.height)?[i]:[];
        });
        polygon=[];dirty=true;
        if(indices[0]!=null){
          lasso=false;
          void run('selection',{who:indices.join(',')});
          if(lens==='focus')refocus();
        }else hint.textContent=msg('pg-empty');
        return;
      }
      // Drag a card onto another card to give it a listening partner.
      if(from!=null&&!moving&&live.seats[from]?.role!=='production'){
        const target=document.elementFromPoint(q.clientX,q.clientY)?.closest('[data-role]');
        const to=Number(target?.getAttribute('data-role'));
        if(target&&to!==from&&live.seats[to]?.role!=='production'){
          const mode=live.status().ensemble.mode;
          void run('ensemble',{leader:from,partner:to,mode:mode==='off'?'auto':mode});
          return;
        }
      }
      slide(q);
      if(moving){
        if(lens==='focus'&&projection()!==lensAtStart)refocus();
        return;
      }
      const pick=hover;
      if(from!=null){select(from,q.shiftKey);return;}
      if(route&&trace.length)void run('route-'+active,{path:trace.map(p=>p.name).join('|')});
      else if(pick)choose(pick);
      dirty=true;
    }
    letGo=()=>end(new PointerEvent('pointercancel',{pointerId:e.pointerId}));
    slide(e);b.addEventListener('pointermove',slide);b.addEventListener('pointerup',end);b.addEventListener('lostpointercapture',end);
  }
  // Two fingers spread the map and carry it. What the first one had begun is given up.
  /** @type {Map<number,PlayPoint>} */
  const fingers=new Map();
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size<2){grab(e);return;}
    letGo();root.setPointerCapture(e.pointerId);
  });
  root.addEventListener('pointermove',e=>{
    const was=fingers.get(e.pointerId);if(!was)return;
    const now={x:e.clientX,y:e.clientY},other=[...fingers].find(([id])=>id!==e.pointerId)?.[1];
    fingers.set(e.pointerId,now);
    if(!other||fingers.size!==2)return;
    const r=rect(),w=r.width-54,h=r.height-96,mid=(/** @type {PlayPoint} */ p)=>({x:(p.x+other.x)/2,y:(p.y+other.y)/2}),a=mid(was),z=mid(now);
    cx=clamp(cx-(z.x-a.x)/(w*zoom),0,1);cy=clamp(cy-(z.y-a.y)/(h*zoom),0,1);
    magnify(Math.hypot(now.x-other.x,now.y-other.y)/Math.max(1,Math.hypot(was.x-other.x,was.y-other.y)),(z.x-r.left-r.width/2)/w,(z.y-r.top-r.height/2)/h);
  });
  for(const gone of /** @type {const} */(['pointerup','pointercancel','lostpointercapture']))root.addEventListener(gone,e=>{fingers.delete(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(e.buttons||lasso||drawing||pairing||live.status().review)return;
    const {hit,best}=closest(e.clientX,e.clientY);
    hover=best<24?hit:undefined;dirty=true;
    if(hover)hint.textContent=[hover.name,hover.tradition,hover.tone,hover.bpm+' BPM'].join(' · ');
  });
  canvas.addEventListener('pointerleave',()=>{hover=undefined;dirty=true;});
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();const r=rect();
    magnify(Math.exp(-e.deltaY*.002),(e.offsetX-r.width/2)/(r.width-54),(e.offsetY-r.height/2)/(r.height-96));
  },{passive:false});
  function paint(){
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(W.devicePixelRatio||1,2);
    if(!w||!h)return;
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.scale(dpr,dpr);
    captions.length=0;
    const layout=positions(w,h);
    const points=new Map(layout.map(d=>[d.p.name,d]));
    ctx.strokeStyle='#a3dbe41a';ctx.lineWidth=.75;ctx.beginPath();
    for(const e of net.links){
      const a=layout[e.i],b=layout[e.j];
      if(!a||!b||a.p.cluster!==b.p.cluster)continue;
      ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
    }
    ctx.stroke();
    /** @type {Map<number,typeof layout>} */
    const groups=new Map();
    for(const d of layout){
      const {p,x,y}=d;
      if(x<0||x>w||y<0||y>h)continue;
      const peers=groups.get(p.cluster)||[];peers.push(d);groups.set(p.cluster,peers);
      const c=ink(p.cluster);
      const glow=ctx.createRadialGradient(x,y,1,x,y,21);
      glow.addColorStop(0,c+'23');glow.addColorStop(1,c+'00');
      ctx.fillStyle=glow;ctx.fillRect(x-21,y-21,42,42);
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,zoom>2?3.7:2.6,0,Math.PI*2);ctx.fill();
    }
    ctx.font='600 '+(w<500?10:12)+'px system-ui';ctx.textBaseline='middle';
    /** @param {typeof layout[number]} dot @param {string} text @param {string} color @param {boolean} [force] */
    function tag({x,y,p},text,color,force=false){
      if(!ctx||x<0||y<0||x>w||y>h)return;
      const len=ctx.measureText(text).width+13;
      const left=clamp(x-len/2,1,w-len-1),top=y<35?y+14:y-32;
      if(!force&&captions.some(c=>Math.abs(c.top-top)<25&&c.left<left+len+10&&c.left+c.width+10>left))return;
      captions.push({left,top,width:len,point:p});
      ctx.fillStyle='#0e2029ee';ctx.beginPath();ctx.roundRect(left,top,len,20,5);ctx.fill();
      ctx.fillStyle=color;ctx.fillText(text,left+6,top+10);
    }
    const color=ink(active<0?0:active);
    if(trail.length){
      ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
      for(const p of trail){const d=points.get(p.name);if(d)ctx.lineTo(d.x,d.y);}
      ctx.stroke();
    }
    const current=seat();
    const pair=pairFor(),selected=points.get(current?.genre||'');
    if(pair){
      const a=points.get(pair.from),b=points.get(pair.to);
      if(a&&b){
        ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
        tag(a,a.p.name,color,true);tag(b,b.p.name,color);
      }
    }else if(selected)tag(selected,selected.p.name,color,true);
    const others=live.view().map((s,i)=>({s,i})).sort((a,b)=>Number(a.i===active)-Number(b.i===active));
    const seen=new Map();
    for(const {s,i} of others){
      const d=marker(s,points);if(!d)continue;
      const key=s.blend?describe(s.blend):s.genre;
      const count=seen.get(key)||0;seen.set(key,count+1);
      ctx.lineWidth=i===active?3:1.5;ctx.strokeStyle=ink(i)+(s.mute?'70':'ff');
      ctx.beginPath();ctx.arc(d.x,d.y,7+count*3,0,Math.PI*2);ctx.stroke();
      if(!s.blend&&i!==active&&current?.genre!==s.genre&&!count)tag(d,s.genre,ink(i));
    }
    if(hover){
      const d=points.get(hover.name);
      if(d){ctx.strokeStyle='white';ctx.beginPath();ctx.arc(d.x,d.y,9,0,Math.PI*2);ctx.stroke();}
    }
    if(polygon.length){
      ctx.strokeStyle=color;ctx.fillStyle=color+'25';ctx.lineWidth=2;ctx.beginPath();
      for(const p of polygon)ctx.lineTo(p.x,p.y);
      ctx.closePath();ctx.fill();ctx.stroke();
    }
    const used=new Set();
    for(const list of [...groups.values()].sort((a,b)=>b.length-a.length)){
      if(zoom<2&&list.length<5)continue;
      const counts=new Map();
      for(const {p} of list){const name=p.tag||p.tradition;counts.set(name,(counts.get(name)||0)+1);}
      const popular=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0];
      const candidates=list.filter(d=>(d.p.tag||d.p.tradition)===popular);
      const d=candidates[Math.floor(candidates.length/2)];
      if(d&&popular&&!used.has(popular)&&zoom<2.5){
        tag(d,popular,ink(d.p.cluster));used.add(popular);
      }
      if(zoom>=2)for(const pt of list)tag(pt,pt.p.name,ink(pt.p.cluster));
    }
  }
  // Paint only the moving connection, leaving the genre field cached.
  let wireStamp='';
  /** @param {number} at @param {number} from @param {number} to @param {boolean} playing */
  function connect(at,from,to,playing){
    const key=[at,from,to,playing,zoom,cx,cy,canvas.width,canvas.height].join('/');
    if(key===wireStamp&&!dirty)return;
    wireStamp=key;
    for(const clock of rack.querySelectorAll('.pf-clock')){
      if(!(clock instanceof HTMLElement))continue;
      const el=clock;
      const t=clocks[Number(el.parentElement?.dataset.role)];
      if(!t?.barSteps)continue;
      el.style.setProperty('--turn',(playing?at%t.cycleSteps/t.cycleSteps:0)+'turn');
      el.toggleAttribute('data-down',playing&&at%t.barSteps===0);
    }
    const ctx=wires.getContext('2d');if(!ctx)return;
    if(wires.width!==canvas.width||wires.height!==canvas.height){
      wires.width=canvas.width;wires.height=canvas.height;
    }
    ctx.clearRect(0,0,wires.width,wires.height);
    const a=live.view()[from],b=live.view()[to];
    if(!playing||!a||!b||from===to)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const spots=new Map(positions(w,h).map(p=>[p.p.name,p]));
    const left=marker(a,spots),right=marker(b,spots);
    if(!left||!right)return;
    ctx.save();ctx.scale(wires.width/w,wires.height/h);
    const x=(left.x+right.x)/2,y=(left.y+right.y)/2-32;
    ctx.strokeStyle=ink(from);ctx.lineWidth=2;ctx.globalAlpha=.75;
    ctx.beginPath();ctx.moveTo(left.x,left.y);ctx.quadraticCurveTo(x,y,right.x,right.y);ctx.stroke();
    const t=at%width/width,u=1-t;
    ctx.fillStyle='#fff';ctx.globalAlpha=1;ctx.beginPath();
    ctx.arc(u*u*left.x+2*u*t*x+t*t*right.x,u*u*left.y+2*u*t*y+t*t*right.y,3,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function draw(){
    frame=requestAnimationFrame(draw);
    live.tick();
    const s=live.status();
    const key=[live.selected().join(','),s.review,JSON.stringify(s.ensemble),s.dialogue,s.playing,s.recording,s.recording?0:s.length,s.queued,s.message,live.view().map(v=>(v.transfer?JSON.stringify([v.transfer.mode,v.transfer.amount,v.transfer.from,v.transfer.to]):v.blend?describe(v.blend):v.genre)+v.mute+v.pin+v.linked+v.sound+JSON.stringify(v.motion))].join('/');
    if(stamp!==key){stamp=key;refresh();}
    const at=s.measure%bars*16+s.step,turnIndex=Math.floor(at/width);
    const turn=turns[turnIndex];
    const reply=s.playing&&turn&&turn.answer>=0?turn:null;
    const link=turn?.link?.changed?turn.link:null,memory=turn?.memory;
    mixer.draw(s,s.playing&&link&&link.from===s.ensemble.leader&&link.to===s.ensemble.partner?link.mode:'');
    const recall=memory&&memory.recall>=0?memory:null;
    connect(at,recall?.from??link?.from??reply?.lead??-1,recall?.to??link?.to??reply?.answer??-1,s.playing);
    const says=mixer.says();
    if(lastTurn!==turnIndex||mixed!==says){
      lastTurn=turnIndex;mixed=says;
      const lead=reply&&live.view()[reply.lead],answer=reply&&live.view()[reply.answer];
      const phrase=turn?.bars?msg('pg-phrase-position',{n:turn.position+1,total:turn.bars}):
        turn?.basis==='free'?msg('pg-free-time'):'';
      const exchange=lead&&answer?msg('pg-answers',{lead:label(lead.role),answer:label(answer.role)}):'';
      const stage=memory?msg('pg-stage-'+memory.stage):'';
      const callback=recall?msg('pg-recall',{n:recall.recall+1}):'';
      readout.textContent=[stage,callback||says||exchange||(link?msg('pg-rel-'+link.mode):''),phrase,detail].filter(Boolean).join('  ·  ');
    }
    const next=reply?(at%width<reply.step?reply.lead:reply.answer):s.playing&&link?(at%width<link.step?link.from:link.to):-1;
    if(speaker!==next){
      speaker=next;
      for(const el of rack.querySelectorAll('[data-role]'))el.toggleAttribute('data-speaking',el.getAttribute('data-role')===String(next));
    }
    const titleText=s.playing?(s.recording?msg('pg-recording')+' · ':'')+msg('pg-bar',{n:s.bar+1})+(s.queued?' → '+s.queued:''):
      s.length?msg('pg-take',{n:s.length}):msg('pg-map');
    if(title.textContent!==titleText)title.textContent=titleText;
    const dims=[canvas.clientWidth,canvas.clientHeight,W.devicePixelRatio].join('/');
    if(dirty||dims!==last){paint();dirty=false;last=dims;}
  }
  dispose=()=>{clearTimeout(timer);cancelAnimationFrame(frame);live.close();box.replaceChildren();};
  draw();
}
W.S88Field={stop,mount};
})(window);
