// One measurement pass, retaining a peak and 240 stereo samples per picture.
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
        if (track<0) for(const key of ['line','left','right']) block[key]=new Float32Array(240);
      }
      block.level=Math.max(block.level,Math.abs(l[i]),Math.abs(r[i]));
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
  const state=printing={...stateFor(song),tail};
  const mix=new Map();
  state.mix=n=>{
    const i=n*1920-Math.round(start*48000);
    if (i<0 || i>=L.length) return null;
    if(!mix.has(n)){
      const frames=new Map(), meter=measurements(-1,frames);
      meter.measure(L.subarray(i,i+1920),R.subarray(i,i+1920));meter.finish();
      mix.set(n,frames.get(0));
      if(mix.size>96) mix.delete(mix.keys().next().value);
    }
    return mix.get(n);
  };
  return ()=>{state.life.abort();state.mix=null;L=R=null;if(printing===state) printing=null;};
}
function drop() {
  active?.life.abort();
  active=null;
}
// A turn on the desk changes only its path through the immutable song.
const same=(a,b,except)=>Object.keys(a).length===Object.keys(b).length &&
  Object.keys(a).every(k=>k===except || a[k]===b[k]);
function sameSound(a,b) {
  if (a && a.automation!==b.automation) {
    const audio=s=>(s.automation||[]).filter(l=>!l.target?.param?.startsWith('vid.synth.'));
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
      return q===r || (q.kind==='monitor'||q.kind==='videosynth') && q.kind===r.kind && q.slot===r.slot;
    });
  });
}
function read(song,n,track,wait) {
  let state=printing?.song===song?printing:null;
  if(state && track<0){
    const frame=state.mix(n);
    if(frame) return frame;
  }
  if (!root.S88Web?.exportRoms) return null;
  if (!state) {
    if (active && active.song!==song && sameSound(active.song,song)) active.song=song;
    if (active?.song!==song) {drop();active=stateFor(song);}
    state=active;
  }
  if (!state.tracks.has(track)) {
    const frames=new Map();
    const ready=state.next=state.next.then(async()=>{
      if (state.life.signal.aborted) return;
      const api=root.S88ExportPage;
      const source=track<0?song:{...song,tracks:song.tracks.map((t,i)=>({...t,solo:+(i===track)}))};
      const job=api.plan(source,{rate:48000,tail:state.tail??10,format:'32f'});
      if (job.error) throw Error(job.error);
      const meter=measurements(track,frames);
      await api.listenWorker({job,measure:meter.measure},state.life.signal);
      if (!state.life.signal.aborted) meter.finish();
    }).catch(e=>{if (!state.life.signal.aborted) root.S88Faults?.warn('Video',e);});
    const entry={frames,ready};
    state.tracks.set(track,entry);
    ready.then(()=>{if(state.life.signal.aborted) state.tracks.delete(track); else entry.ready=null;});
  }
  const entry=state.tracks.get(track);
  if (entry.ready && !entry.frames.has(n)) wait(entry.ready);
  return entry.frames.get(n);
}
root.S88VideoListen = {read,drop,print};
})(window);
