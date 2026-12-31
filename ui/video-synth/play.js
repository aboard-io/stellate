// Song time and media belong here. Signal processing has no clock or canvas.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const M=root.S88, Patch=root.S88VideoPatch, Signal=root.S88Signal, NS=root.S88NewSchool;
/** @typedef {{ patches: Map<number, VideoPatchState>; feeds: Map<number, Uint8ClampedArray>; levels: Map<number, Record<string, Float64Array>>; frames: Map<number, Record<string, Uint8ClampedArray>>; single?: { key: string; from: number; hit?: number }; sweeps?: Map<string, ScopeSweep | null> }} PlayPath */
/** @type {Map<string, VideoPlayShot>} */
const cache=new Map();
/** @type {Set<number>} */
const busy=new Set();
/** @type {Map<number, PlayPath>} */
const paths=new Map();
/** @type {S88SynthGPUDevice | null | undefined} */
let gpu;
/** @type {Set<Promise<unknown>>} */
let waiting=new Set();
function clear() {
  cache.clear(); paths.clear(); gpu?.clear();
}
function invalidate() {
  clear(); revision++;
  root.dispatchEvent?.(new Event('video-picture'));
}
/** @type {Song | null} */
let song=null;
/** @type {TempoMap | null | undefined} */
let map=null;
let w=0,h=0;
/** @type {HTMLCanvasElement | null} */
let scratch=null;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let expiry;
let revision=0;
/** @type {{ whole?: VideoFilmProject | null; send?: VideoFilmProject | null; wholeBuffers?: Record<string, unknown>; sendBuffers?: Record<string, unknown> } | null} */
let project=null;
let pinned=0;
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
/** @param {Song} [s] */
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
/** @param {number} sec @returns {number} */
const barAt=sec=>map?map.step(sec)/16:sec*(song?.bpm||120)/240;
/** @param {number} bar @returns {number} */
const secs=bar=>map?map.at(bar*16):bar*240/(song?.bpm||120);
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
/** @type {S88VideoPlayApi['paint']} */
function paint(canvas,bytes,width=w,height=h) {
  if (canvas.width!==width || canvas.height!==height) { canvas.width=width; canvas.height=height; }
  const g=canvas.getContext('2d');
  if(!g) return;
  const im=g.createImageData(width,height);
  for (let i=0,k=0;i<bytes.length;i+=3,k+=4) {
    im.data[k]=bytes[i]??0; im.data[k+1]=bytes[i+1]??0; im.data[k+2]=bytes[i+2]??0; im.data[k+3]=255;
  }
  g.putImageData(im,0,0);
}
/** @param {string} key @param {() => VideoPlayShot} make @returns {VideoPlayShot} */
function remember(key,make) {
  const hit=cache.get(key);
  if (hit) {
    cache.delete(key);cache.set(key,hit);
    return hit;
  }
  const result=make();
  while (cache.size>=(key.endsWith('/Out')?16:4)) { const oldest=cache.keys().next().value; if (oldest!==undefined) cache.delete(oldest); }
  cache.set(key,result);
  return result;
}
/** @param {Song} curSong @returns {{ gestures?: Array<[number, string, number[]]>; bars?: number; things: VideoThing[] } | undefined} */
function tableState(curSong) {
  const tr=curSong.tracks[Patch.table(curSong)];
  return /** @type {{ host?: { state?: { gestures?: Array<[number, string, number[]]>; bars?: number; things: VideoThing[] } } } | undefined} */ (/** @type {unknown} */ (tr))?.host?.state;
}
/** @type {S88VideoPlayApi['settings']} */
function settings(t,n,wait) {
  const curSong=song??M.song;
  /** @type {VideoPatchState & { moves?: Record<string, VideoMoveSpec> }} */
  const p=t.kind==='scope'?{set:root.S88Bench.settings(t),wire:{}}:Patch.patch(t);
  const set=p.set, cv=NS.clock(curSong,barAt(n/25)), room=Patch.table(curSong);
  const st=tableState(curSong);
  for (const [slot,key,line] of st?.gestures||[]) {
    if (slot!==t.slot || !Object.hasOwn(set,key) || !Array.isArray(line) || !line.length || line.length%2) continue;
    const at=cv.bar*16%((st?.bars||4)*16);
    let k=2;
    while (k<line.length && at>=(line[k]??0)) k+=2;
    const lPrev=line[k-2]??0, lCur=line[k]??lPrev, vPrev=line[k-1]??0, vNext=line[k+1]??vPrev;
    const f=Math.max(0,(at-lPrev)/(lCur-lPrev||1));
    const value=k===line.length?vPrev:vPrev+(vNext-vPrev)*f;
    if(Number.isFinite(value)) set[key]=Math.min(100,Math.max(0,value));
  }
  if(t.kind==='scope') return p;
  const prefix='vid.synth.'+t.slot+'.';
  const autoApi=/** @type {{ on(lane: unknown): boolean; place(lane: unknown, bar: number, cur: number): number }} */ (root.S88Automation);
  for (const lane of curSong.automation||[]) {
    const paramName=String(lane.target?.param??'');
    if(!autoApi.on(lane) || !paramName.startsWith(prefix)) continue;
    const key=paramName.slice(prefix.length).toUpperCase();
    if (!Object.hasOwn(set,key)) continue;
    const v=autoApi.place(lane,cv.bar,(set[key]??0)/100);
    if(Number.isFinite(v)) set[key]=v*100;
  }
  for (const [key,move] of Object.entries(p.moves||{})) {
    const track=move.track===-1?room:move.track;
    if(track!=null && !curSong.tracks[track]) continue;
    let scale=0;
    if (move.by==='SLOW'||move.by==='SECOND') {
      const hz=.016*2**((set[move.by]??25)/16);
      scale=Math.sin(2*Math.PI*hz*n/25);
    } else if (move.by==='PITCH' && track!=null) scale=(cv.read(track)[0]?.pitch||0)/127;
    else if (move.by==='LEVEL' || move.by==='METER')
      scale=root.S88VideoListen.read(curSong,n,move.by==='LEVEL'?-1:(track??-1),wait)?.level||0;
    else scale=NS.sense({...move,track},cv,0);
    set[key]=Math.min(100,Math.max(0,(set[key]??0)+(scale||0)*move.deep));
  }
  return p;
}
/** @param {{ set: VideoParamMap; clip?: string; photo?: string; text?: string }} p @param {number} n @param {(p: Promise<unknown>) => void} wait @param {boolean} [monitor] @returns {Uint8ClampedArray | HTMLCanvasElement | null} */
function input(p,n,wait,monitor=false) {
  const curSong=song??M.song;
  const mode=Math.round((p.set['SOURCE']??0)/20);
  if (!mode) return null;
  if(mode===1 && p.clip && /^scope:/.test(p.clip)) {
    const slot=+p.clip.slice(6);
    return Patch.find(curSong,slot)?.kind==='scope'?picture(slot,n,wait)?.stages.Out??null:null;
  }
  const sec=n/25, engine=root.S88VideoEngine;
  scratch ||= sheet();
  if (scratch.width!==w) { scratch.width=w; scratch.height=h; }
  const g=scratch.getContext('2d',{willReadFrequently:true});
  if(!g) return null;
  g.fillStyle='black'; g.fillRect(0,0,w,h);
  if (mode===5) {
    g.font='900 '+Math.floor(h*.53)+'px sans-serif';
    g.fillStyle='white'; g.textAlign='center'; g.textBaseline='middle';
    g.fillText(p.text||root.S88VideoScore.words['message']||'',w/2,h/2,w*.92);
  } else if (mode===4) {
    const a=root.S88VideoListen.read(curSong,n,-1,wait)?.line;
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
      const built=engine.filmProject(curSong);
      project[bus]=built;
      // Take the film before any synth returns. The desk has its own bounded feedback.
      if (!monitor && built) for (const sc of built.scenes||[]) {
        sc.objects=(sc.objects||[]).filter(o=>!/^synth:/.test(o.clip??''));
        for (const o of sc.objects) if (Array.isArray(o.fx))
          o.fx=o.fx.filter(f=>!/^synth:/.test(f.with?.clip??''));
      }
    }
    const film=project[bus];
    if (film?.scenes.length) {
      const bar=barAt(sec), at=engine.resolveAtBar(film,bar), scene=film.scenes[at.sceneIdx];
      const canvas=scratch;
      scratch=null;
      g.save(); g.scale(w/engine.W,h/engine.H);
      try {
        const cv=NS.clock(curSong,bar);
        const bufKey=monitor?'wholeBuffers':'sendBuffers';
        const buffers=project[bufKey] ||= {};
        engine.still(canvas,scene,at.localFrac,sec,cv,{level:cv.level(),bpm:curSong.bpm,film,song:curSong,
          clock:{start:at.start,secs},lyrics:root.S88Video?.lyrics?.(curSong,bar),wait,buffers});
      } finally { g.restore(); scratch=canvas; }
    }
  } else if(monitor && watching && p.clip?.startsWith('camera:') && root.S88RoomFilm) {
    const frame=root.S88RoomFilm.preview(Number(p.clip.slice(7)),invalidate);
    if(frame) g.drawImage(frame,0,0,w,h);
  } else {
    const footage=/** @type {{ film(id: string): { state: string; opened: Promise<unknown>; secs: number; at(t: number): { image: CanvasImageSource } | null; has(t: number): boolean; exact(t: number): Promise<unknown> } }} */ (root.S88Footage);
    const film=footage.film(p.clip && p.clip!=='film'?p.clip:'cat');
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
    bytes[k]=pixels[i]??0; bytes[k+1]=pixels[i+1]??0; bytes[k+2]=pixels[i+2]??0;
  }
  return bytes;
}
/** @param {VideoThing} t @param {number} n @param {(p: Promise<unknown>) => void} wait @returns {VideoStages} */
function tube(t,n,wait) {
  const curSong=song??M.song;
  const p=settings(t,n,wait), v=p.set;
  const first=tableState(curSong)?.things.find(q=>q.kind==='videosynth');
  const ref=p.clip||(first?'synth:'+first.slot:'film');
  /** @param {number} f @returns {Uint8ClampedArray | null} */
  const src=f=>{
    if(/^synth:/.test(ref)) return picture(+ref.slice(6),f,wait)?.stages.Out??null;
    const raw=input({clip:ref,set:{SOURCE:ref==='film'?40:20}},f,wait,true);
    return raw instanceof Uint8ClampedArray ? raw : null;
  };
  const roll=Math.round(h*n*((v['HOLD']??50)-50)/1250);
  if (gpu) return {Out:gpu.monitor(w,h,[0,1,2].map(age=>src(Math.max(0,n-age))),v,roll)};
  const output=new Uint8ClampedArray(w*h*3);
  const phi=((v['HUE']??50)-50)*Math.PI/50, c=Math.cos(phi),s=Math.sin(phi);
  const weights=[.78,.17,.05];
  for (let age=0;age<3;age++) {
    const raw=src(Math.max(0,n-age));
    if (!raw) continue;
    for (let i=0;i<output.length;i+=3) {
      const j=(i+3*w*(roll%h+h))%output.length;
      if (roll && j<3*w*2) continue;
      Signal.rotate(output,i,raw,j,c,s,weights[age]??0,1);
    }
  }
  const contrast=v['CONTRAST']??50, bright=v['BRIGHT']??50;
  for (let i=0;i<output.length;i++)
    output[i]=((output[i]??0)-128)*contrast*.02+128+(bright-50)*3;
  return {Out:output};
}
// Keep small block measurements, not fifty full pictures per tap. A held
// picture that has fallen out of the short cache is reproducible on demand.
/** @template K @template V @param {Map<K, V>} m @param {K} k @param {() => V} make @param {number} max @returns {V} */
function bounded(m,k,make,max) {
  let val=m.get(k);
  if(val===undefined){
    val=make();
    m.set(k,val);
    if(m.size>max) { const oldest=m.keys().next().value; if (oldest!==undefined) m.delete(oldest); }
  }
  return val;
}
/** @param {VideoThing} t @param {number} n @param {string[]} names @param {(p: Promise<unknown>) => void} wait @returns {VideoStages} */
function limited(t,n,names,wait) {
  const curSong=song??M.song;
  /** @type {PlayPath} */
  const path=bounded(paths,t.slot,()=>/** @type {PlayPath} */ ({patches:new Map(),feeds:new Map(),levels:new Map(),frames:new Map()}),12);
  if(t.kind==='scope') return root.S88Beam.song(w,h,t,settings(t,n,wait).set,n,curSong,wait,path);
  /** @param {number} f @returns {VideoPatchState} */
  function read(f) {
    return bounded(path.patches,f,()=>{
      const p=settings(t,f,wait);
      if((p.set['SOUND']??0)>=25) p.sound=root.S88VideoListen.read(curSong,f,-1,wait)??null;
      Object.defineProperty(p,'input',{get:()=>input(p,f,wait)});
      return p;
    },80);
  }
  /** @param {number} f @returns {Record<string, Uint8ClampedArray>} */
  function raw(f) {
    const old=path.frames.get(f);
    if(old && names.every(k=>old[k] && path.levels.get(f)?.[k])) return old;
    const stages=t.kind==='monitor'?tube(t,f,wait):gpu?gpu.draw(w,h,f,read,names):
      Signal.draw(w,h,f,read,true,path.feeds);
    const levels=bounded(path.levels,f,()=>/** @type {Record<string, Float64Array>} */ ({}),55);
    /** @type {Record<string, Uint8ClampedArray>} */
    const kept={};
    for(const name of names) {
      const stageBuf=stages[name];
      if(stageBuf instanceof Uint8ClampedArray) {
        levels[name]=Signal.measure(w,h,stageBuf);
        kept[name]=stageBuf;
      }
    }
    path.frames.set(f,kept);
    if(path.frames.size>4) { const oldest=path.frames.keys().next().value; if (oldest!==undefined) path.frames.delete(oldest); }
    return kept;
  }
  const chosen=names.map(name=>/** @type {[string, number]} */ ([name,Signal.safe(n,f=>{
    if(!path.levels.get(f)?.[name]) raw(f);
    return path.levels.get(f)?.[name]??new Float64Array(0);
  })]));
  return /** @type {VideoStages} */ (Object.fromEntries(chosen.map(([name,f])=>[name,raw(f)[name]])));
}
/** @param {number} slot @param {number} n @param {(p: Promise<unknown>) => void} wait @param {string[]} [names] @returns {VideoPlayShot | null} */
function picture(slot,n,wait,names=['Out']) {
  const curSong=song??M.song;
  const t=Patch.find(curSong,slot);
  if (!t || !['monitor','videosynth','scope'].includes(t.kind) || busy.size>=4 || busy.has(slot)) return null;
  const key=slot+'/'+n+'/'+names.join();
  busy.add(slot);
  try {
    return remember(key,()=>display(limited(t,n,names,wait)));
  } finally { busy.delete(slot); }
}
/** @param {VideoStages} stages @returns {VideoPlayShot} */
function display(stages) {
  const image=root.document?sheet():null;
  /** @type {[number, number, number]} */
  const light=[0,0,0];
  if (image) paint(image,stages.Out);
  for (let i=0;i<stages.Out.length;i+=51)
    for (let j=0;j<3;j++) light[j]=(light[j]??0)+(stages.Out[i+j]??0)*17/(255*w*h);
  return {image,w,h,stages,light};
}
/** @type {{ read(w: number, h: number, t: VideoThing, v: VideoParamMap): VideoStages; stop(): void } | null} */
let liveReader=null;
let watching=false;
/** @type {number | null | undefined} */
let liveSlot;
/** @type {VideoPlayShot | null} */
let liveShot=null;
/** @param {number | null | undefined} slot */
function unseen(slot) {
  if(!liveReader || liveSlot!==slot) return;
  liveReader.stop();liveReader=liveShot=null;
}
// Only a directly visible tube can opt into hand-played sound. A clip,
// including a monitor fed by a scope, is always read by song time.
/** @type {S88VideoPlayApi['monitor']} */
function monitor(slot) {
  if(root.document?.hidden) return null;
  const n=now();
  const curSong=song??M.song;
  const t=slot==null?root.S88Bench.current():Patch.find(curSong,slot);
  if(t?.kind!=='scope'||!root.S88Bench.live(slot)) {
    unseen(slot);
    // Only Room playback can borrow the current live frame. An explicit
    // request at another time must still sample that point on the film.
    watching=true;
    try { return frame(slot,n); } finally { watching=false; }
  }
  if(liveSlot!==slot) unseen(liveSlot);
  liveSlot=slot;
  liveReader||=root.S88Beam.reader(()=>{revision++;});
  const stages=liveReader.read(w,h,t,root.S88Bench.settings(t));
  if(liveShot?.stages!==stages || liveShot.w!==w) liveShot=display(stages);
  return liveShot;
}
/** @type {S88VideoPlayApi['frame']} */
function frame(slot,n,missing,s,names) {
  if(root.document?.hidden && !missing) return null;
  if(slot==null) return null;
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
root.S88Bench.releaseVideo = release;
})(window);
