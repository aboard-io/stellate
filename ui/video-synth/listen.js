// One measurement pass, retaining a peak and 240 mono samples per picture.
(function (root) {
'use strict';
let active;
function drop() {
  active?.life.abort();
  active=null;
}
// A turn on the desk changes only its path through the immutable song.
const same=(a,b,except)=>Object.keys(a).length===Object.keys(b).length &&
  Object.keys(a).every(k=>k===except || a[k]===b[k]);
function sameSound(a,b) {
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
  if (!root.S88Web?.exportRoms) return null;
  if (active && active.song!==song && sameSound(active.song,song)) active.song=song;
  if (active?.song!==song) {
    drop();
    active={song,life:new AbortController(),tracks:new Map(),next:Promise.resolve()};
  }
  const state=active;
  if (!state.tracks.has(track)) {
    const frames=new Map();
    const ready=state.next=state.next.then(async()=>{
      if (state.life.signal.aborted) return;
      const api=root.S88ExportPage;
      const source=track<0?song:{...song,tracks:song.tracks.map((t,i)=>({...t,solo:+(i===track)}))};
      const job=api.plan(source,{rate:48000,tail:0,format:'32f'});
      if (job.error) throw Error(job.error);
      let index=0,block;
      const measure=(l,r)=>{
        for (let i=0;i<l.length;i++,index++) {
          const k=index%1920;
          if (!k) {
            block={level:0,line:track<0?new Float32Array(240):null};
          }
          block.level=Math.max(block.level,Math.abs(l[i]),Math.abs(r[i]));
          if (block.line) block.line[k>>3]+=(l[i]+r[i])/16;
          if (k===1919) frames.set(Math.floor(index/1920),block);
        }
      };
      await api.listenWorker({job,measure},state.life.signal);
      if (index%1920) frames.set(Math.floor(index/1920),block);
    }).catch(e=>{if (!state.life.signal.aborted) root.S88Faults?.warn('Video',e);});
    const entry={frames,ready};
    state.tracks.set(track,entry);
    ready.then(()=>{entry.ready=null;});
  }
  const entry=state.tracks.get(track);
  if (entry.ready && !entry.frames.has(n)) wait(entry.ready);
  return entry.frames.get(n);
}
root.S88VideoListen = {read,drop};
})(window);
