// One clip editor for the dock and the recording room.
//   picture       { come: how often one has come, wave(ctx, clip, geo, x0, x1, y, h, step, W, ink), ready(clip), state(clip) (0 not here, 1 here, 2 drawn), watch(fn) -> stop }  fn: one has come or been read
//   draw(ctx, t, i, w, h, ink)   clip I of row T, over a picture W wide
(function () {
'use strict';
const { h } = window.S88Plain, M = window.S88, C = window.S88C, TK = window.S88Takes, PEAK = TK.PEAK, msg = window.S88L10n.t;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const U = {
  db: (/** @type {number} */ v) => window.S88Units ? window.S88Units.db(v, { upTo: 1, sign: true }) : msg('unit-db', { value: v }),
  st: (/** @type {number} */ v) => window.S88Units ? window.S88Units.semitones(v, { upTo: 1, sign: true }) : msg('unit-semitones', { value: v }),
  ms: (/** @type {number} */ v) => window.S88Units ? window.S88Units.ms(v, { upTo: 1 }) : msg('unit-ms', { value: v }),
  sec: (/** @type {number} */ v) => window.S88Units ? window.S88Units.seconds(v, { places: 3 }) : msg('unit-seconds', { value: v.toFixed(3) }),
  pct: (/** @type {number} */ v) => window.S88Units ? window.S88Units.percent(v, { upTo: 1 }) : (window.S88L10n.percent ? window.S88L10n.percent(v) : String(v)),
  num: (/** @type {number} */ v) => window.S88Units ? window.S88Units.number(v, { upTo: 1 }) : (window.S88L10n.number ? window.S88L10n.number(v) : String(v)),
};
const T = { rate: (/** @type {number} */ id) => (TK.info(id) || {}).rate || 48000, len: (/** @type {number} */ id) => (TK.info(id) || {}).frames || 0 };
// ======================================================================= the picture of a sound: loudest and quietest of every 64 frames
// (all that comes in one frame is drawn together, for it is the whole song that is drawn again)
/** @type {Map<number, Float32Array | Int8Array>} */
const pics = new Map();
// A progressive picture is drawable, but only completed blocks can seed a tile.
const progress = new WeakMap();
/** @type {Set<() => void>} */
const watching = new Set();
let due = 0, notifications = 0;
const drawn = () => { due ||= requestAnimationFrame(() => { due = 0; ++picture.come; for (const f of watching) f(); }); };
/** @param {number} id */
function peaks(id) {
  const t = TK.info(id); if (!t) return null;
  const cached = TK.picture(id) || pics.get(id);
  if (cached) return cached;
  // Older songs and takes still being stored have no saved overview.
  const d = t.frames > 64*65536 ? TK.coarse(t.frames) : new Float32Array(Math.ceil(t.frames / PEAK) * 2);
  pics.set(id,d);
  progress.set(d,0);
  const started = notifications;
  TK.read(id, (x, at) => {
    if (pics.get(id)!==d) throw Error(msg('clip-editor-missing'));
    if (compact(d)) TK.summarize(x,at,d);
    else TK.outlined(x,at,d);
    progress.set(d,at+x.length/2);
    if (at % (16*65536) === 0) drawn();
    return new Promise(resolve => setTimeout(resolve,0));
  }).then(drawn, () => {
    if (pics.get(id)!==d) return;
    pics.delete(id);
    // A notification during the scan may have painted the unfinished buffer.
    if (notifications!==started) drawn();
    else retry=true;
  });
  return d;
}
/** a clip's sound between two pixels, as loud as it is heard: its level and its fades are in the picture. step(x): the song there
 * @param {CanvasRenderingContext2D} g @param {AudioClip} c @param {ClipGeo} G @param {number} x0 @param {number} x1
 * @param {number} y @param {number} ht @param {(x: number) => number} step @param {number} W @param {string} ink */
function wave(g, c, G, x0, x1, y, ht, step, W, ink) {
  const d = peaks(c.media), mid = y + ht / 2, amp = ht / 2 * Math.pow(10, (c.gain || 0) / 20), a = Math.max(Math.floor(x0), 0), b = Math.min(Math.ceil(x1), W); g.fillStyle = ink;
  if (!d) { g.fillRect(a, mid, Math.max(0, b - a), 1); return; }
  const stride = compact(d) ? 4096 : PEAK;
  const frame = (/** @type {number} */ v) => { const p = clamp(Math.floor(v / G.len + 1e-9), 0, G.loops - 1), u = clamp(v - p * G.len, 0, G.len); return c.rev ? G.from + G.len - u : G.from + u; };
  const fi = c.fadeIn || 0, fo = c.fadeOut || 0, all = G.len * G.loops; let v0 = G.at(step(a)), f0 = frame(v0);
  for (let x = a; x < b; ++x) {
    const v1 = G.at(step(x + 1)), f1 = frame(v1); let p = Math.floor(Math.min(f0, f1) / stride), q = Math.ceil(Math.max(f0, f1) / stride), lo = 0, hi = 0; if (q <= p || q - p > all / stride / 2) q = p + 1; // (where a loop begins again, not the whole sound at once)
    const by = Math.max(1,Math.ceil((q-p)/64));
    if (compact(d)) {
      for (let i = Math.max(0,p)*4; i < Math.min(q*4,d.length); i+=4*by) {
        lo = Math.min(lo,(d[i]??0)/127,(d[i+2]??0)/127);
        hi = Math.max(hi,(d[i+1]??0)/127,(d[i+3]??0)/127);
      }
    } else for (let i = Math.max(0,p)*2; i < Math.min(q*2,d.length); i+=2*by) {
      lo = Math.min(lo,d[i]??0); hi = Math.max(hi,d[i+1]??0);
    }
    const e = (fi && v0 < fi ? clamp(v0 / fi, 0, 1) : 1) * (fo && all - v0 < fo ? clamp((all - v0) / fo, 0, 1) : 1) * amp, up = clamp(hi * e, 0, ht / 2 - 2), dn = clamp(-lo * e, 0, ht / 2 - 2);
    g.fillRect(x, mid - up, 1, Math.max(1, up + dn)); v0 = v1; f0 = f1;
  }
}
/** a recording has come: what waits for it is drawn. The list is read again more often than another is in it */
let had = '', retry = false;
M.onTakesDrawn = () => {
  ++notifications;
  const now = M.takes.map(t => [t.id,t.frames,!!t.away,!!TK.picture(t.id)].join(':')).join();
  if (now === had && !retry) return;
  retry = false; had = now; drawn();
};
const picture = { come: 0, wave, state: (/** @type {AudioClip} */ c) => (picture.ready(c) ? 2 : TK.info(c.media) ? 1 : 0), ready: (/** @type {AudioClip} */ c) => !!peaks(c.media), watch: (/** @type {() => void} */ f) => { watching.add(f); return () => watching.delete(f); } };
/** @param {CanvasRenderingContext2D | null} g @param {number} t @param {number} i @param {number} w @param {number} ht @param {string} ink */
function draw(g, t, i, w, ht, ink) {
  if (!g) return false;
  const c = ((M.song.tracks[t] || {}).clips || [])[i]; if (!c || !TK.info(c.media)) return false;
  const K = window.S88Clips, at = c.at ?? 0;
  const G = K.geo(c, T, K.clock(M.song, M.tempoMap(M.song))); wave(g, c, G, 0, w, 0, ht, (/** @type {number} */ x) => at + (G.end - at) * x / w, w, ink); return picture.ready(c);
}
/** The edge under the hand, in bars. A take can run out, and a loop can only grow by whole passes.
 * Keep the clock for the drag and use the same frame limits as clip.trim. @param {AudioClip} c */
function trimPreview(c) {
  if (!TK.info(c.media)) return null;
  const K = window.S88Clips, clock = K.clock(M.song, M.tempoMap(M.song));
  return (/** @type {'from' | 'to'} */ end, /** @type {number} */ from, /** @type {number} */ to) => {
    const q = end === 'from' ? K.trimStart(c, from * 16, T, clock) : K.trimEnd(c, to * 16, T, clock);
    return [(q.at ?? 0) / 16, K.geo(q, T, clock).end / 16];
  };
}
// The view is shared by the Clip drawer and Recording. Frames on screen run
// left to right in playback order. Only source markers use absolute frames.
/** @typedef {{ key: string; view: WaveOverview; t: number; media: number; a: number; b: number; start: number; span: number; mode: string; snap: string; sens: number; help: boolean; pick?: number; spectrum?: boolean; hits?: number[]; analyzed?: number; detected?: number[]; page?: number; dest?: number | undefined; amount?: number }} WaveHand */
/** @typedef {{ x: number; y: number; id: number; slip: boolean; start: number; i: number; incoming: boolean; point: number; by?: number; at?: number; set?: Partial<AudioClip>; preview?: AudioClip }} WaveDrag */
/** @typedef {{ U: { t: number; k: number; tuneClip?: number }; color(t: number): string; say(msg: string): void; paint(): void }} DawClipsG */
/** @type {WaveHand | undefined} */
let hand;
/** @type {AudioContext | undefined} */
let pool;
/** @type {AudioBufferSourceNode | undefined} */
let voice;
let audition=0;
/** @type {WeakMap<Element, (track: number, index: number, clips: AudioClip[]) => boolean>} */
const updaters=new WeakMap();
const padKeys='asdfghjkl;zxcvbnm,./qwertyuiop[]';
/** @param {AudioClip} c @param {ClipGeo} G @param {number} a @param {number} b */
async function playSlice(c,G,a,b) {
  const id=++audition;
  voice?.stop();
  pool ||= new AudioContext();
  await pool.resume();
  const length=Math.min(b-a,30*G.rate);
  if(length<1) return;
  const buf=pool.createBuffer(2,length,G.rate);
  const start=G.from+(c.rev?G.len-a-length:a);
  for(let i=0;i<length;) {
    const part=await TK.part(c.media,Math.floor((start+i)/65536));
    if(id!==audition) return;
    if(!part) throw Error(msg('clip-editor-missing'));
    const off=(start+i)%65536, n=Math.min(length-i,part.length/2-off);
    if(n<=0) throw Error(msg('clip-editor-missing'));
    for(let ch=0;ch<2;ch++) {
      const out=buf.getChannelData(ch);
      for(let j=0;j<n;j++) out[c.rev?length-1-i-j:i+j]=part[2*(off+j)+ch]??0;
    }
    i+=n;
  }
  voice=pool.createBufferSource();
  voice.buffer=buf;
  voice.connect(pool.destination);
  voice.start();
}
const emptyBins = new Int8Array();
/** @param {Float32Array | Int8Array | null} data @returns {data is Int8Array} */
const compact = data => data?.BYTES_PER_ELEMENT === 1;
/** @param {WaveOverview} view @param {number} id @param {number} stride */
function seed(view,id,stride) {
  if (stride < 4096) return false;
  const data = peaks(id);
  if (!compact(data)) return false;
  const frames=progress.get(data) ?? view.source.frames;
  for (let k=0; k*64<data.length && Math.min((k+1)*65536,view.source.frames)<=frames; k++) {
    if (!view.peaks.has(k) && !view.pending.has(k))
      view.peaks.set(k,[emptyBins,emptyBins,data.subarray(k*64,k*64+64)]);
  }
  return true;
}
/** @param {number} t */
function inputMeter(t) {
  const level=h('i'), meter=h('div',{class:'rec-meter',role:'meter','aria-label':msg('recording-how-loud-the-input-is'),'aria-valuemin':-60,'aria-valuemax':0},level);
  function tick() {
    if (!meter.isConnected) return;
    const a=M.audioRec, live=M.mic.listening(t) || a?.state && a.track===t;
    const db=live?clamp(20*Math.log10(Math.max(a?.input||0,.001)),-60,0):-60;
    level.style.transform='scaleX('+(1+db/60)+')';
    level.classList.toggle('hot',db>-1);
    meter.setAttribute('aria-valuenow',String(Math.round(db)));
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return meter;
}
/** @param {HTMLCanvasElement} canvas */
function paper(canvas) {
  const w=canvas.clientWidth, h=canvas.clientHeight, d=Math.min(devicePixelRatio,2);
  canvas.width=w*d; canvas.height=h*d;
  const ctx=canvas.getContext('2d');
  ctx?.scale(d,d);
  return {ctx,w,h};
}
/** @param {number} id @param {number} frames */
function waveView(id,frames) {
  return new window.S88WaveView({frames,read:async k=>{
    const pair=await TK.part(id,k);
    if (!pair?.length) throw Error(msg('clip-editor-missing'));
    return pair;
  }});
}
// Each mounted view owns a watcher and may also own a gesture surface.
/** @type {Map<Element,{close:()=>void,media?:number}>} */
const releases=new Map();
/** @param {HTMLElement} box */
function closeEditors(box) {
  for (const [root,view] of releases) if (box.contains(root)) view.close();
}
TK.onForget=id=>{
  pics.delete(id);
  for (const view of releases.values()) if (view.media===id) view.close();
  if (hand?.media===id) hand=undefined;
};
window.S88Doc?.listeners.push(why=>{
  if (why!=='load') return;
  for (const view of releases.values()) view.close();
  pics.clear();hand=undefined;drawn();
});
/** @param {HTMLCanvasElement} canvas @param {AudioClip} clip @param {string} ink @param {AudioComp | null | undefined} comp */
async function preview(canvas,clip,ink,comp) {
  await window.S88Rooms?.need('kit/wave-view.js');
  if (!canvas.isConnected) return;
  releases.get(canvas)?.close();
  const id=clip.media;
  /** @type {WaveOverview | undefined} */
  let lastPreview;
  let serial=0;
  function close() {
    ++serial;
    stop();observer.disconnect();
    releases.delete(canvas);
    lastPreview=undefined;
  }
  function paint() {
    if (!canvas.isConnected) { close(); return; }
    if (comp) return drawComp(canvas,comp,0,1);
    if (!TK.info(id)) return;
    const {ctx,w,h}=paper(canvas);
    if (!ctx || !w) return;
    const G=window.S88Clips.geo(clip,T,window.S88Clips.clock(M.song,M.tempoMap(M.song)));
    if (lastPreview?.source.frames!==G.all) lastPreview=waveView(id,G.all);
    const view=lastPreview, stride=G.len/w, ticket=++serial;
    const coarse=seed(view,id,stride);
    const range={first:G.from,last:G.from+G.len,reverse:!!clip.rev,ink};
    const paintWave=()=>{ctx.clearRect(0,0,w,h);view.draw(ctx,range,w,h);};
    paintWave();
    if (coarse) return;
    async function load() {
      for (let k=Math.floor(G.from/65536); k*65536<range.last; k++) {
        if (!canvas.isConnected || ticket!==serial) return;
        if (stride<4096 && !view.peaks.get(k)?.[0]?.length) view.peaks.delete(k);
        if (view.peaks.has(k) && stride>=64) continue;
        await view.load(k,stride<64);
        if (ticket!==serial) return;
        if (k%8===0) paintWave();
      }
      if (canvas.isConnected && ticket===serial) paintWave();
    }
    load().catch(()=>{retry=true;});
  }
  const observer=new ResizeObserver(paint), stop=picture.watch(paint);
  releases.set(canvas,{close,media:id});
  observer.observe(canvas);
  paint();
}
const COMP_LANES = ['#3566bf', '#27855a', '#b8740a', '#b83e80', '#7350bd', '#1b7d90', '#a93a38', '#555a60'];
// Read the same preview that playback uses, including after Undo.
const compAudition = {
  /** @param {string} id */
  lane: id => window.S88App.audition.lane(id),
  /** @param {number} t @param {string} id */
  clear(t, id) {
    if (compAudition.lane(id)<0) return false;
    C.exec('comp.audition', { id }, { at: { track: t }, history: false });
    return true;
  },
  /** @param {number} t @param {{ id: string; lanes: { name?: string }[] }} comp @param {number} i @param {{ say?: (s: string) => void }} [g] */
  toggle(t, comp, i, g) {
    const next = compAudition.lane(comp.id) === i ? -1 : i;
    C.exec('comp.audition', { id: comp.id, ...(next < 0 ? {} : { lane: next }) }, { at: { track: t }, history: false });
    if (compAudition.lane(comp.id)!==next) return compAudition.lane(comp.id);
    g?.say?.(next < 0 ? msg('recording-the-parts-you-chose-play') : msg('recording-plays-alone', { name: comp.lanes[i]?.name || '' }));
    return next;
  },
};
// A named surface for the graph's pointer.pinch and pointer.scroll. A
// moving pinch records the left edge in take coordinates for replay.
/** @param {HTMLElement} axis @param {boolean} room @param {number} t @param {()=>number} index
 * @param {{start:number,span:number}} view @param {number} limit @param {number} min @param {()=>void} paint */
function viewport(axis,room,t,index,view,limit,min,paint) {
  const on=room?'recording.wave':'clip.wave';
  const width=()=>axis.clientWidth||1;
  const size=(/** @type {number} */ n)=>Math.min(limit,Math.max(min,limit===1?n:Math.round(n)));
  const apply=(/** @type {number} */ start,/** @type {number} */ span)=>{
    view.span=span;
    view.start=clamp(limit===1?start:Math.round(start),0,limit-span);
    const audio=window.S88App.U.audio;
    if (audio) audio.view={t,k:index(),start:view.start/limit,span:span/limit};
    paint();
  };
  const stop=C.hand.put(on,{
    box:()=>({x:0,y:0,w:width(),h:1}),
    point:(/** @type {{x?:number,start?:number}|null} */ at)=>({x:(at?.x??.5)*width(),y:0,start:at?.start}),
    pinch(/** @type {number} */ by,/** @type {{x:number,start?:number}} */ at) {
      if (!(by>0) || (at.start!=null && !Number.isFinite(at.start))) return;
      const span=size(view.span/by);
      const start=at.start==null ? window.S88SurfaceBars.anchored(view.start,at.x,at.x,view.span/width(),span/width()) : at.start*limit;
      apply(start,span);
    },
    scroll(/** @type {number} */ x,/** @type {number} */ y) {
      if (x) apply(view.start+x*view.span/width(),view.span);
      if (y) for (let el=axis.parentElement; el; el=el.parentElement) {
        if (el.scrollHeight>el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
          el.scrollTop+=y;
          break;
        }
      }
    },
  });
  return {stop,put(/** @type {number} */ start,/** @type {number} */ span,y=0) {
    const by=view.span/size(span);
    const x=by===1?(start-view.start)*width()/view.span:0;
    // (the press of a button, or the fingers, may still be under way: this is a motion of its own)
    C.hand.apart(()=>{
      if (by!==1) C.exec('pointer.pinch',{on,by,at:{start:start/limit}});
      if (x||y) C.exec('pointer.scroll',{on,x,y});
    });
  }};
}
/** @param {HTMLElement} box @param {HTMLElement} axis @param {number} limit @param {number} min
 * @param {{start:number,span:number}} view @param {(start:number,span:number,y?:number)=>void} put */
function gestures(box,axis,limit,min,view,put) {
  const bars=window.S88SurfaceBars;
  const can=(/** @type {number} */ by)=>by>1?view.span>min:view.span<limit;
  const stop=bars.pinch(box,can,(times,x,x0,dy)=>{
    const w=axis.clientWidth;
    if (!w) return;
    const span=clamp(view.span/times,min,limit);
    put(bars.anchored(view.start,x0,x,view.span/w,span/w),span,dy);
  },axis);
  box.onwheel=e=>{
    if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
    const r=axis.getBoundingClientRect(), x=e.clientX-r.left;
    if (!r.width) return;
    if (e.shiftKey || Math.abs(e.deltaX)>Math.abs(e.deltaY)) {
      if (view.span>=limit) return;
      put(view.start+(e.deltaX||e.deltaY)*view.span/r.width,view.span);
    } else {
      if (box!==axis) return;
      const span=clamp(view.span*2**clamp(e.deltaY/120,-2,2),min,limit);
      put(bars.anchored(view.start,x,x,view.span/r.width,span/r.width),span);
    }
    e.preventDefault(); e.stopPropagation();
  };
  return stop;
}
/** The main lane uses the actual overlapping playback clips including their edge fades.
 * @param {HTMLCanvasElement} canvas @param {AudioComp} comp @param {number} start @param {number} span
 * @param {number} [lane] */
function drawComp(canvas,comp,start,span,lane) {
  const {ctx,w,h}=paper(canvas);
  if (!ctx || !w) return;
  const K=window.S88Clips, clock=K.clock(M.song,M.tempoMap(M.song));
  const step=(/** @type {number} */ x)=>comp.at+comp.len*(start+span*x/w);
  const x=(/** @type {number} */ q)=>(q/comp.len-start)*w/span;
  const ink=(/** @type {number} */ i)=>COMP_LANES[comp.lanes[i]?.col??i%8]||COMP_LANES[0]||'';
  comp.parts.forEach((part,j)=>{
    if (lane!=null && part.lane!==lane) return;
    const a=x(part.q), b=x(comp.parts[j+1]?.q??comp.len);
    ctx.fillStyle=ink(part.lane);
    ctx.globalAlpha=.22;ctx.fillRect(a,0,b-a,h);ctx.globalAlpha=1;
    ctx.fillRect(a,0,b-a,3);
  });
  const take=lane==null?null:comp.lanes[lane];
  const clips=take?[{media:take.media,from:take.from,at:comp.at,bpm:comp.bpm,lock:comp.lock}]:K.compClips(comp,T,clock);
  clips.forEach((c,i)=>{
    if (!TK.info(c.media)) return;
    const geo=K.geo(c,T,clock);
    if (!geo.len) return;
    wave(ctx,c,geo,x((c.at??0)-comp.at),x(geo.end-comp.at),3,h-3,step,w,ink(lane??comp.parts[i]?.lane??0));
  });
}
/** @type {WeakMap<HTMLElement,{id:string,t:number,root:HTMLElement,paint:()=>void,close:()=>void}>} */
const panels=new WeakMap();
/** @param {HTMLElement} body */
function closeComp(body) {
  panels.get(body)?.close();
  panels.delete(body);
}
/** @param {HTMLElement} body @param {DawClipsG} g @param {number} t @param {string} compId @param {boolean} [room] */
function compPanel(body,g,t,compId,room=false) {
  const current=()=>M.song.tracks[t]?.comps?.find(x=>x.id===compId);
  const comp=current();
  if (!comp) return false;
  const was=panels.get(body);
  if (was?.id===compId && was.t===t && was.root.isConnected) {was.paint();return true;}
  closeEditors(body);
  closeComp(body);
  const root=h('div',{class:'wave-editor comp-editor','data-comp':compId});
  const main=document.createElement('canvas');
  main.setAttribute('class','comp-main');
  main.setAttribute('role','img');
  main.setAttribute('aria-label',comp.name);
  const lanes=h('div',{class:'rec-lanes'});
  const view={start:0,span:1};
  const quiet=()=>compAudition.clear(t,compId);
  const flatten=async()=>{
    quiet();
    try {await C.exec('comp.flatten',{id:compId},{at:{track:t}});}
    catch(e) {g.say(msg('recording-that-did-not-work',{error:String(e instanceof Error?e.message:e)}));}
    g.paint();
  };
  const remove=()=>{quiet();C.exec('comp.remove',{id:compId},{at:{track:t}});g.paint();};
  const key='comp.'+compId+'.';
  const head=h('div',{class:'rec-acts'},
    h('strong',null,comp.name),
    h('button',{type:'button',class:'pl-b','data-k':room?'rec.'+msg('recording-make-one-clip'):key+'flatten',onclick:flatten},msg('recording-make-one-clip')),
    h('button',{type:'button',class:'pl-b pl-q','data-k':room?'rec.'+msg('recording-delete-the-takes'):key+'remove',onclick:remove},msg('recording-delete-the-takes')));
  root.append(head,main,lanes);
  body.replaceChildren(root);
  const rows=comp.lanes.map((lane,i)=>{
    const cv=document.createElement('canvas');
    cv.tabIndex=0;
    cv.setAttribute('role','button');
    cv.setAttribute('data-k',key+'lane.'+i);
    const lamp=h('button',{type:'button',class:'lamp comp-audition','data-k':key+'audition.'+i,
      onclick:()=>{const now=current();if(now){compAudition.toggle(t,now,i,g);paint();g.paint();}}},lane.name);
    const swipe=h('i',{class:'comp-swipe',hidden:true});
    const strip=h('div',{class:'comp-strip'},cv,swipe);
    lanes.append(h('div',{},lamp,strip));
    const choose=(from=0,to=1)=>{
      quiet();
      C.exec('comp.choose',{id:compId,lane:i,from:from*comp.len,to:to*comp.len},{at:{track:t}});
      paint();g.paint();
    };
    cv.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}};
    const pos=(/** @type {PointerEvent} */ e)=>{
      const r=cv.getBoundingClientRect();
      return clamp((e.clientX-r.left)/(r.width||cv.clientWidth||1),0,1);
    };
    let a=0;
    const cancel=()=>{swipe.hidden=true;};
    window.S88Hold.capture(cv,e=>{a=pos(e);},{
      move:e=>{
        const b=pos(e);
        swipe.hidden=false;
        swipe.style.left=Math.min(a,b)*100+'%';
        swipe.style.width=Math.abs(a-b)*100+'%';
      },
      cancel,
      end:e=>{
        cancel();
        if (!cv.isConnected || !current()) return;
        const b=pos(e);
        if (Math.abs(a-b)*cv.clientWidth<3) choose();
        else choose(view.start+Math.min(a,b)*view.span,view.start+Math.max(a,b)*view.span);
      }
    });
    return {lamp,cv,strip};
  });
  function paint() {
    if (!root.isConnected) { close(); return; }
    const group=current();
    if (!group) return;
    drawComp(main,group,view.start,view.span);
    rows.forEach(({lamp,cv,strip},i)=>{
      const lane=group.lanes[i];
      if (!lane) return;
      const col=COMP_LANES[lane.col??i%8]||'';
      lamp.style.setProperty('--l',col);strip.style.setProperty('--lc',col);
      lamp.setAttribute('aria-pressed',String(compAudition.lane(group.id)===i));
      lamp.textContent=lane.name||String(i+1);
      cv.setAttribute('aria-label',lamp.textContent);
      drawComp(cv,group,view.start,view.span,i);
    });
  }
  const k=()=>M.song.tracks[t]?.clips?.findIndex(c=>c.comp===compId)??-1;
  const zoom=viewport(main,room,t,k,view,1,1/64,paint);
  const off=gestures(lanes,rows[0]?.cv||main,1,1/64,view,zoom.put);
  const top=gestures(main,main,1,1/64,view,zoom.put);
  const observer=new ResizeObserver(paint), unwatch=picture.watch(paint);
  function close() {
    releases.delete(root);panels.delete(body);
    zoom.stop();off?.();top?.();observer.disconnect();unwatch();
  }
  releases.set(root,{close});
  panels.set(body,{id:compId,t,root,paint,close});
  observer.observe(root);
  paint();
  return true;
}
/** @param {HTMLElement} body @param {DawClipsG} g @param {number} t @param {boolean} [room] */
async function editor(body,g,t,room=false) {
  const A=window.S88App;
  /** @type {AudioClip[]} */
  let list=M.song.tracks[t]?.clips||[];
  const selClip=A.U.audio?.clip ?? 0;
  const k=list[selClip]?selClip:0;
  const initial=list[k];
  if(!room && initial?.comp && compPanel(body,g,t,initial.comp)) return;
  closeComp(body);
  const mounted=body.querySelector('.wave-editor:not(.comp-editor)');
  if(mounted && updaters.get(mounted)?.(t,k,list)) return;
  closeEditors(body);
  const root=h('div',{class:'wave-editor'});
  body.replaceChildren(root);
  const fail=(/** @type {unknown} */ e)=>g.say(e instanceof Error ? e.message : String(e));
  if(!initial||!TK.info(initial.media)) {root.textContent=msg('clip-editor-waiting');return;}
  let c=initial;
  let cancelled=false;
  releases.set(root,{media:c.media,close(){cancelled=true;releases.delete(root);}});
  try {await window.S88Rooms?.need('kit/wave-view.js','kit/wave-view.css');}
  catch(e) {return fail(e);}
  finally {releases.delete(root);}
  if(cancelled || !root.isConnected) return;
  const K = window.S88Clips;
  let ck=K.clock(M.song,M.tempoMap(M.song)), G=K.geo(c,T,ck);
  const key=[t,k,c.media,G.from,G.len,c.rev||0].join('/');
  const view=hand?.media===c.media && hand.view.source.frames===G.all?hand.view:waveView(c.media,G.all);
  const same=hand?.t===t && hand.media===c.media;
  if(!hand || hand.key!==key || hand.view!==view) hand={key,view,t,media:c.media,a:0,b:0,start:0,span:G.len,mode:same && hand?hand.mode:'edit',snap:same && hand?hand.snap:'free',sens:same && hand?hand.sens:50,help:same && hand?hand.help:false};
  const u=hand, source=(/** @type {number} */ f)=>G.from+(c.rev?G.len-f:f), offset=(/** @type {number} */ f)=>c.rev?G.from+G.len-f:f-G.from;
  const a=()=>Math.min(u.a,u.b), b=()=>Math.max(u.a,u.b);
  let tint=g.color(t);
  const cv=document.createElement('canvas');
  cv.tabIndex=0; cv.setAttribute('aria-label',msg('clip-editor-waveform')); cv.setAttribute('role','application');
  const top=h('div',{class:'wave-tools wave-top'}), modes=h('div',{class:'wave-tools wave-modes'});
  const tools=h('div',{class:'wave-tools'}), extra=h('div',{class:'wave-extra'}), readout=h('output');
  const help=h('p'), ctx=cv.getContext('2d');
  const strip=document.createElement('canvas');
  strip.className='wave-overview'; strip.setAttribute('aria-label',msg('clip-editor-whole-track')); strip.setAttribute('role','img');
  root.append(top,modes,tools,help,strip,cv,extra);
  const duration=()=>16*Math.max(1,M.song.sections.reduce((n,sec)=>n+sec.bars*(sec.repeat||1),0));
  let total=duration();
  // An edit produces a new immutable clip. Refresh the data used by the
  // existing handlers. Only rebuild the tools when their choices change.
  /** @type {Map<string, S88PlainRangeEl>} */
  const sliders=new Map();
  const layout=()=>JSON.stringify([c.mode,c.curve,c.lock,c.formantKeep,c.mute,c.slices?.length,
    u.mode==='groove' && M.song.tracks.map(tr=>[tr.name,tr.mode,!!tr.freeze,tr.patterns?.some(p=>p.notes?.length)])]);
  let again=false, shown='', analyzing=false;
  function resume() {
    if(again) {again=false;requestAnimationFrame(()=>{if(root.isConnected) g.paint();});}
  }
  updaters.set(root,(track,index,clips)=>{
    if(drag||grab||window.S88Plain.dragging) {again=true;return true;}
    const next=clips[index];
    if(hand!==u||t!==track||k!==index||!next||next.media!==u.media||T.len(u.media)!==view.source.frames) return false;
    const clock=K.clock(M.song,M.tempoMap(M.song)), geo=K.geo(next,T,clock);
    if(G.from!==geo.from||G.len!==geo.len||!!c.rev!==!!next.rev) return false;
    list=clips;c=next;G=geo;ck=clock;total=duration();tint=g.color(t);
    if(shown!==layout()) controls();
    else for(const [key,slider] of sliders) {
      slider.style.setProperty('--c',tint);
      slider.sees(setting(key));
    }
    overview();draw();
    if(u.mode==='warp') attacks();
    return true;
  });
  function overview() {
    strip.width=W;strip.height=44;
    const ink=strip.getContext('2d');
    if(!ink) return;
    ink.fillStyle='#f2f5f8';ink.fillRect(0,0,W,44);
    for(const clip of list) {
      if(!TK.info(clip.media)) continue;
      const geo=K.geo(clip,T,ck);
      wave(ink,clip,geo,W*(clip.at??0)/total,W*geo.end/total,0,44,(/** @type {number} */ x)=>x*total/W,W,clip===c?tint:'#798490');
    }
    ink.strokeStyle='#192936';
    ink.strokeRect(W*G.place(u.start)/total,.5,Math.max(2,(G.place(u.start+u.span)-G.place(u.start))*W/total),43);
  }
  let waiting=false;
  const stop=picture.watch(()=>{
    if(!cv.isConnected) close();
    else if(waiting) refresh();
    else {overview();draw();}
  });
  /** @type {{ x: number; move: boolean } | null} */
  let grab=null;
  const endOverview=(/** @type {PointerEvent} */ e)=>{
    if(!grab) return;
    const down=grab;grab=null;resume();
    if(down.move&&Math.abs(e.clientX-down.x)>3) {
      const at=Math.max(0,Math.round((c.at??0)+total*(e.clientX-down.x)/W));
      return run('clip.move',{at});
    }
    const at=total*(e.clientX-strip.getBoundingClientRect().left)/W;
    const i=list.findIndex(q=>(q.at??0)<=at&&TK.info(q.media)&&K.geo(q,T,ck).end>at);
    if(i===k) zoom(u.span,G.at(at));
    else if(i>=0) {
      A.U.audio ||= {sel:null,fx:0,gain:-6,in:2,out:0,count:1,clip:0};
      A.U.audio.clip=i;g.paint();
    }
    return undefined;
  };
  window.S88Hold.capture(strip, e=>{
    const at=total*(e.clientX-strip.getBoundingClientRect().left)/W;
    grab={x:e.clientX,move:at>=(c.at??0)&&at<G.end};
  },{end:endOverview, cancel:()=>{grab=null;resume();overview();}});
  /** @param {string} label @param {() => void} go @param {boolean} [on] @param {string} [icon] */
  const button=(label,go,on,icon)=>{
    return h('button',{type:'button',class:'pl-b',onclick:go,'aria-label':label,
      ...(on===undefined?{}:{'aria-pressed':String(on)})},
      icon && window.S88Plain.icon(icon,16),icon?h('span',{class:'wave-caption'},label):label);
  };
  /** @template {string} V @param {string} label @param {readonly (readonly [V, string])[]} items @param {(v: V) => void} go */
  function choose(label,items,go) {
    const el=button(label+' \u25be',()=>window.S88Plain.menu(el,items.map(([v,text])=>({label:text,go:()=>go(v)})),{label}));
    return el;
  }
  /** @param {string} id @param {CommandArgs} [args] @param {{ history?: boolean; merge?: string }} [options] */
  async function run(id,args={},options={}) {
    const data={t,k,...args}, focus=document.activeElement===cv;
    try {
      const why=C.whyNot(id,data);
      if(why) return g.say(why);
      await C.exec(id,data,options);
      if(!window.S88Plain.dragging) g.paint();
      if(focus) requestAnimationFrame(()=>{ const el=body.querySelector('.wave-editor [role=application]'); if(el instanceof HTMLElement) el.focus({preventScroll:true}); });
    } catch(e) {fail(e);}
  }
  // Cache analysis on the take. Never apply late results to a replacement clip.
  async function attacks() {
    if(analyzing || u.analyzed===c.media || c.hits?.length || c.comp || !['FULL','BEATS'].includes(c.mode||'FULL')) return;
    try {
      analyzing=true;
      const found=await TK.heard(c.media);
      if(!cv.isConnected || M.song.tracks[t]?.clips?.[k]!==c || hand!==u || u.mode!=='warp'||c.hits?.length) return;
      if(drag||grab||window.S88Plain.dragging) {again=true;return;}
      const hits=TK.inside(G,found.hits);
      if(!hits.length) u.analyzed=c.media;
      if(hits.length) await run('clip.set',{set:{hits}},{history:false});
    } catch(e) {fail(e);}
    finally {analyzing=false;}
  }
  async function findTempo() {
    try {
      const {tempo,hits}=await TK.heard(c.media);
      const current=M.song.tracks[t]?.clips?.[k];
      // Warp may have filled in hits while this same analysis ran.
      if(hand!==u || current?.media!==c.media || current.from!==c.from || current.len!==c.len || current.at!==c.at) return;
      if(!tempo) return g.say(msg('clip-editor-no-tempo'));
      await run('clip.fit',{bpm:tempo.bpm,down:tempo.down,hits:TK.inside(G,hits)});
    } catch(e) {fail(e);}
  }
  const set=(/** @type {Partial<AudioClip>} */ values)=>run('clip.set',{set:values});
  const range=(/** @type {string} */ action)=>run('clip.range',{action,from:a(),end:b()});
  const split=()=>run('clip.split',{at:G.place(u.b)});
  const bounce=(/** @type {boolean} */ options)=>{
    const span=a()!==b()?{from:G.place(a()),end:G.place(b())}:null;
    const perf=window.S88Performance;
    (options?perf.bounce:perf.quick)(g,t,span?'selection':'clip',k,span);
  };
  let W=0,H=0,request=0;
  /** @type {WaveDrag | null} */
  let drag=null;
  const px=(/** @type {number} */ f)=>(f-u.start)*W/u.span;
  const frame=(/** @type {number} */ x)=>clamp(Math.round(u.start+u.span*x/W),0,G.len);
  const gainY=(/** @type {number} */ db)=>24+(H-32)*(24-db)/84;
  const cuts=()=>[0,...(c.slices||[]).map(offset).filter(f=>f>0&&f<G.len).sort((x,y)=>x-y),G.len];
  /** @param {number} [i] */
  function hear(i) {
    const ends=cuts();
    if(i!=null&&i+1>=ends.length) return;
    playSlice(c,G,i==null?a():(ends[i]??0),i==null?(b()>a()?b():G.len):(ends[i+1]??G.len)).catch(fail);
  }
  /** @param {number} s */
  function position(s) {
    const beat=Math.floor(s/4)%4+1, tick=Math.floor(s%4);
    return (1+Math.floor(s/16))+'.'+beat+(tick?'.'+(tick+1):'');
  }
  function draw() {
    if(!W || !ctx) return false;
    const q=drag?.preview||c, geo=q===c?G:K.geo(q,T,ck);
    ctx.fillStyle='#f2f5f8';ctx.fillRect(0,0,W,H);
    ctx.font='12px system-ui';
    const start=geo.place(u.start), end=geo.place(u.start+u.span);
    let step=4;
    while((end-start)/step>W/48) step*=2;
    while(step>1&&(end-start)/step<W/125) step/=2;
    for(let s=Math.ceil(start/step)*step;s<=end;s+=step) {
      const x=px(geo.at(s));
      ctx.fillStyle=s%16===0?'#b6c2d0':'#d8dfe6';ctx.fillRect(x,0,1,H);
      ctx.fillStyle='#354452';ctx.fillText(position(s),x+4,15);
    }
    const shift=geo.from-G.from, f=source(u.start)+shift, l=source(u.start+u.span)+shift;
    ctx.save();ctx.translate(0,20);
    const coarse=seed(view,c.media,u.span/W);
    view.draw(ctx,{first:Math.min(f,l),last:Math.max(f,l),reverse:!!c.rev,ink:tint,...(u.spectrum!==undefined?{spectrum:u.spectrum}:{})},W,H-20);
    ctx.restore();
    if(u.mode==='edit') {ctx.fillStyle='#193d6836';ctx.fillRect(px(a()),20,px(b())-px(a()),H);}
    ctx.fillStyle='#163051';ctx.fillRect(px(u.b),0,1.5,H);
    const line=(/** @type {[number, number][]} */ points,/** @type {string} */ color)=>{
      ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2;
      for(const [x,y] of points) ctx.lineTo(x,y);
      ctx.stroke();ctx.lineWidth=1;
    };
    if(u.mode==='fade') for(const side of /** @type {const} */ (['in','out'])) {
      const len=(side==='in'?q.fadeIn:q.fadeOut)||0;
      /** @type {[number, number][]} */
      const path=[];
      const bend=(side==='in'?q.curveIn:q.curveOut)||0;
      for(let i=0;i<=64;i++) {
        const r=i/64, v=bend<0?1-(1-r)**(4**-bend):r**(4**bend);
        const level=q.curve===2?v:Math.sin(v*Math.PI/2)**(q.curve===1?1:2);
        path.push([px(side==='in'?r*len:G.len-r*len),H-4-level*(H-30)]);
      }
      if(len) line(path,'#192936');
      if(u.mode==='fade') {
        ctx.fillStyle='#192936';ctx.fillRect(clamp((path[64]?.[0]??0)-6,0,W-12),20,12,12);
      }
    }
    if(u.mode==='gain') {
      for(const db of [24,0,-24,-48]) {
        const y=gainY(db);
        ctx.fillStyle=db?'#253c5444':'#253c5488';ctx.fillRect(0,y,W,1);
        ctx.fillStyle='#253c54';ctx.fillText(U.db(db),W-44,y+4);
      }
      /** @type {[number, number][]} */
      const points=(q.gainEnv||[]).map(([f,v])=>[px(offset(f??0)),gainY(v??0)]);
      if(c.rev) points.reverse();
      line([[Math.min(0,points[0]?.[0]??0),points[0]?.[1]??gainY(0)],...points,
        [Math.max(W,points.at(-1)?.[0]??W),points.at(-1)?.[1]??gainY(0)]],'#9c3400');
      ctx.fillStyle='#9c3400';
      for(const [x,y] of points) ctx.fillRect(x-4,y-4,8,8);
    }
    const marks=u.mode==='warp'?(q.marks||[]).map(m=>m[0]??0):u.mode==='chop'?q.slices||[]:u.mode==='groove'?grooveCuts():[];
    marks.forEach((v,i)=>{
      const x=px(offset(v));
      ctx.fillStyle=i===u.pick?'#b34207':'#192936';ctx.fillRect(x-1,21,2,H);ctx.fillRect(clamp(x-6,0,W-12),21,12,10);
    });
    // Channel labels below the handle strip, on a clear background.
    for(const [label,y] of /** @type {const} */ ([['L',46],['R',32+(H-20)/2]])) {
      ctx.fillStyle='#f2f5f8';ctx.fillRect(1,y-11,14,14);
      ctx.fillStyle='#354452';ctx.fillText(label,4,y);
    }
    const at=(/** @type {number} */ f)=>position(geo.place(f))+' \u00b7 '+U.sec(f/G.rate);
    const db=u.mode==='gain'&&u.pick!=null?q.gainEnv?.[u.pick]?.[1]:null;
    const spanText=b()>a()?at(a())+' \u2013 '+at(b()):at(u.b);
    const level=U.db(db??q.gain??0);
    readout.textContent=u.span<=W
      ?msg('clip-editor-readout-frame',{at:spanText,level,frame:source(u.b)})
      :msg('clip-editor-readout',{at:spanText,level});
    return coarse;
  }
  /** @type {Worker | null} */
  let worker=null;
  /** @param {number} i */
  function analyze(i) {
    if(!worker) worker=new Worker('clip-analysis.js');
    const w=worker;
    /** @type {Promise<void>} */
    const done=new Promise((ok,no)=>{
      w.onmessage=({data})=>{
        if(data.error) return no(Error(data.error));
        view.remember(data.part,data.levels);ok();
      };
      w.onerror=no;
      w.postMessage({part:i,x:view.parts.get(i),rate:G.rate});
    });
    return done;
  }
  async function refresh() {
    waiting=false;
    worker?.terminate();worker=null;
    overview();
    const serial=++request, l=source(u.start), r=source(u.start+u.span);
    // Fit reads only the overview. Its completed blocks repaint via picture.watch.
    if (draw() && !u.spectrum) return;
    try {
      for(let i=Math.floor(Math.min(l,r)/65536);i*65536<Math.max(l,r);i++) {
        if(!cv.isConnected||request!==serial) return;
        const spectrum=!!(u.spectrum&&!view.bands.has(i) && (u.span<=31*65536 || !view.summarized.has(i)));
        // A coarse tile is sufficient only at Fit. WaveView.load fills all
        // three levels when replacing one, even after a rapid change of zoom.
        if ((spectrum || u.span/W<4096) && !view.peaks.get(i)?.[0]?.length) view.peaks.delete(i);
        if(!spectrum && (u.span/W>=64&&view.peaks.has(i)||view.parts.has(i))) continue;
        await view.load(i,spectrum||u.span/W<64);
        if(request!==serial) return;
        if(spectrum) await analyze(i);
        if(i%8===0) {draw();await new Promise(requestAnimationFrame);}
      }
      if(serial===request) draw();
    } catch(e) {
      if(serial===request) {waiting=retry=true;fail(e);}
    }
  }
  /** @param {number} span @param {number} [at] @param {number} [p] */
  function zoom(span,at=u.b,p=.5) {
    const size=Math.min(G.len,Math.max(16,Math.round(span)));
    port.put(at-p*size,size);
  }
  const port=viewport(cv,room,t,()=>k,u,G.len,16,refresh);
  function close() {
    ++request;
    releases.delete(root);updaters.delete(root);
    port.stop();stop();stopPinch?.();worker?.terminate();observer.disconnect();
    if (hand===u) hand=undefined;
  }
  function resize() {
    if(!cv.isConnected) {close();return;}
    W=cv.clientWidth;H=cv.clientHeight;
    const d=Math.min(devicePixelRatio,2);
    cv.width=W*d;cv.height=H*d;ctx?.scale(d,d);refresh();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(cv);
  const stopPinch=gestures(cv,cv,G.len,16,u,port.put);
  releases.set(root,{close,media:c.media});
  /** @param {number} v */
  function snap(v) {
    if(u.snap==='beat') return clamp(Math.round(G.at(4*Math.round(G.place(v)/4))),0,G.len);
    if(u.snap==='onset'&&u.hits?.length)
      return u.hits.reduce((x,y)=>Math.abs(x-v)<Math.abs(y-v)?x:y);
    return v;
  }
  const pins=()=>u.mode==='warp'?(c.marks||[]).map(m=>m[0]??0):
    u.mode==='gain'?(c.gainEnv||[]).map(m=>m[0]??0):(c.slices||[]).filter(f=>f>G.from&&f<G.from+G.len);
  function remove() {
    const pick=u.pick ?? -1;
    if(pins()[pick]==null) return g.say(msg('clip-editor-choose-marker'));
    if(u.mode==='warp') run('clip.unmark',{i:pick});
    else if(u.mode==='gain') run('clip.gainEnv',{points:(c.gainEnv||[]).filter((_,i)=>i!==pick)});
    else run('clip.slice',{points:pins().filter((_,i)=>i!==pick)});
    u.pick=-1;
  }
  /** @param {PointerEvent} e */
  function move(e) {
    if(!drag||e.pointerId!==drag.id) return;
    const rect=cv.getBoundingClientRect(), x=e.clientX-rect.left,y=e.clientY-rect.top;
    const f=frame(x), at=snap(f), d=drag;
    if(d.slip) {
      d.by=Math.round((d.x-x)*u.span/W)*(c.rev?-1:1);
      d.preview=K.slip(c,d.by,T,ck);
      draw();
      return;
    }
    if(u.mode==='pan') return zoom(u.span,d.start+(d.x-x)*u.span/W,0);
    u.b=at;
    if(u.mode!=='edit') u.a=at;
    if(u.mode==='fade') {
      const side=d.incoming?'in':'out';
      d.set=side==='in'?{fadeIn:at,curveIn:clamp((y-20)/(H-20)*2-1,-1,1)}:{fadeOut:G.len-at,curveOut:clamp((y-20)/(H-20)*2-1,-1,1)};
      d.preview={...c,...d.set};
    } else if(u.mode==='gain') {
      const db=Math.round(clamp(24-84*(y-24)/(H-32),-60,24)*10)/10;
      const points=(c.gainEnv||[]).filter(([p],i)=>i!==d.point&&p!==source(f));
      points.push([source(f),db]);points.sort((a,b)=>(a[0]??0)-(b[0]??0));
      u.pick=points.findIndex(p=>p[0]===source(f));
      d.preview={...c,gainEnv:points};
    } else if(u.mode==='warp'&&d.i>=0) {
      d.at=G.place(at);
      d.preview=K.moveMark(c,d.i,d.at,T,ck);
    } else if(u.mode==='chop') {
      const slices=pins().filter((_,i)=>i!==d.i);
      slices.push(source(at));slices.sort((x,y)=>x-y);
      d.preview={...c,slices};
      u.pick=slices.indexOf(source(at));
    }
    draw();
  }
  const endWave=async (/** @type {PointerEvent} */ e)=>{
    if(!drag||drag.id!==e.pointerId) return;
    move(e);
    const d=drag;drag=null;resume();
    if(d.i>=0 && ['gain','warp','chop'].includes(u.mode) &&
       Math.hypot(e.clientX-cv.getBoundingClientRect().left-d.x,e.clientY-d.y)<3) {
      u.pick=d.i;
      u.a=u.b=offset(pins()[d.i]??0);
      draw();
      return;
    }
    if(d.slip) return run('clip.slip',{by:d.by});
    if(u.mode==='fade') return set(d.set||{});
    if(u.mode==='gain') return run('clip.gainEnv',{points:d.preview?.gainEnv});
    if(u.mode==='chop') return run('clip.slice',{points:d.preview?.slices});
    if(u.mode==='warp') return d.i<0?run('clip.mark',{frame:source(u.b),anchor:true}):run('clip.markMove',{i:d.i,at:d.at});
    if(u.snap==='zero'&&u.mode==='edit') {
      const near=async (/** @type {number} */ v)=>clamp(offset(await view.crossing(source(v),Math.ceil(G.rate*.005))),0,G.len);
      try {[u.a,u.b]=await Promise.all([near(u.a),near(u.b)]);} catch(e) {fail(e);}
    }
    draw();
  };
  window.S88Hold.capture(cv, e=>{
    cv.focus({preventScroll:true});
    const x=e.clientX-cv.getBoundingClientRect().left;
    const nearest=(/** @type {number[]} */ values)=>values.reduce((best,v,i)=>Math.abs(px(offset(v))-x)<(best<0?22:Math.abs(px(offset(values[best]??0))-x))?i:best,-1);
    const i=nearest(pins());
    u.pick=i;
    drag={x,id:e.pointerId,slip:u.mode==='edit'&&e.altKey,start:u.start,i,incoming:x<W/2,point:i,y:e.clientY};
    if(!e.shiftKey&&u.mode==='edit'&&!drag.slip) u.a=snap(frame(x));
    move(e);
  },{move, end:endWave, cancel:()=>{drag=null;resume();draw();}});
  /** @type {Record<string, () => void>} */
  const actions={cut:()=>range('cut'),copy:()=>range('copy'),paste:()=>range('paste'),
    trim:()=>range('trim'),silence:()=>range('silence'),reverse:()=>a()===b()?run('clip.reverse'):range('reverse'),
    ripple:()=>range('ripple'),crossfade:()=>run('clip.crossfade'),
    peak:()=>run('clip.normalize',{mode:'peak',target:-1}),
    lufs:()=>run('clip.normalize',{mode:'LUFS',target:-14,truePeak:-1}),
    duplicate:()=>run('clip.duplicate'),mute:()=>run('clip.mute'),
    remove:()=>run('clip.remove'),
    consolidate:()=>run('clip.consolidate',{from:G.place(a()),end:a()===b()?G.end:G.place(b())})};
  const grooveCuts=()=>cuts().length>2?pins():u.detected||[];
  /** @param {string} to @param {CommandArgs} [options] */
  function slice(to,options) { return run('clip.slice',{to,...(to==='groove'?{points:grooveCuts()}:{}),...options}); }
  /** @param {string} key @returns {number} */
  function setting(key) {
    if(key==='speed') return 12*Math.log2(K.speed(c,T,ck));
    if(key==='loopXfade') return 1000*(c.loopXfade||0)/G.rate;
    if(key==='sensitivity') return u.sens;
    if(key==='amount') return u.amount??100;
    if(key==='loops') return c.loops??1;
    if(key==='grain') return c.grain??100;
    if(key==='flux') return c.flux??25;
    if(key==='gain') return c.gain??0;
    if(key==='pitch') return c.pitch??0;
    if(key==='formant') return c.formant??0;
    return 0;
  }
  /** @type {Record<string, string>} */
  const SNAP_KEY={free:'clip-editor-snap-free',beat:'clip-editor-snap-beat',zero:'clip-editor-snap-zero',onset:'clip-editor-snap-onset'};
  const MODE_KEY={edit:'clip-editor-mode-edit',pan:'clip-editor-mode-pan',fade:'clip-editor-mode-fade',gain:'clip-editor-mode-gain',warp:'clip-editor-mode-warp',chop:'clip-editor-mode-chop'};
  /** @type {Record<string, string>} */
  const HELP_KEY={edit:'clip-editor-help-edit',pan:'clip-editor-help-pan',fade:'clip-editor-help-fade',gain:'clip-editor-help-gain',warp:'clip-editor-help-warp',chop:'clip-editor-help-chop',groove:'clip-editor-help-groove'};
  const EDIT_BTNS=/** @type {const} */ ([['cut','clip-editor-cut',''],['copy','clip-editor-copy','copy'],['paste','clip-editor-paste',''],['trim','clip-editor-trim',''],['silence','clip-editor-silence',''],['reverse','clip-editor-reverse','flip']]);
  const MORE_KEYS=/** @type {const} */ ([['ripple','clip-editor-ripple-delete'],['crossfade','clip-editor-crossfade'],['peak','clip-editor-peak-1db'],['lufs','clip-editor-lufs-14'],['duplicate','clip-editor-duplicate'],['mute','clip-editor-mute'],['remove','clip-editor-delete-clip'],['consolidate','clip-editor-consolidate']]);
  const CURVE_KEYS=/** @type {const} */ (['clip-editor-curve-smooth','clip-editor-curve-power','clip-editor-curve-linear']);
  function controls() {
    shown=layout();
    root.dataset.mode=(u.mode[0]||'').toUpperCase()+u.mode.slice(1);
    const mode=u.mode, full=!c.mode||c.mode==='FULL';
    const snapItems=/** @type {const} */ (['free','beat','zero','onset']).map(v=>/** @type {const} */ ([v,msg(SNAP_KEY[v]||'clip-editor-snap-free')]));
    top.replaceChildren(
      button(msg('clip-editor-play'),()=>hear(),undefined,'play'),
      ...(c.passes?.length?[button(msg('recording-takes'),()=>run('comp.make'),undefined,'layers')]:[]),
      button('\u2212',()=>zoom(u.span*4),undefined,'zoomout'),
      button('+',()=>zoom(u.span/4),undefined,'zoomin'),
      button(msg('clip-editor-fit'),()=>zoom(b()-a()||G.len,a(),0)),
      button(msg('clip-editor-samples'),()=>zoom(W/8),undefined,'audio'),
      choose(msg(SNAP_KEY[u.snap]||'clip-editor-snap-free'),snapItems,async value=>{
        if(value==='onset') {
          try {u.hits=(await TK.heard(c.media,u.sens)).hits.map(offset).filter(f=>f>=0&&f<=G.len);}
          catch(e) {return fail(e);}
          if(!u.hits.length) return g.say(msg('clip-editor-no-attacks'));
        }
        u.snap=value;controls();
      }),
      button(msg('clip-editor-bounce'),()=>bounce(false),undefined,'export'),
      readout
    );
    top.insertBefore(button(msg('clip-editor-options'),()=>bounce(true),undefined,'more'),readout);
    modes.replaceChildren(
      .../** @type {const} */ (['edit','pan','fade','gain','warp','chop']).map(value=>button(msg(MODE_KEY[value]),()=>{
        u.mode=value;u.pick=-1;u.a=u.b;
        if(value==='warp') attacks();
        controls();draw();cv.focus({preventScroll:true});
      },mode===value||mode==='groove'&&value==='chop',value==='pan'?'side':undefined)),
      button(msg('clip-editor-spectrum'),()=>{u.spectrum=!u.spectrum;controls();refresh();},!!u.spectrum,'curve'),
      button('?',()=>{u.help=!u.help;controls();},u.help)
    );
    help.hidden=!u.help;
    const helpId=HELP_KEY[mode];
    help.textContent=helpId?msg(helpId):'';
    tools.replaceChildren();extra.replaceChildren();
    const knobs=h('div',{class:'wave-settings'});
    sliders.clear();
    /** @type {Record<string, (v: number) => string>} */
    const formatters={
      pitch:v=>U.st(Number(v.toFixed(1))),
      formant:v=>U.st(Number(v.toFixed(1))),
      speed:v=>U.st(Number(v.toFixed(1))),
      gain:v=>U.db(Number(v.toFixed(1))),
      loopXfade:v=>U.ms(Number(v.toFixed(1))),
      grain:v=>U.ms(Number(v.toFixed(1))),
      flux:v=>U.pct(Number(v.toFixed(1))),
      amount:v=>U.pct(Number(v.toFixed(1))),
      sensitivity:v=>U.pct(Number(v.toFixed(1))),
      loops:v=>U.num(Number(v.toFixed(1)))
    };
    /** @type {Record<string, number>} */
    const defs={loops:1,grain:100,flux:25,amount:100,sensitivity:50};
    /** @param {string} key @param {string} label @param {number} min @param {number} max @param {(v: number) => void} [put] */
    function control(key,label,min,max,put) {
      const id='wave.'+key+t+'.'+k;
      const fmt=formatters[key]||(v=>U.num(Number(v.toFixed(1))));
      const curve=min<0?{from:(/** @type {number} */ v)=>.5+.5*v/(v<0?-min:max),to:(/** @type {number} */ f)=>(2*f-1)*(f<.5?-min:max)}:undefined;
      const knob=window.S88Plain.range({id,label,value:setting(key),min,max,step:key==='loopXfade'?.1:1,
        curve,mid:min<0,def:defs[key]??0,color:tint,
        format:fmt,done:()=>{again=false;g.paint();},
        set:(/** @type {number} */ v)=>put?put(v):run('clip.set',{set:{[key]:key==='loopXfade'?Math.round(v*G.rate/1000):v}},{merge:id})});
      knob.removeAttribute('title');
      for(const mark of knob.querySelectorAll('[title]')) mark.removeAttribute('title');
      sliders.set(key,knob);
      knobs.append(knob);
    }
    if(mode==='edit') {
      tools.append(
        button(msg('clip-editor-split'),split),
        ...EDIT_BTNS.map(([actId,kId,ic])=>button(msg(kId),actions[actId]??(()=>{}),undefined,ic||undefined)),
        choose(msg('clip-editor-more'),MORE_KEYS.map(([actId,kId])=>/** @type {const} */ ([actId,msg(actId==='mute'&&c.mute?'clip-editor-unmute':kId)])),actId=>actions[actId]?.())
      );
      control('speed',msg('clip-control-speed'),-48,48,v=>run('clip.speed',{value:2**(v/12)},{merge:'speed'+t+'.'+k}));
      control('loops',msg('clip-editor-loops'),1,64);
    } else if(mode==='pan') {
      tools.append(button(msg('clip-editor-start'),()=>zoom(u.span,0,0)),button(msg('clip-editor-end'),()=>zoom(u.span,G.len,1)));
    } else if(mode==='gain') {
      tools.append(
        button(msg('clip-editor-remove-point'),remove),
        button(msg('clip-editor-reset-line'),()=>run('clip.gainEnv',{points:[]})),
        button(msg('clip-editor-peak-1db'),actions.peak??(()=>{})),
        button(msg('clip-editor-lufs-14-short'),actions.lufs??(()=>{}))
      );
      control('gain',msg('clip-editor-gain'),-60,24);
    } else if(mode==='fade') {
      tools.append(button(msg('clip-editor-crossfade'),actions.crossfade??(()=>{})),button(msg('clip-editor-reset-fades'),()=>set({fadeIn:0,fadeOut:0,curveIn:0,curveOut:0})));
      const curveItems=/** @type {const} */ ([['0',msg(CURVE_KEYS[0])],['1',msg(CURVE_KEYS[1])],['2',msg(CURVE_KEYS[2])]]);
      tools.append(choose(msg(CURVE_KEYS[c.curve||0]||CURVE_KEYS[0]),curveItems,v=>set({curve:Number(v)})));
      control('loopXfade',msg('clip-editor-loop-blend'),0,1000*Math.min(48000,Math.floor(G.len/2))/G.rate);
    } else if(mode==='warp') {
      const warpModes=/** @type {const} */ (['FULL','BEATS','TONES','REPITCH','TEXTURE']).map(v=>/** @type {const} */ ([v,v]));
      tools.append(
        choose(c.mode||'FULL',warpModes,wmode=>set({mode:wmode})),
        button(msg('clip-editor-remove-pin'),remove),
        button(msg('clip-editor-clear-pins'),()=>run('clip.unmark'))
      );
      tools.append(
        button(msg('clip-editor-find-tempo'),findTempo),
        button(msg(c.lock===0?'clip-editor-follow':'clip-editor-free-time'),()=>set({lock:+(c.lock===0)}),c.lock!==0)
      );
      tools.append(button(msg('clip-editor-straighten'),async()=>{
        try {
          const hits=c.hits?.length?c.hits:TK.inside(G,(await TK.heard(c.media)).hits);
          if(hand===u) await run('clip.straighten',{hits});
        } catch(e) {fail(e);}
      }));
      if(!room) tools.append(button(msg('clip-editor-tune-notes'),()=>{g.U.tuneClip=t;g.paint();}));
      control('pitch',msg('clip-control-pitch'),-48,48);
      if(c.mode==='TEXTURE') {
        control('grain',msg('clip-editor-grain'),10,500);
        control('flux',msg('clip-editor-flux'),0,100);
      }
      if(full) control('formant',msg('clip-editor-formant'),-12,12);
    } else if(mode==='chop') {
      /** @type {Record<string, number>} */
      const grids={bar:16,beat:4,'1/8':2,'1/16':1,'1/32':.5};
      const gridItems=/** @type {const} */ ([['bar',msg('clip-editor-bar')],['beat',msg('clip-editor-snap-beat')],['1/8','1/8'],['1/16','1/16'],['1/32','1/32']]);
      tools.append(
        button(msg('clip-editor-find-attacks'),()=>slice('markers',{by:'transients',sensitivity:u.sens}),undefined,'search'),
        choose(msg('clip-editor-grid'),gridItems,grid=>slice('markers',{by:'grid',grid:grids[grid]})),
        button(msg('clip-editor-remove-cut'),remove),
        button(msg('clip-editor-clear'),()=>slice('markers',{points:[]}))
      );
      tools.append(button(msg('clip-editor-best-16'),()=>slice('markers',{by:'transients',best:16,sensitivity:u.sens})));
      control('sensitivity',msg('clip-editor-sensitivity'),0,100,v=>{u.sens=v;});
      for(const [value,kId,ic] of /** @type {const} */ ([['sampler','clip-editor-sampler',''],['kit','clip-editor-drum-pads','drum'],['clips','clip-editor-clips','']]))
        tools.append(button(msg(kId),()=>slice(value),undefined,ic||undefined));
      tools.append(button(msg('clip-editor-groove'),async()=>{
        if(cuts().length===2) {
          // Preview the same points Apply will use, without editing the source.
          try {
            const result=await TK.heard(c.media,u.sens);
            if(!cv.isConnected||u.mode!=='chop'||drag||grab||window.S88Plain.dragging) return;
            u.detected=result.hits.filter(f=>f>G.from+G.rate*.005&&f<G.from+G.len).slice(0,255);
            if(!u.detected.length) return g.say(msg('clip-editor-no-more-attacks'));
          } catch(e) {return fail(e);}
        }
        u.mode='groove';u.pick=-1;controls();draw();
      }));
      const pads=h('div',{class:'wave-pads'});
      const count=cuts().length-1, pageSize=16;
      u.page=Math.min(u.page||0,Math.floor((count-1)/pageSize));
      if(count>pageSize) tools.append(button((u.page+1)+'/'+Math.ceil(count/pageSize),()=>{
        u.page=((u.page||0)+1)%Math.ceil(count/pageSize);controls();
      }));
      for(let i=u.page*pageSize;i<Math.min(count,(u.page+1)*pageSize);i++) {
        const key=matchMedia('(pointer: coarse)').matches?'':(padKeys[i%pageSize]||'').toUpperCase();
        pads.append(button(String(i+1)+(key?' '+key:''),()=>hear(i)));
      }
      extra.append(pads);
    } else if(mode==='groove') {
      const targets=M.song.tracks.flatMap((tr,i)=>tr.mode!==4&&!tr.freeze&&tr.patterns?.some(p=>p.notes?.length)?[i]:[]);
      const names=targets.map(i=>(i+1)+' \u00b7 '+(M.song.tracks[i]?.name||''));
      if(u.dest==null || !targets.includes(u.dest)) u.dest=targets[0];
      tools.append(button(msg('clip-editor-back-chop'),()=>{u.mode='chop';controls();draw();}));
      if(names.length && u.dest!=null) {
        const targetItems=targets.map((ti,idx)=>/** @type {const} */ ([String(ti),names[idx]||'']));
        tools.append(choose(names[targets.indexOf(u.dest)]||names[0]||'',targetItems,ti=>{u.dest=Number(ti);controls();}));
        control('amount',msg('clip-editor-amount'),0,100,v=>{u.amount=v;});
        tools.append(button(msg('clip-editor-apply'),()=>slice('groove',{dest:u.dest,amount:u.amount??100})));
      }
      tools.append(button(msg('clip-editor-new-track'),()=>slice('groove')));
    }
    if(full&&mode==='warp') tools.append(button(msg('clip-editor-keep-formants'),()=>set({formantKeep:+!c.formantKeep}),!!c.formantKeep));
    if(knobs.children.length) tools.append(knobs);
  }
  cv.onkeydown=e=>{
    const key=e.key.toLowerCase(), cmd=e.ctrlKey||e.metaKey;
    /** @type {Record<string, string>} */
    const editKeys={x:'cut',c:'copy',v:'paste'};
    if(cmd&&key in editKeys) range(editKeys[key]||'cut');
    else if(cmd&&key==='a') {u.a=0;u.b=G.len;draw();}
    else if(cmd) return;
    else if(key===' '&&!e.repeat) hear();
    else if(u.mode==='edit'&&key==='r') run('clip.reverse');
    else if(u.mode==='chop'&&padKeys.includes(key)) hear((u.page||0)*16+padKeys.indexOf(key));
    else if(key==='s') split();
    else if(key==='delete'||key==='backspace') {
      if(['chop','warp','gain'].includes(u.mode)) remove();
      else range('cut');
    } else if(key==='arrowleft'||key==='arrowright') {
      u.b=clamp(u.b+(key==='arrowleft'?-1:1),0,G.len);
      if(!e.shiftKey) u.a=u.b;
      if(px(u.b)<0||px(u.b)>W) zoom(u.span);
      else draw();
    } else if(key==='+'||key==='='||key==='-') zoom(u.span*(key==='-'?4:.25));
    else if(key==='escape') {++audition;voice?.stop();u.a=u.b;draw();}
    else return;
    e.preventDefault();e.stopPropagation();
  };
  controls();resize();
  if(u.mode==='warp') attacks();
}
window.S88DawClips = { picture, inputMeter, preview, draw, trimPreview, editor, compPanel, closeComp, closeEditors, compAudition };

})();
