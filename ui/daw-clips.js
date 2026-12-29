// RECORDINGS ON THE PAGE: the picture of a recording's sound, wherever one is drawn (its clip in the song, its card in the drawer, the
// recording room), and the drawer of a row that plays them: a card for each clip, with its sound, its level and its fades.
// Every change is a clip.* command. Plugged in with S88Daw.plug('sound', ...). Defines window.S88DawClips:
//   picture       { come: how often one has come, wave(ctx, clip, geo, x0, x1, y, h, step, W, ink), ready(clip), state(clip) (0 not here, 1 here, 2 drawn), watch(fn) -> stop }  fn: one has come or been read
//   draw(ctx, t, i, w, h, ink)   clip I of row T, over a picture W wide
(function () {
'use strict';
const msg = window.S88L10n.t;
const Units = window.S88Units;
const { h } = window.S88Plain, M = window.S88, C = window.S88C, K = window.S88Clips, TK = window.S88Takes, PEAK = TK.PEAK, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const T = { rate: id => (TK.info(id) || {}).rate || 48000, len: id => (TK.info(id) || {}).frames || 0 };
// ======================================================================= the picture of a sound: loudest and quietest of every 64 frames
// (all that comes in one frame is drawn together, for it is the whole song that is drawn again)
const pics = new Map(); const watching = new Set(); let due = 0;
const drawn = () => { due ||= requestAnimationFrame(() => { due = 0; ++picture.come; for (const f of watching) f(); }); };
function peaks(id) {
  const p = pics.get(id); if (p) return p.data;
  const t = TK.info(id); if (!t) return null;
  const made = TK.picture(id); if (made && made.length === Math.ceil(t.frames / PEAK) * 2) { pics.set(id, { data: made }); return made; }
  const e = { data: null }, d = new Float32Array(Math.ceil(t.frames / PEAK) * 2); pics.set(id, e);
  TK.read(id, (x, at) => { TK.outlined(x, at, d); return new Promise(ok => setTimeout(ok, 0)); }) // (a part at a time: the music goes on)
    .then(() => { e.data = d; drawn(); }, () => { pics.delete(id); });
  return null;
}
/** a clip's sound between two pixels, as loud as it is heard: its level and its fades are in the picture. step(x): the song there */
function wave(g, c, G, x0, x1, y, ht, step, W, ink) {
  const d = peaks(c.media), mid = y + ht / 2, amp = ht / 2 * Math.pow(10, (c.gain || 0) / 20), a = Math.max(Math.floor(x0), 0), b = Math.min(Math.ceil(x1), W); g.fillStyle = ink;
  if (!d) { g.fillRect(a, mid, Math.max(0, b - a), 1); return; }
  const frame = v => { const p = clamp(Math.floor(v / G.len + 1e-9), 0, G.loops - 1), u = clamp(v - p * G.len, 0, G.len); return c.rev ? G.from + G.len - u : G.from + u; };
  const fi = c.fadeIn || 0, fo = c.fadeOut || 0, all = G.len * G.loops; let v0 = G.at(step(a)), f0 = frame(v0);
  for (let x = a; x < b; ++x) {
    const v1 = G.at(step(x + 1)), f1 = frame(v1); let p = Math.floor(Math.min(f0, f1) / PEAK), q = Math.ceil(Math.max(f0, f1) / PEAK), lo = 0, hi = 0; if (q <= p || q - p > all / PEAK / 2) q = p + 1; // (where a loop begins again, not the whole sound at once)
    for (let i = Math.max(0, p), by = Math.max(1, Math.floor((q - p) / 64)); i < q && i * 2 < d.length; i += by) { if (d[i * 2] < lo) lo = d[i * 2]; if (d[i * 2 + 1] > hi) hi = d[i * 2 + 1]; }
    const e = (fi && v0 < fi ? clamp(v0 / fi, 0, 1) : 1) * (fo && all - v0 < fo ? clamp((all - v0) / fo, 0, 1) : 1) * amp, up = clamp(hi * e, 0, ht / 2 - 2), dn = clamp(-lo * e, 0, ht / 2 - 2);
    g.fillRect(x, mid - up, 1, Math.max(1, up + dn)); v0 = v1; f0 = f1;
  }
}
/** a recording has come: what waits for it is drawn. The list is read again more often than another is in it */
let had = '';
M.onTakesDrawn = () => { const now = M.takes.map(t => t.id + ':' + t.frames).join(); if (now === had) return; had = now; drawn(); };
const picture = { come: 0, wave, state: c => (picture.ready(c) ? 2 : TK.info(c.media) ? 1 : 0), ready: c => !!peaks(c.media), watch: f => { watching.add(f); return () => watching.delete(f); } };
function draw(g, t, i, w, ht, ink) {
  const c = ((M.song.tracks[t] || {}).clips || [])[i]; if (!c || !TK.info(c.media)) return false;
  const G = K.geo(c, T, K.clock(M.song, M.tempoMap(M.song))); wave(g, c, G, 0, w, 0, ht, x => c.at + (G.end - c.at) * x / w, w, ink); return picture.ready(c);
}
/** The edge under the hand, in bars. A take can run out, and a loop can only grow by whole passes.
 * Keep the clock for the drag and use the same frame limits as clip.trim. */
function trimPreview(c) {
  if (!TK.info(c.media)) return null;
  const clock = K.clock(M.song, M.tempoMap(M.song));
  return (end, from, to) => {
    const q = end === 'from' ? K.trimStart(c, from * 16, T, clock) : K.trimEnd(c, to * 16, T, clock);
    return [q.at / 16, K.geo(q, T, clock).end / 16];
  };
}
// The view is shared by the Clip drawer and Recording. Frames on screen run
// left to right in playback order. Only source markers use absolute frames.
let hand, pool, voice, audition=0;
const padKeys='asdfghjkl;zxcvbnm,./qwertyuiop[]';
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
    const off=(start+i)%65536, n=Math.min(length-i,part.length/2-off);
    if(n<=0) throw Error('This recording is missing');
    for(let ch=0;ch<2;ch++) {
      const out=buf.getChannelData(ch);
      for(let j=0;j<n;j++) out[c.rev?length-1-i-j:i+j]=part[2*(off+j)+ch];
    }
    i+=n;
  }
  voice=pool.createBufferSource();
  voice.buffer=buf;
  voice.connect(pool.destination);
  voice.start();
}
async function editor(body,g,t,room=false) {
  const A=window.S88App, list=M.song.tracks[t].clips;
  const k=list[A.U.audio?.clip]?A.U.audio.clip:0, c=list[k];
  const root=h('div',{class:'wave-editor'});
  body.replaceChildren(root);
  const fail=e=>g.say(e.message||String(e));
  if(!c||!TK.info(c.media)) {root.textContent='Waiting for the recording…';return;}
  try {await window.S88Rooms.need('kit/wave-view.js','kit/wave-view.css');}
  catch(e) {return fail(e);}
  if(!root.isConnected) return;
  const ck=K.clock(M.song,M.tempoMap(M.song)), G=K.geo(c,T,ck);
  const key=[t,k,c.media,G.from,G.len,c.rev||0].join('/');
  const view=hand?.media===c.media && hand.view.source.frames===G.all?hand.view:new window.S88WaveView({frames:G.all,read:i=>TK.part(c.media,i)});
  if(hand?.key!==key || hand.view!==view) hand={key,view,media:c.media,a:0,b:0,start:0,span:G.len,mode:'Edit',snap:'Free',sens:50,help:false};
  const u=hand, source=f=>G.from+(c.rev?G.len-f:f), offset=f=>c.rev?G.from+G.len-f:f-G.from;
  const a=()=>Math.min(u.a,u.b), b=()=>Math.max(u.a,u.b);
  const tint=g.color(t), cv=h('canvas',{tabindex:0,'aria-label':'Stereo waveform',role:'application'});
  const top=h('div',{class:'wave-tools'}), modes=h('div',{class:'wave-tools'});
  const tools=h('div',{class:'wave-tools'}), extra=h('div'), readout=h('output');
  const help=h('p'), ctx=cv.getContext('2d');
  const strip=h('canvas',{class:'wave-overview','aria-label':'Whole track',role:'img'});
  root.append(top,strip,cv,modes,tools,extra,help);
  const bars=Math.max(1,M.song.sections.reduce((n,sec)=>n+sec.bars*(sec.repeat||1),0));
  const total=16*bars;
  function overview() {
    strip.width=W;strip.height=44;
    const ink=strip.getContext('2d');
    ink.fillStyle='#f2f5f8';ink.fillRect(0,0,W,44);
    for(const clip of list) {
      if(!TK.info(clip.media)) continue;
      const geo=K.geo(clip,T,ck);
      wave(ink,clip,geo,W*clip.at/total,W*geo.end/total,0,44,x=>x*total/W,W,clip===c?tint:'#798490');
    }
    ink.strokeStyle='#192936';
    ink.strokeRect(W*G.place(u.start)/total,.5,Math.max(2,(G.place(u.start+u.span)-G.place(u.start))*W/total),43);
  }
  const stop=picture.watch(()=>{if(!cv.isConnected) stop();else overview();});
  strip.onclick=e=>{
    const at=total*(e.clientX-strip.getBoundingClientRect().left)/W;
    const i=list.findIndex(q=>q.at<=at&&TK.info(q.media)&&K.geo(q,T,ck).end>at);
    if(i===k) zoom(u.span,G.at(at));
    else if(i>=0) {
      A.U.audio ||= {sel:null,fx:0,gain:-6,in:2,out:0,count:1};
      A.U.audio.clip=i;g.paint();
    }
  };
  const button=(label,go,on)=>h('button',{type:'button',class:'pl-b pl-q',onclick:go,
    ...(on===undefined?{}:{'aria-pressed':String(on)})},label);
  function choose(label,values,go) {
    const el=button(label+' ▾',()=>window.S88Plain.menu(el,values.map(v=>({label:v,go:()=>go(v)})),{label}));
    return el;
  }
  async function run(id,args={},options={}) {
    const data={t,k,...args}, focus=document.activeElement===cv;
    try {
      const why=C.whyNot(id,data);
      if(why) return g.say(why);
      await C.exec(id,data,options);
      if(!window.S88Plain.dragging) g.paint();
      if(focus) requestAnimationFrame(()=>body.querySelector('.wave-editor canvas')?.focus({preventScroll:true}));
    } catch(e) {fail(e);}
  }
  const set=values=>run('clip.set',{set:values});
  const range=action=>run('clip.range',{action,from:a(),end:b()});
  const split=()=>run('clip.split',{at:G.place(u.b)});
  const bounce=options=>{
    const span=a()!==b()?{from:G.place(a()),end:G.place(b())}:null;
    const perf=window.S88Performance;
    (options?perf.bounce:perf.quick)(g,t,span?'selection':'clip',k,span);
  };
  let W,H,drag=null,request=0;
  const px=f=>(f-u.start)*W/u.span;
  const frame=x=>clamp(Math.round(u.start+u.span*x/W),0,G.len);
  const gainY=db=>24+(H-32)*(24-db)/84;
  const cuts=()=>[0,...(c.slices||[]).map(offset).filter(f=>f>0&&f<G.len).sort((x,y)=>x-y),G.len];
  const hear=i=>{
    const ends=cuts();
    if(i!=null&&i+1>=ends.length) return;
    playSlice(c,G,i==null?a():ends[i],i==null?(b()>a()?b():G.len):ends[i+1]).catch(fail);
  };
  function draw() {
    if(!W) return;
    const q=drag?.preview||c, geo=q===c?G:K.geo(q,T,ck);
    ctx.fillStyle='#f2f5f8';ctx.fillRect(0,0,W,H);
    ctx.font='12px system-ui';
    const start=geo.place(u.start), end=geo.place(u.start+u.span);
    let step=4;
    while((end-start)/step>W/48) step*=2;
    while(step>.25&&(end-start)/step<W/125) step/=2;
    for(let s=Math.ceil(start/step)*step;s<=end;s+=step) {
      const x=px(geo.at(s));
      ctx.fillStyle=s%16===0?'#b6c2d0':'#d8dfe6';ctx.fillRect(x,0,1,H);
      ctx.fillStyle='#354452';ctx.fillText(1+Math.floor(s/16)+'.'+(1+s%16/4),x+4,15);
    }
    const shift=geo.from-G.from, f=source(u.start)+shift, l=source(u.start+u.span)+shift;
    ctx.save();ctx.translate(0,20);
    view.draw(ctx,{first:Math.min(f,l),last:Math.max(f,l),reverse:!!c.rev,ink:tint,spectrum:u.spectrum},W,H-20);
    ctx.restore();
    ctx.fillStyle='#193d6836';ctx.fillRect(px(a()),20,px(b())-px(a()),H);
    ctx.fillStyle='#163051';ctx.fillRect(px(u.b),0,1.5,H);
    const line=(points,color)=>{
      ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2;
      for(const [x,y] of points) ctx.lineTo(x,y);
      ctx.stroke();ctx.lineWidth=1;
    };
    if(u.mode==='Fade'||q.fadeIn||q.fadeOut) for(const side of ['In','Out']) {
      const len=q['fade'+side]||0, path=[];
      for(let i=0;i<=64;i++) {
        const r=i/64, v=r**(4**(q['curve'+side]||0));
        const level=q.curve===2?v:Math.sin(v*Math.PI/2)**(q.curve===1?1:2);
        path.push([px(side==='In'?r*len:G.len-r*len),H-4-level*(H-30)]);
      }
      if(len) line(path,'#192936');
      if(u.mode==='Fade') {
        ctx.fillStyle='#192936';ctx.fillRect(clamp(path[64][0]-6,0,W-12),20,12,12);
      }
    }
    if(u.mode==='Gain'||q.gainEnv?.length) {
      const points=(q.gainEnv||[]).map(([f,v])=>[px(offset(f)),gainY(v)]);
      if(c.rev) points.reverse();
      line([[Math.min(0,points[0]?.[0]??0),points[0]?.[1]??gainY(0)],...points,
        [Math.max(W,points.at(-1)?.[0]??W),points.at(-1)?.[1]??gainY(0)]],'#9c3400');
      ctx.fillStyle='#9c3400';
      for(const [x,y] of points) ctx.fillRect(x-4,y-4,8,8);
    }
    const marks=u.mode==='Warp'?(q.marks||[]).map(m=>m[0]):u.mode==='Chop'?q.slices||[]:[];
    marks.forEach((v,i)=>{
      const x=px(offset(v));
      ctx.fillStyle=i===u.pick?'#b34207':'#192936';ctx.fillRect(x-1,0,2,H);ctx.fillRect(x-6,0,12,10);
    });
    readout.textContent=(b()>a()?a()+' – '+b():u.b)+' / '+G.len;
  }
  let worker;
  function analyze(i) {
    if(!worker) worker=new Worker('clip-analysis.js');
    return new Promise((ok,no)=>{
      worker.onmessage=({data})=>{
        if(data.error) return no(Error(data.error));
        view.remember(data.part,data.levels);ok();
      };
      worker.onerror=no;
      worker.postMessage({part:i,x:view.parts.get(i),rate:G.rate});
    });
  }
  async function refresh() {
    worker?.terminate();worker=null;
    overview();
    const serial=++request, l=source(u.start), r=source(u.start+u.span);
    draw();
    try {
      for(let i=Math.floor(Math.min(l,r)/65536);i*65536<Math.max(l,r);i++) {
        if(!cv.isConnected||request!==serial) return;
        const spectrum=u.spectrum&&!view.bands.has(i);
        if(!spectrum && (u.span/W>=64&&view.peaks.has(i)||view.parts.has(i))) continue;
        await view.load(i,spectrum||u.span/W<64);
        if(request!==serial) return;
        if(spectrum) await analyze(i);
        if(i%8===0) {draw();await new Promise(requestAnimationFrame);}
      }
      if(serial===request) draw();
    } catch(e) {fail(e);}
  }
  function zoom(span,at=u.b,p=.5) {
    u.span=Math.min(G.len,Math.max(16,Math.round(span)));
    u.start=clamp(Math.round(at-p*u.span),0,G.len-u.span);
    refresh();
  }
  function resize() {
    if(!cv.isConnected) {stop();worker?.terminate();observer.disconnect();return;}
    W=cv.clientWidth;H=cv.clientHeight;
    const d=Math.min(devicePixelRatio,2);
    cv.width=W*d;cv.height=H*d;ctx.scale(d,d);refresh();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(cv);
  cv.onwheel=e=>{
    e.preventDefault();
    const x=e.clientX-cv.getBoundingClientRect().left;
    if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))
      zoom(u.span,u.start+(e.deltaX||e.deltaY)*u.span/W,0);
    else zoom(u.span*2**clamp(e.deltaY/120,-2,2),frame(x),x/W);
  };
  function snap(v) {
    if(u.snap==='Beat') return clamp(Math.round(G.at(4*Math.round(G.place(v)/4))),0,G.len);
    if(u.snap==='Onset'&&u.hits?.length)
      return u.hits.reduce((x,y)=>Math.abs(x-v)<Math.abs(y-v)?x:y);
    return v;
  }
  const pins=()=>u.mode==='Warp'?(c.marks||[]).map(m=>m[0]):
    u.mode==='Gain'?(c.gainEnv||[]).map(m=>m[0]):(c.slices||[]).filter(f=>f>G.from&&f<G.from+G.len);
  function remove() {
    if(pins()[u.pick]==null) return g.say('Choose a marker');
    if(u.mode==='Warp') run('clip.unmark',{i:u.pick});
    else if(u.mode==='Gain') run('clip.gainEnv',{points:c.gainEnv.filter((_,i)=>i!==u.pick)});
    else run('clip.slice',{points:pins().filter((_,i)=>i!==u.pick)});
    u.pick=-1;
  }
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
    if(u.mode==='Pan') return zoom(u.span,d.start+(d.x-x)*u.span/W,0);
    u.b=at;
    if(u.mode==='Fade') {
      const side=d.incoming?'In':'Out';
      d.set={['fade'+side]:d.incoming?at:G.len-at,['curve'+side]:clamp((y-20)/(H-20)*2-1,-1,1)};
      d.preview={...c,...d.set};
    } else if(u.mode==='Gain') {
      const db=Math.round(clamp(24-84*(y-24)/(H-32),-60,24)*10)/10;
      const points=(c.gainEnv||[]).filter(([p],i)=>i!==d.point&&p!==source(f));
      points.push([source(f),db]);points.sort((a,b)=>a[0]-b[0]);
      u.pick=points.findIndex(p=>p[0]===source(f));
      d.preview={...c,gainEnv:points};
    } else if(u.mode==='Warp'&&d.i>=0) {
      d.at=G.place(at);
      d.preview=K.moveMark(c,d.i,d.at,T,ck);
    } else if(u.mode==='Chop') {
      const slices=pins().filter((v,i)=>i!==d.i);
      slices.push(source(at));slices.sort((x,y)=>x-y);
      d.preview={...c,slices};
      u.pick=slices.indexOf(source(at));
    }
    draw();
  }
  cv.onpointerdown=e=>{
    if(drag||!e.isPrimary) return;
    cv.focus({preventScroll:true});
    cv.setPointerCapture(e.pointerId);
    const x=e.clientX-cv.getBoundingClientRect().left;
    const nearest=values=>values.reduce((best,v,i)=>Math.abs(px(offset(v))-x)<(best<0?22:Math.abs(px(offset(values[best]))-x))?i:best,-1);
    const i=nearest(pins());
    u.pick=i;
    drag={x,id:e.pointerId,slip:u.mode==='Edit'&&e.altKey,start:u.start,i,incoming:x<W/2,point:i,y:e.clientY};
    if(!e.shiftKey&&u.mode!=='Pan') u.a=snap(frame(x));
    move(e);
  };
  cv.onpointercancel=()=>{drag=null;draw();};
  cv.onpointerup=async e=>{
    if(!drag||drag.id!==e.pointerId) return;
    move(e);
    const d=drag;drag=null;
    if(d.i>=0 && ['Gain','Warp','Chop'].includes(u.mode) &&
       Math.hypot(e.clientX-cv.getBoundingClientRect().left-d.x,e.clientY-d.y)<3) {
      u.pick=d.i;
      u.a=u.b=offset(pins()[d.i]);
      draw();
      return;
    }
    if(d.slip) return run('clip.slip',{by:d.by});
    if(u.mode==='Fade') return set(d.set);
    if(u.mode==='Gain') return run('clip.gainEnv',{points:d.preview.gainEnv});
    if(u.mode==='Chop') return run('clip.slice',{points:d.preview.slices});
    if(u.mode==='Warp') return d.i<0?run('clip.mark',{frame:source(u.b),anchor:true}):run('clip.markMove',{i:d.i,at:d.at});
    if(u.snap==='Zero'&&u.mode==='Edit') {
      const near=async v=>clamp(offset(await view.crossing(source(v),Math.ceil(G.rate*.005))),0,G.len);
      try {[u.a,u.b]=await Promise.all([near(u.a),near(u.b)]);} catch(e) {fail(e);}
    }
    draw();
  };
  const actions={Cut:()=>range('cut'),Copy:()=>range('copy'),Paste:()=>range('paste'),
    Trim:()=>range('trim'),Silence:()=>range('silence'),Reverse:()=>a()===b()?run('clip.reverse'):range('reverse'),
    'Ripple delete':()=>range('ripple'),Crossfade:()=>run('clip.crossfade'),
    'Peak −1 dB':()=>run('clip.normalize',{mode:'peak',target:-1}),
    'Loudness −14 LUFS':()=>run('clip.normalize',{mode:'LUFS',target:-14,truePeak:-1}),
    Consolidate:()=>run('clip.consolidate',{from:G.place(a()),end:a()===b()?G.end:G.place(b())})};
  const slice=(to,options)=>run('clip.slice',{to,...options});
  function controls() {
    const mode=u.mode, full=!c.mode||c.mode==='FULL';
    top.replaceChildren(button('Play',()=>hear()),button('−',()=>zoom(u.span*4)),button('+',()=>zoom(u.span/4)),
      button('Fit',()=>zoom(b()-a()||G.len,a(),0)),button('Samples',()=>zoom(W/8)),
      choose(u.snap,['Free','Beat','Zero','Onset'],async value=>{
        if(value==='Onset') {
          try {u.hits=(await TK.heard(c.media,u.sens)).hits.map(offset).filter(f=>f>=0&&f<=G.len);}
          catch(e) {return fail(e);}
          if(!u.hits.length) return g.say('No attacks found');
        }
        u.snap=value;controls();
      }),button('Bounce',()=>bounce(false)),readout);
    if(!room) top.insertBefore(button('Options…',()=>bounce(true)),readout);
    modes.replaceChildren(...['Edit','Pan','Fade','Gain','Warp','Chop'].map(value=>button(value,()=>{
      u.mode=value;u.pick=-1;controls();draw();cv.focus({preventScroll:true});
    },mode===value)),button('Spectrum',()=>{u.spectrum=!u.spectrum;controls();refresh();},!!u.spectrum),button('?',()=>{u.help=!u.help;controls();},u.help));
    help.hidden=!u.help;
    help.textContent={
      Edit:'Drag a selection. Fit zooms to it. Tap to clear. S splits. Use the usual cut, copy and paste keys. Arrows move one frame.',
      Pan:'Drag to scroll. Zoom around the cursor with the wheel or + and −.',
      Fade:'Drag inward from either edge. Move up or down to bend the fade.',
      Gain:'Tap to add a point. Drag to change its time and level.',
      Warp:'Tap to pin a sound. Drag its pin to a new beat. The grid follows the stretch.',
      Chop:'Tap to add a cut. Drag to move it. Select a cut and press Delete to remove it. Play with A S D F …'
    }[mode];
    tools.replaceChildren();extra.replaceChildren();
    const knobs=h('div',{class:'wave-settings'});
    function control(key,label,value,min,max,put) {
      const id='wave.'+key+t+'.'+k;
      knobs.append(window.S88Controls.control({id,k:key,label,value,min,max,step:1,def:0,color:tint,
        done:g.paint,set:v=>put?put(v):run('clip.set',{set:{[key]:v}},{merge:id})}));
    }
    if(mode==='Edit') {
      tools.append(button('Split',split),...['Cut','Copy','Paste','Trim','Silence','Reverse'].map(name=>button(name,actions[name])),
        choose('More',Object.keys(actions).slice(6),name=>actions[name]()));
    } else if(mode==='Pan') {
      tools.append(button('Start',()=>zoom(u.span,0,0)),button('End',()=>zoom(u.span,G.len,1)));
    } else if(mode==='Gain') {
      tools.append(button('Remove point',remove),button('Reset line',()=>run('clip.gainEnv',{points:[]})),button('Peak −1 dB',actions['Peak −1 dB']),
        button('−14 LUFS',actions['Loudness −14 LUFS']));
      control('gain','Gain',c.gain||0,-60,24);
    } else if(mode==='Fade') {
      tools.append(button('Crossfade',actions.Crossfade),button('Reset fades',()=>set({fadeIn:0,fadeOut:0,curveIn:0,curveOut:0})));
      control('loopXfade','Loop blend',c.loopXfade||0,0,Math.min(48000,Math.floor(G.len/2)));
    } else if(mode==='Warp') {
      tools.append(choose(c.mode||'FULL',['FULL','BEATS','TONES','REPITCH','TEXTURE'],mode=>set({mode})),
        button('Remove pin',remove),button('Clear pins',()=>run('clip.unmark')));
      if(!room) tools.append(button('Tune notes',()=>{g.U.tuneClip=t;g.paint();}));
      control('pitch','Pitch',c.pitch||0,-48,48);
      if(full) control('formant','Formant',c.formant||0,-12,12);
    } else if(mode==='Chop') {
      tools.append(button('Find attacks',()=>slice('markers',{by:'transients',sensitivity:u.sens})),
        choose('Grid',['Bar','Beat','1/8','1/16','1/32'],grid=>slice('markers',{by:'grid',grid:({Bar:16,Beat:4,'1/8':2,'1/16':1,'1/32':.5})[grid]})),
        button('Remove cut',remove),button('Clear',()=>slice('markers',{points:[]})));
      const slider=h('input',{type:'range',min:0,max:100,value:u.sens,'aria-label':'Sensitivity',
        oninput:e=>{u.sens=+e.target.value;},onchange:()=>slice('markers',{by:'transients',sensitivity:u.sens})});
      tools.append(h('label',{},'Sensitivity ',slider));
      const destinations=h('div',{class:'wave-tools'});
      for(const [value,label] of [['sampler','Sampler'],['kit','Drum pads'],['clips','Clips'],['groove','Groove']])
        destinations.append(button(label,()=>slice(value)));
      const pads=h('div',{class:'wave-pads'});
      cuts().slice(0,-1).forEach((f,i)=>pads.append(button((i+1)+' '+(padKeys[i]||'').toUpperCase(),()=>hear(i))));
      extra.append(destinations,pads);
    }
    if(full&&(mode==='Warp'||room&&mode==='Edit')) tools.append(button('Keep formants',()=>set({formantKeep:+!c.formantKeep}),!!c.formantKeep));
    if(knobs.childElementCount) extra.append(knobs);
  }
  cv.onkeydown=e=>{
    const key=e.key.toLowerCase(), cmd=e.ctrlKey||e.metaKey;
    if(cmd&&'xcv'.includes(key)) range(({x:'cut',c:'copy',v:'paste'})[key]);
    else if(cmd&&key==='a') {u.a=0;u.b=G.len;draw();}
    else if(cmd) return;
    else if(key===' '&&!e.repeat) hear();
    else if(u.mode==='Chop'&&padKeys.includes(key)) hear(padKeys.indexOf(key));
    else if(key==='s') split();
    else if(key==='delete'||key==='backspace') {
      if(['Chop','Warp','Gain'].includes(u.mode)) remove();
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
}
window.S88DawClips = { picture, draw, trimPreview, editor };

window.S88Daw.plug('sound', g => {
  const t = g.U.t, tr = M.song.tracks[t]; if (!tr || tr.mode !== 4 || !(tr.clips || []).length) return []; const col = g.color(t), secs = f => (f < 0.1 ? Units.ms(f * 1000) : Units.seconds(f));
  return tr.clips.map((c, i) => {
    const rate = T.rate(c.media), len = (c.len || T.len(c.media)) / rate, run = (id, args, merge) => { C.exec(id, { k: i, ...args }, { at: { track: t }, ...(merge && { merge }) }); };
    const knob = (k, label, value, o, put) => window.S88Controls.control({ id: `clip${t}.${i}.${k}`, k, label, value, color: col, done: g.paint, ...o, set: v => run('clip.set', { set: { [k]: put ? put(v) : v } }, `clip${t}.${i}.${k}`) });
    const fade = (k, label) => knob(k, label, Math.min(2, (c[k] || 0) / rate), { min: 0, max: Math.min(2, Math.max(0.1, len / 2)), step: 0.01, def: 0, shape: 'dial', format: secs }, v => Math.round(v * rate));
    const lamp = (label, id, on) => h('button', { type: 'button', class: 'pl-b', 'data-k': id + i, 'aria-pressed': String(!!on), onclick: () => { run(id); g.paint(); } }, label);
    return { id: `clip${t}.${i}`, name: c.name || msg('clips-recording'), most: 5, actsW: i ? 150 : 290, acts: [h('button', { type: 'button', class: 'pl-b pl-q', 'data-k': 'alike' + i, onclick: () => run('library.alike', { t, clip: i }) }, msg('alike-sounds-like-this')),
      ...(i ? [] : [h('button', { type: 'button', class: 'pl-b', 'data-k': 'recs', onclick: () => g.enter('room:recording') }, msg('clips-record-and-edit'))])],
      sections: [{ w: [3, 4, 6], body: (w, ht) => {
        const cv = h('canvas', { class: 'clipwave', role: 'img', 'aria-label': msg('clips-duration', { name: c.name || msg('clips-recording'), time: secs(len) }) }), d = Math.min(2, devicePixelRatio || 1); cv.width = w * d; cv.height = ht * d; cv.style.width = w + 'px'; cv.style.height = ht + 'px';
        const show = () => { const x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); return draw(x, t, i, cv.width, cv.height, col); }; if (!show()) { const stop = picture.watch(() => { if (!cv.isConnected || show()) stop(); }); } return cv; },
        list: [h('button',{class:'pl-b',style:{'min-height':'44px'},onclick:()=>window.S88Performance.quick(g,t,'clip',i)},window.S88Plain.icon('export'),'Bounce'), knob('gain', msg('clip-control-level'), c.gain || 0, { min: -24, max: 12, def: 0, format: v => Units.db(v) }), window.S88Controls.control({ id: `clip${t}.${i}.speed`, k: 'speed', label: msg('clip-control-speed'), value: Math.log2(K.speed(c, T, K.clock(M.song, M.tempoMap(M.song)))), min: -4, max: 4, step: 1 / 12, def: 0, mid: true, color: col, done: g.paint, format: v => msg('clip-speed', { times: +(2 ** v).toFixed(2) }), set: v => run('clip.speed', { value: 2 ** v }, `clip${t}.${i}.speed`) }), knob('pitch', msg('clip-control-pitch'), c.pitch || 0, { min: -12, max: 12, def: 0, mid: true, format: v => Units.number(v, { sign: true }) }, v => Math.round(v)), fade('fadeIn', msg('clip-control-fade-in')), fade('fadeOut', msg('clip-control-fade-out')), h('div', { class: 'cliplamps' }, lamp(msg('clips-backwards'), 'clip.reverse', c.rev), lamp(msg('clips-silent'), 'clip.mute', c.mute),
          (!c.mode || c.mode==='FULL') && h('button',{class:'pl-b','aria-pressed':String(!!c.formantKeep),style:{'min-height':'44px'},
            onclick:()=>{run('clip.set',{set:{formantKeep:c.formantKeep?0:1}});g.paint();}},'Keep formants'))] }] };
  });
});
})();
