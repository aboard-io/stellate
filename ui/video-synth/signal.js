// Three voltage rails, interleaved RGB. The return takes its feed before deflection.
(function (root) {
'use strict';
const tau = Math.PI*2;
const unit = x => Math.max(0,Math.min(1,x));
const part = x => x-Math.floor(x);
const mono = (a,i) => (.299*a[i]+.587*a[i+1]+.114*a[i+2])/255;
const frame = (w,h) => new Uint8ClampedArray(w*h*3);
const number = (x,n) => Math.round(x*n/100);
const cycles = v => Math.max(1,Math.round(v*v*.004));
const validFrame = n => Number.isSafeInteger(n) && n>=0 ? n : 0;
const clock = seconds => validFrame(Math.floor(seconds*25+1e-7));
function wave(phase,form) {
  const t=part(phase);
  if (!form) return .5+.5*Math.sin(tau*t);
  if (form===1) return 1-Math.abs(2*t-1);
  return form===2 ? +(t<.5) : t;
}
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
function rotate(out,i,src,j,c,s,amount,base) {
  const y=.299*src[j]+.587*src[j+1]+.114*src[j+2];
  const u=(src[j+2]-y)*.493, v=(src[j]-y)*.877;
  const r=(v*c+u*s)/.877, b=(u*c-v*s)/.493;
  out[i]=out[i]*base+amount*(y+r);
  out[i+1]=out[i+1]*base+amount*(y-(.299*r+.114*b)/.587);
  out[i+2]=out[i+2]*base+amount*(y+b);
}
function dyes(p) {
  const table=frame(256,1), count=[0,0,4,8,16][number(p.SLICES,4)];
  const ink=[p.INK,p.MIDDLE,p.LIGHT,p.PEAK];
  for (let i=0;i<256;i++) {
    const t=count?Math.floor(i*count/256)/(count-1):i/255;
    const k=Math.min(2,Math.floor(t*3)), a=t*3-k;
    const phase=(p.HUE+(count?ink[k]*(1-a)+ink[k+1]*a:t*p.CYCLE*2))/100;
    const light=255*(.048+.95*Math.sqrt(t));
    for (let j=0;j<3;j++) {
      const level=unit(2-Math.abs(part(phase-j/3)*6-3));
      const colour=light*(1-p.CHROMA*.01*level);
      table[3*i+j]=colour+(255-2*colour)*p.NEG*.01;
    }
  }
  return table;
}
function source(w,h,time,p,wire,input) {
  const In=input || frame(w,h), Shape=frame(w,h), Mix=frame(w,h), Colour=frame(w,h);
  const stages={In,Shape,Mix,Colour};
  const A=oscillator(p.LOCK,p.WAVE,p.RATE,p.PHASE,p.DRIFT,time);
  const B=oscillator(p.SYNC,p.FORM,p.FREQ,p.OFFSET,p.SLIP,time);
  const first=stages[wire.Mix], second=stages[wire.Key], feed=stages[wire.Colour];
  const mode=number(p.MODE,6), table=dyes(p), sliced=number(p.SLICES,4);
  const c=Math.cos(tau*p.HUE/100)*p.CHROMA/100,s=Math.sin(tau*p.HUE/100)*p.CHROMA/100;
  for (let j=0,i=0;j<h;j++) for (let k=0;k<w;k++,i+=3) {
    const x=(k+.5)/w,y=(j+.5)/h,u=(x-.5)*w/h,v=y-.5;
    const r=Math.sqrt(u*u+v*v),a=Math.atan2(v,u)/tau;
    if (!input) In[i]=In[i+1]=In[i+2]=255*A(x,y,r,a,0);
    const b=B(x,y,r,a,p.BEND*.016*mono(In,i));
    Shape[i]=Shape[i+1]=Shape[i+2]=255*(b+(+(b>=p.WIDTH/100)-b)*p.GATE/100);
    let depth=p.MIX*.01;
    if (mode>=4) {
      const hue=Math.atan2(1.732*(first[i+1]-first[i+2]),2*first[i]-first[i+1]-first[i+2])/tau;
      const r=first[i],g=first[i+1],blue=first[i+2];
      const chroma=unit((Math.max(r,g,blue)-Math.min(r,g,blue))/32);
      const match=chroma*(1-2*Math.abs(part(hue-p.KEY/100+.5)-.5));
      const gate=mode===4?x:mode===5?mono(first,i):match;
      const t=unit(.5+(gate-p.CUT/100)/(.002+p.SOFT/100));
      depth*=t*t*(3-2*t);
    }
    for (let l=i;l<i+3;l++) {
      const f=first[l],g=second[l];
      const mix=mode===0?f+g:mode===1?f*g/255:mode===2?Math.abs(f-g):mode===3?f^g:g;
      Mix[l]=f+(mix-f)*depth;
    }
    if (sliced) {
      const l=3*Math.round(255*mono(feed,i));
      Colour[i]=table[l]; Colour[i+1]=table[l+1]; Colour[i+2]=table[l+2];
    } else {
      rotate(Colour,i,feed,i,c,s,1,0);
      for (let l=i;l<i+3;l++) Colour[l]+=(255-2*Colour[l])*p.NEG/100;
    }
  }
  return stages;
}
// A rotation around the neutral axis has unit length gain. Allow sqrt(3)
// for the longest possible RGB error. Even at maximum: sqrt(3)*.78^25 < 1/255.
function history(n,read) {
  n=validFrame(n);
  const score=root.S88VideoScore, list=[];
  const defaults=Object.fromEntries(score.modules.flatMap(q=>q[1].map(([k,,v])=>[k,v])));
  let tail=Math.sqrt(3);
  for (let f=n;f>=Math.max(0,n-25);f--) {
    const patch=read(f), p={...defaults,...patch.set};
    const gain=.0078*p.GAIN, angle=(p.TINT-50)*tau/100;
    const c=Math.cos(angle), s=Math.sin(angle)/Math.sqrt(3), d=(1-c)/3;
    const zoom=2**((p.ZOOM-50)/75), turn=(p.TURN-50)*tau/200;
    list.push({f,p,wire:{...score.sockets,...patch.wire},patch,
      spin:[c+d,d-s,d+s],transform:[zoom*Math.cos(turn),zoom*Math.sin(turn)],gain});
    if(tail<1/255 || !gain) break;
    tail*=gain;
  }
  return list.reverse();
}
function echo(w,h,{p,spin,transform,gain:g},src,last) {
  if (!g || !last) return src;
  const out=src.slice(), [c,s]=transform;
  for (let j=0,i=0;j<h;j++) for (let k=0;k<w;k++,i+=3) {
    const x=k+.5-w*(.5+(p.X-50)*.005),y=j+.5-h*(.5+(p.Y-50)*.005);
    const l=Math.floor(w*.5+x*c-y*s),m=Math.floor(h*.5+x*s+y*c);
    if (l<0 || l>=w || m<0 || m>=h) continue;
    const q=3*(m*w+l);
    for (let z=0;z<3;z++) out[i+z]=src[i+z]*(1-.82*g)+g*(
      last[q+z]*spin[0]+last[q+(z+1)%3]*spin[1]+last[q+(z+2)%3]*spin[2]);
  }
  return out;
}
// Sweep the beam forwards. Overlapping traces add light. A gap gets none.
function straight(p) {
  return !number(p.LINES,6) && !p.LIFT && p.PINCH===50 && p.TWIST===50 &&
    p.SWING===50 && p.HEAVE===50 && p.SOUND<25;
}
function scan(w,h,p,src,signal,sound) {
  if (straight(p)) return src;
  const skip=1+number(p.LINES,6), out=frame(w,h);
  let lastX,lastY;
  // One pixel of pen radius. Distance to a segment, additive exposure
  // inversely proportional to the square root of the beam's speed.
  function line(x,y,i,power) {
    if (lastX!=null) {
      const dx=x-lastX,dy=y-lastY,d=dx*dx+dy*dy;
      const gain=power/Math.sqrt(Math.max(.25,Math.sqrt(d)));
      for(let j=Math.max(0,Math.floor(Math.min(y,lastY))); j<=Math.min(h-1,Math.ceil(Math.max(y,lastY)));j++)
        for(let k=Math.max(0,Math.floor(Math.min(x,lastX))); k<=Math.min(w-1,Math.ceil(Math.max(x,lastX)));k++) {
          const u=k-lastX,v=j-lastY,t=unit((dx*u+dy*v)/Math.max(d,.00001));
          const f=gain*(1-Math.sqrt((u-t*dx)**2+(v-t*dy)**2));
          if (f>0) for(let l=0;l<3;l++) out[3*(j*w+k)+l]+=f*(i<0?[103,255,185][l]:src[i+l]);
        }
    }
    lastX=x;lastY=y;
  }
  if (p.SOUND>=75) {
    if (sound?.level) for(let k=0;k<240;k++)
      line(w*(.5+.0092*p.SWING*sound.left[k]),h*(.5-.0092*p.HEAVE*sound.right[k]),-1,2.8);
    return out;
  }
  for (let y=0;y<h;y+=skip) {
    const v=y-h/2, squeeze=1+(p.PINCH-50)*.04*v/h;
    lastX=null;
    for (let x=0;x<w;x++) {
      const i=3*(x+y*w), u=x-w/2, z=mono(signal,i)-.5;
      const a=(p.TWIST-50)*.12*(u*u+v*v)/(h*h), c=Math.cos(a),s=Math.sin(a);
      const bend=p.SOUND>=25?(sound?.line[Math.floor(240*x/w)]||0)*.24:0;
      line(w/2+u*c*squeeze-v*s+h*z*(p.SWING-50)*.009,
        h/2+u*s+v*c+h*(bend+z*(p.HEAVE-50)*.009-p.LIFT*.003*(mono(src,i)-.35)),i,skip===1?.57:.92);
    }
  }
  return out;
}
function rows(w,h,p,time) {
  const hash=n=>part(Math.sin(n*47.31+time*138)*8743);
  const data=new Float32Array(4*Math.max(w,h));
  for(let y=0;y<Math.max(w,h);y++) {
    data[4*y]=Math.floor(h*part(y/h+p.SYNCLOSS*time*.007))*w+
      Math.round(w*(p.TEAR*.003*Math.exp(-part(y/h+time*.39)*36)+p.SYNCLOSS*.00036*hash(y)));
    data[4*y+1]=hash(y)<p.DROP*.0011?hash(y+3)*w:w;
    data[4*y+2]=1-p.HUM*.007*Math.exp(-90*(part(y/h-time*.24)-.5)**2);
    data[4*y+3]=hash(y);
  }
  return data;
}
function faults(w,h,p,src,time) {
  if (!(p.SYNCLOSS+p.TEAR+p.DROP+p.HUM+p.BLEED+p.GHOST)) return src;
  const out=frame(w,h);
  const data=rows(w,h,p,time);
  for (let y=0;y<h;y++) {
    const row=Math.floor(data[4*y]/w), slip=data[4*y]%w;
    const start=data[4*y+1],hum=data[4*y+2];
    for (let x=0;x<w;x++) {
      const i=3*(w*y+x), j=3*(row*w+(x+w-slip)%w);
      const l=3*(row*w+(x+w-slip-Math.round(w*.059))%w), Y=255*mono(src,j);
      for (let m=0;m<3;m++) {
        let v=Y,weight=1;
        for(let k=0;k<=Math.min(15,x) && weight>0;k++) {
          const q=3*(row*w+(x+w-slip-k)%w);
          v+=weight*(1-p.BLEED*.0097)*(src[q+m]-255*mono(src,q));
          weight*=p.BLEED*.0097;
        }
        out[i+m]=x>start && x<start+w*.29 ? data[4*x+3]*255 : hum*(v+(src[l+m]-v)*p.GHOST*.005);
      }
    }
  }
  return out;
}
function draw(w,h,n,read,taps=true,feeds=new Map()) {
  let last,stages,p,wire,sound;
  for (const entry of history(n,read)) {
    const {f,patch}=entry;
    ({p,wire}=entry);
    sound=patch.sound;
    let feed=feeds.get(f);
    if (!feed || f===n) {
      stages=source(w,h,f/25,p,wire,patch.input);
      feed=stages[wire.Feedback];
      feeds.set(f,feed);
      if (feeds.size>26) feeds.delete(feeds.keys().next().value);
    }
    last=echo(w,h,entry,feed,last);
  }
  stages.Feedback=last;
  stages.Scan=scan(w,h,p,stages[wire.Scan],stages[wire.Deflect],sound);
  stages.Out=faults(w,h,p,stages[wire.Out],n/25);
  return taps?stages:{Out:stages.Out};
}
// Equal-area cells. Linear light and excess saturated red are tested independently.
const linear=Array.from({length:256},(_,i)=>(i/255)**2.2);
function measure(w,h,a) {
  const cols=w%8?1:8, rows=h%6?(h%3?1:3):6, count=cols*rows, result=new Float64Array(count*2);
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i+=3) {
    const j=Math.floor(y*rows/h)*cols+Math.floor(x*cols/w);
    const r=linear[a[i]],g=linear[a[i+1]],b=linear[a[i+2]];
    result[j]+=.2126*r+.7152*g+.0722*b;
    if (r>=4*(g+b)) result[count+j]+=r-g-b;
  }
  for(let j=0;j<result.length;j++) result[j]*=count/(w*h);
  return result;
}
function excess(samples) {
  const count=samples[0].length/2;
  for(let band=0;band<2;band++) {
    const sign=new Int8Array(count),peak=samples[0].slice();
    let edges=0;
    for(let k=1;k<samples.length;k++) {
      let up=0,down=0;
      for(let j=0;j<count;j++) {
        const i=band*count+j, delta=samples[k][i]-peak[i];
        if(delta*sign[j]>0) {peak[i]=samples[k][i];continue;}
        if (Math.abs(delta)<.1) continue;
        peak[i]=samples[k][i];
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
function safe(n,at) {
  n=validFrame(n);
  for(let f=n;f>n-25 && f>=0;f--) {
    const window=[];
    for(let k=Math.max(0,f-25);k<=f;k++) window.push(at(k));
    if (!excess(window)) return f;
  }
  return n-n%25;
}
root.S88Signal = {validFrame,clock,draw,safe,measure,rotate,cycles,history,dyes,straight,rows};
})(typeof window==='undefined'?globalThis:window);
