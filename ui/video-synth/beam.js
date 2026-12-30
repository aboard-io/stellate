// The phosphor is a function of sweeps, never the previous displayed bitmap.
// Both the worker's recording and the live rolling window supply sample pairs.
(function(/** @type {typeof globalThis} */ root) {
'use strict';
const {time,volts,span,trigger,sample,sweep,cursor}=root.S88Scope;
/** @param {VideoParamMap} v @param {string} k @returns {number} */
const param=(v,k)=>v[k]??0;
/** @param {VideoParamMap} v @returns {number} */
const ages=v=>[1,4,12][Math.round(param(v,'DECAY')/50)]??1;
// Linear additive deposition along the path. The same time spent over a
// shorter path concentrates more charge. A stationary spot saturates.
/** @param {number} w @param {number} h @param {VideoParamMap} v @param {ScopeSweep} q @param {Float32Array} light @param {number} age */
function expose(w,h,v,q,light,age) {
  const mode=Math.round(param(v,'MODE')/25), xy=mode===4, chop=mode===1;
  const fade=age?Math.exp(-3*age/ages(v))*.55:1;
  const points=Math.max(2,Math.ceil(q.length));
  const scale=h/8/volts(v), sx=w/10/volts(v);
  /** @param {number} x @param {number} y @param {number} charge */
  function dot(x,y,charge) {
    const i=Math.floor(x),j=Math.floor(y);
    if(i<0||i>=w-1||j<0||j>=h-1) return;
    const k=i+j*w, u=x-i, z=y-j;
    light[k]=(light[k]??0)+charge*(1-u)*(1-z);
    light[k+1]=(light[k+1]??0)+charge*u*(1-z);
    light[k+w]=(light[k+w]??0)+charge*(1-u)*z;
    light[k+w+1]=(light[k+w+1]??0)+charge*u*z;
  }
  for(let channel=0;channel<=(chop?1:0);channel++) {
    let px=0,py=0;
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
/** @type {{ w: number; h: number; rgb: Uint8ClampedArray } | null} */
let plate=null;
/** @param {number} w @param {number} h @returns {Uint8ClampedArray} */
function graticule(w,h) {
  if(plate?.w===w && plate.h===h) return plate.rgb;
  const rgb=new Uint8ClampedArray(w*h*3);
  const dx=w/10,dy=h/8;
  /** @param {number} x @param {number} d @returns {number} */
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
/** @type {S88BeamApi['draw']} */
function draw(w,h,v,sweeps) {
  const light=new Float32Array(w*h), out=graticule(w,h).slice();
  sweeps.forEach((q,i)=>{if(q) expose(w,h,v,q,light,i);});
  const left=Math.round((w-1)*param(v,'FIRST')/100),right=Math.round((w-1)*param(v,'LAST')/100);
  for(let k=0;k<light.length;k++) {
    const lk=light[k]??0;
    const mark=param(v,'CURSORS')>=50 && (k%w===left||k%w===right) ? 1 : 0;
    const glow=(light[k-1]||0)+(light[k+1]||0)+(light[k-w]||0)+(light[k+w]||0);
    if(!lk&&!glow&&!mark) continue;
    const p=1-Math.exp(-lk-.12*glow);
    out[3*k]=(out[3*k]??0)+p*136+mark*106;
    out[3*k+1]=(out[3*k+1]??0)+p*228+mark*103;
    out[3*k+2]=(out[3*k+2]??0)+p*130+mark*34;
  }
  // Keep fewer than one quarter of cells capable of a .10 transition
  // between ANY two pictures, even across seeks and live source changes.
  const levels=root.S88Signal.measure(w,h,out);
  const limit=levels.slice(0,levels.length/2).sort().reverse()[Math.floor(levels.length/16)]??0;
  if(limit>.09) {
    const gain=(.09/limit)**(1/2.2);
    for(let i=0;i<out.length;i++) out[i]=Math.floor((out[i]??0)*gain);
  }
  const first=sweeps[0]??null;
  return {Out:out,sweep:first,cursor:cursor(first,v)};
}
// 480 points per picture, 12000 per second. Cache the *sweeps* for a
// moving picture. All history is also obtainable by direct sample address.
/** @type {S88BeamApi['song']} */
function song(w,h,t,v,n,s,wait,path) {
  const inputs=root.S88Bench.inputs(s,t).map(p=>({...p,at:root.S88Bench.enginePlace(s,p.at)}));
  let failed=false;
  /** @type {Map<number, Array<Float32Array | undefined>>} */
  const blocks=new Map();
  const rate=12000, size=480;
  const tapPlace=/** @type {{ tapPlace(at: BenchPlace): number[] }} */ (/** @type {unknown} */ (root.S88)).tapPlace;
  /** @param {number} f @returns {Array<Float32Array | undefined> | null} */
  function block(f) {
    if(f<0) return null;
    if(!blocks.has(f)) {
      const data=inputs.map(p=>{
        const addr=tapPlace(p.at), key=addr[0]===3 && (addr[2]??0)<0?-2:[...addr,p.at.slot==null?0:2, p.at.slot==null?1:0];
        const frame=root.S88VideoListen.read(s,f,key,wait);
        if(frame?.failed) failed=true;
        return frame?.trace?.[p.at.slot!=null?+(p.row===0):p.row];
      });
      blocks.set(f,data);
    }
    return blocks.get(f)??null;
  }
  /** @param {number} first @param {number} last @returns {[Float32Array, Float32Array]} */
  function windowAt(first,last) {
    /** @type {[Float32Array, Float32Array]} */
    const pair=[new Float32Array((last-first+1)*size),new Float32Array((last-first+1)*size)];
    for(let f=first;f<=last;f++) {
      const data=block(f);
      for(let i=0;i<2;i++) {
        const di=data?.[i], pi=pair[i], inp=inputs[i];
        if(di && pi && inp) {
          const k=(f-first)*size;
          pi.set(di,k);
          if(inp.gain!==1) for(let j=k;j<k+size;j++) pi[j]=(pi[j]??0)*inp.gain;
        }
      }
    }
    return pair;
  }
  if(typeof t.video?.hold==='number' && Number.isSafeInteger(t.video.hold)&&t.video.hold>=0) n=t.video.hold;
  const count=Math.ceil(span(v,rate)/size);
  /** @type {Array<ScopeSweep | null>} */
  const list=[];
  if(param(v,'SINGLE')>=50) {
    const arm=typeof t.video?.arm==='number' && Number.isSafeInteger(t.video.arm)&&t.video.arm>=0?t.video.arm:0;
    const k=param(v,'FROM')>=50?1:0;
    const key=[arm,k,v['LEVEL'],v['SLOPE']].join();
    if(path.single?.key!==key) path.single={key,from:arm};
    const one=path.single;
    while(one.from<=n && one.hit==null) {
      const f=one.from;
      if(!block(f)?.[k]) break;
      const x=windowAt(f-1,f)[k], start=trigger(x,rate,v,size);
      if(start>=0) one.hit=(f-1)*size+start;
      one.from++;
      blocks.delete(f-1);
    }
    if(n>=arm && one.hit!=null && one.hit<(n+1)*size) {
      const f=Math.floor(one.hit/size);
      const [wa,wb]=windowAt(f,f+count+1);
      list.push(sweep(wa,wb,rate,v,one.hit-f*size));
    }
  } else {
    path.sweeps||=new Map();
    for(let f=n;f>=Math.max(0,n-ages(v)+1);f--) {
      const key=[f,v['TIME'],v['FROM'],v['LEVEL'],v['SLOPE']].join();
      if(!path.sweeps.has(key)) {
        const [wa,wb]=windowAt(f-count-2,f);
        // A sweep already in flight at the start of the song has blank pre-roll.
        path.sweeps.set(key,sweep(wa,wb,rate,v));
        if(path.sweeps.size>14) { const oldest=path.sweeps.keys().next().value; if (oldest!==undefined) path.sweeps.delete(oldest); }
      }
      list.push(path.sweeps.get(key)??null);
    }
  }
  return {...draw(w,h,v,list),failed};
}
// One visible live tube. Shared bridge packets are rolling windows that
// mutate on arrival. Keep only the part used by the sweep and its trigger.
/** @type {WeakMap<VideoThing, { generation: number; history: Array<ScopeSweep | null> }>} */
const held=new WeakMap();
/** @type {S88BeamApi['reader']} */
function reader(wake) {
  const M=root.S88, B=root.S88Bench;
  const watchApi=/** @type {{ watch(place: BenchPlace, kind: string, cb: (d: { live: boolean; count: number; rows: Float32Array[] }) => void): () => void; sampleRate?(): number }} */ (/** @type {unknown} */ (M));
  /** @type {Map<string, { since: number; stop?: () => void; data?: { live: boolean; count: number; rows: Float32Array[] } | null }>} */
  const taps=new Map();
  let ports='';
  /** @type {Array<BenchInput & { key: string; place: BenchPlace }>} */
  let inputs=[];
  /** @type {VideoThing | null} */
  let previous=null;
  /** @type {Song | null} */
  let score=null;
  let generation=-1;
  /** @type {Array<ScopeSweep | null>} */
  let history=[];
  /** @type {VideoStages | null} */
  let last=null;
  let sequence=0,done=0;
  /** @type {number | null} */
  let pending=null;
  function stop() {
    for(const tap of taps.values()) tap.stop?.();
    taps.clear();pending=null;done=sequence;
  }
  function listen() {
    for(const {key,place} of inputs) {
      if(taps.has(key)) continue;
      /** @type {{ since: number; stop?: () => void; data?: { live: boolean; count: number; rows: Float32Array[] } | null }} */
      const tap={since:performance.now()};
      try {
        tap.stop=watchApi.watch(place,'trace',d=>{
          tap.data=d.live?d:null;
          if(key===inputs[0]?.key && d.live) sequence+=d.count;
          wake();
        });
      } catch {stop();return false;}
      taps.set(key,tap);
    }
    return true;
  }
  /** @param {number} w @param {number} h @param {VideoThing} t @param {VideoParamMap} v @returns {VideoStages} */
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
    const single=param(v,'SINGLE')>=50, latched=history.length>0 && (single || t.video?.hold!=null);
    let failed=false;
    if(latched) {
      stop();
      if(change) held.set(t,{generation,history:history.slice()});
    }
    else if(!listen()) failed=true;
    else {
      const sources=inputs.map(p=>taps.get(p.key));
      if(sources.every(x=>x?.data) && sequence!==done) {
        const sr=watchApi.sampleRate?.()||48000,rate=sr/Math.max(1,Math.round(sr/12000));
        const count=Math.min(32768,Math.ceil(span(v,rate)+.08*rate)+2048);
        const lines=sources.map((src,i)=>{
          const inp=inputs[i], data=src?.data;
          if(!inp || !data) return new Float32Array(0);
          const {row,gain}=inp, line=(data.rows[row]??new Float32Array(0)).slice(-count);
          if(gain!==1) for(let j=0;j<line.length;j++) line[j]=(line[j]??0)*gain;
          return line;
        });
        const a=lines[0]??new Float32Array(0), b=lines[1]??new Float32Array(0);
        if(single && pending==null) {
          const at=trigger(param(v,'FROM')>=50?b:a,rate,v,a.length-(sequence-done));
          if(at>=0) pending=sequence+at-a.length;
        }
        done=sequence;
        if(!single || pending!=null && sequence-pending>=span(v,rate)+1) {
          const q=sweep(a,b,rate,v,single && pending!=null?a.length+pending-sequence:undefined);
          history.unshift(q);history.length=Math.min(history.length,ages(v));
          last=null;
          if(single || t.video?.hold!=null) {
            stop();
            held.set(t,{generation,history:history.slice()});
          }
        }
      }
      failed=sources.some(x=>!x?.data && x!=null && performance.now()-x.since>1200);
    }
    if(!last||last.failed!==failed) last={...draw(w,h,v,history),failed};
    return last;
  }
  return {read,stop};
}
/** @type {S88BeamApi['preview']} */
function preview(canvas,a,b,rate,v) {
  const r=canvas.getBoundingClientRect(), win=canvas.ownerDocument.defaultView;
  if(canvas.ownerDocument.hidden||!r.width||r.bottom<=0||(win && r.top>=win.innerHeight)) return;
  const q=sweep(a,b,rate,v);
  const w=8*Math.round(Math.max(160,Math.min(480,canvas.clientWidth||480))/8);
  const h=6*Math.round(w*.625/6);
  root.S88VideoPlay.paint(canvas,draw(w,h,v,[q]).Out,w,h);
}
root.S88Beam={reader,preview,time,volts,span,trigger,sample,sweep,cursor,ages,draw,song};
root.S88Bench.preview = preview;
})(window);
