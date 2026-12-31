// A single rendering of the musical roles chosen by the compiler. Atlas and
// rehearsal use the same view scopes and the same live placement keys.
(function(W){
'use strict';
const P=W.S88Plain,{h}=P,M=W.S88,msg=W.S88L10n.t;
let close;
function stop(){ close?.(); close=null; }



// Reuse Arrange's clip spans, pattern drawing and virtualized canvases. Only
// the hit targets differ here: one selection addresses the whole band.
function arrangement(picture,meter,view,send,color,pick,jump){
  const host=()=>h('div',{class:'song-picture','aria-hidden':'true'});
  const lanes=host(),ruler=host(),targets=h('div',{}),cursor=h('div',{class:'gs-playhead'});
  const sheet=h('div',{class:'gs-sheet'},lanes,ruler,targets,cursor);
  const box=h('div',{class:'gs-timeline',role:'group','aria-label':msg('gs-clip')},sheet);
  const names=h('div',{class:'gs-names'});
  const element=h('div',{},h('div',{class:'gs-tools'},h('small',{},msg('gs-arrange')),arrows(box)),
    h('div',{class:'gs-overview'},names,box));
  const pen=picture.open(lanes,ruler);
  let ppb,scene,bars;
  box.addEventListener('scroll',()=>pen.show(box.scrollLeft,0));
  function layout(reveal){
    if(!scene) return;
    const room=box.clientWidth||800;
    if(!reveal && room===scene.room) return;
    const {flags,one}=scene.ruler;
    const end=flags.at(-1).to;
    ppb=Math.max(room/end,52/one);
    Object.assign(scene,{ppb,room,width:Math.ceil(ppb*end)});
    sheet.style.width=scene.width+'px';
    sheet.style.height=scene.head+scene.height+'px';
    for(const f of flags) f.word=scene.fit(f.name,(f.to-f.from)*ppb-10,12);
    const buttons=bars.map((item,j)=>{
      const {start,size}=item.meta;
      function grab(e){
        if(e.button!==0) return;
        let at=j;
        const clear=()=>buttons[at].classList.remove('gs-preview');
        W.S88Hold.start(e,{
          move(q){
            const step=(q.clientX-sheet.getBoundingClientRect().left)*16/ppb;
            clear();
            at=Math.max(0,bars.findLastIndex(b=>b.meta.start<=step));
            buttons[at].classList.add('gs-preview');
          },
          cancel:clear,end(q){
            clear();
            if(q){
              const y=q.clientY-sheet.getBoundingClientRect().top-scene.head;
              const row=scene.rows.find(r=>y>=r.y&&y<r.y+r.h);
              if(row) pick(row.part);
            }
            return send(bars[at]);
          }
        });
      }
      return h('button',{type:'button',class:'gs-bar','aria-label':item.label,'aria-pressed':String(item.pressed),
        title:item.label,'data-key':item.key,disabled:!item.enabled,tabindex:item.pressed?0:-1,
        style:{left:start*ppb/16+'px',width:size*ppb/16+'px'},onpointerdown:grab,
        onclick:e=>{if(!e.detail) return send(item);},
        onkeydown:e=>{
          const next=j+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0);
          if(next===j||!buttons[next]) return;
          e.preventDefault();e.stopPropagation();buttons[next].focus();return send(bars[next]);
        }});
    });
    targets.replaceChildren(...buttons);
    const x=scene.ruler.from*ppb;
    if(x<box.scrollLeft || scene.ruler.to*ppb>box.scrollLeft+room)
      box.scrollLeft=Math.max(0,Math.min(scene.width-room,x-room/3));
    pen.show(box.scrollLeft||0,0,scene);
  }
  const observer=W.ResizeObserver&&new W.ResizeObserver(()=>layout(false));
  observer?.observe(box);
  function update({all,clip,parts,song},form){
    bars=form.filter(i=>i.meta.kind==='bar');
    const {start,size}=bars.find(i=>i.pressed).meta;
    const cells=W.S88Cells, rh=44;
    const rows=parts.filter(p=>p.tr&&(view==='studio'||p.panel.key===view)).map(({tr,track,panel},j)=>({
      part:panel.key,name:tr.name,y:36+j*rh,h:rh,color:color(track),muted:tr.mute,
      music:picture.track(cells.clips(song,track),cells.steps(tr),tr.mode===3?(tr.kit?.length||8):0,
        first=>first.name||tr.name)
    }));
    const end=all.at(-1).bar+all.at(-1).bars;
    const chords=W.S88Lock.chords(song).filter(q=>q.symbol&&q.from<end*16).map(q=>{
      const word=W.S88ChordWhy.name(q.symbol,song);
      return {at:q.from/16,long:Math.min(end,q.to/16)-q.from/16,hue:'#3566bf',words:[[word,word.length*7]]};
    });
    rows.unshift({y:0,h:36,chords,part:'harmony',name:msg('gs-chords')});
    names.replaceChildren(...rows.map(row=>h('button',{type:'button',title:row.name,
      style:{height:row.h+'px','border-left-color':row.color||'#3566bf'},onclick:()=>jump(row.part)},row.name)));
    const colors=picture.palette(box);
    colors.ground||=colors.paper; colors.line||=colors.fine;
    const flags=all.map(c=>({from:c.bar,to:c.bar+c.bars,name:c.name,more:false,run:false,less:1}));
    const one=meter.bar/16;
    scene={rows,colors,meter,starts:all.map(c=>c.bar),height:rows.at(-1).y+rows.at(-1).h,high:rows.at(-1).y+rows.at(-1).h,head:66,
      fit:(text,w,size)=>text.slice(0,Math.max(0,Math.floor(w/(size*.62)))),beside(){},
      ruler:{flags,chosen:clip.k,one,step:one,fine:meter.beat/16,small:false,tap:24,from:start/16,to:(start+size)/16,on:true}};
    layout(true);
  }
  return {element,update,play(t){
    cursor.hidden=!t.playing;
    if(t.playing) cursor.style.left=t.posSteps*ppb/16+'px';
  },close(){observer?.disconnect();pen.close();}};
}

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
    const seed=items.find(i=>i.meta.kind==='add')?.bind.notes[0].n??60;
    range.push(draws[0]?.meta.pitches.find(k=>k.n===seed)?.midi??seed);
  }
  const low=Math.max(0,Math.min(...range)-3), high=Math.min(127,Math.max(...range)+3);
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
        if(k) return send(draw,{notes:[{s:draw.meta.step,n:k.n,l:1}]});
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
        const pitches=x===column?note.fields[0].choices:draws[x]?.meta.pitches;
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
    if(!['add','pads','gate','accent','slide'].includes(kind)) continue;
    const key=kind+'-'+(i.bind.pad??0);
    if(!rows.has(key)) rows.set(key,h('div',{class:'gs-row'},h('b',{},row)));
    rows.get(key).append(h('button',{type:'button','aria-label':i.label,'data-key':i.key,
      'data-step':column,'data-count':count,'data-beat':beat,style:{'grid-column':String(column+2)},
      'aria-pressed':i.pressed==null?null:String(i.pressed),disabled:!i.enabled,title:i.why||i.label,
      onclick:()=>send(i)},mark||String(i.meta.step+1)));
  }
  const melodic=items.some(i=>i.meta.kind==='pitch'||i.meta.kind==='draw');
  return h('div',{class:'gs-grid'},h('div',{class:'gs-pattern',style:{'--steps':items[0].meta.count}},
    melodic&&roll(items,send),[...rows.values()]));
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
  const ns=pat.notes.map(q=>q.n),low=Math.min(...ns),high=Math.max(...ns);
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
function bank(items,tr,send){
  const list=h('div',{class:'gs-bank',role:'group','aria-label':msg('gs-patterns')});
  const actions=[];
  for(const i of items){
    const attrs={'data-key':i.key,disabled:!i.enabled,title:i.why||i.tip||i.label,onclick:()=>send(i)};
    if(i.meta.kind!=='pattern'){
      actions.push(P.action(i.label,attrs,{symbol:i.meta.kind==='new'?'plus':'dup'}));
      continue;
    }
    const pat=tr.patterns[i.bind.p];
    list.append(h('button',{type:'button',...attrs,'aria-pressed':String(i.pressed)},
      pat&&miniature(pat),h('span',{},i.label),pat&&h('small',{},pat.len)));
  }
  return h('div',{},h('div',{class:'gs-tools'},h('b',{},msg('gs-patterns')),actions,arrows(list)),list);
}

