// CAMERAS IN THE ROOM (docs/ROOM-PLAN.md, 2): what is worked out, with no picture. Film has 25 pictures a second, counted from the song's first
// beat. snapshot(on, frame) says where all stands in one of them: the Table with every dial where the song's lanes and LFOs have taken it, how far
// each wheel has turned, and where each camera is and looks. It is a function of the song and the number of the picture alone, with no clock and
// no chance, so played, jumped to and exported it is the same. What draws it is render() in ui/tape-room.js; ui/room/camera-film.js asks for both.
// Defines window.S88RoomCamera.
(function (root) {
'use strict';
const Math = globalThis.Math;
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
  let i=0, end=l.length;
  while(i<end) {
    const mid=((i+end)>>>2)*2;
    if(l[mid]<=pos) i=mid+2; else end=mid;
  }
  if (!i) return before; const a = l[i - 2], v = l[i - 1]; if (i >= l.length || l[i] - a > 1) return v; return v + (l[i + 1] - v) * (pos - a) / Math.max(1e-9, l[i] - a);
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
// The corner of a 16:9 frame at 14 mm is 60.24 degrees off axis.
// Two supporting planes of a 61 degree cone clear every roll. In the
// vertical section along pan, bound each rail (including its service
// loop) by its two end boxes. The lower plane clears even a 24 cm leg.
/** @param {{eye:TableVec3,crown:TableVec3,nodes:TableVec3[]}} rig @param {number} yaw */
function travel(rig,yaw) {
  const {eye,crown}=rig, c=Math.cos(yaw), s=Math.sin(yaw);
  /** @param {TableVec3} p */
  const forward=p=>(p[0]-eye[0])*c+(p[1]-eye[1])*s;
  let high=9*RAD;
  for(const p of rig.nodes) if(p!==eye) {
    high=Math.min(high,Math.atan2(p[2]-eye[2]-5.5,forward(p)+5.5)-61*RAD);
  }
  // The pads are at most 26 cm from the column and lower than 4 cm.
  // Use their upper edge when ahead of the eye, lower edge otherwise.
  const back=-forward(crown), floor=eye[2]-(back<26?4:0);
  let low=Math.max(-90*RAD,-29*RAD-Math.atan2(back-26,floor));
  // Broadside, a level ray misses a 26 cm radius at 60 cm distance
  // (asin(26/60) < 29 degrees). Limit downward tilt at the column too.
  if(Math.hypot(eye[0]-crown[0],eye[1]-crown[1])>60 && back>=-1e-6) low=Math.min(low,0);
  if(back<6) low=Math.max(low,-14*RAD);
  return {low,high,ok:low<=high && back>=-1e-6};
}
/** @param {ReturnType<typeof mount>} rig @param {number} yaw @param {number} tilt */
function stopped(rig,yaw,tilt) {
  const radial=Math.atan2(rig.eye[1]-rig.crown[1],rig.eye[0]-rig.crown[0]);
  const delta=clamp(Math.atan2(Math.sin(yaw-radial),Math.cos(yaw-radial)),-Math.PI/2,Math.PI/2);
  yaw=radial+delta;
  let limits=travel(rig,yaw);
  if(!limits.ok) {
    let a=0,b=1;
    for(let i=0;i<12;i++) {
      const m=(a+b)/2;
      if(travel(rig,radial+delta*m).ok) a=m; else b=m;
    }
    yaw=radial+delta*a;
    limits=travel(rig,yaw);
  }
  return {yaw,tilt:clamp(tilt,limits.low,limits.high)};
}
/** @param {{x:number,y:number,turn:number,slot?:number}} t
 * @param {(id:string)=>number} v @param {(id:string)=>number} angle
 * @param {{slot:number,x:number,y:number,h:number,r:number}[]} obstacles
 * @param {{w:number,h:number,d:number}} [room] @param {TableVec3} [dock] */
function mount(t, v, angle, obstacles, room, dock, heading=t.turn*RAD, legacy=false, sample=false) {
  const head=dock ? 1 : v('HEAD') || 1;
  const clearance=12*head;
  const edgeX=(room?.w||4000)/2-clearance, edgeY=(room?.d||4000)/2-clearance;
  const {x,y}=t;
  const face=t.turn*RAD, dx=(dock?.[0]??0)-x, dy=(dock?.[1]??0)-y;
  const yaw=dock ? Math.atan2(dy,dx) : face+angle('ROUND'), bend=dock ? 0 : angle('ELBOW');
  const pitch=dock ? 0 : clamp(angle('SHOULDER'),-55*RAD,55*RAD);
  const length=dock ? Math.hypot(dx,dy) : v('BOOM')+v('EXTEND');
  const ceiling=(room?.h || 1800)-6;
  const fixed=legacy || !!dock, reach=dock ? 0 : v('JIB'), height=dock ? dock[2] : v('HIGH');
  const inside = (/** @type {TableVec3} */ p) => Math.abs(p[0])<=edgeX && Math.abs(p[1])<=edgeY;
  // Both weights slide with their loads. Outer load 2 kg, weight 5 kg;
  // the balanced assembly and elbow weigh 8 kg, shoulder stack 20 kg.
  // The telescopes retract together against a wall, including on the return side.
  /** @param {number} scale */
  function build(scale) {
    const r=length*scale/2, first=r*Math.cos(pitch), rise=r*Math.sin(pitch);
    // A fixed jib carries the upper deck. On folding, slide the deck
    // out just far enough that the hanging head cannot meet the column.
    const compact=r<.001, step=(compact ? 0 : 10)+Math.max(0,rise);
    const drop=legacy ? Math.max(16,36-height) : 16*head;
    let u=reach*Math.cos(face), w=reach*Math.sin(face);
    const dx=u+first*Math.cos(yaw)+r*Math.cos(yaw+bend);
    const dy=w+first*Math.sin(yaw)+r*Math.sin(yaw+bend);
    const radius=Math.hypot(dx,dy), minimum=fixed ? 0 : 14*head+14, extra=Math.max(0,minimum-radius);
    const out=radius>.001 ? Math.atan2(dy,dx) : heading;
    u+=extra*Math.cos(out); w+=extra*Math.sin(out);
    // At a wall put the short jib on the inboard side of the shoe.
    if(!fixed && compact && (Math.abs(x+u)>edgeX || Math.abs(y+w)>edgeY)) {
      u=(x>0?-1:1)*minimum*Math.SQRT1_2;
      w=(y>0?-1:1)*minimum*Math.SQRT1_2;
    }
    const high=Math.min(ceiling+6-30*head,ceiling-Math.max(0,-rise)-step-drop-6);
    const level=fixed ? height : Math.max(12,8*head+4,Math.min(high,height+rise));
    const h=level+drop+step-rise;
    /** @type {TableVec3} */
    const shoulder=[x+u,y+w,h];
    /** @type {TableVec3} */
    const crown=[x,y,h+6];
    const hinge=along(shoulder,yaw,first,h+rise);
    /** @type {TableVec3} */
    const elbow=[hinge[0],hinge[1],hinge[2]-step];
    const wrist=along(elbow,yaw+bend,r,elbow[2]);
    /** @type {TableVec3} */
    const eye=[wrist[0],wrist[1],level];
    const tail=along(shoulder,yaw,-.4*first,h), trim=along(elbow,yaw+bend,-.4*r,elbow[2]);
    const nodes=[shoulder,hinge,elbow,wrist,eye,tail,trim,crown];
    let up=0;
    const within=nodes.every(p => p===crown || inside(p));
    if (!fixed && !sample && (within || compact)) for (const o of obstacles) {
      if(o.slot===t.slot) continue;
      if(o.h+6>Math.min(h,hinge[2])+up && gap(tail,hinge,o)<o.r+5) up=Math.max(up,o.h+6-Math.min(h,hinge[2]));
      if(o.h+6>elbow[2]+up && gap(trim,wrist,o)<o.r+5) up=Math.max(up,o.h+6-elbow[2]);
      if(o.h+8*head+2>eye[2]+up && gap(eye,eye,o)<o.r+clearance) up=Math.max(up,o.h+8*head+2-eye[2]);
    }
    // A wall-height neighbour cannot be overflown. Retract instead.
    if(!fixed && compact) up=Math.min(up,high-level);
    if(up) for(const p of nodes) p[2]+=up;
    return {crown,shoulder,hinge,elbow,wrist,eye,tail,trim,yaw,bend,pitch,compact,nodes,within};
  }
  let q=build(1);
  /** @param {ReturnType<typeof build>} q */
  const fits = q => q.within && q.crown[2]<=ceiling && q.hinge[2]<=ceiling && q.eye[2]+30*head<=ceiling+6 &&
    travel(q,Math.atan2(q.eye[1]-y,q.eye[0]-x)).ok;
  if(!fixed && !sample && !fits(q)) {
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
  if(!sample) for(let i=0;i<3;i++) {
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
  return {...q,feet,head};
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
  // Resolve the dial definitions once, including the many fixed controls
  // sampled on each substep of a wheel or a lazy follow.
  const dials = new Map(s.things.map((/** @type {TableThing} */ t) => [t.slot, Object.fromEntries(kind(t).dials.map(d => {
    const initial=t.set[d.id] ?? d.rest;
    return [d.id,{d,initial,fixed:X.meant(d,initial)}];
  }))]));
  /** @param {TableThing} t @param {string} id */
  const dial = (t,id) => dials.get(t.slot)[id];
  /** a dial, 0..100, with all that moves it */
  const raw = (t, id, pos) => {
    let v = t.set[id] ?? dial(t,id)?.d.rest ?? 0; const m = pos == null ? null : moves.get(t.slot); if (!m) return v;
    for (const g of m.lanes) if (g[1] === id) v = lane(g[2], pos, v);
    for (const [, key, n, amount] of m.ways) if (key === id && lfos[n - 1]) v = clamp(v + lfo(lfos[n - 1], pos / 4, bpm) * amount, 0, 100);
    return v;
  };
  const value = (t, id, pos) => {
    const entry=dial(t,id), v=raw(t,id,pos);
    return v===entry.initial ? entry.fixed : X.meant(entry.d,v);
  };
  /** the dials of a thing that the song moves */
  const moved = t => { const m = moves.get(t.slot); return [...new Set([...m.lanes.map(g => g[1]), ...m.ways.map(w => w[1])])]; };
  // A recorded pull is a ratchet, not an angle. Sample Flywheel.h on a
  // fixed grid and keep whole film frames. A fractional query (path or
  // lazy follow) never advances a saved frame. Seeking uses the same grid.
  // Retain five seconds of nearby frames and over an hour of anchors.
  // Both stores wrap. Frame zero is always available for older seeks.
  const stride=128, capacity=1024;
  /** @typedef {{frame:number,at:number,speed:number,hand:number}} Wheel */
  /** @type {Map<number,{start:Wheel,recent:Wheel[],anchors:Wheel[]}>} */
  const rolls=new Map();
  /** @param {TableThing} t @param {number} pos */
  function flywheel(t,pos) {
    const rate=bpm/15, ticks=Math.max(0,pos*FPS/rate), n=Math.floor(ticks);
    if(!Number.isSafeInteger(n+1)) return [0,0];
    let roll=rolls.get(t.slot);
    if(!roll) {
      const start={frame:0,at:0,speed:value(t,'SPEED',0)/15,hand:value(t,'HAND',0)};
      roll={start,recent:[start],anchors:[start]};
      rolls.set(t.slot,roll);
    }
    const {recent,anchors,start}=roll;
    let state=recent[n%stride];
    if(state?.frame!==n) {
      state=start;
      const base=n-n%stride, saved=anchors[base/stride%capacity];
      if(saved?.frame===base) state=saved;
      else for(const entry of anchors) {
        if(entry && entry.frame<=n && entry.frame>state.frame) state=entry;
      }
    }
    let a=state, b=recent[(n+1)%stride];
    if(state.frame<n || b?.frame!==n+1) {
      let {at,speed,hand}=state;
      for(let frame=state.frame;frame<=n;frame++) {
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
        const next={frame:frame+1,at,speed,hand};
        recent[next.frame%stride]=next;
        if(next.frame%stride===0) anchors[next.frame/stride%capacity]=next;
        if(frame<n) a=next; else b=next;
      }
    }
    if(!b) return [0,0];
    return [mix(a.at,b.at,ticks-n),mix(a.speed,b.speed,ticks-n)];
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
  // The grand opens on its treble side. Aim just aft of the hammer line.
  /** @param {TableThing} t @param {number|null} pos */
  const middle = (t,pos=null,old=false) => (!old && t.kind==='piano' && value(t,'LID',pos)>=2 ? spot(t,[-67,90,-14]) : ['screen','cloth'].includes(t.kind) ? [t.x,t.y,Math.max(value(t,'RISE',pos),value(t,'SIZE',pos)*9/32+5)] : t.kind === 'camera' ? [t.x, t.y, value(t, 'HIGH', null)] : [t.x, t.y, kind(t).size[2] * 0.55]);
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
    if(!ratio) return v(id)*RAD;
    const phase=turned(source ? source-1 : t.slot,pos)*TAU*ratio/v('GEARED');
    const arc=v(id+'ARC')*RAD;
    // Bounded axles run on a crank even with the stops fully open.
    const span=arc || (id==='SHOULDER' ? 55*RAD : id==='TILT' ? 85*RAD : 0);
    return v(id)*RAD+(span ? span*Math.sin(phase) : phase);
  }
  const cameraKind=X.kind('camera');
  const crane=cameraKind.dials.slice(cameraKind.nativeCount).map(d=>d.id);
  /** @param {TableThing} t */
  const legacy=t=>!crane.some(id=>id in t.set) && !moved(t).some(id=>crane.includes(id));
  // Full constraints for the picture. Historical targets follow the
  // commanded motion without solving collisions or placing feet again.
  const places=new Map(), samples=new Map();
  /** @param {TableThing} t @param {number|null} pos */
  function place(t,pos,sample=false) {
    const cache=sample?samples:places;
    let byTime=cache.get(t);
    if(!byTime) cache.set(t,byTime=new Map());
    if(byTime.has(pos)) return byTime.get(pos);
    const o=aimed(t,pos), v=(/** @type {string} */ id)=>value(t,id,pos);
    const dock=o?.kind==='kaleidoscope' && v('THROUGH') ? eyepiece(o) : null;
    const heading=o ? Math.atan2(o.y-t.y,o.x-t.x) : t.turn*RAD;
    const old=legacy(t);
    const rig=mount(t,v,id=>joint(t,id,pos),obstacles,s.room,dock?.eye,heading,old,sample);
    const q={rig,eye:rig.eye,dock,on:o,old};
    byTime.set(pos,q);
    return q;
  }
  /** @param {TableThing} t @param {number|null} pos */
  function now(t,pos,sample=false) {
    const q=place(t,pos,sample), {eye,dock,on:o,old}=q;
    if(dock) return {...q,to:dock.to};
    if(old) return {...q,to:o ? middle(o,null,true) : along([t.x,t.y,eye[2]],t.turn*RAD,60,eye[2]*.7)};
    if(value(t,'PATH',pos)) {
      const p=pos??0, delta=beatOf(1,bpm)*4;
      const d=sub(place(t,p+delta,sample).eye,place(t,Math.max(0,p-delta),sample).eye);
      if(Math.hypot(...d)>1e-7) return {...q,to:unit(d).map((v,i)=>(eye[i]??0)+60*v)};
    }
    const to=o ? (o.kind==='camera' ? place(o,pos,sample).eye : middle(o,pos)) :
      along(eye,t.turn*RAD,60,eye[2]*.7);
    return {...q,to};
  }
  /** @param {TableThing} t @param {number|null} pos */
  function pose(t,pos,shared=false) {
    if(!shared) { places.clear(); samples.clear(); }
    const q=now(t,pos), lazy=pos!=null && !q.dock ? value(t,'LAZY',pos) : 0;
    /** @type {TableVec3} */
    let to=[q.to[0],q.to[1],q.to[2]];
    const train=trains[t.slot];
    if(pos!=null && lazy>.05 && (q.old ? moved(t).length || train && train.root!==t.slot :
        !q.on || value(t,'PATH',pos) || ['camera','screen','cloth'].includes(q.on.kind) || moved(t).includes('AIM'))) {
      let sum=0;
      to=[0,0,0];
      const count=q.old ? 24 : 8;
      for(let i=0;i<count;i++) {
        const f=(i+.5)/count,w=Math.exp(-3*f)*(1-f),p=now(t,Math.max(0,pos-f*lazy*3),true).to;
        sum+=w;
        to=[to[0]+p[0]*w,to[1]+p[1]*w,to[2]+p[2]*w];
      }
      to=[to[0]/sum,to[1]/sum,to[2]/sum];
    }
    const d=sub(to,q.eye), far=Math.max(1,Math.hypot(...d));
    const pan=Math.atan2(d[1],d[0])+(q.dock?0:joint(t,'PAN',pos));
    const pitch=clamp(Math.atan2(d[2],Math.hypot(d[0],d[1]))+(q.dock?0:joint(t,'TILT',pos)),-Math.PI/2,Math.PI/2);
    const {yaw,tilt}=q.old || q.dock ? {yaw:pan,tilt:clamp(pitch,-1.5,1.5)} : stopped(q.rig,pan,pitch);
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
  const picture = frame => {
    places.clear(); samples.clear();
    const pos = beatOf(frame, bpm) * 4, table = !restless ? calm : { ...calm, things: s.things.map(t => { const l = moved(t); return l.length ? { ...t, set: { ...t.set, ...Object.fromEntries(l.map(id => [id, raw(t, id, pos)])) } } : t; }) };
    const told = { exact: true, pos, loose: [], things: Array.from({ length: size }, (_, i) => { const t = thing(i), d = t && kind(t).gear ? drive(t, pos) : [0, 0]; return [0, 0, 0, d[0], d[1] || 0.01]; }) }; // (never quite still: a long step then sets every wheel where it is, and does not lead it there)
    return { frame, secs: frame / FPS, pos, table, told, on: self, cameras: Object.fromEntries(cameras().map(t => [t.slot, { ...pose(t, pos,true), focus: value(t, 'FOCUS', pos), open: value(t, 'OPEN', pos) / 100, light: 2 ** value(t, 'LIGHT', pos) }])) };
  };
  /** @type {ReturnType<typeof picture> | undefined} */
  let last;
  /** @param {number} frame */
  const snapshot = frame => last?.frame===frame ? last : (last=picture(frame));
  // Sample each driven axle independently so reversing a train or changing
  // its reduction never makes the framing depend on the current song time.
  /** @param {TableThing} t */
  function sweep(t) {
    const controls=moves.get(t.slot);
    // Bound automation as well as toothed drives. A lane can jump and an
    // LFO need not share a period with any of the input wheels.
    const peak=id=>{
      let n=X.value(t,id);
      for(const [,key,list] of controls.lanes) if(key===id)
        for(let i=1;i<list.length;i+=2) n=Math.max(n,list[i]);
      for(const [,key,,amount] of controls.ways) if(key===id) n+=Math.abs(amount);
      return X.meant(X.dial(kind(t),id),clamp(n,0,100));
    };
    const animated=moved(t);
    const v=id=>animated.includes(id)?peak(id):value(t,id,null);
    const angles=id=>{
      const mid=v(id), shaft=v(id+'FROM');
      if(animated.some(key=>key.startsWith(id))) {
        const end=id==='SHOULDER'?55:180;
        return Array.from({length:17},(_,i)=>(i/8-1)*end*RAD);
      }
      if(!trains[shaft ? shaft-1 : t.slot] || !v(id+'RATE')) return [mid*RAD];
      const span=v(id+'ARC') || (id==='SHOULDER'?55:180);
      const n=Math.ceil(span/15)*2;
      return Array.from({length:n+1},(_,i)=>(mid-span+2*span*i/n)*RAD);
    };
    places.clear();
    const base=place(t,0);
    if(base.dock) return [base.rig];
    const rounds=angles('ROUND'), elbows=angles('ELBOW'), lifts=angles('SHOULDER');
    const rigs=[base.rig];
    for(const ROUND of rounds) for(const ELBOW of elbows) for(const SHOULDER of lifts) {
      rigs.push(mount(t,v,id=>id==='ROUND'?ROUND:id==='ELBOW'?ELBOW:SHOULDER,obstacles,s.room));
    }
    return rigs;
  }
  const self = { sweep, state: s, bpm, value, raw, moved, turned, joint, pose, middle, aimed, cameras, thing, spot, snapshot };
  return self;
}

// The finder swivels on a second joint above the fork. Coordinates here
// are renderer order (x, height, y), in the head's or the Room's axes.
/** @param {TableVec3} eye @param {TableVec3} viewer @param {number} head
 * @param {TapeRoomInstance|null} room @param {boolean} big */
function finder(eye,viewer,head,room,big,face=0,yaw=0,tilt=0) {
  const d=sub(viewer,eye), range=Math.hypot(...d), flat=Math.hypot(d[0],d[2])||1;
  const pixels=Math.min(400,(room?.state.w||800)*.62);
  let scale=big ? Math.max(head*1.35,pixels*range/(16*(room?.state.unit||1000))) : head;
  // Raise the screen in the viewer's plane. Even looking straight down,
  // neither the head nor the weights can stand in front of its glass.
  const rise=18*head+5.4*scale, a=Math.atan2(d[1],flat);
  // The screen sits on the operator's side of the overhead rails.
  const offset=big ? 0 : Math.min(8*head,range*.2)/(range||1);
  const back=rise*Math.sin(a)/flat-offset;
  /** @type {TableVec3} */
  const centre=[eye[0]-back*d[0],eye[1]+rise*Math.cos(a)+offset*d[1],eye[2]-back*d[2]];
  // A long arm can carry the selected finder past an edge. Swing its
  // bracket inboard at the same depth, beside the fork if space is short.
  if(big && room?.ray && room.state.unit>0) {
    const {w,h,unit}=room.state, c=Math.cos(face), s=Math.sin(face);
    const from=room.eye();
    const [x,y,depth]=room.at([from[0]-c*d[0]+s*d[2],from[1]-d[1],from[2]-s*d[0]-c*d[2]]);
    if(depth>0) {
      const px=unit/depth, half=scale*px*10.6, top=64+half*.6;
      const high=y-rise*px;
      const side=high<top && w>h*1.2;
      const offset=half+head*px*10;
      const u=side ? x+(x+offset+half>w?-offset:offset) : x;
      const ray=room.ray(clamp(u,half,w-half),clamp(side?y:high,top,h-half*.6));
      // Extend the bracket towards the operator, in front of the two
      // rails. Keep the same apparent size as the screen moves in.
      const front=depth-Math.min(depth*.2,12*head);
      scale*=front/depth;
      const dx=ray.dir[0]*front, dz=ray.dir[2]*front;
      centre[0]=viewer[0]+c*dx+s*dz;
      centre[1]=viewer[1]+ray.dir[1]*front;
      centre[2]=viewer[2]+c*dz-s*dx;
    }
  }
  // Put even the corners of the swivelling bezel on the far side of
  // the upper tangent plane. Its stalk starts on that same side.
  const angle=Math.max(-Math.PI/2,tilt-29*RAD), f=Math.cos(angle);
  const nx=f*Math.cos(yaw), ny=Math.sin(angle), nz=f*Math.sin(yaw);
  const [x,y,z]=sub(centre,eye);
  const shift=Math.max(0,x*nx+y*ny+z*nz+10.1*scale);
  centre[0]-=shift*nx; centre[1]-=shift*ny; centre[2]-=shift*nz;
  const normal=sub(viewer,centre);
  const turn=Math.atan2(-normal[0],normal[2]), roll=-Math.atan2(normal[1],Math.hypot(normal[0],normal[2]));
  return {centre,scale,turn,roll};
}

/** @param {TableVec3} p @returns {TableVec3} */
const swap=([x,y,z])=>[x,z,y];
/** @param {TableThing} t @param {ReturnType<typeof mount>} rig */
function feet(t,rig) {
  return rig.feet.map((r,i)=>along([t.x,t.y,0],t.turn*RAD+TAU*i/3,r,1));
}

/** @param {TableState} s @param {TableThing} t @param {TapeRoomInstance} room */
function guest(s,t,room) {
  const live=Camera.live(), on=live?.on.thing(t.slot)?.kind==='camera'?live.on:from(s);
  const {rig,yaw,tilt}=on.pose(t,live?.pos??0);
  const {eye,crown,shoulder,hinge,elbow,wrist,tail,trim,head}=rig;
  const mid=swap(eye), screen=finder(mid,room.eye(),head,room,room.state.sel==='g'+t.slot,0,yaw,tilt);
  /** @type {TableVec3[]} */
  const hull=[...rig.nodes,...feet(t,rig),[t.x,t.y,0]];
  /** @type {number[][]} */
  const picks=[];
  /** @param {TableVec3} a @param {TableVec3} b @param {number} r */
  function rail(a,b,r) {
    const n=Math.ceil(Math.hypot(...sub(a,b))/r)||1;
    for(let i=0;i<=n;i++) picks.push([mix(a[0],b[0],i/n),mix(a[2],b[2],i/n),mix(a[1],b[1],i/n),r]);
  }
  for(const pad of feet(t,rig)) rail([t.x,t.y,1],pad,2);
  for(const side of [-1,1]) {
    const axis=yaw+side*Math.PI/2;
    rail(along(eye,axis,8*head,eye[2]),along(eye,axis,8*head,eye[2]+9*head),1.6*head);
  }
  rail([t.x,t.y,1],[t.x,t.y,6],6);
  const top=along(shoulder,0,0,crown[2]);
  hull.push(top);
  rail([t.x,t.y,6],crown,2); rail(crown,top,2); rail(top,shoulder,2);
  rail(tail,shoulder,2.5); rail(shoulder,hinge,2.5);
  rail(hinge,elbow,2.5); rail(trim,wrist,2.5); rail(wrist,eye,2.5*head);
  picks.push([...mid,7*head]);
  for(const i of [-1,1]) for(const j of [-1,1]) for(const k of [-7,11])
    hull.push([eye[0]+10*i*head,eye[1]+10*j*head,eye[2]+k*head]);
  const {turn,roll,centre,scale}=screen;
  for(let i=-3;i<=3;i++) for(let j=-2;j<=2;j++) {
    const x=i*2.5*scale, y=j*2*scale, z=y*Math.sin(roll);
    const p=[centre[0]+x*Math.cos(turn)-z*Math.sin(turn),centre[1]+y*Math.cos(roll),centre[2]+x*Math.sin(turn)+z*Math.cos(turn)];
    if(Math.abs(i)===3 && Math.abs(j)===2) {
      const u=i*2.875*scale,v=j*2.5625*scale,w=v*Math.sin(roll);
      hull.push([centre[0]+u*Math.cos(turn)-w*Math.sin(turn),centre[2]+u*Math.sin(turn)+w*Math.cos(turn),centre[1]+v*Math.cos(roll)]);
    }
    picks.push([...p,1.65*scale]);
  }
  return {hull,picks,middle:[...mid,7*head],h:eye[2]+7*head};
}

/** Points in Table order. A stopped close-up is a single pose. All other
 * views are fitted once to the travel, never to successive frames.
 * @param {TableState} s @param {boolean} tall @param {number} [slot] @param {boolean} [playing] */
function frame(s,tall,slot,playing=false) {
  const cams=s.things.filter(t=>t.kind==='camera' && (slot==null || t.slot===slot));
  const first=cams[0];
  if(!first || (slot==null && !cams.some(t=>t.set.HEAD))) return null;
  const live=Camera.live(), on=live?.on.thing(first.slot)?.kind==='camera'?live.on:from(s);
  const p=on.pose(first,live?.pos??0);
  if(slot!=null && !playing) {
    // Three-quarter view from the lens side. Leave room above for the finder.
    // Prefer the side with the tilt wheel. At a wall, turn round the
    // lens to the other side instead of pushing the eye against the wall.
    const face=Math.PI/2-p.yaw;
    const [x,y]=p.eye, d=68*p.rig.head;
    const space=a=>Math.min((s.room?.w||4000)/2-Math.abs(x+d*Math.sin(a)),
      (s.room?.d||4000)/2-Math.abs(y+d*Math.cos(a)));
    let yaw=face-1.04;
    for(const a of [face+1.04,face-2,face+2]) if(space(yaw)<48 && space(a)>space(yaw)) yaw=a;
    const h=p.rig.head;
    /** @type {TableVec3[]} */
    const pts=[];
    for(const x of [-13,13]) for(const y of [-18,40]) {
      pts.push([p.eye[0]+x*h*Math.cos(yaw),p.eye[1]-x*h*Math.sin(yaw),p.eye[2]+y*h]);
    }
    return {pts,yaw,pitch:.17};
  }
  const piano=p.on?.kind==='piano';
  const yaw=piano ? (tall ? 0 : -.32) : tall ? (cams.length>1 ? 0 : .54) : -1.48;
  /** @type {TableVec3[]} */
  const pts=[];
  for(const t of cams) {
    const rigs=on.sweep(t);
    pts.push(...feet(t,rigs[0]),[t.x,t.y,0]);
    for(const rig of rigs) {
      const {eye,head}=rig;
      pts.push(...rig.nodes,along(rig.shoulder,0,0,rig.crown[2]));
      for(const i of [-1,1]) for(const j of [-1,1]) for(const k of [-9,30])
        pts.push([eye[0]+i*11*head,eye[1]+j*11*head,eye[2]+k*head]);
    }
  }
  return {pts,yaw,pitch:piano ? .25 : .31, reserve:playing};
}

let key = [], its = null;
const Camera = root.S88RoomCamera = { guest, frame, finder, FPS, frameAt, beatOf, lfo, lane, at, from, dice,
  /** what is being filmed, while it is: { on, pos, by: the camera whose picture it is } */ taking: null,
  /** the page's own song, as it stands now */
  live() {
    const song=root.S88?.song;
    if(!song) return null;
    const is=[song.tracks,song.optics,song.bpm,song.tapeTable];
    if(is.some((v,i)=>v!==key[i])) {key=is;its=at(song);}
    if(!its) return null;
    const step=root.S88.heardSteps?.() ?? root.S88.status?.tabletop?.pos ?? 0;
    const frame=frameAt(step/4,its.bpm);
    return {on:its,frame,pos:beatOf(frame,its.bpm)*4};
  },
  /** The look uses the same joints in local (x,height,z) coordinates. */
  /** @param {StandThingArg} t @returns {CameraStandPose} */
  stands(t) {
    const q=Camera.taking || Camera.live(), saved=q?.on.thing(t.slot);
    const o=!Camera.taking && t.posed && saved ? {...saved,x:t.posed.x,y:t.posed.y,turn:t.posed.turn} : saved;
    const live=o?.kind==='camera', a=live ? o.turn*RAD : 0, c=Math.cos(a), z=Math.sin(a);
    const p=live ? q.eyes?.[t.slot] || (o===saved && q.frame!=null ? q.on.snapshot(q.frame).cameras[t.slot] : q.on.pose(o,q.pos)) : null;
    const rig=p?.rig || mount({x:0,y:0,turn:0},t.v,id=>t.v(id)*RAD,[]);
    /** @param {TableVec3} p @returns {TableVec3} */
    const own=([x,y,h])=>{
      const u=x-(live?o.x:0), w=y-(live?o.y:0);
      return [u*c+w*z,h,w*c-u*z];
    };
    const aim=p || stopped(rig,t.v('PAN')*RAD,t.v('TILT')*RAD);
    return {face:a,head:rig.head,feet:rig.feet,crown:own(rig.crown),shoulder:own(rig.shoulder),hinge:own(rig.hinge),elbow:own(rig.elbow),
      wrist:own(rig.wrist),eye:own(rig.eye),tail:own(rig.tail),trim:own(rig.trim),compact:rig.compact,round:rig.yaw-a,
      pitch:rig.pitch,bend:rig.bend,yaw:aim.yaw-a,
      tilt:aim.tilt,roll:p?.roll ?? t.v('ROLL')*RAD,
      viewer:q?.eyes ? own(q.eyes[q.by].eye) : null,
      turns:live ? q.on.turned(o.slot,q.pos) : 0, filming:q?.by===t.slot && q?.by!=null};
  } };
})(typeof window !== 'undefined' ? window : globalThis);
