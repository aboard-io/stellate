// A single rendering of the musical roles chosen by the compiler. Atlas and
// rehearsal use the same view scopes and the same live placement keys.
(function(W){
'use strict';
const P=W.S88Plain,{h}=P,M=W.S88,msg=W.S88L10n.t;
let close;
function stop(){ close?.(); close=null; }

function grid(items,send){
  const rows=new Map();
  for(const i of items){
    const {row,kind,column,mark,count,beat,layer}=i.meta, key=kind+'-'+(i.bind.pad??layer??0);
    if(!rows.has(key)) rows.set(key,h('div',{class:'gs-row',style:{'--steps':count}},h('b',{},row)));
    const attrs={'aria-label':i.label,'data-key':i.key,'data-step':column,'data-count':count,'data-beat':beat,'data-detuned':!!i.meta.offset,
      style:{'grid-column':String(column+2)},disabled:!i.enabled,title:i.why||i.label};
    let cell;
    if(i.fields.length && i.enabled){
      // Keep the picker compact until opened. The map supplies the exact
      // sounding labels, including any offset from equal temperament.
      const {name,value,choices}=i.fields[0];
      const expand=()=>{
        if(cell.options.length>1) return;
        cell.replaceChildren(...choices.map(v=>h('option',{value:v.value,selected:v.value===value},v.label)));
      };
      cell=h('select',{...attrs,onfocus:expand,onpointerdown:expand,
        onchange:()=>send(i,{[name]:Number(cell.value)})},h('option',{value},mark));
    }else{
      cell=h('button',{type:'button',...attrs,'aria-pressed':i.pressed==null?null:String(i.pressed),
        onclick:()=>send(i)},mark||String(i.meta.step+1));
    }
    rows.get(key).append(cell);
  }
  return h('div',{class:'gs-grid'},[...rows.values()]);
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
  const w=(p.w-20)/Math.max(...cells.map(i=>i.meta.count)), h=Math.min(18,(p.h-44)/rows.length);
  if(w<3 || h<3) return;
  for(const i of cells){
    const y=rows.indexOf(i.group+'-'+i.meta.row);
    p.rect(10+i.meta.column*w,34+y*h,w-2,h-2,{corner:2,edge:'ink',width:.5,fill:i.pressed?'accent':'surface'});
  }
}

function editor(box,map,studio,view,back){
  const body=h('div',{}), status=h('div',{role:'status'}), root=h('section',{class:'pl gs-editor'},body,status);
  box.replaceChildren(root);
  let dirty=true,frame,active=-1,clip,page,goal;
  function refresh(){ dirty=true; }
  async function send(i,values,group){
    if(!i.enabled){status.textContent=i.why;return;}
    const result=await map.run(i.key,values,{group});
    status.textContent=result.ok?'':result.why;
    refresh();
  }
  function suggestion(idea){
    const {options,listen,change,why,evidence}=idea;
    const choose=options.length>1&&h('select',{'aria-label':msg('gs-goal'),'data-key':'goal',
      onchange:event=>{goal=event.target.value;refresh();}},
      options.map(x=>h('option',{selected:x===listen,value:x.meta.evidence.kind},x.meta.title)));
    return h('aside',{},choose,h('span',{},why),P.action(listen.label,{onclick:()=>send(listen),disabled:!listen.enabled},{symbol:'play'}),
      change&&P.action(change.label,{disabled:!change.enabled,onclick:()=>{goal=evidence.kind;return send(change);}},{variant:'primary'}));
  }
  function draw(){
    const pos=studio.position(), home=P.action(studio.plan.genre,{onclick:back},{symbol:'left'});
    if(!pos){
      const actions=studio.history.canRedo?[P.action(msg('gs-redo'),{onclick:()=>studio.history.redo()})]:[];
      body.replaceChildren(home,h('p',{},msg('gs-missing')),...actions);
      clip=null; return;
    }
    const items=map.read(), form=items.filter(i=>i.group==='form');
    const focus=root.contains(document.activeElement)?document.activeElement.dataset:null;
    const scroll=[...body.querySelectorAll('.gs-grid')].map(e=>e.scrollLeft);
    const same=clip?.k===pos.clip.k && page===pos.page;
    ({clip,page}=pos); active=-1;
    const chooser=h('select',{'data-key':'clip','aria-label':msg('gs-clip'),
      onchange:()=>send(form.find(i=>i.key===chooser.value))},
      form.filter(i=>i.meta.kind==='clip').map(i=>h('option',{selected:i.pressed,value:i.key},i.label)));
    const pages=h('select',{'data-key':'page','aria-label':msg('gs-steps'),onchange:()=>studio.turn(+pages.value)},
      Array.from({length:pos.pages},(_,j)=>h('option',{value:j,selected:page===j},
        msg('gs-page',{first:j*pos.steps+1,last:(j+1)*pos.steps}))));
    const bar=h('header',{},home,h('strong',{},identity(studio.plan,pos.song)),chooser,pages,form.filter(i=>!i.meta.evidence && i.meta.kind!=='clip').map(i=>P.mapControl(i,send)));
    const next=studio.guide(items);
    const panels=[];
    for(const {tr,pat,panel,repeats,uses} of pos.parts){
      if(!tr || (view!=='studio' && panel.key!==view)) continue;
      const own=items.filter(i=>i.group===panel.key);
      if(!pat && view==='studio') continue;
      const cells=own.filter(i=>i.meta.column!=null);
      const controls=own.filter(i=>i.meta.column==null);
      const listening=i=>i.meta.kind==='solo'||i.meta.kind==='mute';
      panels.push(h('article',{'data-part':panel.key},
        h('h3',{},tr.name,
          repeats&&h('small',{},' · '+msg('gs-repeats',{count:pat.len})),
          uses>1&&h('small',{},' · '+msg('gs-shared',{count:uses}))),!pat&&h('p',{},msg('gs-silent')),
        pat&&h('div',{class:'gs-listen'},controls.filter(listening).map(i=>P.mapControl(i,send)),
          cells.some(i=>i.meta.kind==='pitch')&&h('small',{},msg('gs-pitches'))),
        cells.length>0&&grid(cells,send),
        h('div',{class:'gs-settings'},controls.filter(i=>!listening(i)).map(i=>P.mapControl(i,send)))));
    }
    const advice=next?h('aside',{},next.why,P.action(msg('gs-try'),{'data-key':'guide',
      onclick:()=>send(next.item,next.values)},{variant:'primary'})):null;
    const idea=studio.ideas(items,goal);
    const hint=advice||(idea&&suggestion(idea));
    body.replaceChildren(bar,...(hint?[hint]:[]),...panels);
    if(same) body.querySelectorAll('.gs-grid').forEach((e,j)=>{e.scrollLeft=scroll[j]||0;});
    if(focus) [...body.querySelectorAll('[data-key],[data-k]')].find(e=>
      focus.key&&e.dataset.key===focus.key || focus.k&&e.dataset.k===focus.k)?.focus({preventScroll:true});
  }
  function paint(){
    if(dirty&&!P.dragging&&!P.typing){dirty=false;draw();}
    const t=M.transport, span=studio.plan.time.bar;
    const step=t.playing && clip?Math.floor(t.posSteps)-16*clip.bar-span*page:-1;
    const current=step>=0 && step<span?step:-1;
    if(active!==current){
      for(const el of body.querySelectorAll('[data-step]')) el.classList.toggle('gs-now',+el.dataset.step===current%Number(el.dataset.count));
      active=current;
    }
    frame=requestAnimationFrame(paint);
  }
  const off=map.subscribe(refresh), language=W.S88L10n.onChange(refresh);
  function rest(){cancelAnimationFrame(frame);frame=null;}
  function wake(){if(frame==null){refresh();paint();}}
  wake();
  return {rest,wake,close(){rest();off();language();root.remove();}};
}

// These are just the rehearsed examples offered in the picker. Selecting
// a record passes only its catalog name to the shared compiler.
const examples=['ACID HOUSE','MINUET','SHAABI','GAMELAN','DRONE','BLUEGRASS'];
function identity(plan,song){
  const scale=W.S88World.now(song).scale?.name||song.scale;
  return [plan.time.label,song.meter?.cycleName,M.NOTE_NAMES[song.key],scale,
    song.tuning?.name!==scale&&song.tuning?.name].filter(Boolean).join(' · ');
}
async function mount(container,host,createAtlas){
  stop();
  const G=W.S88GenreStudio;
  let disposed=false,atlas,version=0;
  close=()=>{disposed=true;atlas?.destroy();container.replaceChildren();};
  W.S88C.get('band.newSong');
  await M.band.ready;
  await W.S88Drawers.ready('genres');
  if(disposed) return;
  const more=M.band.genres().map(g=>g.name).filter(name=>!examples.includes(name)).sort();
  const current=M.song.band?.genre;
  const initial=examples.includes(current)||more.includes(current)?current:examples[0];
  const option=name=>h('option',{value:name,selected:name===initial},name);
  const detail=h('div',{'aria-live':'polite'});
  const picker=h('select',{'aria-label':msg('gs-title'),onchange:()=>show(picker.value)},
    examples.map(option),h('optgroup',{label:msg('gs-catalog')},more.map(option)));
  const landing=h('section',{class:'pl gs-landing'},h('div',{},
    h('h1',{},msg('gs-title')),h('p',{},msg('gs-about')),picker,detail));
  const create=createAtlas||import('./lib/atlas/src/index.js').then(m=>m.createCommandAtlas);
  function back(){
    atlas?.destroy(); atlas=null;
    container.replaceChildren(landing);
    return show(picker.value);
  }
  async function show(name){
    const request=++version;
    detail.replaceChildren(msg('gs-starting'));
    try{
      const [prepared,build]=await Promise.all([G.prepare(name),create]);
      if(disposed||request!==version) return;
      const {plan,song}=prepared;
      function choose(blank,resume=false){
        if(disposed||request!==version) return;
        if(!resume) G.start(prepared,blank);
        const studio=G.surface(resume?G.compile(M.band.genre(name),M.song):plan);
        const canvas=h('div',{class:'gs-atlas'});
        const views=studio.views().map(v=>({...v,draw:{glance},
          mount:(box,map)=>editor(box,map,studio,v.key,back)}));
        container.replaceChildren(canvas);
        atlas=build(canvas,studio,{views,open:['studio']});
      }
      const players=plan.panels.map(p=>song.tracks[G.trackOf(song,p)].name);
      const resume=M.song.band?.genre===name&&M.song.band.members;
      const info=M.band.genre(name);
      detail.replaceChildren(
        h('p',{},[info.tradition,info.place].filter(Boolean).join(' · ')),
        h('strong',{},identity(plan,song)+' · '+song.bpm+' BPM'),
        h('p',{},players.join(' · ')),
        h('div',{class:'gs-actions'},
          resume&&P.action(msg('gs-resume'),{onclick:()=>choose(false,true)},{symbol:'pencil'}),
          P.action(msg('gs-example'),{onclick:()=>choose(false)},{variant:'primary',symbol:'play'}),
          P.action(msg('gs-write',{part:players[0]}),{onclick:()=>choose(true)},{symbol:'pencil'})),
        h('small',{},msg('gs-launch')));
    }catch(e){
      if(!disposed && request===version){detail.textContent=e.message;W.S88Faults?.error('Studio',e);}
    }
  }
  await back();
}
W.S88GenreStudioLab={mount,stop};
})(window);