function progression(items,send,select,selected,draft){
  const of=kind=>items.filter(i=>i.meta.kind===kind);
  const progs=of('progression'),active=progs.find(i=>i.pressed),chords=of('chord');
  if(!active) return null;
  const pick=chords.find(i=>i.key===selected)||chords[0];
  const act=i=>P.action(i.label,{'data-key':i.key,disabled:!i.enabled,title:i.why||i.tip,
    'aria-pressed':i.meta.kind==='progression'?String(i.pressed):null,onclick:()=>send(i)});
  const seq=h('div',{class:'gs-chords'},chords.map(i=>h('button',{type:'button',
    'data-key':i.key,'aria-label':i.label,'aria-pressed':String(i===pick),disabled:!i.enabled,title:i.label,
    style:{'flex-grow':i.meta.beats},onclick:()=>{select(i.key);return send(i);}},
    h('strong',{},i.meta.title),h('small',{},i.meta.beats+' ♩'))));
  const writer=of('write')[0];
  const input=h('input',{'aria-label':msg('gs-chord-text'),placeholder:msg('gs-chord-text'),
    'data-key':writer?.key,value:draft.get(writer?.key)||'',oninput:()=>draft.set(writer.key,input.value)});
  return h('section',{class:'gs-harmony'},
    h('div',{class:'gs-tools'},h('b',{},msg('gs-chords')),progs.map(act),of('fork').map(act),
      active.meta.uses>1&&h('small',{},msg('gs-chord-shared',{count:active.meta.uses}))),
    seq,h('div',{class:'gs-tools'},items.filter(i=>['transpose','insert','delete'].includes(i.meta.kind)&&i.bind.i===pick?.bind.i).map(act),
      writer&&h('form',{onsubmit:async e=>{
        e.preventDefault();
        if(input.value.trim()&&await send(writer,{text:input.value.trim()})) draft.delete(writer.key);
      }},input,P.action(writer.label,{type:'submit'}))));
}

