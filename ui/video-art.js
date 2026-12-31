// Smooth paths and type are rasterized at the consumer's resolution.
(function(W){
'use strict';
const faces=['guide','lean','geo','low','square','din','slab','stencil'];
const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'});
/** @param {string} text */
const letters=text=>Array.from(segmenter.segment(text),s=>s.segment);
/** @param {Song} song @param {number} t @param {number} beat */
function phrase(song,t,beat){
  let step=beat*4;
  for(const sec of song.sections){
    const len=sec.bars*16, total=len*(sec.repeat||1);
    if(step>=total){step-=total;continue;}
    const scene=song.scenes.find(sc=>sc.id===sec.scene);
    const pat=song.tracks[t]?.patterns[scene?.pats[t]??-1];
    if(!pat) break;
    const at=step%len%pat.len;
    const notes=pat.notes.slice().sort((a,b)=>a.s-b.s);
    const active=notes.find(n=>n.w && n.w!=='_' && n.s<=at && n.s+(n.l||1)>at);
    let text='',join=false,from=-1,to=-1;
    for(const n of notes){
      if(!n.w || n.w==='_') continue;
      if(n.w==='-') continue;
      if(!join && text && text.length+n.w.length>25){
        if(n.s>at && from>=0) break;
        if(n.s>at && !active) break;
        text='';from=to=-1;
      }
      if(!join && text) text+=' ';
      const start=text.length;
      text+=n.w.replace(/-$/,'');
      if(n===active){from=start;to=text.length;}
      join=n.w.endsWith('-');
    }
    return {text,from,to,active,at,notes};
  }
  return {text:'',from:-1,to:-1,active:undefined,at:0,notes:[]};
}
/** @param {Song} song @param {number} t @param {number} beat */
function lyric(song,t,beat){return phrase(song,t,beat).active?.w||'';}
const KA={LO_HZ:70,HI_HZ:1000,FLOOR:.01,CLEAR:.8};
// The pitch of a window of samples: {hz, clarity 0..1} or null (silence, noise). McLeod's normalised square
// difference: for each lag the correlation over what the two copies share, 1 when they are the same; the first peak
// nearly as high as the highest is the period (not the highest: a voice's octave below is as good a match), placed
// between samples by a parabola through its neighbours. A window of 2048 at 48 kHz holds three periods of 70 Hz.
const detect = (/** @type {Float32Array | number[]} */ buf, /** @type {number} */ rate) => {
  const n = buf.length; if (n < 256 || !(rate > 0)) return null;
  let e = 0, mean = 0; for (let i = 0; i < n; ++i) mean += (buf[i]??0); mean /= n;
  for (let i = 0; i < n; ++i) { const v = (buf[i]??0) - mean; e += v * v; }
  if (Math.sqrt(e / n) < KA.FLOOR) return null;
  const lo = Math.max(2, Math.floor(rate / KA.HI_HZ)), hi = Math.min(Math.floor(n / 2), Math.ceil(rate / KA.LO_HZ) + 1);
  const curve = new Float32Array(hi + 2);
  /** @param {number} i */
  const strength=i=>curve[i]??0;
  for (let tau = 1; tau <= hi + 1; ++tau) {
    let ac = 0, m = 0;
    for (let i = 0, k = n - tau; i < k; ++i) { const a = (buf[i]??0) - mean, b = (buf[i + tau]??0) - mean; ac += a * b; m += a * a + b * b; }
    curve[tau] = m > 0 ? 2 * ac / m : 0;
  }
  // the peaks: the highest point of each stretch above zero, after the first dip below it
  let top = 0; /** @type {number[]} */ const peaks = [];
  let tau = 1; while (tau <= hi && strength(tau) > 0) ++tau; // (lag 0's own hill)
  while (tau <= hi) {
    while (tau <= hi && strength(tau) <= 0) ++tau;
    let best = -1;
    while (tau <= hi && strength(tau) > 0) { if (best < 0 || strength(tau) > strength(best)) best = tau; ++tau; }
    if (best >= lo && best < hi && strength(best) >= strength(best - 1) && strength(best) >= strength(best + 1)) { peaks.push(best); if (strength(best) > top) top = strength(best); }
  }
  if (!peaks.length || top < KA.CLEAR) return null;
  const p=peaks.find(q=>strength(q)>=.9*top);
  if(p===undefined) return null;
  const a = strength(p - 1), b = strength(p), c = strength(p + 1), den = a - 2 * b + c, off = den ? 0.5 * (a - c) / den : 0;
  const hz = rate / (p + Math.max(-1, Math.min(1, off)));
  return hz >= KA.LO_HZ * 0.9 && hz <= KA.HI_HZ * 1.1 ? { hz, clarity: Math.min(1, b) } : null;
};

/** @param {number} n */
const color=n=>'#'+n.toString(16).padStart(6,'0');
/** @typedef {Record<string,string|number>} Style */
/** @type {WeakMap<Style,ReturnType<typeof layout>>} */
const layouts=new WeakMap();
/** @param {CanvasRenderingContext2D} ctx @param {string} text @param {Style} style */
function layout(ctx,text,style){
  const face=String(style['face']),pen=faces.includes(face);
  const parts=/[^ -~]/.test(text) && style['path']==='line' && style['unit']==='all' && Number(style['lyrics'])<0
    ?[text]:letters(text);
  ctx.textAlign='center';
  const ink=parts.map(c=>{
    const drawn=pen && /^[ -~]$/.test(c)?W.S88Type.draw(c,{face,anchor:'middle',size:100,y:50}):null;
    // A pen path measures center lines. A vertical I and a space can both
    // measure zero. Give every stroke side bearings and spaces an advance.
    if(drawn){
      const w=/^\s+$/.test(c)?36:drawn.w+(face==='lean'?32:23);
      return {c,w,path:new Path2D(drawn.d)};
    }
    const m=ctx.measureText(c);
    const ink=2*Math.max(m.actualBoundingBoxLeft||0,m.actualBoundingBoxRight||0);
    return {c,w:Math.max(m.width,ink)+5,path:null};
  });
  return {face,text,ink,total:ink.reduce((sum,k)=>sum+k.w,0)};
}
/** @param {PictureFrame} f @param {CanvasRenderingContext2D} ctx @param {Style} style @param {number} beat */
function words(f,ctx,style,beat){
  const track=Number(style['lyrics']),path=style['path'],unit=style['unit'];
  const sung=track>=0?phrase(f.song,track,f.beat):null;
  let text=sung?sung.text:String(style['text']);
  if(sung && style['bars']){
    ctx.save();
    const middle=sung.active?.n??sung.notes[0]?.n??60;
    for(const n of sung.notes){
      const x=(n.s-sung.at+8)/32;
      ctx.fillStyle=color(Number(n===sung.active?style['lit']??0xffca35:style['color']));
      ctx.fillRect(x*f.w,(.8+(middle-n.n)*.012)*f.h,(n.l||1)*f.w/32,.009*f.h);
    }
    ctx.fillRect(f.w/4,.66*f.h,2,.28*f.h);ctx.restore();
  }
  const lines=text.split(/[/\n]/);
  if(!sung && lines.length>1){
    lines.forEach((line,i)=>words(f,ctx,{...style,text:line,
      y:Number(style['y'])+(i-(lines.length-1)/2)*Number(style['size'])*1.35},beat));
    return;
  }
  const phase=beat/Number(style['period']);
  if(!sung && unit==='word') text=text.trim().split(/\s+/)[Math.floor(phase)]||'';
  if(!text) return;
  ctx.save();
  const face=String(style['face']),pt=W.S88App?.paint;
  const disk=!!pt && W.S88App.drawings.FONTS.includes(face);
  ctx.font=disk?pt.font(face,100):'100px sans-serif';
  if(disk && document.fonts && !document.fonts.check(ctx.font)){
    f.missing?.push(document.fonts.load(ctx.font).then(()=>layouts.delete(style)));
  }
  let l=layouts.get(style);
  if(!l||l.text!==text||l.face!==style['face']){
    l=layout(ctx,text,style);layouts.set(style,l);
  }
  const size=Number(style['size'])*f.h, gap=Number(style['spacing'])*100+Number(style['outline'])*30;
  const bend=Number(style['bend']),stagger=Number(style['stagger']);
  const width=Math.max(1,l.total+gap*(l.ink.length-(path==='circle'?0:1)));
  let x=-width/2+(path==='circle'?gap/2:0);
  ctx.translate(Number(style['x'])*f.w,Number(style['y'])*f.h);
  const scale=sung?Math.min(size/100,f.w*.92/width):size/100;
  ctx.scale(scale,scale);
  ctx.fillStyle=color(Number(style['color']));
  ctx.strokeStyle=color(Number(style['stroke']));
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin=ctx.lineCap='round';
  if(style['look']==='chrome'){
    const g=ctx.createLinearGradient(0,-50,0,50);
    ['#14244b','#fff','#5076bf','#14244b','#fff','#db823c'].forEach((c,i)=>g.addColorStop([0,.26,.48,.5,.54,1][i]||0,c));
    ctx.fillStyle=g;
  }
  if(style['look']==='neon'||style['look']==='airbrush'||style['look']==='shadow'){
    const drop=style['look']==='shadow';
    ctx.shadowColor=drop?String(ctx.strokeStyle):color(Number(style['color']));
    ctx.shadowBlur=size*(drop?.05:style['look']==='neon'?.15:.38);
    if(drop) ctx.shadowOffsetX=ctx.shadowOffsetY=size*.09;
  }
  let offset=0;
  for(let i=0;i<l.ink.length;i++){
    const k=l.ink[i];
    if(!k||!sung && unit==='letter' && i>phase) break;
    const at=x+k.w/2, t=at/width;
    x+=k.w+gap;
    ctx.save();
    if(sung && offset>=sung.from && offset<sung.to) ctx.fillStyle=color(Number(style['lit']??0xffca35));
    offset+=k.c.length;
    ctx.translate(Number(style['letter'+i+'X']||0)*100,
      Number(style['letter'+i+'Y']||0)*100+stagger*40*Math.sin(phase*Math.PI*2+i*.65));
    if(path==='circle'||path==='arc'){
      const span=(path==='circle'?2:bend||.7)*Math.PI;
      const r=width/span,a=t*span;
      ctx.translate(Math.sin(a)*r,((path==='circle'?0:1)-Math.cos(a))*r);
      ctx.rotate(a);
    } else if(path==='wave'){
      const z=2*Math.PI*t;
      ctx.translate(at,100*bend*Math.sin(z));
      ctx.rotate(Math.atan(200*Math.PI*bend*Math.cos(z)/width));
    } else ctx.translate(at,0);
    ctx.lineWidth=Number(style['outline'])*30+ (k.path?9:0);
    if(style['outline']) {
      if(k.path) ctx.stroke(k.path);else ctx.strokeText(k.c,0,0);
    }
    if(k.path){ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=9;ctx.stroke(k.path);}
    else if(disk) pt.letter(ctx,face,k.c,0,0,100);
    else ctx.fillText(k.c,0,0);
    ctx.restore();
  }
  ctx.restore();
}
/** @param {CanvasRenderingContext2D} ctx @param {PictureStroke} line @param {Promise<unknown>[]} [missing] */
function stroke(ctx,line,missing){
  const {width:w,height:h}=ctx.canvas,p=line.points;
  const x=(p[0]||0)*w,y=(p[1]||0)*h;
  const dx=(p.at(-2)||0)*w-x,dy=(p.at(-1)||0)*h-y;
  if(line.tool==='photo' && line.photo && /^data:image\/(png|jpeg|webp);base64,/.test(line.photo)){
    const photo=W.S88VideoEngine.getPhoto(line.photo);
    if(photo?.naturalWidth) ctx.drawImage(photo,0,0,w,h);
    else if(photo&&!photo.complete){missing?.push(photo.decode().catch(()=>{}));return false;}
    return true;
  }
  if(line.tool==='fill'){
    const a=ctx.getImageData(0,0,w,h), rgba=new Uint32Array(a.data.buffer);
    const mask=W.S88Raster.make(w,h);
    const from=rgba[Math.floor(y)*w+Math.floor(x)];
    for(let i=0;i<rgba.length;i++) mask.px[i]=+(rgba[i]===from);
    W.S88Raster.flood(mask,Math.floor(x),Math.floor(y),2);
    const n=parseInt(line.color.slice(1),16);
    for(let i=0;i<rgba.length;i++) if(mask.px[i]===2){
      a.data[i*4]=n>>16;a.data[i*4+1]=n>>8&255;a.data[i*4+2]=n&255;a.data[i*4+3]=255;
    }
    ctx.putImageData(a,0,0);
    return true;
  }
  ctx.save();
  ctx.strokeStyle=line.color;ctx.lineWidth=line.width*h;
  ctx.lineJoin=ctx.lineCap='round';
  if(line.tool==='erase') ctx.globalCompositeOperation='destination-out';
  ctx.beginPath();
  if(line.tool==='rect') ctx.rect(x,y,dx,dy);
  else if(line.tool==='oval') ctx.ellipse(x+dx/2,y+dy/2,Math.abs(dx/2),Math.abs(dy/2),0,0,2*Math.PI);
  else {
    ctx.moveTo(x,y);ctx.lineTo(x+.001,y);
    if(line.tool==='line') ctx.lineTo(x+dx,y+dy);
    else for(let i=2;i<p.length;i+=2) ctx.lineTo((p[i]||0)*w,(p[i+1]||0)*h);
  }
  ctx.stroke();ctx.restore();
  return true;
}
/** @param {number} beat @param {number} period @param {number} count */
const index=(beat,period,count,first=0)=>((first+Math.floor(beat/period))%count+count)%count;
/** @type {WeakMap<PictureSheet,{ctx:CanvasRenderingContext2D;at:number}>} */
const cache=new WeakMap();
/** @param {PictureFrame} f @param {CanvasRenderingContext2D} ctx @param {number} id @param {number} beat */
function paint(f,ctx,id,beat,first=0,period=0){
  const sheet=f.lab.sheets?.[id];
  if(!sheet) return;
  const at=index(beat,period||sheet.period,sheet.frames.length,first);
  let item=cache.get(sheet);
  if(!item||item.ctx.canvas.width!==f.w||item.ctx.canvas.height!==f.h){
    item={ctx:W.S88Pictures.sheet(f.w,f.h),at:-1};
    cache.set(sheet,item);
  }
  if(item.at!==at){
    item.ctx.clearRect(0,0,f.w,f.h);
    item.at=at;
    for(const line of sheet.frames[at]||[]) if(!stroke(item.ctx,line,f.missing)) item.at=-1;
  }
  ctx.drawImage(item.ctx.canvas,0,0);
  if(sheet.drawing!=null) W.S88Pictures.source(f,ctx,'drawing:'+sheet.drawing,beat,undefined,true);
}
// The chooser uses the same pen paths, advances and disk treatments.
/** @param {string} face @param {string} text */
function sample(face,text){
  const ctx=W.S88Pictures.sheet(240,68),pt=W.S88App.paint;
  const vector=['STROKE','BOLD','ITALIC'].indexOf(face);
  if(vector>=0){
    const mo=W.S88Motion,scene=mo.defScene();
    scene.shapes=[mo.defShape('TEXT',{face:vector,h:98,fit:283,text})];
    const frame=mo.render(scene,0,{width:240,height:68}),image=ctx.createImageData(240,68);
    frame.px.forEach((ink,i)=>{if(ink) image.data[i*4+3]=255;});
    ctx.putImageData(image,0,0);
    return ctx.canvas;
  }
  const pen=faces.includes(face);
  const draw=()=>{
    ctx.clearRect(0,0,240,68);
    ctx.save();
    ctx.font=pen?'100px sans-serif':pt.font(face,100);
    ctx.textBaseline='middle';
    ctx.lineCap=ctx.lineJoin='round';
    ctx.lineWidth=9;
    const l=layout(ctx,text,{face}),k=Math.min(.44,218/l.total);
    ctx.translate(120,34);ctx.scale(k,k);
    let x=-l.total/2;
    for(const part of l.ink){
      ctx.save();ctx.translate(x+part.w/2,0);
      if(part.path) ctx.stroke(part.path);
      else pt.letter(ctx,face,part.c,0,0,100);
      ctx.restore();x+=part.w;
    }
    ctx.restore();
  };
  if(!pen && document.fonts && !document.fonts.check(pt.font(face,100)))
    void document.fonts.load(pt.font(face,100)).then(draw);
  draw();
  return ctx.canvas;
}
// Each singing monitor owns its score and short history.
function singer(){
  // a frequency as a note, with its fraction (A4 is 69, at whatever pitch the song's A is)
  const midi = (/** @type {number} */ hz, song=W.S88.song) => 69 + 12 * Math.log2(hz / 440) - W.S88TuningLine.shift(song, null);
  // a sung note moved by octaves to the one nearest the note it is held against: anyone sings in their own octave
  const fold = (/** @type {number} */ m, /** @type {number} */ to) => m - 12 * Math.round((m - to) / 12);
  // how far off, in semitones, octaves apart counting as the same
  const off = (/** @type {number} */ m, /** @type {number} */ to) => score.fold(m, to) - to;
  // the note to sing now, of the pitch bars (vid.pitchBars: {start, len, note}, in 1/16 steps from now), or null in a rest
  const target = (/** @type {{ start: number, len: number, note: number }[]} */ bars) => { const b = (bars || []).find(q => q.start <= 0 && q.start + q.len > 0); return b ? b.note : null; };
  // ---- the score: of the moments a note was there to sing, the share sung on it
  const begin = () => { score.st = { hit: 0, total: 0, trail: [], last: null }; return score.st; };

  // one moment: at clock ms, the note to sing (null: a rest) and the note sung (a fraction; null: nothing heard)
  const take = (/** @type {number} */ ms, /** @type {number | null} */ target, /** @type {number | null} */ sung) => {
    const st = score.st || score.begin(), hit = target != null && sung != null && Math.abs(score.off(sung, target)) <= .75;
    if (target != null) { st.total++; if (hit) st.hit++; }
    st.last = sung == null ? null : { m: sung, target, hit };
    st.trail.push({ ms, m: sung, hit });
    while (st.trail.length && (ms - (st.trail[0]?.ms??ms) > 8000 || st.trail.length > 400)) st.trail.shift();
    return hit;
  };
  const pct = () => { const st = score.st; return st && st.total ? Math.round(100 * st.hit / st.total) : 0; };
  // ---- the live line: the trail as points on the picture, in the pitch bars' band and to their scale (the chip's own
  // arithmetic: a window of two bars, now a quarter of the way in; the bars' lowest and highest notes, an octave at
  // least). Each {x, y, hit}; a moment with nothing heard breaks the line (gap).
  const line = (/** @type {{ start: number, len: number, note: number }[]} */ bars, /** @type {{ ms: number, m: number | null, hit: boolean }[]} */ trail, /** @type {number} */ ms, /** @type {number} */ bpm, /** @type {number} */ W, /** @type {number} */ H) => {
    if (!bars || !bars.length) return [];
    const y0 = 98 + (H - 200), y1 = 134 + (H - 200), x0 = 8, xw = W - 16, span = 32 * 16, back = 8 * 16;
    let lo = 127, hi = 0; for (const b of bars) { lo = Math.min(lo, b.note); hi = Math.max(hi, b.note); }
    if (hi - lo < 12) { const m = Math.floor((hi + lo) / 2); lo = m - 6; hi = m + 6; }
    const nowX = x0 + Math.floor(back * xw / span), per = (bpm || 120) * 4 * 16 / 60000, out = [];
    for (const p of trail || []) {
      const x = nowX - (ms - p.ms) * per * xw / span; if (x < x0 || x > nowX) continue;
      if (p.m == null) { out.push({ x, y: 0, hit: false, gap: true }); continue; }
      const m = score.fold(p.m, (lo + hi) / 2), y = y1 - 5 - (m - lo) * (y1 - y0 - 10) / (hi - lo);
      out.push({ x, y: Math.max(y0 + 1, Math.min(y1 - 2, y)), hit: !!p.hit, gap: false });
    }
    return out;
  };
  /** @type {SingingScore} */
  const score={detect,midi,fold,off,target,begin,take,pct,line,st:null};
  return score;
}
W.S88PictureArt={singer,sample,words,paint,stroke,index,lyric,letters,faces,detect,target:(song,t,beat)=>phrase(song,t,beat).active?.n};
})(window);
