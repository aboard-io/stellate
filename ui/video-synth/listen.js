// One measurement pass, retaining a peak, a 240-point line or 480 trace pairs per picture.
(function (root) {
'use strict';
let active,printing;
function measurements(track,frames) {
  let index=0,block;
  function measure(l,r) {
    for (let i=0;i<l.length;i++,index++) {
      const k=index%1920;
      if (!k) {
        block={level:0};
        if (track===-2 || Array.isArray(track)) block.trace=[new Float32Array(480),new Float32Array(480)];
        if (track===-1) for(const key of ['line','left','right']) block[key]=new Float32Array(240);
      }
      block.level=Math.max(block.level,Math.abs(l[i]),Math.abs(r[i]));
      if(block.trace) {
        block.trace[0][k>>2]+=l[i]/4; block.trace[1][k>>2]+=r[i]/4;
      }
      if (block.line) {
        block.left[k>>3]+=l[i]/8; block.right[k>>3]+=r[i]/8;
        block.line[k>>3]+=(l[i]+r[i])/16;
      }
      if (k===1919) frames.set(Math.floor(index/1920),block);
    }
  }
  return {measure,finish(){if(index%1920) frames.set(Math.floor(index/1920),block);}};
}
const stateFor=song=>({song,life:new AbortController(),tracks:new Map(),next:Promise.resolve()});
// An export owns its measurements until the encoder is finished. A ranged
// export can still request earlier audio for the return's pre-roll.
function print(song,L,R,start,tail) {
  root.S88VideoPlay?.invalidate();
  const state=printing={...stateFor(song),tail};
  const mix=new Map();
  state.mix=(n,track)=>{
    const i=n*1920-Math.round(start*48000);
    if (i<0 || i>=L.length) return null;
    const id=n*2+(track===-2?1:0);
    if(!mix.has(id)){
      const frames=new Map(), meter=measurements(track,frames);
      meter.measure(L.subarray(i,i+1920),R.subarray(i,i+1920));meter.finish();
      mix.set(id,frames.get(0));
      if(mix.size>96) mix.delete(mix.keys().next().value);
    }
    return mix.get(id);
  };
  return ()=>{state.life.abort();state.mix=null;L=R=null;if(printing===state) {printing=null;root.S88VideoPlay?.invalidate();}};
}
function drop() {
  active?.life.abort();
  active=null;
}
// A turn on the desk changes only its path through the immutable song.
const same=(a,b,except)=>Object.keys(a).length===Object.keys(b).length &&
  Object.keys(a).every(k=>k===except || a[k]===b[k]);
function sameSound(a,b) {
  // Picture settings do not change the recorded sound of the song.
  if (a && a.optics!==b.optics) a={...a,optics:b.optics};
  if (a && a.automation!==b.automation) {
    const audio=s=>(s.automation||[]).filter(l=>!/^vid\.(synth|glitch)\./.test(l.target?.param));
    if (JSON.stringify(audio(a))!==JSON.stringify(audio(b))) return false;
    a={...a,automation:b.automation};
  }
  if (!a || !same(a,b,'tracks') || a.tracks.length!==b.tracks.length) return false;
  return a.tracks.every((t,i)=>{
    const u=b.tracks[i];
    if (t===u) return true;
    if (t.host?.id!=='tabletop' || u.host?.id!=='tabletop' || !same(t,u,'host')) return false;
    const x=t.host.state, y=u.host.state;
    return same(x,y,'things') && x.things.length===y.things.length && x.things.every((q,j)=>{
      const r=y.things[j];
      return q===r || ['monitor','videosynth','scope','glitch','screen','projector','cloth'].includes(q.kind) && q.kind===r.kind && q.slot===r.slot;
    });
  });
}
function read(song,n,track,wait) {
  let state=printing?.song===song?printing:null;
  if(state && track<0){
    const frame=state.mix(n,track);
    if(frame) return frame;
  }
  if (!root.S88Web?.exportRoms) return Array.isArray(track)||track===-2?{failed:true}:null;
  if (!state) {
    if (active && active.song!==song && sameSound(active.song,song)) active.song=song;
    if (active?.song!==song) {drop();active=stateFor(song);}
    state=active;
  }
  const probe=Array.isArray(track), key=probe?track.join('/'):track;
  if (!state.tracks.has(key)) {
    const frames=new Map();
    const ready=state.next=state.next.then(async()=>{
      if (state.life.signal.aborted) return;
      const api=root.S88ExportPage;
      const source=probe||track<0?song:{...song,tracks:song.tracks.map((t,i)=>({...t,solo:+(i===track)}))};
      const job=api.plan(source,{rate:48000,tail:state.tail??10,format:'32f'});
      if (job.error) throw Error(job.error);
      if(probe) job.probe=track;
      const meter=measurements(track,frames);
      await api.listenWorker({job,measure:meter.measure},state.life.signal);
      if (!state.life.signal.aborted) meter.finish();
    }).catch(e=>{if (!state.life.signal.aborted) {entry.failed=true;root.S88Faults?.warn('Video',e);}});
    const entry={frames,ready,failed:false};
    state.tracks.set(key,entry);
    ready.then(()=>{if(state.life.signal.aborted) state.tracks.delete(key); else entry.ready=null;});
  }
  const entry=state.tracks.get(key);
  if (entry.ready && !entry.frames.has(n)) wait(entry.ready);
  return entry.failed?{failed:true}:entry.frames.get(n);
}
root.S88VideoListen = {read,drop,print};
})(window);
