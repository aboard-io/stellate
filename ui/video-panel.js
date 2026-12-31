// Picture rows share one selection, one set of edit gestures and one drawer.
(function (W) {
'use strict';
const P=W.S88Plain, {h}=P, M=W.S88, C=W.S88C, s=()=>M.song;
const lab=()=>s().videoLab, tracks=()=>lab()?.tracks || [];
/** @param {string} k */
const say=k=>W.S88L10n.t('picture-'+k);
/** @type {()=>void} */
let repaint=()=>{};
/** @param {string} text @param {()=>unknown} go */
function button(text,go,icon='',on=false) {
  return h('button',{type:'button',class:'pl-b','aria-label':text,title:text,
    'aria-pressed':String(on),onclick:go,style:{'min-height':'45px','min-width':'45px'}},
    icon && P.icon(icon,18),text);
}
/** @param {string} k @param {CommandArgs} a */
function run(k,a,merge='') {
  return C.exec('video.'+k,a,{merge:merge||null});
}
/** @param {string} address @param {string|number} value */
function set(address,value,merge='') {
  const auto=W.S88App.auto;
  if(typeof value==='number' && auto && (auto.state.rec||M.transport?.rec) && W.S88App.playing()) {
    const t=tracks().find(x=>x.id===view.track), d=t && W.S88VideoLab.control(t,address);
    if(d) return auto.recordPoint({module:'master',param:address,track:0,label:say(d.key)},
      (value-Number(d.spec[0]))/(Number(d.spec[1])-Number(d.spec[0])));
  }
  return run('set',{address,value},merge);
}
/** @param {number} track */
function open(track,clip=0,tab='clips') {
  Object.assign(view,{track,clip,tab});
  const c=tracks().find(t=>t.id===track)?.clips.find(x=>x.id===clip);
  if (c) view.beat=c.at;
  W.S88App.nav.open('video');
  repaint();
}
function add() {
  const id=lab()?.next || 1;
  if (run('track',{action:'add',name:say('track')+' '+(tracks().length+1)})) open(id);
}
/** @param {PictureClip} c */
function thumb(c) {
  const ctx=W.S88Pictures.sheet(96,54), canvas=ctx.canvas;
  canvas.style.cssText='width:auto;height:100%;pointer-events:none';
  const song=s(), doc=lab();
  if (!doc) return canvas;
  function show() {
    if (!canvas.isConnected || song!==s() || !doc) return;
    /** @type {Promise<unknown>[]} */
    const missing=[];
    const beat=c.at+c.len*.3;
    if(c.source==='film') {
      W.S88Vision.source(song,'dry',W.S88Pictures.seconds(song,beat),canvas,p=>missing.push(p),undefined,true);
    } else W.S88Pictures.source({song,lab:doc,w:96,h:54,frame:Math.floor(W.S88Pictures.seconds(song,beat)*25),
      beat,playing:false,missing,out:ctx,dry:[],film:canvas},ctx,c.source,W.S88VideoLab.sourceBeat(c,beat-c.at),c);
    if (missing.length && tries++<4) Promise.allSettled(missing).then(show);
  }
  let tries=0;
  requestAnimationFrame(show);
  return canvas;
}
/** @param {PictureTrack} t @param {number} bars */
function lane(t,bars) {
  const beats=bars*4;
  const row=h('div',{class:'xrow',style:{position:'relative',height:'54px',width:'100%',overflow:'hidden',background:'#142a36'}});
  for (const c of t.clips) {
    const name=c.words?String(c.words['text']):c.source;
    let dragged=false;
    const b=button(name||c.source,()=>{if(!dragged) open(t.id,c.id);dragged=false;});
    b.setAttribute('aria-label',t.name+' · '+(name||c.source)+' · '+say('beat')+' '+c.at);
    b.style.cssText='position:absolute;top:3px;bottom:3px;display:flex;overflow:hidden;padding:0;'+
      'touch-action:pan-y;background:#196465;color:white;left:'+100*c.at/beats+'%;width:'+100*c.len/beats+'%';
    b.prepend(thumb(c));
    for(const [edge,length] of [['left',c.fadeIn],['right',c.fadeOut]]){
      if(typeof length!=='number'||!length) continue;
      const shape=edge==='left'?'0 0,100% 0,0 100%':'0 0,100% 0,100% 100%';
      b.append(h('i',{style:{position:'absolute',[String(edge)]:'0',height:'100%',top:'0',
        width:Math.min(100,length/c.len*100)+'%',background:'#07122192','clip-path':'polygon('+shape+')'}}));
    }
    const track=t.id,id=c.id;
    b.onkeydown=e=>{
      if (e.key==='Delete') run('clip',{track,id,action:'remove'});
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const by=(e.key==='ArrowLeft'?-.25:.25);
      run('clip',{track,id,...(e.altKey?{action:'slip',by}:e.shiftKey?
        {action:'trim',len:c.len+by}:{action:'move',at:Math.max(0,c.at+by)})});
    };
    b.onpointerdown=e=>{
      dragged=false;
      const r=b.getBoundingClientRect(), x=e.clientX, edge=Math.min(14,r.width/4);
      const left=x-r.left<edge,right=r.right-x<edge;
      const scale=beats/row.clientWidth;
      b.setPointerCapture(e.pointerId);
      b.onpointermove=p=>{b.style.transform='translateX('+(p.clientX-x)+'px)';};
      b.onpointercancel=()=>{b.onpointermove=null;b.style.transform='';};
      b.onpointerup=p=>{
        b.onpointermove=null; b.style.transform='';
        if (Math.abs(p.clientX-x)<4) return;
        const by=Math.round((p.clientX-x)*scale*4)/4;
        dragged=true;
        const at=Math.max(0,c.at+by), len=Math.max(.25,c.len+by);
        const action=e.altKey?{action:'slip',by}:left?{action:'trim',at}:
          right?{action:e.shiftKey?'stretch':'trim',len}:{action:e.shiftKey?'copy':'move',at};
        run('clip',{track,id,...action});
      };
    };
    row.append(b);
  }
  return row;
}
/** @param {PictureTrack} t */
function switches(t) {
  return ['mute','solo'].map(k=>{
    const on=k==='mute'?t.mute:t.solo;
    const el=button(say(k),()=>set('vid.lab.'+t.id+'.'+k,1-on),'',!!on);
    el.textContent=say(k).slice(0,1);
    return el;
  });
}
/** @param {number} bars */
function rows(bars) {
  return tracks().map(t=>({h:54,row:lane(t,bars),head:h('div',{class:'rh picture-head'},
    button(t.name,()=>open(t.id),'pVid',t.id===view.track),switches(t))}));
}
function strips() {
  return tracks().map(t=>h('section',{class:'picture-strip'},
    button(t.name,()=>open(t.id,0,'output'),'pVid'),
    button(say('fx'),()=>open(t.id,0,'fx')),
    h('div',{class:'picture-row'},switches(t)),controls(t,'','opacity')));
}
/** @param {number} bars */
function lanes(bars) {
  return h('div',{style:{width:'100%',overflow:'auto'}},tracks().map(t=>lane(t,bars)));
}
/** @param {string} name @param {string|number} value @param {(v:string)=>unknown} put */
function field(name,value,put) {
  const input=document.createElement('input');
  input.className='p-field'; input.value=String(value);
  input.style.cssText='min-width:0;width:100%;min-height:45px;box-sizing:border-box';
  input.onchange=()=>put(input.value);
  return h('label',null,name,input);
}
/** @param {PictureTrack} t @param {string} path @param {string} keys */
function controls(t,path,keys) {
  return keys.split(' ').map(k=>{
    const address='vid.lab.'+t.id+'.'+path+k;
    const dest=W.S88VideoLab.control(t,address);
    if (!dest) return null;
    const v=Reflect.get(dest.owner,k)??0, row=dest.spec,label=say(k.replace(/^letter\d+/, 'letter'));
    if (typeof row[0]!=='number') return row.length ?
      h('div',{class:'picture-row'},row.map(x=>button(say(String(x)),()=>set(address,String(x)),'',x===v))) :
      field(label,v,x=>set(address,x));
    const max=Number(row[1]);
    if (max>65535) {
      const el=field(label,v,x=>set(address,+x));
      el.dataset['song']=address;el.setAttribute('role','slider');
      return el;
    }
    return P.range({label,song:address,id:address,min:row[0],max,def:row[2],step:row[3]?1:.001,value:v,
      set:(/** @type {number} */ n,/** @type {string} */ id)=>set(address,n,id),done:repaint});
  });
}
function roomInputs() {
  const song=s(), inputs=[];
  if(W.S88VideoPatch.table(song)>=0) for(let slot=0;slot<W.S88Tabletop.MOST;slot++){
    const thing=W.S88VideoPatch.find(song,slot);
    const kind=thing?.kind==='videosynth'?'synth':thing?.kind;
    if(kind==='scope'||kind==='camera'||kind==='synth') inputs.push(kind+':'+slot);
  }
  return inputs;
}
/** @param {PictureTrack} t */
function clips(t) {
  const c=t.clips.find(x=>x.id===view.clip)||t.clips[0],track=t.id;
  const id=c?.id, next=c && t.clips.find(x=>x.at>c.at && x.at<c.at+c.len);
  /** @param {string} source */
  function insert(source) {
    view.clip=lab()?.next || 1;
    run('clip',{track,action:'add',source,at:view.beat,len:4});
  }
  const room=roomInputs();
  const drawings=W.S88App.motion.pictureSlots(s());
  const sources=['film','clip:cat','photo:keyboard.png','words','paint:0',...room,
    ...drawings.map(k=>'drawing:'+k)];
  for(const kind of ['camera','scope','synth','drawing'])
    if(!sources.some(id=>id.startsWith(kind+':'))) sources.push(kind+':0');
  return h('div',{class:'picture-grid'},
    field(say('beat'),view.beat,v=>{view.beat=Math.max(0,+v||0); repaint();}),
    sources.map(x=>{
      const [kind=x,n]=x.split(':');
      return button(say(kind)+(n && /^\d+$/.test(n)?' '+n:''),()=>insert(x),'plus');
    }),
    t.clips.map(x=>button(x.at+' · '+x.source,()=>open(track,x.id),'',x===c)),
    c && [controls(t,'clip.'+id+'.','source at len offset rate loop fadeIn fadeOut'),
      field(say('warp'),JSON.stringify(c.warp),v=>{
        try {run('clip',{action:'warp',track,id,points:JSON.parse(v)});} catch {repaint();}
      }),
      button(say('split'),()=>run('clip',{track,id,action:'split',at:view.beat})),
      button(say('copy'),()=>run('clip',{track,id,action:'copy'})),
      next && button(say('crossfade'),()=>run('clip',{track,id,action:'crossfade',other:next.id})),
      button(say('remove'),()=>run('clip',{track,id,action:'remove'}),'minus'),
      c.words && controls(t,'clip.'+id+'.words.',Object.keys(W.S88VideoLab.kinds['words']||{}).join(' ')),
      c.words && type(t,'clip.'+id+'.words.')]);
}
/** @param {PictureTrack} t */
function output(t) {
  const index=tracks().indexOf(t);
  return h('div',{class:'picture-grid'},controls(t,'','name opacity blend x y size turn mute solo'),
    ['wide','tall','square'].map(x=>button(say(x),()=>set('vid.lab.shape',x),'',lab()?.shape===x)),
    [-1,1].map(d=>button(say(d<0?'down':'up'),()=>run('track',{track:t.id,action:'move',to:index+d}))),
    button(say('remove'),()=>run('track',{track:t.id,action:'remove'})));
}
/** @param {PictureTrack} t */
function curves(t) {
  return (s().automation||[]).flatMap(l=>{
    if(!l.target.param.startsWith('vid.lab.'+t.id+'.') || !l.id) return [];
    const id=l.id, points=l.points||[];
    return h('section',null,h('h3',null,l.name||l.target.param),
      h('div',{class:'picture-grid'},points.map((p,i)=>{
        const edit={id,index:i,bar:p.bar,val:p.val};
        return h('div',null,
          field(say('beat'),p.bar*4,v=>C.exec('auto.point',{...edit,bar:+v/4})),
          P.range({label:say('level'),min:0,max:1,step:.001,value:p.val,
            set:(/** @type {number} */ val,/** @type {string} */ merge)=>
              C.exec('auto.point',{...edit,val},{merge})}),
          h('div',{class:'picture-row'},
            button(say('curve')+' · '+(p.curve||'linear'),()=>C.exec('auto.curve',{id,index:i})),
            button(say('remove'),()=>C.exec('auto.pointRemove',{id,index:i}),'minus')));
      })),
      h('div',{class:'picture-row'},
        button(say('point'),()=>C.exec('auto.point',{id,bar:(W.S88App.playing()?M.heardSteps()/4:view.beat)/4,val:.5}),'plus'),
        button(say('remove')+' · '+say('lane'),()=>C.exec('auto.remove',{id}),'minus')));
  });
}
let audio=0, index=2;
/** @param {PictureTrack} t */
function motion(t) {
  const track=t.id;
  const drag=W.S88Surface?.page?.g?.movers?.drag;
  const chips=['lfo','envelope','beat','level','band','note','lane'].map((by,i)=>{
    const {e,name,path,count}=W.S88ModBar.waveChip('picture.'+by);
    name.textContent=say(by);
    e.title=say('drag')+' · '+say(by);
    count.textContent=String(t.routes.filter(r=>r.by===by).length||'');
    path.setAttribute('d',W.S88ModBar.line(Array.from({length:48},(_,j)=>
      W.S88PictureMotion.wave(by,index,j/48*2**(index%8-2)))));
    const local={name:say(by),
      settings(/** @type {HTMLElement} */ el){
        const list=[el.dataset['song']||el.dataset['k'],el.dataset['songY']];
        return list.flatMap((to,j)=>to?.startsWith('vid.lab.'+track+'.')?
          [{to,own:true,name:say(to.split('.').pop()||''),way:list[1]?j?'y':'x':''}]:[]);
      },
      put(/** @type {string} */ target){
        if(by==='lane') C.exec('auto.add',{module:'master',param:target,track:0,
          name:say(target.split('.').pop()||'')});
        else run('route',{track,target,by,index,audio,depth:.1});
      }};
    const pick=()=>drag?.pick(e,i+1,local);
    drag?.grab(e,i+1,pick,local);
    e.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();pick();}};
    return e;
  });
  const row=h('div',{class:'lab-waves picture-row'},chips);
  const settings=h('section',null,h('p',null,say('drag')),
    button(say('record'),()=>C.exec('auto.rec',{}),'rec',!!W.S88App.auto?.state.rec),
    curves(t),
    h('div',{class:'picture-grid'},
      field(say('audio'),audio,v=>{audio=Math.min(s().tracks.length-1,Math.max(-1,Math.round(+v||0)));repaint();}),
      field(say('index'),index,v=>{index=Math.min(127,Math.max(0,Math.round(+v||0)));repaint();}),
      t.routes.map(r=>P.range({min:-1,max:1,step:.001,value:r.depth,def:0,
        label:say(r.by)+' · '+say(r.target.split('.').pop()||''),about:r.target,
        set:(/** @type {number} */ depth,/** @type {string} */ id)=>run('route',
          {track,by:r.by,target:r.target,audio:r.track,index:r.index,depth},id),done:repaint}))));
  return {row,settings};
}
/** @param {PictureTrack} t */
function fx(t) {
  const track=t.id, stages=t.stages;
  const chosen=stages.find(x=>x.id===view.stage)||stages[0];
  const i=chosen?stages.indexOf(chosen):0;
  const keys=Object.keys(W.S88VideoLab.kinds);
  /** @param {number} slot @param {HTMLElement} el */
  function tint(slot,el) {
    const part=P.part(slot);
    el.style.setProperty('--c',part.color);
    el.style.borderBottom='4px solid '+part.color;
    return el;
  }
  const cables=['self','feedback',...roomInputs(),...tracks().filter(o=>o!==t).map(o=>'track:'+o.id)];
  const signals=Array.from({length:4},(_,j)=>{
    const input=t.signals[j];
    return h('section',null,field(say('signal')+' '+(j+1),input?.source||'',source=>
      run('signal',{track,socket:j,source})),
      h('div',{class:'picture-row'},cables.map(source=>button(
        source.includes(':')?source:say(source),
        ()=>run('signal',{track,socket:j,source:input?.source===source?'':source}),'',input?.source===source))),
      input?.source && controls(t,'signal.'+j+'.','mode level cutoff softness'));
  });
  return h('div',null,
    h('h3',null,say('signals')),h('p',null,say('cables')),h('div',{class:'picture-grid'},signals),
    h('h3',null,say('stages')),
    h('div',{class:'picture-row'},stages.map((stage,j)=>
      tint(j,button((j+1)+' '+say(stage.kind),()=>{view.stage=stage.id;repaint();},'pVid',stage===chosen)))),
    chosen && tint(i,h('section',null,h('p',null,say(chosen.kind+'-help')),
      h('div',{class:'picture-grid'},controls(t,'stage.'+chosen.id+'.',
        'on wet '+Object.keys(W.S88VideoLab.kinds[chosen.kind]||{}).join(' '))),
      chosen.kind==='words' && type(t,'stage.'+chosen.id+'.'),
      h('div',{class:'picture-row'},
        [0,...stages.slice(0,i).map(x=>x.id)].map((x,n)=>button(n?say('cross')+' '+n:say('input'),
          ()=>set('vid.lab.'+track+'.stage.'+chosen.id+'.cross',x),'',chosen.cross===x)),
        [-1,1].map(d=>button(say(d<0?'up':'down'),()=>run('stage',{track,id:chosen.id,action:'move',to:i+d}))),
        button(say('remove'),()=>run('stage',{track,id:chosen.id,action:'remove'}),'minus')))),
    stages.length<8 && h('div',{class:'picture-row'},keys.map(kind=>button(say(kind),()=>{
      view.stage=lab()?.next||1;
      run('stage',{action:'add',track,kind});
    },'plus'))),
    h('h3',null,say('output')),output(t),
    h('h3',null,say('presets')),h('div',{class:'picture-grid'},W.S88VideoLab.presets.map(([name])=>
      button(name,()=>run('preset',{track,name}),'pVid'))));
}
/** @param {PictureTrack} t @param {HTMLCanvasElement} canvas */
function plot(t,canvas) {
  const stage=t.stages.find(x=>x.id===view.stage)||t.stages[0];
  const box=h('div',{class:'picture-plot'},canvas);
  if (!stage || view.tab!=='fx') return box;
  const xy='x' in stage, shift='dx' in stage;
  const keys=xy?['x','y']:shift?['dx','dy']:Object.keys(W.S88VideoLab.kinds[stage.kind]||{}).slice(0,2);
  const x=keys[0]||'wet',y=keys[1]||'wet';
  const prefix='vid.lab.'+t.id+'.stage.'+stage.id+'.';
  const X=W.S88VideoLab.control(t,prefix+x),Y=W.S88VideoLab.control(t,prefix+y);
  if (!X||!Y) return box;
  const mark=button('◎',()=>{});
  mark.className='picture-handle';
  mark.setAttribute('role','slider');
  mark.dataset['song']=prefix+x;mark.dataset['songY']=prefix+y;
  mark.style.color=P.part(t.stages.indexOf(stage)).color;
  mark.title=say(x)+' / '+say(y);
  mark.setAttribute('aria-label',mark.title);
  const a=t.turn*Math.PI/180, cos=Math.cos(a),sin=Math.sin(a);
  /** @param {PictureControl} d */
  const norm=d=>(Reflect.get(d.owner,d.key)-Number(d.spec[0]))/(Number(d.spec[1])-Number(d.spec[0]));
  function position() {
    const live=W.S88Pictures.current(canvas)?.tracks.find(q=>q.id===t.id);
    const moving=live?.stages.find(q=>q.id===stage?.id);
    if(moving && X && Y){X.owner=moving;Y.owner=moving;}
    if (!X||!Y) return;
    const layer=live||t;
    const rad=layer.turn*Math.PI/180, c=Math.cos(rad),s=Math.sin(rad);
    const u=(norm(X)-.5)*canvas.width*layer.size,v=(norm(Y)-.5)*canvas.height*layer.size;
    mark.style.left=100*(layer.x+(u*c-v*s)/canvas.width)+'%';
    mark.style.top=100*(layer.y+(u*s+v*c)/canvas.height)+'%';
  }
  /** @param {PictureControl} d @param {number} f @param {string} id */
  function move(d,f,id) {
    const n=Number(d.spec[0])+Math.max(0,Math.min(1,f))*(Number(d.spec[1])-Number(d.spec[0]));
    set(prefix+d.key,d.spec[3]?Math.round(n):n,id);
  }
  mark.onpointerdown=e=>{
    mark.setPointerCapture(e.pointerId);
    mark.dataset['heldPlot']='1';
    mark.onlostpointercapture=()=>{delete mark.dataset['heldPlot'];mark.onpointermove=null;repaint();};
    const id=prefix+e.timeStamp;
    mark.onpointermove=p=>{
      const r=canvas.getBoundingClientRect();
      const u=(p.clientX-r.left-t.x*r.width)/t.size,v=(p.clientY-r.top-t.y*r.height)/t.size;
      move(X,.5+(u*cos+v*sin)/r.width,id);
      move(Y,.5+(-u*sin+v*cos)/r.height,id);
      mark.style.left=p.clientX-r.left+'px'; mark.style.top=p.clientY-r.top+'px';
    };
    mark.onpointerup=()=>{mark.onpointermove=null;repaint();};
  };
  mark.onkeydown=e=>{
    if (!e.key.startsWith('Arrow')) return;
    const d=/Left|Right/.test(e.key)?X:Y;
    move(d,norm(d)+(/Right|Down/.test(e.key)?.01:-.01),'');
    e.preventDefault();
  };
  position();box.append(mark);
  canvas.addEventListener('picture',position);
  return box;
}
let tool='brush',ink='#fcb532',width=.02,frame=0,onion=true,under=true,letter=0;
/** @param {PictureTrack} t @param {string} prefix */
function type(t,prefix) {
  return h('div',{class:'picture-grid'},
    field(say('letter'),letter,v=>{letter=Math.max(0,Math.min(9999,Math.floor(+v||0)));repaint();}),
    controls(t,prefix,'letter'+letter+'X letter'+letter+'Y'),
    W.S88PictureArt.faces.map(face=>button(face,()=>set('vid.lab.'+t.id+'.'+prefix+'face',face))));
}
/** @param {number} slot @param {HTMLCanvasElement} live */
function drawing(slot,live) {
  const doc=lab()?.sheets?.[slot]||{period:1,frames:[[]]};
  const frames=doc.frames;
  frame=Math.min(frame,frames.length-1);
  const lines=frames[frame]||[];
  const ctx=W.S88Pictures.sheet(live.width,live.height),canvas=ctx.canvas;
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;touch-action:none';
  const holder=live.parentElement;
  if (holder) holder.append(canvas);
  live.addEventListener('picture',()=>{
    canvas.hidden=W.S88App.playing() && !canvas.onpointermove;
  });
  /** @param {PictureStroke} [stroke] */
  function preview(stroke) {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if(!under){ctx.fillStyle='#23222c';ctx.fillRect(0,0,canvas.width,canvas.height);}
    if(onion && frame>0){
      ctx.globalAlpha=.23;
      for(const q of frames[frame-1]||[]) W.S88PictureArt.stroke(ctx,q);
      ctx.globalAlpha=1;
    }
    for(const q of lines) W.S88PictureArt.stroke(ctx,q);
    if(stroke) W.S88PictureArt.stroke(ctx,stroke);
  }
  preview();
  /** @param {PictureStroke[][]} list */
  function save(list,period=doc.period) {
    run('paint',{slot,sheet:{frames:list,period}});
  }
  /** @param {PictureStroke} line */
  function addLine(line) {save(frames.map((a,i)=>i===frame?[...a,line]:a));}
  canvas.onpointerdown=e=>{
    const r=canvas.getBoundingClientRect();
    /** @type {PictureStroke} */
    const line={tool,width,color:ink,points:[]};
    const point=(/** @type {PointerEvent} */ p)=>{
      line.points.push(Math.min(1,Math.max(0,(p.clientX-r.left)/r.width)),
        Math.min(1,Math.max(0,(p.clientY-r.top)/r.height)));
      preview(line);
    };
    canvas.setPointerCapture(e.pointerId);
    canvas.onpointercancel=()=>{canvas.onpointermove=null;canvas.onpointerup=null;preview();};
    point(e);canvas.onpointermove=point;
    canvas.onpointerup=p=>{
      canvas.onpointermove=null;canvas.onpointerup=null;
      point(p);addLine(line);
    };
  };
  const photo=document.createElement('input');
  photo.type='file';photo.accept='image/png,image/jpeg,image/webp';
  photo.onchange=()=>{
    const file=photo.files?.[0];
    if(!file) return;
    const reader=new FileReader();
    reader.onload=()=>addLine({tool:'photo',width,color:ink,points:[0,0],photo:String(reader.result)});
    reader.readAsDataURL(file);
  };
  const color=document.createElement('input');
  color.type='color';color.value=ink;color.title=say('color');
  color.oninput=()=>{ink=color.value;};
  return h('div',null,h('div',{class:'picture-row'},
    ['brush','erase','line','rect','oval','fill'].map(k=>button(say(k),()=>{tool=k;repaint();},'',tool===k)),
    color,['#ffffff','#23222c','#fcb532','#f03673','#6ce7ed','#a489ff'].map(c=>{
      const el=button('●',()=>{color.value=ink=c;});
      el.style.backgroundColor=c;el.title=c;
      return el;
    }),button(say('photo'),()=>photo.click()),
    button(say('onion'),()=>{onion=!onion;repaint();},'',onion),
    button(say('under'),()=>{under=!under;repaint();},'',under)),
    h('div',{class:'picture-grid'},
      P.range({label:say('width'),value:width,min:.001,max:.2,step:.001,set:(/** @type {number} */ n)=>{width=n;}}),
      field(say('period'),doc.period,v=>save(frames,+v))),
    h('div',{class:'picture-row'},frames.map((_,i)=>button(String(i+1),()=>{frame=i;repaint();},'',i===frame)),
      button(say('frame'),()=>{frame=frames.length;save([...frames,[]]);},'plus'),
      button(say('copy'),()=>{frame=frames.length;save([...frames,lines]);}),
      button(say('remove'),()=>save(frames.length>1?frames.filter((_,i)=>i!==frame):[[]]))));
}
/** @param {HTMLElement} box @param {()=>void} paint */
function draw(box,paint) {
  repaint=paint;
  if(box.querySelector('[data-held-plot="1"]')) return;
  const t=tracks().find(x=>x.id===view.track)||tracks()[0];
  if (!t) return;
  view.track=t.id;
  const pick=h('div',{class:'picture-row'},tracks().map(x=>button(x.name,()=>open(x.id),'pVid',x===t)),
    button(say('track'),add,'plus'),['clips','fx','output','film'].map(k=>button(say(k),()=>{
      view.tab=k; paint();
    },'',view.tab===k)));
  const [w=960,height=540]=W.S88Pictures.size(lab()?.shape||'wide',innerWidth<600?512:960);
  const canvas=W.S88Pictures.sheet(w,height).canvas;
  canvas.style.cssText='display:block;width:100%;height:auto';
  const image=plot(t,canvas);
  image.style.width='min(100%,'+45*w/height+'vh)';
  const clip=t.clips.find(x=>x.id===view.clip)||t.clips[0];
  const stage=t.stages.find(q=>q.id===view.stage)||t.stages[0];
  const slot=view.tab==='clips' && clip?.source.startsWith('paint:')?Number(clip.source.slice(6)):
    view.tab==='fx' && stage?.kind==='paint'?Number(stage['sheet']):-1;
  const moves=motion(t);
  const tools=h('div',{class:'picture-tools','data-scroll':'picture-'+view.tab},
    slot>=0 && drawing(slot,canvas),
    view.tab==='clips'?clips(t):view.tab==='fx'?fx(t):output(t),moves.settings);
  const panel=h('div',{class:'body picture-panel','data-scroll':'pictures'},pick,
    h('div',{class:'picture-work'},h('div',{class:'picture-live'},image,moves.row),tools));
  box.replaceChildren(panel);
  W.S88Surface?.page?.g?.X?.videoReady();
  const update=new Event('picture');
  const meters=Array.from(panel.querySelectorAll('.rg[data-song]')).flatMap(el=>{
    const addr=el.getAttribute('data-song');
    if(!addr || !('sees' in el) || typeof el.sees!=='function') return [];
    return [{addr,show:el.sees.bind(el)}];
  });
  /** @type {{owner:object,key:string,show:(v:number)=>void}[]} */
  let readings=[];
  /** @type {PictureLab|undefined} */
  let bound;
  let last=-1, pending=false, old=s();
  const film=lab();
  const scene=film && W.S88Pictures.needsFilm(film);
  /** @type {Promise<unknown>[]} */
  const missing=[];
  /** @param {Promise<unknown>} p */
  const wait=p=>missing.push(p);
  function tick() {
    if (!canvas.isConnected) { W.S88Pictures.close(canvas); return; }
    requestAnimationFrame(tick);
    const playing=W.S88App.playing(),beat=playing?M.heardSteps()/4:view.beat;
    const song=s(),sec=W.S88Pictures.seconds(song,beat),frame=Math.floor(sec*25);
    if (pending || last===frame && old===song) return;
    last=frame; old=song;
    missing.length=0;
    if(scene) W.S88Vision.source(song,'dry',sec,canvas,wait,undefined,!playing);
    W.S88Pictures.render(song,canvas,beat,playing,missing);
    const active=W.S88Pictures.current(canvas);
    if(active!==bound){
      bound=active;
      const track=active?.tracks.find(x=>x.id===view.track);
      readings=meters.flatMap(m=>{
        const d=track && W.S88VideoLab.control(track,m.addr);
        return d?[{owner:d.owner,key:d.key,show:m.show}]:[];
      });
    }
    for(const m of readings) m.show(Reflect.get(m.owner,m.key)??0);
    canvas.dispatchEvent(update);
    canvas.dataset['ready']=String(!missing.length);
    if (missing.length && !playing) {
      pending=true;
      Promise.allSettled(missing).then(()=>{pending=false;last=-1;});
    }
  }
  requestAnimationFrame(tick);
}
/** @type {PictureView} */
const view=W.S88PictureView={track:0,clip:0,stage:0,beat:0,tab:'clips',open,add,draw,lanes,rows,strips};
})(window);
