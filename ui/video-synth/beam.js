// The phosphor is a function of sweeps, never the previous displayed bitmap.
// Both the worker's recording and the live rolling window supply sample pairs.
(function(root) {
'use strict';
const {time,volts,span,trigger,sample,sweep,cursor}=root.S88Scope;
const ages=v=>[1,4,12][Math.round(v.DECAY/50)];
// Linear additive deposition along the path. The same time spent over a
// shorter path concentrates more charge. A stationary spot saturates.
function expose(w,h,v,q,light,age) {
  const mode=Math.round(v.MODE/25), xy=mode===4, chop=mode===1;
  const fade=age?Math.exp(-3*age/ages(v))*.55:1;
  const points=Math.max(2,Math.ceil(q.length));
  const scale=h/8/volts(v), sx=w/10/volts(v);
  function dot(x,y,charge) {
    const i=Math.floor(x),j=Math.floor(y);
    if(i<0||i>=w-1||j<0||j>=h-1) return;
    const k=i+j*w, u=x-i, z=y-j;
    light[k]+=charge*(1-u)*(1-z);light[k+1]+=charge*u*(1-z);
    light[k+w]+=charge*(1-u)*z;light[k+w+1]+=charge*u*z;
  }
  for(let channel=0;channel<=(chop?1:0);channel++) {
    let px,py;
    for(let i=0;i<=points;i++) {
      const t=i/points, at=q.start+t*q.length, a=sample(q.a,at), b=sample(q.b,at);
      const yv=xy||channel?b:mode===2?a+b:mode===3?a-b:a;
      const x=xy?w/2+a*sx:w*t;
      const y=(chop?(channel?.75:.25):.5)*h-yv*scale;
      if(i && Math.min(px,x)<w && Math.max(px,x)>=0 && Math.min(py,y)<h && Math.max(py,y)>=0) {
        const dx=x-px,dy=y-py;
        const steps=Math.min(w+h,Math.max(1,Math.ceil(Math.hypot(dx,dy))));
        const charge=fade*Math.min(4,2.6*Math.sqrt(w/(points*steps)));
        // At long time bases short visits alternate between A and B.
        if(!chop || points<w || ((i&1)===channel))
          for(let j=0;j<steps;j++) dot(px+dx*j/steps,py+dy*j/steps,charge);
      }
      px=x;py=y;
    }
  }
}
// The scale and edge lighting belong to the glass. Reuse the plate at
// the current resolution even while the trace itself changes every frame.
let plate;
function graticule(w,h) {
  if(plate?.w===w && plate.h===h) return plate.rgb;
  const rgb=new Uint8ClampedArray(w*h*3);
  const dx=w/10,dy=h/8;
  const line=(x,d)=>Math.max(0,1-Math.abs(x-d*Math.round(x/d)));
  for(let y=0,k=0;y<h;y++) for(let x=0;x<w;x++,k++) {
    const edge=Math.max(Math.abs(2*x/w-1),Math.abs(2*y/h-1));
    const axis=x===w/2||y===h/2;
    const tick=Math.abs(x-w/2)<3 && line(y,dy/5) || Math.abs(y-h/2)<3 && line(x,dx/5);
    const grid=Math.max(line(x,dx),line(y,dy),tick||0)*(.16+.25*edge**3)+(axis?.14:0);
    rgb[3*k]=5+grid*60;
    rgb[3*k+1]=25-11*edge**4+grid*148;
    rgb[3*k+2]=21+grid*116;
  }
  plate={w,h,rgb};
  return rgb;
}
function draw(w,h,v,sweeps) {
  const light=new Float32Array(w*h), out=graticule(w,h).slice();
  sweeps.forEach((q,i)=>{if(q) expose(w,h,v,q,light,i);});
  const left=Math.round((w-1)*v.FIRST/100),right=Math.round((w-1)*v.LAST/100);
  for(let k=0;k<light.length;k++) {
    const mark=v.CURSORS>=50 && (k%w===left||k%w===right);
    const glow=(light[k-1]||0)+(light[k+1]||0)+(light[k-w]||0)+(light[k+w]||0);
    if(!light[k]&&!glow&&!mark) continue;
    const p=1-Math.exp(-light[k]-.12*glow);
    out[3*k]+=p*136+mark*106;
    out[3*k+1]+=p*228+mark*103;
    out[3*k+2]+=p*130+mark*34;
  }
  // Keep fewer than one quarter of cells capable of a .10 transition
  // between ANY two pictures, even across seeks and live source changes.
  const levels=root.S88Signal.measure(w,h,out);
  const limit=levels.slice(0,levels.length/2).sort().reverse()[Math.floor(levels.length/16)];
  if(limit>.09) {
    const gain=(.09/limit)**(1/2.2);
    for(let i=0;i<out.length;i++) out[i]=Math.floor(out[i]*gain);
  }
  return {Out:out,sweep:sweeps[0],cursor:cursor(sweeps[0],v)};
}
// 480 points per picture, 12000 per second. Cache the *sweeps* for a
// moving picture. All history is also obtainable by direct sample address.
function song(w,h,t,v,n,s,wait,path) {
  const inputs=root.S88Bench.inputs(s,t).map(p=>({...p,at:root.S88Bench.enginePlace(s,p.at)}));
  let failed=false;
  const blocks=new Map(), rate=12000, size=480;
  function block(f) {
    if(f<0) return null;
    if(!blocks.has(f)) {
      const data=inputs.map(p=>{
        const addr=root.S88.tapPlace(p.at), key=addr[0]===3 && addr[2]<0?-2:[...addr,p.at.slot==null?0:2, p.at.slot==null?1:0];
        const frame=root.S88VideoListen.read(s,f,key,wait);
        if(frame?.failed) failed=true;
        return frame?.trace?.[p.at.slot!=null?+(p.row===0):p.row];
      });
      blocks.set(f,data);
    }
    return blocks.get(f);
  }
  function windowAt(first,last) {
    const pair=inputs.map(()=>new Float32Array((last-first+1)*size));
    for(let f=first;f<=last;f++) {
      const data=block(f);
      for(let i=0;i<2;i++) if(data?.[i]) {
        const k=(f-first)*size;
        pair[i].set(data[i],k);
        if(inputs[i].gain!==1) for(let j=k;j<k+size;j++) pair[i][j]*=inputs[i].gain;
      }
    }
    return pair;
  }
  if(Number.isSafeInteger(t.video?.hold)&&t.video.hold>=0) n=t.video.hold;
  const count=Math.ceil(span(v,rate)/size), list=[];
  if(v.SINGLE>=50) {
    const arm=Number.isSafeInteger(t.video?.arm)&&t.video.arm>=0?t.video.arm:0;
    const k=v.FROM>=50?1:0;
    const key=[arm,k,v.LEVEL,v.SLOPE].join();
    if(path.single?.key!==key) path.single={key,from:arm};
    const one=path.single;
    while(one.from<=n && one.hit==null) {
      const f=one.from;
      if(!block(f)[k]) break;
      const x=windowAt(f-1,f)[k], start=trigger(x,rate,v,size);
      if(start>=0) one.hit=(f-1)*size+start;
      one.from++;
      blocks.delete(f-1);
    }
    if(n>=arm && one.hit!=null && one.hit<(n+1)*size) {
      const f=Math.floor(one.hit/size);
      list.push(sweep(...windowAt(f,f+count+1),rate,v,one.hit-f*size));
    }
  } else {
    path.sweeps||=new Map();
    for(let f=n;f>=Math.max(0,n-ages(v)+1);f--) {
      const key=[f,v.TIME,v.FROM,v.LEVEL,v.SLOPE].join();
      if(!path.sweeps.has(key)) {
        const pair=windowAt(f-count-2,f);
        // A sweep already in flight at the start of the song has blank pre-roll.
        path.sweeps.set(key,sweep(...pair,rate,v));
        if(path.sweeps.size>14) path.sweeps.delete(path.sweeps.keys().next().value);
      }
      list.push(path.sweeps.get(key));
    }
  }
  return {...draw(w,h,v,list),failed};
}
// One visible live tube. Shared bridge packets are rolling windows that
// mutate on arrival. Keep only the part used by the sweep and its trigger.
const held=new WeakMap();
function reader(wake) {
  const M=root.S88, B=root.S88Bench, taps=new Map();
  let ports,inputs,previous,score,generation,history=[],last,sequence=0,done=0,pending;
  function stop() {
    for(const tap of taps.values()) tap.stop();
    taps.clear();pending=null;done=sequence;
  }
  function listen() {
    for(const {key,place} of inputs) {
      if(taps.has(key)) continue;
      const tap={since:performance.now()};
      try {
        tap.stop=M.watch(place,'trace',d=>{
          tap.data=d.live?d:null;
          if(key===inputs[0].key && d.live) sequence+=d.count;
          wake();
        });
      } catch {stop();return false;}
      taps.set(key,tap);
    }
    return true;
  }
  function read(w,h,t,v) {
    const change=t!==previous||score!==M.song||generation!==B.generation;
    if(change) {
      inputs=B.inputs(M.song,t).map(p=>{
        const place=B.enginePlace(M.song,p.at);
        return {...p,key:JSON.stringify(place),place};
      });
      const key=JSON.stringify(inputs);
      if(key!==ports || generation!==B.generation || t.slot!==previous?.slot) {
        stop();ports=key;
        const saved=held.get(t);
        history=saved?.generation===B.generation?saved.history.slice():[];
      }
      previous=t;score=M.song;generation=B.generation;last=null;
    }
    const single=v.SINGLE>=50, latched=history.length && (single || t.video?.hold!=null);
    let failed=false;
    if(latched) {
      stop();
      if(change) held.set(t,{generation,history:history.slice()});
    }
    else if(!listen()) failed=true;
    else {
      const sources=inputs.map(p=>taps.get(p.key));
      if(sources.every(x=>x.data) && sequence!==done) {
        const sr=M.sampleRate?.()||48000,rate=sr/Math.max(1,Math.round(sr/12000));
        const count=Math.min(32768,Math.ceil(span(v,rate)+.08*rate)+2048);
        const [a,b]=sources.map(({data},i)=>{
          const {row,gain}=inputs[i], line=data.rows[row].slice(-count);
          if(gain!==1) for(let j=0;j<line.length;j++) line[j]*=gain;
          return line;
        });
        if(single && pending==null) {
          const at=trigger(v.FROM>=50?b:a,rate,v,a.length-(sequence-done));
          if(at>=0) pending=sequence+at-a.length;
        }
        done=sequence;
        if(!single || pending!=null && sequence-pending>=span(v,rate)+1) {
          const q=sweep(a,b,rate,v,single?a.length+pending-sequence:undefined);
          history.unshift(q);history.length=Math.min(history.length,ages(v));
          last=null;
          if(single || t.video?.hold!=null) {
            stop();
            held.set(t,{generation,history:history.slice()});
          }
        }
      }
      failed=sources.some(x=>!x.data && performance.now()-x.since>1200);
    }
    if(!last||last.failed!==failed) last={...draw(w,h,v,history),failed};
    return last;
  }
  return {read,stop};
}
function preview(canvas,a,b,rate,v) {
  const r=canvas.getBoundingClientRect();
  if(canvas.ownerDocument.hidden||!r.width||r.bottom<=0||r.top>=canvas.ownerDocument.defaultView.innerHeight) return;
  const q=sweep(a,b,rate,v);
  const w=8*Math.round(Math.max(160,Math.min(480,canvas.clientWidth||480))/8);
  const h=6*Math.round(w*.625/6);
  root.S88VideoPlay.paint(canvas,draw(w,h,v,[q]).Out,w,h);
}
root.S88Beam={reader,preview,time,volts,span,trigger,sweep,cursor,ages,draw,song};
})(window);
