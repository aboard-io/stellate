// Interactive controls for the SPL sound layout. All edits use the song document.
(() => {
'use strict';
const M = window.S88, catalog = window.S88SplBridge.meta;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const letters = ['A', 'B', 'C', 'D'];
const colors = ['#6cdac1', '#ffba75', '#b6a3ff', '#7fc5ff'];
const modes = ['Off', 'Phase', 'Ring', 'Subtract', 'Excite', 'Fold', 'Follow'];
const tips = ['Disconnect voices', 'Bend the target waveform with the source', 'Multiply the two signals',
  'Cancel part of the target with the source', 'Feed the source into the target', 'Fold the two signals together',
  'Make the target follow the source’s loudness. Negative amounts duck it.'];
const families = [[0, 5, 6, 7], [1, 2, 8, 10], [3, 4, 9, 11]];
const {icon} = window.S88Studio;
const kit=window.S88ModelKit;
const modelOption=m=>['model/'+m.id,m.name,'Models · '+kit.families[m.family][0]];
function el(parent, tag, cls, txt) {
  const n = document.createElement(tag);
  n.className = cls;
  if (txt != null) n.textContent = txt;
  parent.append(n);
  return n;
}
function button(parent, txt, click, active = false, symbol) {
  const b = el(parent, 'button', active ? 'chosen' : '', txt);
  b.type = 'button'; b.onclick = click;
  if (symbol) icon(b, symbol);
  return b;
}
function menu(parent, label, rows, value, change) {
  const s = el(parent,'select','');
  s.setAttribute('aria-label',label); s.title = label;
  const groups = new Map();
  for (const [id, name, cat] of rows) {
    if (cat && !groups.has(cat)) {
      const group = el(s,'optgroup',''); group.label = cat; groups.set(cat, group);
    }
    (groups.get(cat) || s).append(new Option(name, id));
  }
  s.value = String(value);
  s.onchange = () => change(s.value);
  return s;
}
function panel(root, cls, title, symbol) {
  const node = root.querySelector('.n9-' + cls);
  const head = el(node,'header','');
  icon(el(head,'h3','',title),symbol);
  return [node,head];
}
function slider(parent, title, value, min, max, update, format = String, reset = 0) {
  return window.S88Studio.infoSlider(parent,title,value,min,max,update,format,reset);
}
// Draw at device resolution. Gesture coordinates stay normalized across resizes.
function plot(parent, label, draw, gesture) {
  const wrap = el(parent,'div','n9-plot');
  const c = el(wrap,'canvas','');
  const readout = el(wrap,'output','');
  c.title = label; c.setAttribute('aria-label',label);
  const ctx = c.getContext('2d');
  function paint() {
    const w = c.clientWidth, h = c.clientHeight, scale = Math.min(2, devicePixelRatio);
    if (!w || !h) return;
    if (c.width !== Math.round(w*scale) || c.height !== Math.round(h*scale)) {
      c.width = Math.round(w*scale); c.height = Math.round(h*scale);
    }
    ctx.setTransform(scale,0,0,scale,0,0); ctx.clearRect(0,0,w,h);
    ctx.lineWidth = 1; ctx.strokeStyle = '#ffffff0c'; ctx.beginPath();
    for(let i=1;i<8;i++){ctx.moveTo(i*w/8,0);ctx.lineTo(i*w/8,h);}
    for(let i=1;i<4;i++){ctx.moveTo(0,i*h/4);ctx.lineTo(w,i*h/4);}
    ctx.stroke();
    draw(ctx,w,h);
  }
  const resize = new ResizeObserver(paint); resize.observe(c);
  if (gesture) {
    let drag;
    const move = (e, phase) => {
      const r = c.getBoundingClientRect();
      const x = clamp((e.clientX-r.left)/r.width), y = clamp((e.clientY-r.top)/r.height);
      readout.textContent = gesture(x,y,drag,phase) || '';
      paint();
    };
    c.onpointerdown = e => {
      if (e.button || drag) return;
      e.preventDefault(); c.setPointerCapture(e.pointerId);
      drag = { id:e.pointerId }; move(e,'start');
    };
    c.onpointermove = e => { if(drag?.id === e.pointerId) move(e,'move'); };
    c.onlostpointercapture = e => {
      if (drag?.id !== e.pointerId) return;
      gesture(0,0,drag,'end'); drag = null; readout.textContent = ''; paint();
    };
  }
  return paint;
}
function curve(g, points, color, bottom) {
  g.beginPath(); points.forEach(([x,y],i) => i ? g.lineTo(x,y) : g.moveTo(x,y));
  g.lineWidth = 2; g.strokeStyle = color; g.lineJoin = 'round'; g.stroke();
  if(bottom != null) {
    g.lineTo(points.at(-1)[0],bottom); g.lineTo(points[0][0],bottom); g.closePath();
    g.fillStyle = color+'1c'; g.fill();
  }
}
function dot(g,x,y,color,r=6) {
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fillStyle='#131d28';g.fill();
  g.strokeStyle=color;g.lineWidth=2.5;g.stroke();
}
function trace(g,w,h,fn,color,fill) {
  curve(g,Array.from({length:201},(_,i)=>[i*w/200,h*(1-clamp(fn(i/200)))]),color,fill?h:null);
}
function envelope(root, patch, i, host) {
  const [box, head] = panel(root,'envelope','Envelope','env');
  const { state, edit, refresh } = host;
  const filter = !!state.filterEnv;
  const idx = filter ? 4 : i;
  const key = filter ? ['menv'] : ['ops',i,'env'];
  const env = structuredClone((filter ? patch.menv : patch.ops[i]?.env) || M.env(5,300,80,280));
  const multi = env.pts?.length >= 2;
  const color = filter ? colors[1] : colors[i];
  for (const f of [false,true]) button(head,f?'Filter':'Amp',()=>{state.filterEnv=f;refresh();},filter===f);
  const time = ms => Math.log1p(ms/10)/Math.log(3001);
  const ms = t => Math.round(10*Math.expm1(clamp(t)*Math.log(3001)));
  const positions = () => {
    if (multi) {
      const total = env.pts.reduce((v,p)=>v+Math.max(1,p[0]),0);
      let at=0;
      return env.pts.map(p=>[.04+.92*(at+=Math.max(1,p[0]))/total,.92-.83*p[1]/100]);
    }
    const a=.05+.26*time(env.a), d=a+.06+.26*time(env.d), y=.91-.81*env.s/100;
    return [[a,.1],[d,y],[.95-.26*time(env.r),y]];
  };
  plot(box,'Drag attack, decay and sustain, or the release handle', (g,w,h)=>{
    const points=positions().map(([x,y])=>[x*w,y*h]);
    const line=[[.035*w,.91*h],...points];
    if(!multi)line.push([.97*w,.91*h]);
    curve(g,line,color,.92*h);
    points.forEach(([x,y])=>dot(g,x,y,color));
  },(x,y,d,phase)=>{
    if(phase==='end'){refresh();return;}
    if(phase==='start'){
      const distances=positions().map(([u,v])=>Math.hypot(x-u,(y-v)*.45));
      d.i=distances.indexOf(Math.min(...distances));
      d.original=structuredClone(env.pts);return;
    }
    let msg;
    if(multi){
      const total=d.original.reduce((v,p)=>v+Math.max(1,p[0]),0);
      const before=d.original.slice(0,d.i).reduce((v,p)=>v+p[0],0);
      const pt=env.pts[d.i];
      pt[1]=Math.round(100*clamp((.92-y)/.83));
      if(d.i+1<env.pts.length){
        const span=d.original[d.i][0]+d.original[d.i+1][0];
        pt[0]=clamp(Math.round((x-.04)*total/.92-before),Math.max(0,span-30000),Math.min(30000,span));
        env.pts[d.i+1][0]=span-pt[0];
      }
      msg=pt[0]+' ms · '+pt[1]+'%';
    } else if(d.i===0){env.a=Math.min(15000,ms((x-.05)/.26));msg='Attack '+env.a+' ms';}
    else if(d.i===1){env.d=ms((x-positions()[0][0]-.06)/.26);env.s=Math.round(100*clamp((.91-y)/.81));msg=env.d+' ms · '+env.s+'%';}
    else {env.r=ms((.95-x)/.26);msg='Release '+env.r+' ms';}
    edit([[key,structuredClone(env)]],'Shape envelope',true);
    return msg;
  });
  const foot=el(box,'div','n9-foot');
  el(foot,'span','',multi?'Drag breakpoints':'Attack · Decay / sustain · Release');
  button(foot,multi?'ADSR':'Add stages',()=>host.action('snd_env_toggle_mseg','',{env:idx,mode:multi?'adsr':'mseg'}));
}
function filterPanel(root,patch,host) {
  const [box,head]=panel(root,'filter','Filter','filter');
  let cut=patch.cut??110, res=patch.res??10, shape=patch.fshape??64, type=patch.filter||0;
  const sel=menu(head,'Filter type',M.FILTER_LIB.map(([name,group],i)=>[i,name,group]),type,v=>host.edit([['filter',+v]],'Filter type'));
  const paint=plot(box,'Drag horizontally for cutoff and vertically for resonance',(g,w,h)=>{
    trace(g,w,h,window.S88D.filterCurve(type,cut,res,shape),colors[1],true);
    dot(g,8+(w-16)*cut/127,8+(h-16)*(1-res/127),colors[1]);
  },(x,y,d,phase)=>{
    if(phase==='end'){host.refresh();return;}
    if(!type)sel.value=String(type=1);
    cut=Math.round(x*127);res=Math.round((1-y)*127);
    host.edit([['filter',type],['cut',cut],['res',res]],'Sweep filter',true);
    return 'Cutoff '+cut+' · Resonance '+res;
  });
  const foot=el(box,'div','n9-foot');
  slider(foot,'Shape',shape,0,127,(v,q)=>{shape=v;paint();host.edit([['fshape',v]],'Filter shape',q);},String,64);
  slider(foot,'Envelope',patch.fenv||0,-127,127,(v,q)=>host.edit([['fenv',v]],'Filter envelope',q));
}
function motion(root,patch,host) {
  const [box,head]=panel(root,'motion','Wavecube LFO','cube');
  const state=host.state, i=state.motion||0, src=[2,3,12,13][i];
  letters.forEach((name,j)=>button(head,name,()=>{state.motion=j;host.refresh();},i===j));
  const lfos=Array.from({length:4},(_,k)=>M.lfo(patch.lfo?.[k]));
  const l=lfos[i];
  const sets=M.TABLE_ROM.filter(t=>t.frames?.length);
  const write=quiet=>host.edit([['lfo',structuredClone(lfos)]],'LFO '+letters[i],quiet);
  const opts=sets.map(t=>[t.name,t.name,t.cat||'Wavecubes']);
  const chooser=el(box,'div','ds-choice-row');
  menu(chooser,'Wavecube or shape',[...M.LFO_SHAPES.slice(0,13).map((v,j)=>['s'+j,v,'Shapes']),...opts],
    l.shape===13?l.table:'s'+l.shape,v=>{
      if(/^s\d+$/.test(v))l.shape=+v.slice(1);
      else Object.assign(l,{shape:13,table:v,pos:0,posY:0,posZ:0});
      write(false);
    });
  menu(chooser,'Rate sync',M.LFO_DIVS.map((v,j)=>[j,j?v:'Free']),l.div,v=>{l.div=+v;write(false);});
  const set=sets.find(s=>s.name===l.table);
  if(set&&(l.shape===13||M.lfoPlace(l.shape)>=0)){
    window.S88Studio.wavecube(box,{
      set,point:[l.pos,l.posY,l.posZ],live:window.S88Studio.lfoActive(patch,i)?()=>M.lfoPos?.[host.ti]?.[i]:null,
      modulation:l,preview:()=>M.lfoPicture(l,1,256),
      onMove:([pos,posY,posZ])=>{
        Object.assign(l,{shape:13,pos,posY,posZ});write(true);
      },
      onCommit:host.refresh
    });
  }else{
    plot(box,'Modulation shape',(g,w,h)=>{
      const values=M.lfoPicture(l,[6,7,12].includes(l.shape)?5:1,192);
      curve(g,values.map((v,k)=>[k*w/192,h*(.5-v*.39)]),colors[2]);
    });
  }
  const foot=el(box,'div','n9-foot');
  if(l.div)slider(foot,'Delay',l.delay,0,10000,(v,q)=>{l.delay=v;write(q);},v=>v+' ms');
  else slider(foot,'Rate',l.rate,0,127,(v,q)=>{l.rate=v;write(q);},v=>(.02*2**(12*v/127)).toFixed(2)+' Hz',50);
  const routes=structuredClone(patch.mod||[]);
  const route=routes.find(r=>r.src===src && r.dst!=='OFF');
  function setRoute(dst,amt,q){
    const next=routes.slice();
    const index=route?routes.indexOf(route):routes.findIndex(r=>!r.src||r.dst==='OFF');
    if(dst==='OFF')next.splice(index,1);
    else next[index<0?next.length:index]={...route,src,dst,amt,via:route?.via||0};
    host.edit([['mod',next]],'LFO route '+letters[i],q);
  }
  if(!route && routes.length>=M.MAX_ROUTES && routes.every(r=>r.src&&r.dst!=='OFF')){
    el(foot,'span','','All routes in use');return;
  }
  const dests=[...new Set([...M.MOD_DSTS,route?.dst].filter(Boolean))];
  menu(foot,'LFO destination',dests.map(d=>[d,d==='OFF'?'Route to…':d]),route?.dst||'OFF',v=>setRoute(v,route?.amt||25,false));
  if(route)slider(foot,'Depth',route.amt,-100,100,(v,q)=>setRoute(route.dst,v,q));
}
function part(o) {
  const p=o?.type==='BUILT' && o.inst?.parts?.find(d=>d.kind==='ddsp');
  return p ? (p.set||p.params||{}) : null;
}
function nameOf(o) {
  if(!o || o.type==='OFF')return 'Empty';
  const d=part(o);
  if(o.type==='TABLE'&&o.table==='BASICS')return M.GEN.BASICS[Math.round(o.pos*3/127)];
  if(o.type==='VOICE')return M.VOICE_TYPES[o.voiceType]||'Voice';
  if(o.inst?.instrument&&(!d||d.coreA===0&&d.program>=128))return o.inst.instrument.replace(/^(?:N9|NEURON) (Model )?/,'').replace(' (Modeled)','');
  if(d)return d.pcmA>=0?'Sampler':catalog.n9Cores[d.coreA||0]?.name || 'Instrument';
  return o.type==='SAMPLE'?o.sample:o.type==='TABLE'?o.table:M.WAVE_NAMES[o.type]?.[o.wave] || o.type;
}
const active = o => !!o?.type && o.type!=='OFF';
function sources(root,p,idx,host){
  const cube=!!p.material?.length;
  const anchored=cube && p.materialMode>0 && p.materialMode<5;
  const [box,head]=panel(root,'sources',cube?'Corners':'Voices','sound');
  if(p.material?.length)button(head,'Remove cube',()=>{
    host.state.editCorner=false;host.edit([['material',[]],['materialCorners',[]],['materialMix',[]],['materialOrigin',[]],['materialMode',0]],'Remove Material');
  });
  else menu(head,'Voice algorithm',M.ALGOS.map((a,i)=>[i,a.name]),p.algo??11,v=>host.edit([['algo',+v]],'Algorithm'));
  const options=families.flatMap((ids,j)=>ids.map(id=>[id,catalog.n9Cores[id].name,['Acoustic & physical','Electronic','Samples & waves'][j]]));
  letters.forEach((letter,i)=>{
    const o=p.ops[i], on=active(o);
    const row=el(box,'div','n9-source'+(idx===i?' selected':''));
    row.style.setProperty('--ink',colors[i]);
    const pick=()=>{host.state.op=i;host.state.env=i;if(p.material?.length)host.state.editCorner=true;host.refresh();};
    const b=button(row,letter,pick,idx===i);b.title='Edit voice '+letter;
    const quality=cube&&(p.materialMode===5||(anchored&&i>0));
    const list=[['native',on?nameOf(o):'Add voice…'],...(cube?[]:options)];
    list.push(...host.library.models.map(modelOption));
    if(on&&!cube)list.push(['off','Remove voice']);
    menu(row,'Voice '+letter,list,'native',async v=>{
      if(v==='native')return;
      if(v.startsWith('model/')){
        const model=host.library.models.find(m=>m.id===v.slice(6));
        const next=M.op(await model.create());
        if(on){next.level=o.level;next.pan=o.pan;}
        host.state.op=anchored?0:i;host.state.showLinks=false;
        const fields=[[['ops',i],next]];
        if(p.material?.length)fields.push(...Object.entries(kit.replaceCorner(p,i,next)));
        host.edit(fields,'Load '+model.name);
      }else if(v==='off'){
        if(idx===i)host.state.op=Math.max(0,p.ops.findIndex((x,j)=>j!==i&&active(x)));
        host.edit([[['ops',i,'type'],'OFF'],['n9Mat',(p.n9Mat||[]).filter(r=>r[0]!==i&&r[1]!==i)],['n9Input',(p.n9Input||[]).filter(r=>r[1]!==i)]],'Remove voice');
      }else{
        host.state.op=i;host.state.env=i;
        host.state.showLinks=false;
        host.action('snd_n9_set_voice_core',v,{op:i});
      }
    });
    if(quality){
      b.onclick=()=>row.querySelector('select').focus();
      b.title='Choose a quality profile';
      el(row,'small','',anchored?'Qualities only':'Physical profile');
    }else if(on){
      for(const [key,title,lo] of [['level','Level',0],['pan','Pan',-100]]){
        slider(row,title,o[key]??(lo?0:100),lo,100,(v,q)=>host.edit([[['ops',i,key],v]],letter+' '+title,q),String,lo?0:100);
      }
    }else el(row,'small','','Choose a source');
  });
}
// Render an isolated key through the same WASM kernels as playback. Offscreen
// buffers never reach the speakers. Keep only a short normalized trace per slot.
let previewEngine, releasePreview;
const thumbnails=new Map();
async function thumbnail(node,op,color){
  if(!window.S88Web?.offline)return;
  const voice={...op,level:100,pan:0,out:0};
  const key=JSON.stringify(voice);
  let wave=thumbnails.get(key);
  if(!wave){
    await new Promise(resolve=>setTimeout(resolve,80));
    if(!node.isConnected)return;
    clearTimeout(releasePreview);
    releasePreview=setTimeout(()=>{previewEngine=null;},30000);
    const engine=await (previewEngine ||= window.S88Web.offline(48000));
    if(!node.isConnected)return;
    const patch={algo:11,filter:0,ops:[voice,{type:'OFF'},{type:'OFF'},{type:'OFF'}]};
    engine.call('allOff');
    engine.call('setSong',JSON.stringify({v:4,tracks:[{mode:0,patch}],machine:{dac:'CLEAN'}}));
    for(let j=0;j<16;j++)engine.process(128);
    engine.call('noteOn',0,60,100);
    const buf=new Float32Array(4096);
    for(let j=0;j<buf.length;j+=128)buf.set(engine.process(128)[0],j);
    engine.call('allOff');
    let peak=0,at=0;
    buf.forEach((x,i)=>{if(Math.abs(x)>peak){at=i;peak=Math.abs(x);}});
    if(!(peak>1e-6))return;
    const start=clamp(at-192,0,buf.length-512);
    wave=buf.slice(start,start+512).map(x=>x/peak);
    if(thumbnails.size>=64)thumbnails.delete(thumbnails.keys().next().value);
    thumbnails.set(key,wave);
  }
  const c=el(node,'canvas','n9-thumbnail');
  c.width=144;c.height=48;c.title='Isolated voice at C4';
  trace(c.getContext('2d'),144,48,x=>.5+.46*wave[Math.round(x*511)],color);
}
// The status packet is the only clock. Leave the signal path visible at rest.
function playerView(parent,host,role,path){
  const canvas=el(parent,'canvas','n9-player-view');
  const g=canvas.getContext('2d');
  canvas.setAttribute('role','img');
  const teal='#087e73', amber='#aa5717', ink='#253b47', edge='#a9bbc1';
  let previous, lastWidth=-1;
  const draw=()=>{
    if(!canvas.isConnected)return;
    const state=M.status?.performance?.[host.ti];
    if(path){
      path.style.display=state?'none':'';
      canvas.style.display=state?'block':'none';
      if(!state){previous=null;return;}
    }
    const w=canvas.clientWidth;
    if(!w || (state===previous && w===lastWidth))return;
    previous=state;lastWidth=w;
    const h=44;
    canvas.width=w*2;canvas.height=h*2;g.scale(2,2);
    g.fillStyle='#eaf1ef';g.fillRect(0,0,w,h);
    const line=(x,y,u,v,color=edge,size=1)=>{
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=size;g.stroke();
    };
    const dot=(x,y,r,color)=>{
      g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    };
    const label=(txt,x,y,color=ink)=>{
      g.font='600 11px system-ui';g.fillStyle=color;g.fillText(txt,x,y);
    };
    const contacts=state?.contacts||[];
    const x=86, span=w-x-13;
    let title;
    if(role==='PIANO'){
      title='Hand positions';
      label('Left',9,17,teal);label('Right',9,34,amber);
      const keys=contacts.map(c=>c[0]), lo=Math.min(...keys),hi=Math.max(...keys);
      const range=Math.max(24,hi-lo+4),center=(hi+lo)/2,step=span/range;
      for(let k=Math.floor(center-range/2);k<=center+range/2;k++){
        const px=x+(k-center+range/2)*step;
        g.fillStyle=[1,3,6,8,10].includes(k%12)?'#9cafb7':'#fff';
        g.fillRect(px,5,step-1,32);
      }
      for(const [key,hand,finger] of contacts){
        const px=x+(key-center+range/2+.5)*step;
        const color=hand?amber:teal;
        const y=hand?29:13;
        dot(px,y,5,finger<0?ink:color);
        if(finger>=0)for(let j=0;j<5;j++)dot(px+(j-2)*4,hand?39:4,j===finger?2:1,j===finger?color:edge);
      }
    }else if(role==='GUITAR'){
      title='String and fret positions';
      label('Fretboard',9,26);
      const count=Math.max(12,...contacts.map(c=>c[4]));
      const at=f=>x+span*(1-2**(-f/12))/(1-2**(-count/12));
      for(let i=0;i<=count;i++)line(at(i),6,at(i),38,i?edge:ink,i?1:3);
      for(let j=0;j<6;j++)line(x,7+j*6,x+span,7+j*6,edge,1+j*.15);
      for(const [,,,course,fret] of contacts){
        if(course<0||fret<0)continue;
        dot(fret?at(fret-.45):x-7,37-course*6,4,fret?teal:amber);
      }
    }else{
      const organ=role==='organ'||role==='freeReed';
      const bow=role==='bowed'||role==='material'||role==='strings';
      title=bow?'Bow travel':organ?'Wind pressure':'Breath remaining';
      const bar=(name,y,value,color)=>{
        label(name,9,y+4);
        line(x,y,x+span,y,edge,4);
        if(value!=null){
          line(x,y,x+span*value,y,color,4);
          dot(x+span*value,y,4,color);
        }
      };
      if(bow)bar('Bow',12,state?.bow,teal);
      else if(organ)bar('Pressure',12,state?.pressure,teal);
      else bar('Breath',12,state?.air,teal);
      if(role==='material')bar('Breath',32,state?.air,amber);
      else bar('Accent',32,state?.phrase==null?null:.5+.5*state.phrase,amber);
    }
    canvas.title=title;
    canvas.setAttribute('aria-label',title+(state?' · '+contacts.length+' held':' · idle'));
  };
  const timer=setInterval(()=>canvas.isConnected?draw():clearInterval(timer),66);
  draw();
}
function playerControl(parent,p,host,role){
  const tips={
    PIANO:'Lighter high keys and a softer return to nearby keys.',
    GUITAR:'Let strings ring across the hand. Hear shifts and finger lifts.',
    bowed:'Carry a stroke through a slur. Reverse direction on a fresh attack.',
    organ:'More open pipes draw down the shared air supply.',
    material:'Bow travel and breath follow the phrase.',
    freeReed:'Keep pressure across notes and recover during rests.'
  };
  const text=tips[role]||'Carry breath across notes and recover during rests.';
  const label=role==='organ'?'Wind chest':'Player';
  const node=slider(parent,label,p.player??0,0,100,(v,q)=>host.edit([['player',v]],label,q),
    v=>v===0?'Off':v<35?'Subtle':v<72?'Natural':'Strong',0);
  node.title=text+' Drag fully left for direct control. Drawn lanes take priority.';
  node.setAttribute('aria-description',node.title);
  const texture={PIANO:'Hammer grain',GUITAR:'Fingers',bowed:'Rosin',doubleReed:'Key noise',WIND:'Key noise'}[role];
  if(texture && p.ops[host.state.op]?.type!=='BUILT'){
    slider(parent,texture,p.handling??50,0,100,(v,q)=>host.edit([['handling',v]],texture,q),
      v=>!v?'Off':v<35?'Soft':v<70?'Natural':'Close',50).title=role==='PIANO'?'Bring out felt contact and soundboard attack on the upper keys. Takes effect on the next strike.':'Contact noise from the player. Pull left to keep the gesture quiet.';
  }
  if(role==='PIANO')
    slider(parent,'Open strings',p.sympathy??0,0,100,(v,q)=>host.edit([['sympathy',v]],'Open strings',q)).title='How much the open strings ring together under the sustain pedal.';
}
// One pair per physical patch. The map uses the same player-facing axes as Capture.h.
function captureView(root,p,host){
  const [box,head]=panel(root,'links','Capture','sound');
  const grand=p.ops.some(o=>o.type==='PIANO');
  const mic={micLX:27,micLY:62,micRX:73,micRY:62,micHeight:32,micPattern:1,...p};
  const bypass=button(head,'Direct',()=>host.edit([['micPair',0]],'Direct sound'),!p.micPair);
  const pair=button(head,'Stereo',()=>host.edit([['micPair',1]],'Stereo mics'),!!p.micPair);
  function write(values,quiet){
    Object.assign(mic,values);
    bypass.classList.remove('chosen');pair.classList.add('chosen');
    host.edit([['micPair',1],...Object.entries(values)],'Mic placement',quiet);
  }
  const frame=el(box,'div','n9-capture');
  const map=el(frame,'div','n9-mic-map');
  const surface=el(map,'canvas','');
  surface.width=840;surface.height=390;
  const g=surface.getContext('2d');
  g.scale(2,2);
  g.fillStyle='#d9b371';g.strokeStyle='#625039';g.lineWidth=4;
  g.beginPath();
  if(grand){
    g.moveTo(13,165);g.lineTo(13,38);g.quadraticCurveTo(15,-15,147,16);
    g.bezierCurveTo(246,36,153,86,360,80);g.quadraticCurveTo(405,79,405,117);g.lineTo(405,165);
  }else g.ellipse(210,98,135,87,0,0,Math.PI*2);
  g.closePath();g.fill();g.stroke();
  g.save();g.clip();
  for(let x=18;x<405;x+=6){
    g.strokeStyle=x<145?'#996439':'#856a49';g.lineWidth=x<145?2:1;
    g.beginPath();g.moveTo(x,165);g.lineTo(x+(grand&&x<145?50:0),0);g.stroke();
  }
  g.strokeStyle='#775031';g.lineWidth=8;g.beginPath();
  g.moveTo(grand?68:110,41);g.lineTo(grand?350:310,grand?107:41);g.stroke();
  g.fillStyle='#534035';g.fillRect(10,153,400,10);g.restore();
  if(grand){
    for(let i=0;i<49;i++){
      g.fillStyle='#fff9eb';g.fillRect(14+i*8,167,7,24);
      if([1,2,4,5,6].includes(i%7)){g.fillStyle='#363434';g.fillRect(12+i*8,167,4,14);}
    }
  }
  const pins=[];
  function paint(){
    for(const [b,x,y] of pins){
      b.style.left=mic[x]+'%';b.style.top=mic[y]+'%';
      b.style.setProperty('--reach',(6+mic.micHeight*.18)+'px');
      b.setAttribute('aria-description',(mic[x]<40?'Left':mic[x]>60?'Right':'Centre')+
        (mic[y]<40?' · far':mic[y]>60?' · near':' · middle')+'. Move with arrow keys.');
    }
  }
  for(const side of ['L','R']){
    const x='mic'+side+'X',y='mic'+side+'Y';
    const b=button(map,side,()=>{});
    b.className='n9-mic';b.setAttribute('aria-label',(side==='L'?'Left':'Right')+' microphone');
    pins.push([b,x,y]);
    const move=(a,c)=>{write({[x]:clamp(Math.round(a),0,100),[y]:clamp(Math.round(c),0,100)},true);paint();};
    b.onpointerdown=e=>{e.preventDefault();b.focus();b.setPointerCapture(e.pointerId);};
    b.onpointermove=e=>{
      if(!b.hasPointerCapture(e.pointerId))return;
      const rect=map.getBoundingClientRect();
      move(100*(e.clientX-rect.left)/rect.width,100*(e.clientY-rect.top)/rect.height);
    };
    b.onkeydown=e=>{
      const step=e.shiftKey?10:2;
      const dir={ArrowUp:[0,-step],ArrowDown:[0,step],ArrowLeft:[-step,0],ArrowRight:[step,0]}[e.key];
      if(dir){e.preventDefault();e.stopPropagation();move(mic[x]+dir[0],mic[y]+dir[1]);}
    };
  }
  paint();
  const foot=el(box,'div','n9-foot');
  slider(foot,'Height',mic.micHeight,0,100,(v,q)=>{write({micHeight:v},q);paint();},
    v=>v<25?'Close':v<65?'Natural':'High',32);
  menu(foot,'Pickup pattern',[[0,'Omni'],[1,'Cardioid'],[2,'Figure eight']],mic.micPattern,v=>write({micPattern:+v}));
  button(foot,'Swap',()=>write({micLX:mic.micRX,micLY:mic.micRY,micRX:mic.micLX,micRY:mic.micLY}));
  button(foot,'Reset',()=>write({micLX:27,micLY:62,micRX:73,micRY:62,micHeight:32,micPattern:1}));
  el(box,'small','n9-playing-tip',grand?'Drag toward the keys for hammer detail or toward the tail for more soundboard.':'Drag toward the near edge for contact or the far edge for body.');
}

function connections(root,p,idx,host) {
  const state=host.state;
  const op=p.ops[idx], graph=part(op);
  const table=op?.type==='TABLE';
  const cube=table||graph?.coreA===11||graph?.coreB===11;
  const family=op&&kit.describe(op);
  if(family&&!cube&&!state.showLinks){
    const [box,head]=panel(root,'links',nameOf(op),'sound');
    button(head,'Interaction',()=>{state.showLinks=true;host.refresh();},false,'links');
    const path=el(box,'div','ds-model-path');
    const [,driver,body,output]=kit.families[family];
    for(const [label,title] of [['Excitation',driver],['Resonator',body],['Output',output]]){
      const step=el(path,'div','');
      el(step,'small','',label);el(step,'strong','',title);
    }
    const free=letters.findIndex((_,i)=>!active(p.ops[i]));
    if(free>=0){
      const rows=kit.related(family,host.library.models);
      menu(box,'Layer related model',[['','Layer by shared mechanism…'],...rows],'',async id=>{
        if(!id)return;
        const model=host.library.models.find(m=>m.id===id);
        const next=M.op(await model.create());
        if(!box.isConnected||active(p.ops[free]))return;
        state.op=state.env=free;
        host.edit([[['ops',free],next]],'Layer '+model.name);
      });
    }
    const controls=el(box,'div','ds-parameters');
    const role=kit.role(op);
    if(role && host.song.tracks[host.ti].mode!==3){
      playerView(box,host,role,path);
      path.after(box.lastElementChild);
      playerControl(controls,p,host,role);
      const help=el(box,'small','n9-playing-tip',controls.firstElementChild.title);
      help.setAttribute('aria-hidden','true');
    }
    let fields=M.kindFields(op);
    if(family==='VOICE')fields=[['effort','Effort'],['breath','Breath'],['vowel','Vowel'],['diction','Diction'],['growl','Growl'],['singRing','Ring']];
    if(graph){
      const labels=family==='plate'?['Strike','Open','Stick','Brightness','Room']:family==='head'?['Strike','Wires','Decay','Stick','Brightness','Room']:null;
      fields=fields.filter(([key])=>key!=='pos'&&!(family==='plate'&&key==='posZ'));
      if(labels)fields=fields.map(([key],i)=>[key,labels[i]]);
    }
    for(const [key,label,tip] of fields){
      const lo=key==='vowel'?-100:0,hi=key.startsWith('pos')?127:100;
      const knob=slider(controls,label,op[key]??0,lo,hi,(value,q)=>host.edit([[['ops',idx,key],value]],letters[idx]+' '+label,q),String,M.op({type:op.type})[key]??0);
      if(tip)knob.title=tip;
    }
    return;
  }
  const exploring=cube&&!state.showLinks;
  const [box,head]=panel(root,'links',exploring?'Wavecube · '+letters[idx]:'Interaction',exploring?'cube':'links');
  if(family&&!cube)button(head,'Model',()=>{state.showLinks=false;host.refresh();},false,'sound');
  if(cube)button(head,exploring?'Interaction':'Wavecube',()=>{state.showLinks=!state.showLinks;host.refresh();},false,exploring?'links':'cube');
  if(exploring){
    const sets=M.TABLE_ROM;
    const set=table?sets.find(t=>t.name===op.table):sets[graph.cubeIdx??0];
    const bank=sets.map((t,i)=>[i,t.name,t.dims[2]>1?'3D sets':t.cat]);
    if(!set)bank.unshift([-1,op.table||'Choose a set']);
    menu(head,'Voice wave set',bank,sets.indexOf(set),v=>{
      if(+v<0)return;
      if(table)host.edit([[['ops',idx,'table'],sets[+v].name]],'Wave set');
      else{
        const inst=structuredClone(op.inst);
        const part=inst.parts.find(d=>d.kind==='ddsp');
        part.set={...(part.set||part.params),cubeIdx:+v};
        host.edit([[['ops',idx,'inst'],inst]],'Wave set');
      }
    });
    if(set){
      const fields=table?['pos','posY','posZ']:['posY','posZ','damp'];
      const scale=table?127:100;
      window.S88Studio.wavecube(box,{
        set,point:[op[fields[0]]??0,op[fields[1]]??0,(op[fields[2]]??0)*127/scale],
        onMove:xyz=>host.edit(fields.flatMap((key,k)=>set.dims[k]>1?[[['ops',idx,key],xyz[k]*(k===2?scale/127:1)]]:[]),'Wavecube '+letters[idx],true),
        onCommit:host.refresh
      });
    }
    return;
  }
  const links=structuredClone(p.n9Mat||[]);
  const ids=letters.map((_,i)=>i).filter(i=>active(p.ops[i]));
  const feeds=structuredClone(p.n9Input||[]);
  const pairs=[];
  const addPair=(a,b,name,group,rows)=>{
    const used=rows.some(r=>r[0]===a && r[1]===b);
    const key=group==='Tracks'?'t'+a:a;
    pairs.push([key+':'+b,name+' → '+letters[b]+(used?' •':''),group]);
  };
  for(const a of ids)for(const b of ids)if(a!==b)addPair(a,b,letters[a],'Voices',links);
  host.song.tracks.forEach((track,i)=>{
    if(i!==host.ti)for(const b of ids)addPair(i,b,track.name||'Track '+(i+1),'Tracks',feeds);
  });
  const selected=pairs.find(([key])=>key===state.link?.join(':')) ||
    pairs.find(([,name])=>name.endsWith(' •')) || pairs.find(([key])=>key.startsWith(idx+':')) || pairs[0];
  function decode(key){
    const [a,b]=key.split(':');
    return [a.startsWith('t')?a:+a,+b];
  }
  let [from,to]=selected?decode(selected[0]):[];
  const external=()=>typeof from==='string';
  const current=()=>external()?feeds.find(r=>r[0]===+from.slice(1)&&r[1]===to):links.find(r=>r[0]===from&&r[1]===to);
  const save=(mode,amt,q=false)=>{
    const track=external();
    const src=track?+from.slice(1):from;
    const rows=track?feeds.filter(r=>r[1]!==to):links.filter(r=>r[0]!==src||r[1]!==to);
    if(mode && amt)rows.push([src,to,mode,amt]);
    host.edit([[track?'n9Input':'n9Mat',rows]],'Connect '+(track?host.song.tracks[src].name:letters[src])+' to '+letters[to],q);
  };
  const scope=el(head,'canvas','n9-scope');scope.width=300;scope.height=56;scope.title='Live master output';
  const ctx=scope.getContext('2d');
  function meter(){
    if(!scope.isConnected)return;
    const wave=window.S88Web?.masterScope?.();
    ctx.clearRect(0,0,300,56);
    trace(ctx,300,56,x=>.5+(wave?.[Math.floor(x*(wave.length-1))]||0)*.6,colors[0]);
    requestAnimationFrame(meter);
  }
  meter();
  const stage=el(box,'div','n9-stage');
  const canvas=el(stage,'canvas','');
  canvas.title='Dashed arrows show the voice algorithm. Solid arrows show added connections.';
  const pos=[[.19,.26],[.81,.26],[.19,.74],[.81,.74]];
  let cable=null;
  function draw(){
    const w=stage.clientWidth,h=stage.clientHeight;
    canvas.width=w*2;canvas.height=h*2;
    const g=canvas.getContext('2d');g.scale(2,2);
    const algo=M.ALGOS[p.algo??11];
    const fixed=algo?.mods.flatMap((row,b)=>row.map(a=>[a,b,0,0]))||[];
    for(const [a,b,mode,amt] of [...fixed,...links]){
      if(!ids.includes(a)||!ids.includes(b))continue;
      const x=pos[a][0]*w,y=pos[a][1]*h,u=pos[b][0]*w,v=pos[b][1]*h;
      const dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
      const bend=!mode?0:dx===0?Math.min(w*.17,90):20;
      const mx=(x+u)/2-dy/len*bend,my=(y+v)/2+dx/len*bend;
      g.setLineDash(mode?[]:[4,4]);
      g.strokeStyle=mode?colors[a]:'#94a7bd';g.lineWidth=1+3*Math.abs(amt)/100;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(2*mx-(x+u)/2,2*my-(y+v)/2,u,v);g.stroke();
      g.setLineDash([]);
      g.save();g.translate(mx,my);g.rotate(Math.atan2(dy,dx));g.fillStyle=g.strokeStyle;
      g.beginPath();g.moveTo(7,0);g.lineTo(-5,-6);g.lineTo(-5,6);g.fill();g.restore();
    }
    g.textAlign='center';g.font='bold 12px system-ui';
    for(const [a,b,mode] of feeds){
      if(!ids.includes(b)||!host.song.tracks[a])continue;
      const x=pos[b][0]*w,y=pos[b][1]*h;
      g.fillStyle=host.trackCol(a);
      g.fillText(host.song.tracks[a].name+' → '+modes[mode],x,y+(b<2?33:-25),w*.32);
    }
    if(cable)curve(g,[[pos[cable.i][0]*w,pos[cable.i][1]*h],[cable.x,cable.y]],colors[cable.i]);
  }
  new ResizeObserver(draw).observe(stage);
  function connect(a,b){
    if(a===b||!ids.includes(a)||!ids.includes(b))return;
    state.link=[a,b];from=a;to=b;
    if(!current())save(1,18);else host.refresh();
  }
  letters.forEach((letter,i)=>{
    const on=ids.includes(i);
    const node=button(stage,letter+'  '+(on?nameOf(p.ops[i]):'＋'),()=>{
      if(!on){host.state.op=i;const picker=root.querySelectorAll('.n9-source select')[i];picker.focus();picker.showPicker?.();return;}
      if(state.start!=null && state.start!==i){const a=state.start;state.start=null;connect(a,i);return;}
      state.start=state.start===i?null:i;
      stage.querySelectorAll('button').forEach((n,j)=>n.classList.toggle('chosen',state.start===j));
    });
    node.title=on?'Drag or tap two voices to connect':'Choose a source in Voices';
    node.style.cssText='--ink:'+colors[i]+';left:'+pos[i][0]*100+'%;top:'+pos[i][1]*100+'%';
    if(!on){node.classList.add('empty');return;}
    thumbnail(node,p.ops[i],colors[i]).catch(()=>{previewEngine=null;});
    node.onpointerdown=e=>{
      node.setPointerCapture(e.pointerId);
      node.onpointermove=m=>{
        const r=stage.getBoundingClientRect();cable={i,x:m.clientX-r.left,y:m.clientY-r.top};draw();
      };
      node.onlostpointercapture=()=>{
        node.onpointermove=null;
        if(!cable)return;
        const {x,y}=cable;cable=null;draw();
        const b=pos.findIndex(([u,v])=>Math.abs(x-u*stage.clientWidth)<node.offsetWidth/2 && Math.abs(y-v*stage.clientHeight)<22);
        if(b!==i && ids.includes(b)){state.start=null;node.onclick=null;connect(i,b);}
      };
    };
  });
  const foot=el(box,'div','n9-foot');
  if(!selected){el(foot,'span','','Add a voice to connect.');return;}
  menu(foot,'Signal direction',pairs,selected[0],v=>{state.link=decode(v);host.refresh();});
  const link=current();
  const mode=menu(foot,'Interaction',modes.map((name,i)=>[i,name]),link?.[2]||0,v=>save(+v,link?.[3]||20));
  mode.title=tips[link?.[2]||0];
  if(link)slider(foot,'Amount',link[3],-100,100,(v,q)=>{link[3]=v;draw();save(link[2],v,q);});
  else el(foot,'span','','Drag voices or pick a track.');
}
function materialView(root,p,host){
  const [box,head]=panel(root,'links','Instrument Wavecube','cube');
  box.classList.add('material');
  const state=host.state;
  let held=false, observer;
  function end(){
    if(!held)return;
    held=false;
    observer.disconnect();
    window.removeEventListener('blur',end);
    M.noteOff(host.ti,60);
  }
  function begin(){
    if(held||M.transport?.playing||state.autoHear===false)return;
    M.start();M.flush();M.noteOn(host.ti,60,100);held=true;
    window.addEventListener('blur',end);
    observer=new MutationObserver(()=>{if(!box.isConnected)end();});
    observer.observe(root.parentNode,{childList:true});
  }
  if(window.S88Web?.offline)window.S88Studio.fitControl(head,
    async()=>Promise.all(host.library.models.map(async m=>({name:m.name,family:kit.families[m.family][0],op:M.op(await m.create())}))),
    ()=>window.S88Web.offline(48000),
    fit=>{
      state.op=0;state.showLinks=false;
      host.edit([['ops',fit.ops],...Object.entries(kit.makeCube(fit.ops,fit.material)),['n9Mat',[]],['n9Input',[]],['algo',11]],'Fit Material');
    },host.library.models.map(m=>kit.families[m.family][0]));
  button(head,'Hear drag',()=>{state.autoHear=state.autoHear===false;host.refresh();},state.autoHear!==false,'play');
  const grid=root.querySelector('.n9-grid');
  for(const sel of ['.n9-filter','.n9-envelope','.n9-motion'])grid.querySelector(sel).remove();
  const controls=el(grid,'section','n9-body');
  playerView(box,host,p.materialMix?.[14]?'strings':'material');
  window.S88Studio.material(box,controls,{
    scope:()=>window.S88Web?.masterScope?.(),
    values:p.material,mix:p.materialMix,operation:p.materialMode??0,
    mode:next=>{state.op=0;host.edit(Object.entries(next),'Material operation');},
    ops:p.ops,corners:p.materialCorners,names:p.ops.map(nameOf),colors,el,menu,begin,end,
    change:(fields,q)=>host.edit(fields,'Material '+fields[0][0][1],q)
  });
}
function mount(root,host){
  const {song,ti,pad,state,trackCol,presets}=host;
  const tr=song.tracks[ti], drums=tr.mode===3;
  const p=drums?tr.kit?.[pad]:tr.patch;
  const nav=root.querySelector('.n9-tracks');
  song.tracks.forEach((t,i)=>{
    const b=button(nav,t.name||'Untitled',()=>host.select(i),i===ti);
    b.style.setProperty('--ink',trackCol(i));b.title=t.name;
    b.setAttribute('aria-pressed',String(i===ti));
  });
  const bar=root.querySelector('.n9-toolbar');
  el(bar,'strong','','Neural9');
  el(bar,'h2','',p?.name||tr.name);
  if(!p || tr.mode===4){
    root.querySelector('.n9-grid').replaceChildren();
    el(bar,'span','','Choose an instrument or drum track.');return;
  }
  host.library=kit.build(catalog,window.S88SplBridge.neural9Instrument);
  const options=[['',drums?'Load kit…':'Load sound…']];
  if(drums)for(const item of kit.kits)options.push(['model/'+item.name,item.name,'Modeled kits']);
  else{
    options.push(['model/material','Material · Instrument Wavecube','Neural9'],['model/stringMaterial','Material · Strings','Neural9']);
    options.push(...host.library.models.filter(m=>m.family!=='classic'&&m.family!=='plate'&&(!m.id.startsWith('ad_'))).map(modelOption));
    options.push(['model/great','Great · Pipe organ','Models · Organs']);
  }
  if(!drums)catalog.n9SoundPresets.forEach((v,i)=>options.push(['n'+i,v.name,'Neural9 · '+v.cat.replace('★ ','')]));
  const bank=drums?presets.kits:presets.patches;
  bank?.forEach((v,i)=>{
    // Grand Piano 3 already appears in the model picker.
    if(v.retired || (!drums && v.patch?.ops?.[0]?.type==='PIANO'))return;
    options.push(['p'+i,v.name,drums?v.group:v.cat+' · '+v.group]);
  });
  menu(bar,'Load sound',options,'',async v=>{
    state.link=null;state.start=null;state.op=0;state.showLinks=false;state.editCorner=false;
    if(v.startsWith('model/'))host.preset(await host.library.preset(v.slice(6)));
    if(v[0]==='n')host.action('snd_n9_load_sound_preset',v.slice(1));
    if(v[0]==='p')host.preset(bank[+v.slice(1)]);
  });
  const material=!drums&&p.material?.length===kit.material.length;
  if(material&&p.materialMode!==5)button(bar,state.editCorner?'Wavecube':p.materialMode?'Edit A':'Edit voices',()=>{
    state.editCorner=!state.editCorner;host.refresh();
  },false,state.editCorner?'cube':'edit');
  else if(!material&&!drums&&p.ops.every(active)&&p.algo===11)
    button(bar,'Make cube',()=>{state.editCorner=false;host.edit(Object.entries(kit.makeCube(p.ops)),'Enable Material');},false,'cube');
  if(material && !state.editCorner)playerControl(bar,p,host,'material');
  const capture=p.ops.some(o=>['PIANO','PHYS','GUITAR','STRUCK','WIND','BRASS','BUILT'].includes(o.type));
  if(capture)button(bar,state.capture?'Back to model':'Capture',()=>{
    state.capture=!state.capture;host.refresh();
  },!!state.capture);
  button(bar,'Audition',host.audition,true,'play');
  if(drums)tr.kit.slice(0,16).forEach((k,i)=>button(root.querySelector('.n9-pads'),k.name||'Pad',()=>{
    state.op=0;state.link=null;host.action('snd_select_pad',i,{pad:i});
  },pad===i));
  if(!active(p.ops[state.op]))state.op=Math.max(0,p.ops.findIndex(active));
  const i=state.op;
  sources(root,p,i,host);
  if(capture&&state.capture){
    captureView(root,p,host);envelope(root,p,i,host);filterPanel(root,p,host);motion(root,p,host);return;
  }
  if(material&&!state.editCorner){materialView(root,p,host);return;}
  connections(root,p,i,host);envelope(root,p,i,host);filterPanel(root,p,host);motion(root,p,host);
}
window.S88Neural9={mount};
})();
