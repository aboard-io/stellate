// The custom view supplies a shape for a group of points. Everything that
// changes music, including its values, comes from the same map as rehearsal.
(function(W){
'use strict';
const P=W.S88Plain, {h}=P, msg=W.S88L10n.t;
let close;
function stop(){ close?.(); close=null; }

function figure(group,points,send){
  const box=h('div',{class:'sh-figure',role:'group','aria-label':group});
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 100 100');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'polygon');
  path.setAttribute('points',points.map(({meta:{point:p}})=>[100*p.x,100*p.y].join(',')).join(' '));
  svg.append(path);
  box.append(svg);
  for(const i of points){
    const {x,y}=i.meta.point;
    box.append(h('button',{type:'button',class:'sh-corner','data-key':i.key,
      'aria-label':i.label,'aria-pressed':String(i.pressed),title:i.why||i.label,
      style:{left:x*100+'%',top:y*100+'%'},disabled:!i.enabled,onclick:()=>send(i)}));
  }
  return box;
}

// A map preview only sees the public snapshot. It can draw while the editor sleeps.
function preview(p,thing){
  const groups=new Map();
  for(const i of thing.data.items){
    if(!i.meta.point) continue;
    if(!groups.has(i.bind.shape)) groups.set(i.bind.shape,[]);
    groups.get(i.bind.shape).push(i);
  }
  p.text(thing.name,10,6,{weight:'heading',most:p.w-20});
  const step=p.w/groups.size, side=Math.min(step-22,p.h-46);
  if(side<20) return;
  let center=step/2;
  for(const [shape,items] of groups){
    const ink=shape?'accent':'ink';
    const pts=items.map(({meta:{point:{x,y}}})=>[center+(x-.5)*side,14+p.h/2+(y-.5)*side]);
    p.line([...pts.flat(),...pts[0]],{ink,width:2});
    const r=Math.min(8,side/10);
    pts.forEach(([x,y],i)=>p.rect(x-r,y-r,2*r,2*r,{corner:r,edge:ink,width:2,fill:items[i].pressed?ink:'surface'}));
    center+=step;
  }
}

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
  let disposed=false, atlas, fallback;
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
    canvas.querySelector('.sh-status').textContent=msg('shapes-map-error');
    W.S88Faults?.error('Shapes',error);
  }
}

function instrument(container,host,map,score){
  const stage=h('div',{class:'sh-stage'}), controls=h('div',{class:'sh-controls'});
  const pips=Array.from({length:12},()=>h('i'));
  const pulses=h('div',{class:'sh-pulses','aria-hidden':'true'},pips);
  const hint=h('div',{class:'sh-hint'}), status=h('div',{class:'sh-status',role:'status'});
  const root=h('section',{class:'pl sh-lab'},stage,pulses,hint,controls,status);
  container.replaceChildren(root);
  let frame,dirty=true,previous='',beat=-1,points=[];
  function send(i,values,group){
    if(!i.enabled){ status.textContent=i.why; return; }
    const result=map.run(i.key,values,{group});
    status.textContent=!result.ok?result.why:i.command==='shapes.keep'?
      msg('shapes-saved',{track:host.getSong().tracks[i.bind.t].name}):'';
    dirty=true;
  }
  function draw(){
    const items=map.read(), lang=W.S88L10n.lang();
    const hash=JSON.stringify([lang,items]);
    if(previous===hash) return;
    const focus=root.contains(document.activeElement)?document.activeElement.dataset:null;
    previous=hash;
    const figures=new Map(), bars=new Map();
    for(const i of items){
      if(i.meta.point){
        if(!figures.has(i.group)) figures.set(i.group,[]);
        figures.get(i.group).push(i);
      }else{
        if(!bars.has(i.group)) bars.set(i.group,h('div',{role:'group','aria-label':i.group}));
        bars.get(i.group).append(P.mapControl(i,send));
      }
    }
    root.setAttribute('aria-label',msg('shapes-title'));
    stage.replaceChildren(...Array.from(figures,([group,list])=>figure(group,list,send)));
    points=Array.from(stage.querySelectorAll('.sh-corner'));
    hint.textContent=msg('shapes-joint',{count:12})+' · '+msg('shapes-instruction');
    controls.replaceChildren(...bars.values());
    beat=null;
    if(focus){
      const key=focus.key;
      const all=[...root.querySelectorAll('[data-key],[data-k]')];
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
      for(const p of points) p.classList.toggle('on',active.includes(p.dataset.key));
    }
    frame=requestAnimationFrame(paint);
  }
  const refresh=()=>{dirty=true;}, off=map.subscribe(refresh), language=W.S88L10n.onChange(refresh);
  function rest(){ cancelAnimationFrame(frame); frame=null; }
  function wake(){ if(frame==null){ dirty=true; paint(); } }
  wake();
  return {rest,wake,close(){ rest(); off(); language(); root.remove(); }};
}
W.S88ShapesLab={mount,stop};
})(window);
