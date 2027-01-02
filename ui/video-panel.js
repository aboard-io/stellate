// Picture rows share one selection, one set of edit gestures and one drawer.
(function (W) {
'use strict';
const P=W.S88Plain, {h}=P, M=W.S88, C=W.S88C, s=()=>M.song;
/** @param {string} key */
const controlName=key=>say(key.replace(/^letter\d+/,'letter'));
/** @param {string|undefined} name */
const trackName=name=>W.S88Settings.nice(name);
const lab=()=>s().videoLab, tracks=()=>lab()?.tracks || [];
/** @param {string} k */
const say=k=>W.S88L10n.t('picture-'+k);
/** @type {()=>void} */
let repaint=()=>{};
/** @param {string} text @param {()=>unknown} go */
function button(text,go,sign='',on=false) {
  return h('button',{type:'button',class:'pl-b','aria-label':text,title:text,
    'aria-pressed':String(on),onclick:go,style:{'min-height':'45px','min-width':'45px'}},
    sign && (sign==='pVid'?icon(sign):P.icon(sign,18)),text);
}
/** @param {string} k @param {CommandArgs} a */
function run(k,a,merge='') {
  return C.exec('video.'+k,a,{merge:merge||null});
}
/** @param {string} address @param {string|number} value */
function set(address,value,merge='') {
  const auto=W.S88App.auto;
  if(typeof value==='number' && auto && (auto.state.rec||M.transport?.rec) && W.S88App.playing()) {
    const t=tracks().find(q=>address.startsWith('vid.lab.'+q.id+'.'));
    const d=t && W.S88VideoLab.control(t,address);
    if(d && d.key!=='cross') return C.exec('auto.point',{target:{module:'master',param:address,track:0},
      val:(value-Number(d.spec[0]))/(Number(d.spec[1])-Number(d.spec[0]))},{label:'RECORD AUTOMATION',merge:'auto.rec:'+address});
  }
  return run('set',{address,value},merge);
}
/** @param {number} track */
function open(track,clip=0,tab='clips') {
  editor='';socket=-1;pane='';compare=false;
  if(track!==view.track) view.stage=0;
  Object.assign(view,{track,clip,tab});
  const c=tracks().find(t=>t.id===track)?.clips.find(x=>x.id===clip);
  if (c) view.beat=c.at;
  W.S88C.exec('go.place', { id: 'video' });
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
    const name=c.words?String(c.words['text']):sourceName(c.source);
    let dragged=false;
    const b=button(name||say('words'),()=>{if(!dragged) open(t.id,c.id);dragged=false;});
    b.setAttribute('aria-label',trackName(t.name)+' · '+(name||say('words'))+' · '+say('beat')+' '+c.at);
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
    button(trackName(t.name),()=>open(t.id),'pVid',t.id===view.track),switches(t))}));
}
/** @param {PictureTrack} t */
function strip(t) {
  return h('section',{class:'picture-strip'},
    button(trackName(t.name),()=>open(t.id,0,'output'),'pVid'),
    button(say('fx'),()=>open(t.id,0,'fx')),
    h('div',{class:'picture-row'},switches(t)),controls(t,'','opacity'));
}
/** @param {number} bars */
function lanes(bars) {
  return h('div',{style:{width:'100%',overflow:'auto'}},tracks().map(t=>lane(t,bars)));
}
/** @param {string} name @param {string|number} value @param {(v:string)=>unknown} put */
function field(name,value,put) {
  const input=document.createElement('input');
  input.title=name;input.className='p-field'; input.value=String(value);
  input.style.cssText='min-width:0;width:100%;min-height:45px;box-sizing:border-box';
  input.onchange=()=>put(input.value);
  return h('label',null,name,input);
}
/** @type {Record<string,string>} */
const signs={
  feedback:'vidSpiral',kaleidoscope:'vidFlower',warp:'vidWaves',color:'palette',
  key:'filmDropKey',echo:'fx:DELAYLAB',analog:'vidTape',edge:'shLine',
  tile:'grid16',words:'vidType',paint:'pencil',camera:'vidCapture',
  track:'layers',self:'filmFront',scope:'studioOsc',synth:'oOSC',
  drawing:'shCurve',photo:'vidSunrise',clip:'vidFindClip',film:'scene',
  clips:'vidSplice',fx:'fx',output:'export',mix:'layers',mirrorX:'clipMirror',
  mirrorY:'flip',freeze:'stop',stutter:'stutter',invert:'mixPolarity',
  line:'shLine',arc:'shCurve',circle:'shOval',wave:'vidWaves',
  all:'shText',letter:'vidType',word:'rename',over:'filmFront',add:'plus',
  screen:'vidInMix',multiply:'mixThrough',difference:'mixPolarity'
};
/** @param {string} name */
function icon(name){
  if(name==='back1'||name==='fwd') return P.icon(name,16);
  if(name==='compare') return W.S88Labs.icon(name);
  const el=h('span',{class:'vp-icon'});
  W.S88Icons.draw(el,signs[name]||name,20);
  return el;
}
/** @param {string} label @param {string} key @param {()=>unknown} go
 * @param {string} sign @param {boolean} [on] */
function action(label,key,go,sign,on){
  return h('button',{type:'button',class:'pl-b vp-action','data-k':key,
    title:label,'aria-label':label,onclick:go,
    'aria-pressed':on==null?null:String(on)},sign && icon(sign));
}
/** @param {HTMLElement} el @param {number} slot */
function tint(el,slot){
  P.tint(el,slot);
  el.style.setProperty('--part',P.part(slot).color);
  return el;
}
/** @param {string} source */
function sourceName(source){
  const kind=source.split(':')[0]||'source', id=source.slice(kind.length+1);
  if(kind==='track') return trackName(tracks().find(q=>q.id===+id)?.name)||say('track');
  if(kind==='photo') return id.replace(/\.[^.]+$/,'').replace(/[-_]/g,' ')
    .replace(/^./,c=>c.toUpperCase());
  if(kind==='clip'){
    const fallback=id.startsWith('own:')?say('clip'):id.replace(/[-_]/g,' ').replace(/^./,c=>c.toUpperCase());
    return String(W.S88Footage.card(id)?.name||fallback);
  }
  if(!id) return say(kind);
  const list=available().filter(ref=>ref.startsWith(kind+':'));
  const n=list.indexOf(source);
  return say(kind==='camera'?'room-camera':kind)+(n<0?'':' '+(n+1));
}
// Ordinals are for display only. Cables keep stable song references.
/** @type {{song:Song,doc:ReturnType<typeof lab>,refs:string[]}|undefined} */
let catalog;
/** @returns {string[]} */
function available(){
  const song=s();
  if(catalog?.song===song && catalog.doc===lab()) return catalog.refs;
  const refs=new Set([...roomInputs(),...W.S88App.motion.pictureSlots(s()).map(n=>'drawing:'+n)]);
  for(const t of tracks()) for(const q of [...t.clips,...t.signals])
    if(q.source.includes(':')&&!q.source.startsWith('track:')) refs.add(q.source);
  for(const id of Object.keys(lab()?.sheets||{})) refs.add('paint:'+id);
  for(const id of W.S88Footage.idsOf(s())) refs.add('clip:own:'+id);
  refs.add('photo:keyboard.png');
  refs.add('clip:cat');
  catalog={song,doc:lab(),refs:Array.from(refs)};
  return catalog.refs;
}
/** @param {string} key @param {number} n */
function amount(key,n){
  const round=+n.toFixed(2);
  if(['turn','angle','hue','direction'].includes(key)) return round+'°';
  if(key==='period') return +n.toFixed(4)+' '+say('beats');
  if(key==='frequency'||key==='curve'||key==='rate') return round+'×';
  if(key==='pixel'||key==='pixels') return round+' px';
  if(['columns','rows','steps','sectors','sheet','first'].includes(key)) return String(round);
  return +(100*n).toFixed(1)+'%';
}
/** @param {string} address @param {string} label @param {string|number} value
 * @param {(string|number)[]} options @param {(x:string|number)=>string} title
 * @param {(x:string|number)=>string} sign */
