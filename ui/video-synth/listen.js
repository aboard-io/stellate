// One measurement pass, retaining a peak, a 240-point line or 480 trace pairs per picture.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
/**
 * @typedef {{ frames: Map<number, VideoSoundSample>; ready: Promise<void> | null; failed: boolean }} ListenTrackEntry
 * @typedef {{ song: Song; life: AbortController; tracks: Map<string | number, ListenTrackEntry>; next: Promise<void>; tail?: number; mix?: ((n: number, track: number) => VideoSoundSample | null) | null }} ListenState
 */
/** @type {ListenState | null} */
let active=null;
/** @type {ListenState | null} */
let printing=null;
/** @param {number | number[]} track @param {Map<number, VideoSoundSample>} frames */
function measurements(track,frames) {
  let index=0,low=0,mid=0;
  /** @type {VideoSoundSample} */
  let block={level:0};
  /** @param {Float32Array} l @param {Float32Array} r */
  function measure(l,r) {
    for (let i=0;i<l.length;i++,index++) {
      const k=index%1920;
      if (!k) {
        block={level:0,bands:new Float32Array(3)};
        if (track===-2 || Array.isArray(track)) block.trace=[new Float32Array(480),new Float32Array(480)];
        if (track===-1) { block.line=new Float32Array(240); block.left=new Float32Array(240); block.right=new Float32Array(240); }
      }
      const li=l[i]??0, ri=r[i]??0;
      block.level=Math.max(block.level,Math.abs(li),Math.abs(ri));
      // Two one-pole crossovers, 180 Hz and 3 kHz at the printer's 48 kHz.
      const mono=(li+ri)*.5;
      low+=.02329*(mono-low);mid+=.32477*(mono-mid);
      const bands=block.bands;
      if(bands) {
        bands[0]=Math.max(bands[0]||0,Math.abs(low));
        bands[1]=Math.max(bands[1]||0,Math.abs(mid-low));
        bands[2]=Math.max(bands[2]||0,Math.abs(mono-mid));
      }
      if(block.trace) {
        block.trace[0][k>>2]=(block.trace[0][k>>2]??0)+li/4;
        block.trace[1][k>>2]=(block.trace[1][k>>2]??0)+ri/4;
      }
      if (block.line && block.left && block.right) {
        block.left[k>>3]=(block.left[k>>3]??0)+li/8;
        block.right[k>>3]=(block.right[k>>3]??0)+ri/8;
        block.line[k>>3]=(block.line[k>>3]??0)+(li+ri)/16;
      }
      if (k===1919) frames.set(Math.floor(index/1920),block);
    }
  }
  return {measure,finish(){if(index%1920) frames.set(Math.floor(index/1920),block);}};
}
/** @param {Song} song @returns {ListenState} */
const stateFor=song=>({song,life:new AbortController(),tracks:new Map(),next:Promise.resolve()});
// An export owns its measurements until the encoder is finished. A ranged
// export can still request earlier audio for the return's pre-roll.
/** @type {S88VideoListenApi['print']} */
function print(song,L,R,start,tail) {
  root.S88VideoPlay?.invalidate();
  /** @type {Float32Array | null} */
  let leftBuf=L;
  /** @type {Float32Array | null} */
  let rightBuf=R;
  /** @type {ListenState} */
  const state=printing={...stateFor(song), ...(tail !== undefined ? { tail } : {})};
  /** @type {Map<number, VideoSoundSample | null>} */
  const mix=new Map();
  state.mix=(n,track)=>{
    if (!leftBuf || !rightBuf) return null;
    const i=n*1920-Math.round(start*48000);
    if (i<0 || i>=leftBuf.length) return null;
    const id=n*2+(track===-2?1:0);
    if(!mix.has(id)){
      /** @type {Map<number, VideoSoundSample>} */
      const frames=new Map();
      const meter=measurements(track,frames);
      meter.measure(leftBuf.subarray(i,i+1920),rightBuf.subarray(i,i+1920));meter.finish();
      mix.set(id,frames.get(0)??null);
      if(mix.size>96) { const oldest=mix.keys().next().value; if (oldest!==undefined) mix.delete(oldest); }
    }
    return mix.get(id)??null;
  };
  return ()=>{state.life.abort();state.mix=null;leftBuf=rightBuf=null;if(printing===state) {printing=null;root.S88VideoPlay?.invalidate();}};
}
function drop() {
  active?.life.abort();
  active=null;
}
// A turn on the desk changes only its path through the immutable song.
/** @param {Record<string, unknown>} a @param {Record<string, unknown>} b @param {string} [except] @returns {boolean} */
const same=(a,b,except)=>Object.keys(a).length===Object.keys(b).length &&
  Object.keys(a).every(k=>k===except || a[k]===b[k]);
