// Song time and media belong here. Signal processing has no clock or canvas.
(function (root) {
'use strict';
const M=root.S88, Patch=root.S88VideoPatch, Signal=root.S88Signal, NS=root.S88NewSchool;
const cache=new Map(), busy=new Set();
let song,map,w,h,scratch,expiry,revision=0,project,pinned=0;
function idle() {
  clearTimeout(expiry);
  expiry=setTimeout(()=>{ if (!pinned) release(); },3500);
}
function release() {
  clearTimeout(expiry);
  cache.clear();
  if (scratch) scratch.width=0;
  song=map=scratch=project=null;
  root.S88VideoListen.drop();
}
function begin(s=M.song) {
  const width=root.innerWidth<600?160:256;
  if (s!==song || w!==width) {
    cache.clear(); project=null;
    song=s; map=M.tempoMap(song); w=width; h=w*9/16;
  }
  idle();
}
const barAt=sec=>map?map.step(sec)/16:sec*song.bpm/240;
function now() {
  begin();
  const step=M.heardSteps();
  return Signal.clock(map?map.at(step):step*15/song.bpm);
}
function sheet() {
  const c=root.document.createElement('canvas');
  c.width=w; c.height=h;
  return c;
}
function paint(canvas,bytes) {
  if (canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
  const g=canvas.getContext('2d'), im=g.createImageData(w,h);
  for (let i=0,k=0;i<bytes.length;i+=3,k+=4) {
    im.data[k]=bytes[i]; im.data[k+1]=bytes[i+1]; im.data[k+2]=bytes[i+2]; im.data[k+3]=255;
  }
  g.putImageData(im,0,0);
}
function remember(key,make) {
  if (cache.has(key)) return cache.get(key);
  const result=make();
  if (cache.size>=24) cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result;
}
function settings(t,n,wait) {
  const p=Patch.patch(t), set=p.set, cv=NS.clock(song,barAt(n/25)), room=Patch.table(song);
  for (const [slot,key,line] of song.tracks[room].host.state.gestures||[]) {
    if (slot!==t.slot) continue;
    const at=cv.bar*16%(song.tracks[room].host.state.bars*16);
    let k=2;
    while (k<line.length && at>=line[k]) k+=2;
    const f=Math.max(0,(at-line[k-2])/(line[k]-line[k-2]||1));
    set[key]=k===line.length?line[k-1]:line[k-1]+(line[k+1]-line[k-1])*f;
  }
  for (const [key,move] of Object.entries(p.moves||{})) {
    const track=move.track===-1?room:move.track;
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
        if (!engine.still(canvas,scene,at.localFrac,sec,cv,{level:cv.level(),bpm:song.bpm})) wait(null);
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
  const output=new Uint8ClampedArray(w*h*3);
  const phi=(v.HUE-50)*Math.PI/50, c=Math.cos(phi),s=Math.sin(phi);
  const roll=Math.round(h*n*(v.HOLD-50)/1250);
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
function picture(slot,n,wait) {
  const t=Patch.find(song,slot);
  if (!t || !['monitor','videosynth'].includes(t.kind) || busy.size>=3 || busy.has(slot)) return null;
  const key=slot+'/'+n;
  busy.add(slot);
  try {
    return remember(key,()=>{
      const read=f=>{
        const p=settings(t,f,wait);
        p.input=input(p,f,wait);
        return p;
      };
      const stages=Signal.safe(n,f=>remember('anchor/'+slot+'/'+f,()=>t.kind==='monitor'?
        tube(t,f,wait):Signal.draw(w,h,f,read)));
      const image=root.document?sheet():null, light=[0,0,0];
      if (image) paint(image,stages.Out);
      for (let i=0;i<stages.Out.length;i+=51)
        for (let j=0;j<3;j++) light[j]+=stages.Out[i+j]*17/(255*w*h);
      return {image,w,h,stages,light};
    });
  } finally { busy.delete(slot); }
}
function frame(slot,n,missing,s) {
  begin(s);
  const pending=new Set();
  const shot=picture(slot,n,p=>pending.add(p));
  if (pending.size) {
    cache.clear();
    const done=Promise.all([...pending].map(p=>p||new Promise(ok=>setTimeout(ok,50))));
    const arrived=()=>{
      revision++;
      cache.clear();
      root.dispatchEvent(new Event('video-picture'));
    };
    done.then(arrived,arrived);
    if (missing) {
      pinned++;
      missing.push(done.finally(()=>{ pinned--; idle(); }));
    }
  }
  return shot;
}
root.S88VideoPlay = {now,frame,paint,settings,release,get revision(){return revision;},
  monitor:slot=>frame(slot,now()),shot:(slot,sec,missing,s)=>frame(slot,Signal.clock(sec),missing,s)};
})(window);
