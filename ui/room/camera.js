// CAMERAS IN THE ROOM (docs/ROOM-PLAN.md, 2): what is worked out, with no picture. Film has 25 pictures a second, counted from the song's first
// beat. snapshot(on, frame) says where all stands in one of them: the Table with every dial where the song's lanes and LFOs have taken it, how far
// each wheel has turned, and where each camera is and looks. It is a function of the song and the number of the picture alone, with no clock and
// no chance, so played, jumped to and exported it is the same. What draws it is render() in ui/tape-room.js; ui/room/camera-film.js asks for both.
// Defines window.S88RoomCamera.
(function (root) {
'use strict';
const TAU = Math.PI * 2, RAD = Math.PI / 180, FPS = 25;
/** @param {number} v @param {number} lo @param {number} hi */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** @param {number} v */
const fract = v => v - Math.floor(v);
/** @param {number} a @param {number} b @param {number} f */
const mix = (a, b, f) => a + (b - a) * f;
/** @param {number} f */
const soft = f => f * f * (3 - 2 * f);
const T = () => root.S88Tabletop;
/** @param {TableVec3} a @param {TableVec3} b @returns {TableVec3} */
const sub = (a, b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
/** @param {number[]} a */
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
/** chance that is always the same: 0..1 for a number and another */
/** @param {number} a */
const dice = (a, b = 0) => { let x = (Math.imul(a | 0, 7919) + Math.imul(b | 0, 104729) + 12345) >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
/** the picture of the film that is shown at a beat, and the beat a picture is of */
/** @param {number} beat @param {number} bpm */
const frameAt = (beat, bpm) => Math.max(0, Math.floor(beat * 60 / bpm * FPS + 1e-6));
/** @param {number} frame @param {number} bpm */
const beatOf = (frame, bpm) => frame / FPS * bpm / 60;

/** an LFO of the song at a beat, -1..1 (0..1 if it only goes up), as if it had run since the song began */
function lfo(L, beat, bpm) {
  const M = root.S88, beats = M._internal.LFO_DIV_BEATS[L.div || 0], hz = 0.02 * 2 ** (clamp(L.rate ?? 64, Math.min(0, L.rate ?? 64), 127) / 127 * 12), at = (L.div ? beat / beats : beat * 60 / bpm * hz) + (L.phase || 0) / 360, p = fract(at), n = Math.floor(at), held = k => dice(k, 77) * 2 - 1, s = L.shape | 0;
  const y = s === 6 ? held(n) : s === 7 ? mix(held(n - 1), held(n), soft(p)) : s === 12 ? mix(held(n - 1), held(n), L.glide > 0 ? clamp(p / (L.glide / 100), 0, 1) : 1) : M.lfoShapeAt(s, p || 0.0001, L) || 0;
  return (L.uni ? (y + 1) / 2 : y) * (L.depth ?? 100) / 100;
}
/** a lane as the engine reads it (Tabletop.cpp, laneAt) */
function lane(l, pos, before) {
  let i = 0; while (i < l.length && l[i] <= pos) i += 2; if (!i) return before; const a = l[i - 2], v = l[i - 1]; if (i >= l.length || l[i] - a > 1) return v; return v + (l[i + 1] - v) * (pos - a) / Math.max(1e-9, l[i] - a);
}

// Dimensions in cm, room axes [x,y,height]. The optical centre is the
// intersection of the wrist axes. Nothing rotates about the front glass.
// Keep the two telescopes on separate decks even at a complete fold.
/** @param {TableVec3} p @param {number} a @param {number} r @param {number} h @returns {TableVec3} */
const along = (p, a, r, h) => [p[0]+r*Math.cos(a), p[1]+r*Math.sin(a), h];
/** @param {TableVec3} a @param {TableVec3} b @param {{x:number,y:number}} p */
const gap = (a,b,p) => {
  const x=b[0]-a[0], y=b[1]-a[1], u=clamp(((p.x-a[0])*x+(p.y-a[1])*y)/(x*x+y*y||1),0,1);
  return Math.hypot(a[0]+x*u-p.x,a[1]+y*u-p.y);
};
/** @param {{x:number,y:number,turn:number,slot?:number}} t
 * @param {(id:string)=>number} v @param {(id:string)=>number} angle
 * @param {{slot:number,x:number,y:number,h:number,r:number}[]} obstacles
 * @param {{w:number,h:number,d:number}} [room] @param {TableVec3} [dock] */
function mount(t, v, angle, obstacles, room, dock) {
  // A foot can be closer to a wall than the swinging fork. Offset the
  // column on its shoe there, leaving the meshing ring where it was put.
  const edgeX=(room?.w||4000)/2-12, edgeY=(room?.d||4000)/2-12;
  const x=clamp(t.x,-edgeX,edgeX), y=clamp(t.y,-edgeY,edgeY);
  const face=t.turn*RAD, dx=(dock?.[0]??0)-x, dy=(dock?.[1]??0)-y;
  const yaw=dock ? Math.atan2(dy,dx) : face+angle('ROUND'), bend=dock ? 0 : angle('ELBOW');
  const pitch=dock ? 0 : clamp(angle('SHOULDER'),-55*RAD,55*RAD);
  const length=dock ? Math.hypot(dx,dy) : v('BOOM')+v('EXTEND');
  const ceiling=(room?.h || 1800)-12;
  // Both weights slide with their loads. Outer load 2 kg, weight 5 kg;
  // the balanced assembly and elbow weigh 8 kg, shoulder stack 20 kg.
  // The telescopes retract together against a wall, including on the return side.
  /** @param {number} scale */
  function build(scale) {
    const r=length*scale/2, first=r*Math.cos(pitch), rise=r*Math.sin(pitch);
    const compact=r<.001, deck=compact ? 0 : dock ? 6 : 10;
    const base=dock ? 14 : 16;
    const lift=compact ? 12 : dock ? 12 : 16;
    // When the second link folds over the first the levelling column
    // extends to keep its underside above the shoulder casting.
    const step=deck+Math.max(0,-rise);
    const H=dock ? dock[2] : v('HIGH')+rise;
    const h=Math.max(base,base-rise,Math.min(H,ceiling)-rise-step-lift);
    /** @type {TableVec3} */
    const shoulder=[x,y,h];
    const hinge=along(shoulder,yaw,first,h+rise);
    /** @type {TableVec3} */
    const elbow=[hinge[0],hinge[1],hinge[2]+step];
    const wrist=along(elbow,yaw+bend,r,elbow[2]);
    /** @type {TableVec3} */
    const eye=[wrist[0],wrist[1],wrist[2]+lift];
    const tail=along(shoulder,yaw,-.4*first,h), trim=along(elbow,yaw+bend,-.4*r,elbow[2]);
    const nodes=[shoulder,hinge,elbow,wrist,eye,tail,trim];
    let up=0;
    if (!dock) for (const o of obstacles) {
      if(o.slot===t.slot) continue;
      if(gap(tail,hinge,o)<o.r+5) up=Math.max(up,o.h+6-Math.min(h,hinge[2]));
      if(gap(trim,wrist,o)<o.r+5) up=Math.max(up,o.h+6-elbow[2]);
      if(gap(eye,eye,o)<o.r+12) up=Math.max(up,o.h+2-wrist[2]);
    }
    // A wall-height neighbour cannot be overflown. Retract instead.
    if(compact) up=Math.min(up,ceiling-eye[2]);
    if(up) for(const p of nodes) p[2]+=up;
    return {shoulder,hinge,elbow,wrist,eye,tail,trim,yaw,bend,pitch,compact,nodes};
  }
  let q=build(1);
  /** @param {ReturnType<typeof build>} q */
  const fits = q => q.eye[2]<=ceiling && q.nodes.every(([x,y]) =>
    Math.abs(x)<=edgeX && Math.abs(y)<=edgeY);
  if(!fits(q)) {
    let lo=0, hi=1;
    q=build(0);
    for(let i=0;i<14;i++) {
      const mid=(lo+hi)/2, trial=build(mid);
      if(fits(trial)) {lo=mid;q=trial;} else hi=mid;
    }
  }
  /** @type {TableVec3} */
  const hub=[t.x,t.y,0];
  const feet=[];
  for(let i=0;i<3;i++) {
    const angle=face+TAU*i/3;
    let r=24;
    while(r>6) {
      const end=along(hub,angle,r,0);
      if(Math.abs(end[0])+2<=(room?.w||3600)/2 && Math.abs(end[1])+2<=(room?.d||3600)/2 &&
          !obstacles.some(o=>o.slot!==t.slot && gap(hub,end,o)<o.r+2)) break;
      r-=2;
    }
    feet.push(r);
  }
  return {...q,feet};
}

/** the Table of a song, to be asked where all is at a place in it (in sixteenths; null: nothing plays) */
function at(song) {
  const X = T(), k = song?.tracks?.findIndex(q => q.host?.id === 'tabletop') ?? -1; if (k < 0) return null;
  return from(X.state(song.tracks[k].host.state, X.loop?.(song)), { bpm: Number(song.bpm) || 120, lfos: song.tracks[k].patch?.lfo || [], sways: song.optics?.sways || [], routes: song.tracks[k].patch?.mod || [] });
}
function from(s, { bpm = 120, lfos = [], sways = [], routes = [] } = {}) {
  const X = T(), kind = t => X.kind(t.kind), trains = X.trains(s), thing = slot => X.at(s, slot), hands = s.things.filter(t => kind(t).main).slice(0, 8);
  const ways = t => sways.filter(q => q[0] === t.slot).concat(routes.flatMap(r => { const m = /^INSERT 1 P(\d)$/.exec(r.dst || ''), l = /^LFO ?(\d)$/.exec(String(root.S88?.MOD_SRCS?.[r.src] ?? r.src ?? '')); return m && l && hands[m[1] - 1] === t ? [[t.slot, kind(t).main, +l[1], r.amt]] : []; }));
  const moves = new Map(s.things.map(t => [t.slot, { lanes: (s.gestures || []).filter(g => g[0] === t.slot), ways: ways(t) }]));
  /** a dial, 0..100, with all that moves it */
  const raw = (t, id, pos) => {
    let v = X.value(t, id); const m = pos == null ? null : moves.get(t.slot); if (!m) return v;
    for (const g of m.lanes) if (g[1] === id) v = lane(g[2], pos, v);
    for (const [, key, n, amount] of m.ways) if (key === id && lfos[n - 1]) v = clamp(v + lfo(lfos[n - 1], pos / 4, bpm) * amount, 0, 100);
    return v;
  };
  const value = (t, id, pos) => X.meant(X.dial(kind(t), id), raw(t, id, pos));
  /** the dials of a thing that the song moves */
  const moved = t => { const m = moves.get(t.slot); return [...new Set([...m.lanes.map(g => g[1]), ...m.ways.map(w => w[1])])]; };
  // A recorded pull is a ratchet, not an angle. Sample Flywheel.h on a
  // fixed grid and keep whole film frames. A fractional query (path or
  // lazy follow) never advances a saved frame. Seeking uses the same grid.
  /** @type {Map<number,[number,number,number][]>} */
  const rolls=new Map();
  /** @param {TableThing} t @param {number} pos */
  function flywheel(t,pos) {
    const rate=bpm/15, ticks=Math.max(0,pos*FPS/rate), n=Math.floor(ticks);
    if(!Number.isFinite(ticks)) return [0,0];
    let states=rolls.get(t.slot);
    if(!states) {
      const hand=value(t,'HAND',0);
      states=[[hand,value(t,'BRAKE',0)?0:value(t,'SPEED',0)/15,hand]];
      rolls.set(t.slot,states);
    }
    while(states.length<=n+1) {
      const frame=states.length-1, last=states[frame];
      if(!last) return [0,0];
      let [at,speed,hand]=last;
      const dt=1/(4*FPS);
      for(let i=0;i<4;i++) {
        const step=(4*frame+i+1)*dt*rate;
        const next=value(t,'HAND',step), pull=(next-hand)/dt, mass=value(t,'WEIGHT',step);
        const brake=value(t,'BRAKE',step), floor=brake?0:value(t,'SPEED',step)/15;
        hand=next;
        if(pull>speed) speed+=(Math.min(40,pull)-speed)*Math.min(1,dt*26/Math.sqrt(mass));
        else if(speed>floor) speed-=Math.min(speed-floor,(speed*.55+.35)*dt/mass);
        if(speed<floor) speed+=(floor-speed)*dt*2.5;
        if(value(t,'BEAT',step) && speed>.05) {
          const oct=Math.log2(speed/rate), k=clamp(Math.round(oct),-2,1);
          if(Math.abs(oct-k)<.34) {
            const target=rate*2**k, off=at-target*(4*frame+i)*dt;
            speed+=((target-speed)*4-(off-Math.floor(off+.5))*9)*dt;
          }
        }
        if(brake) {speed*=1-14*dt; if(speed<.02) speed=0;}
        at+=speed*dt;
      }
      states.push([at,speed,hand]);
    }
    const a=states[n], b=states[n+1];
    if(!a || !b) return [0,0];
    return [mix(a[0],b[0],ticks-n),mix(a[1],b[1],ticks-n)];
  }
  /** where the first wheel of a train is, in steps of its rim, and how many a second (Mainspring.h) */
  const drive = (t, pos) => {
    if(t?.kind==='flywheel' && pos!=null) return flywheel(t,pos);
    if (t?.kind !== 'mainspring' || pos == null) return [0, 0]; const clock = value(t, 'CLOCK', pos), hand = value(t, 'HAND', pos), late = value(t, 'BEAT', pos) / 100, speed = clock === 1 ? value(t, 'SPEED', pos) : clock === 0 ? bpm : 0, p = pos * speed / bpm;
    const n = Math.floor(p * 0.5), u = p * 0.5 - n; return [2 * (n + (u < late ? u / late * 0.5 : 0.5 + (u - late) / (1 - late) * 0.5)) + hand, speed / 15];
  };
  /** how often a wheel of a train has gone round */
  const turned = (slot, pos) => { const q = trains[slot], t = thing(slot); return q && t ? drive(thing(q.root), pos)[0] * q.sign * q.ratio / X.steps(t) : 0; };
  /** a place on a thing, [along, how high, across], as [x, y, how high] in the room */
  const spot = (t, p) => { const a = t.turn * RAD, c = Math.cos(a), z = Math.sin(a); return [t.x + p[0] * c - p[2] * z, t.y + p[0] * z + p[2] * c, p[1]]; };
  const middle = (t,pos=null) => (['screen','cloth'].includes(t.kind) ? [t.x,t.y,Math.max(value(t,'RISE',pos),value(t,'SIZE',pos)*9/32+5)] : t.kind === 'camera' ? [t.x, t.y, value(t, 'HIGH', null)] : [t.x, t.y, kind(t).size[2] * 0.55]);
  const aimed = (t, pos) => { const n = Math.round(value(t, 'AIM', pos)) - 1; return n >= 0 && n !== t.slot ? thing(n) : null; };
  /** its lens at the eyepiece of a kaleidoscope (where that is: ui/table/things/kaleidoscope/look.js) */
  const NEARLY = 17, PITCH = 0.306, eyepiece = o => ({ eye: spot(o, [0, 27 + Math.sin(PITCH) * NEARLY, 14 + Math.cos(PITCH) * NEARLY]), to: spot(o, [0, 27 - Math.sin(PITCH) * 25, 14 - Math.cos(PITCH) * 25]) });
  const obstacles=s.things.map(t=>{
    const [w,d,h]=X.sizeOf(t);
    return {slot:t.slot,x:t.x,y:t.y,r:Math.hypot(w,d)/2,h};
  });
  // A clutch per axis. FROM is a signed train's output shaft, zero
  // selects our belt/ring. ARC substitutes a crank for direct rotation.
  /** @param {TableThing} t @param {string} id @param {number|null} pos */
  function joint(t,id,pos) {
    const v=(/** @type {string} */ k)=>value(t,k,pos), source=v(id+'FROM'), ratio=v(id+'RATE');
    const phase=turned(source ? source-1 : t.slot,pos)*TAU*ratio/v('GEARED');
    const arc=v(id+'ARC')*RAD;
    // Bounded axles run on a crank even with the stops fully open.
    const span=arc || (id==='SHOULDER' ? 55*RAD : id==='TILT' ? 85*RAD : 0);
    return v(id)*RAD+(span ? span*Math.sin(phase) : phase);
  }
  /** @param {TableThing} t @param {number|null} pos */
  function place(t,pos) {
    const o=aimed(t,pos), v=(/** @type {string} */ id)=>value(t,id,pos);
    const dock=o?.kind==='kaleidoscope' && v('THROUGH') ? eyepiece(o) : null;
    const rig=mount(t,v,id=>joint(t,id,pos),obstacles,s.room,dock?.eye);
    return {rig,eye:rig.eye,dock,on:o};
  }
  /** @param {TableThing} t @param {number|null} pos */
  function now(t,pos) {
    const q=place(t,pos), {eye,dock,on:o}=q;
    if(dock) return {...q,to:dock.to};
    if(value(t,'PATH',pos)) {
      const p=pos??0, delta=beatOf(1,bpm)*4;
      const d=sub(place(t,p+delta).eye,place(t,Math.max(0,p-delta)).eye);
      if(Math.hypot(...d)>1e-7) return {...q,to:unit(d).map((v,i)=>(eye[i]??0)+60*v)};
    }
    const to=o ? (o.kind==='camera' ? place(o,pos).eye : middle(o,pos)) :
      along(eye,t.turn*RAD,60,eye[2]*.7);
    return {...q,to};
  }
  /** @param {TableThing} t @param {number|null} pos */
  function pose(t,pos) {
    const q=now(t,pos), lazy=pos!=null && !q.dock ? value(t,'LAZY',pos) : 0;
    /** @type {TableVec3} */
    let to=[q.to[0],q.to[1],q.to[2]];
    if(lazy>.05 && (!q.on || value(t,'PATH',pos) || ['camera','screen','cloth'].includes(q.on.kind) || moved(t).includes('AIM'))) {
      let sum=0;
      to=[0,0,0];
      for(let i=0;i<24;i++) {
        const f=(i+.5)/24,w=Math.exp(-3*f)*(1-f),p=now(t,Math.max(0,pos-f*lazy*3)).to;
        sum+=w;
        to=[to[0]+p[0]*w,to[1]+p[1]*w,to[2]+p[2]*w];
      }
      to=[to[0]/sum,to[1]/sum,to[2]/sum];
    }
    const d=sub(to,q.eye), far=Math.max(1,Math.hypot(...d));
    const yaw=Math.atan2(d[1],d[0])+(q.dock?0:joint(t,'PAN',pos));
    const tilt=clamp(Math.atan2(d[2],Math.hypot(d[0],d[1]))+(q.dock?0:joint(t,'TILT',pos)),-Math.PI/2,Math.PI/2);
    const roll=joint(t,'ROLL',pos), c=Math.cos(yaw), z=Math.sin(yaw);
    // Up in renderer order (x,height,y), defined even looking straight down.
    const a=-Math.sin(tilt)*Math.cos(roll), b=Math.sin(roll);
    const up=[c*a-z*b,Math.cos(tilt)*Math.cos(roll),z*a+c*b];
    return {eye:q.eye,to:along(q.eye,yaw,far*Math.cos(tilt),q.eye[2]+far*Math.sin(tilt)),
      yaw,tilt,roll,up,rig:q.rig,far,on:q.on,lens:2*Math.atan(12/value(t,'LENS',pos))};
  }
  const cameras = () => s.things.filter(t => t.kind === 'camera'), restless = s.things.some(t => moved(t).length), size = Math.max(0, ...s.things.map(t => t.slot + 1)), calm = { ...s, chosen: -1 };
  /** picture number `frame` of the film: { frame, secs, pos, table, told, cameras: { slot: { eye, to, far, lens, focus, open, light } } }. told is as
   *  the engine tells it, as much of it as the song alone can say: how its wheels stand. (A marble that rolls, a hammer on its way down: at rest) */
  /** @param {number} frame */
  const snapshot = frame => {
    const pos = beatOf(frame, bpm) * 4, table = !restless ? calm : { ...calm, things: s.things.map(t => { const l = moved(t); return l.length ? { ...t, set: { ...t.set, ...Object.fromEntries(l.map(id => [id, raw(t, id, pos)])) } } : t; }) };
    const told = { exact: true, pos, loose: [], things: Array.from({ length: size }, (_, i) => { const t = thing(i), d = t && kind(t).gear ? drive(t, pos) : [0, 0]; return [0, 0, 0, d[0], d[1] || 0.01]; }) }; // (never quite still: a long step then sets every wheel where it is, and does not lead it there)
    return { frame, secs: frame / FPS, pos, table, told, on: self, cameras: Object.fromEntries(cameras().map(t => [t.slot, { ...pose(t, pos), focus: value(t, 'FOCUS', pos), open: value(t, 'OPEN', pos) / 100, light: 2 ** value(t, 'LIGHT', pos) }])) };
  };
  const self = { state: s, bpm, value, raw, moved, turned, joint, pose, middle, aimed, cameras, thing, spot, snapshot };
  return self;
}

let key = [], its = null;
const Camera = root.S88RoomCamera = { FPS, frameAt, beatOf, lfo, lane, at, from, dice,
  /** what is being filmed, while it is: { on, pos, by: the camera whose picture it is } */ taking: null,
  /** the page's own song, as it stands now */
  live() {
    const song=root.S88?.song;
    if(!song) return null;
    const is=[song.tracks,song.optics,song.bpm];
    if(is.some((v,i)=>v!==key[i])) {key=is;its=at(song);}
    if(!its) return null;
    const step=root.S88.heardSteps?.() ?? root.S88.status?.tabletop?.pos ?? 0;
    return {on:its,pos:beatOf(frameAt(step/4,its.bpm),its.bpm)*4};
  },
  /** The look uses the same joints in local (x,height,z) coordinates. */
  /** @param {StandThingArg} t @returns {CameraStandPose} */
  stands(t) {
    const q=Camera.taking || Camera.live(), o=q?.on.thing(t.slot);
    const live=o?.kind==='camera', a=live ? o.turn*RAD : 0, c=Math.cos(a), z=Math.sin(a);
    const p=live ? q.eyes?.[t.slot] || q.on.pose(o,q.pos) : null;
    const rig=p?.rig || mount({x:0,y:0,turn:0},t.v,id=>t.v(id)*RAD,[]);
    /** @param {TableVec3} p @returns {TableVec3} */
    const own=([x,y,h])=>{
      const u=x-(live?o.x:0), w=y-(live?o.y:0);
      return [u*c+w*z,h,w*c-u*z];
    };
    return {feet:rig.feet,shoulder:own(rig.shoulder),hinge:own(rig.hinge),elbow:own(rig.elbow),
      wrist:own(rig.wrist),eye:own(rig.eye),tail:own(rig.tail),trim:own(rig.trim),compact:rig.compact,round:rig.yaw-a,
      pitch:rig.pitch,bend:rig.bend,yaw:p ? p.yaw-a : t.v('PAN')*RAD,
      tilt:p?.tilt ?? t.v('TILT')*RAD,roll:p?.roll ?? t.v('ROLL')*RAD,
      viewer:q?.eyes ? own(q.eyes[q.by].eye) : null,
      turns:live ? q.on.turned(o.slot,q.pos) : 0, filming:q?.by===t.slot && q?.by!=null};
  } };
})(typeof window !== 'undefined' ? window : globalThis);
