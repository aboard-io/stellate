// A single rendering of the musical roles chosen by the compiler. Atlas and
// rehearsal use the same view scopes and the same live placement keys.
(function(W){
'use strict';
const P=W.S88Plain,{h}=P,M=W.S88,msg=W.S88L10n.t;
let close;
function stop(){ close?.(); close=null; }

function grid(items,tr,send){
  const rows=new Map();
  for(const i of items){
    const {row,kind,column,note}=i.meta, key=kind+'-'+(i.bind.pad??'');
    if(!rows.has(key)) rows.set(key,h('div',{class:'gs-row'},h('b',{},row)));
    const attrs={'aria-label':i.label,'data-key':i.key,'data-step':column,
      style:{'grid-column':String(column+2)},disabled:!i.enabled,title:i.why||i.label};
    let cell;
    if(kind==='pitch' && i.enabled){
      // Only the pitches being edited need a full list of options.
      const {value,min,max}=i.fields[0];
      const expand=()=>{
        if(cell.options.length>1) return;
        cell.replaceChildren(...Array.from({length:max-min+1},(_,j)=>
          h('option',{value:min+j,selected:min+j===value},M.noteName(min+j,tr))));
      };
      cell=h('select',{...attrs,onfocus:expand,onpointerdown:expand,
        onchange:()=>send(i,{n:Number(cell.value)})},h('option',{value},note));
    }else{
      cell=h('button',{type:'button',...attrs,'aria-pressed':String(i.pressed),onclick:()=>send(i)},
        note||String(i.bind.s+1));
    }
    rows.get(key).append(cell);
  }
  return h('div',{class:'gs-grid'},[...rows.values()]);
}

// The zoomed-out instruments show the same active step rows as the editor.
function glance(p,thing){
  const {items}=thing.data;
  p.text(thing.name,10,6,{weight:'heading',most:p.w-20});
  const cells=items.filter(i=>i.meta.column!=null && i.meta.kind!=='pitch');
  const rows=[...new Set(cells.map(i=>i.group+'-'+i.meta.row))];
  if(!rows.length){
    const level=items.find(i=>i.meta.kind==='level');
    p.text(level?level.label+' '+Math.round(level.fields[0].value)+'%':msg('gs-silent'),10,36,{most:p.w-20});
    return;
  }
  const w=(p.w-20)/16, h=Math.min(18,(p.h-44)/rows.length);
  if(w<3 || h<3) return;
  for(const i of cells){
    const y=rows.indexOf(i.group+'-'+i.meta.row);
    p.rect(10+i.meta.column*w,34+y*h,w-2,h-2,{corner:2,edge:'ink',width:.5,fill:i.pressed?'accent':'surface'});
  }
}

function editor(box,map,studio,view){
  const body=h('div',{}), status=h('div',{role:'status'}), root=h('section',{class:'pl gs-editor'},body,status);
  box.replaceChildren(root);
  let dirty=true,frame,active=-1,clip,page;
  function refresh(){ dirty=true; }
  async function send(i,values,group){
    if(!i.enabled){status.textContent=i.why;return;}
    const result=await map.run(i.key,values,{group});
    status.textContent=result.ok?'':result.why;
    refresh();
  }
  function draw(){
    const pos=studio.position();
    if(!pos){
      const actions=studio.history.canRedo?[P.action(msg('gs-redo'),{onclick:()=>studio.history.redo()})]:[];
      body.replaceChildren(h('p',{},msg('gs-missing')),...actions);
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
    const bar=h('header',{},chooser,pages,form.filter(i=>i.meta.kind!=='clip').map(i=>P.mapControl(i,send)));
    const next=studio.guide(items);
    const panels=[];
    for(const {tr,pat,panel} of pos.parts){
      if(!tr || (view!=='studio' && panel.key!==view)) continue;
      const own=items.filter(i=>i.group===panel.key);
      if(!pat && view==='studio') continue;
      const cells=own.filter(i=>i.meta.column!=null);
      const controls=own.filter(i=>i.meta.column==null);
      panels.push(h('article',{'data-part':panel.key},
        h('h3',{},tr.name),!pat&&h('p',{},msg('gs-silent')),
        cells.length>0&&grid(cells,tr,send),
        h('div',{class:'gs-settings'},controls.map(i=>P.mapControl(i,send)))));
    }
    const advice=next?h('aside',{},next.why,P.action(msg('gs-try'),{'data-key':'guide',
      onclick:()=>send(next.item,next.values)},{variant:'primary'})):null;
    body.replaceChildren(bar,...(advice?[advice]:[]),...panels);
    if(same) body.querySelectorAll('.gs-grid').forEach((e,j)=>{e.scrollLeft=scroll[j]||0;});
    if(focus) [...body.querySelectorAll('[data-key],[data-k]')].find(e=>
      focus.key&&e.dataset.key===focus.key || focus.k&&e.dataset.k===focus.k)?.focus({preventScroll:true});
  }
  function paint(){
    if(dirty&&!P.dragging&&!P.typing){dirty=false;draw();}
    const t=M.transport, step=t.playing && clip?Math.floor(t.posSteps)-16*(clip.bar+page):-1;
    const current=step>=0 && step<16?step:-1;
    if(active!==current){
      for(const el of body.querySelectorAll('[data-step]')) el.classList.toggle('gs-now',+el.dataset.step===current);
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

async function mount(container,host,createAtlas){
  stop();
  const G=W.S88GenreStudio, name='ACID HOUSE';
  const landing=h('section',{class:'pl gs-landing'},h('p',{role:'status'},msg('gs-starting')));
  container.replaceChildren(landing);
  let disposed=false,atlas;
  close=()=>{disposed=true;atlas?.destroy();container.replaceChildren();};
  try{
    const [prepared,create]=await Promise.all([G.prepare(name),
      createAtlas||import('./lib/atlas/src/index.js').then(m=>m.createCommandAtlas)]);
    if(disposed) return;
    function open(plan){
      const studio=G.surface(plan), canvas=h('div',{class:'gs-atlas'});
      const views=studio.views().map(v=>({...v,draw:{glance},mount:(box,map)=>editor(box,map,studio,v.key)}));
      container.replaceChildren(canvas);
      atlas=create(canvas,studio,{views,open:['studio']});
    }
    if(M.song.band?.genre===name && M.song.band.members){
      open(G.compile(M.band.genre(name),M.song));return;
    }
    function choose(blank){
      if(disposed) return;
      G.start(prepared,blank);
      open(prepared.plan);
    }
    const {plan,song}=prepared;
    landing.replaceChildren(h('div',{},
      h('h1',{},msg('gs-title')),h('p',{},msg('gs-about')),
      h('strong',{},song.bpm+' BPM · '+plan.panels.map(p=>song.tracks[song.band.members[p.seat]].name).join(' · ')),
      h('div',{},P.action(msg('gs-example'),{onclick:()=>choose(false)},{variant:'primary',symbol:'play'}),
        P.action(msg('gs-write'),{onclick:()=>choose(true)},{symbol:'pencil'})),
      h('small',{},msg('gs-launch'))));
  }catch(e){
    if(!disposed){container.replaceChildren(landing);landing.textContent=e.message;W.S88Faults?.error('Studio',e);}
  }
}
W.S88GenreStudioLab={mount,stop};
})(window);