function segments(address,label,value,options,title,sign){
  return h('div',{class:'ff-seg vp-seg',role:'group','aria-label':label},
    options.map(x=>{
      const b=action(label+' · '+title(x),address+'.'+x,()=>x!==value && set(address,x),sign(x),x===value);
      b.dataset['song']=address;
      if(!sign(x)||options.length<=2||address.endsWith('.signal'))
        b.append(h('span',null,title(x)));
      return b;
    }));
}
// The same four waves can be dropped from the bar or chosen on a control.
const periods=[2,3,4,6];
/** @param {HTMLElement} el @param {PictureTrack} t @param {string[]} targets */
function moving(el,t,targets){
  Object.assign(el,{items:()=>targets.flatMap(target=>{
    const d=W.S88VideoLab.setting(s(),target);
    if(!d) return [];
    const lane=W.S88Surface?.page?.g?.X?.laneFor(target);
    return [{head:d.label},...periods.map((index,i)=>{
      const on=t.routes.some(r=>r.target===target && r.by==='lfo' && r.index===index && r.track===-1);
      return {label:say('lfo')+' '+(i+1)+' · '+amount('period',2**(index-2)),on,
        go:()=>run('route',{track:t.id,target,by:'lfo',index,audio:-1,depth:on?0:.1})};
    }),...(lane?[{label:say('lane'),...lane}]:[])];
  })});
}
/** @param {PictureTrack} t @param {string} path @param {string} keys */
function controls(t,path,keys){
  return keys.split(' ').map(k=>{
    const address='vid.lab.'+t.id+'.'+path+k;
    const d=W.S88VideoLab.control(t,address);
    if(!d) return null;
    const row=d.spec, label=controlName(k);
    const v=Reflect.get(d.owner,k)??(typeof row[0]==='string'?row[0]:row[2]??0);
    if(k==='signal'){
      const sockets=Array.from({length:4},(_,j)=>t.signals[j]?.source||'');
      return segments(address,label,v,[0,1,2,3],
        x=>sockets[Number(x)]?sourceName(sockets[Number(x)]||''):say('signal')+' '+(Number(x)+1),
        x=>sockets[Number(x)]?.split(':')[0]||'');
    }
    if(k==='lyrics') return segments(address,label,v,[-1,...s().tracks.map((_,i)=>i)],
      x=>trackName(s().tracks[Number(x)]?.name)||say('text'),()=>'');
    if(typeof row[0]!=='number'){
      if(row.length) return segments(address,label,v,row.map(String),x=>say(String(x)),k==='look'?()=>'':String);
      const el=field(label,v,x=>set(address,x));
      const input=el.querySelector('input');
      if(input) input.dataset['k']=input.dataset['song']=address;
      return el;
    }
    const max=Number(row[1]);
    if(max===1 && row[3]){
      const el=action(label,address,()=>set(address,1-v),signs[k]?k:'power',!!v);
      el.dataset['song']=address;
      if(k!=='power'&&k!=='on') el.append(label);
      return el;
    }
    if(max===0xffffff){
      const input=document.createElement('input');
      input.type='color'; input.title=label;
      input.value='#'+Number(v).toString(16).padStart(6,'0');
      input.dataset['k']=input.dataset['song']=address;
      input.onchange=()=>set(address,parseInt(input.value.slice(1),16));
      return h('label',{class:'picture-row'},input,label);
    }
    if(max>65535) {
      const el=field(label+' · '+say('beats'),v,x=>set(address,+x));
      el.dataset['song']=address;
      return el;
    }
    const key=k==='radius' && max===32?'pixels':k;
    const el=P.range({label,song:address,id:address,min:row[0],max,def:row[2],
      step:row[3]?1:.001,value:v,mid:row[0]<0,color:'var(--part)',
      format:(/** @type {number} */ n)=>amount(key,n),
      parse:(/** @type {string} */ x)=>parseFloat(x)/(amount(key,1).endsWith('%')?100:1),
      set:(/** @type {number} */ n,/** @type {string} */ id)=>set(address,n,id),done:repaint});
    const setting=W.S88VideoLab.setting(s(),address);
    if(setting) {tint(el,setting.part);moving(el,t,[address]);}
    el.title=label+' · '+amount(key,row[0])+' – '+amount(key,max);
    return el;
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
  const sources=['film','words','paint:0',...available().filter(ref=>ref!=='paint:0')];
  return h('div',{class:'picture-grid'},
    field(say('beat'),view.beat,v=>{view.beat=Math.max(0,+v||0); repaint();}),
    button(say('paint'),()=>{
      let n=0;
      while(lab()?.sheets?.[n] || tracks().some(q=>q.clips.some(r=>r.source==='paint:'+n) || q.stages.some(r=>r.kind==='paint'&&r['sheet']===n))) n++;
      insert('paint:'+n);
    },'plus'),
    sources.map(x=>button(sourceName(x),()=>insert(x),'plus')),
    t.clips.map(x=>button(x.at+' · '+sourceName(x.source),()=>open(track,x.id),'',x===c)),
    c && [button(sourceName(c.source),()=>{view.clip=c.id;pane='clip-source';repaint();}),
      controls(t,'clip.'+id+'.','at len offset rate loop fadeIn fadeOut'),
      field(say('warp'),JSON.stringify(c.warp),v=>{
        try {run('clip',{action:'warp',track,id,points:JSON.parse(v)});} catch {repaint();}
      }),
      button(say('split'),()=>run('clip',{track,id,action:'split',at:view.beat})),
      button(say('copy'),()=>run('clip',{track,id,action:'copy'})),
      next && button(say('crossfade'),()=>run('clip',{track,id,action:'crossfade',other:next.id})),
      button(say('remove'),()=>run('clip',{track,id,action:'remove'}),'minus'),
      c.words && controls(t,'clip.'+id+'.words.',Object.keys(W.S88VideoLab.kinds['words']||{}).filter(k=>k!=='face').join(' ')),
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
    return h('section',null,h('h3',null,l.name||say(l.target.param.split('.').pop()||'level')),
      h('div',{class:'picture-grid'},points.map((p,i)=>{
        const edit={id,index:i,bar:p.bar,val:p.val};
        return h('div',null,
          field(say('beat'),p.bar*4,v=>C.exec('auto.point',{...edit,bar:+v/4})),
          P.range({label:say('level'),min:0,max:1,step:.001,value:p.val,
            id:'auto.'+id+'.point.'+i,parse:(/** @type {string} */ x)=>parseFloat(x)/100,
            format:(/** @type {number} */ n)=>amount('level',n),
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
let audio=0, band=1, socket=-1, pane='', compare=false;
/** @param {PictureTrack} t */
function motion(t){
  const track=t.id, prefix='vid.lab.'+track+'.';
  const drag=W.S88Surface?.page?.g?.movers?.drag;
  /** @param {string} by @param {number[]} base */
  const bank=(by,base)=>[...new Set([...base,...t.routes.filter(r=>r.by===by).map(r=>r.index)])]
    .map((index,j)=>({by,index,tag:String(j+1)}));
  const sources=[...bank('lfo',periods),...bank('envelope',[0,2]),
    ...['beat','level','band','note','lane'].map(by=>({by,index:by==='band'?band:0,tag:''}))];
  const chips=sources.map(({by,index,tag},i)=>{
    const {e,name,path,count}=W.S88ModBar.waveChip(prefix+by+'.'+index);
    const period=2**(index%8-2);
    const label=say(by)+(tag?' '+tag+' · '+amount('period',period):'');
    const used=by==='lane'?(s().automation||[]).filter(l=>l.target.param.startsWith(prefix))
      :t.routes.filter(r=>r.by===by && (!tag||r.index===index));
    name.textContent=by==='lfo'?tag:by==='envelope'?'E'+tag:label;
    e.title=label+' · '+say('drag');
    e.setAttribute('aria-label',label+' · '+used.length);
    e.classList.toggle('idle',!used.length);
    e.style.setProperty('--moves',P.part(i).color);
    count.textContent=String(used.length||'');
    /** @param {number} x */
    function sample(x){
      if(by==='level') return Math.sin(x*4)**2*2-1;
      if(by==='band') return Math.sin(x*12)*Math.sin(x*Math.PI);
      if(by==='lane') return 2*x-1;
      if(by==='note') return Math.floor(x*4)/2-1;
      const y=W.S88PictureMotion.wave(by,index,x*(by==='beat'?1:2**(index%8-2)));
      return by==='lfo'?y:y*2-1;
    }
    path.setAttribute('d',W.S88ModBar.line(Array.from({length:37},(_,j)=>sample(j/37))));
    const local={name:label,
      settings(/** @type {HTMLElement} */ el){
        const list=[el.dataset['song']||el.dataset['k'],el.dataset['songY']];
        return list.flatMap((to,j)=>{
          const d=to&&to.startsWith(prefix)&&W.S88VideoLab.control(t,to);
          if(!d||typeof d.spec[0]!=='number'||d.key==='cross') return [];
          return [{to,own:true,name:controlName(d.key),way:list[1]?j?'y':'x':''}];
        });
      },
      put(/** @type {string} */ target){
        if(by==='lane') C.exec('auto.add',{module:'master',param:target,track:0});
        else run('route',{track,target,by,index,audio:by==='lfo'||by==='beat'?-1:audio,depth:.1});
      }};
    const show=()=>{pane=pane==='motion'?'':'motion';repaint();};
    e.setAttribute('aria-expanded',String(pane==='motion'));
    drag?.grab(e,i+1,show,local);
    e.onclick=ev=>{if(!ev.detail) show();};
    e.onkeydown=ev=>{
      if(ev.key!=='Enter') return;
      ev.preventDefault();ev.stopPropagation();
      if(!ev.repeat) drag?.pick(e,i+1,local);
    };
    return e;
  });
  const row=h('div',{class:'lab-waves'},chips);
  function settings(){
    return h('section',{class:'vp-card'},heading(say('motion')),
      h('p',null,say('drag')),
      h('div',{class:'picture-row'},[say('mix'),...s().tracks.map(q=>trackName(q.name))].map((name,j)=>
        button(name,()=>{audio=j-1;repaint();},'',j-1===audio))),
      h('div',{class:'picture-row'},['low','mid','high'].map((k,j)=>
        button(say(k),()=>{band=j;repaint();},'',j===band))),
      t.routes.map((r,j)=>{
        const i=sources.findIndex(q=>q.by===r.by && (!q.tag||q.index===r.index));
        const key=r.target.split('.').pop()||'';
        const n=t.stages.findIndex(q=>r.target.startsWith(prefix+'stage.'+q.id+'.'));
        const label=say(r.by)+' '+(sources[i]?.tag||'')+' · '+(n<0?'':(n+1)+' ')+controlName(key);
        return P.range({min:-1,max:1,step:.001,value:r.depth,def:0,mid:true,
          parse:(/** @type {string} */ x)=>parseFloat(x)/100,
          id:prefix+'route.'+j+'.depth',label,about:label+' · '+r.target,
          format:(/** @type {number} */ x)=>amount('depth',x),color:P.part(i).color,
          set:(/** @type {number} */ depth,/** @type {string} */ id)=>run('route',
            {track,by:r.by,target:r.target,audio:r.track,index:r.index,depth},id),done:repaint});
      }),
      button(say('record'),()=>C.exec('auto.rec',{}),'rec',!!W.S88App.auto?.state.rec),
      curves(t));
  }
  return {row,settings};
}
/** @param {string} label */
function heading(label){
  return h('div',{class:'picture-row'},h('h3',null,label),
    action(say('close'),'picture.close',()=>{pane='';repaint();},'del'));
}
/** @param {PictureTrack} t */
function selection(t){
  return t.stages.find(q=>q.id===view.stage)||t.stages[0];
}
/** @param {PictureTrack} t @param {HTMLElement} waves */
function header(t,waves){
  const prefix='vid.lab.'+t.id+'.', presets=W.S88VideoLab.presets;
  const current=presets.findIndex(([, ...plan])=>plan.length===t.stages.length &&
    plan.every((q,i)=>{
      const actual=t.stages[i];
      const spec={on:1,wet:1,cross:0,...W.S88VideoLab.defaults(W.S88VideoLab.kinds[q.kind]||{}),...q};
      return actual && Object.entries(spec).every(([k,x])=>actual[k]===x);
    }));
  /** @param {number} n */
  function choose(n){
    const name=presets[(n+presets.length)%presets.length]?.[0];
    pane='';socket=-1;compare=false;
    view.stage=lab()?.next||1;
    if(name) run('preset',{track:t.id,name});
    repaint();
  }
  const presetName=presets[current]?.[0];
  const browse=action(say('bank')+(presetName?' · '+presetName:''),prefix+'presets',()=>{
    pane=pane==='presets'?'':'presets';repaint();
  },'',pane==='presets');
  browse.setAttribute('aria-expanded',String(pane==='presets'));
  browse.append(h('span',null,presetName||say('bank')));
  const power=controls(t,'','power')[0];
  power?.classList.add('ff-on');
  const head=h('header',{class:'ff-head'},
    action(say('back'),prefix+'back',()=>open(t.id),'back1'),
    icon('fx'),h('h2',null,'VideoLab'),h('div',{class:'ff-mix'},controls(t,'','mix')),
    waves,h('div',{class:'lab-presets'},
      action(say('previous'),prefix+'prev',()=>choose(current<0?-1:current-1),'back1'),
      browse,action(say('next'),prefix+'next',()=>choose(current+1),'fwd')),
    action(say('compare'),prefix+'compare',()=>{compare=!compare;repaint();},'compare',compare),
    power);
  return {head,choose,current};
}
/** @param {PictureTrack} t @param {number} j */
function stageTab(t,j){
  const stage=t.stages[j];
  if(!stage) return null;
  const track=t.id,id=stage.id;
  const b=tint(action((j+1)+' · '+say(stage.kind),'picture.stage.'+id,()=>{
    pane='';socket=-1;view.stage=id;repaint();
  },stage.kind,selection(t)===stage && socket<0 && !pane),j);
  b.append(String(j+1),h('span',{class:'vp-kind'},say(stage.kind)));
  b.dataset['stage']=String(j);
  b.classList.add('vp-tab');
  if(!stage.on) b.classList.add('off');
  b.title+=' · '+say('reorder');
  b.setAttribute('aria-description',say('reorder'));
  /** @param {number} to */
  function move(to){
    if(to<0||to===j||to>=t.stages.length) return;
    view.stage=id;socket=-1;pane='';
    run('stage',{action:'move',track,id,to});
  }
  b.onkeydown=e=>{
    if(!e.altKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();move(j+(e.key==='ArrowRight'?1:-1));
  };
  b.onpointerdown=e=>{
    if(e.button) return;
    b.setPointerCapture(e.pointerId);
    /** @type {HTMLElement|null} */
    let dest=null;
    b.onpointermove=p=>{
      dest?.classList.remove('vp-drop');
      dest=document.elementFromPoint(p.clientX,p.clientY)?.closest('[data-stage]')||null;
      if(dest!==b) dest?.classList.add('vp-drop');
    };
    b.onlostpointercapture=()=>{dest?.classList.remove('vp-drop');b.onpointermove=null;};
    b.onpointerup=()=>{if(dest) move(Number(dest.dataset['stage']));};
  };
  return b;
}
/** @param {PictureTrack} t */
function flow(t){
  const inputs=Array.from({length:4},(_,j)=>{
    const ref=t.signals[j]?.source;
    const label=say('signal')+' '+(j+1)+(ref?' · '+sourceName(ref):'');
    const b=action(label,'picture.socket.'+j,()=>{
      socket=j;pane='sources';repaint();
    },ref?'':'plus',socket===j);
    b.setAttribute('aria-expanded',String(pane==='sources' && socket===j));
    b.classList.add('vp-socket');
    if(ref) card(b,ref); else b.classList.add('vp-empty');
    return b;
  });
  return h('div',{class:'vp-flow'},
    h('div',{class:'vp-inputs',role:'group','aria-label':say('signals')},inputs),
    h('div',{class:'picture-row vp-chain',role:'group','aria-label':say('stages')},
      t.stages.map((_,i)=>stageTab(t,i)),
      t.stages.length<8 && action(say('add'),'picture.add',()=>{
        pane=pane==='add'?'':'add';socket=-1;repaint();
      },'plus',pane==='add'),
      action(say('output'),'picture.output',()=>open(t.id,0,'output'),'output')));
}
/** @param {PictureTrack} t */
function fx(t){
  const track=t.id, stage=selection(t);
  if(socket>=0){
    const input=t.signals[socket];
    if(!input?.source) return null;
    return tint(h('section',{class:'vp-card'},
      h('div',{class:'picture-row'},icon(input.source.split(':')[0]||''),
        h('h3',null,sourceName(input.source)),
        action(say('remove'),'picture.unplug',()=>{
          const j=socket;socket=-1;pane='';
          run('signal',{track,socket:j,source:''});
        },'trash')),
      h('div',{class:'vp-fields'},controls(t,'signal.'+socket+'.',
        input.mode==='key'?'mode level cutoff softness':'mode level'))),socket);
  }
  if(!stage) return null;
  const i=t.stages.indexOf(stage), path='stage.'+stage.id+'.';
  const keys=Object.keys(W.S88VideoLab.kinds[stage.kind]||{}).filter(k=>k!=='face');
  const list=[0,...t.stages.slice(0,i).map(q=>q.id)];
  const address='vid.lab.'+track+'.'+path+'cross';
  const card=h('section',{class:'vp-card'},
    h('div',{class:'picture-row'},icon(stage.kind),h('h3',null,say(stage.kind)),
      controls(t,path,'on'),action(say('remove'),path+'remove',()=>{
        view.stage=t.stages[i+1]?.id||t.stages[i-1]?.id||0;
        run('stage',{track,id:stage.id,action:'remove'});
      },'trash')),
    h('div',{class:'vp-fields'},controls(t,path,'wet '+keys.join(' '))),
    stage.kind==='words' && type(t,path),
    i>0 && segments(address,say('cross'),stage.cross,list,
      x=>x?say('cross')+' '+list.indexOf(+x):say('input'),()=>''),
    h('p',null,say(stage.kind+'-help')));
  return tint(card,i);
}
/** @param {HTMLElement} b @param {string} ref @param {string} [label] */
function card(b,ref,label=sourceName(ref)){
  const kind=ref.split(':')[0]||'';
  const slot=['self','track','camera','feedback','synth','scope','photo','clip','drawing','paint','film']
    .indexOf(kind);
  const canvas=W.S88Pictures.sheet(128,72).canvas;
  canvas.dataset['source']=ref;
  b.append(canvas,h('span',{class:'vp-caption'},icon(kind),h('span',null,label)));
  return tint(b,Math.max(0,slot));
}
/** @param {PictureTrack} t */
function navigation(t){
  const strips=tracks().map((q,j)=>{
    const base='vid.lab.'+q.id+'.';
    const pick=action(trackName(q.name),base+'select',()=>open(q.id,0,view.tab),'',q===t);
    pick.append(h('span',null,trackName(q.name)));
    const thumb=W.S88Pictures.sheet(96,54).canvas;
    thumb.dataset['source']='track:'+q.id;
    pick.prepend(thumb);
    const eye=action(say('show'),base+'mute',()=>set(base+'mute',1-q.mute),'vidHide',!q.mute);
    if(!q.mute) eye.classList.add('vp-visible');
    return tint(h('div',{class:'vp-track'},pick,eye,
      action(say('solo'),base+'solo',()=>set(base+'solo',1-q.solo),'mixSolo',!!q.solo),
      controls(q,'','opacity')),j);
  });
  return h('div',{class:'picture-row vp-nav'},
    h('div',{class:'picture-row vp-tracks'},strips,action(say('track'),'picture.track',add,'plus')),
    pages());
}
function pages(paint=repaint){
  return h('div',{class:'ff-seg vp-pages'},['clips','fx','output','film'].map(k=>{
    const b=action(say(k),'picture.page.'+k,()=>{
      editor='';pane='';socket=-1;compare=false;view.tab=k;paint();
    },k,view.tab===k);
    b.append(h('span',null,say(k)));
    return b;
  }));
}
/** @param {PictureTrack} t */
function sources(t){
  const editing=pane==='clip-source';
  const input=t.signals[socket];
  const clip=t.clips.find(c=>c.id===view.clip)||t.clips[0];
  const media=new Set(available());
  for(const scene of W.S88VideoEngine.filmProject(s())?.scenes||[]){
    for(const obj of scene.objects||[]){
      const photo=Reflect.get(obj,'photo');
      if(Reflect.get(obj,'kind')==='PHOTO' && photo && !photo.startsWith('data:'))
        media.add('photo:'+photo);
      if(Reflect.get(obj,'kind')==='CLIP' && obj.clip){
        const id=obj.clip;
        media.add(/^(camera|synth|scope):/.test(id)?id:'clip:'+id);
      }
    }
  }
  const refs=editing?['film','words',...media]:
    ['self',...tracks().filter(q=>q!==t).map(q=>'track:'+q.id),'feedback',...media,'film'];
  const current=editing?clip?.source:input?.source;
  return h('section',{class:'vp-card'},heading(editing?say('source'):say('signal')+' '+(socket+1)),
    h('div',{class:'vp-gallery'},refs.map((ref,j)=>{
      const b=action(sourceName(ref),'picture.source.'+j,()=>{
        pane='';
        if(current===ref) repaint();
        else if(editing && clip) set('vid.lab.'+t.id+'.clip.'+clip.id+'.source',ref);
        else run('signal',{track:t.id,socket,source:ref});
      },'',current===ref);
      return card(b,ref);
    })));
}
// Track sockets read the very same dry sheets that supply the GPU. Only
// unconnected candidates in the open picker need a separate source sample.
/** @param {HTMLElement} panel @param {HTMLCanvasElement} canvas @param {PictureTrack} t */
function previews(panel,canvas,t){
  const cards=Array.from(panel.querySelectorAll('canvas[data-source]')).flatMap(el=>{
    if(!(el instanceof HTMLCanvasElement)) return [];
    const ref=el.dataset['source']||'';
    const ctx=el.getContext('2d');
    if(!ctx) return [];
    const index=tracks().findIndex(q=>ref==='self'?q===t:ref==='track:'+q.id);
    return [{ref,ctx,index}];
  });
  /** @type {PicturePreview} */
  const tap={track:t.id,feedback:cards.some(q=>q.ref==='feedback'),
    show(source,image){
      for(const {ref,ctx} of cards) if(source===ref){
        const {width:w,height:h}=ctx.canvas;
        ctx.clearRect(0,0,w,h);
        ctx.drawImage(image,0,0,w,h);
      }
    }};
  let last=-1;
  /** @param {number} frame @param {boolean} playing */
  function start(frame,playing){
    if(playing && Math.abs(frame-last)<4 && last>=0) return;
    last=frame;
    return tap;
  }
  function finish(){
    const f=W.S88Pictures.frame(canvas);
    if(!f) return;
    for(const {ref,ctx,index} of cards){
      if(ref==='feedback'||index<0 && !t.mute && t.signals.some(q=>q.source===ref)) continue;
      const {width:w,height:h}=ctx.canvas;
      ctx.clearRect(0,0,w,h);
      const image=f.dry[index]?.canvas;
      if(image) ctx.drawImage(image,0,0,w,h);
      else if(ref==='film') W.S88Vision.source(f.song,'dry',W.S88Pictures.seconds(f.song,f.beat),
        ctx.canvas,()=>{},undefined,!f.playing);
      else if(ref==='words'){
        ctx.fillStyle='white';ctx.font='20px sans-serif';ctx.fillText(say('words'),12,42);
      }else{
        /** @type {Promise<unknown>[]} */
        const missing=[];
        const frame={song:f.song,lab:f.lab,w,h,frame:f.frame,beat:f.beat,
          playing:f.playing,missing,out:ctx,dry:[],film:ctx.canvas};
        function sample(tries=0){
          if(!canvas.isConnected) return;
          missing.length=0;
          W.S88Pictures.source(frame,ctx,ref,ref.startsWith('clip:')?0:frame.beat);
          if(!frame.playing && missing.length && tries<4)
            Promise.allSettled(missing).then(()=>sample(tries+1));
        }
        sample();
      }
    }
  }
  return {start,finish};
}
/** @type {Record<string,Record<string,number|string>>} */
const examples={
  feedback:{decay:.8,turn:7,zoom:1.1},warp:{twirl:.7,wave:.18},color:{hue:150,steps:7},
  echo:{trails:.85},analog:{tear:.4,tape:.8,pixel:3},edge:{amount:1,glow:.35},
  words:{text:'Light',size:.22},key:{cutoff:.21,softness:.2,radius:.42},tile:{mirrorX:1}
};
// The portrait tool and an unbuilt checkout use the same tiny player.
// Render one still at a time and always return its framebuffer pool.
/** @param {Song} demo @param {string} id */
function portrait(demo,id){
  const t=demo.videoLab?.tracks[0], V=W.S88VideoLab;
  if(!t||!demo.videoLab) throw Error(id);
  const plan=id.startsWith('preset-')?V.presets[Number(id.slice(7))]?.slice(1):
    [{kind:id,...examples[id]}];
  if(!plan) throw Error(id);
  /** @type {PictureStage[]} */
  const stages=plan.flatMap((q,i)=>typeof q==='string'?[]:[
    {id:20+i,cross:0,on:1,wet:1,...V.defaults(V.kinds[q.kind]||{}),...q}]);
  if(id==='echo') stages.unshift({...V.defaults(V.kinds['warp']||{}),
    id:19,kind:'warp',wave:.5,on:1,wet:1,cross:0});
  const song={...demo,videoLab:{...demo.videoLab,tracks:[{...t,stages,routes:[]}]}};
  const cv=W.S88Pictures.sheet(224,126).canvas;
  try{
    for(let i=0;i<12;i++){
      W.S88Pictures.render(song,cv,i/6,false);
    }
    return cv;
  }finally{W.S88Pictures.close(cv);}
}
/** @type {Promise<Song>|undefined} */
let demoPromise;
async function sampleSong(){
  const demo=await (demoPromise ||= fetch('songs/light-wheel.json').then(r=>r.json()));
  await W.S88VideoEngine.getPhoto('city-at-night.png')?.decode();
  return demo;
}
/** @param {boolean} adding @param {PictureTrack} t @param {ReturnType<typeof header>} bar */
function gallery(adding,t,bar){
  const V=W.S88VideoLab;
  const names=adding?Object.keys(V.kinds):V.presets.map(([name])=>name);
  const grid=h('div',{class:'vp-gallery'});
  const jobs=names.map((name,i)=>{
    const label=adding?say(name):name;
    const id=adding?name:'preset-'+i;
    const b=action(label,'picture.pick.'+id,()=>{
      if(!adding) return bar.choose(i);
      pane='';socket=-1;view.stage=lab()?.next||1;
      run('stage',{track:t.id,action:'add',kind:name});
    },'',!adding && i===bar.current);
    if(adding) b.title=say(name+'-help');
    const caption=h('span',{class:'vp-caption'},adding && icon(name),label);
    b.append(caption);
    grid.append(tint(b,i));
    return {b,id};
  });
  async function fill(){
    const files=await fetch('kit/video-thumbs.json').then(r=>r.json()).catch(()=>[]);
    for(const {b,id} of jobs){
      if(!grid.isConnected) return;
      if(files.includes(id)) b.prepend(h('img',{src:'kit/video-thumbs/'+id+'.webp',alt:''}));
      else{
        const demo=await sampleSong();
        await new Promise(requestAnimationFrame);
        if(grid.isConnected) b.prepend(portrait(demo,id));
      }
    }
  }
  void fill();
  return h('section',{class:'vp-card'},heading(say(adding?'stages':'presets')),grid);
}
/** @param {PictureTrack} t @param {HTMLCanvasElement} canvas */
function plot(t,canvas){
  const stage=selection(t);
  const box=h('div',{class:'picture-plot'},canvas);
  if(editor || !stage || view.tab!=='fx'||socket>=0||compare) return box;
  const prefix='vid.lab.'+t.id+'.stage.'+stage.id+'.';
  const index=t.stages.indexOf(stage), part=P.part(index).color;
  box.style.setProperty('--part',part);
  /** @param {PictureControl} d */
  const span=d=>Number(d.spec[1])-Number(d.spec[0]);
  /** @param {PictureControl} d @param {object} owner */
  const norm=(d,owner)=>(Reflect.get(owner,d.key)-Number(d.spec[0]))/span(d);
  /** @param {PictureControl} d */
  function bounds(d){
    const start=norm(d,d.owner),addr=prefix+d.key;
    let lo=start,hi=start;
    const lane=s().automation?.find(l=>l.target.param===addr);
    if(lane && W.S88Automation.on(lane)) for(const p of lane.points||[]){
      const v=lane.mode==='offset'?start+p.val-.5:p.val;
      lo=Math.min(lo,v);hi=Math.max(hi,v);
    }
    for(const r of t.routes) if(r.target===addr){
      if(r.by==='lfo'){lo-=Math.abs(r.depth);hi+=Math.abs(r.depth);}
      else{lo+=Math.min(0,r.depth);hi+=Math.max(0,r.depth);}
    }
    return [Math.max(0,lo),Math.min(1,hi)];
  }
  /** @param {string} x @param {string} y @param {number} [row] */
  function handle(x,y,row){
    const X=W.S88VideoLab.control(t,prefix+x),Y=W.S88VideoLab.control(t,prefix+y);
    if(!X||!Y) return;
    const label=say(x)+(row==null?' / '+say(y):'');
    const mark=h('div',{class:'picture-handle',role:'slider',tabindex:0,
      'data-k':prefix+'handle.'+x,'data-song':prefix+x,'data-song-y':row==null?prefix+y:null,
      title:label,'aria-label':label,'aria-valuemin':X.spec[0],'aria-valuemax':X.spec[1]},
      icon(row==null?'bullseye':'quarterTurn'));
    const [left=0,right=0]=bounds(X),[top=0,bottom=0]=row==null?bounds(Y):[row,row];
    tint(mark,index);
    moving(mark,t,row==null?[prefix+x,prefix+y]:[prefix+x]);
    const range=h('div',{class:'vp-range','aria-hidden':'true'});
    if(right>left || bottom>top) box.append(range);
    box.append(mark);
    const position=()=>{
      const layer=W.S88Pictures.current(canvas)?.tracks.find(q=>q.id===t.id)||t;
      const live=layer.stages.find(q=>q.id===stage?.id)||X.owner;
      const angle=layer.turn*Math.PI/180,c=Math.cos(angle),sn=Math.sin(angle);
      /** @param {HTMLElement} el @param {number} x @param {number} y */
      function place(el,x,y){
        const u=(x-.5)*canvas.width*layer.size,v=(y-.5)*canvas.height*layer.size;
        const a=100*(layer.x+(u*c-v*sn)/canvas.width);
        const b=100*(layer.y+(u*sn+v*c)/canvas.height);
        el.style.left=el===mark?'clamp(23px,'+a+'%,100% - 23px)':a+'%';
        el.style.top=el===mark?'clamp(23px,'+b+'%,100% - 23px)':b+'%';
      }
      place(range,(left+right)/2,(top+bottom)/2);
      range.style.width=(right-left)*layer.size*100+'%';
      range.style.height=(bottom-top)*layer.size*100+'%';
      range.style.rotate=layer.turn+'deg';
      place(mark,norm(X,live),row??norm(Y,live));
      mark.setAttribute('aria-valuenow',String(Reflect.get(live,x)));
      mark.setAttribute('aria-valuetext',amount(x,Reflect.get(live,x))+
        (row==null?' / '+amount(y,Reflect.get(live,y)):''));
    };
    /** @param {PictureControl} d @param {number} f @param {string} id */
    function move(d,f,id){
      const n=Number(d.spec[0])+Math.max(0,Math.min(1,f))*span(d);
      set(prefix+d.key,d.spec[3]?Math.round(n):n,id);
    }
    let id='';
    const finish=()=>{delete mark.dataset['heldPlot'];repaint();};
    W.S88Hold.capture(mark,e=>{
      mark.dataset['heldPlot']='1';
      id=prefix+e.timeStamp;
    },{
      end:finish,cancel:finish,
      move:p=>{
        const r=canvas.getBoundingClientRect();
        const layer=W.S88Pictures.current(canvas)?.tracks.find(q=>q.id===t.id)||t;
        const a=layer.turn*Math.PI/180,c=Math.cos(a),sn=Math.sin(a);
        const u=(p.clientX-r.left-layer.x*r.width)/layer.size;
        const v=(p.clientY-r.top-layer.y*r.height)/layer.size;
        move(X,.5+(u*c+v*sn)/r.width,id);
        if(row==null) move(Y,.5+(-u*sn+v*c)/r.height,id);
      }
    });
    mark.onkeydown=e=>{
      if(!e.key.startsWith('Arrow')) return;
      const d=/Left|Right/.test(e.key)?X:Y;
      move(d,norm(d,d.owner)+(/Right|Down/.test(e.key)?1:-1)*Math.max(.01,d.spec[3]?1/span(d):0),'');
      e.preventDefault();e.stopPropagation();
    };
    position();
    canvas.addEventListener('picture',position);
  }
  if('x' in stage) handle('x','y');
  else if('dx' in stage) handle('dx','dy');
  else if(stage.kind==='echo') handle('trails','slit');
  else if(stage.kind==='color') handle('hue','curve');
  else if(stage.kind==='analog') handle('scan','tape');
  else handle('amount','threshold');
  if('angle' in stage) handle('angle','angle',.84);
  if('turn' in stage) handle('turn','turn',.84);
  return box;
}
/** @param {PictureTrack} t @param {string} path */
function faces(t,path){
  const address='vid.lab.'+t.id+'.'+path+'face';
  const owner=W.S88VideoLab.control(t,address)?.owner;
  const value=owner && Reflect.get(owner,'face');
  const names=[...W.S88PictureArt.faces,...W.S88App.drawings.FONTS];
  return h('div',{class:'ff-seg vp-seg va-faces',role:'group','aria-label':say('face')},
    names.map(face=>{
      const text=face.charAt(0).toUpperCase()+face.slice(1).toLowerCase();
      const b=action(say('face')+' · '+text,address+'.'+face,()=>{
        if(face!==value) set(address,face);
      },'',face===value);
      b.dataset['song']=address;
      b.append(W.S88PictureArt.sample(face,text));
      return b;
    }));
}
let editor='';
let tool='brush',ink='#fcb532',width=.02,frame=0,onion=true,under=true,letter=0;
/** @param {PictureTrack} t @param {string} prefix */
function type(t,prefix) {
  return h('div',{class:'vp-fields'},
    field(say('letter'),letter,v=>{letter=Math.max(0,Math.min(9999,Math.floor(+v||0)));repaint();}),
    controls(t,prefix,'letter'+letter+'X letter'+letter+'Y'),
    faces(t,prefix));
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
    run('paint',{slot,sheet:{...doc,frames:list,period}});
  }
  /** @param {PictureStroke} line */
  function addLine(line) {
    const current=lab()?.sheets?.[slot]||doc;
    run('paint',{slot,sheet:{...current,frames:current.frames.map((a,i)=>i===frame?[...a,line]:a)}});
  }
  canvas.onpointerdown=e=>{
    if(canvas.onpointermove) return;
    const r=canvas.getBoundingClientRect();
    /** @type {PictureStroke} */
    const line={tool,width,color:ink,points:[]};
    const point=(/** @type {PointerEvent} */ p)=>{
      line.points.push(Math.min(1,Math.max(0,(p.clientX-r.left)/r.width)),
        Math.min(1,Math.max(0,(p.clientY-r.top)/r.height)));
      preview(line);
    };
    canvas.setPointerCapture(e.pointerId);
    canvas.dataset['heldPlot']='1';
    const end=()=>{
      delete canvas.dataset['heldPlot'];
      canvas.onpointermove=canvas.onpointerup=canvas.onlostpointercapture=null;
    };
    canvas.onlostpointercapture=()=>{end();repaint();};
    point(e);canvas.onpointermove=point;
    canvas.onpointerup=p=>{
      end();point(p);addLine(line);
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
      P.range({label:say('width'),value:width,min:.001,max:.2,step:.001,
        format:(/** @type {number} */ n)=>amount('width',n),
        parse:(/** @type {string} */ x)=>parseFloat(x)/100,
        set:(/** @type {number} */ n)=>{width=n;}}),
      field(say('period'),doc.period,v=>save(frames,+v))),
    h('div',{class:'picture-row'},frames.map((_,i)=>button(String(i+1),()=>{frame=i;repaint();},'',i===frame)),
      button(say('frame'),()=>{frame=frames.length;save([...frames,[]]);},'plus'),
      button(say('copy'),()=>{frame=frames.length;save([...frames,lines]);}),
      button(say('remove'),()=>save(frames.length>1?frames.filter((_,i)=>i!==frame):[[]]))));
}
// Singing is a monitor input. Never include the microphone or its
// score in a saved song, export or the feedback path.
let listening=false,request=0;
/** @type {ReturnType<typeof W.S88PictureArt.singer>|undefined} */
let singing;
/** @type {(number|null)[]} */
const trail=[];
let asking=false;
function visibleLyrics(){
  const el=document.querySelector('.va-editor[data-editor="lyrics"]');
  return el && !document.hidden && !el.closest('.za-f.rest,[hidden]') && el.getClientRects().length;
}
function closeMic(){
  if(!listening && !asking) return;
  ++request;listening=asking=false;
  void W.S88Host.mic(false);
}
let watching=false;
async function sing(on=false){
  if(!on || asking){closeMic();repaint();return;}
  if(!visibleLyrics()) return;
  if(!watching){
    document.addEventListener('visibilitychange',()=>{if(document.hidden) closeMic();});
    W.addEventListener('pagehide',closeMic);
    watching=true;
  }
  const id=++request;
  asking=true;
  const ok=await W.S88Host.mic(true);
  if(id!==request){
    if(ok && !asking && !listening) void W.S88Host.mic(false);
    return;
  }
  if(!visibleLyrics()){closeMic();return;}
  asking=false;listening=ok;singing=W.S88PictureArt.singer();singing.begin();trail.length=0;
  if(!ok) W.S88Host.say(say('no-mic'));
  repaint();
}
/** @param {PictureTrack} t @param {string} path @param {HTMLCanvasElement} canvas */
function titleEditor(t,path,canvas){
  const lyrics=editor==='lyrics',address='vid.lab.'+t.id+'.'+path;
  const score=h('output',{title:say('mic')});
  const graph=W.S88Pictures.sheet(240,42);
  graph.canvas.title=say('mic');
  if(lyrics) canvas.addEventListener('picture',()=>{
    if(!listening || !singing || !W.S88App.playing()) return;
    const f=W.S88Pictures.frame(canvas),owner=W.S88VideoLab.control(t,address+'lyrics')?.owner;
    if(!f || !owner) return;
    const target=W.S88PictureArt.target(f.song,Number(Reflect.get(owner,'lyrics')),f.beat);
    const data=W.S88Host.micRead(),tone=data && W.S88PictureArt.detect(data.buf,data.rate);
    const pitch=tone?singing.midi(tone.hz,f.song):null;
    const delta=pitch==null||target==null?null:singing.off(pitch,target);
    trail.push(delta);
    if(trail.length>120) trail.shift();
    graph.clearRect(0,0,240,42);
    graph.fillStyle='#748391';graph.fillRect(0,20,240,2);
    trail.forEach((v,i)=>{
      if(v==null) return;
      graph.fillStyle=Math.abs(v)<=.75?'#147649':'#aa4100';
      graph.fillRect(i*2,19-3*v,2,4);
    });
    singing.take(performance.now(),target??null,pitch);
    score.textContent=(pitch==null?'–':Math.round(pitch))+' / '+(target??'–')+' · '+singing.pct()+'%';
  });
  return h('div',{class:'vp-card'},
    h('div',{class:'picture-row va-options'},
      lyrics && action(say('mic'),address+'mic',()=>sing(!listening),'mic',listening),lyrics && score,lyrics && listening && graph.canvas,
      controls(t,path,lyrics?'bars lit color size':'text color size spacing outline')),
    h('div',{class:'vp-fields'},controls(t,path,lyrics?'lyrics':'look')));
}
/** @param {HTMLElement} box @param {()=>void} paint */
function draw(box,paint) {
  repaint=paint;
  if(box.querySelector('[data-held-plot="1"]')) return;
  const t=tracks().find(x=>x.id===view.track)||tracks()[0];
  if (!t){closeMic();return;}
  view.track=t.id;
  if(audio>=s().tracks.length) audio=-1;
  const pick=navigation(t);
  const [w=960,height=540]=W.S88Pictures.size(lab()?.shape||'wide',innerWidth<600?512:960);
  const canvas=W.S88Pictures.sheet(w,height).canvas;
  const image=plot(t,canvas);
  image.style.width='min(100%,'+(editor?51:64)*w/height+'vh)';
  canvas.style.cssText='display:block;width:100%;height:auto';
  const clip=t.clips.find(x=>x.id===view.clip)||t.clips[0];
  const stage=selection(t);
  const isFx=view.tab==='fx',moves=motion(t);
  const slot=view.tab==='clips' && clip?.source.startsWith('paint:')?Number(clip.source.slice(6)):
    isFx && socket<0 && stage?.kind==='paint'?Number(stage['sheet']):-1;
  const bar=header(t,moves.row);
  const browsing=pane==='add'||pane==='presets';
  const choosing=pane==='sources'||pane==='clip-source';
  const direct=view.tab==='clips' && clip?.source.startsWith('drawing:')?Number(clip.source.slice(8)):-1;
  const linked=direct>=0?direct:lab()?.sheets?.[slot]?.drawing;
  const words=isFx && stage?.kind==='words'?'stage.'+stage.id+'.':
    view.tab==='clips' && clip?.words?'clip.'+clip.id+'.words.':'';
  const modes=words?['words','lyrics']:slot>=0||direct>=0?['paint','motion']:[];
  const owner=isFx?stage:clip;
  if(!modes.includes(editor)||pane || !words && (linked==null || !s().drawings?.clips[linked] ||
    editor==='motion' && !s().drawings?.motion.some(sc=>sc?.slot===linked))) editor='';
  if(editor!=='lyrics') closeMic();
  const launch=owner && !pane && modes.length?h('div',{class:'picture-row va-launch'},
    editor && action(say('back'),'picture.return',()=>{editor='';paint();},'back1'),
    modes.map(k=>{
      const b=action(say(k),'picture.edit.'+k,()=>{
        editor=k;
        if(!words){
          if(linked==null || !s().drawings?.clips[linked] ||
            k==='motion' && !s().drawings?.motion.some(sc=>sc?.slot===linked))
            run('art',{track:t.id,id:owner.id,action:k});
        }
        else{
          const addr='vid.lab.'+t.id+'.'+words;
          const value=W.S88VideoLab.control(t,addr+'lyrics')?.owner;
          if(k==='lyrics' && value && Number(Reflect.get(value,'lyrics'))<0){
            const singer=s().tracks.findIndex(q=>q.patterns.some(p=>p.notes.some(n=>n.w)));
            if(s().tracks.length) set(addr+'lyrics',Math.max(0,singer));
          }
        }
        paint();
      },k==='motion'?'filmSetKey':k==='lyrics'?'mic':k,k===editor);
      b.append(say(k));return b;
    })):null;
  const studio=editor && !words && linked!=null?W.S88PictureStudio.make(linked,editor==='motion',image,canvas,paint):null;
  const title=editor && words?titleEditor(t,words,canvas):null;
  const tools=!editor && h('div',{class:'picture-tools'},launch,
    pane==='motion'?moves.settings():view.tab==='clips'?clips(t):isFx?fx(t):output(t),
    !pane && slot>=0 && drawing(slot,canvas));
  const work=editor?h('section',{class:'va-editor','data-editor':editor},
    h('div',{class:'picture-row'},launch,studio?.tools),studio?.options,title,image,
    studio?.foot,title && h('div',{class:'vp-fields'},faces(t,words))):
    h('div',{class:'picture-work',hidden:browsing},h('div',{class:'picture-live'},image,!isFx && moves.row),tools);
  const panel=h('div',{class:'body picture-panel','data-scroll':'pictures'},!editor && pick,
    isFx && !editor && h('div',{class:'ff-lab'},bar.head,flow(t)),
    browsing && gallery(pane==='add',t,bar),choosing && sources(t),work);
  const focus=document.activeElement?.getAttribute('data-k');
  const prior=box.querySelector('.picture-plot canvas');
  if(prior instanceof HTMLCanvasElement) W.S88Pictures.move(prior,canvas);
  box.replaceChildren(panel);
  const preview=previews(panel,canvas,t);
  if(focus) {
    const next=panel.querySelector('[data-k="'+CSS.escape(focus)+'"]');
    if(next instanceof HTMLElement) next.focus({preventScroll:true});
  }
  panel.onkeydown=e=>{
    if(e.key==='Escape' && (pane||editor)){
      editor='';
      e.preventDefault();e.stopPropagation();pane='';repaint();
    }
  };
  W.S88Surface?.page?.g?.X?.videoReady();
  const update=new Event('picture');
  const meters=Array.from(panel.querySelectorAll('.rg[data-song]')).flatMap(el=>{
    const addr=el.getAttribute('data-song');
    if(!addr || !('sees' in el) || typeof el.sees!=='function') return [];
    return [{addr,show:el.sees.bind(el)}];
  });
  /** @type {{owner:object,key:string,def:number,show:(v:number)=>void}[]} */
  let readings=[];
  /** @type {PictureLab|undefined} */
  let bound;
  let last=-1, pending=false, old=s();
  const film=lab();
  const dry=isFx && compare && film?{...s(),videoLab:{...film,tracks:film.tracks.map(q=>
    q===t?{...q,power:0,routes:q.routes.filter(r=>r.target!=='vid.lab.'+q.id+'.power')}:q)}}:null;
  const scene=film && W.S88Pictures.needsFilm(film);
  /** @type {Promise<unknown>[]} */
  const missing=[];
  /** @param {Promise<unknown>} p */
  const wait=p=>missing.push(p);
  function tick() {
    if((asking||listening) && !visibleLyrics()) closeMic();
    if (!canvas.isConnected) {
      W.S88Pictures.close(canvas); return;
    }
    requestAnimationFrame(tick);
    const playing=W.S88App.playing(),beat=playing?M.heardSteps()/4:view.beat;
    const song=s(),sec=W.S88Pictures.seconds(song,beat),frame=Math.floor(sec*25);
    if (pending || last===frame && old===song && !W.S88Pictures.frame(canvas)?.deferred) return;
    last=frame; old=song;
    missing.length=0;
    if(scene) W.S88Vision.source(song,'dry',sec,canvas,wait,undefined,!playing);
    const tap=preview.start(frame,playing);
    if(!playing) W.S88Pictures.seek(canvas);
    W.S88Pictures.render(dry||song,canvas,beat,playing,missing,false,tap);
    if(tap) preview.finish();
    const active=W.S88Pictures.current(canvas);
    if(active!==bound){
      bound=active;
      readings=meters.flatMap(m=>{
        const track=active?.tracks.find(q=>m.addr.startsWith('vid.lab.'+q.id+'.'));
        const d=track && W.S88VideoLab.control(track,m.addr);
        return d?[{owner:d.owner,key:d.key,def:Number(d.spec[2]),show:m.show}]:[];
      });
    }
    for(const m of readings) m.show(Reflect.get(m.owner,m.key)??m.def);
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
const view=W.S88PictureView={closeMic,track:0,clip:0,stage:0,beat:0,tab:'clips',open,add,draw,lanes,rows,strip,pages,portrait,sampleSong};
})(window);