/** @param {Song | null | undefined} a @param {Song} b @returns {boolean} */
function sameSound(a,b) {
  const aRec=/** @type {Record<string, unknown> | null | undefined} */ (/** @type {unknown} */ (a));
  const bRec=/** @type {Record<string, unknown>} */ (/** @type {unknown} */ (b));
  let cur=aRec;
  // Picture settings do not change the recorded sound of the song.
  if (cur && cur['videoLab']!==bRec['videoLab']) cur={...cur,videoLab:bRec['videoLab']};
  if (cur && cur['optics']!==bRec['optics']) cur={...cur,optics:bRec['optics']};
  if (cur && cur['automation']!==bRec['automation']) {
    /** @param {Record<string, unknown>} s */
    const audio=s=>{
      const lanes=Array.isArray(s['automation'])?s['automation']:[];
      return lanes.filter(l=>!/^vid\.(synth|glitch|lab)\./.test(String(/** @type {{ target?: { param?: string } }} */ (l).target?.param??'')));
    };
    if (JSON.stringify(audio(cur))!==JSON.stringify(audio(bRec))) return false;
    cur={...cur,automation:bRec['automation']};
  }
  const curTracks=cur && Array.isArray(cur['tracks']) ? /** @type {Array<Record<string, unknown>>} */ (cur['tracks']) : null;
  const bTracks=Array.isArray(bRec['tracks']) ? /** @type {Array<Record<string, unknown>>} */ (bRec['tracks']) : [];
  if (!cur || !curTracks || !same(cur,bRec,'tracks') || curTracks.length!==bTracks.length) return false;
  return curTracks.every((t,i)=>{
    const u=bTracks[i];
    if (!u) return false;
    if (t===u) return true;
    const th=/** @type {{ id?: string; state?: Record<string, unknown> } | undefined} */ (t['host']);
    const uh=/** @type {{ id?: string; state?: Record<string, unknown> } | undefined} */ (u['host']);
    if (th?.id!=='tabletop' || uh?.id!=='tabletop' || !same(t,u,'host')) return false;
    const x=th.state, y=uh.state;
    if (!x || !y) return false;
    const xt=Array.isArray(x['things']) ? /** @type {Array<{ kind: string; slot: number }>} */ (x['things']) : [];
    const yt=Array.isArray(y['things']) ? /** @type {Array<{ kind: string; slot: number }>} */ (y['things']) : [];
    return same(x,y,'things') && xt.length===yt.length && xt.every((q,j)=>{
      const r=yt[j];
      return !!r && (q===r || ['monitor','videosynth','scope','glitch','screen','projector','cloth'].includes(q.kind) && q.kind===r.kind && q.slot===r.slot);
    });
  });
}
/** @type {S88VideoListenApi['read']} */
function read(song,n,track,wait) {
  let state=printing?.song===song?printing:null;
  if(state && typeof track==='number' && track<0 && state.mix){
    const frame=state.mix(n,track);
    if(frame) return frame;
  }
  if (!root.S88Web?.exportRoms) return Array.isArray(track)||track===-2?{level:0,failed:true}:null;
  if (!state) {
    if (active && active.song!==song && sameSound(active.song,song)) active.song=song;
    if (active?.song!==song) {drop();active=stateFor(song);}
    state=active;
  }
  const probe=Array.isArray(track), key=probe?track.join('/'):track;
  if (!state.tracks.has(key)) {
    /** @type {Map<number, VideoSoundSample>} */
    const frames=new Map();
    /** @type {ListenTrackEntry} */
    const entry={frames,ready:null,failed:false};
    const ready=state.next=state.next.then(async()=>{
      if (state.life.signal.aborted) return;
      const api=root.S88ExportPage;
      const source=probe||(typeof track==='number' && track<0)?song:{...song,tracks:song.tracks.map((t,i)=>({...t,solo:+(i===track)}))};
      const job=api.plan(source,{rate:48000,tail:state.tail??10,format:'32f'});
      if (job.error) throw Error(job.error);
      if(probe) job.probe=track;
      const meter=measurements(track,frames);
      await api.listenWorker({job,measure:meter.measure},state.life.signal);
      if (!state.life.signal.aborted) meter.finish();
    }).catch(e=>{if (!state.life.signal.aborted) {entry.failed=true;root.S88Faults?.warn('Video',e);}});
    entry.ready=ready;
    state.tracks.set(key,entry);
    ready.then(()=>{if(state.life.signal.aborted) state.tracks.delete(key); else entry.ready=null;});
  }
  const entry=state.tracks.get(key);
  if (!entry) return null;
  if (entry.ready && !entry.frames.has(n)) wait(entry.ready);
  return entry.failed?{level:0,failed:true}:entry.frames.get(n);
}
root.S88VideoListen = {read,drop,print};
})(window);
