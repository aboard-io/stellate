// Paint frames and animated shapes share the song's drawing library.
(function () {
'use strict';
const A=window.S88App, P64=window.S88PNG, O=window.S88Ops;
/** @type {DrawingStore} */
const vid={
picture(s,slot,step,surface) {
  const w=surface?.width||vid.CW,h=surface?.height||vid.CH;
  const k=A.motion.slotScene(s,slot), sc=s.drawings?.motion[k], c=A.paint.clip(s,slot);
  const beat=step/4, seconds=beat*60/s.bpm;
  const frame=c ? ((Math.floor(c.beats ? beat*c.n/c.beats : seconds*30)%c.n)+c.n)%c.n : 0;
  const src=sc ? A.motion.atStep(s,k,step,surface)?.px : A.paint.frameOf(s,slot,frame);
  if(!src) return null;
  const colors=sc ? A.motion.palOf(s,sc) : c?.pal;
  if(!colors) return null;
  const pal=c?.cycle?.length ? A.paint.cyclePal(colors,c.cycle,seconds,beat) : colors;
  const px=surface?.rgba||new Uint8ClampedArray(w*h*4);
  const scale=!sc && (w!==vid.CW || h!==vid.CH);
  for(let y=0;y<h;y++){
    const row=scale?Math.floor(y*vid.CH/h)*vid.CW:y*w;
    for(let x=0;x<w;x++){
      const i=(y*w+x)*4;
      const rgb=pal[src[row+(scale?Math.floor(x*vid.CW/w):x)]||0]||0;
      px[i]=(rgb>>8)*17;
      px[i+1]=(rgb>>4&15)*17;
      px[i+2]=(rgb&15)*17;
      px[i+3]=surface?.key && !src[row+(scale?Math.floor(x*vid.CW/w):x)]?0:255;
    }
  }
  return {px,w,h,wide:0};
},
clips:s=>s?.drawings?.clips||[],
facesIn:()=>vid.FONTS,
FONTS: ['SANS', 'WIDE', 'SERIF', 'PIXEL', 'NEWS', 'ROUND', 'SCRIPT', 'TECHNO', 'SLAB', 'TERMINAL', 'SPORT', 'STENCIL',
  'BLOCK', 'DOTS', 'OUTLINE', 'STRIPES', 'SLANT', 'SHADOW', 'BUBBLE', 'TALL'],
CW: 1920,
CH: 1080,
CLIP_SLOTS: 8,
CLIP_FRAMES: 64,
CLIP_RAM: 64 * 1920 * 1080,
pictureName: (s,source,limit=24,kind='COPY') => {
  const names=new Set(vid.clips(s).map(c=>c?.name));
  for (const sc of s.drawings?.motion || []) if (sc) names.add(A.motion.sceneTitle(sc));
  const root=source?.replace(kind==='MIX'?/ (COPY|MIX)( [0-9]+)?$/:/ COPY( [0-9]+)?$/,'');
  for (let n=1;;n++) {
    const suffix=' '+kind+(n===1?'':' '+n);
    const name=root ? root.slice(0,limit-suffix.length)+suffix : 'PAINT '+n;
    if (!names.has(name)) return name;
  }
},
// Keep addresses referenced by cuts and layers reserved even after a
// scene is removed. A new drawing must never appear in an old cut.
nextPicture: s => {
  const used=new Set((s.drawings?.motion || []).map(sc=>sc?.slot));
  vid.clips(s).forEach((c,i)=>{ if (c) used.add(i); });
  for(const t of s.videoLab?.tracks||[]) for(const {source} of [...t.clips,...t.signals])
    if(source.startsWith('drawing:')) used.add(+source.slice(8));
  for(const sc of s.drawings?.motion||[]) for(const sh of sc?.shapes||[])
    if(sh.kind==='SPRITE') used.add(sh.clip);
  for(const sheet of Object.values(s.videoLab?.sheets||{})) if(sheet.drawing!=null) used.add(sheet.drawing);
  let id=vid.CLIP_SLOTS;
  while (used.has(id)) id++;
  return id;
},
setOps: (s, path, value) => {
  const ops = [], full = ['drawings',...path];
  if (!s.drawings) ops.push(O.set(['drawings'], {motion:[],clips:[]}));
  if (!O.equal(O.get(s, full), value) || ops.length) ops.push(O.set(full, value));
  return ops;
},
then: (s, ops, f) => ops.concat(f(O.applyAll(s, ops))),
clipOps: (s,slot,clip) => {
  const clips=vid.clips(s),old=clips[slot],path=['drawings','clips',slot];
  if(slot>=clips.length){
    if(!clip) return [];
    const ops=s.drawings?[]:[O.set(['drawings'],{motion:[],clips:[]})];
    ops.push(O.splice(['drawings','clips'],clips.length,0,[...Array(slot-clips.length).fill(null),clip]));
    return ops;
  }
  if(!clip && slot===clips.length-1){
    let at=slot;
    while(at && !clips[at-1]) at--;
    return [O.splice(['drawings','clips'],at,clips.length-at)];
  }
  if(!old?.fd || !clip?.fd) return vid.setOps(s,['clips',slot],clip);
  const {fd:before,...was}=old,{fd:after,...now}=clip;
  // Keep unchanged frames out of both halves of the undo step.
  let start=0,end=0;
  const limit=Math.min(before.length,after.length);
  while(start<limit && before[start]===after[start]) start++;
  while(start+end<limit && before.at(-1-end)===after.at(-1-end)) end++;
  const ops=[];
  if(start+end!==Math.max(before.length,after.length))
    ops.push(O.splice([...path,'fd'],start,before.length-start-end,after.slice(start,after.length-end)));
  for(const key of new Set([...Object.keys(was),...Object.keys(now)])){
    const v=Reflect.get(now,key);
    if(!O.equal(Reflect.get(was,key),v)) ops.push(O.set([...path,key],v));
  }
  return ops;
},
frameTo: px => {
  const out = new Uint8Array(px.length * 2); let o = 0, run = 0, last = -1;
  for (let i = 0; i < px.length; ++i) { const k = px[i]||0; if (k === last && run < 255) { run++; continue; } if (run) { out[o++] = run; out[o++] = last; } last = k; run = 1; }
  if (run) { out[o++] = run; out[o++] = last; }
  // A dithered photograph can cost two bytes per pixel in runs.
  return o>=px.length?'~'+P64.toB64(px):P64.toB64(out.subarray(0,o));
},
frameFrom: b64 => {
  const N = vid.CW * vid.CH, px = new Uint8Array(N); if (!b64) return px;
  if(b64.startsWith('~')){
    px.set(P64.fromB64(b64.slice(1)).subarray(0,N));
    return px;
  }
  const b = P64.fromB64(b64); let i = 0;
  for (let at = 0; at + 1 < b.length && i < N; at += 2) { px.fill((b[at + 1]||0), i, Math.min(N, i + (b[at]||0))); i += (b[at]||0); }
  return px;
},
// a clip's frames back as indexed pixels (null: not a clip). A painted clip's frames are its fd, one string a frame
clipFrames: clip => {
  if (clip && clip.fd && clip.fd.length) return clip.fd.slice(0, clip.n).map(vid.frameFrom);
  if (!clip || !clip.data) return null;
  const b = P64.fromB64(clip.data), N = vid.CW * vid.CH, frames = [];
  let at = 0;
  for (let f = 0; f < clip.n; ++f) {
    const px = new Uint8Array(N); let i = 0;
    while (i < N && at + 1 < b.length) { const run = (b[at]||0), k = (b[at + 1]||0); at += 2; px.fill(k, i, Math.min(N, i + run)); i += run; }
    frames.push(px);
  }
  return frames;
},
clipBytes: s => vid.clips(s).reduce((n, c) => n + (c ? c.n * vid.CW * vid.CH : 0), 0),
};
A.drawings=vid;
})();
