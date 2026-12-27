// Song time and media belong here. Signal processing has no clock or canvas.
(function (root) {
'use strict';
const M=root.S88, Patch=root.S88VideoPatch, Signal=root.S88Signal, NS=root.S88NewSchool;
const cache=new Map(), busy=new Set(), paths=new Map();
let gpu;
let waiting=new Set();
function clear() {
  cache.clear(); paths.clear(); gpu?.clear();
}
function invalidate() {
  clear(); revision++;
  root.dispatchEvent?.(new Event('video-picture'));
}
let song,map,w,h,scratch,expiry,revision=0,project,pinned=0;
function idle() {
  clearTimeout(expiry);
  expiry=setTimeout(()=>{ if (!pinned) release(); },3500);
}
function panelClosed() {
  unseen(liveSlot);
  if(!pinned && waiting.size) return release();
  if(!pinned) clear();
  idle();
}
function release() {
  unseen(liveSlot);
  if(pinned) return;
  clearTimeout(expiry);
  clear(); waiting=new Set(); gpu?.sleep();
  if (scratch) scratch.width=0;
  song=map=scratch=project=null;
  root.S88VideoListen.drop();
}
let listening=false;
function begin(s=M.song) {
  if(!listening && root.document) {
    listening=true;
    root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden) release();else invalidate();});
  }
  gpu=root.S88SynthGPU?.shared();
  const width=gpu?(root.innerWidth<600?384:512):(root.innerWidth<600?160:256);
  if (s!==song || w!==width) {
    clear(); waiting=new Set(); project=null;
    song=s; map=M.tempoMap(song); w=width; h=w*9/16;
  }
  idle();
}
const barAt=sec=>map?map.step(sec)/16:sec*(song.bpm||120)/240;
const secs=bar=>map?map.at(bar*16):bar*240/(song.bpm||120);
function now() {
  begin();
  const step=M.heardSteps();
  return Signal.clock(secs(step/16));
}
function sheet() {
  const c=root.document.createElement('canvas');
  c.width=w; c.height=h;
  return c;
}
function paint(canvas,bytes,width=w,height=h) {
  if (canvas.width!==width || canvas.height!==height) { canvas.width=width; canvas.height=height; }
  const g=canvas.getContext('2d'), im=g.createImageData(width,height);
  for (let i=0,k=0;i<bytes.length;i+=3,k+=4) {
    im.data[k]=bytes[i]; im.data[k+1]=bytes[i+1]; im.data[k+2]=bytes[i+2]; im.data[k+3]=255;
  }
  g.putImageData(im,0,0);
}
function remember(key,make) {
  if (cache.has(key)) {
    const hit=cache.get(key);cache.delete(key);cache.set(key,hit);
    return hit;
  }
  const result=make();
  while (cache.size>=(key.endsWith('/Out')?16:4)) cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result;
}
function settings(t,n,wait) {
  const p=t.kind==='scope'?{set:root.S88Bench.settings(t)}:Patch.patch(t), set=p.set, cv=NS.clock(song,barAt(n/25)), room=Patch.table(song);
  for (const [slot,key,line] of song.tracks[room].host.state.gestures||[]) {
    if (slot!==t.slot || !Object.hasOwn(set,key) || !Array.isArray(line) || !line.length || line.length%2) continue;
    const at=cv.bar*16%((song.tracks[room].host.state.bars||4)*16);
    let k=2;
    while (k<line.length && at>=line[k]) k+=2;
    const f=Math.max(0,(at-line[k-2])/(line[k]-line[k-2]||1));
    const value=k===line.length?line[k-1]:line[k-1]+(line[k+1]-line[k-1])*f;
    if(Number.isFinite(value)) set[key]=Math.min(100,Math.max(0,value));
  }
  if(t.kind==='scope') return p;
  const prefix='vid.synth.'+t.slot+'.';
  for (const lane of song.automation||[]) {
    if(!root.S88Automation.on(lane) || !String(lane.target.param).startsWith(prefix)) continue;
    const key=lane.target.param.slice(prefix.length).toUpperCase();
    if (!Object.hasOwn(set,key)) continue;
    const v=root.S88Automation.place(lane,cv.bar,set[key]/100);
    if(Number.isFinite(v)) set[key]=v*100;
  }
  for (const [key,move] of Object.entries(p.moves||{})) {
    const track=move.track===-1?room:move.track;
    if(track!=null && !song.tracks[track]) continue;
    let scale;
    if (move.by==='SLOW'||move.by==='SECOND') {
      const hz=.016*2**((set[move.by]??25)/16);
      scale=Math.sin(2*Math.PI*hz*n/25);
    } else if (move.by==='PITCH') scale=(cv.read(track)[0]?.pitch||0)/127;
    else if (move.by==='LEVEL' || move.by==='METER')
      scale=root.S88VideoListen.read(song,n,move.by==='LEVEL'?-1:track,wait)?.level||0;
    else scale=NS.sense({...move,track},cv,0);
    set[key]=Math.min(100,Math.max(0,set[key]+(scale||0)*move.deep));
  }
  return p;
}
function input(p,n,wait,monitor=false) {
  const mode=Math.round(p.set.SOURCE/20);
  if (!mode) return null;
  if(mode===1 && /^scope:/.test(p.clip)) {
    const slot=+p.clip.slice(6);
    return Patch.find(song,slot)?.kind==='scope'?picture(slot,n,wait)?.stages.Out:null;
  }
  const sec=n/25, engine=root.S88VideoEngine;
  scratch ||= sheet();
  if (scratch.width!==w) { scratch.width=w; scratch.height=h; }
  const g=scratch.getContext('2d',{willReadFrequently:true});
  g.fillStyle='black'; g.fillRect(0,0,w,h);
  if (mode===5) {
    g.font='900 '+Math.floor(h*.53)+'px sans-serif';
    g.fillStyle='white'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText(p.text||root.S88VideoScore.words.message,w/2,h/2,w*.92);
  } else if (mode===4) {
    const a=root.S88VideoListen.read(song,n,-1,wait)?.line;
    g.strokeStyle='#ceffcf'; g.lineWidth=2; g.beginPath();
    if (a) a.forEach((v,i)=>g.lineTo(w*i/a.length,h*(.5-.47*v)));
    g.stroke();
  } else if (mode===3) {
    const image=engine.getPhoto(p.photo||'the-moon.png');
    if (image?.naturalWidth) g.drawImage(image,0,0,w,h);
    else if (image && !image.complete) wait(image.decode().catch(()=>{}));
  } else if (mode===2) {
    if (!root.S88Video && root.S88Surface?.page?.g?.X) {
      wait(root.S88Surface.page.g.X.videoReady());
      return new Uint8ClampedArray(w*h*3);
    }
    project ||= {};
    const bus=monitor?'whole':'send';
    if (!project[bus]) {
      project[bus]=engine.filmProject(song);
      // Take the film before any synth returns. The desk has its own bounded feedback.
      if (!monitor) for (const sc of project[bus]?.scenes||[]) {
        sc.objects=(sc.objects||[]).filter(o=>!/^synth:/.test(o.clip));
        for (const o of sc.objects) if (Array.isArray(o.fx))
          o.fx=o.fx.filter(f=>!/^synth:/.test(f.with?.clip));
      }
    }
    const film=project[bus];
    if (film?.scenes.length) {
      const bar=barAt(sec), at=engine.resolveAtBar(film,bar), scene=film.scenes[at.sceneIdx];
      const canvas=scratch;
      scratch=null;
      g.save(); g.scale(w/engine.W,h/engine.H);
      try {
        const cv=NS.clock(song,bar);
        engine.still(canvas,scene,at.localFrac,sec,cv,{level:cv.level(),bpm:song.bpm,film,song,
          clock:{start:at.start,secs},lyrics:root.S88Video?.lyrics?.(song,bar),wait,
          buffers:project[bus+'Buffers']||={}});
      } finally { g.restore(); scratch=canvas; }
    }
  } else {
    const film=root.S88Footage.film(p.clip && p.clip!=='film'?p.clip:'cat');
    if (film.state==='opening') wait(film.opened);
    else if (film.state!=='lost') {
      const at=film.secs>0?sec%film.secs:sec;
      const shot=film.at(at);
      if (shot) g.drawImage(shot.image,0,0,w,h);
      if (!film.has(at)) wait(film.exact(at));
    }
  }
  // Upload this canvas directly when the device can take it. A monitor
  // copies its three samples separately because they share this scratch.
  if(gpu && !monitor) return scratch;
  const pixels=g.getImageData(0,0,w,h).data, bytes=new Uint8ClampedArray(w*h*3);
  for (let i=0,k=0;i<pixels.length;i+=4,k+=3) {
    bytes[k]=pixels[i]; bytes[k+1]=pixels[i+1]; bytes[k+2]=pixels[i+2];
  }
  return bytes;
}
function tube(t,n,wait) {
  const p=settings(t,n,wait), v=p.set;
  const first=song.tracks[Patch.table(song)].host.state.things.find(q=>q.kind==='videosynth');
  const ref=p.clip||(first?'synth:'+first.slot:'film');
  const src=f=>/^synth:/.test(ref)?picture(+ref.slice(6),f,wait)?.stages.Out:
    input({clip:ref,set:{SOURCE:ref==='film'?40:20}},f,wait,true);
  const roll=Math.round(h*n*(v.HOLD-50)/1250);
  if (gpu) return {Out:gpu.monitor(w,h,[0,1,2].map(age=>src(Math.max(0,n-age))),v,roll)};
  const output=new Uint8ClampedArray(w*h*3);
  const phi=(v.HUE-50)*Math.PI/50, c=Math.cos(phi),s=Math.sin(phi);
  for (let age=0;age<3;age++) {
    const raw=src(Math.max(0,n-age));
    if (!raw) continue;
    for (let i=0;i<output.length;i+=3) {
      const j=(i+3*w*(roll%h+h))%output.length;
      if (roll && j<3*w*2) continue;
      Signal.rotate(output,i,raw,j,c,s,[.78,.17,.05][age],1);
    }
  }
  for (let i=0;i<output.length;i++)
    output[i]=(output[i]-128)*v.CONTRAST*.02+128+(v.BRIGHT-50)*3;
  return {Out:output};
}
// Keep small block measurements, not fifty full pictures per tap. A held
// picture that has fallen out of the short cache is reproducible on demand.
function bounded(map,k,make,max) {
  if(!map.has(k)){
    map.set(k,make());
    if(map.size>max) map.delete(map.keys().next().value);
  }
  return map.get(k);
}
function limited(t,n,names,wait) {
  const path=bounded(paths,t.slot,()=>({patches:new Map(),feeds:new Map(),levels:new Map(),frames:new Map()}),12);
  if(t.kind==='scope') return root.S88Beam.song(w,h,t,settings(t,n,wait).set,n,song,wait,path);
  function read(f) {
    return bounded(path.patches,f,()=>{
      const p=settings(t,f,wait);
      if(p.set.SOUND>=25) p.sound=root.S88VideoListen.read(song,f,-1,wait);
      Object.defineProperty(p,'input',{get:()=>input(p,f,wait)});
      return p;
    },80);
  }
  function raw(f) {
    const old=path.frames.get(f);
    if(old && names.every(k=>old[k] && path.levels.get(f)?.[k])) return old;
    const stages=t.kind==='monitor'?tube(t,f,wait):gpu?gpu.draw(w,h,f,read,names):
      Signal.draw(w,h,f,read,true,path.feeds);
    const levels=bounded(path.levels,f,()=>({}),55);
    const kept={};
    for(const name of names) {
      levels[name]=Signal.measure(w,h,stages[name]);
      kept[name]=stages[name];
    }
    path.frames.set(f,kept);
    if(path.frames.size>4) path.frames.delete(path.frames.keys().next().value);
    return kept;
  }
  const chosen=names.map(name=>[name,Signal.safe(n,f=>{
    if(!path.levels.get(f)?.[name]) raw(f);
    return path.levels.get(f)[name];
  })]);
  return Object.fromEntries(chosen.map(([name,f])=>[name,raw(f)[name]]));
}
function picture(slot,n,wait,names=['Out']) {
  const t=Patch.find(song,slot);
  if (!t || !['monitor','videosynth','scope'].includes(t.kind) || busy.size>=4 || busy.has(slot)) return null;
  const key=slot+'/'+n+'/'+names.join();
  busy.add(slot);
  try {
    return remember(key,()=>display(limited(t,n,names,wait)));
  } finally { busy.delete(slot); }
}
function display(stages) {
  const image=root.document?sheet():null, light=[0,0,0];
  if (image) paint(image,stages.Out);
  for (let i=0;i<stages.Out.length;i+=51)
    for (let j=0;j<3;j++) light[j]+=stages.Out[i+j]*17/(255*w*h);
  return {image,w,h,stages,light};
}
let liveReader,liveSlot,liveShot;
function unseen(slot) {
  if(!liveReader || liveSlot!==slot) return;
  liveReader.stop();liveReader=liveShot=null;
}
// Only a directly visible tube can opt into hand-played sound. A clip,
// including a monitor fed by a scope, is always read by song time.
function monitor(slot) {
  if(root.document?.hidden) return null;
  const n=now();
  const t=slot==null?root.S88Bench.current():Patch.find(song,slot);
  if(t?.kind!=='scope'||!root.S88Bench.live(slot)) {
    unseen(slot);
    return frame(slot,n);
  }
  if(liveSlot!==slot) unseen(liveSlot);
  liveSlot=slot;
  liveReader||=root.S88Beam.reader(()=>{revision++;});
  const stages=liveReader.read(w,h,t,root.S88Bench.settings(t));
  if(liveShot?.stages!==stages || liveShot.w!==w) liveShot=display(stages);
  return liveShot;
}
function frame(slot,n,missing,s,names) {
  if(root.document?.hidden && !missing) return null;
  begin(s);
  n=Signal.validFrame(n);
  const pending=waiting;
  const shot=picture(slot,n,p=>{
    if(!p || waiting.has(p)) return;
    waiting.add(p);
    const arrived=()=>{
      pending.delete(p);
      if(waiting===pending && !pending.size) invalidate();
    };
    p.then(arrived,arrived);
  },names);
  if(missing && waiting.size) {
    pinned++;
    missing.push(Promise.all([...waiting]).finally(()=>{pinned--;idle();}));
  }
  return shot;
}

root.S88VideoPlay = {panelClosed,invalidate,now,frame,paint,settings,release,get revision(){return revision;},
  monitor,unseen,shot:(slot,sec,missing,s)=>frame(slot,Signal.clock(sec),missing,s)};
})(window);
