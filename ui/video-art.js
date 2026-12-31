// Smooth paths and type are rasterized at the consumer's resolution.
(function(W){
'use strict';
const faces=['guide','lean','geo','low','square','din','slab','stencil'];
const segmenter=new Intl.Segmenter(undefined,{granularity:'grapheme'});
/** @param {string} text */
const letters=text=>Array.from(segmenter.segment(text),s=>s.segment);
/** @param {Song} song @param {number} t @param {number} beat */
function lyric(song,t,beat){
  let step=beat*4;
  for(const sec of song.sections){
    const len=sec.bars*16, total=len*(sec.repeat||1);
    if(step>=total){step-=total;continue;}
    const scene=song.scenes.find(sc=>sc.id===sec.scene);
    const pat=song.tracks[t]?.patterns[scene?.pats[t]??-1];
    if(!pat) break;
    const at=step%len%pat.len;
    for(const n of pat.notes) if(n.w && n.w!=='_' && n.s<=at && n.s+(n.l||1)>at) return n.w;
    break;
  }
  return '';
}
/** @param {number} n */
const color=n=>'#'+n.toString(16).padStart(6,'0');
/** @typedef {Record<string,string|number>} Style */
/** @type {WeakMap<Style,ReturnType<typeof layout>>} */
const layouts=new WeakMap();
/** @param {CanvasRenderingContext2D} ctx @param {string} text @param {Style} style */
function layout(ctx,text,style){
  const face=String(style['face']),pen=faces.includes(face);
  const parts=letters(text);
  ctx.textAlign='center';
  const ink=parts.map(c=>{
    const drawn=pen?W.S88Type.draw(c,{face,anchor:'middle',size:100,y:50}):null;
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
  let text=track>=0?lyric(f.song,track,f.beat):String(style['text']);
  const phase=beat/Number(style['period']);
  if(unit==='word') text=text.trim().split(/\s+/)[Math.floor(phase)]||'';
  if(!text) return;
  ctx.save();
  ctx.font='100px '+(style['face']||'sans-serif');
  let l=layouts.get(style);
  if(!l||l.text!==text||l.face!==style['face']){
    l=layout(ctx,text,style);layouts.set(style,l);
  }
  const size=Number(style['size'])*f.h, gap=Number(style['spacing'])*100+Number(style['outline'])*30;
  const bend=Number(style['bend']),stagger=Number(style['stagger']);
  const width=Math.max(1,l.total+gap*(l.ink.length-(path==='circle'?0:1)));
  let x=-width/2+(path==='circle'?gap/2:0);
  ctx.translate(Number(style['x'])*f.w,Number(style['y'])*f.h);
  ctx.scale(size/100,size/100);
  ctx.fillStyle=color(Number(style['color']));
  ctx.strokeStyle=color(Number(style['stroke']));
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin=ctx.lineCap='round';
  for(let i=0;i<l.ink.length;i++){
    const k=l.ink[i];
    if(!k||unit==='letter' && i>phase) break;
    const at=x+k.w/2, t=at/width;
    x+=k.w+gap;
    ctx.save();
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
  if(line.photo){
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
}
W.S88PictureArt={words,paint,stroke,index,lyric,letters,faces};
})(window);
