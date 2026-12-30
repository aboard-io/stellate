// Three voltage rails, interleaved RGB. The return takes its feed before deflection.
(function (/** @type {typeof globalThis} */ root) {
'use strict';
const tau = Math.PI*2;
/** @param {number} x @returns {number} */
const unit = x => Math.max(0,Math.min(1,x));
/** @param {number} x @returns {number} */
const part = x => x-Math.floor(x);
/** @param {Uint8ClampedArray} a @param {number} i @returns {number} */
const mono = (a,i) => (.299*(a[i]??0)+.587*(a[i+1]??0)+.114*(a[i+2]??0))/255;
/** @param {number} w @param {number} h @returns {Uint8ClampedArray} */
const frame = (w,h) => new Uint8ClampedArray(w*h*3);
/** @param {number} x @param {number} n @returns {number} */
const number = (x,n) => Math.round(x*n/100);
/** @param {number} v @returns {number} */
const cycles = v => Math.max(1,Math.round(v*v*.004));
/** @param {number} n @returns {number} */
const validFrame = n => Number.isSafeInteger(n) && n>=0 ? n : 0;
/** @param {number} seconds @returns {number} */
const clock = seconds => validFrame(Math.floor(seconds*25+1e-7));
/** @param {VideoParamMap} p @param {string} k @returns {number} */
const param = (p,k) => p[k] ?? 0;
/** @param {number} phase @param {number} form @returns {number} */
function wave(phase,form) {
  const t=part(phase);
  if (!form) return .5+.5*Math.sin(tau*t);
  if (form===1) return 1-Math.abs(2*t-1);
  return form===2 ? +(t<.5) : t;
}
/** @param {number} sync @param {number} form @param {number} rate @param {number} offset @param {number} drift @param {number} time
 * @returns {(x: number, y: number, r: number, a: number, fm: number) => number}
 */
function oscillator(sync,form,rate,offset,drift,time) {
  const lock=number(sync,4), shape=number(form,3), n=cycles(rate);
  const start=offset/100+(drift-50)*time/25;
  // 625 lines per frame. A free oscillator keeps running through flyback.
  const hz=15625*(.2+rate*.19);
  return (x,y,r,a,fm) => {
    const sweep=lock===0 ? x : lock===1 ? y : lock===3 ? r : a;
    const phase=lock===2 ? part(hz*time)+hz*(y/25+x/15625) : n*sweep;
    return wave(start+phase+fm,shape);
  };
}
// Quadrature chroma, relative to the burst. Rotate about constant luminance.
/** @type {S88SignalApi['rotate']} */
function rotate(out,i,src,j,c,s,amount,base) {
  const sj=src[j]??0, sj1=src[j+1]??0, sj2=src[j+2]??0;
  const y=.299*sj+.587*sj1+.114*sj2;
  const u=(sj2-y)*.493, v=(sj-y)*.877;
  const r=(v*c+u*s)/.877, b=(u*c-v*s)/.493;
  out[i]=(out[i]??0)*base+amount*(y+r);
  out[i+1]=(out[i+1]??0)*base+amount*(y-(.299*r+.114*b)/.587);
  out[i+2]=(out[i+2]??0)*base+amount*(y+b);
}
/** @param {VideoParamMap} p @returns {Uint8ClampedArray} */
function dyes(p) {
  const table=frame(256,1), count=[0,0,4,8,16][number(param(p,'SLICES'),4)]??0;
  const ink=[param(p,'INK'),param(p,'MIDDLE'),param(p,'LIGHT'),param(p,'PEAK')];
  for (let i=0;i<256;i++) {
    const t=count?Math.floor(i*count/256)/(count-1):i/255;
    const k=Math.min(2,Math.floor(t*3)), a=t*3-k;
    const phase=(param(p,'HUE')+(count?(ink[k]??0)*(1-a)+(ink[k+1]??0)*a:t*param(p,'CYCLE')*2))/100;
    const light=255*(.048+.95*Math.sqrt(t));
    for (let j=0;j<3;j++) {
      const level=unit(2-Math.abs(part(phase-j/3)*6-3));
      const colour=light*(1-param(p,'CHROMA')*.01*level);
      table[3*i+j]=colour+(255-2*colour)*param(p,'NEG')*.01;
    }
  }
  return table;
}
/** @param {number} w @param {number} h @param {number} time @param {VideoParamMap} p @param {VideoWireMap} wire @param {Uint8ClampedArray | null | undefined} input
 * @returns {Record<string, Uint8ClampedArray> & { In: Uint8ClampedArray; Shape: Uint8ClampedArray; Mix: Uint8ClampedArray; Colour: Uint8ClampedArray }}
 */
function source(w,h,time,p,wire,input) {
  const In=input || frame(w,h), Shape=frame(w,h), Mix=frame(w,h), Colour=frame(w,h);
  /** @type {Record<string, Uint8ClampedArray> & { In: Uint8ClampedArray; Shape: Uint8ClampedArray; Mix: Uint8ClampedArray; Colour: Uint8ClampedArray }} */
  const stages={In,Shape,Mix,Colour};
  const A=oscillator(param(p,'LOCK'),param(p,'WAVE'),param(p,'RATE'),param(p,'PHASE'),param(p,'DRIFT'),time);
  const B=oscillator(param(p,'SYNC'),param(p,'FORM'),param(p,'FREQ'),param(p,'OFFSET'),param(p,'SLIP'),time);
  const first=stages[wire['Mix']??'In']??In, second=stages[wire['Key']??'Shape']??Shape, feed=stages[wire['Colour']??'Mix']??Mix;
  const mode=number(param(p,'MODE'),6), table=dyes(p), sliced=number(param(p,'SLICES'),4);
  const c=Math.cos(tau*param(p,'HUE')/100)*param(p,'CHROMA')/100,s=Math.sin(tau*param(p,'HUE')/100)*param(p,'CHROMA')/100;
  for (let j=0,i=0;j<h;j++) for (let k=0;k<w;k++,i+=3) {
    const x=(k+.5)/w,y=(j+.5)/h,u=(x-.5)*w/h,v=y-.5;
    const r=Math.sqrt(u*u+v*v),a=Math.atan2(v,u)/tau;
    if (!input) In[i]=In[i+1]=In[i+2]=255*A(x,y,r,a,0);
    const b=B(x,y,r,a,param(p,'BEND')*.016*mono(In,i));
    Shape[i]=Shape[i+1]=Shape[i+2]=255*(b+(+(b>=param(p,'WIDTH')/100)-b)*param(p,'GATE')/100);
    let depth=param(p,'MIX')*.01;
    if (mode>=4) {
      const r0=first[i]??0, g0=first[i+1]??0, blue=first[i+2]??0;
      const hue=Math.atan2(1.732*(g0-blue),2*r0-g0-blue)/tau;
      const chroma=unit((Math.max(r0,g0,blue)-Math.min(r0,g0,blue))/32);
      const match=chroma*(1-2*Math.abs(part(hue-param(p,'KEY')/100+.5)-.5));
      const gate=mode===4?x:mode===5?mono(first,i):match;
      const t=unit(.5+(gate-param(p,'CUT')/100)/(.002+param(p,'SOFT')/100));
      depth*=t*t*(3-2*t);
    }
    for (let l=i;l<i+3;l++) {
      const f=first[l]??0,g=second[l]??0;
      const mix=mode===0?f+g:mode===1?f*g/255:mode===2?Math.abs(f-g):mode===3?f^g:g;
      Mix[l]=f+(mix-f)*depth;
    }
    if (sliced) {
      const l=3*Math.round(255*mono(feed,i));
      Colour[i]=table[l]??0; Colour[i+1]=table[l+1]??0; Colour[i+2]=table[l+2]??0;
    } else {
      rotate(Colour,i,feed,i,c,s,1,0);
      for (let l=i;l<i+3;l++) Colour[l]=(Colour[l]??0)+(255-2*(Colour[l]??0))*param(p,'NEG')/100;
    }
  }
  return stages;
}
// A rotation around the neutral axis has unit length gain. Allow sqrt(3)
// for the longest possible RGB error. Even at maximum: sqrt(3)*.78^25 < 1/255.
/** @type {S88SignalApi['history']} */
function history(n,read) {
  n=validFrame(n);
  const score=root.S88VideoScore;
  /** @type {VideoHistoryEntry[]} */
  const list=[];
  const defaults=Object.fromEntries(score.modules.flatMap(q=>q[1].map(([k,,v])=>[k,v])));
  let tail=Math.sqrt(3);
  for (let f=n;f>=Math.max(0,n-25);f--) {
    const patch=read(f), p={...defaults,...patch.set};
    const gain=.0078*param(p,'GAIN'), angle=(param(p,'TINT')-50)*tau/100;
    const c=Math.cos(angle), s=Math.sin(angle)/Math.sqrt(3), d=(1-c)/3;
    const zoom=2**((param(p,'ZOOM')-50)/75), turn=(param(p,'TURN')-50)*tau/200;
    list.push({f,p,wire:{...score.sockets,...patch.wire},patch,
      spin:[c+d,d-s,d+s],transform:[zoom*Math.cos(turn),zoom*Math.sin(turn)],gain});
    if(tail<1/255 || !gain) break;
    tail*=gain;
  }
  return list.reverse();
}
/** @param {number} w @param {number} h @param {VideoHistoryEntry} entry @param {Uint8ClampedArray} src @param {Uint8ClampedArray | undefined} last @returns {Uint8ClampedArray} */
function echo(w,h,{p,spin,transform,gain:g},src,last) {
  if (!g || !last) return src;
  const out=src.slice(), [c,s]=transform;
  for (let j=0,i=0;j<h;j++) for (let k=0;k<w;k++,i+=3) {
    const x=k+.5-w*(.5+(param(p,'X')-50)*.005),y=j+.5-h*(.5+(param(p,'Y')-50)*.005);
    const l=Math.floor(w*.5+x*c-y*s),m=Math.floor(h*.5+x*s+y*c);
    if (l<0 || l>=w || m<0 || m>=h) continue;
    const q=3*(m*w+l);
    for (let z=0;z<3;z++) out[i+z]=(src[i+z]??0)*(1-.82*g)+g*(
      (last[q+z]??0)*spin[0]+(last[q+(z+1)%3]??0)*spin[1]+(last[q+(z+2)%3]??0)*spin[2]);
  }
  return out;
}
// Sweep the beam forwards. Overlapping traces add light. A gap gets none.
/** @param {VideoParamMap} p @returns {boolean} */
function straight(p) {
  return !number(param(p,'LINES'),6) && !param(p,'LIFT') && param(p,'PINCH')===50 && param(p,'TWIST')===50 &&
    param(p,'SWING')===50 && param(p,'HEAVE')===50 && param(p,'SOUND')<25;
}
/** @param {number} w @param {number} h @param {VideoParamMap} p @param {Uint8ClampedArray} src @param {Uint8ClampedArray} signal @param {VideoSoundSample | null | undefined} sound @returns {Uint8ClampedArray} */
function scan(w,h,p,src,signal,sound) {
  if (straight(p)) return src;
  const skip=1+number(param(p,'LINES'),6), out=frame(w,h);
  /** @type {number | null} */
  let lastX=null;
  let lastY=0;
  const green=[103,255,185];
  // One pixel of pen radius. Distance to a segment, additive exposure
  // inversely proportional to the square root of the beam's speed.
  /** @param {number} x @param {number} y @param {number} i @param {number} power */
  function line(x,y,i,power) {
    if (lastX!=null) {
      const dx=x-lastX,dy=y-lastY,d=dx*dx+dy*dy;
      const gain=power/Math.sqrt(Math.max(.25,Math.sqrt(d)));
      for(let j=Math.max(0,Math.floor(Math.min(y,lastY))); j<=Math.min(h-1,Math.ceil(Math.max(y,lastY)));j++)
        for(let k=Math.max(0,Math.floor(Math.min(x,lastX))); k<=Math.min(w-1,Math.ceil(Math.max(x,lastX)));k++) {
          const u=k-lastX,v=j-lastY,t=unit((dx*u+dy*v)/Math.max(d,.00001));
          const f=gain*(1-Math.sqrt((u-t*dx)**2+(v-t*dy)**2));
          if (f>0) for(let l=0;l<3;l++) out[3*(j*w+k)+l]=(out[3*(j*w+k)+l]??0)+f*(i<0?(green[l]??0):(src[i+l]??0));
        }
    }
    lastX=x;lastY=y;
  }
  if (param(p,'SOUND')>=75) {
    if (sound?.level && sound.left && sound.right) for(let k=0;k<240;k++)
      line(w*(.5+.0092*param(p,'SWING')*(sound.left[k]??0)),h*(.5-.0092*param(p,'HEAVE')*(sound.right[k]??0)),-1,2.8);
    return out;
  }
  for (let y=0;y<h;y+=skip) {
    const v=y-h/2, squeeze=1+(param(p,'PINCH')-50)*.04*v/h;
    lastX=null;
    for (let x=0;x<w;x++) {
      const i=3*(x+y*w), u=x-w/2, z=mono(signal,i)-.5;
      const a=(param(p,'TWIST')-50)*.12*(u*u+v*v)/(h*h), c=Math.cos(a),s=Math.sin(a);
      const bend=param(p,'SOUND')>=25?(sound?.line?.[Math.floor(240*x/w)]||0)*.24:0;
      line(w/2+u*c*squeeze-v*s+h*z*(param(p,'SWING')-50)*.009,
        h/2+u*s+v*c+h*(bend+z*(param(p,'HEAVE')-50)*.009-param(p,'LIFT')*.003*(mono(src,i)-.35)),i,skip===1?.57:.92);
    }
  }
  return out;
}
/** @type {S88SignalApi['rows']} */
function rows(w,h,p,time) {
  /** @param {number} n @returns {number} */
  const hash=n=>part(Math.sin(n*47.31+time*138)*8743);
  const data=new Float32Array(4*Math.max(w,h));
  for(let y=0;y<Math.max(w,h);y++) {
    data[4*y]=Math.floor(h*part(y/h+param(p,'SYNCLOSS')*time*.007))*w+
      Math.round(w*(param(p,'TEAR')*.003*Math.exp(-part(y/h+time*.39)*36)+param(p,'SYNCLOSS')*.00036*hash(y)));
    data[4*y+1]=hash(y)<param(p,'DROP')*.0011?hash(y+3)*w:w;
    data[4*y+2]=1-param(p,'HUM')*.007*Math.exp(-90*(part(y/h-time*.24)-.5)**2);
    data[4*y+3]=hash(y);
  }
  return data;
}
/** @param {number} w @param {number} h @param {VideoParamMap} p @param {Uint8ClampedArray} src @param {number} time @returns {Uint8ClampedArray} */
function faults(w,h,p,src,time) {
  if (!(param(p,'SYNCLOSS')+param(p,'TEAR')+param(p,'DROP')+param(p,'HUM')+param(p,'BLEED')+param(p,'GHOST'))) return src;
  const out=frame(w,h);
  const data=rows(w,h,p,time);
  for (let y=0;y<h;y++) {
    const d0=data[4*y]??0;
    const row=Math.floor(d0/w), slip=d0%w;
    const start=data[4*y+1]??w,hum=data[4*y+2]??1;
    for (let x=0;x<w;x++) {
      const i=3*(w*y+x), j=3*(row*w+(x+w-slip)%w);
      const l=3*(row*w+(x+w-slip-Math.round(w*.059))%w), Y=255*mono(src,j);
      for (let m=0;m<3;m++) {
        let v=Y,weight=1;
        for(let k=0;k<=Math.min(15,x) && weight>0;k++) {
          const q=3*(row*w+(x+w-slip-k)%w);
          v+=weight*(1-param(p,'BLEED')*.0097)*((src[q+m]??0)-255*mono(src,q));
          weight*=param(p,'BLEED')*.0097;
        }
        out[i+m]=x>start && x<start+w*.29 ? (data[4*x+3]??0)*255 : hum*(v+((src[l+m]??0)-v)*param(p,'GHOST')*.005);
      }
    }
  }
  return out;
}
/** @type {S88SignalApi['draw']} */
function draw(w,h,n,read,taps=true,feeds=new Map()) {
  /** @type {Uint8ClampedArray | undefined} */
  let last;
  /** @type {(Record<string, Uint8ClampedArray> & { In: Uint8ClampedArray; Shape: Uint8ClampedArray; Mix: Uint8ClampedArray; Colour: Uint8ClampedArray }) | undefined} */
  let stages;
  /** @type {VideoParamMap | undefined} */
  let p;
  /** @type {VideoWireMap | undefined} */
  let wire;
  /** @type {VideoSoundSample | null | undefined} */
  let sound;
  for (const entry of history(n,read)) {
    const {f,patch}=entry;
    ({p,wire}=entry);
    sound=patch.sound;
    let feed=feeds.get(f);
    if (!feed || f===n) {
      const rawIn=patch.input instanceof Uint8ClampedArray ? patch.input : null;
      stages=source(w,h,f/25,p,wire,rawIn);
      feed=stages[wire['Feedback']??'Colour']??stages.Colour;
      feeds.set(f,feed);
      if (feeds.size>26) { const oldest=feeds.keys().next().value; if (oldest!==undefined) feeds.delete(oldest); }
    }
    last=echo(w,h,entry,feed,last);
  }
  if (!stages || !p || !wire) return {Out:frame(w,h)};
  stages['Feedback']=last??stages.Colour;
  stages['Scan']=scan(w,h,p,stages[wire['Scan']??'Feedback']??stages.Colour,stages[wire['Deflect']??'Shape']??stages.Shape,sound);
  const Out=faults(w,h,p,stages[wire['Out']??'Scan']??stages['Scan']??stages.Colour,n/25);
  stages['Out']=Out;
  return taps?/** @type {VideoStages} */ (stages):{Out};
}
// Equal-area cells. Linear light and excess saturated red are tested independently.
const linear=Array.from({length:256},(_,i)=>(i/255)**2.2);
/** @type {S88SignalApi['measure']} */
function measure(w,h,a) {
  const cols=w%8?1:8, rowsCount=h%6?(h%3?1:3):6, count=cols*rowsCount, result=new Float64Array(count*2);
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i+=3) {
    const j=Math.floor(y*rowsCount/h)*cols+Math.floor(x*cols/w);
    const r=linear[a[i]??0]??0,g=linear[a[i+1]??0]??0,b=linear[a[i+2]??0]??0;
    result[j]=(result[j]??0)+.2126*r+.7152*g+.0722*b;
    if (r>=4*(g+b)) result[count+j]=(result[count+j]??0)+r-g-b;
  }
  for(let j=0;j<result.length;j++) result[j]=(result[j]??0)*count/(w*h);
  return result;
}
/** @param {Float64Array[]} samples @returns {boolean} */
function excess(samples) {
  const first=samples[0];
  if (!first) return false;
  const count=first.length/2;
  for(let band=0;band<2;band++) {
    const sign=new Int8Array(count),peak=first.slice();
    let edges=0;
    for(let k=1;k<samples.length;k++) {
      const sk=samples[k]; if (!sk) continue;
      let up=0,down=0;
      for(let j=0;j<count;j++) {
        const i=band*count+j, cur=sk[i]??0, delta=cur-(peak[i]??0);
        if(delta*(sign[j]??0)>0) {peak[i]=cur;continue;}
        if (Math.abs(delta)<.1) continue;
        peak[i]=cur;
        sign[j]=Math.sign(delta);
        if (delta>0) up++; else down++;
      }
      if (Math.max(up,down)*4>=count && ++edges>6) return true;
    }
  }
  return false;
}
// Find the last unrestricted picture. Under sustained overload latch once
// per song second. Only raw measurements, never previous decisions, are inputs.
/** @type {S88SignalApi['safe']} */
function safe(n,at) {
  n=validFrame(n);
  for(let f=n;f>n-25 && f>=0;f--) {
    /** @type {Float64Array[]} */
    const win=[];
    for(let k=Math.max(0,f-25);k<=f;k++) win.push(at(k));
    if (!excess(win)) return f;
  }
  return n-n%25;
}
root.S88Signal = {validFrame,clock,draw,safe,measure,rotate,cycles,history,dyes,straight,rows};
})(typeof window==='undefined'?globalThis:window);
