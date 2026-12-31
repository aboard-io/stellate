// A single rendering of the musical roles chosen by the compiler. Atlas and
// rehearsal use the same view scopes and the same live placement keys.
(function(W){
'use strict';
const P=W.S88Plain,{h}=P,M=W.S88,msg=W.S88L10n.t;
let close;
function stop(){ close?.(); close=null; }

const rowHeight=22;
function roll(items,send){
  const count=items[0].meta.count;
  const columns=Array.from({length:count},()=>[]);
  for(const item of items) columns[item.meta.column].push(item);
  const draws=columns.map(col=>col.find(i=>i.meta.kind==='draw'));
  const notes=items.filter(i=>i.meta.kind==='pitch');
  const keys=new Map();
  for(const draw of draws) for(const k of draw?.meta.pitches||[]) keys.set(k.midi,k);
  for(const i of notes) keys.set(i.meta.midi,{label:i.meta.mark,inside:i.meta.inside});
  const range=notes.map(i=>i.meta.midi);
  if(!range.length){
    const seed=items.find(i=>i.meta.kind==='add')?.bind.n??0;
    range.push(draws[0]?.meta.pitches.find(k=>k.n===seed)?.midi??seed);
  }
  const low=Math.max(0,Math.min(...range)-3), high=Math.min(17,Math.max(...range)+3);
  const labels=[],stripes=[];
  for(let n=high;n>=low;n--){
    const key=keys.get(n);
    labels.push(h('div',{},(key?.label||M.noteName(n))+(key?.inside===false?' ·':'')));
    stripes.push(h('div',{'data-scale':key?.inside}));
  }
  const pct=n=>100*n/count+'%';
  const plane=h('div',{class:'gs-plane'},stripes);
  for(const [column,col] of columns.entries()){
    const draw=draws[column],add=col.find(i=>i.meta.kind==='add'||i.meta.kind==='gate');
    const keyAt=e=>{
      const pitch=high-Math.floor((e.clientY-plane.getBoundingClientRect().top)/rowHeight);
      return draw?.meta.pitches.find(k=>k.midi===pitch);
    };
    plane.append(h('button',{type:'button',class:'gs-column','data-step':column,'data-count':count,
      'data-beat':col[0].meta.beat,'aria-label':add?.label||msg('gs-add'),tabindex:-1,disabled:!draw?.enabled,
      style:{left:pct(column),width:pct(1)},onclick:e=>{
        const k=keyAt(e);
        if(k) return send(draw,{n:k.n});
      }}));
  }
  for(const note of notes){
    const {layer,column,mark,midi,offset}=note.meta;
    const get=kind=>columns[column].find(i=>i.meta.kind===kind&&i.meta.layer===layer);
    const len=get('length'),move=get('move'),remove=get('remove')||columns[column].find(i=>i.meta.kind==='gate');
    const duration=len.fields[0].value;
    const edge=h('span',{class:'gs-edge'}),text=h('span',{},mark);
    const label=note.label+' · '+mark+' · '+len.label+' · '+duration;
    const chip=h('button',{type:'button',class:'gs-note','data-key':note.key,'data-step':column,'data-count':count,
      'data-detuned':!!offset,title:label+' — '+msg('gs-keyboard'),'aria-label':label,'aria-description':msg('gs-keyboard'),
      onpointerdown:grab,onkeydown:keyboard,ondblclick:()=>send(remove)},text,edge);
    function place(x,y,l,title){
      chip.style.left=pct(x); chip.style.top=(high-y)*rowHeight+'px';
      chip.style.width=pct(Math.min(count-x,l)); text.textContent=title;
    }
    function edit(dx,dy,resize){
      if(resize){
        const options=len.fields[0].choices.map(c=>c.value),want=duration+dx;
        const l=options.reduce((a,b)=>Math.abs(b-want)<Math.abs(a-want)?b:a);
        place(column,midi,l,mark);
        if(l!==duration) return ()=>send(len,{l});
      }else{
        const x=Math.max(0,Math.min(count-1,column+dx));
        const pitches=note.fields[0].choices;
        const k=pitches?.find(p=>p.midi===midi+dy),s=columns[x][0].meta.step;
        if(k && move.meta.positions.includes(s) && (x!==column||dy)){
          place(x,k.midi,duration,k.label);
          return ()=>send(move,{s,n:k.n??k.value});
        }
      }
      place(column,midi,duration,mark);
    }
    function grab(e){
      if(e.button!==0) return;
      const step=plane.getBoundingClientRect().width/count,resize=e.target===edge;
      let apply;
      const clear=()=>{chip.classList.remove('gs-held');place(column,midi,duration,mark);};
      if(W.S88Hold.start(e,{move:q=>{
        const dx=(q.clientX-e.clientX)/step;
        apply=edit(resize?Math.round(dx*4)/4:Math.round(dx),Math.round((e.clientY-q.clientY)/rowHeight),resize);
      },cancel:clear,end(){clear();return apply?.();}})) chip.classList.add('gs-held');
    }
    function keyboard(e){
      const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft');
      const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
      if(!dx&&!dy&&!['Delete','Backspace'].includes(e.key)) return;
      e.preventDefault();e.stopPropagation();
      if(!dx&&!dy) return send(remove);
      return edit(dx,dy,e.shiftKey&&dx)?.();
    }
    place(column,midi,duration,mark);
    plane.append(chip);
  }
  return h('div',{class:'gs-roll'},h('div',{class:'gs-keys'},labels),plane);
}

function grid(items,send){
  const rows=new Map();
  for(const i of items){
    const {row,kind,column,mark,count,beat}=i.meta;
    if(!['add','pads','gate','mark'].includes(kind)) continue;
    const key=i.bind.lane??i.bind.mark??i.bind.slot??'notes';
    if(!rows.has(key)) rows.set(key,h('div',{class:'gs-row'},h('b',{},row)));
    rows.get(key).append(h('button',{type:'button','aria-label':i.label,'data-key':i.key,
      'data-step':column,'data-count':count,'data-beat':beat,style:{'grid-column':String(column+2)},
      'aria-pressed':i.pressed==null?null:String(i.pressed),disabled:!i.enabled,title:i.why||i.label,
      onclick:()=>send(i)},mark||String(i.meta.step+1)));
  }
  const melodic=items.some(i=>i.meta.kind==='pitch'||i.meta.kind==='draw');
  return h('div',{class:'gs-grid'},h('div',{class:'gs-pattern',style:{'--steps':items[0].meta.count}},
    melodic&&roll(items,send),[...rows.values()],h('i',{class:'gs-cursor','aria-hidden':'true',hidden:true})));
}
// The zoomed-out instruments show the same active step rows as the editor.
function glance(p,thing){
  const {items}=thing.data;
  p.text(thing.name,10,6,{weight:'heading',most:p.w-20});
  const cells=items.filter(i=>i.meta.column!=null && ['gate','pads','pitch'].includes(i.meta.kind));
  const rows=[...new Set(cells.map(i=>i.group+'-'+i.meta.row))];
  if(!rows.length){
    const level=items.find(i=>i.meta.kind==='level');
    p.text(level?level.label+' '+Math.round(level.fields[0].value)+'%':msg('gs-silent'),10,36,{most:p.w-20});
    return;
  }
  const h=Math.min(18,(p.h-44)/rows.length);
  if(h<3) return;
  for(const i of cells){
    const w=(p.w-20)/i.meta.count;
    if(w<3&&!i.pressed) continue;
    const y=rows.indexOf(i.group+'-'+i.meta.row);
    p.rect(10+i.meta.column*w,34+y*h,Math.max(1,w-2),h-2,{corner:2,edge:'ink',width:.5,fill:i.pressed?'accent':'surface'});
  }
}

// Pattern thumbnails stay sharp at any density and use the actual attacks,
// including patterns that have never been placed in the arrangement.
function miniature(pat){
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

function arrows(node){
  return [-1,1].map(d=>{
    const label=msg(d<0?'gs-scroll-left':'gs-scroll-right');
    return P.action('',{'aria-label':label,title:label,onclick:()=>{
      node.scrollLeft+=d*Math.max(100,node.clientWidth-96);
    }},{symbol:d<0?'left':'right',compact:true});
  });
}
// Layout is defined by the projection. The renderer has no genre names,
// player rules, song state or command ids.
function panel(items,send){
  const {title,about,accent}=items[0].meta;
  const controls=kind=>items.filter(i=>i.meta.kind===kind);
  const cells=items.filter(i=>i.meta.column!=null);
  function tiles(kind,cls){
    const list=controls(kind);
    return !!list.length&&h('div',{class:cls},list.map(i=>h('button',{type:'button','data-accent':i.meta.accent,
      'aria-pressed':i.pressed==null?null:String(i.pressed),'data-key':i.key,
      title:i.why||i.meta.detail||i.tip,disabled:!i.enabled,onclick:()=>send(i)},
      i.meta.motif&&miniature(i.meta.motif),h('b',{},i.label),h('small',{},i.meta.detail))));
  }
  function control(item){
    const f=item.fields[0];
    if(!f) return P.mapControl(item,send);
    if(item.meta.kind==='lyrics'){
      const area=/** @type {HTMLTextAreaElement} */ (h('textarea',{'data-key':item.key,rows:4,
        required:f.required,'aria-label':item.label,dir:'auto'}));
      area.value=f.value;
      return h('form',{onsubmit:e=>{
        e.preventDefault();
        if(f.required&&!area.value.trim()) return;
        area.blur?.();
        return send(item,{value:area.value.trim()});
      }},h('label',{},h('b',{},item.label),area),P.action(msg('gs-apply-words'),{type:'submit',disabled:!item.enabled}));
    }
    if(f.kind==='text'){
      const input=/** @type {HTMLInputElement} */ (h('input',{value:f.value,'data-key':item.key,'aria-label':item.label,
        required:true,maxlength:item.meta.max,spellcheck:'false'}));
      return h('form',{onsubmit:e=>{e.preventDefault();input.blur?.();return send(item,{[f.name]:input.value});}},
        input,P.action(item.label,{type:'submit',disabled:!item.enabled}));
    }
    if(f.kind==='number') return h('div',{title:item.meta.condition||item.meta.description},P.mapControl(item,send));
    return h('label',{class:'gs-field',title:item.why||item.meta.condition||item.meta.description||item.tip},h('b',{},item.label),
      f.choices.length>8?h('select',{'data-key':item.key,disabled:!item.enabled,
        onchange:e=>send(item,{[f.name]:f.choices[e.target.value].value})},
        f.choices.map((c,n)=>h('option',{value:n,selected:c.value===f.value},c.label))):P.mapControl(item,send));
  }
  function row(kind,cls='gs-tools'){
    const list=controls(kind);
    if(!list.length) return false;
    if(!list[0].meta.family) return h('div',{class:cls},list.map(control));
    const families=new Map();
    for(const item of list){
      const name=item.meta.family;
      if(!families.has(name)) families.set(name,[]);
      families.get(name).push(item);
    }
    return [...families].map(([name,fields])=>h('fieldset',{class:'gs-family'},
      h('legend',{},name),h('div',{class:cls},fields.map(control))));

  }
  const sheet=cells.length&&grid(cells,send);
  return h('article',{'data-part':items[0].group,'data-accent':accent},
    !items[0].meta.saved&&h('h3',{},title),!items[0].meta.saved&&about&&h('small',{},about),tiles('jump','gs-bank gs-jumps'),tiles('tile','gs-bank'),tiles('chord','gs-chords'),
    row('tools'),row('lyrics','gs-lyrics'),row('write'),row('setting','gs-settings'),
    !!controls('sweep').length&&h('div',{class:'gs-sweeps'},h('b',{},msg('gs-automation')),
      h('small',{},msg('gs-sweep-help')),row('sweep','gs-settings')),
    !!controls('tone').length&&h('div',{class:'gs-motion'},h('b',{},msg('gs-cycle')),
      h('small',{},msg('gs-cycle-help')),row('tone','gs-settings')),
    !!controls('player').length&&h('details',{},h('summary',{},msg('gs-player-settings')),row('player','gs-settings')),
    !!sheet&&h('div',{class:'gs-tools'},arrows(sheet),h('small',{},
      cells.some(i=>i.meta.kind==='pitch'||i.meta.kind==='draw')?msg('gs-gesture')+' '+msg('gs-draw'):msg('gs-drumming'))),
    !!sheet&&sheet,!!controls('variation').length&&h('b',{},controls('variation')[0].meta.rule),
    tiles('variation','gs-bank'),row('rule','gs-settings'),row('effect'));
}

function editor(box,map,back,host){
  const body=h('div',{}), status=h('div',{role:'status'}), root=h('section',{class:'pl gs-editor'},body,status);
  box.replaceChildren(root);
  let update=()=>{};
  let dirty=true,frame,moved,target,busy=false;
  const refresh=()=>{dirty=true;};
  async function send(i,values,group){
    if(busy||!i.enabled){status.textContent=i.why;return;}
    if(i.meta.confirm&&!W.confirm(i.meta.confirm)) return;
    try{
      busy=true;
      const result=await map.run(i.key,values,{group,confirmed:!!i.meta.confirm});
      if(result.ok&&i.meta.target) target=i.meta.target;
      if(result.ok&&i.meta.kind==='move') moved={group:i.group,...values};
      status.textContent=result.ok?(i.meta.saved?msg('gs-saved'):''):result.why;
      if(result.ok&&i.meta.exit) host?.openArrange?.();
      return result.ok;
    }catch(e){status.textContent=e.message;W.S88Faults?.error('Studio',e);}
    finally{busy=false;refresh();}
  }
  function draw(){
    const focus=/** @type {HTMLElement|null} */ (document.activeElement)?.dataset;
    const nodes=()=>Array.from(body.querySelectorAll('.gs-grid,.gs-bank,.gs-chords'));
    const scroll=nodes().map(e=>e.scrollLeft),top=root.scrollTop;
    const opened=Array.from(body.querySelectorAll('article')).filter(el=>el.querySelector('details')?.open).map(el=>el.dataset.part);
    const groups=new Map();
    for(const item of map.read()){
      if(!groups.has(item.group)) groups.set(item.group,[]);
      groups.get(item.group).push(item);
    }
    const tools=groups.get('studio');groups.delete('studio');
    const home=P.action(msg('gs-title'),{onclick:back},{symbol:'left'});
    const head=h('header',{},home,h('div',{},h('strong',{},tools[0].meta.title),h('br'),h('small',{},tools[0].meta.about)),
      tools.filter(i=>i.meta.kind==='tools').map(i=>P.mapControl(i,send)));
    const position=h('strong',{class:'gs-position'}), meters=new Map();
    const monitor=h('div',{class:'gs-monitor'},position,tools.filter(i=>i.meta.kind==='monitor').map(i=>{
      const info=h('small',{}),name=msg(i.pressed?'gs-unmute-player':'gs-mute-player',{player:i.label});
      const button=h('button',{type:'button','data-key':i.key,'data-accent':i.meta.accent,
        'aria-label':name,title:name,'aria-pressed':String(i.pressed),onclick:()=>send(i)},
        h('b',{},name),info);
      meters.set(i.bind.seat,{info,button,muted:i.pressed});
      return button;
    }));
    const impact=map.impact?.(),cue=h('output',{class:'gs-impact','aria-live':'polite'});
    const affected=new Set(impact?.changes.map(c=>c.index));
    const articles=[...groups.values()].map(list=>panel(list,send));
    body.replaceChildren(head,h('div',{class:'gs-live'},monitor,cue),panel(tools.filter(i=>!['tools','monitor'].includes(i.meta.kind)),send),...articles);
    const sections=new Map(),lines=[];
    for(const el of articles){
      const group=el.dataset.part,list=groups.get(group);
      const details=el.querySelector('details');
      if(details&&opened.includes(group)) details.open=true;
      const line=el.querySelector('.gs-cursor'),cell=list.find(i=>i.meta.column!=null);
      if(line&&cell) lines.push({group,line,count:cell.meta.count,k:cell.bind.k??0});
      const tiles=list.filter(i=>i.meta.index!=null);
      if(tiles.length){
        const lookup=new Map(tiles.map(i=>[i.key,i.meta.index]));
        for(const button of el.querySelectorAll('button')) if(lookup.has(button.dataset.key)) sections.set(lookup.get(button.dataset.key),button);
      }
    }
    for(const [index,button] of sections) button.classList.toggle('gs-affected',affected.has(index));
    let previous,lastParts;
    update=()=>{
      const now=map.now?.(),stamp=now?[now.absolute,now.beat,now.index].join('/'):'';
      if(stamp!==previous||lastParts!==now?.playing){
        lastParts=now?.playing;
        previous=stamp;
        if(impact){
          const at=impact.changes.find(c=>c.absolute>=(now?.absolute||1))||impact.changes[0];
          const label=impact.label;
          const text=at?msg('gs-impact',{label,section:at.section,bar:at.absolute,
            players:at.players.map(p=>p.name).join(', ')||msg('gs-whole-mix')}):
            [msg(impact.scope==null?'gs-no-change':'gs-no-loop-change',{label}),impact.condition].filter(Boolean).join(' ');
          if(cue.textContent!==text) cue.textContent=text;
        }
        position.textContent=now?msg('gs-now',{section:(now.index+1)+' · '+now.section,bar:now.bar,bars:now.length,beat:now.beat}):msg('gs-ready');
        for(const [index,button] of sections) button.classList.toggle('gs-playing',index===now?.index);
        for(const [seat,{info,button,muted}] of meters){
          const part=now?.playing[seat];
          button.classList.toggle('gs-playing',!!part);
          info.textContent=muted?msg('gs-muted'):!now?'':part?[part.name,part.change,part.sweeping&&'↗'].filter(Boolean).join(' · '):msg('gs-resting');
        }
      }
      position.style.setProperty('--progress',now?100*(now.bar-1+now.step/now.steps)/now.length+'%':'0%');
      for(const {group,line,count,k} of lines){
        const part=now?.playing[group];
        line.hidden=!part||part.k!==k;
        if(!line.hidden){
          const fraction=(((now.bar-1)*now.steps+now.step)%count)/count;
          line.style.left='calc(var(--gutter) + (100% - var(--gutter)) * '+fraction+')';
        }
      }
    };
    nodes().forEach((e,j)=>{e.scrollLeft=scroll[j]||0;});
    root.scrollTop=top;
    if(target){
      Array.from(body.querySelectorAll('article')).find(el=>el.dataset.part===target)?.scrollIntoView?.({block:'start'});
      target=null;
    }
    if(moved){
      const pitch=groups.get(moved.group)?.find(i=>i.meta.kind==='pitch'&&i.meta.step===moved.s&&i.fields[0].value===moved.n);
      moved=null;
      if(pitch) body.querySelectorAll('button').forEach(e=>{if(e.dataset.key===pitch.key)e.focus({preventScroll:true});});
    }else if(focus) /** @type {HTMLElement[]} */ (Array.from(body.querySelectorAll('[data-key],[data-k]'))).find(e=>
      focus.key&&e.dataset.key===focus.key || focus.k&&e.dataset.k===focus.k)?.focus({preventScroll:true});
  }
  function paint(){
    if(dirty&&!busy&&!P.dragging&&!P.typing&&!['INPUT','TEXTAREA'].includes(document.activeElement?.tagName||'')){dirty=false;draw();}
    update();
    frame=requestAnimationFrame(paint);
  }
  const off=map.subscribe(refresh), language=W.S88L10n.onChange(refresh);
  function rest(){cancelAnimationFrame(frame);frame=null;}
  function wake(){if(frame==null){refresh();paint();}}
  wake();
  return {rest,wake,close(){rest();off();language();root.remove();}};
}

async function mount(container,host,createAtlas){
  stop();
  const G=W.S88GenreStudio,A=W.S88App,C=W.S88C;
  let disposed=false,atlas;
  function leave(){
    atlas?.destroy(); atlas=null;
    if(C.when('design.genre.hearStop')) C.exec('design.genre.hearStop');
  }
  close=()=>{disposed=true;leave();container.replaceChildren();};
  C.get('band.newSong');C.get('design.genre.open');
  await M.band.ready;
  await Promise.all(['genres','patches','kits'].map(k=>W.S88Drawers.ready(k)));
  const build=createAtlas||await import('./lib/atlas/src/index.js').then(m=>m.createCommandAtlas);
  const D=A.designGenreParts;
  async function back(){
    leave();
    if(disposed) return;
    await A.designGenreSync();
    if(disposed) return;
    const {genre,dirty}=D.current();
    const catalog=M.band.genres().map(g=>g.name).sort();
    const initial=genre?.parent||M.song.band?.genre||catalog[0];
    const option=name=>h('option',{value:name,selected:name===initial},name);
    const detail=h('div',{'aria-live':'polite'});
    const picker=/** @type {HTMLSelectElement} */ (h('select',{'aria-label':msg('gs-title'),onchange:()=>show(picker.value)},
      catalog.map(option)));
    async function choose(action){
      if(action){
        if(dirty&&!W.confirm(msg('gs-discard'))) return;
        await C.exec('design.genre.'+action,action==='open'?{name:picker.value}:{});
        await C.exec('design.genre.seed',{value:88});
        if(action==='blank') await C.exec('design.genre.sec.fill');
      }
      if(D.current().genre.code) await A.designGenreRules();
      if(disposed) return;
      const studio=G.recipe(),canvas=h('div',{class:'gs-atlas'});
      const renderers={genre:{draw:{glance},mount:(box,map)=>editor(box,map,back,host)}};
      container.replaceChildren(canvas);
      atlas=build(canvas,studio,{renderers,open:['studio']});
    }
    function show(name){
      const g=M.band.genre(name);
      detail.replaceChildren(h('p',{},[g.tradition,g.place,M.band.pulse(g.meter).name,g.mode,g.bpm+' BPM'].filter(Boolean).join(' · ')),
        h('p',{},g.who?.filter(Boolean).join(' · ')));
    }
    container.replaceChildren(h('section',{class:'pl gs-landing'},h('div',{},
      h('h1',{},msg('gs-title')),h('p',{},msg('gs-about')),picker,detail,
      h('div',{class:'gs-actions'},
        P.action(msg('gs-edit'),{onclick:()=>choose('open')},{variant:'primary',symbol:'pencil'}),
        P.action(msg('gs-blank'),{onclick:()=>choose('blank')},{symbol:'plus'}),
        genre&&P.action(msg('gs-again',{name:genre.name}),{onclick:()=>choose()},{symbol:'right'})))));
    show(picker.value||catalog[0]);
  }
  await back();
}
W.S88GenreStudioLab={mount,stop};
})(window);