function editor(box,map,studio,view,back,picture,color){
  const draft=new Map();
  let selected,target,moved,playing=[];
  const body=h('div',{}), status=h('div',{role:'status'}), root=h('section',{class:'pl gs-editor'},body,status);
  box.replaceChildren(root);
  let dirty=true,frame,active=-1,clip,page,goal;
  const timeline=arrangement(picture,studio.plan.time,view,send,color,key=>{target=key;},jump);
  function jump(key){
    const panel=key==='harmony'?body.querySelector('.gs-harmony'):[...body.querySelectorAll('article')].find(e=>e.dataset.part===key);
    panel?.scrollIntoView?.({block:'start'});
  }
  function refresh(){ dirty=true; }
  async function send(i,values,group){
    if(!i.enabled){status.textContent=i.why;return;}
    const result=await map.run(i.key,values,{group});
    if(result.ok&&i.meta.kind==='move') moved={group:i.group,...values};
    status.textContent=result.ok?'':result.why;
    refresh();
    return result.ok;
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
    const scroll=new Map([...body.querySelectorAll('.gs-grid')].map(e=>[e.dataset.pattern,e.scrollLeft]));
    const chosen=e=>[...e.children].find(b=>b.getAttribute('aria-pressed')==='true');
    const banks=new Map([...body.querySelectorAll('.gs-bank')].map(e=>[chosen(e)?.dataset.key,e.scrollLeft]));
    const same=clip?.k===pos.clip.k && page===pos.page;
    ({clip,page}=pos); active=-1;
    const bar=h('header',{},home,h('strong',{},identity(studio.plan,pos.song)),
      form.filter(i=>!i.meta.harmony && !i.meta.evidence && !['clip','bar'].includes(i.meta.kind)).map(i=>P.mapControl(i,send)));
    const next=studio.guide(items);
    const panels=[],grids=[];
    for(const {tr,track,pat,panel,repeats,uses,anchor,rate} of pos.parts){
      if(!tr || (view!=='studio' && panel.key!==view)) continue;
      const own=items.filter(i=>i.group===panel.key);
      const cells=own.filter(i=>i.meta.column!=null);
      const controls=own.filter(i=>i.meta.column==null&&!i.meta.bank);
      const listening=i=>i.meta.kind==='solo'||i.meta.kind==='mute';
      const table=cells.length?grid(cells,send):null;
      if(table){
        table.dataset.pattern=panel.key+'-'+pos.clip.pats[track];
        table.dataset.rate=rate;
        grids.push({table,anchor});
      }
      const style={'--gs-accent':color(track)};
      panels.push(h('article',{'data-part':panel.key,style},
        h('h3',{},tr.name,pat&&' · '+pat.name,
          repeats&&h('small',{},' · '+msg('gs-repeats',{count:pat.len})),
          uses>1&&h('small',{},' · '+msg('gs-shared',{count:uses}))),
        bank(own.filter(i=>i.meta.bank),tr,send),
        !pat&&h('p',{},msg('gs-silent')),
        pat&&h('div',{class:'gs-listen'},controls.filter(listening).map(i=>P.mapControl(i,send)),
          table&&arrows(table),cells.some(i=>i.meta.kind==='pitch')&&h('small',{},msg('gs-pitches'))),
        table,h('div',{class:'gs-settings'},controls.filter(i=>!listening(i)).map(i=>P.mapControl(i,send)))));
    }
    const advice=next?h('aside',{},next.why,P.action(msg('gs-try'),{'data-key':'guide',
      onclick:()=>send(next.item,next.values)},{variant:'primary'})):null;
    const idea=studio.ideas(items,goal);
    const hint=advice||(idea&&suggestion(idea));
    const chords=progression(form.filter(i=>i.meta.harmony),send,key=>{selected=key;},selected,draft);
    body.replaceChildren(bar,timeline.element,...(chords?[chords]:[]),...(hint?[hint]:[]),
      ...(items.some(i=>i.meta.kind==='draw')?[h('small',{},msg('gs-draw'))]:[]),...panels);
    timeline.update(pos,form);
    playing=[];
    for(const {table,anchor} of grids){
      const columns=[];
      for(const e of table.querySelectorAll('[data-step]')) (columns[e.dataset.step]??=[]).push(e);
      playing.push({columns,rate:Number(table.dataset.rate)});
      const step=table.querySelector('.gs-column')||table.querySelector('.gs-row')?.children[1];
      const stride=columns[1]?.[0]?.offsetLeft-step?.offsetLeft;
      table.scrollLeft=same&&scroll.has(table.dataset.pattern)?scroll.get(table.dataset.pattern):
        anchor*(stride||42);
    }
    body.querySelectorAll('.gs-bank').forEach(e=>{
      const current=chosen(e);
      if(current) e.scrollLeft=banks.get(current.dataset.key)??Math.max(0,current.offsetLeft-e.clientWidth/3);
    });
    if(target){jump(target);target=null;}
    if(moved){
      const pitch=items.find(i=>i.meta.kind==='pitch'&&i.group===moved.group&&i.meta.step===moved.s&&i.fields[0].value===moved.n);
      moved=null;
      if(pitch) body.querySelectorAll('.gs-note').forEach(e=>{if(e.dataset.key===pitch.key)e.focus({preventScroll:true});});
    }else if(focus) [...body.querySelectorAll('[data-key],[data-k]')].find(e=>
      focus.key&&e.dataset.key===focus.key || focus.k&&e.dataset.k===focus.k)?.focus({preventScroll:true});
  }
  function paint(){
    if(dirty&&!P.dragging&&!P.typing){dirty=false;draw();}
    const t=M.transport;
    timeline.play(t);
    const step=t.playing && clip?Math.floor(t.posSteps)-16*clip.bar:-1;
    const current=step>=0 && step<clip.bars*16?step:-1;
    if(active!==current){
      for(const {columns,rate} of playing){
        const at=step=>step<0?[]:columns[Math.floor(step/rate)%columns.length]||[];
        for(const e of at(active)) e.classList.remove('gs-now');
        for(const e of at(current)) e.classList.add('gs-now');
      }
      active=current;
    }
    frame=requestAnimationFrame(paint);
  }
  const off=map.subscribe(refresh), language=W.S88L10n.onChange(refresh);
  function rest(){cancelAnimationFrame(frame);frame=null;}
  function wake(){if(frame==null){refresh();paint();}}
  wake();
  return {rest,wake,close(){rest();off();language();timeline.close();root.remove();}};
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
  const picture=host?.arrangePicture||W.S88DawPicture||await import('./daw-picture.js');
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
        const studio=G.surface(resume?G.compile(M.band.genre(name),M.song):plan,{whole:true});
        const canvas=h('div',{class:'gs-atlas'});
        const views=studio.views().map(v=>({...v,draw:{glance},
          mount:(box,map)=>editor(box,map,studio,v.key,back,picture,host?.trackColor||(()=>'#1b7d90'))}));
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
