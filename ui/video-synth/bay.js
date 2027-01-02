// A second view of the cabinet, shared by Arrange and the Room.
(function(/** @type {typeof globalThis} */ W){
'use strict';
const css=`
.picture-bay {color-scheme:dark;width:min(960px,94vw);max-height:90dvh;overflow:auto;padding:0;
 background:#192024;color:#fff7df;border:2px solid #586065;border-radius:12px;font:15px system-ui}
.picture-bay::backdrop {background:#04070999}
.picture-bay :is(header,section,article,footer) {display:flex;align-items:center;flex-wrap:wrap;gap:10px;padding:12px}
.picture-bay header {position:sticky;top:0;background:#192024;z-index:2;border-bottom:1px solid #677074}
.picture-bay strong {font-size:18px;letter-spacing:.08em;margin-right:auto}
.picture-bay label {display:grid;gap:4px;font-size:13px;min-width:0}
.picture-bay :is(select,input,button) {font:inherit;box-sizing:border-box;min-width:44px;min-height:44px;
 max-width:100%;accent-color:#ffb443;margin:0;border-radius:5px}
.picture-bay :is(select,button) {padding:6px 12px;color:inherit;background:#303b41;border:1px solid #68767a}
.picture-bay button[aria-pressed=true] {background:#73e6ba;color:#102b28}
.picture-bay article {border-top:1px solid #51595b;align-items:stretch}
.picture-bay article b {width:75px;color:#ffc166;padding-top:8px}
.picture-bay article label {flex:1 1 120px}
.picture-bay article button {font-variant-numeric:tabular-nums}
.picture-bay small {display:block;font-size:14px;flex:1 1 160px}
.picture-bay canvas {width:min(32vw,220px);border:4px solid #080e11;border-radius:9px}
.picture-bay footer {background:#273438;position:sticky;bottom:0}
@media (max-width:540px){.picture-bay article b{width:100%}.picture-bay footer{position:static}}
`;
/** @type {HTMLDialogElement | null} */
let current=null;
let count=0;
/** @type {S88PictureBayApi['open']} */
function open(slot,focus){
  current?.close();
  const {S88:M,S88PictureBus:R,S88VideoEngine:E,S88Vision:V,S88VideoPatch:P}=W;
  const s=()=>M.song,d=()=>R.read(s());
  /** @param {string} id @param {Record<string, unknown>} a @param {string} [merge] */
  const run=(id,a,merge)=>W.S88C.exec('optics.'+id,a,merge?{merge}:undefined);
  /** @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {Record<string, unknown>} props @param {...(Node | string)} children @returns {HTMLElementTagNameMap[K]} */
  const h=(tag,props,...children)=>{
    const el=Object.assign(W.document.createElement(tag),props);
    el.append(...children);return el;
  };
  /** @param {string} text @param {...(Node | string)} kids */
  const label=(text,...kids)=>h('label',{},text,...kids);
  /** @param {string} text @param {() => void} onclick */
  const button=(text,onclick)=>h('button',{type:'button',onclick},text);
  /** @param {ReadonlyArray<readonly [string | number, string]>} items @param {string | number} value @param {(v: string) => void} fn */
  function select(items,value,fn){
    const el=h('select',{onchange:()=>fn(el.value)});
    for(const [v,title] of items) el.append(h('option',{value:String(v)},title));
    el.value=String(value);return el;
  }
  const box=current=h('dialog',{className:'picture-bay'});
  box.setAttribute('aria-label','Glitch and picture cables');
  const style=h('style',{textContent:css});
  const name=slot==null?'GLITCH':P.find(s(),slot)?.kind==='screen'?'TELEVISION':'PROJECTOR';
  const canvas=h('canvas',{width:256,height:144});
  const power=button('Glitch',()=>run('power',{on:!d().on}));
  box.append(style,h('header',{},h('strong',{},name),canvas,power,button('Close',()=>box.close())));
  /** @type {Array<[number, string]>} */
  const trackNames=s().tracks.map((t,i)=>[i,(i+1)+' '+t.name]);
  const tableTrack=/** @type {{ host?: { state?: { things?: VideoThing[] } } } | undefined} */ (/** @type {unknown} */ (s().tracks[P.table(s())]));
  const devices=tableTrack?.host?.state?.things||[];
  /** @type {Array<[string, string]>} */
  const inputs=[['dry','Video track · dry'],['film','Video track'],['glitch','Glitch return'],
    ...devices.filter(t=>['videosynth','camera','scope'].includes(t.kind)).map(t=>/** @type {[string, string]} */ ([
      (t.kind==='videosynth'?'synth':t.kind)+':'+t.slot,W.S88Tabletop.kind(t.kind).title+' '+t.slot])),
    ...trackNames.map(([i,tName])=>/** @type {[string, string]} */ (['track:'+i,'Trace · '+tName])),
    ...E.BUILTIN_CLIPS.map(c=>/** @type {[string, string]} */ (['clip:'+c.id,c.name||c.id])),
    ['photo:the-moon.png','Moon'],['field:ff8438','Amber'],['field:ffffff','White']];
  /** @type {Array<{ ref(): string; list: HTMLSelectElement; color: HTMLInputElement }>} */
  const sockets=[];
  /** @param {string} port @param {string} title @param {number | null} at @param {string} [normal] */
  function jack(port,title,at,normal=''){
    const ref=()=>at==null?String(d()[port]||normal):P.find(s(),at)?.video?.channel||'';
    /** @param {string} from */
    const cable=from=>run('cable',{...(at==null?{}:{slot:at}),port,from});
    const normalName=at!=null && P.find(s(),at)?.kind==='screen'?'Use channel dial':'Video track';
    const list=select(at==null?inputs:[['',normalName],...inputs],ref(),cable);
    const color=h('input',{type:'color',value:'#ff8438',onchange:()=>cable('field:'+color.value.slice(1))});
    sockets.push({ref,list,color});
    box.append(h('section',{},label('● '+title,list),label('Field',color)));
  }
  if(slot!=null) jack('channel','Channel',slot);
  else for(const t of devices.filter(t=>['projector','screen'].includes(t.kind)))
    jack('channel',W.S88Tabletop.kind(t.kind).title+' '+t.slot,t.slot);
  jack('in','Input',null,'dry');jack('key','Key fill',null,'field:ff8438');
  /** @param {Array<[string, string]>} items */
  const add=items=>{for(const {list} of sockets) for(const [v,n] of items) (Array.from(list.options).find(o=>o.value===v)||list.appendChild(h('option',{value:v}))).textContent=n;};
  const footage=/** @type {{ mine(): Promise<Array<{ id: string; name: string }>> }} */ (W.S88Footage);
  footage.mine().then(l=>add(l.map(q=>['clip:own:'+q.id,q.name]))).catch(()=>{});
  /** @type {Promise<Array<{ file: string; name: string }>>} */ (W.S88L.fetchJSON('photos/index.json')).then(l=>add(l.map(q=>['photo:'+q.file,q.name]))).catch(()=>{});
  const presets=select([['','Choose a preset'],...R.presets.map(([n])=>/** @type {[string, string]} */ ([n,n]))],d().name||'',pName=>{
    if(pName) run('preset',{name:pName});
  });
  const sentence=h('small',{});
  box.append(h('section',{},label('Memory',presets),sentence));
  const footer=h('footer',{});
  /** @type {Array<{ input: HTMLInputElement; socket: HTMLButtonElement; key: string }>} */
  const controls=[];
  /** @param {string} key */
  const target=key=>({track:Math.max(0,P.table(s())),param:'vid.glitch.'+key.toLowerCase(),label:'Glitch '+key});
  /** @param {string} key */
  function patch(key){
    const m=d().moves?.[key],title=(key[0]??'')+key.slice(1).toLowerCase();
    const track=select(trackNames,m?.track??0,change);
    const type=select([['','Off'],['METER','Loudness'],['PITCH','Note'],...Array.from({length:8},(_,i)=>/** @type {[string, string]} */ (['LFO'+(i+1),'LFO '+(i+1)]))],
      m?.by==='LFO'?'LFO'+(m.lfo??1):m?.by||'',change);
    const depth=h('input',{type:'range',min:-100,max:100,value:String(m?.deep??35),onchange:change});
    function change(){
      const by=type.value;
      run('move',by?{key,track:+track.value,deep:+depth.value,...(by.startsWith('LFO')?{by:'LFO',lfo:+by.slice(3)}:{by})}:{key});
    }
    footer.replaceChildren(h('b',{},title),label('Track',track),label('Move with',type),label('Depth',depth),
      button('Automation lane',()=>{W.S88C.exec('auto.add',target(key));box.close();}));
    footer.scrollIntoView({block:'nearest'});
  }
  for(const [groupName,keys] of R.groups){
    const row=h('article',{},h('b',{},groupName));
    for(const key of keys){
      /** @type {string | null} */
      let merge=null;
      const input=h('input',{type:'range',min:0,max:100,step:key==='HOLD'?100:1});
      input.setAttribute('aria-label',key);
      input.oninput=()=>{
        const auto=W.S88App.auto;
        if(auto&&(auto.state.rec||M.transport?.rec)&&W.S88App.playing()) W.S88C.exec('auto.point',{target:target(key),val:+input.value/100},{label:'RECORD AUTOMATION',merge:'auto.rec:'+key});
        else run('set',{key,value:+input.value},merge ||= 'raster'+(++count));
      };
      input.onchange=()=>{merge=null;};
      const socket=button(key,()=>patch(key));
      row.append(h('div',{style:'flex:1 1 120px;display:grid;min-width:0'},socket,input));
      controls.push({input,socket,key});
    }
    box.append(row);
  }
  const flashes=button('Allow rapid flashes',()=>run('flashes',{on:!d().fast}));
  box.append(h('section',{},flashes),footer);
  W.document.body.append(box);box.showModal();
  /** @type {Song | null} */
  let last=null;
  /** @type {number | null} */
  let stamp=null;
  let raf=0;
  function tick(){
    if(!box.open) return;
    if(W.document.hidden){raf=W.requestAnimationFrame(tick);return;}
    if(slot!=null && !P.find(s(),slot)){box.close();return;}
    const song=s(),desk=d(),sec=V.time(),n=Math.floor(sec*25);
    if(last!==song){
      power.setAttribute('aria-pressed',String(!!desk.on));
      flashes.setAttribute('aria-pressed',String(!!desk.fast));
      presets.value=desk.name||'';
      sentence.textContent=R.presets.find(([pName])=>pName===desk.name)?.[1]||'Choose a control to patch it.';
      for(const {ref,list,color} of sockets){
        const v=ref();
        if(!Array.from(list.options).some(o=>o.value===v)) list.append(h('option',{value:v},v));
        list.value=v;if(v.startsWith('field:')) color.value='#'+v.slice(6);
      }
    }
    if(last!==song||stamp!==n){
      /** @param {Promise<unknown>} task */
      const wait=task=>task.then(()=>{stamp=null;},()=>{});
      const values=V.settings(song,sec,wait);
      for(const {key,input,socket} of controls){
        const val=values[key]??0;
        if(!input.matches(':active')) input.value=String(val);
        socket.textContent=(desk.moves?.[key]?'● ':'○ ')+key+' '+Math.round(val);
      }
      const ref=slot==null?'film':V.tuned(slot);
      const wet=!!desk.on && (ref==='glitch'||ref==='film');
      /** @param {string | undefined} k */
      const needsDry=k=>k==='dry'||k==='film';
      if(!wet || needsDry(desk.in||'dry') || needsDry(desk.key))
        V.source(song,ref==='glitch'?'dry':ref,sec,canvas,wait);
      const pending=(ref==='film'||ref==='glitch') && V.master(canvas,sec,{song,panel:true,force:ref==='glitch'})===false;
      last=song;stamp=pending?null:n;
    }
    raf=W.requestAnimationFrame(tick);
  }
  box.onclose=()=>{W.cancelAnimationFrame(raf);box.remove();if(current===box)current=null;};
  tick();
  if(focus!=null && (focus!==2 || sockets.length>2)) sockets[focus===2?0:sockets.length-2+focus]?.list.focus();
}
W.S88PictureBay={open,close:()=>current?.close()};
})(window);
