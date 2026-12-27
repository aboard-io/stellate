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
const clock = seconds => Math.max(0,Math.floor(seconds*25+1e-7));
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
    const phase=lock===2 ? hz*(time+y/25+x/15625) : n*sweep;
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
function echo(w,h,p,src,last) {
  if (!p.GAIN || !last) return src;
  const out=src.slice(), zoom=2**((p.ZOOM-50)/75);
  const a=(p.TURN-50)*tau/200, c=Math.cos(a)*zoom, s=Math.sin(a)*zoom;
  const phase=(p.TINT-50)*tau/100, u=Math.cos(phase),v=Math.sin(phase), g=p.GAIN/100;
  for (let j=0,i=0;j<h;j++) for (let k=0;k<w;k++,i+=3) {
    const x=k+.5-w*(.5+(p.X-50)*.005),y=j+.5-h*(.5+(p.Y-50)*.005);
    const l=Math.floor(w*.5+x*c-y*s),m=Math.floor(h*.5+x*s+y*c);
    if (l>=0 && l<w && m>=0 && m<h)
      rotate(out,i,last,3*(m*w+l),u,v,g,1-.82*g);
  }
  return out;
}
// Sweep the beam forwards. Overlapping traces add light. A gap gets none.
function scan(w,h,p,src,signal) {
  const skip=1+number(p.LINES,6), out=frame(w,h);
  if (skip===1 && !p.LIFT && p.PINCH===50 && p.TWIST===50 && p.SWING===50 && p.HEAVE===50) return src;
  function light(x,y,i,f) {
    if (x<0 || y<0 || x>=w || y>=h) return;
    const dest=3*(x+w*y);
    for (let k=0;k<3;k++) out[dest+k]+=src[i+k]*f;
  }
  for (let y=0;y<h;y+=skip) {
    const v=y-h/2, squeeze=1+(p.PINCH-50)*.04*v/h;
    let lastX=0,lastY=0;
    for (let x=0;x<w;x++) {
      const i=3*(x+y*w), u=x-w/2, z=mono(signal,i)-.5;
      const a=(p.TWIST-50)*.12*(u*u+v*v)/(h*h), c=Math.cos(a),s=Math.sin(a);
      const X=w/2+u*c*squeeze-v*s+h*z*(p.SWING-50)*.009;
      const Y=h/2+u*s+v*c+h*(z*(p.HEAVE-50)*.009-p.LIFT*.003*(mono(src,i)-.35));
      const dx=X-lastX,dy=Y-lastY;
      const n=x?Math.min(20,Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))))):1;
      for (let m=0;m<n;m++) {
        const l=X-dx*m/n,t=Y-dy*m/n,b=Math.floor(l),d=Math.floor(t);
        const f=part(l),g=part(t),power=(skip===1?1:1.55)/Math.sqrt(n);
        light(b,d,i,power*(1-f)*(1-g)); light(b+1,d,i,power*f*(1-g));
        light(b,d+1,i,power*(1-f)*g); light(b+1,d+1,i,power*f*g);
      }
      lastX=X; lastY=Y;
    }
  }
  return out;
}
function faults(w,h,p,src,time) {
  if (!(p.SYNCLOSS+p.TEAR+p.DROP+p.HUM+p.BLEED+p.GHOST)) return src;
  const out=frame(w,h);
  const hash=n=>part(Math.sin(n*47.31+time*138)*8743);
  for (let y=0;y<h;y++) {
    const row=Math.floor(h*part(y/h+p.SYNCLOSS*time*.007));
    const tear=part(y/h+time*.39);
    const slip=Math.round(w*(p.TEAR*.003*Math.exp(-tear*36)+p.SYNCLOSS*.00036*hash(y)));
    const drop=hash(y)<p.DROP*.0011, start=hash(y+3)*w;
    const hum=1-p.HUM*.007*Math.exp(-90*(part(y/h-time*.24)-.5)**2);
    let r=0,g=0,b=0;
    for (let x=0;x<w;x++) {
      const i=3*(w*y+x), j=3*(row*w+(x+w-slip)%w);
      const l=3*(row*w+(x+w-slip-Math.round(w*.059))%w), Y=255*mono(src,j);
      const a=p.BLEED*.0097;
      r=a*r+(1-a)*(src[j]-Y); g=a*g+(1-a)*(src[j+1]-Y); b=a*b+(1-a)*(src[j+2]-Y);
      for (let m=0;m<3;m++) {
        const v=Y+(m===0?r:m===1?g:b);
        out[i+m]=drop && x>start && x<start+w*.29 ? hash(x)*255 : hum*(v+(src[l+m]-v)*p.GHOST*.005);
      }
    }
  }
  return out;
}
function draw(w,h,n,read,taps=true) {
  const score=root.S88VideoScore;
  const defaults=Object.fromEntries(score.modules.flatMap(q=>q[1].map(([k,,v])=>[k,v])));
  let last,stages,p,wire;
  const current=read(n);
  for (let f=current.set.GAIN===0?n:Math.max(0,n-8);f<=n;f++) {
    const patch=f===n?current:read(f);
    p={...defaults,...patch.set}; wire={...score.sockets,...patch.wire};
    stages=source(w,h,f/25,p,wire,patch.input);
    last=echo(w,h,p,stages[wire.Feedback],last);
  }
  stages.Feedback=last;
  stages.Scan=scan(w,h,p,stages[wire.Scan],stages[wire.Deflect]);
  stages.Out=faults(w,h,p,stages[wire.Out],n/25);
  return taps?stages:{Out:stages.Out};
}
// A common six-frame interval for every rail, after all modulation, keying and faults.
function safe(n,at) {
  const start=n-n%6, a=at(start), t=(n-start)/6, f=t*t*(3-2*t);
  if (!f) return a;
  const b=at(start+6), result={};
  for (const key in a) {
    const x=a[key],y=b[key],z=result[key]=new Uint8ClampedArray(x.length);
    for (let i=0;i<x.length;i++) z[i]=x[i]+(y[i]-x[i])*f;
  }
  return result;
}
root.S88Signal = {clock,draw,safe,rotate,cycles};
})(typeof window==='undefined'?globalThis:window);
