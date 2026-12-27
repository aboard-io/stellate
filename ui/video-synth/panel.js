(function (root) {
'use strict';
let current;
const close=()=>current?.close();
function open(slot,run) {
  close();
  const {S88:M,S88Plain:P,S88VideoPatch:patch,S88VideoScore:score,S88VideoPlay:play}=root;
  const {h,range}=P, W=score.words;
  const thing=()=>patch.find(M.song,slot);
  const monitor=thing().kind==='monitor', title=monitor?W.watch:W.panel;
  const button=(text,onclick,props)=>h('button',{type:'button',class:'pl-b',onclick,...props},text);
  const dialog=current=h('dialog',{class:'pl vs-desk','aria-label':title});
  dialog.addEventListener('keydown',e=>{
    if (e.key==='Escape' && full) {e.preventDefault();expand();return;}
    if (!(e.metaKey||e.ctrlKey) || e.key.toLowerCase()!=='z' || e.target.tagName==='INPUT') return;
    e.stopPropagation(); e.preventDefault();
    run(e.shiftKey?'edit.redo':'edit.undo');
  });
  const picture=h('canvas',{role:'img','aria-label':title}), status=h('span',{role:'status'});
  const strip=h('div',{class:'vs-flow'}), shelf=h('div',{class:'vs-shelf',hidden:true});
  const area=h('div',{class:'vs-area'},strip);
  const transport=button(W.live,()=>run(root.S88App.playing()?'transport.stop':'transport.play'));
  const controls=new Map(), taps=new Map(), visible=new Set();
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries) {
      if(e.isIntersecting) visible.add(e.target);
      else visible.delete(e.target);
    }
    last='';
  },{root:area});
  let full=false,onScreen=false;
  const exposure=new IntersectionObserver(([entry])=>{
    onScreen=entry.isIntersecting;
    if(onScreen) last='';
  });
  exposure.observe(dialog);
  const fill=button(P.icon('whole'),expand,{'aria-label':W.fill,title:W.fill});
  function expand() {
    full=dialog.classList.toggle('vs-full');
    fill.title=full?W.leave:W.fill;
    fill.setAttribute('aria-label',fill.title);
    fill.replaceChildren(P.icon(full?'close':'whole'));
    last='';
  }
  let pending='',last='',seen,layout='',raf,moveKey='',moving=null;
  function act(id,args,merge) {
    const ok=run('videosynth.'+id,{slot,...args},merge);
    status.textContent=ok===false?W.error:'';
    return ok!==false;
  }
  function field(label,value,done) {
    return h('label',{},label,h('input',{value,'data-field':label,maxlength:160,onchange:e=>done(e.target.value)}));
  }
  function source(key,value) { act('source',{key,value}); }
  let photos,mine;
  function loadChoices(element) {
    if(element.dataset.ready) return;
    element.dataset.ready='1';
    const clips=element.dataset.field==='clip';
    const list=clips?(mine ||= root.S88Footage.mine().catch(()=>[])):
      (photos ||= root.S88L.fetchJSON('photos/index.json').catch(()=>[]));
    list.then(items=>{
      for(const item of items||[]) {
        const value=clips?'own:'+item.id:item.file;
        if(value!==element.value) element.append(h('option',{value},item.name));
      }
    });
  }
  function inputs(p) {
    const clips=M.song.tracks[patch.table(M.song)].host.state.things
      .filter(t=>['camera','kaleidoscope','scope'].includes(t.kind)||(monitor && t.kind==='videosynth'))
      .map(t=>(t.kind==='scope'?'scope:':t.kind==='videosynth'?'synth:':'camera:')+t.slot);
    const clip=p.clip || (monitor?clips.find(c=>c.startsWith('synth:'))||'film':'cat');
    const choose=(key,label)=>h('select',{'data-field':key,'aria-label':W.pick+' '+label,
      onchange:e=>source(key,e.target.value)});
    const films=choose('clip',W.clip);
    for (const v of new Set([clip,'film',...clips,...root.S88VideoEngine.BUILTIN_CLIPS.map(c=>c.id)]))
      films.append(h('option',{value:v},v==='film'?W.film:v));
    const box=h('div',{class:'vs-input'},field(W.clip,clip,v=>source('clip',v)),films);
    if (!monitor) {
      const photo=p.photo||'the-moon.png', images=choose('photo',W.photo);
      images.append(h('option',{value:photo},photo));
      box.append(field(W.photo,photo,v=>source('photo',v)),images,
        field(W.text,p.text||W.message,v=>source('text',v)));
    }
    if(!monitor) [...box.children].forEach((e,i)=>e.dataset.mode=[1,1,3,3,5][i]);
    if(monitor) loadChoices(films);
    return box;
  }
  const labelFor=key=>(monitor?score.tube:score.modules.flatMap(q=>q[1])).find(q=>q[0]===key)[1];
  function closeRoute() {
    moving?.remove(); moving=null;
    controls.get(moveKey)?.focus({preventScroll:true});moveKey='';
  }
  let syncRoute;
  function routes(key) {
    const list=[[W.off,{}],[W.one,{by:'SLOW'}],[W.two,{by:'SECOND'}],
      [W.signal,{by:'LEVEL'}],[W.beat,{by:'BEAT'}],[W.bar,{by:'BAR'}]];
    M.song.tracks.forEach((t,track)=>{
      const name=(track+1)+' '+t.name;
      list.push([W.track+' · '+name,{by:'TRACK',track}],[W.level+' · '+name,{by:'METER',track}],
        [W.pitch+' · '+name,{by:'PITCH',track}]);
      const waves=root.S88Movers?.sound({t:track,pad:-1})?.lfo||t.patch?.lfo||[];
      waves.slice(0,4).forEach((_,lfo)=>list.push([W.lfo+' '+(lfo+1)+' · '+name,{by:'LFO',track,lfo}]));
    });
    for (const l of M.song.automation||[]) if (l.target) list.push([W.line+' · '+l.name,{by:'LINE',lane:l.id}]);
    const now=patch.patch(thing()).moves[key];
    if (now?.track===-1 && ['METER','TRACK','PITCH','LFO'].includes(now.by))
      list.push([W.room,{by:now.by,track:-1}]);
    const pick=h('select',{'aria-label':W.route},list.map(([name,o],i)=>
      h('option',{value:i,selected:!!o.by && Object.entries(o).every(([k,v])=>now?.[k]===v)},name)));
    let deep=now?.deep??30;
    const write=id=>act('move',{key,deep,...list[pick.selectedIndex][1]},id);
    pick.onchange=()=>write();
    const depth=range({label:W.depth,id:'depth',value:deep,min:-100,max:100,mid:0,
      set:(v,id)=>{deep=v; if (pick.selectedIndex) write(id);}});
    moveKey=key;
    moving?.remove();
    syncRoute=m=>{
      const i=list.findIndex(([,o])=>o.by && Object.entries(o).every(([k,v])=>m?.[k]===v));
      pick.selectedIndex=Math.max(0,i);
      deep=m?.deep??30;
      if(depth.stands()!==deep) depth.sees(deep);
    };
    const def=(monitor?score.tube:score.modules.flatMap(q=>q[1])).find(q=>q[0]===key)[2];
    moving=h('div',{class:'vs-route',role:'region','aria-label':W.route+' '+labelFor(key)},
      h('strong',{},labelFor(key)),pick,depth,button(W.reset,()=>set(key,def)),
      button(P.icon('close'),closeRoute,{'aria-label':W.routeClose,title:W.routeClose}));
    dialog.insertBefore(moving,area);
    pick.focus();
  }
  function set(key,value,id) {
    const auto=root.S88App.auto;
    if ((auto.state.rec || M.transport?.rec) && root.S88App.playing()) {
      auto.recordPoint({track:patch.table(M.song),param:'vid.synth.'+slot+'.'+key.toLowerCase(),
        label:title+' '+slot+' '+labelFor(key)},value/100);
    } else act('set',{key,value},id);
  }
  function mark(m) {
    if(!m) return P.icon('curve',18);
    const num=m.track===-1?patch.table(M.song)+1:m.track+1;
    if(['SLOW','SECOND','LFO'].includes(m.by))
      return P.lfos(root.S88L10n.t('moving-wave',{index:m.by==='SLOW'?1:m.by==='SECOND'?2:m.lfo+1}));
    if(m.by==='LINE') return [P.icon('curve'),m.lane];
    if(m.by==='BAR'||m.by==='BEAT') return [P.icon('metro'),m.by==='BAR'?W.bar:W.beat];
    if(m.by==='LEVEL'||m.by==='METER') return [P.icon('audio'),m.by==='METER'?num:null];
    return [P.icon(m.by==='PITCH'?'over':'keys'),num];
  }
  function slider([key,label,def,options],p) {
    const step=options?100/(options.length-1):1;
    const format=v=>options?options[Math.round(v/step)]:['RATE','FREQ'].includes(key)?
      String(root.S88Signal.cycles(v)):Math.round(v)+'%';
    const bar=range({label,id:key,min:0,max:100,value:p.set[key],def,step,arrow:step,
      format,set:(v,id)=>set(key,Math.min(100,v),id)});
    controls.set(key,bar);
    if (p.moves?.[key]) bar.classList.add('vs-moving');
    const m=p.moves?.[key];
    const tip=W.route+' '+label+(m?' · '+({SLOW:W.one,SECOND:W.two,LEVEL:W.signal,METER:W.level,
      LINE:W.line,TRACK:W.track,BAR:W.bar,BEAT:W.beat,PITCH:W.pitch,LFO:W.lfo+' '+(m.lfo+1)})[m.by]+
      (m.track>=0?' · '+(m.track+1):''):'');
    const move=button(mark(m),()=>routes(key),
      {'aria-label':tip,title:tip,'data-move':key,'data-by':m?.by,'aria-pressed':String(!!m)});
    return h('div',{class:'vs-row'},bar,move);
  }
  function connect(socket) {
    if (!patch.accepts(socket,pending)) {status.textContent=W.error;return;}
    act('patch',{socket,from:pending});
    pending='';
    for (const b of strip.querySelectorAll('[data-send]')) b.setAttribute('aria-pressed','false');
    build();
  }
  function go(selector) {
    const target=strip.querySelector(selector);
    target?.focus({preventScroll:true});
    target?.scrollIntoView({block:'center'});
  }
  function output(name,p) {
    const send=button('● '+name,()=>{
      pending=pending===name?'':name;
      status.textContent=pending?name+' →':'';
      for (const b of strip.querySelectorAll('[data-send]'))
        b.setAttribute('aria-pressed',String(b.dataset.send===pending));
    },{'data-send':name,'aria-pressed':String(name===pending),'aria-label':W.output+' '+name});
    const links=Object.entries({...score.sockets,...p.wire}).filter(([,from])=>from===name)
      .map(([k])=>{
        const to=k==='Key'?'Mix':k==='Deflect'?'Scan':k;
        return button('→ '+to+(k!==to?' · '+k:''),()=>go('[data-socket="'+k+'"]'),{'data-to':k});
      });
    return h('div',{class:'vs-ports vs-out'},send,links);
  }
  function ports(name,p) {
    const holes=[name,name==='Mix'?'Key':name==='Scan'?'Deflect':''].filter(k=>score.sockets[k]);
    return h('div',{class:'vs-ports'},holes.map(k=>{
      const from=p.wire?.[k]||score.sockets[k], label=k===name?W.picture:k==='Key'?W.key:W.deflect;
      return button(label+' ◉ '+from,()=>pending?connect(k):go('[data-send="'+from+'"]'),
        {'data-socket':k,'aria-label':label+' · '+W.wire+' '+from});
    }));
  }
  function active(key,p) {
    const v=p.set, mode=Math.round(v.MODE*.06), slices=Math.round(v.SLICES*.04);
    if(['LOCK','WAVE','RATE','PHASE','DRIFT'].includes(key)) return v.SOURCE<10;
    if(key==='WIDTH') return !!v.GATE;
    if(key==='KEY') return mode===6;
    if(['CUT','SOFT'].includes(key)) return mode>=4;
    if(['INK','MIDDLE','LIGHT','PEAK'].includes(key)) return slices>=2;
    if(key==='CYCLE') return slices===1;
    if(['ZOOM','TURN','X','Y','TINT'].includes(key)) return !!v.GAIN;
    if(['SLOW','SECOND'].includes(key)) return Object.values(p.moves||{}).some(m=>m.by===key);
    if(['LINES','LIFT','TWIST','PINCH'].includes(key)) return v.SOUND<75;
    return true;
  }
  function update(p) {
    for (const [k,e] of controls) {
      if (e.stands()!==p.set[k]) e.sees(p.set[k]);
      e.parentNode.hidden=!active(k,p);
    }
    for(const el of strip.querySelectorAll('[data-mode]')) {
      el.hidden=+el.dataset.mode!==Math.round(p.set.SOURCE/20);
      if(!el.hidden && el.tagName==='SELECT') loadChoices(el);
    }
    if(moving) syncRoute(p.moves?.[moveKey]);
    if(!monitor) for(const [i,axis] of axes.entries()) {
      for(const item of axis.options) item.disabled=!active(item.value,p) ||
        (p.set.SOUND>=75 && !['SWING','HEAVE','GHOST','TEAR','HUM','DROP','SYNCLOSS','BLEED'].includes(item.value));
      if(axis.selectedOptions[0]?.disabled) {
        const other=axes[1-i].value;
        const first=i?'HEAVE':'SWING';
        axis.value=axis.dataset.was=first!==other?first:i?'SWING':'HEAVE';
      }
    }
  }
  function build() {
    const y=area.scrollTop,p=patch.patch(thing());
    const focus=document.activeElement?.dataset;
    controls.clear(); taps.clear();visible.clear();observer.disconnect();
    const modules=monitor?[[W.watch,score.tube]]:score.modules;
    strip.replaceChildren(...modules.map(([name,rows],i)=>{
      const screen=h('canvas',{role:'img','aria-label':name});
      if(!monitor){ taps.set(name,screen);observer.observe(screen); }
      return h('section',{},h('h3',{},name),!monitor&&ports(name,p),!monitor&&screen,
        rows.map(row=>slider(row,p)),!i&&inputs(p),!monitor&&name!=='Out'&&output(name,p));
    }));
    update(p);
    for(const key of ['socket','send','move','field','k','to']) if(focus?.[key])
      [...strip.querySelectorAll('[data-'+key+']')].find(e=>e.dataset[key]===focus[key])?.focus({preventScroll:true});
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
    ink.setAttribute('width',r.width); ink.setAttribute('height',r.height);
    const shown=rect=>rect.top>=view.top && rect.bottom<=view.bottom;
    for (const b of strip.querySelectorAll('[data-socket]')) {
      const link=strip.querySelector('[data-to="'+b.dataset.socket+'"]');
      if (!link) continue;
      const a=link.parentElement.firstElementChild, start=a.getBoundingClientRect(),end=b.getBoundingClientRect();
      // Follow the gutter so a lead never hides a name or a slider.
      if (!shown(start)&&!shown(end)) continue;
      const x=start.left-r.left,y=start.top-r.top+22,u=end.left-r.left+22,v=end.top-r.top;
      const gutter=a.closest('section').getBoundingClientRect().left-r.left-7;
      const turn=b.closest('section').getBoundingClientRect().left-r.left-7;
      const path=document.createElementNS(ns,'path');
      const middle=a.closest('section').getBoundingClientRect().bottom-r.top+8;
      const out=`M${x},${y} H${gutter}`, into=`V${v-6} H${u} V${v}`;
      const label=link.getBoundingClientRect();
      const stub=` V${label.top-r.top-3} H${label.left-r.left+22} v3`;
      path.setAttribute('d',!shown(start)?`M${turn},${v-16} ${into}`:
        !shown(end)?out+stub:out+` V${middle} H${turn} `+into);
      ink.append(path);
    }
    strip.append(ink);
  }
  const signature=p=>JSON.stringify([p.wire,p.clip,p.text,p.photo,
    Object.entries(p.moves||{}).map(([key,m])=>[key,m.by,m.track,m.lfo,m.lane])]);
  function choose(name,item) {
    if (!act('preset',{name,item})) return;
    moving?.remove(); moving=null; moveKey=''; pending='';
    showShelf(false); build();
  }
  const pictures=button(W.presets,presets,{'aria-expanded':'false'});
  function showShelf(on) {
    shelf.hidden=!on;area.hidden=on;
    pictures.setAttribute('aria-expanded',String(on));
    if(!on){cords();pictures.focus();}
  }
  dialog.addEventListener('cancel',e=>{
    if (document.activeElement?.tagName==='INPUT') document.activeElement.blur();
    if(full) expand();
    else if(!shelf.hidden) showShelf(false);
    else if(moving) closeRoute();
    else if(pending) strip.querySelector('[data-send="'+pending+'"]')?.click();
    else return;
    e.preventDefault();
  });
  async function presets() {
    if (!shelf.hidden) return showShelf(false);
    if(moving) closeRoute();
    showShelf(true);
    const name=h('input',{'aria-label':W.name,placeholder:W.name,maxlength:48});
    const own=h('div',{class:'vs-grid'});
    function refresh() {
      const bank=new Map();
      for (const q of root.S88L.user.videosynth||[]) {
        try { bank.set(q.name,JSON.parse(q.json)); } catch { /* unreadable memory */ }
      }
      if(!dialog.open || !thing()) return;
      for (const q of patch.patch(thing()).bank||[]) bank.set(q.name,q.item);
      own.replaceChildren(...[...bank].map(([k,v])=>button(k,()=>choose(k,v))));
    }
    const save=button(W.save,async()=>{
      const k=name.value.trim();
      if (!act('keep',{name:k})) return;
      refresh();
      const item=thing().video.bank.find(q=>q.name===k).item;
      await root.S88L.saveUser('videosynth',k,item);
    });
    shelf.replaceChildren(h('h3',{},W.mine),h('div',{class:'vs-save'},name,save),own);
    name.addEventListener('keydown',e=>{if(e.key==='Enter') save.click();});
    name.focus();
    let folder,grid;
    score.pictures.forEach(([group,title],i)=>{
      if (group!==folder) {
        folder=group; grid=h('div',{class:'vs-grid'});
        shelf.append(h('h3',{},group),grid);
      }
      const tile=h('span',{style:{'background-position':'center '+(100*i/(score.pictures.length-1))+'%'}});
      shelf.lastChild.append(button([tile,title],()=>choose(title)));
    });
    refresh();
    await root.S88L.refreshUser('videosynth'); refresh();
  }
  const axes=monitor?[]:score.axes.map((key,i)=>h('select',{'aria-label':i?W.up:W.across},
    score.modules.flatMap(([name,rows])=>rows.filter(row=>!row[3]).map(([k,label])=>
      h('option',{value:k,selected:key===k},label)))));
  axes.forEach((axis,i)=>axis.onchange=()=>{
    if(axis.value===axes[1-i].value) axes[1-i].value=axis.dataset.was;
    for(const a of axes) a.dataset.was=a.value;
  });
  for(const a of axes) a.dataset.was=a.value;
  if(!monitor) picture.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    const r=picture.getBoundingClientRect(), id='vs'+e.timeStamp;
    const keys=axes.map(a=>a.value);
    const move=q=>{
      const values=[(q.clientX-r.left)/r.width,(r.bottom-q.clientY)/r.height];
      keys.forEach((key,i)=>set(key,Math.round(Math.min(1,Math.max(0,values[i]))*100),id));
    };
    if(root.S88Hold.start(e,{move})) {picture.setPointerCapture(e.pointerId);move(e);}
  });
  function another() {
    const p=patch.patch(thing());
    delete p.bank;
    for(const [key,reach] of Object.entries(score.vary)) if(active(key,p)) {
      if(['LIFT','SWING','HEAVE','TWIST'].includes(key) && root.S88Signal.straight(p.set)) continue;
      const d=reach*(.4+Math.random()*.6)*(Math.random()<.5?-1:1);
      const v=p.set[key]+d;
      p.set[key]=Math.round(v<0||v>100?p.set[key]-d:v);
    }
    act('preset',{name:W.another,item:p});
  }
  function put() {
    const engine=root.S88VideoEngine, film=engine.filmProject(M.song);
    const i=film?engine.resolveAtBar(film,M.heardSteps()/16)?.sceneIdx??0:0;
    if(run('film.put',{i,thing:{kind:'CLIP',clip:'synth:'+slot,layer:3}})!==false)
      status.textContent=W.placed+' '+(i+1);
  }
  const header=h('header',{},picture,fill,h('div',{},h('strong',{},title+' · '+slot),
    transport,button(P.icon('undo'),()=>run('edit.undo'),{'aria-label':W.undo,title:W.undo}),
    button(P.icon('redo'),()=>run('edit.redo'),{'aria-label':W.redo,title:W.redo}),
    !monitor&&[pictures,button(W.another,another),button(W.put,put)],
    button(W.close,close),axes.map((axis,i)=>h('label',{},i?W.up:W.across,axis)),status));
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
    transport.textContent=root.S88App.playing()?W.stop:W.live;
    const shown=full||area.hidden?[]:[...taps].filter(([,c])=>visible.has(c));
    const result=play.frame(slot,n,null,M.song,[...new Set(['Out',...shown.map(([k])=>k)])]);
    if (!result) return;
    const moved=play.settings(t,n,()=>{});
    for (const [key,e] of controls) {
      const connected=!!moved.moves[key] || (M.song.automation||[]).some(l=>l.on &&
        l.target?.param==='vid.synth.'+slot+'.'+key.toLowerCase());
      e.classList.toggle('vs-moving',connected);
      if(connected) e.style.setProperty('--moving',moved.set[key]+'%');
    }
    if(picture.width!==result.w){picture.width=result.w;picture.height=result.h;}
    picture.getContext('2d').drawImage(result.image,0,0);
    for (const [name,c] of shown) play.paint(c,result.stages[name]);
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
